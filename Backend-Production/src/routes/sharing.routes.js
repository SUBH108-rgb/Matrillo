// Invite and sharing routes apply a role check before reaching the controller.
const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const { allowRoles } = require("../middleware/roles");
const controller = require("../controllers/sharing.controller");

router.use(protect);

// POST /api/family/invite and /api/doctor/invite — create a one-time invite.
router.post("/family/invite", allowRoles("patient"), controller.createInvite("family"));
router.post("/doctor/invite", allowRoles("patient"), controller.createInvite("doctor"));
// POST /api/family/connect and /api/doctor/connect — redeem an invite code.
router.post("/family/connect", allowRoles("family"), controller.redeemInvite("family"));
router.post("/doctor/connect", allowRoles("doctor"), controller.redeemInvite("doctor"));
// GET /api/family/shared and /api/doctor/shared — read approved patient sections.
router.get("/family/shared", allowRoles("family"), controller.shared("family"));
router.get("/doctor/shared", allowRoles("doctor"), controller.shared("doctor"));
// GET/POST /api/family/preferences — read or save the patient's sharing switches.
router.get("/family/preferences", allowRoles("patient"), controller.preferencesGet);
router.post("/family/preferences", allowRoles("patient"), controller.preferencesSave);
// POST revoke endpoints — disconnect only the chosen audience.
router.get("/family/connections", allowRoles("patient"), controller.connections("family"));
router.delete("/family/connections/:userId", allowRoles("patient"), controller.disconnect("family"));
router.get("/doctor/connections", allowRoles("patient"), controller.connections("doctor"));
router.delete("/doctor/connections/:userId", allowRoles("patient"), controller.disconnect("doctor"));
router.post("/family/revoke", allowRoles("patient"), controller.revoke("family"));
router.post("/doctor/revoke", allowRoles("patient"), controller.revoke("doctor"));

module.exports = router;
