import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ZeroAddress } from "ethers";
import { useWeb3 } from "../contexts/Web3Context";
import { confirmContractTransaction } from "../utils/confirmContractTransaction";
import { api } from "../utils/api";
import { friendlyError } from "../utils/errors";
import {
  clearPendingRegNumber,
  fullNameProblem,
  hashRegNumber,
  loadPendingRegNumber,
  normalizeName,
  normalizeRegNumber,
  regNumberProblem,
  REG_NUMBER_EXAMPLE,
  savePendingRegNumber,
} from "../utils/student";
import StatusMessage from "../components/StatusMessage";
import WalletCard from "../components/WalletCard";
import SuccessCheck from "../components/SuccessCheck";
import { IconArrow, IconCheck } from "../components/Icons";

const STEPS = ["Connect wallet", "Your details", "Confirm", "Done"];

export default function VoterRegister() {
  const { voterAccount, voterContract, connectVoterWallet, connectingRole, error } = useWeb3();
  const [name, setName] = useState("");
  const [regNumber, setRegNumber] = useState("");
  const [touched, setTouched] = useState({ name: false, reg: false });
  const [status, setStatus] = useState(null); // { kind, text }
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [existing, setExisting] = useState(null); // on-chain registration of this wallet
  const [regPending, setRegPending] = useState(false);

  const nameProblem = fullNameProblem(name);
  const regProblem = regNumberProblem(regNumber);

  /// Sends the plain registration number to the backend, which accepts it only
  /// when it matches the hash this wallet stored on-chain.
  const submitRegToBackend = useCallback(async (address) => {
    const pending = loadPendingRegNumber(address);
    if (!pending) return true;
    try {
      await api.post(`/voters/${address}/reg-number`, { regNumber: pending });
      clearPendingRegNumber(address);
      setRegPending(false);
      return true;
    } catch (err) {
      // 400/404 mean the number can never be accepted for this registration.
      if (err.response && [400, 404, 409].includes(err.response.status)) {
        clearPendingRegNumber(address);
        setRegPending(false);
        return true;
      }
      setRegPending(true);
      return false;
    }
  }, []);

  // Load this wallet's on-chain registration, and finish any interrupted submission.
  useEffect(() => {
    let active = true;
    setExisting(null);
    setStatus(null);
    if (!voterContract || !voterAccount) return undefined;

    (async () => {
      try {
        const [chainName, , isRegistered, isApproved, hasVoted] = await voterContract.getVoter(voterAccount);
        if (!active) return;
        setExisting(isRegistered ? { name: chainName, isApproved, hasVoted } : null);
        if (isRegistered && loadPendingRegNumber(voterAccount)) {
          const ok = await submitRegToBackend(voterAccount);
          if (active && !ok) {
            setStatus({ kind: "warning", text: "You're registered on-chain, but your registration number hasn't reached the election office yet. Check that the backend is running, then click Retry." });
          }
        }
      } catch (err) {
        if (active) setStatus({ kind: "error", text: friendlyError(err) });
      }
    })();
    return () => {
      active = false;
    };
  }, [voterContract, voterAccount, submitRegToBackend]);

  const handleRetry = async () => {
    const ok = await submitRegToBackend(voterAccount);
    setStatus(ok
      ? { kind: "success", text: "Your registration number has been sent to the election office." }
      : { kind: "error", text: "Still can't reach the election server. Check that the backend is running and try again." });
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setTouched({ name: true, reg: true });
    if (isSubmitting) return;
    if (!voterContract) return setStatus({ kind: "error", text: "Connect your wallet first." });
    if (nameProblem || regProblem) return;

    const cleanName = normalizeName(name);
    const cleanReg = normalizeRegNumber(regNumber);
    const regHash = hashRegNumber(cleanReg);
    setIsSubmitting(true);
    setStatus(null);

    try {
      // Friendly early checks; the contract enforces both anyway.
      const owner = await voterContract.regNumberOwner(regHash);
      if (owner !== ZeroAddress) {
        setStatus({ kind: "error", text: `Registration number ${cleanReg} is already registered. If that wasn't you, contact the election office.` });
        return;
      }

      await voterContract.registerVoter.estimateGas(cleanName, regHash);
      setStatus({ kind: "pending", text: "Confirm the registration in MetaMask…" });
      const tx = await voterContract.registerVoter(cleanName, regHash);
      savePendingRegNumber(voterAccount, cleanReg);
      setStatus({ kind: "pending", text: "Recording your registration on the blockchain…" });
      await confirmContractTransaction(tx);

      const sent = await submitRegToBackend(voterAccount);
      setExisting({ name: cleanName, isApproved: false, hasVoted: false });
      setStatus(sent ? null : {
        kind: "warning",
        text: "You're registered on-chain, but your registration number couldn't be sent to the election office. Check that the backend is running, then click Retry.",
      });
    } catch (err) {
      // Unless the transaction may still confirm, the saved number belongs to nothing.
      if (err.code !== "TX_PENDING" && voterAccount) clearPendingRegNumber(voterAccount);
      setStatus({ kind: "error", text: friendlyError(err, "Registration failed.") });
    } finally {
      setIsSubmitting(false);
    }
  };

  const step = !voterAccount ? 0 : existing ? 3 : isSubmitting ? 2 : 1;
  const fieldState = (problem, wasTouched, value) =>
    !wasTouched && !value ? "" : problem ? (wasTouched ? "invalid" : "") : "valid";

  return (
    <main className="page-shell narrow-shell">
      <p className="eyebrow reveal">Student registration</p>
      <h1 className="reveal" style={{ "--i": 1 }}>Register to vote.</h1>
      <p className="lede reveal" style={{ "--i": 2 }}>
        Use your own name and student registration number exactly as the school has them. The election
        office verifies every registration against the official student roster.
      </p>

      <ol className="stepper reveal" style={{ "--i": 3, marginTop: 34 }} aria-label="Registration progress">
        {STEPS.map((label, i) => (
          <li key={label} className={i < step ? "done" : i === step ? "current" : ""}>{label}</li>
        ))}
      </ol>

      <WalletCard
        account={voterAccount}
        label="Student wallet"
        prompt="Connect the wallet you'll vote with"
        connectLabel="Connect wallet"
        switchLabel="Use a different wallet"
        connecting={connectingRole === "voter"}
        onConnect={() => { setStatus(null); connectVoterWallet(); }}
      />

      {existing ? (
        <section className="surface glow reveal">
          <SuccessCheck title={existing.isApproved ? "You're verified!" : "You're registered!"}>
            <p>
              <strong style={{ color: "var(--text)" }}>{existing.name}</strong>
              {existing.hasVoted
                ? " — your vote has been recorded. Thank you!"
                : existing.isApproved
                ? " — the election office has verified you. You can vote as soon as voting opens."
                : " — the election office will verify your details against the student roster. Check back soon."}
            </p>
          </SuccessCheck>
          <div className="row" style={{ justifyContent: "center", marginTop: 10 }}>
            <Link className="btn" to="/vote">Go to the ballot <IconArrow /></Link>
            {regPending && (
              <button className="btn btn-ghost" type="button" onClick={handleRetry}>Retry sending registration number</button>
            )}
          </div>
        </section>
      ) : (
        <form className="surface form-grid reveal" style={{ "--i": 4 }} onSubmit={handleRegister} noValidate>
          <div className={`field ${fieldState(nameProblem, touched.name, name)}`}>
            <label htmlFor="voter-name">Full name</label>
            <input
              id="voter-name"
              className="input"
              value={name}
              placeholder="e.g. Ada Wanjiru Lovelace"
              autoComplete="name"
              maxLength={100}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, name: true }))}
              aria-invalid={Boolean(touched.name && nameProblem)}
              aria-describedby="name-hint"
            />
            <span className="field-check"><IconCheck size={18} /></span>
            <span className="field-hint" id="name-hint">
              {touched.name && nameProblem ? nameProblem : "First and last name, at least two names."}
            </span>
          </div>

          <div className={`field ${fieldState(regProblem, touched.reg, regNumber)}`}>
            <label htmlFor="voter-reg">Registration number</label>
            <input
              id="voter-reg"
              className="input mono"
              value={regNumber}
              placeholder={`e.g. ${REG_NUMBER_EXAMPLE}`}
              autoComplete="off"
              spellCheck={false}
              maxLength={40}
              onChange={(e) => setRegNumber(e.target.value.toUpperCase())}
              onBlur={() => setTouched((t) => ({ ...t, reg: true }))}
              aria-invalid={Boolean(touched.reg && regProblem)}
              aria-describedby="reg-hint"
            />
            <span className="field-check"><IconCheck size={18} /></span>
            <span className="field-hint" id="reg-hint">
              {touched.reg && regProblem ? regProblem : `As on your student ID, e.g. ${REG_NUMBER_EXAMPLE}. Each number can only be registered once.`}
            </span>
          </div>

          <button className="btn btn-lg btn-block" type="submit" disabled={!voterAccount || isSubmitting}>
            {isSubmitting ? <><span className="spinner" /> Waiting for confirmation…</> : <>Register to vote <IconArrow /></>}
          </button>
        </form>
      )}

      {error && <StatusMessage kind="error">{error}</StatusMessage>}
      {status && <StatusMessage kind={status.kind}>{status.text}</StatusMessage>}
    </main>
  );
}
