// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Election
/// @notice Single-election voting contract for a school. Students register
/// with their full name and student registration number, the admin verifies
/// them against the official roster and approves them, and approved students
/// cast one vote each.
contract Election {
    uint256 public constant MAX_NAME_LENGTH = 100;

    address public admin;

    struct Candidate {
        uint256 id;
        string name;
        string party; // party, faculty or slogan
        uint256 voteCount;
    }

    struct Voter {
        address voterAddress;
        string name;
        // keccak256 of the normalized registration number (uppercase, no
        // spaces). The number itself is kept off-chain by the backend.
        bytes32 regNumberHash;
        bool isRegistered;
        bool isApproved;
        bool hasVoted;
    }

    string public electionName;
    uint256 public startTime;
    uint256 public endTime;
    bool public electionStarted;
    bool public electionEnded;

    uint256 public candidatesCount;
    mapping(uint256 => Candidate) public candidates;

    mapping(address => Voter) public voters;
    address[] public voterAddresses; // lets the admin panel enumerate registrations

    /// @notice Which wallet holds each registration number: one student, one wallet.
    mapping(bytes32 => address) public regNumberOwner;

    uint256 public approvedCount;
    uint256 public totalVotes;

    event VoterRegistered(address indexed voterAddress, string name, bytes32 regNumberHash);
    event VoterApproved(address indexed voterAddress);
    event VoterRejected(address indexed voterAddress);
    /// @dev Deliberately does not include the candidate, so the event log does
    /// not publish who voted for whom.
    event VoteCast(address indexed voter);
    event ElectionStarted(string name, uint256 startTime, uint256 endTime);
    event ElectionEnded(uint256 endTime);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can call this");
        _;
    }

    modifier electionIsActive() {
        require(electionStarted, "Election has not started");
        require(!electionEnded, "Election has ended");
        require(block.timestamp <= endTime, "Voting period is over");
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    /// @notice Admin sets up and starts the election with its candidates.
    function startElection(
        string memory _electionName,
        string[] memory _candidateNames,
        string[] memory _candidateParties,
        uint256 _durationInSeconds
    ) external onlyAdmin {
        require(!electionStarted, "Election already started");
        require(bytes(_electionName).length > 0, "Election name required");
        require(_durationInSeconds > 0, "Duration must be positive");
        require(_candidateNames.length > 0, "Need at least one candidate");
        require(
            _candidateNames.length == _candidateParties.length,
            "Candidate arrays length mismatch"
        );

        electionName = _electionName;
        startTime = block.timestamp;
        endTime = block.timestamp + _durationInSeconds;
        electionStarted = true;

        for (uint256 i = 0; i < _candidateNames.length; i++) {
            require(bytes(_candidateNames[i]).length > 0, "Candidate name required");
            candidatesCount++;
            candidates[candidatesCount] = Candidate(
                candidatesCount,
                _candidateNames[i],
                _candidateParties[i],
                0
            );
        }

        emit ElectionStarted(_electionName, startTime, endTime);
    }

    /// @notice A student registers with their full name and the hash of their
    /// registration number. Each registration number can be used by one wallet.
    function registerVoter(string memory _name, bytes32 _regNumberHash) external {
        require(!electionEnded, "Election has ended");
        require(_isFullName(_name), "Enter first and last name");
        require(_regNumberHash != bytes32(0), "Registration number required");
        require(!voters[msg.sender].isRegistered, "Already registered");
        require(
            regNumberOwner[_regNumberHash] == address(0),
            "Registration number already registered"
        );

        voters[msg.sender] = Voter({
            voterAddress: msg.sender,
            name: _name,
            regNumberHash: _regNumberHash,
            isRegistered: true,
            isApproved: false,
            hasVoted: false
        });
        voterAddresses.push(msg.sender);
        regNumberOwner[_regNumberHash] = msg.sender;

        emit VoterRegistered(msg.sender, _name, _regNumberHash);
    }

    /// @notice Admin approves a registered voter after verifying their details.
    function approveVoter(address _voterAddress) external onlyAdmin {
        require(!electionEnded, "Election has ended");
        require(voters[_voterAddress].isRegistered, "Voter not registered");
        require(!voters[_voterAddress].isApproved, "Voter already approved");

        voters[_voterAddress].isApproved = true;
        approvedCount++;
        emit VoterApproved(_voterAddress);
    }

    /// @notice Admin rejects a registration and releases both the wallet and the
    /// registration number so the student can register again correctly.
    function rejectVoter(address _voterAddress) external onlyAdmin {
        require(voters[_voterAddress].isRegistered, "Voter not registered");
        require(!voters[_voterAddress].isApproved, "Approved voter cannot be rejected");

        delete regNumberOwner[voters[_voterAddress].regNumberHash];
        delete voters[_voterAddress];
        for (uint256 i = 0; i < voterAddresses.length; i++) {
            if (voterAddresses[i] == _voterAddress) {
                voterAddresses[i] = voterAddresses[voterAddresses.length - 1];
                voterAddresses.pop();
                break;
            }
        }
        emit VoterRejected(_voterAddress);
    }

    /// @notice Approved voter casts a vote for one candidate. One vote per address.
    function vote(uint256 _candidateId) external electionIsActive {
        Voter storage sender = voters[msg.sender];
        require(sender.isRegistered, "Not registered");
        require(sender.isApproved, "Not approved to vote");
        require(!sender.hasVoted, "Already voted");
        require(
            _candidateId > 0 && _candidateId <= candidatesCount,
            "Invalid candidate"
        );

        sender.hasVoted = true;
        candidates[_candidateId].voteCount++;
        totalVotes++;

        emit VoteCast(msg.sender);
    }

    /// @notice Admin closes the election early or after the voting window.
    function endElection() external onlyAdmin {
        require(electionStarted, "Election has not started");
        require(!electionEnded, "Election already ended");

        electionEnded = true;
        emit ElectionEnded(block.timestamp);
    }

    // ---------- View helpers ----------

    function getCandidate(uint256 _id)
        external
        view
        returns (uint256, string memory, string memory, uint256)
    {
        Candidate memory c = candidates[_id];
        return (c.id, c.name, c.party, c.voteCount);
    }

    function getAllVoters() external view returns (address[] memory) {
        return voterAddresses;
    }

    function registeredCount() external view returns (uint256) {
        return voterAddresses.length;
    }

    function getVoter(address _voterAddress)
        external
        view
        returns (string memory, bytes32, bool, bool, bool)
    {
        Voter memory v = voters[_voterAddress];
        return (v.name, v.regNumberHash, v.isRegistered, v.isApproved, v.hasVoted);
    }

    /// @notice Returns the winning candidate. Only meaningful once ended. On a
    /// tie the lowest id is returned; the backend reports ties explicitly.
    function getWinner()
        external
        view
        returns (uint256 winnerId, string memory winnerName, uint256 winnerVotes)
    {
        require(electionEnded, "Election not ended yet");

        uint256 winningVoteCount = 0;
        for (uint256 i = 1; i <= candidatesCount; i++) {
            if (candidates[i].voteCount > winningVoteCount) {
                winningVoteCount = candidates[i].voteCount;
                winnerId = i;
            }
        }
        winnerName = candidates[winnerId].name;
        winnerVotes = winningVoteCount;
    }

    /// @dev At least two space-separated words ("First Last"), at most
    /// MAX_NAME_LENGTH bytes. Detailed format checks happen off-chain.
    function _isFullName(string memory _name) internal pure returns (bool) {
        bytes memory b = bytes(_name);
        if (b.length == 0 || b.length > MAX_NAME_LENGTH) return false;

        uint256 words = 0;
        bool inWord = false;
        for (uint256 i = 0; i < b.length; i++) {
            if (b[i] == 0x20) {
                inWord = false;
            } else if (!inWord) {
                inWord = true;
                words++;
            }
        }
        return words >= 2;
    }
}
