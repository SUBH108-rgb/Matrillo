// Authentication endpoints share this router so OTP limits stay consistent.
const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const controller = require("../controllers/auth.controller");
const protect = require("../middleware/auth.middleware");
const optionalAuth = require("../middleware/optionalAuth.middleware");
const accountDeletion = require("../controllers/accountDeletion.controller");

const otpSendLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many OTP requests. Please try again later." }
});

const otpVerifyLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many OTP attempts. Please try again later." }
});

// GET /api/auth/me — return the signed-in user, or a logged-out response.
router.get("/me", optionalAuth, (req, res, next) =>
  req.user ? controller.me(req, res, next) : res.json({ loggedIn: false, user: null })
);
// POST /api/auth/logout — clear the browser session cookie without touching saved data.
router.post("/logout", controller.logout);
// DELETE /api/auth/account — permanently remove this account and its related records.
router.delete("/account", protect, accountDeletion.remove);
// POST /api/auth/register/send-code — send an OTP to the signup phone.
router.post("/register/send-code", otpSendLimit, controller.registerSendCode);
// POST /api/auth/register/verify-code — verify the OTP and create the account.
router.post("/register/verify-code", otpVerifyLimit, controller.registerVerifyCode);
// POST /api/auth/login — sign in with email or phone and password.
router.post("/login", controller.login);
// POST /api/auth/reset/send-code — send a password-reset OTP when eligible.
router.post("/reset/send-code", otpSendLimit, controller.resetSendCode);
// POST /api/auth/reset/verify-code — verify the OTP and save a new password.
router.post("/reset/verify-code", otpVerifyLimit, controller.resetVerifyCode);
// POST /api/auth/phone/send-code — send an OTP to the new phone number.
router.post("/phone/send-code", protect, otpSendLimit, controller.phoneSendCode);
// POST /api/auth/phone/verify-code — confirm and save the new phone number.
router.post("/phone/verify-code", protect, otpVerifyLimit, controller.phoneVerifyCode);

module.exports = router;
