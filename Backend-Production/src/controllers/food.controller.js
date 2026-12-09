// Food guide entries are kept under the patient account that created them.
const Food = require("../models/FoodGuidance");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

// Load this patient's guide in month and creation order.
exports.list = asyncHandler(async (req, res) => {
  const entries = await Food.find({ patient: req.user.id }).sort({ createdAt: -1 });
  res.json(entries);
});

// Validate the month and text before storing a guide entry.
exports.create = asyncHandler(async (req, res) => {
  const body = req.body;
  const month = Number(body.pregnancy_month);
  const category = String(body.category || "").trim();
  const title = String(body.title || "").trim();
  const details = String(body.details || "").trim();

  if (!Number.isInteger(month) || month < 1 || month > 9 || !category || !title || !details) {
    throw new AppError("Enter month 1-9, category, title and details.", 400);
  }

  const entry = await Food.create({
    patient: req.user.id,
    pregnancy_month: month,
    category,
    title,
    details,
    source: String(body.source || "").trim()
  });

  res.status(201).json(entry);
});

// Delete only the requested entry if it belongs to the current patient.
exports.remove = asyncHandler(async (req, res) => {
  const entry = await Food.findOneAndDelete({ _id: req.params.id, patient: req.user.id });
  if (!entry) throw new AppError("Food note not found.", 404);
  res.json({ saved: true });
});
