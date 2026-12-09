const { ethers } = require("ethers");
const { getContract } = require("../services/blockchainService");

/// How long a signed admin login stays valid.
const MAX_SIGNATURE_AGE_MS = 30 * 60 * 1000;

/// Must match buildAdminAuthMessage in frontend/src/contexts/Web3Context.jsx.
function buildAdminAuthMessage(address, timestamp) {
  return `Verity admin access\nAddress: ${address.toLowerCase()}\nTimestamp: ${timestamp}`;
}

/// Admin gate for API routes that expose admin-only data (like the full voter
/// list). The frontend asks MetaMask to sign a timestamped message; we recover
/// the signer and check it is the contract's on-chain admin. A plain address
/// header is not enough, because any client can send one.
async function requireAdmin(req, res, next) {
  const address = req.header("x-admin-address");
  const signature = req.header("x-admin-signature");
  const timestamp = Number(req.header("x-admin-timestamp"));

  if (!address || !signature || !Number.isFinite(timestamp)) {
    return res.status(401).json({ error: "Admin signature required. Reconnect the admin wallet." });
  }

  if (Math.abs(Date.now() - timestamp) > MAX_SIGNATURE_AGE_MS) {
    return res.status(401).json({ error: "Admin signature expired. Sign in again." });
  }

  let recovered;
  try {
    recovered = ethers.verifyMessage(buildAdminAuthMessage(address, timestamp), signature);
  } catch (err) {
    return res.status(401).json({ error: "Invalid admin signature." });
  }

  if (recovered.toLowerCase() !== address.toLowerCase()) {
    return res.status(401).json({ error: "Invalid admin signature." });
  }

  try {
    const admin = await getContract().admin();
    if (admin.toLowerCase() !== recovered.toLowerCase()) {
      return res.status(403).json({ error: "Admin access required" });
    }
  } catch (err) {
    return res.status(503).json({ error: `Cannot verify admin on chain: ${err.message}` });
  }

  next();
}

module.exports = requireAdmin;
module.exports.buildAdminAuthMessage = buildAdminAuthMessage;
