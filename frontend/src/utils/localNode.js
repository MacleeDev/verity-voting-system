/* global BigInt */
/// Direct JSON-RPC access to the local Anvil node, bypassing MetaMask.
///
/// MetaMask caches its own transaction nonces per network. Anvil resets every
/// account nonce to 0 whenever the node restarts, so MetaMask keeps handing out
/// nonces the fresh chain has never reached. Those transactions sit in Anvil's
/// pool as "future nonce" and never mine. The only way to repair that is to talk
/// to the node directly, which is what this module does.

export const LOCAL_CHAIN_ID = 31337n;
export const LOCAL_CHAIN_ID_HEX = "0x7a69";
export const LOCAL_CHAIN_NAME = "Local Anvil";
export const LOCAL_RPC_URL =
  process.env.REACT_APP_RPC_URL || "http://127.0.0.1:8545";

const RPC_TIMEOUT_MS = 5000;
const NOOP_TRANSFER_GAS_HEX = "0x5208";

let nextRequestId = 1;

function toQuantity(value) {
  return `0x${BigInt(value).toString(16)}`;
}

export async function rpcRequest(method, params = [], options = {}) {
  const timeoutMs = options.timeoutMs ?? RPC_TIMEOUT_MS;
  const controller =
    typeof AbortController === "undefined" ? null : new AbortController();
  const timer = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null;

  try {
    const response = await fetch(options.url || LOCAL_RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: nextRequestId++,
        method,
        params,
      }),
      signal: controller ? controller.signal : undefined,
    });

    if (!response.ok) {
      throw new Error(`${method} failed with HTTP ${response.status}`);
    }

    const payload = await response.json();
    if (payload.error) {
      throw new Error(payload.error.message || `${method} failed`);
    }
    return payload.result;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function getNodeChainId() {
  const chainIdHex = await rpcRequest("eth_chainId");
  return BigInt(chainIdHex);
}

/// Returns the account nonce the node knows about. Use blockTag "pending" to
/// include transactions the node considers executable.
export async function getNodeNonce(address, blockTag = "latest") {
  const nonceHex = await rpcRequest("eth_getTransactionCount", [
    address,
    blockTag,
  ]);
  return Number(BigInt(nonceHex));
}

/// Contract bytecode at `address`, or null when the node could not be reached.
export async function getContractCode(address) {
  if (!address) return "0x";
  try {
    return await rpcRequest("eth_getCode", [address, "latest"]);
  } catch (err) {
    return null;
  }
}

export async function isContractDeployed(address) {
  const code = await getContractCode(address);
  if (code === null) return true; // unknown — never block the user on a probe
  return code !== "0x" && code !== "0x0";
}

/// Sends a zero-value transfer from an Anvil-unlocked account at an explicit
/// nonce. Used to close the gap between the chain nonce and the nonce MetaMask
/// assigned, which is what releases the stuck transaction.
export async function sendNoopTransaction(from, nonce) {
  return rpcRequest("eth_sendTransaction", [
    {
      from,
      to: from,
      value: "0x0",
      gas: NOOP_TRANSFER_GAS_HEX,
      nonce: toQuantity(nonce),
    },
  ]);
}

export async function getTransactionReceipt(hash) {
  return rpcRequest("eth_getTransactionReceipt", [hash]);
}

export async function mineBlock() {
  return rpcRequest("evm_mine", []);
}

export async function isLocalDevChain() {
  try {
    return (await getNodeChainId()) === LOCAL_CHAIN_ID;
  } catch (err) {
    return false;
  }
}
