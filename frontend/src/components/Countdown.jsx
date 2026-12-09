import React from "react";

export default function Countdown({ seconds }) {
  const s = Math.max(0, seconds ?? 0);
  const parts = [
    ["Days", Math.floor(s / 86400)],
    ["Hours", Math.floor((s % 86400) / 3600)],
    ["Min", Math.floor((s % 3600) / 60)],
    ["Sec", s % 60],
  ].filter(([label, value], i) => i > 0 || value > 0);
  return (
    <div className="countdown" aria-label={`${s} seconds remaining`}>
      {parts.map(([label, value]) => (
        <div key={label}>
          <strong>{String(value).padStart(2, "0")}</strong>
          <small>{label}</small>
        </div>
      ))}
    </div>
  );
}
