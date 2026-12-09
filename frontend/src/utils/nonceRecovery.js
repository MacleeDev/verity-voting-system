/// Repairs the "transaction stays queued forever" state that appears after an
/// Anvil restart.
///
/// How the failure happens:
///   MetaMask remembers the last nonce it used per network. Restarting Anvil
///   wipes the chain back to nonce 0 but MetaMask still hands out (say) nonce 3.
///   Anvil accepts that transaction into its pool as a *future* nonce, never
///   mines it, and `eth_getTransactionCount(pending)` still reports 0 — so the
///   transaction looks permanently "queued".
///
/// How it is repaired:
///   Anvil has every default account unlocked, so we can submit ordinary
///   zero-value transfers from the same account at the missing nonces (0, 1, 2).
///   As soon as the gap closes, the stalled nonce-3 transaction becomes
///   executable and Anvil mines it in the same block. MetaMask's counter then
///   matches the chain again, so the problem is fixed for the rest of the run.

import {
  getNodeNonce,
  getTransactionReceipt,
  isLocalDevChain,
  mineBlock,
  sendNoopTransaction,
} from "./localNode";

export const MAX_REPAIR_GAP = 25;

const GAP_TX_TIMEOUT_MS = 5000;
const POLL_INTERVAL_MS = 250;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class NonceRecoveryError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = "NonceRecoveryError";
    this.code = "NONCE_DESYNC";
    this.cause = cause;
  }
}

export async function waitForNodeReceipt(hash, timeoutMs = GAP_TX_TIMEOUT_MS) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const receipt = await getTransactionReceipt(hash);
    if (receipt) return receipt;
    await sleep(POLL_INTERVAL_MS);
  }
  return null;
}

/// True when the node has no executable or pooled transaction for `txNonce`,
/// i.e. the transaction can never be mined until the gap is filled.
export function isFutureNonce(chainNonce, pendingNonce, txNonce) {
  if (txNonce <= chainNonce) return false;
  return pendingNonce < txNonce;
}

export async function fillNonceGap(walletAddress, targetNonce) {
  const chainNonce = await getNodeNonce(walletAddress);
  const missing = targetNonce - chainNonce;

  if (missing <= 0) return 0;
  if (missing > MAX_REPAIR_GAP) {
    throw new NonceRecoveryError(
      `Your wallet is ${missing} transactions ahead of the local chain, which is more than this tool repairs automatically. ` +
        "In MetaMask open Settings → Advanced → Clear activity tab data, then reload this page and try again."
    );
  }

  for (let nonce = chainNonce; nonce < targetNonce; nonce += 1) {
    let hash;
    try {
      hash = await sendNoopTransaction(walletAddress, nonce);
    } catch (err) {
      throw new NonceRecoveryError(
        `The local chain rejected the nonce repair transaction at nonce ${nonce}: ${err.message}. ` +
          "In MetaMask open Settings → Advanced → Clear activity tab data, then reload this page and try again.",
        err
      );
    }
    await waitForNodeReceipt(hash);
  }

  return missing;
}

/// Inspects the chain and, when the submitted transaction sits on a nonce the
/// chain has not reached, fills the missing nonces so it can be mined.
export async function repairStuckTransaction(tx, walletAddress) {
  const txNonce = Number(tx?.nonce);
  if (!walletAddress || !Number.isInteger(txNonce)) {
    return { repaired: false, filled: 0 };
  }

  if (!(await isLocalDevChain())) {
    return { repaired: false, filled: 0, reason: "not-local-chain" };
  }

  const chainNonce = await getNodeNonce(walletAddress);
  const pendingNonce = await getNodeNonce(walletAddress, "pending");

  if (!isFutureNonce(chainNonce, pendingNonce, txNonce)) {
    return { repaired: false, filled: 0 };
  }

  const filled = await fillNonceGap(walletAddress, txNonce);

  // Safety net: if automine did not pick the released transaction up on its
  // own, nudging the node with one empty block flushes it.
  await mineBlock().catch(() => undefined);

  return {
    repaired: true,
    filled,
    chainNonce,
    pendingNonce,
    txNonce,
  };
}
