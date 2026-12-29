// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

// AITU, Blockchain Technologies 1, Week 3 Practice Exercises, p. 5.
contract PracticeCounter {
    address public immutable owner;
    uint256 public count;

    error NotOwner();
    error InvalidAmount();
    event CountChanged(address indexed editor, uint256 newCount);

    constructor() {
        owner = msg.sender;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    function add(uint256 amount) external onlyOwner {
        if (amount == 0 || amount > 5) revert InvalidAmount();
        count += amount;
        emit CountChanged(msg.sender, count);
    }
}
