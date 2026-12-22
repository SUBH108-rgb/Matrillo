// Contact operations only read or change the signed-in patient's records.
const Contact = require("../models/Contact");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

// Return the trusted-person and doctor records in the shape the page displays.
exports.list = asyncHandler(async (req, res) => {
  const rows = await Contact.find({ patient: req.user.id }).lean();
  const contacts = {};

  rows.forEach((contact) => {
    contacts[contact.contact_type] = {
      name: contact.name,
      relationship: contact.relationship,
      phone: contact.phone
    };
  });

  res.json(contacts);
});

// Save one contact type; the unique patient/type pair makes this an add or edit.
exports.save = asyncHandler(async (req, res) => {
  const body = req.body;
  const type = String(body.contact_type || "");
  const name = String(body.name || "").trim();
  const phone = String(body.phone || "").trim();

  if (!["emergency", "doctor"].includes(type) || !name || !phone) {
    throw new AppError("Choose emergency or doctor and enter name and phone.", 400);
  }

  await Contact.findOneAndUpdate(
    { patient: req.user.id, contact_type: type },
    {
      $set: {
        name,
        relationship: String(body.relationship || "").trim(),
        phone
      },
      $setOnInsert: { patient: req.user.id, contact_type: type }
    },
    { upsert: true, returnDocument: "after", runValidators: true }
  );

  res.json({ saved: true });
});

// Remove only the selected contact belonging to the signed-in patient.
exports.remove = asyncHandler(async (req, res) => {
  const type = String(req.params.type || "");
  if (!["emergency", "doctor"].includes(type)) {
    throw new AppError("Choose a valid contact type.", 400);
  }

  const result = await Contact.deleteOne({
    patient: req.user.id,
    contact_type: type
  });
  if (!result.deletedCount) throw new AppError("Contact was not found.", 404);

  res.json({ deleted: true, contact_type: type });
});
