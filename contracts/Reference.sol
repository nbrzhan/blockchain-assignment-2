// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

// Benchmark only. CampusToken is independent of this implementation.
contract Reference is ERC20 {
    constructor() ERC20("Campus Credit", "CAMP") { _mint(msg.sender, 1000); }
    function decimals() public pure override returns (uint8) { return 0; }
}
