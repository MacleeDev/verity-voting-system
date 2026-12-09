import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { BrowserProvider, Contract } from "ethers";
import { CONTRACT_ADDRESS, CONTRACT_ABI } from "../utils/contractConfig";
import {
  LOCAL_CHAIN_ID,
  LOCAL_CHAIN_ID_HEX,
  LOCAL_CHAIN_NAME,
  LOCAL_RPC_URL,
  isContractDeployed,
} from "../utils/localNode";
import { friendlyError } from "../utils/errors";

const Web3Context = createContext(null);

/// Must match buildAdminAuthMessage in backend/src/middleware/auth.js.
const ADMIN_AUTH_MAX_AGE_MS = 25 * 60 * 1000; // backend accepts 30 minutes
function buildAdminAuthMessage(address, timestamp) {
  return `Verity admin access\nAddress: ${address.toLowerCase()}\nTimestamp: ${timestamp}`;
}

async function ensureLocalNetwork() {
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: LOCAL_CHAIN_ID_HEX }],
    });
  } catch (err) {
    if (err.code !== 4902) throw err;
    await window.ethereum.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: LOCAL_CHAIN_ID_HEX,
          chainName: LOCAL_CHAIN_NAME,
          nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
          rpcUrls: [LOCAL_RPC_URL],
        },
      ],
    });
  }
}

export function Web3Provider({ children }) {
  const [admin, setAdmin] = useState({ account: null, provider: null, contract: null });
  const [voter, setVoter] = useState({ account: null, provider: null, contract: null });
  const [error, setError] = useState(null);
  const [connectingRole, setConnectingRole] = useState(null);
  const adminAuthRef = useRef(null);

  /// Connects MetaMask for `role`. With `prompt` (the Connect buttons) MetaMask
  /// lets the user pick an account; without it (before each transaction) the
  /// already-authorized selected account is re-checked silently.
  const authorize = useCallback(async (role, { prompt }) => {
    if (!window.ethereum) {
      throw new Error("MetaMask is not installed. Install the MetaMask browser extension to continue.");
    }

    await ensureLocalNetwork();
    const browserProvider = new BrowserProvider(window.ethereum);
    const network = await browserProvider.getNetwork();
    if (network.chainId !== LOCAL_CHAIN_ID) {
      throw new Error(`Wrong network. Select ${LOCAL_CHAIN_NAME} (chain ID 31337) in MetaMask.`);
    }
    if (!CONTRACT_ADDRESS) {
      throw new Error("No contract address configured. Deploy the contract (npm run deploy:local:fallback) and reload.");
    }
    if (!(await isContractDeployed(CONTRACT_ADDRESS))) {
      throw new Error(
        `No Election contract found at ${CONTRACT_ADDRESS}. Anvil was probably started fresh: redeploy with npm run deploy:local:fallback, then reload.`
      );
    }

    if (prompt) {
      try {
        await window.ethereum.request({
          method: "wallet_requestPermissions",
          params: [{ eth_accounts: {} }],
        });
      } catch (err) {
        if (err.code === 4001) throw err;
        // Some wallets do not implement wallet_requestPermissions.
      }
    }
    const accounts = await browserProvider.send("eth_requestAccounts", []);
    const account = accounts[0];
    const signer = await browserProvider.getSigner(account);
    const contract = new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
    const contractAdmin = (await contract.admin()).toLowerCase();
    const isAdmin = account.toLowerCase() === contractAdmin;

    if (role === "voter" && isAdmin) {
      throw new Error("MetaMask has the admin account selected. Switch to a student account to register or vote.");
    }
    if (role === "admin" && !isAdmin) {
      throw new Error("The selected MetaMask account is not the election admin. Switch to the admin account.");
    }

    const next = { account, provider: browserProvider, contract };
    if (role === "admin") setAdmin(next);
    else setVoter(next);
    return contract;
  }, []);

  const connect = useCallback(
    async (role) => {
      setConnectingRole(role);
      setError(null);
      try {
        await authorize(role, { prompt: true });
      } catch (err) {
        setError(friendlyError(err));
      } finally {
        setConnectingRole(null);
      }
    },
    [authorize]
  );

  const refresh = useCallback(
    async (role) => {
      try {
        setError(null);
        return await authorize(role, { prompt: false });
      } catch (err) {
        throw new Error(friendlyError(err));
      }
    },
    [authorize]
  );

  /// Headers for admin-only backend routes. MetaMask signs a timestamped login
  /// message once; the signature is reused until it is about to expire.
  const getAdminAuthHeaders = useCallback(async () => {
    if (!admin.provider || !admin.account) throw new Error("Connect the admin wallet first.");
    const cached = adminAuthRef.current;
    if (
      !cached ||
      cached.address !== admin.account.toLowerCase() ||
      Date.now() - cached.timestamp > ADMIN_AUTH_MAX_AGE_MS
    ) {
      const timestamp = Date.now();
      const signer = await admin.provider.getSigner(admin.account);
      const signature = await signer.signMessage(buildAdminAuthMessage(admin.account, timestamp));
      adminAuthRef.current = { address: admin.account.toLowerCase(), timestamp, signature };
    }
    const auth = adminAuthRef.current;
    return {
      "x-admin-address": auth.address,
      "x-admin-signature": auth.signature,
      "x-admin-timestamp": String(auth.timestamp),
    };
  }, [admin]);

  const disconnectAdminWallet = useCallback(() => {
    adminAuthRef.current = null;
    setAdmin({ account: null, provider: null, contract: null });
  }, []);

  const disconnectVoterWallet = useCallback(() => {
    setVoter({ account: null, provider: null, contract: null });
  }, []);

  // Network switched in MetaMask: every stored connection is now stale.
  useEffect(() => {
    if (!window.ethereum?.on) return undefined;
    const onChainChanged = () => {
      disconnectAdminWallet();
      disconnectVoterWallet();
    };
    window.ethereum.on("chainChanged", onChainChanged);
    return () => window.ethereum.removeListener?.("chainChanged", onChainChanged);
  }, [disconnectAdminWallet, disconnectVoterWallet]);

  const clearError = useCallback(() => setError(null), []);

  return (
    <Web3Context.Provider
      value={{
        adminAccount: admin.account,
        adminProvider: admin.provider,
        adminContract: admin.contract,
        voterAccount: voter.account,
        voterProvider: voter.provider,
        voterContract: voter.contract,
        error,
        connectingRole,
        connectAdminWallet: () => connect("admin"),
        connectVoterWallet: () => connect("voter"),
        refreshAdminWallet: () => refresh("admin"),
        refreshVoterWallet: () => refresh("voter"),
        getAdminAuthHeaders,
        clearError,
        disconnectAdminWallet,
        disconnectVoterWallet,
      }}
    >
      {children}
    </Web3Context.Provider>
  );
}

export function useWeb3() {
  const ctx = useContext(Web3Context);
  if (!ctx) throw new Error("useWeb3 must be used within a Web3Provider");
  return ctx;
}
