// Account preferences and the optional reminder sound share the same signed-in user.
const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const controller = require("../controllers/preference.controller");

router.use(protect);
// GET /api/preferences — load this account's language and reminder switches.
router.get("/", controller.get);
// PUT /api/preferences — save language or reminder switch changes.
router.put("/", controller.update);
// GET /api/preferences/reminder-sound — load the saved reminder audio.
router.get("/reminder-sound", controller.getSound);
// PUT /api/preferences/reminder-sound — save a custom reminder audio file.
router.put("/reminder-sound", controller.saveSound);
// DELETE /api/preferences/reminder-sound — remove the saved audio file.
router.delete("/reminder-sound", controller.deleteSound);
module.exports = router;
