const Voter = require("../models/Voter");

/// Writes one voter's on-chain state into Mongo. The plain registration number
/// only comes from the voter (POST /api/voters/:address/reg-number) and is
/// dropped if the on-chain hash changed (e.g. rejected and registered again).
async function upsertVoterFromChain(address, { name, regNumberHash, isApproved, hasVoted }) {
  const walletAddress = address.toLowerCase();
  const hash = String(regNumberHash).toLowerCase();
  const existing = await Voter.findOne({ walletAddress });

  const update = { $set: { walletAddress, name, regNumberHash: hash } };
  if (isApproved !== undefined) update.$set.isApproved = isApproved;
  if (hasVoted !== undefined) update.$set.hasVoted = hasVoted;
  if (isApproved && existing && !existing.approvedAt) update.$set.approvedAt = new Date();
  if (existing && existing.regNumberHash !== hash) {
    update.$unset = { regNumber: "" };
  }

  return Voter.findOneAndUpdate({ walletAddress }, update, { upsert: true, new: true });
}

module.exports = { upsertVoterFromChain };
