const { ethers } = require("ethers");
const Voter = require("../models/Voter");
const Student = require("../models/Student");
const { getContract } = require("../services/blockchainService");
const { upsertVoterFromChain } = require("../services/voterSync");
const {
  normalizeRegNumber,
  isValidRegNumber,
  hashRegNumber,
  namesMatch,
} = require("../utils/student");

async function syncVotersFromChain() {
  const contract = getContract();
  const addresses = await contract.getAllVoters();
  const normalizedAddresses = addresses.map((address) => address.toLowerCase());

  await Voter.deleteMany({ walletAddress: { $nin: normalizedAddresses } });

  for (const address of addresses) {
    const [name, regNumberHash, isRegistered, isApproved, hasVoted] =
      await contract.getVoter(address);

    if (!isRegistered) continue;

    await upsertVoterFromChain(address, { name, regNumberHash, isApproved, hasVoted });
  }
}

/// Checks each registration against the imported student roster.
///   verified       — registration number is on the roster and the names match
///   name-mismatch  — registration number is on the roster, name differs
///   not-in-roster  — registration number is not on the roster
///   no-roster      — no roster imported yet, admin must check manually
async function withVerification(voters) {
  const rosterSize = await Student.estimatedDocumentCount();
  const hashes = voters.map((v) => v.regNumberHash).filter(Boolean);
  const students = rosterSize
    ? await Student.find({ regNumberHash: { $in: hashes } })
    : [];
  const byHash = new Map(students.map((s) => [s.regNumberHash, s]));

  return voters.map((doc) => {
    const voter = doc.toObject();
    const student = byHash.get(voter.regNumberHash);
    let verification = "no-roster";
    if (rosterSize) {
      if (!student) verification = "not-in-roster";
      else verification = namesMatch(student.fullName, voter.name) ? "verified" : "name-mismatch";
    }
    return {
      ...voter,
      // The roster also reveals the plain number from the hash.
      regNumber: voter.regNumber || student?.regNumber || null,
      rosterName: student?.fullName || null,
      verification,
    };
  });
}

/// GET /api/voters
/// Returns registered voters for the admin verification page.
/// Supports ?status=pending|approved.
async function listVoters(req, res) {
  try {
    await syncVotersFromChain();
    const filter = {};
    if (req.query.status === "pending") filter.isApproved = false;
    if (req.query.status === "approved") filter.isApproved = true;

    const voters = await Voter.find(filter).sort({ registeredAt: -1 });
    res.json(await withVerification(voters));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

/// GET /api/voters/:walletAddress   (admin)
async function getVoter(req, res) {
  try {
    const voter = await Voter.findOne({
      walletAddress: req.params.walletAddress.toLowerCase(),
    });
    if (!voter) return res.status(404).json({ error: "Voter not found" });
    const [withStatus] = await withVerification([voter]);
    res.json(withStatus);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

/// POST /api/voters/:walletAddress/reg-number   { regNumber }
/// Called by the student's browser right after registerVoter confirms. The
/// number is accepted only if its hash equals the one this wallet put on-chain,
/// so nobody can attach a registration number to someone else's wallet.
async function submitRegNumber(req, res) {
  try {
    const address = req.params.walletAddress;
    if (!ethers.isAddress(address)) {
      return res.status(400).json({ error: "Invalid wallet address" });
    }

    const regNumber = normalizeRegNumber(req.body?.regNumber);
    if (!isValidRegNumber(regNumber)) {
      return res.status(400).json({ error: "Invalid registration number" });
    }

    const [name, regNumberHash, isRegistered, isApproved, hasVoted] =
      await getContract().getVoter(address);
    if (!isRegistered) {
      return res.status(404).json({ error: "This wallet is not registered on-chain yet." });
    }
    if (hashRegNumber(regNumber) !== regNumberHash.toLowerCase()) {
      return res
        .status(400)
        .json({ error: "Registration number does not match the on-chain registration." });
    }

    await upsertVoterFromChain(address, { name, regNumberHash, isApproved, hasVoted });
    await Voter.updateOne({ walletAddress: address.toLowerCase() }, { $set: { regNumber } });
    res.json({ ok: true });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: "This registration number is already registered." });
    }
    res.status(500).json({ error: err.message });
  }
}

/// POST /api/voters/:walletAddress/refresh   (admin)
/// Manual re-sync of one voter from the chain.
async function refreshVoterStatus(req, res) {
  try {
    const address = req.params.walletAddress;
    if (!ethers.isAddress(address)) {
      return res.status(400).json({ error: "Invalid wallet address" });
    }
    const [name, regNumberHash, isRegistered, isApproved, hasVoted] =
      await getContract().getVoter(address);

    if (!isRegistered) {
      await Voter.deleteOne({ walletAddress: address.toLowerCase() });
      return res.json({ isRegistered, voter: null });
    }

    const voter = await upsertVoterFromChain(address, { name, regNumberHash, isApproved, hasVoted });
    res.json({ isRegistered, voter });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { listVoters, getVoter, submitRegNumber, refreshVoterStatus };
