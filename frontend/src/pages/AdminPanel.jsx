import React, { useCallback, useEffect, useState } from "react";
import { useWeb3 } from "../contexts/Web3Context";
import { confirmContractTransaction } from "../utils/confirmContractTransaction";
import { api, apiError } from "../utils/api";
import { friendlyError } from "../utils/errors";
import { useElection } from "../hooks/useElection";
import StatusMessage from "../components/StatusMessage";
import WalletCard, { shortAddress } from "../components/WalletCard";
import Modal from "../components/Modal";
import { IconCheck, IconPlus, IconRefresh, IconTrash, IconUpload, IconX } from "../components/Icons";

const VERIFICATION = {
  verified: ["ok", "Matches roster"],
  "name-mismatch": ["warn", "Name doesn't match roster"],
  "not-in-roster": ["bad", "Not on roster"],
  "no-roster": ["neutral", "No roster to check"],
};

const emptyCandidate = () => ({ name: "", party: "" });

export default function AdminPanel() {
  const { adminAccount, connectAdminWallet, refreshAdminWallet, getAdminAuthHeaders, connectingRole, error } = useWeb3();
  const { data: election, reload: reloadElection } = useElection("/election", 5000);

  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(null); // which action is running

  // Start-election form
  const [electionName, setElectionName] = useState("");
  const [candidates, setCandidates] = useState([emptyCandidate(), emptyCandidate()]);
  const [duration, setDuration] = useState(60);
  const [durationUnit, setDurationUnit] = useState(60); // seconds per unit

  // Roster
  const [rosterTotal, setRosterTotal] = useState(null);
  const [csv, setCsv] = useState("");
  const [replaceRoster, setReplaceRoster] = useState(false);
  const [rosterReport, setRosterReport] = useState(null);
  const [dragOver, setDragOver] = useState(false);

  // Voters
  const [tab, setTab] = useState("pending");
  const [voters, setVoters] = useState([]);
  const [leaving, setLeaving] = useState(null);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const authed = useCallback(async () => ({ headers: await getAdminAuthHeaders() }), [getAdminAuthHeaders]);

  const loadVoters = useCallback(async () => {
    try {
      const res = await api.get(`/voters?status=${tab}`, await authed());
      setVoters(res.data);
    } catch (err) {
      setStatus({ kind: "error", text: err.response ? apiError(err) : friendlyError(err) });
    }
  }, [tab, authed]);

  const loadRoster = useCallback(async () => {
    try {
      const res = await api.get("/students/summary", await authed());
      setRosterTotal(res.data.total);
    } catch (err) {
      setStatus({ kind: "error", text: err.response ? apiError(err) : friendlyError(err) });
    }
  }, [authed]);

  useEffect(() => {
    if (!adminAccount) return;
    loadRoster().then(loadVoters);
  }, [adminAccount, loadRoster, loadVoters]);

  /// Runs one admin transaction with consistent status messages.
  const runTx = async (key, prompt, send, done) => {
    setBusy(key);
    setStatus({ kind: "pending", text: prompt });
    try {
      const contract = await refreshAdminWallet();
      const tx = await send(contract);
      setStatus({ kind: "pending", text: "Waiting for the blockchain to confirm…" });
      await confirmContractTransaction(tx);
      setStatus({ kind: "success", text: done });
      reloadElection();
      return true;
    } catch (err) {
      setStatus({ kind: "error", text: friendlyError(err) });
      return false;
    } finally {
      setBusy(null);
    }
  };

  const handleStartElection = async (e) => {
    e.preventDefault();
    const rows = candidates
      .map((c) => ({ name: c.name.trim(), party: c.party.trim() }))
      .filter((c) => c.name);
    const seconds = Math.round(Number(duration) * durationUnit);

    if (!electionName.trim()) return setStatus({ kind: "error", text: "Enter an election name." });
    if (rows.length < 1) return setStatus({ kind: "error", text: "Add at least one candidate." });
    const names = rows.map((r) => r.name.toLowerCase());
    if (new Set(names).size !== names.length) return setStatus({ kind: "error", text: "Two candidates have the same name." });
    if (!Number.isFinite(seconds) || seconds < 60) return setStatus({ kind: "error", text: "Voting must stay open for at least 1 minute." });

    await runTx(
      "start",
      "Confirm the new election in MetaMask…",
      (c) => c.startElection(electionName.trim(), rows.map((r) => r.name), rows.map((r) => r.party), seconds),
      "Election started. Voting is now open."
    );
  };

  const handleApprove = async (voter) => {
    const ok = await runTx(
      `approve:${voter.walletAddress}`,
      `Confirm approval of ${voter.name} in MetaMask…`,
      (c) => c.approveVoter(voter.walletAddress),
      `${voter.name} is verified and can vote.`
    );
    if (ok) removeFromList(voter.walletAddress);
  };

  const handleReject = async (voter) => {
    const ok = await runTx(
      `reject:${voter.walletAddress}`,
      `Confirm rejection of ${voter.name} in MetaMask…`,
      (c) => c.rejectVoter(voter.walletAddress),
      `${voter.name}'s registration was rejected. They can register again with correct details.`
    );
    if (ok) removeFromList(voter.walletAddress);
  };

  const removeFromList = (address) => {
    setLeaving(address);
    setTimeout(() => {
      setVoters((list) => list.filter((v) => v.walletAddress !== address));
      setLeaving(null);
    }, 380);
  };

  const handleEndElection = async () => {
    setConfirmEnd(false);
    await runTx("end", "Confirm closing the election in MetaMask…", (c) => c.endElection(), "Election closed. Final results are published.");
  };

  const readFile = (file) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setStatus({ kind: "error", text: "That file is larger than 2 MB." });
    const reader = new FileReader();
    reader.onload = () => setCsv(String(reader.result || ""));
    reader.readAsText(file);
  };

  const handleImport = async () => {
    setBusy("import");
    setRosterReport(null);
    try {
      const res = await api.post("/students/import", { csv, replace: replaceRoster }, await authed());
      setRosterReport(res.data);
      setRosterTotal(res.data.total);
      setCsv("");
      setStatus({ kind: "success", text: `Imported ${res.data.imported} students. The roster now has ${res.data.total}.` });
      loadVoters();
    } catch (err) {
      setRosterReport(err.response?.data?.errors ? { errors: err.response.data.errors, errorCount: err.response.data.errors.length } : null);
      setStatus({ kind: "error", text: err.response ? apiError(err) : friendlyError(err) });
    } finally {
      setBusy(null);
    }
  };

  const handleClearRoster = async () => {
    if (!window.confirm("Remove every student from the roster?")) return;
    try {
      await api.delete("/students", await authed());
      setRosterTotal(0);
      setStatus({ kind: "success", text: "Roster cleared." });
      loadVoters();
    } catch (err) {
      setStatus({ kind: "error", text: err.response ? apiError(err) : friendlyError(err) });
    }
  };

  const updateCandidate = (i, key, value) =>
    setCandidates((list) => list.map((c, j) => (j === i ? { ...c, [key]: value } : c)));

  const started = election?.started;
  const ended = election?.ended;
  const phase = !election ? "…" : ended ? "Closed" : election.expired ? "Time up — close it" : started ? "Voting open" : "Not started";

  return (
    <main className="page-shell">
      <p className="eyebrow reveal">Election office</p>
      <h1 className="reveal" style={{ "--i": 1 }}>Admin console.</h1>
      <p className="lede reveal" style={{ "--i": 2 }}>
        Build the ballot, import the student roster, verify registrations and publish the results.
      </p>

      <WalletCard
        account={adminAccount}
        label="Administrator"
        prompt="Administrator access required"
        connectLabel="Connect admin wallet"
        switchLabel="Reconnect"
        connecting={connectingRole === "admin"}
        onConnect={connectAdminWallet}
      />

      {election && (
        <div className="stats reveal" style={{ "--i": 3, marginBottom: 24 }}>
          <div className="stat"><small>Status</small><strong style={{ fontSize: 20, marginTop: 10 }}>{phase}</strong></div>
          <div className="stat"><small>Registered</small><strong>{election.stats.registered}</strong></div>
          <div className="stat"><small>Verified</small><strong>{election.stats.approved}</strong></div>
          <div className="stat"><small>Votes cast</small><strong>{election.stats.totalVotes}</strong></div>
          <div className="stat"><small>Roster</small><strong>{rosterTotal ?? "—"}</strong></div>
        </div>
      )}

      {adminAccount && (
        <div className="admin-grid">
          {/* 01 Ballot */}
          <section className="surface reveal" style={{ "--i": 1 }}>
            <p className="eyebrow">01 · Ballot</p>
            <h2>{started ? "Election is set" : "Start the election"}</h2>
            {started ? (
              <p className="muted">
                <strong style={{ color: "var(--text)" }}>{election.name}</strong> has {election.candidates.length} candidate
                {election.candidates.length === 1 ? "" : "s"} and {ended ? "is closed" : `closes ${new Date(election.endTime * 1000).toLocaleString()}`}.
                One contract runs one election; deploy a new contract for the next one.
              </p>
            ) : (
              <form className="form-grid" onSubmit={handleStartElection} style={{ marginTop: 16 }}>
                <div className="field">
                  <label htmlFor="election-name">Election name</label>
                  <input id="election-name" className="input" value={electionName} maxLength={80}
                    placeholder="Student Council Elections 2026" onChange={(e) => setElectionName(e.target.value)} />
                </div>
                <div className="field">
                  <label>Candidates</label>
                  <div className="candidate-rows">
                    {candidates.map((c, i) => (
                      <div className="candidate-row" key={i}>
                        <span className="num">{String(i + 1).padStart(2, "0")}</span>
                        <input className="input" placeholder="Candidate name" value={c.name} maxLength={60}
                          aria-label={`Candidate ${i + 1} name`} onChange={(e) => updateCandidate(i, "name", e.target.value)} />
                        <input className="input" placeholder="Party / faculty (optional)" value={c.party} maxLength={60}
                          aria-label={`Candidate ${i + 1} party`} onChange={(e) => updateCandidate(i, "party", e.target.value)} />
                        <button type="button" className="icon-btn" aria-label={`Remove candidate ${i + 1}`}
                          disabled={candidates.length <= 1}
                          onClick={() => setCandidates((list) => list.filter((_, j) => j !== i))}>
                          <IconTrash size={18} />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" style={{ justifySelf: "start", marginTop: 6 }}
                    onClick={() => setCandidates((list) => [...list, emptyCandidate()])} disabled={candidates.length >= 20}>
                    <IconPlus size={16} /> Add candidate
                  </button>
                </div>
                <div className="form-grid two">
                  <div className="field">
                    <label htmlFor="duration">Voting stays open for</label>
                    <input id="duration" className="input" type="number" min="1" value={duration}
                      onChange={(e) => setDuration(e.target.value)} />
                  </div>
                  <div className="field">
                    <label htmlFor="unit">Unit</label>
                    <select id="unit" className="input" value={durationUnit} onChange={(e) => setDurationUnit(Number(e.target.value))}>
                      <option value={60}>Minutes</option>
                      <option value={3600}>Hours</option>
                      <option value={86400}>Days</option>
                    </select>
                  </div>
                </div>
                <button className="btn btn-block" type="submit" disabled={busy === "start"}>
                  {busy === "start" ? <><span className="spinner" /> Starting…</> : "Start election"}
                </button>
              </form>
            )}
          </section>

          {/* 02 Roster */}
          <section className="surface reveal" style={{ "--i": 2 }}>
            <p className="eyebrow">02 · Student roster</p>
            <h2>Official student list</h2>
            <p className="muted">
              {rosterTotal ? `${rosterTotal} students on file.` : "No roster yet."} Upload a CSV with one student per line:
              <span className="mono" style={{ display: "block", marginTop: 6 }}>RegNumber,Full Name</span>
            </p>
            <label
              className={`dropzone${dragOver ? " over" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); readFile(e.dataTransfer.files[0]); }}
            >
              <input type="file" accept=".csv,text/csv,text/plain" onChange={(e) => readFile(e.target.files[0])} />
              <IconUpload size={26} />
              <div style={{ marginTop: 8 }}><strong>Drop a CSV here</strong> <span className="muted">or click to choose</span></div>
            </label>
            <div className="field" style={{ marginTop: 14 }}>
              <textarea className="input" value={csv} onChange={(e) => setCsv(e.target.value)}
                placeholder={"C026-01-0728/2023,Ada Wanjiru Lovelace\nC026-01-0729/2023,Brian Otieno Kipchumba"} aria-label="Roster CSV" />
            </div>
            <div className="spread" style={{ marginTop: 14 }}>
              <label className="row muted" style={{ gap: 8, fontSize: 14 }}>
                <input type="checkbox" checked={replaceRoster} onChange={(e) => setReplaceRoster(e.target.checked)} />
                Replace the existing roster
              </label>
              <div className="row">
                {rosterTotal > 0 && <button type="button" className="btn btn-danger btn-sm" onClick={handleClearRoster}>Clear</button>}
                <button type="button" className="btn btn-sm" onClick={handleImport} disabled={!csv.trim() || busy === "import"}>
                  {busy === "import" ? <><span className="spinner" /> Importing…</> : "Import roster"}
                </button>
              </div>
            </div>
            {rosterReport?.errorCount > 0 && (
              <StatusMessage kind="warning">
                {rosterReport.errorCount} line{rosterReport.errorCount === 1 ? " was" : "s were"} skipped:{" "}
                {rosterReport.errors.slice(0, 5).join("; ")}{rosterReport.errorCount > 5 ? "…" : ""}
              </StatusMessage>
            )}
          </section>

          {/* 03 Verify */}
          <section className="surface full-width reveal" style={{ "--i": 3 }}>
            <div className="section-head">
              <div>
                <p className="eyebrow">03 · Verify</p>
                <h2>Registrations</h2>
                <p className="muted">
                  {rosterTotal
                    ? "Only registrations that match the roster can be approved."
                    : "Import the roster to verify students automatically. Until then, check each one by hand."}
                </p>
              </div>
              <div className="row">
                <div className="tabs" role="tablist">
                  {["pending", "approved"].map((t) => (
                    <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
                      {t === "pending" ? "Pending" : "Approved"}
                    </button>
                  ))}
                </div>
                <button className="icon-btn" aria-label="Refresh list" onClick={loadVoters}><IconRefresh /></button>
              </div>
            </div>

            <ul className="voter-list">
              {voters.map((v, i) => {
                const [tone, label] = VERIFICATION[v.verification] || VERIFICATION["no-roster"];
                const approvable = v.verification === "verified" || v.verification === "no-roster";
                return (
                  <li key={v.walletAddress} className={`voter-item${leaving === v.walletAddress ? " leaving" : ""}`} style={{ "--i": i }}>
                    <div className="spread">
                      <div>
                        <div className="row" style={{ gap: 10 }}>
                          <strong style={{ fontSize: 16 }}>{v.name}</strong>
                          <span className={`badge ${tone}`}>
                            {tone === "ok" ? <IconCheck size={13} /> : tone === "bad" ? <IconX size={13} /> : null} {label}
                          </span>
                          {v.hasVoted && <span className="badge ok">Voted</span>}
                        </div>
                        <div className="voter-meta" style={{ marginTop: 6 }}>
                          <span>Reg. no: <b className="mono">{v.regNumber || "not received yet"}</b></span>
                          {v.verification === "name-mismatch" && <span>Roster name: <b>{v.rosterName}</b></span>}
                          <span>Wallet: <span className="mono" title={v.walletAddress}>{shortAddress(v.walletAddress)}</span></span>
                        </div>
                      </div>
                      {tab === "pending" && (
                        <div className="row">
                          <button className="btn btn-success btn-sm" onClick={() => handleApprove(v)}
                            disabled={!approvable || Boolean(busy) || ended}
                            title={approvable ? "" : "Only registrations that match the roster can be approved"}>
                            {busy === `approve:${v.walletAddress}` ? <span className="spinner" /> : <IconCheck size={16} />} Approve
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleReject(v)} disabled={Boolean(busy)}>
                            {busy === `reject:${v.walletAddress}` ? <span className="spinner" /> : <IconX size={16} />} Reject
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
              {voters.length === 0 && (
                <li className="empty">{tab === "pending" ? "No registrations waiting. 🎉" : "No approved voters yet."}</li>
              )}
            </ul>
          </section>

          {/* 04 Close */}
          <section className="surface full-width spread reveal" style={{ "--i": 4 }}>
            <div>
              <p className="eyebrow">04 · Close</p>
              <h2>Close the election</h2>
              <p className="muted" style={{ margin: 0 }}>Stops voting and publishes the final tally. This can't be undone.</p>
            </div>
            <button className="btn btn-danger" onClick={() => setConfirmEnd(true)} disabled={!started || ended || Boolean(busy)}>
              {busy === "end" ? <><span className="spinner" /> Closing…</> : ended ? "Election closed" : "Close & publish results"}
            </button>
          </section>
        </div>
      )}

      <Modal open={confirmEnd} onClose={() => setConfirmEnd(false)} labelledBy="end-title">
        <h2 id="end-title">Close the election?</h2>
        <p className="muted">
          Voting stops right away and the results are published for everyone. {election?.stats.totalVotes ?? 0} of{" "}
          {election?.stats.approved ?? 0} verified students have voted.
        </p>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={() => setConfirmEnd(false)}>Cancel</button>
          <button className="btn btn-danger" onClick={handleEndElection}>Close election</button>
        </div>
      </Modal>

      {error && <StatusMessage kind="error">{error}</StatusMessage>}
      {status && (
        <div className="toast-dock" key={status.text}>
          <StatusMessage kind={status.kind}>{status.text}</StatusMessage>
          {status.kind !== "pending" && (
            <button className="icon-btn toast-close" aria-label="Dismiss" onClick={() => setStatus(null)}><IconX size={16} /></button>
          )}
        </div>
      )}
    </main>
  );
}
