// Only verified doctors can read or add their private account notes.
const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const { allowRoles } = require("../middleware/roles");
const controller = require("../controllers/doctorNote.controller");

router.use(protect, allowRoles("doctor"));
// GET /api/doctor/notes — list notes owned by this verified doctor.
router.get("/notes", controller.list);
// POST /api/doctor/notes — save a private note to this doctor's account.
router.post("/notes", controller.create);
module.exports = router;
