<div align="center">

# 🗳️ Verity: Blockchain Student Elections

**Transparent, verified student elections for Dedan Kimathi University of Technology.**
Students register with their registration number, the election office verifies them
against the official student roster, and each verified student casts one vote
recorded on the blockchain.

![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?logo=solidity)
![Foundry](https://img.shields.io/badge/Foundry-forge%20%7C%20anvil-orange)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%208-47A248?logo=mongodb&logoColor=white)
![ethers.js](https://img.shields.io/badge/ethers.js-6-2535A0)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

<img src="docs/screenshots/home.png" alt="Verity home page showing a live election, countdown and turnout" width="820" />

</div>

---

## Contents

- [Features](#features)
- [How an election works](#how-an-election-works)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Everyday commands](#everyday-commands)
- [Using the app](#using-the-app)
- [The student roster](#the-student-roster)
- [Security](#security)
- [Tests](#tests)
- [Project structure](#project-structure)
- [Configuration](#configuration)
- [Troubleshooting](#troubleshooting)
- [License](#license)

## Features

- **Verified voters only.** Each registration is checked against the official
  student roster before the admin can approve it.
- **One student, one vote.** The smart contract allows each registration number
  and each wallet to register once, and each voter to vote once.
- **Registration numbers in the DeKUT format,** e.g. `C026-01-0728/2023`.
  Spaces and lowercase are ignored, so `c026-01 -0728 /2023` is the same number.
- **Full names:** at least a first and last name. A student may leave out their
  middle name and still match the roster.
- **Sealed tallies.** Only turnout is shown while voting is open; per-candidate
  counts are published when the election closes.
- **Ballot privacy.** The on-chain vote event doesn't record which candidate was chosen.
- **Modern, animated UI** that works on desktop and mobile, and respects the
  operating system's reduced-motion setting.
- **Repairs stuck MetaMask transactions** automatically after a local chain reset.

<div align="center">
<img src="docs/screenshots/register-mobile.png" alt="Registration page on a phone" width="300" />
</div>

## How an election works

```
 Admin imports roster ─► Admin starts election ─► Student registers
                                                         │
     Results published ◄─ Admin closes ◄─ Student votes ◄┴─ Admin approves
                                                            (only if roster matches)
```

1. **The admin imports the student roster:** a CSV of registration numbers and full names.
2. **The admin starts the election:** a name, the candidates, and how long voting stays open.
3. **A student registers** with MetaMask, their full name and registration number.
   The contract stores only a hash of the number and refuses duplicates.
4. **The backend matches the registration against the roster.** The admin sees
   one of three badges:
   - **Matches roster**
   - **Name doesn't match roster**
   - **Not on roster**

   Only matching students can be approved. Rejecting a registration frees the
   number, so the student can register again with the right details.
5. **Approved students vote once.** The vote page asks them to confirm first.
6. **The admin closes the election,** and the winner and full tally are published.

## Tech stack

| Part | Technology | Role |
|---|---|---|
| [`contracts/`](contracts/) | Solidity 0.8.24 + Foundry | Election rules: candidates, registrations, votes |
| [`backend/`](backend/) | Node.js, Express, MongoDB, ethers v6 | Student roster, verification, signed admin API, results |
| [`frontend/`](frontend/) | React 18, React Router, ethers v6 | Home, Register, Vote, Results and Admin pages |
| Local chain | Anvil (chain ID `31337`) | Local Ethereum node for development |

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) 18 or newer
- [Foundry](https://book.getfoundry.sh/getting-started/installation) (`forge`, `anvil`)
- [MongoDB Community Server](https://www.mongodb.com/try/download/community), running locally
- [MetaMask](https://metamask.io/) browser extension

### One-time setup

```powershell
git clone <your-repo-url> voting-system
cd voting-system

# Install backend + frontend packages
npm install

# Install the Foundry standard library used by the contract tests
cd contracts
forge install foundry-rs/forge-std --no-git
cd ..

# Create your environment files
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
```

On macOS or Linux, use `cp` instead of `copy`.

### MetaMask setup (once)

1. Add a network in MetaMask:
   - **Network name:** Local Anvil
   - **RPC URL:** `http://127.0.0.1:8545`
   - **Chain ID:** `31337`
   - **Currency symbol:** `ETH`
2. Start Anvil (see below). It prints 10 test accounts with private keys.
3. Import **account #0**: this is the **admin**, because it deploys the contract.
4. Import two or three more accounts to act as **students**.

These are well-known local test keys. Never send real funds to them.

## Everyday commands

Open **four terminals**, all starting in the project folder.

### First run, or a brand-new election

```powershell
# Terminal 1: blockchain (leave it open)
npm run chain:reset

# Terminal 2: deploy the contract (wait until Terminal 1 says "Listening")
npm run deploy:local:fallback

# Terminal 3: backend (leave it open)
cd backend
npm start

# Terminal 4: frontend (leave it open), opens http://localhost:3000
cd frontend
npm start
```

### Continuing an existing election

```powershell
# Terminal 1
npm run chain

# Terminal 3
cd backend
npm start

# Terminal 4
cd frontend
npm start
```

Skip the deploy here: `npm run chain` saves the chain to `anvil-state.json`, so the
contract, registrations and votes are still there after a restart.

| Command | What it does |
|---|---|
| `npm run chain` | Starts Anvil and keeps the previous chain state |
| `npm run chain:reset` | Starts Anvil with an empty chain (redeploy afterwards) |
| `npm run deploy:local:fallback` | Compiles and deploys the contract, then writes its address and ABI into the frontend and `backend/.env` |
| `npm test` | Runs the contract, backend and frontend tests |

Each contract holds **one** election. For a new election, use `chain:reset` and deploy again.
The student roster is stored in MongoDB, so you don't have to import it again.

## Using the app

1. **Admin → Connect admin wallet,** using MetaMask account #0. Sign the
   *"Verity admin access"* message. This is the admin login; it costs nothing
   and lasts about 25 minutes.
2. **Admin → 02 · Student roster:** import a CSV ([see below](#the-student-roster)).
3. **Admin → 01 · Ballot:** add candidates, set the duration, and click **Start election**.
4. **Switch MetaMask to a student account → Register:** enter a full name and a
   registration number from the roster.
5. **Switch back to the admin → Admin → 03 · Verify:** students marked **Matches roster** can be approved.
6. **Student account → Vote:** pick a candidate, click **Cast vote**, then confirm.
7. **Admin → 04 · Close → Close & publish results,** then open **Results**.

Before each MetaMask prompt, check the selected account. Admin actions need
account #0; registering and voting need a student account.

## The student roster

The roster is a CSV with one student per line. The first line can be a header.

```csv
Registration Number,Full Name
C026-01-0728/2023,Ada Wanjiru Lovelace
C026-01-0729/2023,Brian Otieno Kipchumba
```

There's a ready-made example in [`samples/student-roster.csv`](samples/student-roster.csv).

**Making one in Excel:**
1. Put the registration number in column A and the full name in column B.
2. Use **File → Save As → CSV (Comma delimited)**.
3. Upload it on the Admin page. Tick **Replace the existing roster** to swap out the old list completely.

Rows with an invalid registration number, a single name or a duplicate number
are skipped, and the app lists which lines were skipped and why.

**How names are matched:** every name the student types must be part of their
roster name, and they must type at least two names. Case and word order don't matter.

| Roster name | Student types | Result |
|---|---|---|
| Maclee Minor Muturi | Maclee Muturi | ✅ Matches roster |
| Maclee Minor Muturi | Muturi Maclee | ✅ Matches roster |
| Maclee Minor Muturi | Maclee Kamau | ❌ Name doesn't match roster |
| Maclee Minor Muturi | Maclee | ❌ Needs first and last name |

## Security

| Rule | Enforced by |
|---|---|
| One registration per wallet, one wallet per registration number | Smart contract (`regNumberOwner`) |
| Full name of at least two words, registration number required | Smart contract, plus format checks in frontend and backend |
| Only the admin can start, approve, reject or close | Smart contract (`onlyAdmin`) |
| No approvals or registrations after the election ends | Smart contract |
| Admin API (roster, voter list) | MetaMask-signed login, checked against the contract's on-chain `admin()` |
| Registration number sent to the backend | Accepted only if its hash matches the one on-chain |
| Vote privacy | The `VoteCast` event doesn't include the candidate |
| API hardening | `helmet` security headers, rate limiting, CORS limited to `CORS_ORIGIN`, JSON size limit |

**Known limits:**
- Everything on a public blockchain is visible. A determined observer could
  still work out how someone voted from the contract's state changes. A fully
  secret ballot needs commit-reveal voting or zero-knowledge proofs.
- Registration numbers follow a known format, so their on-chain hashes can be
  guessed by brute force. The hash keeps the numbers from being read casually,
  not from a determined attacker.

## Tests

```powershell
npm run test:contracts   # 24 Forge tests: registration, approval, voting, uniqueness
npm run test:backend     # 10 tests: student rules, roster parsing, admin signatures
npm run test:frontend    # 8 tests: registration flow and validation
npm test                 # everything
```

## Project structure

```
voting-system/
├── contracts/
│   ├── src/Election.sol          # the election smart contract
│   ├── test/Election.t.sol       # Forge tests
│   └── script/Deploy.s.sol       # Forge deploy script
├── backend/
│   ├── src/controllers/          # voters, students (roster), election/results
│   ├── src/middleware/auth.js    # signed admin authentication
│   ├── src/models/               # Voter, Student, Election (MongoDB)
│   ├── src/utils/student.js      # registration number + name rules
│   └── test/                     # backend tests
├── frontend/
│   └── src/
│       ├── pages/                # Home, Register, Vote, Results, Admin
│       ├── components/           # shared UI components
│       ├── contexts/Web3Context  # MetaMask connection
│       └── utils/                # nonce repair, validation, API client
├── scripts/deploy-local.js       # one-command local deploy
├── samples/student-roster.csv    # example roster
└── docs/screenshots/
```

## Configuration

| File | Variable | Purpose |
|---|---|---|
| `backend/.env` | `MONGO_URI` | MongoDB connection string |
| `backend/.env` | `RPC_URL` | Blockchain node (default `http://127.0.0.1:8545`) |
| `backend/.env` | `CONTRACT_ADDRESS` | Filled in by `deploy:local:fallback` |
| `backend/.env` | `CORS_ORIGIN` | Frontend URL(s) allowed to call the API |
| `frontend/.env` | `REACT_APP_API_URL` | Backend URL (default `http://localhost:5000/api`) |
| `frontend/.env` | `REACT_APP_SCHOOL_NAME` | Name shown in the header |
| `frontend/.env` | `REACT_APP_RPC_URL` | Anvil RPC, used to repair stuck transactions |

The registration-number format is defined in two files, which must stay identical:
[`backend/src/utils/student.js`](backend/src/utils/student.js) and
[`frontend/src/utils/student.js`](frontend/src/utils/student.js).

## Troubleshooting

**A MetaMask transaction stays "pending".**
MetaMask remembers transaction counters (nonces) for each account. After
`npm run chain:reset` they're ahead of the fresh chain. The app detects this and
fills the gap automatically, so there's no need to clear MetaMask's data. Using
`npm run chain`, which keeps state, avoids the problem entirely.

**"No Election contract found at 0x…"**
The chain was reset but the contract wasn't redeployed. Run
`npm run deploy:local:fallback` and refresh the page.

**The frontend fails with "Module not found: contractData.json".**
Run `npm run deploy:local:fallback` before starting the frontend. It creates that file.

**"Admin signature required" or "expired".**
Reconnect the admin wallet on the Admin page and sign the login message again.

**I changed backend code but nothing changed.**
Restart the backend (Ctrl + C, then `npm start`). Node only loads code when it starts.

**Port already in use.**
An old Anvil, backend or frontend is still running. Close it (Ctrl + C) and try again.

## Deploying to a testnet (optional)

```powershell
cd contracts
forge script script/Deploy.s.sol:DeployElection --rpc-url sepolia --broadcast --verify
./script/export-contract-data.sh 11155111 sepolia
```

Set `SEPOLIA_RPC_URL`, `DEPLOYER_PRIVATE_KEY` and `ETHERSCAN_API_KEY` first.
On a public network, also:
- update the network settings in [`frontend/src/utils/localNode.js`](frontend/src/utils/localNode.js);
- serve the backend over HTTPS.

## License

Released under the [MIT License](LICENSE).
