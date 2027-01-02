const { clearAuthCookies, redirect } = require("../../lib/session");
module.exports = (req, res) => redirect(res, "/login", clearAuthCookies());

