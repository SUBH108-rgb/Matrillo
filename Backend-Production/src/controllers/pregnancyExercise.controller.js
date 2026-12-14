// Patient-only exercise reminders; each reminder keeps its own optional sound.
const mongoose = require("mongoose");
const PregnancyExercise = require("../models/PregnancyExercise");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const MAX_SOUND_BYTES = 2 * 1024 * 1024;

function cleanFileName(value) {
  return String(value || "exercise-alarm")
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")
    .slice(0, 180) || "exercise-alarm";
}

function readSound(sound) {
  if (!sound || !sound.data) return null;
  const fileName = cleanFileName(sound.fileName);
  const contentType = String(sound.contentType || "").trim().toLowerCase();
  const encoded = String(sound.data);
  if (!/^audio\/[a-z0-9.+-]+$/.test(contentType) ||
      encoded.length > Math.ceil(MAX_SOUND_BYTES * 4 / 3) + 8 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4 !== 0) {
    throw new AppError("Choose a valid audio file smaller than 2 MB.", 400);
  }
  const data = Buffer.from(encoded, "base64");
  if (!data.length || data.length >= MAX_SOUND_BYTES || data.toString("base64") !== encoded) {
    throw new AppError("Choose an audio file smaller than 2 MB.", 400);
  }
  return { fileName, contentType, data };
}

function readPayload(body = {}) {
  const name = String(body.name || "").trim();
  const duration = String(body.duration || "").trim();
  const reminderTime = String(body.reminderTime || "").trim();
  const reminderEnabled = body.reminderEnabled;
  if (!name || name.length > 120 || !duration || duration.length > 60 ||
      (reminderTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(reminderTime)) ||
      typeof reminderEnabled !== "boolean" || (reminderEnabled && !reminderTime)) {
    throw new AppError("Enter the exercise, duration and a valid time, or turn its reminder off.", 400);
  }
  return { name, duration, reminderTime, reminderEnabled };
}

function validateId(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError("Exercise was not found.", 404);
}

function publicExercise(exercise) {
  return {
    id: String(exercise._id),
    name: exercise.name,
    duration: exercise.duration,
    reminderTime: exercise.reminderTime,
    reminderEnabled: exercise.reminderEnabled,
    hasSound: Boolean(exercise.soundName),
    soundName: exercise.soundName,
    createdAt: exercise.createdAt,
    updatedAt: exercise.updatedAt
  };
}

// Only return exercise schedules owned by this patient; the audio bytes stay private.
exports.list = asyncHandler(async (req, res) => {
  const exercises = await PregnancyExercise.find({ patient: req.user.id })
    .sort({ reminderTime: 1, createdAt: 1 }).lean();
  res.json(exercises.map(publicExercise));
});

// Create one exercise and its optional reminder sound.
exports.create = asyncHandler(async (req, res) => {
  const data = readPayload(req.body);
  const sound = readSound(req.body.sound);
  const exercise = await PregnancyExercise.create({
    patient: req.user.id,
    ...data,
    soundName: sound ? sound.fileName : "",
    soundType: sound ? sound.contentType : "",
    soundData: sound ? sound.data : undefined
  });
  res.status(201).json(publicExercise(exercise));
});

// Change this patient's exercise or alarm without removing an existing sound by accident.
exports.update = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  if (req.body.removeSound !== undefined && typeof req.body.removeSound !== "boolean") {
    throw new AppError("Sound removal choice is invalid.", 400);
  }
  if (req.body.sound && req.body.removeSound) throw new AppError("Replace the alarm or use the default tone, not both.", 400);

  const exercise = await PregnancyExercise.findOne({ _id: req.params.id, patient: req.user.id });
  if (!exercise) throw new AppError("Exercise was not found.", 404);
  const data = readPayload(req.body);
  const sound = readSound(req.body.sound);
  Object.assign(exercise, data);
  if (sound) {
    exercise.soundName = sound.fileName;
    exercise.soundType = sound.contentType;
    exercise.soundData = sound.data;
  } else if (req.body.removeSound === true) {
    exercise.soundName = "";
    exercise.soundType = "";
    exercise.set("soundData", undefined);
    exercise.markModified("soundData");
  }
  await exercise.save();
  res.json(publicExercise(exercise));
});

// Return one exercise alarm file only to its patient owner.
exports.sound = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  const exercise = await PregnancyExercise.findOne({ _id: req.params.id, patient: req.user.id }).select("+soundData");
  if (!exercise || !exercise.soundData) throw new AppError("This exercise has no custom alarm sound.", 404);
  res.set({
    "Content-Type": exercise.soundType,
    "Content-Disposition": `inline; filename="${cleanFileName(exercise.soundName)}"`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store"
  });
  res.send(exercise.soundData);
});

// Remove one exercise schedule and its custom sound.
exports.remove = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  const removed = await PregnancyExercise.findOneAndDelete({ _id: req.params.id, patient: req.user.id });
  if (!removed) throw new AppError("Exercise was not found.", 404);
  res.json({ deleted: true, id: String(removed._id) });
});
