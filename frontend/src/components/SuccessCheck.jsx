import React from "react";

export default function SuccessCheck({ title, children }) {
  return (
    <div className="success-panel">
      <svg className="check-anim" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="44" />
        <path d="M30 52 L44 66 L71 37" />
      </svg>
      <h2>{title}</h2>
      <div className="muted">{children}</div>
    </div>
  );
}
