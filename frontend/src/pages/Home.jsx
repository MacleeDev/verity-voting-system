import React from "react";
import { Link } from "react-router-dom";
import { useElection, useSecondsLeft } from "../hooks/useElection";
import Countdown from "../components/Countdown";
import { IconArrow, IconBallot, IconChart, IconEye, IconId, IconLock, IconShield, IconUser } from "../components/Icons";
import { SCHOOL_NAME } from "../utils/api";

function phaseOf(e) {
  if (!e) return { label: "Connecting…", dot: "amber" };
  if (e.ended) return { label: "Results published", dot: "rose" };
  if (e.expired) return { label: "Voting closed — counting", dot: "amber" };
  if (e.started) return { label: "Voting is open", dot: "" };
  return { label: "Registration open", dot: "amber" };
}

const STEPS = [
  [IconUser, "Register", "Connect your wallet and enter your full name and student registration number."],
  [IconShield, "Get verified", "The election office checks your details against the official student roster."],
  [IconBallot, "Vote once", "Pick your candidate. The blockchain allows one vote per verified student."],
  [IconChart, "See results", "When voting closes the final tally is published for everyone."],
];

const FEATURES = [
  [IconLock, "Tamper-proof", "Every vote is a blockchain transaction. Nobody can change or delete it."],
  [IconId, "One student, one vote", "Each registration number can be used once, enforced by the smart contract."],
  [IconEye, "Private by design", "Registration numbers are stored on-chain only as hashes, and the vote record doesn't name your candidate."],
];

export default function Home() {
  const { data: election, error } = useElection("/election", 5000);
  const secondsLeft = useSecondsLeft(election?.started && !election?.ended ? election.endTime : null);
  const phase = phaseOf(election);

  return (
    <main className="page-shell">
      <section className="hero">
        <div>
          <p className="eyebrow reveal">{SCHOOL_NAME}</p>
          <h1 className="reveal" style={{ "--i": 1 }}>
            Your vote. <span className="gradient-text">Verified.</span> Counted.
          </h1>
          <p className="lede reveal" style={{ "--i": 2 }}>
            A transparent student election on the blockchain. Register with your registration number,
            get verified against the student roster, and cast one vote that nobody can alter.
          </p>
          <div className="hero-actions reveal" style={{ "--i": 3 }}>
            {election?.started && !election?.ended && !election?.expired ? (
              <Link className="btn btn-lg" to="/vote">Cast your vote <IconArrow /></Link>
            ) : election?.ended ? (
              <Link className="btn btn-lg" to="/results">View results <IconArrow /></Link>
            ) : (
              <Link className="btn btn-lg" to="/register">Register to vote <IconArrow /></Link>
            )}
            <Link className="btn btn-ghost btn-lg" to="/results">Live turnout</Link>
          </div>
        </div>

        <div className="surface glow hero-card reveal" style={{ "--i": 2 }}>
          <div className="spread" style={{ marginBottom: 18 }}>
            <span className="badge neutral"><span className={`live-dot ${phase.dot}`} /> {phase.label}</span>
            {election?.name && <span className="faint" style={{ fontSize: 13 }}>{election.name}</span>}
          </div>
          {error ? (
            <p className="muted" style={{ margin: 0 }}>{error}</p>
          ) : election?.started && !election.ended && !election.expired ? (
            <>
              <p className="muted" style={{ marginBottom: 10 }}>Voting closes in</p>
              <Countdown seconds={secondsLeft} />
            </>
          ) : (
            <div className="ballot-visual">
              {[72, 48, 30].map((w, i) => (
                <div key={w} className={`ballot-line${i === 0 ? " chosen" : ""}`}>
                  <span className="badge neutral">0{i + 1}</span>
                  <div className="bar"><span style={{ width: `${w}%`, animationDelay: `${i * 0.25}s` }} /></div>
                </div>
              ))}
            </div>
          )}
          {election && (
            <div className="stats three" style={{ marginTop: 22 }}>
              <div className="stat"><small>Registered</small><strong>{election.stats.registered}</strong></div>
              <div className="stat"><small>Verified</small><strong>{election.stats.approved}</strong></div>
              <div className="stat"><small>Votes</small><strong>{election.stats.totalVotes}</strong></div>
            </div>
          )}
        </div>
      </section>

      <section className="section-block" style={{ marginTop: 90 }}>
        <p className="eyebrow">How it works</p>
        <h2 style={{ marginBottom: 26 }}>Four steps from student to voter.</h2>
        <div className="steps">
          {STEPS.map(([Icon, title, text], i) => (
            <div className="surface step-card reveal" style={{ "--i": i }} key={title}>
              <div className="step-icon"><Icon /></div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section-block surface" style={{ marginTop: 60 }}>
        <div className="feature-grid">
          {FEATURES.map(([Icon, title, text]) => (
            <div className="feature" key={title}>
              <Icon size={24} />
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
