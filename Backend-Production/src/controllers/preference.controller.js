// Save account-level language and reminder choices, plus the selected reminder sound.
const UserPreference = require("../models/UserPreference");
const ReminderSound = require("../models/ReminderSound");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const allowedSettings = ["medicine", "medicineNames", "weeklyNote"];

// Return saved account preferences, with defaults for a new account.
exports.get = asyncHandler(async (req, res) => {
  // Give every signed-in account a preference record so the UI has one place to read and update.
  const preference = await UserPreference.findOneAndUpdate(
    { user: req.user.id },
    { $setOnInsert: { user: req.user.id } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  ).lean();
  res.json({
    language: preference?.language || "en",
    settings: preference?.settings || {
      medicine: false,
      medicineNames: false,
      weeklyNote: false
    },
    configured: {
      language: preference?.languageConfigured === true,
      settings: preference?.settingsConfigured === true
    }
  });
});

// Validate and save only the preference fields supported by the frontend.
exports.update = asyncHandler(async (req, res) => {
  const update = {};
  if (req.body.language !== undefined) {
    if (!["en", "hi"].includes(req.body.language)) throw new AppError("Language must be en or hi.", 400);
    update.language = req.body.language;
    update.languageConfigured = true;
  }
  if (req.body.settings !== undefined) {
    if (!req.body.settings || typeof req.body.settings !== "object" || Array.isArray(req.body.settings)) {
      throw new AppError("Settings must be an object.", 400);
    }
    for (const [key, value] of Object.entries(req.body.settings)) {
      if (!allowedSettings.includes(key) || typeof value !== "boolean") {
        throw new AppError("A reminder setting is invalid.", 400);
      }
      update[`settings.${key}`] = value;
    }
    update.settingsConfigured = true;
  }
  const preference = await UserPreference.findOneAndUpdate(
    { user: req.user.id },
    { $set: update, $setOnInsert: { user: req.user.id } },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true }
  );
  res.json({
    saved: true,
    language: preference.language,
    settings: preference.settings,
    configured: {
      language: preference.languageConfigured,
      settings: preference.settingsConfigured
    }
  });
});

// Send the saved sound as a data URL so the browser can play it.
exports.getSound = asyncHandler(async (req, res) => {
  const sound = await ReminderSound.findOne({ user: req.user.id });
  if (!sound) return res.status(404).json({ error: "No saved reminder sound." });
  res.json({
    file_name: sound.fileName,
    content_type: sound.contentType,
    data_url: `data:${sound.contentType};base64,${sound.data.toString("base64")}`
  });
});

// Check the uploaded audio format and size before storing it in MongoDB.
exports.saveSound = asyncHandler(async (req, res) => {
  // Strip filename characters that could be unsafe when displayed or downloaded.
  const fileName = String(req.body.file_name || "reminder-audio")
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")
    .slice(0, 180);
  const dataUrl = String(req.body.data_url || "");
  const match = dataUrl.match(/^data:(audio\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/]*={0,2})$/);
  if (!match) throw new AppError("Choose a valid audio file.", 400);
  const data = Buffer.from(match[2], "base64");
  // Keep each sound small enough to fit comfortably in a MongoDB document.
  if (!data.length || data.length > 8 * 1024 * 1024) {
    throw new AppError("Audio file must be 8 MB or smaller.", 400);
  }
  await ReminderSound.findOneAndUpdate(
    { user: req.user.id },
    {
      $set: { fileName, contentType: match[1], data },
      $setOnInsert: { user: req.user.id }
    },
    { upsert: true, returnDocument: "after", runValidators: true }
  );
  res.json({ saved: true, file_name: fileName });
});

// Remove the custom sound without changing other account preferences.
exports.deleteSound = asyncHandler(async (req, res) => {
  await ReminderSound.deleteOne({ user: req.user.id });
  res.json({ deleted: true });
});
