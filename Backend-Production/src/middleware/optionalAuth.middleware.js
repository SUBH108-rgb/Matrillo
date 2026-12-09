// Adds a user to the request when a valid session exists, but lets guests continue.
const jwt = require("jsonwebtoken");
const User = require("../models/User");

module.exports = async function optionalAuth(req, _res, next) {
  try {
    const token = req.cookies.bloom_session ||
      (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token) return next();

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub).select("-passwordHash");
    if (user && user.tokenVersion === payload.ver && user.status === "active") {
      req.user = user;
    }
    next();
  } catch (_error) {
    // This middleware is optional by design; an expired cookie is treated as a guest session.
    next();
  }
};
