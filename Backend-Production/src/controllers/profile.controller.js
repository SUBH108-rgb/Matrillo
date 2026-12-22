// Read and update the signed-in patient's pregnancy profile.
const Profile = require("../models/PregnancyProfile");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

// Treat due dates as calendar dates so timezone changes do not shift pregnancy tracking.
// Accept a calendar date only when it matches YYYY-MM-DD and is real.
function isValidDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// A due date marks 40 weeks; use it to estimate the current week and trimester.
function trackingFromDueDate(dueDate) {
  if (!dueDate || !isValidDateOnly(dueDate)) return {};
  const today = new Date();
  const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const due = new Date(`${dueDate}T00:00:00.000Z`).getTime();
  const daysRemaining = Math.ceil((due - todayUtc) / 86400000);
  const elapsedDays = 280 - daysRemaining;
  const week = Math.max(1, Math.min(42, Math.ceil(elapsedDays / 7)));
  return {
    pregnancy_week: week,
    days_remaining: Math.max(0, daysRemaining),
    trimester: week <= 13 ? 1 : week <= 27 ? 2 : 3,
    tracking_source: "due_date"
  };
}

// Calculate completed years from the saved calendar date, without storing a stale age.
function ageFromDateOfBirth(dateOfBirth) {
  if (!dateOfBirth || !isValidDateOnly(dateOfBirth)) return null;
  const today = new Date();
  const birth = new Date(`${dateOfBirth}T00:00:00.000Z`);
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  if (today.getUTCMonth() < birth.getUTCMonth() ||
      (today.getUTCMonth() === birth.getUTCMonth() && today.getUTCDate() < birth.getUTCDate())) age--;
  return age >= 0 ? age : null;
}

// Load saved profile fields and refresh pregnancy tracking values when possible.
exports.get = asyncHandler(async (req, res) => {
  // Older accounts may not have a profile yet; seed it from their account name.
  const p = await Profile.findOneAndUpdate(
    { patient: req.user.id },
    { $setOnInsert: { patient: req.user.id, name: req.user.name } },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true }
  );
  const tracking = trackingFromDueDate(p.due_date);
  if (tracking.pregnancy_week && tracking.pregnancy_week !== p.pregnancy_week) {
    p.pregnancy_week = tracking.pregnancy_week;
    await p.save();
  }
  res.json({
    name: p.name,
    date_of_birth: p.date_of_birth || "",
    age: ageFromDateOfBirth(p.date_of_birth),
    pregnancy_week: tracking.pregnancy_week || p.pregnancy_week,
    due_date: p.due_date,
    days_remaining: tracking.days_remaining,
    trimester: tracking.trimester,
    tracking_source: tracking.tracking_source || "manual",
    photo_data: p.photo_data
  });
});

// Validate and upsert the one profile record for this patient.
exports.save = asyncHandler(async (req, res) => {
  const { name, date_of_birth, pregnancy_week, due_date, photo_data } = req.body;
  const week = pregnancy_week === "" || pregnancy_week === null || pregnancy_week === undefined
    ? 0 : Number(pregnancy_week);
  const dateOfBirth = date_of_birth === undefined ? undefined : String(date_of_birth || "").trim();
  const dueDate = String(due_date || "").trim();

  if (!String(name || "").trim() ||
      (!dueDate && !week) ||
      (week && (!Number.isInteger(week) || week < 1 || week > 42)) ||
      (dateOfBirth && (!isValidDateOnly(dateOfBirth) || dateOfBirth > new Date().toISOString().slice(0, 10))) ||
      (dueDate && !isValidDateOnly(dueDate))) {
    throw new AppError("Enter a name, a valid date of birth, and either a valid due date or a pregnancy week from 1 to 42.", 400);
  }

  const photo = photo_data === undefined ? undefined : String(photo_data || "");
  if (photo && (photo.length > 600000 || !/^data:image\/(jpeg|png|webp);base64,/.test(photo))) {
    throw new AppError("Use a small JPG, PNG or WebP profile image.", 400);
  }

  const tracking = trackingFromDueDate(dueDate);
  const update = {
    name: String(name).trim(),
    pregnancy_week: tracking.pregnancy_week || week || null,
    due_date: dueDate
  };
  if (dateOfBirth !== undefined) update.date_of_birth = dateOfBirth;
  if (photo !== undefined) update.photo_data = photo;

  const saved = await Profile.findOneAndUpdate(
    { patient: req.user.id },
    { $set: update, $setOnInsert: { patient: req.user.id, isActive: true } },
    { upsert: true, returnDocument: "after", runValidators: true }
  );

  res.json({
    saved: true,
    date_of_birth: saved.date_of_birth || "",
    age: ageFromDateOfBirth(saved.date_of_birth),
    pregnancy_week: tracking.pregnancy_week || saved.pregnancy_week,
    days_remaining: tracking.days_remaining,
    trimester: tracking.trimester,
    tracking_source: tracking.tracking_source || "manual"
  });
});
