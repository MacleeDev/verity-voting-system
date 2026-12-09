// After running `npm run deploy:local` from the repo root, copy the
// generated `shared-contract-data/Election.json` into `frontend/src/` (or
// set up a small script/symlink to do it automatically) so it can be
// imported here. For now this expects it at src/contractData.json.
let contractData;
try {
  // eslint-disable-next-line global-require
  contractData = require("../contractData.json");
} catch (e) {
  contractData = { address: "", abi: [] };
  // eslint-disable-next-line no-console
  console.warn(
    "src/contractData.json not found — copy it from shared-contract-data/Election.json after deploying."
  );
}

export const CONTRACT_ADDRESS = contractData.address;
export const CONTRACT_ABI = contractData.abi;
