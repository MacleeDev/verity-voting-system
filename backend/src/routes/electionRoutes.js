const express = require("express");
const router = express.Router();
const {
  getElection,
  getResults,
  syncElectionRecord,
} = require("../controllers/electionController");
const requireAdmin = require("../middleware/auth");

router.get("/", getElection);
router.get("/results", getResults);
router.post("/sync", requireAdmin, syncElectionRecord);

module.exports = router;
