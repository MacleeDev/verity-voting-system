const { ethers } = require("ethers");
const path = require("path");
const fs = require("fs");
const Voter = require("../models/Voter");
const { upsertVoterFromChain } = require("./voterSync");

let provider;
let contract;

/// Loads the ABI + address written by the deploy/export scripts, or falls
/// back to env vars if you're pointing at an already-deployed contract.
function loadContractArtifact() {
  const sharedPath = path.join(
    __dirname,
    "..",
    "..",
    "..",
    "shared-contract-data",
    "Election.json"
  );

  if (fs.existsSync(sharedPath)) {
    return JSON.parse(fs.readFileSync(sharedPath, "utf-8"));
  }

  throw new Error(
    "shared-contract-data/Election.json not found. Run `npm run deploy:local` from the repo root first."
  );
}

function initBlockchain() {
  const rpcUrl = process.env.RPC_URL || "http://127.0.0.1:8545";
  provider = new ethers.JsonRpcProvider(rpcUrl);

  const artifact = loadContractArtifact();
  const address = process.env.CONTRACT_ADDRESS || artifact.address;

  contract = new ethers.Contract(address, artifact.abi, provider);
  console.log("Connected to Election contract at", address);

  registerEventListeners();
  return contract;
}

/// Keeps MongoDB in sync with on-chain events, so the admin verification
/// panel and results page can query fast off-chain data instead of
/// re-reading the whole chain on every request.
function registerEventListeners() {
  // Every handler is wrapped: an unhandled rejection here (e.g. Mongo briefly
  // down) would otherwise crash or silently kill the listener.
  const on = (eventName, handler) =>
    contract.on(eventName, async (...args) => {
      try {
        await handler(...args);
      } catch (err) {
        console.error(`Error syncing ${eventName} event:`, err.message);
      }
    });

  on("VoterRegistered", async (voterAddress, name, regNumberHash) => {
    await upsertVoterFromChain(voterAddress, {
      name,
      regNumberHash,
      isApproved: false,
      hasVoted: false,
    });
    console.log("Synced new voter registration:", voterAddress);
  });

  on("VoterApproved", async (voterAddress) => {
    await Voter.findOneAndUpdate(
      { walletAddress: voterAddress.toLowerCase() },
      { isApproved: true, approvedAt: new Date() }
    );
    console.log("Synced voter approval:", voterAddress);
  });

  on("VoterRejected", async (voterAddress) => {
    await Voter.deleteOne({ walletAddress: voterAddress.toLowerCase() });
    console.log("Synced voter rejection:", voterAddress);
  });

  on("VoteCast", async (voterAddress) => {
    await Voter.findOneAndUpdate(
      { walletAddress: voterAddress.toLowerCase() },
      { hasVoted: true }
    );
    console.log("Synced vote cast by:", voterAddress);
  });
}

function getContract() {
  if (!contract) throw new Error("Blockchain not initialized yet");
  return contract;
}

/// Admin actions (approveVoter, startElection, endElection) must be signed
/// by the admin's own wallet. The safest pattern is to have the ADMIN sign
/// and send these transactions from the frontend via MetaMask, not from the
/// backend with a stored private key. This helper is here in case you want
/// a backend-signed path for local dev/testing only.
function getAdminSigner() {
  if (!process.env.ADMIN_PRIVATE_KEY) {
    throw new Error(
      "ADMIN_PRIVATE_KEY not set — admin write actions should normally be signed client-side via MetaMask instead."
    );
  }
  return new ethers.Wallet(process.env.ADMIN_PRIVATE_KEY, provider);
}

module.exports = {
  initBlockchain,
  getContract,
  getAdminSigner,
};
