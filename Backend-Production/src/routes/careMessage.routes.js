// Care files and messages require an active signed-in account; controllers limit them to the patient connection.
const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const controller = require("../controllers/careMessage.controller");

router.use(protect);
// GET /api/care-messages — patient inbox or this connected sender's own messages.
router.get("/", controller.list);
// POST /api/care-messages — patient prescription upload or connected family/doctor message.
router.post("/", controller.create);
// DELETE /api/care-messages/:id — patient removes an inbox item or sender removes their own sent message.
router.delete("/:id", controller.remove);
// PATCH /api/care-messages/sent/:id — edit own text or remove/replace its attachment.
router.patch("/sent/:id", controller.updateSentMessage);
// GET /api/care-messages/:id/file — return a file only to its patient or original sender.
router.get("/:id/file", controller.file);
module.exports = router;
