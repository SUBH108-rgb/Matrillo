// Pregnancy test records and report photos are private to patient accounts.
const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const { allowRoles } = require("../middleware/roles");
const controller = require("../controllers/pregnancyTest.controller");

router.use(protect, allowRoles("patient"));
// GET /api/pregnancy-tests — list this patient's test records.
router.get("/", controller.list);
// POST /api/pregnancy-tests — add a named test, note and optional report photo.
router.post("/", controller.create);
// GET /api/pregnancy-tests/:id/photo — securely return one attached report photo.
router.get("/:id/photo", controller.photo);
// PATCH /api/pregnancy-tests/:id — edit or remove this patient's report details/photo.
router.patch("/:id", controller.update);
// DELETE /api/pregnancy-tests/:id — remove this patient's record and its image.
router.delete("/:id", controller.remove);

module.exports = router;
