// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {Election} from "../src/Election.sol";

/// Deploys the Election contract.
///
/// Usage (from contracts/):
///   forge script script/Deploy.s.sol:DeployElection \
///     --rpc-url localhost --broadcast
///
/// After it runs, use `script/export-contract-data.sh` to write out
/// shared-contract-data/Election.json (address + ABI) for the backend
/// and frontend to consume, in the same shape the Hardhat version used.
contract DeployElection is Script {
    function run() external returns (Election) {
        uint256 deployerPrivateKey = vm.envOr(
            "DEPLOYER_PRIVATE_KEY",
            uint256(0x0)
        );

        if (deployerPrivateKey != 0) {
            vm.startBroadcast(deployerPrivateKey);
        } else {
            // Falls back to the --private-key / --account flag, or Anvil's
            // default unlocked account when run against a local node.
            vm.startBroadcast();
        }

        Election election = new Election();
        console.log("Election deployed to:", address(election));

        vm.stopBroadcast();
        return election;
    }
}
