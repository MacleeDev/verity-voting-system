/// Brings MetaMask-submitted transactions to a confirmed state, repairing the
/// stale-nonce condition that an Anvil restart leaves behind.

import { repairStuckTransaction } from "./nonceRecovery";
import { waitForTransaction } from "./waitForTransaction";

/// Waits for `tx` to be mined. When the transaction was submitted on a nonce the
/// chain has not reached (the classic "queued forever" case after restarting
/// Anvil) the missing nonces are filled first so it can land on chain.
export async function confirmContractTransaction(tx, { walletAddress } = {}) {
  try {
    await repairStuckTransaction(tx, walletAddress || tx?.from);
  } catch (err) {
    // A desync we positively detected but could not repair will never confirm,
    // so fail fast with the actionable message instead of waiting 60 seconds.
    if (err.code === "NONCE_DESYNC") throw err;
    // Any other failure means the probe itself could not run (node unreachable,
    // account locked in the node…). Never block a transaction for that.
    // eslint-disable-next-line no-console
    console.warn("Nonce repair skipped:", err.message);
  }

  return waitForTransaction(tx);
}
