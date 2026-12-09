const express = require("express");
const router = express.Router();
const { importRoster, rosterSummary, clearRoster } = require("../controllers/studentController");
const requireAdmin = require("../middleware/auth");

router.get("/summary", requireAdmin, rosterSummary);
router.post("/import", requireAdmin, importRoster);
router.delete("/", requireAdmin, clearRoster);

module.exports = router;
