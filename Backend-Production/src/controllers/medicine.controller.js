// Validate medicine input and keep stock counts in step with each recorded dose.
const mongoose = require("mongoose");
const Medicine = require("../models/Medicine");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

// All queries include the patient id so one account cannot read another's medicine.
function validateId(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError("Invalid medicine ID.", 400);
}

// Convert and validate the fields accepted by both add and edit forms.
function readPayload(body = {}, { allowEmptyStock = false } = {}) {
  const times = Array.isArray(body.dose_times)
    ? body.dose_times.map((time) => String(time).trim()).filter(Boolean)
    : body.dose_time ? [String(body.dose_time).trim()] : [];
  const stock = Number(body.stock_count);
  const units = Number(body.units_per_dose || 1);
  const name = String(body.name || "").trim();
  const dose = String(body.dose || "").trim();
  const note = String(body.note || "").trim();
  const photo = String(body.photo_data || "");
  const minimumStock = allowEmptyStock ? 0 : 1;

  if (!name || name.length > 120 || !dose || dose.length > 120 ||
      !times.length || times.length > 3 || new Set(times).size !== times.length ||
      times.some((time) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) ||
      !Number.isInteger(stock) || stock < minimumStock ||
      !Number.isFinite(units) || units <= 0 || note.length > 1000) {
    throw new AppError("Enter medicine, dose, 1-3 unique times, valid stock and units per dose.", 400);
  }
  if (photo && (photo.length > 1200000 || !/^data:image\/(jpeg|png|webp);base64,/.test(photo))) {
    throw new AppError("Medicine image is invalid or too large.", 400);
  }
  return { name, dose, times, stock, units, note, photo };
}

// Older records may have one reminder time in dose_time only.
function medicineTimes(medicine) {
  return medicine.dose_times?.length ? medicine.dose_times : [medicine.dose_time].filter(Boolean);
}

// Use the configured local timezone so dose records match the patient's day.
function localDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: process.env.APP_TIME_ZONE || "Asia/Kolkata",
    year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

// Keep the summary flag in sync with each scheduled dose for this date.
function updateTakenStatus(medicine, date) {
  const records = medicine.dose_history || [];
  const today = records.filter((entry) => entry.date === date);
  const times = medicineTimes(medicine);
  medicine.taken = times.length > 0 && times.every((time) =>
    today.some((entry) => entry.dose_time === time && entry.status === "taken")
  );
}

// Load schedules belonging to the signed-in patient only.
exports.list = asyncHandler(async (req, res) => {
  const medicines = await Medicine.find({ patient: req.user.id }).sort({ createdAt: -1 });
  res.json(medicines);
});

// Create a schedule and initialize its stock and dose history.
exports.create = asyncHandler(async (req, res) => {
  const data = readPayload(req.body);
  const medicine = await Medicine.create({
    patient: req.user.id,
    name: data.name,
    dose: data.dose,
    dose_time: data.times[0],
    dose_times: data.times,
    note: data.note,
    photo_data: data.photo,
    stock_initial: data.stock,
    stock_remaining: data.stock,
    units_per_dose: data.units,
    skipped_doses: 0,
    dose_history: [],
    taken: false
  });
  res.status(201).json(medicine);
});

// Update the schedule while preserving the amount already used from the bottle.
exports.update = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  const medicine = await Medicine.findOne({ _id: req.params.id, patient: req.user.id });
  if (!medicine) throw new AppError("Medicine not found.", 404);

  const data = readPayload(req.body, { allowEmptyStock: true });
  // The edit form asks for current tablets remaining. Preserve consumed units
  // in stock_initial so future dose and finish-date calculations stay correct.
  const consumed = Math.max(0, Number(medicine.stock_initial || 0) - Number(medicine.stock_remaining || 0));
  medicine.name = data.name;
  medicine.dose = data.dose;
  medicine.dose_time = data.times[0];
  medicine.dose_times = data.times;
  medicine.note = data.note;
  medicine.photo_data = data.photo;
  medicine.stock_initial = Math.max(1, consumed + data.stock);
  medicine.stock_remaining = data.stock;
  medicine.units_per_dose = data.units;
  updateTakenStatus(medicine, localDateKey());
  await medicine.save();
  res.json(medicine);
});

// Remove a medicine only when it belongs to the current patient.
exports.remove = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  const medicine = await Medicine.findOneAndDelete({ _id: req.params.id, patient: req.user.id });
  if (!medicine) throw new AppError("Medicine not found.", 404);
  res.json({ deleted: true, id: String(medicine._id) });
});

// Record one dose once, then update stock or the skipped-dose count.
exports.recordDose = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  const medicine = await Medicine.findOne({ _id: req.params.id, patient: req.user.id });
  if (!medicine) throw new AppError("Medicine not found.", 404);

  const action = String(req.body.action || (req.body.taken === true ? "taken" : "skip"));
  const date = String(req.body.date || "");
  const time = String(req.body.dose_time || medicine.dose_time);
  const times = medicineTimes(medicine);
  if (!["taken", "skip"].includes(action) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !times.includes(time)) {
    throw new AppError("Dose action, date or reminder time is invalid.", 400);
  }

  medicine.dose_history = medicine.dose_history || [];
  const existing = medicine.dose_history.find((entry) => entry.date === date && entry.dose_time === time);
  if (existing) {
    if (existing.status === action) return res.json(medicine);
    throw new AppError("This dose has already been recorded. Refresh the schedule.", 409);
  }
  if (action === "taken") {
    if (medicine.stock_remaining < medicine.units_per_dose) {
      throw new AppError("Remaining stock is insufficient for this dose.", 400);
    }
    medicine.stock_remaining -= medicine.units_per_dose;
  } else {
    medicine.skipped_doses = Number(medicine.skipped_doses || 0) + 1;
  }
  medicine.dose_history.push({ date, dose_time: time, status: action });
  updateTakenStatus(medicine, date);
  await medicine.save();
  res.json(medicine);
});
