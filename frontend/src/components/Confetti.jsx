import React, { useMemo } from "react";

const COLORS = ["#8b5cf6", "#22d3ee", "#fbbf24", "#34d399", "#fb7185", "#6366f1"];

export default function Confetti({ pieces = 48 }) {
  const items = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => ({
        left: `${Math.random() * 100}%`,
        background: COLORS[i % COLORS.length],
        animationDuration: `${3 + Math.random() * 4}s`,
        animationDelay: `${-Math.random() * 6}s`,
        transform: `rotate(${Math.random() * 360}deg)`,
      })),
    [pieces]
  );
  return (
    <div className="confetti" aria-hidden="true">
      {items.map((style, i) => <i key={i} style={style} />)}
    </div>
  );
}
