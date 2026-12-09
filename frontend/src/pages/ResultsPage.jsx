import React, { useEffect, useState } from "react";
import { useElection, useSecondsLeft } from "../hooks/useElection";
import { initials } from "../utils/student";
import Countdown from "../components/Countdown";
import Confetti from "../components/Confetti";
import StatusMessage from "../components/StatusMessage";
import { IconLock, IconTrophy } from "../components/Icons";

function TurnoutRing({ value }) {
  const r = 62;
  const circumference = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setShown(value), 150); // animate from 0
    return () => clearTimeout(t);
  }, [value]);
  return (
    <div className="ring">
      <svg width="150" height="150" viewBox="0 0 150 150">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8b5cf6" />
            <stop offset="100%" stopColor="#22d3ee" />
          </linearGradient>
        </defs>
        <circle className="track" cx="75" cy="75" r={r} />
        <circle
          className="value"
          cx="75"
          cy="75"
          r={r}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - Math.min(1, shown))}
        />
      </svg>
      <div className="ring-label">
        <strong>{Math.round(value * 100)}%</strong>
        <small>turnout</small>
      </div>
    </div>
  );
}

function Tally({ candidates, totalVotes, leaderVotes }) {
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setGrown(true), 200);
    return () => clearTimeout(t);
  }, []);
  return (
    <ul className="tally">
      {candidates.map((c, i) => {
        const share = totalVotes ? c.voteCount / totalVotes : 0;
        return (
          <li key={c.id} className={`tally-row${c.voteCount === leaderVotes && leaderVotes > 0 ? " leader" : ""}`} style={{ "--i": i }}>
            <div className="tally-head">
              <span className="row" style={{ gap: 12 }}>
                <span className="avatar" style={{ height: 38, width: 38, fontSize: 14, borderRadius: 12 }}>{initials(c.name)}</span>
                <span>
                  <strong>{c.name}</strong>
                  <span className="faint" style={{ fontSize: 13, display: "block" }}>{c.party || "Independent"}</span>
                </span>
              </span>
              <strong>{c.voteCount} <span className="faint" style={{ fontWeight: 500 }}>· {Math.round(share * 100)}%</span></strong>
            </div>
            <div className="tally-bar"><span style={{ width: grown ? `${share * 100}%` : 0 }} /></div>
          </li>
        );
      })}
    </ul>
  );
}

export default function ResultsPage() {
  const { data: results, error } = useElection("/election/results", 4000);
  const secondsLeft = useSecondsLeft(results?.started && !results?.ended ? results.endTime : null);

  return (
    <main className="page-shell narrow-shell">
      <p className="eyebrow reveal">Election desk</p>
      <h1 className="reveal" style={{ "--i": 1 }}>{results?.ended ? "Final results." : "Results."}</h1>
      {results?.name && <p className="lede reveal" style={{ "--i": 2 }}>{results.name}</p>}

      {error && <StatusMessage kind="error">{error}</StatusMessage>}
      {!results && !error && (
        <div className="stack section-block"><div className="skeleton" /><div className="skeleton" /></div>
      )}

      {results && (
        <>
          {results.outcome === "winner" && (
            <section className="surface winner-card shine section-block reveal">
              <Confetti />
              <span className="trophy"><IconTrophy size={56} color="#fbbf24" /></span>
              <p className="eyebrow" style={{ justifyContent: "center", color: "var(--amber)" }}>Winner</p>
              <h2 className="winner-name">{results.winner.name}</h2>
              <p className="muted">
                {results.winner.party || "Independent"} · {results.winner.votes} of {results.stats.totalVotes} votes
              </p>
            </section>
          )}
          {results.outcome === "tie" && (
            <section className="surface winner-card section-block reveal">
              <span className="trophy"><IconTrophy size={48} color="#fbbf24" /></span>
              <h2>It's a tie</h2>
              <p className="muted">
                {results.tiedCandidates.map((c) => c.name).join(" & ")} have {results.tiedCandidates[0].voteCount} votes each.
                The election office will decide how to proceed.
              </p>
            </section>
          )}
          {results.outcome === "no-votes" && (
            <StatusMessage kind="warning">The election closed without any votes being cast.</StatusMessage>
          )}

          <section className="surface section-block reveal" style={{ "--i": 1 }}>
            <div className="spread">
              <div className="stats" style={{ flex: 1 }}>
                <div className="stat"><small>Verified voters</small><strong>{results.stats.approved}</strong></div>
                <div className="stat"><small>Votes cast</small><strong>{results.stats.totalVotes}</strong></div>
              </div>
              <TurnoutRing value={results.stats.turnout} />
            </div>
            {results.started && !results.ended && !results.expired && (
              <div className="spread" style={{ marginTop: 22 }}>
                <span className="badge ok"><span className="live-dot" /> Voting in progress</span>
                <Countdown seconds={secondsLeft} />
              </div>
            )}
          </section>

          {!results.started && (
            <StatusMessage kind="info">Voting hasn't started yet. Turnout appears here once it does.</StatusMessage>
          )}

          {results.started && !results.ended && (
            <section className="surface section-block reveal" style={{ "--i": 2, textAlign: "center" }}>
              <IconLock size={34} color="var(--cyan)" />
              <h2 style={{ marginTop: 12 }}>Tallies are sealed until voting closes</h2>
              <p className="muted" style={{ margin: 0 }}>
                Per-candidate counts are published when the election office closes the election, so
                early numbers can't influence anyone who hasn't voted yet.
              </p>
            </section>
          )}

          {results.ended && results.candidates.length > 0 && (
            <section className="surface section-block reveal" style={{ "--i": 2 }}>
              <h2 style={{ marginBottom: 22 }}>Full tally</h2>
              <Tally
                candidates={results.candidates}
                totalVotes={results.stats.totalVotes}
                leaderVotes={results.candidates[0]?.voteCount || 0}
              />
            </section>
          )}
        </>
      )}
    </main>
  );
}
