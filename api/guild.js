const { readSession } = require("../lib/session");

// Strict allowlist of bot API paths. The bot still verifies member permissions on every request.
const ALLOWED = /^(|overview|activity|resources|giveaways|giveaways\/start|giveaways\/\d{15,22}\/(end|reroll)|emergency\/auto-populate|modules\/[a-z0-9_]+(\/[A-Za-z_]+)?)$/;

const SCHEMA_TTL_MS = 60 * 1000;
const RESOURCES_TTL_MS = 20 * 1000;

let schemaCache = { data: null, expiresAt: 0 };
const resourcesCache = new Map();

function getCached(cacheEntry) {
  if (!cacheEntry || Date.now() >= cacheEntry.expiresAt) return null;
  return cacheEntry.data;
}

function clearGuildCaches(guildId) {
  for (const key of resourcesCache.keys()) {
    if (key.startsWith(`${guildId}:`)) resourcesCache.delete(key);
  }
}

module.exports = async (req, res) => {
  const startedAt = Date.now();
  res.setHeader("Cache-Control", "no-store");

  const user = readSession(req);
  if (!user) return res.status(401).json({ error: "Please log in." });

  const id = String(req.query.id || "");
  const path = String(req.query.path || "");
  const isSchema = path === "schema";
  const sync = req.query.sync === "1";

  if (!isSchema && (!/^\d{15,22}$/.test(id) || !ALLOWED.test(path))) {
    return res.status(400).json({ error: "Bad request." });
  }

  const method = req.method || "GET";
  const isWrite = method !== "GET";
  if (isWrite && !String(req.headers["content-type"] || "").startsWith("application/json")) {
    return res.status(415).json({ error: "JSON content-type required." });
  }

  if (sync && id) {
    clearGuildCaches(id);
  }

  // Serve cached schema / guild resources when fresh and not syncing.
  if (!isWrite && !sync) {
    if (isSchema) {
      const hit = getCached(schemaCache);
      if (hit) {
        res.setHeader("Server-Timing", `proxy;dur=${Date.now() - startedAt};desc="cache"`);
        return res.status(200).json(hit);
      }
    } else if (path === "resources") {
      const hit = getCached(resourcesCache.get(`${id}:${user.id}`));
      if (hit) {
        res.setHeader("Server-Timing", `proxy;dur=${Date.now() - startedAt};desc="cache"`);
        return res.status(200).json(hit);
      }
    }
  }

  const baseUrl = (process.env.BOT_API_URL || "").replace(/\/+$/, "");
  const apiKey = process.env.DASHBOARD_API_KEY || "";
  if (!baseUrl || !apiKey) {
    return res.status(502).json({ error: "Bot API is not configured on the server." });
  }

  let target = isSchema ? "/api/modules" : `/api/guilds/${id}${path ? "/" + path : ""}`;

  // Pass safe query parameters to overview and activity endpoints.
  const qs = new URLSearchParams();
  if (sync && (path === "overview" || path === "resources")) qs.set("sync", "1");
  if (path === "overview" && req.query.include === "resources") qs.set("include", "resources");
  if (path === "activity") {
    if (req.query.limit && /^\d{1,3}$/.test(String(req.query.limit))) qs.set("limit", String(req.query.limit));
    if (req.query.offset && /^\d{1,6}$/.test(String(req.query.offset))) qs.set("offset", String(req.query.offset));
  }
  const qsStr = qs.toString();
  if (qsStr) target += `?${qsStr}`;

  try {
    const r = await fetch(baseUrl + target, {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "X-User-Id": String(user.id),
        "X-User-Name": encodeURIComponent(String(user.name || "")),
        "Content-Type": "application/json",
      },
      body: isWrite ? JSON.stringify(req.body || {}) : undefined,
      signal: AbortSignal.timeout(12000),
    });

    const text = await r.text();
    const botMs = r.headers.get("x-response-time-ms");
    const totalMs = Date.now() - startedAt;
    res.setHeader(
      "Server-Timing",
      botMs ? `bot;dur=${botMs}, proxy;dur=${totalMs}` : `proxy;dur=${totalMs}`
    );

    if (!r.ok) {
      let msg = text.slice(0, 240) || `Request failed (${r.status})`;
      try {
        const parsedErr = JSON.parse(text);
        if (parsedErr && parsedErr.error) msg = String(parsedErr.error);
      } catch {
        // plain text error from aiohttp
      }
      return res.status(r.status).json({ error: msg });
    }

    const data = JSON.parse(text);
    if (isWrite) {
      clearGuildCaches(id);
    } else if (isSchema) {
      schemaCache = { data, expiresAt: Date.now() + SCHEMA_TTL_MS };
    } else if (path === "resources") {
      resourcesCache.set(`${id}:${user.id}`, { data, expiresAt: Date.now() + RESOURCES_TTL_MS });
    } else if (path === "overview" && data && data.resources) {
      resourcesCache.set(`${id}:${user.id}`, { data: data.resources, expiresAt: Date.now() + RESOURCES_TTL_MS });
    }

    return res.status(200).json(data);
  } catch (e) {
    console.error("Bot API proxy error:", e);
    return res.status(502).json({ error: "Xtra is not reachable right now. Try again in a moment." });
  }
};
