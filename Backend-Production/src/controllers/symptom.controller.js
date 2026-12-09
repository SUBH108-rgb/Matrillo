// List and save the symptom entries reported by the signed-in patient.
const Symptom = require("../models/Symptom");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

// Show the most recent symptom entries saved by this patient.
exports.list = asyncHandler(async (req, res) => {
  const entries = await Symptom.find({ patient: req.user.id }).sort({ createdAt: -1 });
  res.json(entries);
});

// Check required symptom details and store them under the signed-in patient.
exports.create = asyncHandler(async (req, res) => {
  const body = req.body;
  const name = String(body.name || "").trim();
  const startedAt = String(body.started_at || "");

  if (!name || !startedAt) {
    throw new AppError("Symptom name and start time are required.", 400);
  }

  const entry = await Symptom.create({
    patient: req.user.id,
    name,
    started_at: startedAt,
    duration: String(body.duration || ""),
    intensity: String(body.intensity || ""),
    notes: String(body.notes || "")
  });

  res.status(201).json(entry);
});
