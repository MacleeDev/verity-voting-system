import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useWeb3 } from "../contexts/Web3Context";
import { confirmContractTransaction } from "../utils/confirmContractTransaction";
import { friendlyError } from "../utils/errors";
import { initials } from "../utils/student";
import { useSecondsLeft } from "../hooks/useElection";
import StatusMessage from "../components/StatusMessage";
import WalletCard from "../components/WalletCard";
import Countdown from "../components/Countdown";
import Modal from "../components/Modal";
import SuccessCheck from "../components/SuccessCheck";
import { IconArrow, IconCheck } from "../components/Icons";

export default function VotingPage() {
  const { voterAccount, voterContract, connectVoterWallet, connectingRole, refreshVoterWallet, error } = useWeb3();
  const [candidates, setCandidates] = useState([]);
  const [voterStatus, setVoterStatus] = useState(null);
  const [election, setElection] = useState(null);
  const [selected, setSelected] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [isVoting, setIsVoting] = useState(false);
  const [justVoted, setJustVoted] = useState(false);
  const [status, setStatus] = useState(null);

  const loadData = useCallback(async () => {
    if (!voterContract || !voterAccount) return;
    try {
      const [name, endTime, started, ended, count, voter] = await Promise.all([
        voterContract.electionName(),
        voterContract.endTime(),
        voterContract.electionStarted(),
        voterContract.electionEnded(),
        voterContract.candidatesCount(),
        voterContract.getVoter(voterAccount),
      ]);
      const list = await Promise.all(
        Array.from({ length: Number(count) }, (_, i) => voterContract.getCandidate(i + 1))
      );
      setElection({ name, endTime: Number(endTime), started, ended });
      setCandidates(list.map(([id, cName, party]) => ({ id: Number(id), name: cName, party })));
      const [vName, , isRegistered, isApproved, hasVoted] = voter;
      setVoterStatus({ name: vName, isRegistered, isApproved, hasVoted });
    } catch (err) {
      setStatus({ kind: "error", text: friendlyError(err) });
    }
  }, [voterContract, voterAccount]);

  // Keep the ballot in step with the chain: the admin may start or end the
  // election, or approve this student, while the page is open.
  useEffect(() => {
    setVoterStatus(null);
    setElection(null);
    setSelected(null);
    setJustVoted(false);
    if (!voterContract || !voterAccount) return undefined;
    loadData();
    const timer = window.setInterval(loadData, 5000);
    return () => window.clearInterval(timer);
  }, [voterContract, voterAccount, loadData]);

  const secondsLeft = useSecondsLeft(election?.started && !election?.ended ? election.endTime : null);
  const expired = election?.started && !election?.ended && secondsLeft === 0;
  const isOpen = election?.started && !election?.ended && !expired;
  const canVote = isOpen && voterStatus?.isApproved && !voterStatus?.hasVoted;
  const chosen = candidates.find((c) => c.id === selected);

  const castVote = async () => {
    setConfirming(false);
    setIsVoting(true);
    setStatus(null);
    try {
      const contract = await refreshVoterWallet();
      // The wallet may have been switched; check the account that will sign.
      const signerAddress = await contract.runner.getAddress();
      const [, , isRegistered, isApproved, hasVoted] = await contract.getVoter(signerAddress);
      if (!isRegistered || !isApproved) {
        setStatus({ kind: "error", text: "This wallet is not approved to vote." });
        return;
      }
      if (hasVoted) {
        setStatus({ kind: "warning", text: "This wallet has already voted. Only one vote is allowed." });
        return;
      }

      setStatus({ kind: "pending", text: "Confirm your vote in MetaMask…" });
      const tx = await contract.vote(selected);
      setStatus({ kind: "pending", text: "Recording your vote on the blockchain…" });
      await confirmContractTransaction(tx);
      setStatus(null);
      setJustVoted(true);
      await loadData();
    } catch (err) {
      setStatus({ kind: "error", text: friendlyError(err, "Your vote could not be cast.") });
    } finally {
      setIsVoting(false);
    }
  };

  let notice = null;
  if (voterStatus && !voterStatus.isRegistered) {
    notice = (
      <StatusMessage kind="info">
        This wallet isn't registered yet. <Link to="/register">Register first</Link>, then come back here.
      </StatusMessage>
    );
  } else if (voterStatus && !voterStatus.isApproved) {
    notice = <StatusMessage kind="warning">Your registration is waiting for verification by the election office.</StatusMessage>;
  } else if (election && !election.started) {
    notice = <StatusMessage kind="info">Voting hasn't opened yet. This page updates by itself when it does.</StatusMessage>;
  } else if (expired) {
    notice = <StatusMessage kind="warning">Voting time is over. Results will be published shortly.</StatusMessage>;
  } else if (election?.ended) {
    notice = <StatusMessage kind="info">The election has ended. <Link to="/results">See the results</Link>.</StatusMessage>;
  }

  return (
    <main className="page-shell">
      <p className="eyebrow reveal">The ballot</p>
      <h1 className="reveal" style={{ "--i": 1 }}>{election?.name || "Cast your vote."}</h1>
      <p className="lede reveal" style={{ "--i": 2 }}>
        Choose one candidate. Your vote is final once it's on the blockchain.
      </p>

      <WalletCard
        account={voterAccount}
        label={voterStatus?.name ? `Voting as ${voterStatus.name}` : "Student wallet"}
        prompt="Connect your registered wallet to see the ballot"
        connectLabel="Connect wallet"
        connecting={connectingRole === "voter"}
        onConnect={connectVoterWallet}
      />

      {isOpen && (
        <section className="surface spread reveal" style={{ marginBottom: 30 }}>
          <div>
            <span className="badge ok"><span className="live-dot" /> Voting is open</span>
            <p className="muted" style={{ margin: "10px 0 0" }}>Closes {new Date(election.endTime * 1000).toLocaleString()}</p>
          </div>
          <Countdown seconds={secondsLeft} />
        </section>
      )}

      {justVoted || voterStatus?.hasVoted ? (
        <section className="surface glow reveal">
          <SuccessCheck title={justVoted ? "Your vote is in!" : "You've already voted"}>
            <p>Your vote is recorded on the blockchain and can't be changed. Thank you for taking part.</p>
          </SuccessCheck>
          <div className="row" style={{ justifyContent: "center" }}>
            <Link className="btn btn-ghost" to="/results">Follow the results <IconArrow /></Link>
          </div>
        </section>
      ) : (
        <>
          {notice}
          {canVote && (
            <div className="candidate-grid section-block" role="radiogroup" aria-label="Candidates">
              {candidates.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={selected === c.id}
                  className={`candidate reveal${selected === c.id ? " selected" : ""}`}
                  style={{ "--i": i }}
                  onClick={() => setSelected(c.id)}
                  disabled={isVoting}
                >
                  <span className="tick"><IconCheck size={18} /></span>
                  <span className="avatar">{initials(c.name)}</span>
                  <span>
                    <span className="ballot-no">Ballot #{String(c.id).padStart(2, "0")}</span>
                    <h3>{c.name}</h3>
                    <p>{c.party || "Independent"}</p>
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {canVote && chosen && !justVoted && (
        <div className="vote-bar">
          <span>Selected: <strong>{chosen.name}</strong></span>
          <button className="btn" onClick={() => setConfirming(true)} disabled={isVoting}>
            {isVoting ? <><span className="spinner" /> Voting…</> : <>Cast vote <IconArrow /></>}
          </button>
        </div>
      )}

      <Modal open={confirming} onClose={() => setConfirming(false)} labelledBy="confirm-title">
        {chosen && (
          <>
            <span className="avatar">{initials(chosen.name)}</span>
            <h2 id="confirm-title">Vote for {chosen.name}?</h2>
            <p className="muted">{chosen.party || "Independent"}</p>
            <p className="muted" style={{ fontSize: 14 }}>You can only vote once. This can't be undone.</p>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setConfirming(false)}>Go back</button>
              <button className="btn btn-success" onClick={castVote}>Yes, cast my vote</button>
            </div>
          </>
        )}
      </Modal>

      {error && <StatusMessage kind="error">{error}</StatusMessage>}
      {status && <StatusMessage kind={status.kind}>{status.text}</StatusMessage>}
      {canVote && <div style={{ height: 90 }} />}
    </main>
  );
}
