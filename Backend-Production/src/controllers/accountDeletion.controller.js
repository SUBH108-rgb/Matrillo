// Remove one account and every MongoDB record owned by that account or its links.
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Profile = require("../models/PregnancyProfile");
const Medicine = require("../models/Medicine");
const Symptom = require("../models/Symptom");
const FoodGuidance = require("../models/FoodGuidance");
const Contact = require("../models/Contact");
const SharingPreference = require("../models/SharingPreference");
const Invite = require("../models/Invite");
const CareMessage = require("../models/CareMessage");
const DoctorNote = require("../models/DoctorNote");
const PregnancyTest = require("../models/PregnancyTest");
const PregnancyExercise = require("../models/PregnancyExercise");
const UserPreference = require("../models/UserPreference");
const ReminderSound = require("../models/ReminderSound");
const OtpChallenge = require("../models/OtpChallenge");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const { clearSession } = require("../services/session.service");

exports.remove = asyncHandler(async (req, res) => {
  const confirmation = String(req.body.confirmation || "");
  const password = String(req.body.password || "");
  if (confirmation !== "DELETE" || !password) {
    throw new AppError("Type DELETE and enter your current password to continue.", 400);
  }

  const user = await User.findById(req.user._id).select("+passwordHash");
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError("Current password is incorrect.", 401);
  }

  const accountId = user._id;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      // Every patient-owned page has its own collection, so remove each by owner id.
      const patientRecords = [
        [Profile, { patient: accountId }],
        [Medicine, { patient: accountId }],
        [Symptom, { patient: accountId }],
        [FoodGuidance, { patient: accountId }],
        [Contact, { patient: accountId }],
        [SharingPreference, { patient: accountId }],
        [PregnancyTest, { patient: accountId }],
        [PregnancyExercise, { patient: accountId }]
      ];
      for (const [Model, filter] of patientRecords) {
        await Model.deleteMany(filter).session(session);
      }

      // Remove both received and sent files/messages, and all patient connections.
      await CareMessage.deleteMany({
        $or: [{ patient: accountId }, { sender: accountId }]
      }).session(session);
      await Invite.deleteMany({
        $or: [{ patient: accountId }, { redeemedBy: accountId }]
      }).session(session);

      // Preferences and private notes belong to the signed-in account itself.
      await UserPreference.deleteMany({ user: accountId }).session(session);
      await ReminderSound.deleteMany({ user: accountId }).session(session);
      await DoctorNote.deleteMany({ doctor: accountId }).session(session);
      if (user.phone) await OtpChallenge.deleteMany({ phone: user.phone }).session(session);
      await OtpChallenge.deleteMany({ "payload.userId": String(accountId) }).session(session);
      await User.deleteOne({ _id: accountId }).session(session);
    });
  } finally {
    await session.endSession();
  }

  clearSession(res);
  res.json({ deleted: true });
});
