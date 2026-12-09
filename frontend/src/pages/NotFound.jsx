import React from "react";
import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <main className="page-shell narrow-shell not-found">
      <div className="big gradient-text">404</div>
      <h2>This page isn't on the ballot.</h2>
      <p className="lede" style={{ margin: "0 auto 28px" }}>The page you're looking for doesn't exist.</p>
      <Link className="btn" to="/">Back to home</Link>
    </main>
  );
}
