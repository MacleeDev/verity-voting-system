#!/usr/bin/env bash
# Run this after `forge script script/Deploy.s.sol:DeployElection --broadcast`.
# Reads Foundry's broadcast log + compiled ABI and writes
# shared-contract-data/Election.json in the same shape the backend/frontend
# expect (address, abi, network, deployedAt) — so nothing downstream needs
# to change when switching from Hardhat to Foundry.
#
# Usage: ./script/export-contract-data.sh [chainId] [network-name]
# Defaults to Anvil's chain id (31337) and network name "localhost".

set -euo pipefail

CHAIN_ID="${1:-31337}"
NETWORK_NAME="${2:-localhost}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONTRACTS_DIR="$(dirname "$SCRIPT_DIR")"
BROADCAST_FILE="$CONTRACTS_DIR/broadcast/Deploy.s.sol/$CHAIN_ID/run-latest.json"
ABI_FILE="$CONTRACTS_DIR/out/Election.sol/Election.json"
OUT_DIR="$CONTRACTS_DIR/../shared-contract-data"

if ! command -v jq >/dev/null 2>&1; then
  echo "jq is required (brew install jq / apt install jq)" >&2
  exit 1
fi

if [ ! -f "$BROADCAST_FILE" ]; then
  echo "No broadcast file found at $BROADCAST_FILE" >&2
  echo "Run the deploy script with --broadcast first." >&2
  exit 1
fi

if [ ! -f "$ABI_FILE" ]; then
  echo "No ABI found at $ABI_FILE — run 'forge build' first." >&2
  exit 1
fi

ADDRESS=$(jq -r '.transactions[] | select(.contractName=="Election") | .contractAddress' "$BROADCAST_FILE" | head -n 1)

if [ -z "$ADDRESS" ] || [ "$ADDRESS" == "null" ]; then
  echo "Could not find a deployed Election contract address in $BROADCAST_FILE" >&2
  exit 1
fi

mkdir -p "$OUT_DIR"

jq -n \
  --arg address "$ADDRESS" \
  --arg network "$NETWORK_NAME" \
  --arg deployedAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  --slurpfile abiFile "$ABI_FILE" \
  '{address: $address, abi: $abiFile[0].abi, network: $network, deployedAt: $deployedAt}' \
  > "$OUT_DIR/Election.json"

echo "Wrote $OUT_DIR/Election.json"
echo "Contract address: $ADDRESS"
