// Food guidance is patient-owned, so every request must carry a patient session.
const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const { allowRoles } = require("../middleware/roles");
const controller = require("../controllers/food.controller");

router.use(protect, allowRoles("patient"));
// GET /api/food-guidance — load this patient's food guide entries.
router.get("/", controller.list);
// POST /api/food-guidance — add one food guide entry.
router.post("/", controller.create);
// DELETE /api/food-guidance/:id — remove one entry owned by this patient.
router.delete("/:id", controller.remove);

module.exports = router;
