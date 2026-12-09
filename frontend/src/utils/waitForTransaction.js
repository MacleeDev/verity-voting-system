import { getTransactionReceipt, isLocalDevChain, LOCAL_RPC_URL } from "./localNode";

const CONFIRMATION_TIMEOUT_MS = 60_000;
const NODE_POLL_INTERVAL_MS = 500;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function pendingError(tx) {
  const err = new Error(
    `MetaMask submitted the transaction, but it was not confirmed within 60 seconds. Check that Anvil is running at ${LOCAL_RPC_URL} on chain ID 31337. Transaction hash: ${tx.hash}`
  );
  err.code = "TX_PENDING";
  return err;
}

/// Polls the local node directly for the receipt. MetaMask keeps its own block
/// tracker, which can lag (or stall completely after Anvil restarts) even though
/// the transaction is already mined, so asking the node avoids a fake "pending".
async function pollNodeForReceipt(hash, signal) {
  if (!hash || !(await isLocalDevChain())) return new Promise(() => {});

  while (!signal.stopped) {
    try {
      const receipt = await getTransactionReceipt(hash);
      if (receipt) {
        if (receipt.status === "0x0") {
          const err = new Error("Transaction was mined but reverted on chain.");
          err.code = "CALL_EXCEPTION";
          throw err;
        }
        return receipt;
      }
    } catch (err) {
      if (err.code === "CALL_EXCEPTION") throw err;
      // Node briefly unreachable: keep trying until the overall timeout.
    }
    await sleep(NODE_POLL_INTERVAL_MS);
  }
  return new Promise(() => {});
}

export async function waitForTransaction(tx) {
  const signal = { stopped: false };
  let timer;

  const viaWallet = tx.wait(1, CONFIRMATION_TIMEOUT_MS).catch((err) => {
    if (err.code === "TIMEOUT" || /timeout/i.test(err.message || "")) {
      throw pendingError(tx);
    }
    throw err;
  });
  const viaNode = pollNodeForReceipt(tx.hash, signal);
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(pendingError(tx)), CONFIRMATION_TIMEOUT_MS);
  });

  try {
    return await Promise.race([viaWallet, viaNode, timeout]);
  } finally {
    signal.stopped = true;
    clearTimeout(timer);
    viaWallet.catch(() => undefined);
  }
}
