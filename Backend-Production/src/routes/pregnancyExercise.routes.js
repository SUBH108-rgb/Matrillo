// Exercise schedules and their alarms belong to patient accounts only.
const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const { allowRoles } = require("../middleware/roles");
const controller = require("../controllers/pregnancyExercise.controller");

router.use(protect, allowRoles("patient"));
// GET /api/pregnancy-exercises — list this patient's exercise reminders.
router.get("/", controller.list);
// POST /api/pregnancy-exercises — add an exercise and its separate alarm.
router.post("/", controller.create);
// GET /api/pregnancy-exercises/:id/sound — stream this exercise's private alarm sound.
router.get("/:id/sound", controller.sound);
// PATCH /api/pregnancy-exercises/:id — update its name, duration or reminder.
router.patch("/:id", controller.update);
// DELETE /api/pregnancy-exercises/:id — delete this exercise and its alarm.
router.delete("/:id", controller.remove);

module.exports = router;
