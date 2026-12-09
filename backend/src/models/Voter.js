const mongoose = require("mongoose");

const voterSchema = new mongoose.Schema(
  {
    walletAddress: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: { type: String, required: true, trim: true },
    // keccak256 of the normalized registration number, as stored on-chain.
    regNumberHash: { type: String, lowercase: true, index: true },
    // Plain registration number, accepted only when it matches regNumberHash.
    // Unique (when present): one student, one registration.
    regNumber: { type: String, uppercase: true, trim: true },
    // Mirrors on-chain state — kept in sync via blockchainService event listeners
    isApproved: { type: Boolean, default: false },
    hasVoted: { type: Boolean, default: false },
    registeredAt: { type: Date, default: Date.now },
    approvedAt: { type: Date },
  },
  { timestamps: true }
);

voterSchema.index(
  { regNumber: 1 },
  { unique: true, partialFilterExpression: { regNumber: { $type: "string" } } }
);

module.exports = mongoose.model("Voter", voterSchema);
