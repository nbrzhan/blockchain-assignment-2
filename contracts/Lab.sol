// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/// @notice Teaching contract. Anyone may replace the greeting.
contract HelloWorld {
    string public message = "Hello, AITU";
    event Changed(address indexed writer, string text);

    function setMessage(string calldata text) external {
        require(bytes(text).length > 0, "Empty");
        _store(text);
        emit Changed(msg.sender, text);
    }

    function _store(string calldata text) private {
        message = text;
    }
}

contract StateLab {
    struct Pair { uint128 x; uint128 y; }
    Pair public pair;
    event Observed(uint128 localX, uint128 storedX);

    constructor(uint128 x, uint128 y) {
        pair = Pair(x, y);
        emit Observed(x, x);
    }

    function copyOnly(uint128 v) external {
        Pair memory temp = pair;
        temp.x = v;
        emit Observed(temp.x, pair.x);
    }

    function byReference(uint128 v) external {
        Pair storage ref = pair;
        ref.x = v;
        emit Observed(ref.x, pair.x);
    }

    function pub() public pure returns (uint256) { return 1; }
    function ext() external pure returns (uint256) { return 2; }
    function inside() internal pure returns (uint256) { return 4; }
    function hidden() private pure returns (uint256) { return 8; }

    function probe() external view returns (uint256) {
        return pub() + this.ext() + inside() + hidden();
    }
}

contract ArrayLab {
    uint256[] public values;
    event Batch(uint256 count);

    function length() external view returns (uint256) { return values.length; }

    function naive(uint256[] memory data) external {
        for (uint256 i; i < data.length; i++) values.push(data[i]);
        emit Batch(data.length);
    }

    function cached(uint256[] calldata data) external {
        uint256 n = data.length;
        for (uint256 i; i < n;) {
            values.push(data[i]);
            unchecked { ++i; }
        }
        emit Batch(n);
    }

    function packed(uint256[] calldata data) external {
        uint256 n = data.length;
        uint256 start = values.length;
        uint256 end = start + n; // checked before reserving the range
        if (n != 0) {
            assembly ("memory-safe") {
                mstore(0, values.slot)
                let base := keccak256(0, 32)
                sstore(values.slot, end)
                for { let i := 0 } lt(i, n) { i := add(i, 1) } {
                    sstore(add(base, add(start, i)), calldataload(add(data.offset, mul(32, i))))
                }
            }
        }
        emit Batch(n);
    }
}

contract CampusToken {
    string public constant name = "Campus Credit";
    string public constant symbol = "CAMP";
    uint8 public constant decimals = 0;
    uint256 public immutable totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    error ZeroAddress();
    error InsufficientBalance();
    error InsufficientAllowance();

    constructor() {
        totalSupply = 1000;
        balanceOf[msg.sender] = totalSupply;
        emit Transfer(address(0), msg.sender, totalSupply);
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        _move(msg.sender, to, amount);
        return true;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        if (spender == address(0)) revert ZeroAddress();
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        uint256 limit = allowance[from][msg.sender];
        if (limit < amount) revert InsufficientAllowance();
        allowance[from][msg.sender] = limit - amount;
        emit Approval(from, msg.sender, limit - amount);
        _move(from, to, amount);
        return true;
    }

    function _move(address from, address to, uint256 amount) private {
        if (from == address(0) || to == address(0)) revert ZeroAddress();
        if (balanceOf[from] < amount) revert InsufficientBalance();
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
    }
}
