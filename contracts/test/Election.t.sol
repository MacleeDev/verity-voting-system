// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "../lib/forge-std/src/Test.sol";
import {Election} from "../src/Election.sol";

contract ElectionTest is Test {
    Election public election;

    address public admin = address(this);
    address public voter1 = address(0x1);
    address public voter2 = address(0x2);

    bytes32 internal constant REG1 = keccak256("SCT211-0001/2023");
    bytes32 internal constant REG2 = keccak256("SCT211-0002/2023");

    event VoteCast(address indexed voter);

    function setUp() public {
        election = new Election();
    }

    function _startTestElection() internal {
        string[] memory names = new string[](2);
        names[0] = "Alice";
        names[1] = "Bob";
        string[] memory parties = new string[](2);
        parties[0] = "A";
        parties[1] = "B";
        election.startElection("Test", names, parties, 3600);
    }

    function _register(address who, string memory name, bytes32 reg) internal {
        vm.prank(who);
        election.registerVoter(name, reg);
    }

    // ---------- Setup ----------

    function test_AdminIsDeployer() public view {
        assertEq(election.admin(), admin);
    }

    function test_StartElection() public {
        _startTestElection();
        assertTrue(election.electionStarted());
        assertEq(election.candidatesCount(), 2);
    }

    function test_RevertWhen_NonAdminStartsElection() public {
        string[] memory names = new string[](1);
        names[0] = "Alice";
        string[] memory parties = new string[](1);
        parties[0] = "A";

        vm.prank(voter1);
        vm.expectRevert("Only admin can call this");
        election.startElection("Bad", names, parties, 3600);
    }

    function test_RevertWhen_DurationIsZero() public {
        string[] memory names = new string[](1);
        names[0] = "Alice";
        string[] memory parties = new string[](1);
        parties[0] = "A";

        vm.expectRevert("Duration must be positive");
        election.startElection("Test", names, parties, 0);
    }

    function test_RevertWhen_CandidateNameIsEmpty() public {
        string[] memory names = new string[](2);
        names[0] = "Alice";
        names[1] = "";
        string[] memory parties = new string[](2);
        parties[0] = "A";
        parties[1] = "B";

        vm.expectRevert("Candidate name required");
        election.startElection("Test", names, parties, 3600);
    }

    // ---------- Registration ----------

    function test_RegistrationStoresOnlyHash() public {
        _register(voter1, "Ada Lovelace", REG1);

        (string memory name, bytes32 regHash, bool isRegistered, , ) = election.getVoter(voter1);
        assertEq(name, "Ada Lovelace");
        assertEq(regHash, REG1);
        assertTrue(isRegistered);
        assertEq(election.regNumberOwner(REG1), voter1);
        assertEq(election.registeredCount(), 1);
    }

    function test_RevertWhen_RegNumberAlreadyUsed() public {
        _register(voter1, "Ada Lovelace", REG1);

        vm.prank(voter2);
        vm.expectRevert("Registration number already registered");
        election.registerVoter("Grace Hopper", REG1);
    }

    function test_RevertWhen_WalletRegistersTwice() public {
        _register(voter1, "Ada Lovelace", REG1);

        vm.prank(voter1);
        vm.expectRevert("Already registered");
        election.registerVoter("Ada Lovelace", REG2);
    }

    function test_RevertWhen_OnlyOneName() public {
        vm.prank(voter1);
        vm.expectRevert("Enter first and last name");
        election.registerVoter("Ada", REG1);
    }

    function test_RevertWhen_NameIsOnlySpaces() public {
        vm.prank(voter1);
        vm.expectRevert("Enter first and last name");
        election.registerVoter("   ", REG1);
    }

    function test_AcceptsNamesWithExtraSpaces() public {
        _register(voter1, "  Ada   King Lovelace ", REG1);
        (, , bool isRegistered, , ) = election.getVoter(voter1);
        assertTrue(isRegistered);
    }

    function test_RevertWhen_RegNumberMissing() public {
        vm.prank(voter1);
        vm.expectRevert("Registration number required");
        election.registerVoter("Ada Lovelace", bytes32(0));
    }

    function test_RevertWhen_RegisteringAfterElectionEnded() public {
        _startTestElection();
        election.endElection();

        vm.prank(voter1);
        vm.expectRevert("Election has ended");
        election.registerVoter("Late Student", REG1);
    }

    // ---------- Approval ----------

    function test_RegisterRequiresApprovalBeforeVoting() public {
        _startTestElection();
        _register(voter1, "Ada Lovelace", REG1);

        (, , bool isRegistered, bool isApproved, ) = election.getVoter(voter1);
        assertTrue(isRegistered);
        assertFalse(isApproved);

        vm.prank(voter1);
        vm.expectRevert("Not approved to vote");
        election.vote(1);

        election.approveVoter(voter1);
        assertEq(election.approvedCount(), 1);

        vm.prank(voter1);
        election.vote(1);

        (, , , , bool hasVoted) = election.getVoter(voter1);
        assertTrue(hasVoted);
        assertEq(election.totalVotes(), 1);
    }

    function test_RevertWhen_NonAdminApproves() public {
        _register(voter1, "Ada Lovelace", REG1);

        vm.prank(voter2);
        vm.expectRevert("Only admin can call this");
        election.approveVoter(voter1);
    }

    function test_RevertWhen_ApprovingAfterElectionEnded() public {
        _startTestElection();
        _register(voter1, "Ada Lovelace", REG1);
        election.endElection();

        vm.expectRevert("Election has ended");
        election.approveVoter(voter1);
    }

    function test_RejectReleasesWalletAndRegNumber() public {
        _register(voter1, "Ada Lovelace", REG1);
        election.rejectVoter(voter1);

        (, , bool isRegistered, , ) = election.getVoter(voter1);
        assertFalse(isRegistered);
        assertEq(election.regNumberOwner(REG1), address(0));
        assertEq(election.registeredCount(), 0);

        // The registration number can now be claimed correctly by the right wallet.
        _register(voter2, "Ada Lovelace", REG1);
        assertEq(election.regNumberOwner(REG1), voter2);
    }

    function test_RevertWhen_RejectingApprovedVoter() public {
        _register(voter1, "Ada Lovelace", REG1);
        election.approveVoter(voter1);

        vm.expectRevert("Approved voter cannot be rejected");
        election.rejectVoter(voter1);
    }

    // ---------- Voting ----------

    function test_RevertWhen_DoubleVoting() public {
        _startTestElection();
        _register(voter1, "Ada Lovelace", REG1);
        election.approveVoter(voter1);

        vm.prank(voter1);
        election.vote(1);

        vm.prank(voter1);
        vm.expectRevert("Already voted");
        election.vote(2);
    }

    function test_VoteEventDoesNotRevealCandidate() public {
        _startTestElection();
        _register(voter1, "Ada Lovelace", REG1);
        election.approveVoter(voter1);

        vm.expectEmit(true, false, false, true);
        emit VoteCast(voter1);
        vm.prank(voter1);
        election.vote(2);
    }

    function test_RevertWhen_InvalidCandidate() public {
        _startTestElection();
        _register(voter1, "Ada Lovelace", REG1);
        election.approveVoter(voter1);

        vm.prank(voter1);
        vm.expectRevert("Invalid candidate");
        election.vote(3);
    }

    function test_RevertWhen_VotingAfterTimeExpires() public {
        _startTestElection();
        _register(voter1, "Ada Lovelace", REG1);
        election.approveVoter(voter1);

        vm.warp(block.timestamp + 3601);
        vm.prank(voter1);
        vm.expectRevert("Voting period is over");
        election.vote(1);
    }

    function test_RevertWhen_VotingAfterElectionEnded() public {
        _startTestElection();
        _register(voter1, "Ada Lovelace", REG1);
        election.approveVoter(voter1);
        election.endElection();

        vm.prank(voter1);
        vm.expectRevert("Election has ended");
        election.vote(1);
    }

    function test_WinnerIsComputedCorrectly() public {
        _startTestElection();
        _register(voter1, "Ada Lovelace", REG1);
        _register(voter2, "Grace Hopper", REG2);
        election.approveVoter(voter1);
        election.approveVoter(voter2);

        vm.prank(voter1);
        election.vote(2); // Bob
        vm.prank(voter2);
        election.vote(2); // Bob

        election.endElection();

        (uint256 winnerId, string memory winnerName, uint256 winnerVotes) = election.getWinner();
        assertEq(winnerId, 2);
        assertEq(winnerName, "Bob");
        assertEq(winnerVotes, 2);
    }
}
