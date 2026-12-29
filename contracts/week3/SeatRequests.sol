// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/// @notice Independent Week 3 exercise on bounded registration and cancellation.
contract SeatRequests {
    uint256 public immutable capacity;
    uint256 public reserved;
    mapping(address => bool) public hasSeat;
    error ZeroCapacity();
    error AlreadyReserved();
    error NoSeatsLeft();
    error MissingReservation();
    event SeatChanged(address indexed student, bool held, uint256 total);

    constructor(uint256 seats) {
        if (seats == 0) revert ZeroCapacity();
        capacity = seats;
    }

    function reserve() external {
        if (hasSeat[msg.sender]) revert AlreadyReserved();
        if (reserved == capacity) revert NoSeatsLeft();
        hasSeat[msg.sender] = true;
        emit SeatChanged(msg.sender, true, ++reserved);
    }

    function cancel() external {
        if (!hasSeat[msg.sender]) revert MissingReservation();
        hasSeat[msg.sender] = false;
        emit SeatChanged(msg.sender, false, --reserved);
    }
}
