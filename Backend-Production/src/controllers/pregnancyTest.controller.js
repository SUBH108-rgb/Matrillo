// Patient-only pregnancy test list, notes and uploaded report photos.
const mongoose = require("mongoose");
const PregnancyTest = require("../models/PregnancyTest");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function cleanFileName(value) {
  const base = String(value || "report-photo").split(/[\\/]/).pop();
  return base.replace(/[^a-zA-Z0-9._ ()-]/g, "_").slice(0, 140) || "report-photo";
}

function matchesImageType(type, bytes) {
  if (type === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (type === "image/webp") return bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  return false;
}

function readPhoto(photo) {
  if (!photo || !photo.data) return null;
  const contentType = String(photo.contentType || "").toLowerCase();
  const encoded = String(photo.data);
  if (!allowedTypes.has(contentType) || encoded.length > Math.ceil(MAX_PHOTO_BYTES * 4 / 3) + 8 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new AppError("Choose a JPG, PNG, or WebP report photo up to 5 MB.", 400);
  }
  const data = Buffer.from(encoded, "base64");
  if (!data.length || data.length > MAX_PHOTO_BYTES || data.toString("base64") !== encoded || !matchesImageType(contentType, data)) {
    throw new AppError("Report photo is invalid or larger than 5 MB.", 400);
  }
  return { data, contentType, fileName: cleanFileName(photo.fileName) };
}

function validateId(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError("Pregnancy test was not found.", 404);
}

function validatePayload(body = {}) {
  const name = String(body.name || "").trim();
  const stage = String(body.stage || "As advised").trim();
  const testDate = String(body.testDate || "").trim();
  const status = String(body.status || "planned").trim();
  const notes = String(body.notes || "").trim();
  const validDate = !testDate || (/^\d{4}-\d{2}-\d{2}$/.test(testDate) &&
    !Number.isNaN(new Date(`${testDate}T00:00:00.000Z`).getTime()) &&
    new Date(`${testDate}T00:00:00.000Z`).toISOString().slice(0, 10) === testDate);

  if (!name || name.length > 120 || !stage || stage.length > 80 || !validDate ||
      !["planned", "completed"].includes(status) || notes.length > 2000) {
    throw new AppError("Enter a test name, valid date, status, and note within the limits.", 400);
  }
  return { name, stage, testDate, status, notes };
}

function publicTest(test) {
  return {
    id: String(test._id),
    name: test.name,
    stage: test.stage,
    testDate: test.testDate,
    status: test.status,
    notes: test.notes,
    hasPhoto: Boolean(test.photoName),
    photoName: test.photoName,
    createdAt: test.createdAt,
    updatedAt: test.updatedAt
  };
}

// List only the current patient's test records and report labels.
exports.list = asyncHandler(async (req, res) => {
  const tests = await PregnancyTest.find({ patient: req.user.id }).sort({ testDate: 1, createdAt: -1 }).lean();
  res.json(tests.map(publicTest));
});

// Save a test, optional note and optional report photo under this patient.
exports.create = asyncHandler(async (req, res) => {
  const data = validatePayload(req.body);
  const photo = readPhoto(req.body.photo);
  const saved = await PregnancyTest.create({
    patient: req.user.id,
    ...data,
    photoName: photo ? photo.fileName : "",
    photoType: photo ? photo.contentType : "",
    photoData: photo ? photo.data : undefined
  });
  res.status(201).json(publicTest(saved));
});

// Edit the test name, timing, note, status or its attached report photo.
exports.update = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  if (req.body.removePhoto !== undefined && typeof req.body.removePhoto !== "boolean") {
    throw new AppError("Photo removal choice is invalid.", 400);
  }
  if (req.body.photo && req.body.removePhoto) throw new AppError("Replace the report photo or remove it, not both at once.", 400);

  const test = await PregnancyTest.findOne({ _id: req.params.id, patient: req.user.id });
  if (!test) throw new AppError("Pregnancy test was not found.", 404);
  const data = validatePayload(req.body);
  const photo = readPhoto(req.body.photo);
  Object.assign(test, data);
  if (photo) {
    test.photoName = photo.fileName;
    test.photoType = photo.contentType;
    test.photoData = photo.data;
  } else if (req.body.removePhoto === true) {
    test.photoName = "";
    test.photoType = "";
    test.set("photoData", undefined);
    test.markModified("photoData");
  }
  await test.save();
  res.json(publicTest(test));
});

// Permanently remove one test entry and its stored report image.
exports.remove = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  const removed = await PregnancyTest.findOneAndDelete({ _id: req.params.id, patient: req.user.id });
  if (!removed) throw new AppError("Pregnancy test was not found.", 404);
  res.json({ deleted: true, id: String(removed._id) });
});

// Stream one report image only to the patient who owns it.
exports.photo = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  const test = await PregnancyTest.findOne({ _id: req.params.id, patient: req.user.id }).select("+photoData");
  if (!test || !test.photoData) throw new AppError("Report photo was not found.", 404);
  res.set({
    "Content-Type": test.photoType,
    "Content-Disposition": `inline; filename="${cleanFileName(test.photoName)}"`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store"
  });
  res.send(test.photoData);
});
