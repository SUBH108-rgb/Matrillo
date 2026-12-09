// Keep the route layer thin; medicine validation and stock updates live in the controller.
const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const { allowRoles } = require("../middleware/roles");
const controller = require("../controllers/medicine.controller");

router.use(protect, allowRoles("patient"));
// GET /api/medicines — list the patient's schedules, stock and dose history.
router.get("/", controller.list);
// POST /api/medicines — add a schedule with dose times and starting stock.
router.post("/", controller.create);
// PUT /api/medicines/:id — edit medicine details, schedule or remaining stock.
router.put("/:id", controller.update);
// PATCH /api/medicines/:id — record one dated dose as taken or skipped.
router.patch("/:id", controller.recordDose);
// DELETE /api/medicines/:id — delete the medicine and its dose history.
router.delete("/:id", controller.remove);

module.exports = router;
