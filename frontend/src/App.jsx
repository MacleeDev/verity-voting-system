import React, { useEffect, useState } from "react";
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { Web3Provider } from "./contexts/Web3Context";
import ErrorBoundary from "./components/ErrorBoundary";
import { IconMenu } from "./components/Icons";
import { SCHOOL_NAME } from "./utils/api";
import Home from "./pages/Home";
import AdminPanel from "./pages/AdminPanel";
import VoterRegister from "./pages/VoterRegister";
import VotingPage from "./pages/VotingPage";
import ResultsPage from "./pages/ResultsPage";
import NotFound from "./pages/NotFound";
import "./styles.css";

const LINKS = [
  ["/", "Home"],
  ["/register", "Register"],
  ["/vote", "Vote"],
  ["/results", "Results"],
  ["/admin", "Admin"],
];

function Shell() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="app-root">
      <nav className="site-nav">
        <Link className="brand" to="/">
          <span className="brand-mark">V</span>
          <span className="brand-text">
            <strong>Verity</strong>
            <small>{SCHOOL_NAME}</small>
          </span>
        </Link>
        <button
          className="icon-btn nav-toggle"
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
        >
          <IconMenu />
        </button>
        <div className={`nav-links${menuOpen ? " open" : ""}`}>
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === "/"}>
              {label}
            </NavLink>
          ))}
        </div>
      </nav>

      {/* Keyed on the path so every page plays its entrance animation. */}
      <div key={location.pathname} className="page-enter">
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/register" element={<VoterRegister />} />
            <Route path="/vote" element={<VotingPage />} />
            <Route path="/results" element={<ResultsPage />} />
            <Route path="/admin" element={<AdminPanel />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </ErrorBoundary>
      </div>

      <footer className="site-footer spread">
        <span>© {new Date().getFullYear()} {SCHOOL_NAME} · Verity blockchain voting</span>
        <span>One student · one wallet · one vote</span>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <Web3Provider>
      <div className="aurora" aria-hidden="true"><span /><span /><span /></div>
      <div className="grid-overlay" aria-hidden="true" />
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Shell />
      </BrowserRouter>
    </Web3Provider>
  );
}
