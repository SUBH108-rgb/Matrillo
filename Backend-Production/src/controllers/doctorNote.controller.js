// Keep doctor notes private to the doctor account that created them.
const DoctorNote = require("../models/DoctorNote");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

// The doctor page shows the latest private note saved by this doctor account.
// Keep each doctor's notes private to their own account.
exports.list = asyncHandler(async (req, res) => {
  const note = await DoctorNote.findOne({ doctor: req.user.id }).sort({ createdAt: -1 }).lean();
  res.json({ note: note ? { text: note.note, created_at: note.createdAt } : null });
});

// Save a short note after checking the request text.
exports.create = asyncHandler(async (req, res) => {
  const note = String(req.body.note || "").trim();
  if (!note || note.length > 300) throw new AppError("Enter a note of up to 300 characters.", 400);
  const saved = await DoctorNote.create({ doctor: req.user.id, note });
  res.status(201).json({ saved: true, note: { text: saved.note, created_at: saved.createdAt } });
});
