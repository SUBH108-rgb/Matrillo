// Patients can upload prescriptions; connected family and doctor accounts can send the patient a message or file.
const mongoose = require("mongoose");
const CareMessage = require("../models/CareMessage");
const Invite = require("../models/Invite");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

function cleanFileName(value) {
  const base = String(value || "attachment").split(/[\\/]/).pop();
  return base.replace(/[^a-zA-Z0-9._ ()-]/g, "_").slice(0, 140) || "attachment";
}

function matchesFileType(type, bytes) {
  if (type === "application/pdf") return bytes.subarray(0, 5).toString("ascii") === "%PDF-";
  if (type === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (type === "image/webp") return bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  return false;
}

function readAttachment(file) {
  if (!file || !file.data) return null;
  const contentType = String(file.contentType || "").toLowerCase();
  if (!allowedTypes.has(contentType)) {
    throw new AppError("Upload a PDF, JPG, PNG, or WebP file.", 400);
  }
  const encoded = String(file.data);
  if (encoded.length > Math.ceil(MAX_FILE_BYTES * 4 / 3) + 8 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new AppError("File is too large or could not be read. Maximum file size is 5 MB.", 400);
  }
  const data = Buffer.from(encoded, "base64");
  if (!data.length || data.length > MAX_FILE_BYTES || !matchesFileType(contentType, data)) {
    throw new AppError("File content does not match its type, or it is larger than 5 MB.", 400);
  }
  return { data, contentType, fileName: cleanFileName(file.fileName) };
}

async function connectedPatient(user, patientId) {
  const filter = { kind: user.role, redeemedBy: user.id };
  if (patientId) {
    if (!mongoose.isValidObjectId(patientId)) throw new AppError("Patient selection is invalid.", 400);
    filter.patient = patientId;
  }
  const invite = await Invite.findOne(filter).sort({ redeemedAt: -1 }).lean();
  if (!invite) throw new AppError("Connect to this patient with their invite code first.", 403);
  return invite.patient;
}

async function canSendToPatient(user, patientId) {
  return Invite.exists({ kind: user.role, redeemedBy: user.id, patient: patientId });
}

function publicMessage(message) {
  return {
    id: String(message._id),
    senderName: message.sender && message.sender.name ? message.sender.name : "Account",
    senderRole: message.senderRole,
    kind: message.kind,
    text: message.text,
    fileName: message.fileName,
    contentType: message.contentType,
    createdAt: message.createdAt
  };
}

exports.list = asyncHandler(async (req, res) => {
  let filter;
  if (req.user.role === "patient") {
    filter = { patient: req.user.id };
  } else if (["family", "doctor"].includes(req.user.role)) {
    const patient = await connectedPatient(req.user, req.query.patientId);
    filter = { patient, sender: req.user.id };
  } else {
    throw new AppError("This account cannot access care messages.", 403);
  }

  const messages = await CareMessage.find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .populate("sender", "name")
    .lean();
  res.json(messages.map(publicMessage));
});

exports.create = asyncHandler(async (req, res) => {
  const user = req.user;
  const kind = String(req.body.kind || "");
  const text = String(req.body.text || "").trim();
  if (text.length > 1000) throw new AppError("Message must be 1000 characters or fewer.", 400);
  if (!["patient", "family", "doctor"].includes(user.role)) {
    throw new AppError("This account cannot send care messages.", 403);
  }

  let patient;
  if (user.role === "patient") {
    if (kind !== "prescription") throw new AppError("Patients can upload a prescription here.", 400);
    patient = user.id;
  } else {
    if (kind !== "message") throw new AppError("Family and doctor accounts can send a message here.", 400);
    patient = await connectedPatient(user, req.body.patientId);
  }

  const attachment = readAttachment(req.body.attachment);
  if (kind === "prescription" && !attachment) throw new AppError("Choose the prescription file first.", 400);
  if (!text && !attachment) throw new AppError("Write a note or attach a file before sending.", 400);

  const saved = await CareMessage.create({
    patient,
    sender: user.id,
    senderRole: user.role,
    kind,
    text,
    fileName: attachment ? attachment.fileName : "",
    contentType: attachment ? attachment.contentType : "",
    attachmentData: attachment ? attachment.data : undefined
  });
  await saved.populate("sender", "name");
  res.status(201).json({ saved: true, message: publicMessage(saved) });
});

exports.file = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError("File was not found.", 404);
  let message;
  if (req.user.role === "patient") {
    message = await CareMessage.findOne({ _id: req.params.id, patient: req.user.id }).select("+attachmentData");
  } else if (["family", "doctor"].includes(req.user.role)) {
    message = await CareMessage.findOne({
      _id: req.params.id,
      sender: req.user.id,
      senderRole: req.user.role
    }).select("+attachmentData");
    if (message && !(await canSendToPatient(req.user, message.patient))) message = null;
  } else {
    throw new AppError("This account cannot access care files.", 403);
  }

  if (!message || !message.attachmentData) throw new AppError("File was not found.", 404);
  res.set({
    "Content-Type": message.contentType,
    "Content-Disposition": `inline; filename="${cleanFileName(message.fileName)}"`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store"
  });
  res.send(message.attachmentData);
});

