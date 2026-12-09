/// Turns wallet, contract and network errors into a sentence a student understands.
const CONTRACT_MESSAGES = {
  "Registration number already registered":
    "This registration number is already registered. If that wasn't you, contact the election office.",
  "Already registered": "This wallet is already registered. Use another wallet or check your status on the Vote page.",
  "Enter first and last name": "Enter at least your first and last name.",
  "Election has ended": "The election has ended.",
  "Voting period is over": "Voting time is over. Please wait for the results.",
  "Already voted": "You have already voted. Only one vote is allowed.",
  "Not approved to vote": "Your registration has not been approved yet.",
  "Not registered": "This wallet is not registered. Register first.",
  "Only admin can call this": "Only the election administrator can do that.",
  "Election has not started": "The election has not started yet.",
  "Election already started": "An election is already running on this contract.",
};

export function friendlyError(err, fallback = "Something went wrong.") {
  if (!err) return fallback;
  if (err.code === 4001 || err.code === "ACTION_REJECTED" || /user (rejected|denied)/i.test(err.message || "")) {
    return "You cancelled the request in MetaMask. Nothing was sent.";
  }
  if (err.code === -32002) {
    return "MetaMask already has a request waiting. Open MetaMask to approve or reject it.";
  }
  if (err.code === "NONCE_DESYNC" || err.code === "TX_PENDING") return err.message;

  const reason =
    err.reason ||
    err.revert?.args?.[0] ||
    err.info?.error?.data?.message ||
    err.info?.error?.message ||
    err.shortMessage ||
    err.message ||
    "";
  const known = Object.keys(CONTRACT_MESSAGES).find((k) => reason.includes(k));
  if (known) return CONTRACT_MESSAGES[known];
  if (err.code === "BAD_DATA") {
    return "The app can't read the contract. Make sure MetaMask is on Local Anvil (chain 31337) and the contract is deployed.";
  }
  return reason.replace(/^execution reverted:?\s*/i, "") || fallback;
}
