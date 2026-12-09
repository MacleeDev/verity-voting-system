const mongoose = require("mongoose");

const candidateSchema = new mongoose.Schema(
  {
    onChainId: { type: Number, required: true },
    name: { type: String, required: true },
    party: { type: String },
    // Optional off-chain extras that don't belong on-chain (photo, bio, etc.)
    photoUrl: { type: String },
    bio: { type: String },
  },
  { _id: false }
);

const electionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    contractAddress: { type: String, required: true },
    candidates: [candidateSchema],
    startTime: { type: Date },
    endTime: { type: Date },
    started: { type: Boolean, default: false },
    ended: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Election", electionSchema);
