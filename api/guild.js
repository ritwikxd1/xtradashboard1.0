const { readSession } = require("../lib/session");

// Only these bot API paths can be reached. The bot checks the user's permission on each.
const ALLOWED = /^(|resources|modules\/[a-z0-9_]+(\/[A-Za-z_]+)?)$/;

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const user = readSession(req);
  if (!user) return res.status(401).json({ error: "Please log in." });
  const id = String(req.query.id || "");
  const path = String(req.query.path || "");
  const schema = path === "schema";
  if (!schema && (!/^\d{15,22}$/.test(id) || !ALLOWED.test(path))) {
    return res.status(400).json({ error: "Bad request." });
  }
  const write = req.method !== "GET";
  if (write && !String(req.headers["content-type"]).startsWith("application/json")) {
    return res.status(415).json({ error: "JSON only." });
  }
  const target = schema ? "/api/modules" : `/api/guilds/${id}${path ? "/" + path : ""}`;
  try {
    const r = await fetch(process.env.BOT_API_URL.replace(/\/+$/, "") + target, {
      method: req.method,
      headers: {
        Authorization: `Bearer ${process.env.DASHBOARD_API_KEY}`,
        "X-User-Id": String(user.id),
        "Content-Type": "application/json",
      },
      body: write ? JSON.stringify(req.body || {}) : undefined,
      signal: AbortSignal.timeout(8000),
    });
    const text = await r.text();
    if (!r.ok) return res.status(r.status).json({ error: text.slice(0, 200) });
    res.status(200).json(JSON.parse(text));
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: "Xtra is not reachable right now." });
  }
};
