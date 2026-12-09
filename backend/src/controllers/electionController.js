const Election = require("../models/Election");
const { getContract } = require("../services/blockchainService");

async function readCandidates(contract) {
  const count = Number(await contract.candidatesCount());
  const candidates = [];
  for (let i = 1; i <= count; i++) {
    const [id, name, party, voteCount] = await contract.getCandidate(i);
    candidates.push({ id: Number(id), name, party, voteCount: Number(voteCount) });
  }
  return candidates;
}

async function readState(contract) {
  const [name, started, ended, startTime, endTime, registered, approved, totalVotes] =
    await Promise.all([
      contract.electionName(),
      contract.electionStarted(),
      contract.electionEnded(),
      contract.startTime(),
      contract.endTime(),
      contract.registeredCount(),
      contract.approvedCount(),
      contract.totalVotes(),
    ]);
  const end = Number(endTime);
  return {
    name,
    started,
    ended,
    // Voting time ran out, but the admin has not formally closed it yet.
    expired: started && !ended && end > 0 && Date.now() / 1000 > end,
    startTime: Number(startTime),
    endTime: end,
    stats: {
      registered: Number(registered),
      approved: Number(approved),
      totalVotes: Number(totalVotes),
      turnout: Number(approved) ? Number(totalVotes) / Number(approved) : 0,
    },
  };
}

/// Per-candidate counts are only published once the election has ended, so
/// live tallies cannot sway voters who have not voted yet.
function publicCandidates(candidates, ended) {
  return ended ? candidates : candidates.map(({ voteCount, ...rest }) => rest);
}

/// GET /api/election
async function getElection(req, res) {
  try {
    const contract = getContract();
    const [state, candidates] = await Promise.all([readState(contract), readCandidates(contract)]);
    res.json({ ...state, candidates: publicCandidates(candidates, state.ended) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

/// GET /api/election/results
async function getResults(req, res) {
  try {
    const contract = getContract();
    const [state, candidates] = await Promise.all([readState(contract), readCandidates(contract)]);

    if (!state.ended) {
      return res.json({
        ...state,
        outcome: null,
        winner: null,
        tiedCandidates: [],
        candidates: publicCandidates(candidates, false),
      });
    }

    candidates.sort((a, b) => b.voteCount - a.voteCount);
    // The contract's getWinner() picks the lowest id on a tie and an empty
    // candidate when nobody voted, so the outcome is worked out here.
    const topVotes = candidates.length ? candidates[0].voteCount : 0;
    const leaders = topVotes > 0 ? candidates.filter((c) => c.voteCount === topVotes) : [];
    const outcome = leaders.length === 0 ? "no-votes" : leaders.length > 1 ? "tie" : "winner";

    res.json({
      ...state,
      outcome,
      winner:
        outcome === "winner"
          ? { id: leaders[0].id, name: leaders[0].name, party: leaders[0].party, votes: topVotes }
          : null,
      tiedCandidates: outcome === "tie" ? leaders : [],
      candidates,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

/// POST /api/election/sync   (admin)
/// Persists an off-chain record of the election for history.
async function syncElectionRecord(req, res) {
  try {
    const { contractAddress, name, candidates, startTime, endTime, started, ended } =
      req.body || {};
    if (!contractAddress) return res.status(400).json({ error: "contractAddress required" });

    const record = await Election.findOneAndUpdate(
      { contractAddress },
      { name, candidates, startTime, endTime, started, ended },
      { upsert: true, new: true, runValidators: true }
    );

    res.json(record);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { getElection, getResults, syncElectionRecord };
