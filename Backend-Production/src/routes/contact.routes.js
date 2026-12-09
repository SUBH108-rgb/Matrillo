// Patient-owned trusted-person and clinic contacts.
const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const { allowRoles } = require("../middleware/roles");
const controller = require("../controllers/contact.controller");

router.use(protect, allowRoles("patient"));

// GET /api/contacts — load the signed-in patient's saved contact cards.
router.get("/", controller.list);
// POST /api/contacts — add a contact or update that contact type.
router.post("/", controller.save);
// DELETE /api/contacts/:type — delete one trusted-person or doctor contact.
router.delete("/:type", controller.remove);

module.exports = router;
