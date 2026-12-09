import React from "react";
import { IconAlert, IconCheck, IconInfo, IconX } from "./Icons";

/// kind: info | pending | success | warning | error
export default function StatusMessage({ kind = "info", children }) {
  if (!children) return null;
  const icon = {
    success: <IconCheck />,
    error: <IconX />,
    warning: <IconAlert />,
    pending: <span className="spinner" />,
    info: <IconInfo />,
  }[kind];
  return (
    <div className={`status ${kind}`} role={kind === "error" ? "alert" : "status"}>
      <span className="status-icon">{icon}</span>
      <p>{children}</p>
    </div>
  );
}
