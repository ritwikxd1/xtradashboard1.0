const crypto = require("crypto");

const TOKEN_COOKIE = "discord_token";
const SESSION_COOKIE = "session";
const STATE_COOKIE = "state";
const MAX_AGE_SECONDS = 7 * 86400;

const secret = () => {
  const s = process.env.SESSION_SECRET || "";
  if (s.length < 32) throw new Error("SESSION_SECRET must be 32+ characters");
  return s;
};

const sign = (v) =>
  crypto.createHmac("sha256", secret()).update(v).digest("base64url");

const deriveEncryptionKey = () =>
  crypto.createHash("sha256").update(`xtra-discord-token:${secret()}`).digest();

const cookie = (name, value, maxAge) =>
  `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

const readCookie = (req, name) => {
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(name + "=")) {
      return trimmed.slice(name.length + 1);
    }
  }
  return undefined;
};

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function encryptToken(token) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", deriveEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

function decryptToken(payload) {
  if (typeof payload !== "string" || !payload) return null;
  const parts = payload.split(".");
  if (parts.length !== 3) return null;
  try {
    const iv = Buffer.from(parts[0], "base64url");
    const tag = Buffer.from(parts[1], "base64url");
    const encrypted = Buffer.from(parts[2], "base64url");
    if (iv.length !== 12 || tag.length !== 16) return null;
    const decipher = crypto.createDecipheriv("aes-256-gcm", deriveEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

function createSession(user) {
  const body = Buffer.from(
    JSON.stringify({
      id: String(user.id),
      name: String(user.name || "User"),
      avatar: user.avatar ? String(user.avatar) : null,
      exp: Date.now() + MAX_AGE_SECONDS * 1000,
    })
  ).toString("base64url");
  return cookie(SESSION_COOKIE, `${body}.${sign(body)}`, MAX_AGE_SECONDS);
}

function readSession(req) {
  const raw = readCookie(req, SESSION_COOKIE) || "";
  const parts = raw.split(".");
  if (parts.length !== 2) return null;
  const [body, mac] = parts;
  if (!body || !mac || !safeEqual(mac, sign(body))) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!data || !data.id || !(data.exp > Date.now())) return null;
    return {
      ...data,
      id: String(data.id),
      name: String(data.name || "User"),
      avatar: data.avatar ? String(data.avatar) : null,
    };
  } catch {
    return null;
  }
}

function createTokenCookie(accessToken, expiresIn) {
  const ttl = Math.max(1, Math.min(Math.floor(Number(expiresIn) || MAX_AGE_SECONDS), MAX_AGE_SECONDS));
  return cookie(TOKEN_COOKIE, encryptToken(accessToken), ttl);
}

function readToken(req) {
  return decryptToken(readCookie(req, TOKEN_COOKIE));
}

function clearAuthCookies() {
  return [
    cookie(SESSION_COOKIE, "", 0),
    cookie(TOKEN_COOKIE, "", 0),
    cookie(STATE_COOKIE, "", 0),
  ];
}

const redirect = (res, to, cookies) => {
  if (cookies) res.setHeader("Set-Cookie", cookies);
  res.writeHead(302, { Location: to });
  res.end();
};

module.exports = {
  SESSION_COOKIE,
  TOKEN_COOKIE,
  STATE_COOKIE,
  cookie,
  readCookie,
  safeEqual,
  encryptToken,
  decryptToken,
  createSession,
  readSession,
  createTokenCookie,
  readToken,
  clearAuthCookies,
  redirect,
};

