// Profile records are private to the signed-in patient.
const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const { allowRoles } = require("../middleware/roles");
const controller = require("../controllers/profile.controller");

router.use(protect, allowRoles("patient"));
// GET /api/profile — load the signed-in patient's pregnancy profile.
router.get("/", controller.get);
// POST /api/profile — create or update profile details and photo.
router.post("/", controller.save);

module.exports = router;
