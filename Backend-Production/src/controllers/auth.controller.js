// Signup, login, password reset and phone changes all meet here.
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Profile = require("../models/PregnancyProfile");
const OtpChallenge = require("../models/OtpChallenge");
const { normalizePhone, sendOtp, verifyOtp } = require("../services/otp.service");
const { createSession, clearSession } = require("../services/session.service");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const OTP_LIFETIME_MS = 10 * 60 * 1000;

// Return only safe account fields; never send the password hash to the browser.
exports.me = asyncHandler(async (req, res) => {
  const { id, name, email, phone, role } = req.user;
  res.json({
    loggedIn: true,
    user: { id, name, email, phone, role }
  });
});

// End the current browser session by clearing its cookie.
exports.logout = (_req, res) => {
  clearSession(res);
  res.json({ loggedOut: true });
};

// Validate signup details, send the phone OTP and hold details until verification.
exports.registerSendCode = asyncHandler(async (req, res) => {
  const { name, email, password, role = "patient" } = req.body;
  const cleanName = String(name || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanPassword = String(password || "");
  const phone = normalizePhone(req.body.phone);
  const roles = ["patient", "family", "doctor"];

  if (
    cleanName.length < 2 ||
    !/^\S+@\S+\.\S+$/.test(cleanEmail) ||
    !phone ||
    cleanPassword.length < 8 ||
    !roles.includes(role)
  ) {
    throw new AppError(
      "Enter a valid name, email, phone, role and password of at least 8 characters.",
      400
    );
  }

  const existingUser = await User.exists({
    $or: [{ email: cleanEmail }, { phone }]
  });
  if (existingUser) throw new AppError("Email or phone is already registered.", 409);

  const otpDelivery = await sendOtp(phone);
  await OtpChallenge.deleteMany({ phone, purpose: "signup" });

  // Keep the signup details with the short-lived challenge until the code is approved.
  await OtpChallenge.create({
    phone,
    purpose: "signup",
    payload: {
      name: cleanName,
      email: cleanEmail,
      passwordHash: await bcrypt.hash(cleanPassword, 12),
      role
    },
    expiresAt: new Date(Date.now() + OTP_LIFETIME_MS)
  });

  res.json({
    codeSent: true,
    phone,
    ...(otpDelivery?.testCode ? { testCode: otpDelivery.testCode } : {})
  });
});

// Create the account only after Twilio confirms the code sent to its phone.
exports.registerVerifyCode = asyncHandler(async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const challenge = await OtpChallenge.findOne({
    phone,
    purpose: "signup",
    expiresAt: { $gt: new Date() }
  }).sort({ createdAt: -1 });

  if (!challenge || !(await verifyOtp(phone, req.body.code))) {
    throw new AppError("OTP is invalid or expired. Request a new code.", 400);
  }

  const existingUser = await User.exists({
    $or: [{ email: challenge.payload.email }, { phone }]
  });
  if (existingUser) throw new AppError("Email or phone is already registered.", 409);

  const user = await User.create({
    ...challenge.payload,
    phone,
    phoneVerified: true
  });
  // Start a patient's profile with the name they used to create the account.
  if (user.role === "patient") {
    await Profile.findOneAndUpdate(
      { patient: user.id },
      { $setOnInsert: { patient: user.id, name: user.name } },
      { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true }
    );
  }
  await challenge.deleteOne();
  createSession(user, res);

  res.status(201).json({ loggedIn: true, name: user.name, role: user.role });
});

// Find an account by email or phone and create a signed-in session.
exports.login = asyncHandler(async (req, res) => {
  const identifier = String(req.body.identifier || "").trim();
  const phone = normalizePhone(identifier);
  const user = await User.findOne({
    $or: [
      { email: identifier.toLowerCase() },
      ...(phone ? [{ phone }] : [])
    ]
  }).select("+passwordHash");

  const passwordMatches = user && await bcrypt.compare(
    String(req.body.password || ""),
    user.passwordHash
  );
  if (!passwordMatches) throw new AppError("Email/mobile or password is incorrect.", 401);
  if (user.status !== "active") throw new AppError("This account is not active.", 403);

  createSession(user, res);
  res.json({ loggedIn: true, name: user.name, role: user.role });
});

// Send a reset code only to a verified phone, without revealing account existence.
exports.resetSendCode = asyncHandler(async (req, res) => {
  const identifier = String(req.body.identifier || "").trim();
  const phone = normalizePhone(identifier);
  const user = await User.findOne({
    $or: [
      { email: identifier.toLowerCase() },
      ...(phone ? [{ phone }] : [])
    ],
    phoneVerified: true
  });

  // Return the same message either way so the endpoint does not reveal registered accounts.
  if (!user) {
    return res.json({
      codeSent: true,
      message: "If a verified number is associated with the account, an OTP has been sent."
    });
  }

  await sendOtp(user.phone);
  await OtpChallenge.deleteMany({ phone: user.phone, purpose: "password-reset" });
  await OtpChallenge.create({
    phone: user.phone,
    purpose: "password-reset",
    payload: { userId: user.id },
    expiresAt: new Date(Date.now() + OTP_LIFETIME_MS)
  });

  res.json({ codeSent: true, message: "OTP sent to registered mobile." });
});

// Check the reset code, replace the password hash and expire previous sessions.
exports.resetVerifyCode = asyncHandler(async (req, res) => {
  const identifier = String(req.body.identifier || "").trim();
  const phone = normalizePhone(identifier);
  const user = await User.findOne({
    $or: [
      { email: identifier.toLowerCase() },
      ...(phone ? [{ phone }] : [])
    ]
  });
  const challenge = user && await OtpChallenge.findOne({
    phone: user.phone,
    purpose: "password-reset",
    expiresAt: { $gt: new Date() }
  });
  const newPassword = String(req.body.newPassword || "");

  if (
    !user ||
    !challenge ||
    challenge.payload.userId !== user.id ||
    newPassword.length < 8 ||
    !(await verifyOtp(user.phone, req.body.code))
  ) {
    throw new AppError("Reset request or OTP is invalid or expired.", 400);
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.tokenVersion += 1;
  await user.save();
  await challenge.deleteOne();

  res.json({ passwordUpdated: true });
});

// Start changing the signed-in user's phone number after checking it is unused.
exports.phoneSendCode = asyncHandler(async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  if (!phone) throw new AppError("Enter a valid mobile number.", 400);

  const phoneInUse = await User.exists({ phone, _id: { $ne: req.user._id } });
  if (phoneInUse) throw new AppError("This phone number is already used by another account.", 409);

  await sendOtp(phone);
  await OtpChallenge.deleteMany({ phone, purpose: "phone-update" });
  await OtpChallenge.create({
    phone,
    purpose: "phone-update",
    payload: { userId: req.user.id },
    expiresAt: new Date(Date.now() + OTP_LIFETIME_MS)
  });

  res.json({ codeSent: true, phone });
});

// Save the new number and issue a fresh session after phone verification.
exports.phoneVerifyCode = asyncHandler(async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const challenge = await OtpChallenge.findOne({
    phone,
    purpose: "phone-update",
    expiresAt: { $gt: new Date() }
  });

  if (
    !challenge ||
    challenge.payload.userId !== req.user.id ||
    !(await verifyOtp(phone, req.body.code))
  ) {
    throw new AppError("Phone verification is invalid or expired.", 400);
  }

  req.user.phone = phone;
  req.user.phoneVerified = true;
  req.user.tokenVersion += 1;
  await req.user.save();
  await challenge.deleteOne();
  createSession(req.user, res);

  res.json({ phoneUpdated: true });
});
