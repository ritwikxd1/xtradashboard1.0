const { CLIENT_ID, REDIRECT_URI } = require("../../lib/config");
const {
  STATE_COOKIE,
  cookie,
  readCookie,
  safeEqual,
  createSession,
  createTokenCookie,
  redirect,
} = require("../../lib/session");

module.exports = async (req, res) => {
  try {
    const { code, state } = req.query || {};
    const expectedState = readCookie(req, STATE_COOKIE);
    if (!code || !state || !safeEqual(String(state), expectedState)) {
      return redirect(res, "/login?error=1", cookie(STATE_COOKIE, "", 0));
    }

    const tokenRes = await fetch("https://discord.com/api/v10/oauth2/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: "authorization_code",
        code: String(code),
        redirect_uri: REDIRECT_URI,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!tokenRes.ok) {
      return redirect(res, "/login?error=1", cookie(STATE_COOKIE, "", 0));
    }
    const token = await tokenRes.json();
    if (!token.access_token) {
      return redirect(res, "/login?error=1", cookie(STATE_COOKIE, "", 0));
    }

    const userRes = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: `Bearer ${token.access_token}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!userRes.ok) {
      return redirect(res, "/login?error=1", cookie(STATE_COOKIE, "", 0));
    }
    const user = await userRes.json();
    if (!user.id) {
      return redirect(res, "/login?error=1", cookie(STATE_COOKIE, "", 0));
    }

    redirect(res, "/dashboard", [
      createSession({
        id: String(user.id),
        name: user.global_name || user.username,
        avatar: user.avatar || null,
      }),
      createTokenCookie(token.access_token, token.expires_in),
      cookie(STATE_COOKIE, "", 0),
    ]);
  } catch (e) {
    console.error(e);
    redirect(res, "/login?error=1", cookie(STATE_COOKIE, "", 0));
  }
};