// Patients can remove items from their inbox; connected senders can remove only their own sent note.
exports.remove = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError("Message was not found.", 404);
  if (req.user.role === "patient") {
    const removed = await CareMessage.findOneAndDelete({
      _id: req.params.id,
      patient: req.user.id,
      $or: [
        { sender: req.user.id, senderRole: "patient", kind: "prescription" },
        { senderRole: { $in: ["family", "doctor"] }, kind: "message" }
      ]
    });
    if (!removed) throw new AppError("Message was not found or cannot be removed from this account.", 404);
    return res.json({ deleted: true, id: String(removed._id) });
  }

  if (!["family", "doctor"].includes(req.user.role)) {
    throw new AppError("This account cannot delete care messages.", 403);
  }
  const message = await CareMessage.findOne({
    _id: req.params.id,
    sender: req.user.id,
    senderRole: req.user.role,
    kind: "message"
  });
  if (!message || !(await canSendToPatient(req.user, message.patient))) {
    throw new AppError("Message was not found or cannot be removed from this account.", 404);
  }
  await CareMessage.deleteOne({ _id: message._id, sender: req.user.id });
  res.json({ deleted: true, id: String(message._id) });
});

// A connected family member or doctor can edit only their own message to this patient.
exports.updateSentMessage = asyncHandler(async (req, res) => {
  if (!["family", "doctor"].includes(req.user.role)) {
    throw new AppError("Only a connected family member or doctor can edit a sent message.", 403);
  }
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError("Message was not found.", 404);
  const message = await CareMessage.findOne({
    _id: req.params.id,
    sender: req.user.id,
    senderRole: req.user.role,
    kind: "message"
  });
  if (!message || !(await canSendToPatient(req.user, message.patient))) {
    throw new AppError("Message was not found.", 404);
  }
  const patient = message.patient;
  if (req.body.removeAttachment !== undefined && typeof req.body.removeAttachment !== "boolean") {
    throw new AppError("Attachment removal choice is invalid.", 400);
  }
  if (req.body.attachment && req.body.removeAttachment) {
    throw new AppError("Replace a file or remove it, not both at once.", 400);
  }
  if (req.body.text !== undefined) {
    const text = String(req.body.text).trim();
    if (text.length > 1000) throw new AppError("Message must be 1000 characters or fewer.", 400);
    message.text = text;
  }
  if (req.body.attachment) {
    const attachment = readAttachment(req.body.attachment);
    message.fileName = attachment.fileName;
    message.contentType = attachment.contentType;
    message.attachmentData = attachment.data;
  }
  if (req.body.removeAttachment === true) {
    message.fileName = "";
    message.contentType = "";
    message.set("attachmentData", undefined);
    message.markModified("attachmentData");
  }
  if (!req.body.text && !req.body.attachment && req.body.removeAttachment !== true) {
    throw new AppError("Choose a message change first.", 400);
  }
  if (!message.text && !message.fileName) {
    if (req.body.removeAttachment === true) {
      await CareMessage.deleteOne({ _id: message._id, patient, sender: req.user.id });
      return res.json({ updated: true, deleted: true });
    }
    throw new AppError("Message cannot be empty. Keep some text or an attachment.", 400);
  }
  await message.save();
  res.json({ updated: true, deleted: false, id: String(message._id) });
});
