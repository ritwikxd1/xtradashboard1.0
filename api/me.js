const { readSession, readToken, clearAuthCookies } = require("../lib/session");

const ADMINISTRATOR = 0x8n;
const MANAGE_GUILD = 0x20n;

function parsePermissions(raw) {
  try {
    return BigInt(raw || "0");
  } catch {
    return 0n;
  }
}

function getDefaultAvatarUrl(userId) {
  let index = 0;
  try {
    index = Number((BigInt(String(userId)) >> 22n) % 6n);
  } catch {
    index = 0;
  }
  return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
}

function getUserAvatarUrl(user) {
  if (!user.avatar) return getDefaultAvatarUrl(user.id);
  const hash = String(user.avatar);
  const ext = hash.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/avatars/${encodeURIComponent(String(user.id))}/${encodeURIComponent(hash)}.${ext}?size=128`;
}

function getGuildIconUrl(guildId, iconHash) {
  if (!iconHash) return null;
  const hash = String(iconHash);
  const ext = hash.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/icons/${encodeURIComponent(String(guildId))}/${encodeURIComponent(hash)}.${ext}?size=128`;
}

function extractBotGuildIds(payload) {
  const list = Array.isArray(payload)
    ? payload
    : payload && Array.isArray(payload.guilds)
      ? payload.guilds
      : null;
  if (!list) return null;
  const ids = new Set();
  for (const item of list) {
    if (typeof item === "string" || typeof item === "number") {
      ids.add(String(item));
    } else if (item && item.id != null) {
      ids.add(String(item.id));
    }
  }
  return ids;
}

async function fetchBotGuildIds(userId) {
  const baseUrl = (process.env.BOT_API_URL || "").replace(/\/+$/, "");
  const apiKey = process.env.DASHBOARD_API_KEY || "";
  if (!baseUrl || !apiKey) {
    throw new Error("Bot API not configured");
  }
  const r = await fetch(`${baseUrl}/api/guilds`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "X-User-Id": String(userId),
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) {
    throw new Error(`Bot API returned ${r.status}`);
  }
  const payload = await r.json();
  const ids = extractBotGuildIds(payload);
  if (!ids) {
    throw new Error("Unexpected bot API response");
  }
  return ids;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  if (req.method && req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const user = readSession(req);
  if (!user) {
    return res.status(401).json({ error: "Please log in.", code: "SESSION_EXPIRED" });
  }

  const accessToken = readToken(req);
  if (!accessToken) {
    res.setHeader("Set-Cookie", clearAuthCookies());
    return res.status(401).json({
      error: "Your session expired. Please log in again.",
      code: "TOKEN_EXPIRED",
    });
  }

  const [discordResult, botResult] = await Promise.allSettled([
    fetch("https://discord.com/api/v10/users/@me/guilds", {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(8000),
    }),
    fetchBotGuildIds(user.id),
  ]);

  if (discordResult.status === "rejected") {
    console.error("Discord API error:", discordResult.reason);
    return res.status(502).json({
      error: "Could not reach Discord right now. Please try again in a moment.",
      code: "DISCORD_ERROR",
    });
  }

  const discordRes = discordResult.value;

  if (discordRes.status === 401) {
    res.setHeader("Set-Cookie", clearAuthCookies());
    return res.status(401).json({
      error: "Your Discord login expired. Please log in again.",
      code: "TOKEN_EXPIRED",
    });
  }

  if (discordRes.status === 429) {
    let retryAfter = Number(discordRes.headers.get("retry-after"));
    try {
      const body = await discordRes.json();
      if (!Number.isFinite(retryAfter) && Number.isFinite(Number(body?.retry_after))) {
        retryAfter = Number(body.retry_after);
      }
    } catch {
      // ignore invalid JSON on rate limit response
    }
    const seconds = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 5;
    res.setHeader("Retry-After", String(seconds));
    return res.status(429).json({
      error: `Discord is rate limiting requests. Please try again in ${seconds}s.`,
      code: "RATE_LIMITED",
      retryAfter: seconds,
    });
  }

  if (!discordRes.ok) {
    console.error("Discord guilds API status:", discordRes.status);
    return res.status(502).json({
      error: "Could not load your servers from Discord. Please try again.",
      code: "DISCORD_ERROR",
    });
  }

  let discordGuilds;
  try {
    discordGuilds = await discordRes.json();
  } catch (e) {
    console.error("Discord guilds JSON error:", e);
    return res.status(502).json({
      error: "Received an invalid response from Discord. Please try again.",
      code: "DISCORD_ERROR",
    });
  }

  if (!Array.isArray(discordGuilds)) {
    return res.status(502).json({
      error: "Received an unexpected response from Discord. Please try again.",
      code: "DISCORD_ERROR",
    });
  }

  let botGuildIds = null;
  let botOnline = false;
  let warning = null;

  if (botResult.status === "fulfilled") {
    botGuildIds = botResult.value;
    botOnline = true;
  } else {
    console.error("Bot API error:", botResult.reason);
    warning = "Xtra bot API is currently offline. Your servers are shown below, but bot status could not be checked.";
  }

  const manageable = [];
  for (const g of discordGuilds) {
    if (!g || g.id == null) continue;
    const isOwner = Boolean(g.owner);
    const perms = parsePermissions(g.permissions);
    const canManage =
      isOwner ||
      (perms & ADMINISTRATOR) === ADMINISTRATOR ||
      (perms & MANAGE_GUILD) === MANAGE_GUILD;
    if (!canManage) continue;

    const id = String(g.id);
    const hasBot = botOnline ? botGuildIds.has(id) : false;

    manageable.push({
      id,
      name: String(g.name || "Unnamed Server"),
      iconUrl: getGuildIconUrl(id, g.icon),
      owner: isOwner,
      role: isOwner ? "Owner" : "Admin",
      hasBot,
    });
  }

  manageable.sort((a, b) => {
    if (a.hasBot !== b.hasBot) return a.hasBot ? -1 : 1;
    if (a.owner !== b.owner) return a.owner ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  });

  const ownedCount = manageable.filter((g) => g.owner).length;
  const withBotCount = botOnline ? manageable.filter((g) => g.hasBot).length : null;

  return res.status(200).json({
    user: {
      id: String(user.id),
      name: user.name,
      avatarUrl: getUserAvatarUrl(user),
    },
    stats: {
      total: manageable.length,
      owned: ownedCount,
      withBot: withBotCount,
    },
    botOnline,
    warning,
    guilds: manageable,
  });
};

