// Turn the session cookie (or a bearer token) into the current account on the request.
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AppError = require("../utils/AppError");
module.exports = async function protect(req, _res, next) {
  try {
    // Use the browser session cookie; bearer tokens also work for API clients.
    const token = req.cookies.bloom_session || (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token) throw new AppError("Please sign in first.", 401);
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    // Re-read the account so disabled users and logged-out sessions stop working immediately.
    const user = await User.findById(payload.sub).select("-passwordHash");
    if (!user || user.tokenVersion !== payload.ver) throw new AppError("Session expired. Please sign in again.", 401);
    if (user.status !== "active") throw new AppError("This account is not active.", 403);
    req.user = user;
    next();
  } catch (error) {
    const expired = error.name === "JsonWebTokenError" || error.name === "TokenExpiredError";
    next(expired ? new AppError("Session expired. Please sign in again.", 401) : error);
  }
};
