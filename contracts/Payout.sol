// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

contract DemoUSD is ERC20 {
    constructor(uint256 supply) ERC20("Demo USD", "DUSD") {
        _mint(msg.sender, supply);
    }

    function decimals() public pure override returns (uint8) {
        return 6;
    }
}

contract Payout {
    using SafeERC20 for IERC20;

    enum Status { Missing, Open, Paid, Cancelled }
    struct Terms {
        uint64 version;
        bytes32 vendor;
        address recipient;
        address token;
        uint256 amount;
        uint64 due;
        Status status;
    }

    address public immutable account;
    address public immutable demoToken;
    mapping(bytes32 => Terms) public authorizations;

    error AccountRequired();
    error InvalidTerms();
    error UnavailableAuthorization();
    error PaymentTooEarly();
    error TransferMismatch();

    event Authorized(bytes32 indexed obligation, uint64 indexed version);
    event Cancelled(bytes32 indexed obligation, uint64 indexed version);
    event Settled(bytes32 indexed obligation, uint64 indexed version, address recipient, address token, uint256 amount);

    constructor(address governedAccount, address token) {
        if (governedAccount.code.length == 0 || token.code.length == 0) revert InvalidTerms();
        account = governedAccount;
        demoToken = token;
    }

    modifier onlyAccount() {
        if (msg.sender != account) revert AccountRequired();
        _;
    }

    function authorize(bytes32 id, bytes32 vendor, address recipient, address token, uint256 amount, uint64 due)
        external onlyAccount
    {
        Terms storage previous = authorizations[id];
        if (previous.status != Status.Missing && previous.status != Status.Cancelled) revert UnavailableAuthorization();
        if (id == bytes32(0) || vendor == bytes32(0) || recipient == address(0) ||
            recipient == address(this) || token != demoToken || amount == 0) revert InvalidTerms();
        uint64 version = previous.version + 1;
        authorizations[id] = Terms(version, vendor, recipient, token, amount, due, Status.Open);
        emit Authorized(id, version);
    }

    function cancel(bytes32 id, uint64 version) external onlyAccount {
        Terms storage terms = authorizations[id];
        if (terms.status != Status.Open || terms.version != version) revert UnavailableAuthorization();
        terms.status = Status.Cancelled;
        emit Cancelled(id, version);
    }

    function settle(bytes32 id, uint64 version, address recipient, address token, uint256 amount) external onlyAccount {
        Terms storage terms = authorizations[id];
        if (terms.status != Status.Open || terms.version != version) revert UnavailableAuthorization();
        if (block.timestamp < terms.due) revert PaymentTooEarly();
        if (recipient != terms.recipient || token != terms.token || amount != terms.amount) revert TransferMismatch();
        terms.status = Status.Paid;
        IERC20(token).safeTransfer(recipient, amount);
        emit Settled(id, version, recipient, token, amount);
    }
}
