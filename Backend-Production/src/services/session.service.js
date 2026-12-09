// Keep cookie creation and clearing identical across login, logout and signup.
const jwt = require("jsonwebtoken");

exports.createSession = (user, res) => {
  // tokenVersion lets password changes invalidate JWTs issued earlier.
  const token = jwt.sign(
    { sub: user._id.toString(), ver: user.tokenVersion },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
  );

  // JavaScript cannot read this cookie; the browser sends it with API requests.
  res.cookie("bloom_session", token, {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === "true" || process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 24 * 60 * 60 * 1000,
    path: "/"
  });
};

exports.clearSession = (res) => {
  // Match the creation options so the browser removes the same cookie.
  res.clearCookie("bloom_session", {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === "true" || process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/"
  });
};
