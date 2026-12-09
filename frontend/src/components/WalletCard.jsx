import React from "react";
import { IconWallet } from "./Icons";

/// A colourful avatar derived from the address, so students can recognise
/// "their" wallet at a glance.
function avatarStyle(address) {
  const hue = parseInt(address.slice(2, 8), 16) % 360;
  const hue2 = (hue + 70) % 360;
  return { background: `linear-gradient(135deg, hsl(${hue} 80% 60%), hsl(${hue2} 80% 45%))` };
}

export const shortAddress = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");

export default function WalletCard({ account, label, connecting, onConnect, connectLabel, switchLabel = "Switch wallet", prompt }) {
  if (!account) {
    return (
      <div className="wallet-card reveal">
        <div className="wallet-id">
          <IconWallet size={28} />
          <div>
            <strong style={{ fontFamily: "inherit" }}>{prompt}</strong>
            <small>MetaMask on Local Anvil (chain 31337)</small>
          </div>
        </div>
        <button className="btn" onClick={onConnect} disabled={connecting}>
          {connecting ? <><span className="spinner" /> Connecting…</> : connectLabel}
        </button>
      </div>
    );
  }
  return (
    <div className="wallet-card reveal">
      <div className="wallet-id">
        <span className="wallet-avatar" style={avatarStyle(account)} />
        <div style={{ minWidth: 0 }}>
          <small>{label}</small>
          <strong title={account}>{shortAddress(account)}</strong>
        </div>
      </div>
      <button className="btn btn-ghost btn-sm" type="button" onClick={onConnect} disabled={connecting}>
        {switchLabel}
      </button>
    </div>
  );
}
