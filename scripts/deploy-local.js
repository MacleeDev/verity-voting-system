const fs = require("fs");
const path = require("path");
const solc = require("solc");
const { ethers } = require("ethers");

const root = path.join(__dirname, "..");
const sourcePath = path.join(root, "contracts", "src", "Election.sol");
const source = fs.readFileSync(sourcePath, "utf8");
const input = {
  language: "Solidity",
  sources: { "Election.sol": { content: source } },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode"] } },
  },
};

const output = JSON.parse(solc.compile(JSON.stringify(input)));
const errors = (output.errors || []).filter((error) => error.severity === "error");
if (errors.length) {
  console.error(errors);
  process.exit(1);
}

const compiled = output.contracts["Election.sol"].Election;

async function deploy() {
  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL || "http://127.0.0.1:8545");
  const signer = await provider.getSigner(0);
  const factory = new ethers.ContractFactory(
    compiled.abi,
    compiled.evm.bytecode.object,
    signer
  );
  const contract = await factory.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  const data = {
    address,
    abi: compiled.abi,
    network: "localhost",
    deployedAt: new Date().toISOString(),
  };

  fs.mkdirSync(path.join(root, "shared-contract-data"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "shared-contract-data", "Election.json"),
    JSON.stringify(data, null, 2)
  );
  fs.writeFileSync(
    path.join(root, "frontend", "src", "contractData.json"),
    JSON.stringify(data, null, 2)
  );

  const envPath = path.join(root, "backend", ".env");
  const env = fs
    .readFileSync(envPath, "utf8")
    .replace(/^CONTRACT_ADDRESS=.*$/m, `CONTRACT_ADDRESS=${address}`);
  fs.writeFileSync(envPath, env);

  console.log(`Contract deployed: ${address}`);
  console.log(`Admin: ${await contract.admin()}`);
}

deploy().catch((error) => {
  console.error(error);
  process.exit(1);
});
