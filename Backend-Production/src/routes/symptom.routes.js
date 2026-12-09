// Symptom entries are only available to the patient who recorded them.
const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const { allowRoles } = require("../middleware/roles");
const controller = require("../controllers/symptom.controller");

router.use(protect, allowRoles("patient"));
// GET /api/symptoms — list symptom entries saved by this patient.
router.get("/", controller.list);
// POST /api/symptoms — save a new symptom to the patient's record.
router.post("/", controller.create);

module.exports = router;
