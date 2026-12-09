const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();
const {
  listVoters,
  getVoter,
  submitRegNumber,
  refreshVoterStatus,
} = require("../controllers/voterController");
const requireAdmin = require("../middleware/auth");

// Public endpoint: a student's browser posts its registration number once.
const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many attempts. Please wait a few minutes and try again." },
});

router.get("/", requireAdmin, listVoters);
router.get("/:walletAddress", requireAdmin, getVoter);
router.post("/:walletAddress/reg-number", submitLimiter, submitRegNumber); // checked against the on-chain hash
router.post("/:walletAddress/refresh", requireAdmin, refreshVoterStatus);

module.exports = router;
