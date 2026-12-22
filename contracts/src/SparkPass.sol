// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/// @title SparkPass — Injective 生态体验券
/// @notice 项目方存入 Gas 预算与返现预算，发行不可转让的链上体验券（SBT）。
///         用户领券后，在合作 dApp 完成交易：Gas 由活动预算报销给中继器，手续费按券比例返现给用户。
///         每一笔核销都需要用户 EIP-712 签名 + 活动授权中继器提交，防止伪造交易与重放。
contract SparkPass is ERC1155, Ownable, ReentrancyGuard, EIP712 {
    using SafeERC20 for IERC20;

    // ---------------------------------------------------------------------
    // Constants
    // ---------------------------------------------------------------------

    uint16 public constant MAX_BPS = 10_000;
    /// @dev Gas used after `gasStart - gasleft()` is measured (events, transfers, bookkeeping).
    uint256 public constant GAS_OVERHEAD = 55_000;

    bytes32 public constant TRADE_USE_TYPEHASH = keccak256(
        "TradeUse(uint256 campaignId,address user,uint256 tradeNotional,uint256 feePaid,uint256 maxGasReimbursement,uint256 nonce,uint256 deadline)"
    );

    // ---------------------------------------------------------------------
    // Storage
    // ---------------------------------------------------------------------

    struct CampaignParams {
        string name;
        string partner;
        uint16 freeGasUses;
        uint16 rebateBps; // share of trading fee rebated to user, in bps (2000 = 20%)
        uint64 expiry;
        uint32 claimLimit;
        uint256 rebateCapPerUser; // USDC units (6 decimals)
    }

    struct Campaign {
        address sponsor;
        string name;
        string partner;
        uint16 freeGasUses;
        uint16 rebateBps;
        uint64 expiry;
        uint32 claimLimit;
        uint32 claimedCount;
        uint32 usedCount;
        bool active;
        uint256 rebateCapPerUser;
        uint256 gasBudget;
        uint256 gasSpent;
        uint256 rebateBudget;
        uint256 rebateSpent;
    }

    struct UserCoupon {
        bool claimed;
        uint64 claimedAt;
        uint16 gasUsed;
        uint256 rebateEarned;
    }

    struct TradeParams {
        uint256 campaignId;
        address user;
        uint256 tradeNotional; // USDC units
        uint256 feePaid; // USDC units
        uint256 maxGasReimbursement; // wei INJ, signed by user
        uint256 nonce; // unique per user
        uint256 deadline; // unix timestamp
    }

    IERC20 public immutable usdc;

    uint256 public campaignCount;

    mapping(uint256 campaignId => Campaign) private _campaigns;
    mapping(uint256 campaignId => mapping(address user => UserCoupon)) private _coupons;
    mapping(uint256 campaignId => mapping(address relayer => bool)) public isRelayer;
    mapping(address user => mapping(uint256 nonce => bool)) public usedNonces;

    // ---------------------------------------------------------------------
    // Events
    // ---------------------------------------------------------------------

    event CampaignCreated(
        uint256 indexed campaignId,
        address indexed sponsor,
        string name,
        string partner,
        uint16 freeGasUses,
        uint16 rebateBps,
        uint64 expiry,
        uint32 claimLimit,
        uint256 rebateCapPerUser,
        uint256 gasBudget,
        uint256 rebateBudget
    );
    event CampaignFunded(uint256 indexed campaignId, uint256 gasAdded, uint256 rebateAdded);
    event CampaignStatusChanged(uint256 indexed campaignId, bool active);
    event RelayerUpdated(uint256 indexed campaignId, address indexed relayer, bool allowed);

    event CouponClaimed(uint256 indexed campaignId, address indexed user, uint64 expiresAt);

    event TradeSettled(
        uint256 indexed campaignId,
        address indexed user,
        address indexed relayer,
        uint256 tradeNotional,
        uint256 feePaid
    );
    event RebatePaid(uint256 indexed campaignId, address indexed user, uint256 amount);
    event GasSponsored(
        uint256 indexed campaignId,
        address indexed user,
        address indexed relayer,
        uint256 amount
    );
    event CouponExhausted(uint256 indexed campaignId, address indexed user);
    event BudgetWithdrawn(
        uint256 indexed campaignId,
        address indexed sponsor,
        uint256 gasAmount,
        uint256 rebateAmount
    );

    // ---------------------------------------------------------------------
    // Constructor
    // ---------------------------------------------------------------------

    constructor(IERC20 usdc_, address initialOwner) ERC1155("") Ownable(initialOwner) EIP712("SparkPass", "1") {
        require(address(usdc_) != address(0), "SparkPass: zero usdc");
        usdc = usdc_;
    }

    // ---------------------------------------------------------------------
    // Campaign lifecycle
    // ---------------------------------------------------------------------

    function createCampaign(
        CampaignParams calldata p,
        uint256 gasBudget,
        uint256 rebateBudget
    ) external payable returns (uint256 campaignId) {
        require(bytes(p.name).length > 0 && bytes(p.name).length <= 64, "SparkPass: bad name");
        require(bytes(p.partner).length > 0 && bytes(p.partner).length <= 64, "SparkPass: bad partner");
        require(p.freeGasUses > 0 && p.freeGasUses <= 50, "SparkPass: bad gas uses");
        require(p.rebateBps <= MAX_BPS, "SparkPass: bad rebate bps");
        require(p.expiry > block.timestamp, "SparkPass: expiry in past");
        require(p.claimLimit > 0, "SparkPass: zero claim limit");
        require(p.rebateCapPerUser > 0, "SparkPass: zero rebate cap");
        require(gasBudget > 0 && msg.value == gasBudget, "SparkPass: bad gas budget");

        if (rebateBudget > 0) {
            usdc.safeTransferFrom(msg.sender, address(this), rebateBudget);
        }

        campaignId = ++campaignCount;
        Campaign storage c = _campaigns[campaignId];
        c.sponsor = msg.sender;
        c.name = p.name;
        c.partner = p.partner;
        c.freeGasUses = p.freeGasUses;
        c.rebateBps = p.rebateBps;
        c.expiry = p.expiry;
        c.claimLimit = p.claimLimit;
        c.rebateCapPerUser = p.rebateCapPerUser;
        c.gasBudget = gasBudget;
        c.rebateBudget = rebateBudget;
        c.active = true;

        emit CampaignCreated(
            campaignId,
            msg.sender,
            p.name,
            p.partner,
            p.freeGasUses,
            p.rebateBps,
            p.expiry,
            p.claimLimit,
            p.rebateCapPerUser,
            gasBudget,
            rebateBudget
        );
        emit CampaignFunded(campaignId, gasBudget, rebateBudget);
    }

    function fundCampaign(uint256 campaignId, uint256 rebateAdded) external payable {
        Campaign storage c = _requireCampaign(campaignId);
        require(msg.sender == c.sponsor, "SparkPass: not sponsor");
        require(block.timestamp < c.expiry, "SparkPass: campaign ended");
        require(msg.value > 0 || rebateAdded > 0, "SparkPass: nothing to fund");

        if (rebateAdded > 0) {
            usdc.safeTransferFrom(msg.sender, address(this), rebateAdded);
            c.rebateBudget += rebateAdded;
        }
        if (msg.value > 0) {
            c.gasBudget += msg.value;
        }
        emit CampaignFunded(campaignId, msg.value, rebateAdded);
    }

    function setCampaignActive(uint256 campaignId, bool active) external {
        Campaign storage c = _requireCampaign(campaignId);
        require(msg.sender == c.sponsor, "SparkPass: not sponsor");
        require(block.timestamp < c.expiry, "SparkPass: campaign ended");
        c.active = active;
        emit CampaignStatusChanged(campaignId, active);
    }

    function setRelayer(uint256 campaignId, address relayer, bool allowed) external {
        Campaign storage c = _requireCampaign(campaignId);
        require(msg.sender == c.sponsor, "SparkPass: not sponsor");
        require(relayer != address(0), "SparkPass: zero relayer");
        isRelayer[campaignId][relayer] = allowed;
        emit RelayerUpdated(campaignId, relayer, allowed);
    }

    /// @notice Sponsor reclaims unspent budgets after the campaign expires.
    function withdrawUnused(uint256 campaignId) external nonReentrant {
        Campaign storage c = _requireCampaign(campaignId);
        require(msg.sender == c.sponsor, "SparkPass: not sponsor");
        require(block.timestamp > c.expiry, "SparkPass: campaign still active");

        uint256 gasLeft = c.gasBudget - c.gasSpent;
        uint256 rebateLeft = c.rebateBudget - c.rebateSpent;
        c.gasSpent = c.gasBudget;
        c.rebateSpent = c.rebateBudget;

        if (rebateLeft > 0) {
            usdc.safeTransfer(c.sponsor, rebateLeft);
        }
        if (gasLeft > 0) {
            (bool ok, ) = payable(c.sponsor).call{value: gasLeft}("");
            require(ok, "SparkPass: inj transfer failed");
        }
        emit BudgetWithdrawn(campaignId, c.sponsor, gasLeft, rebateLeft);
    }

    // ---------------------------------------------------------------------
    // Coupon: claim / SBT
    // ---------------------------------------------------------------------

    function claim(uint256 campaignId) external {
        Campaign storage c = _requireCampaign(campaignId);
        require(c.active, "SparkPass: campaign paused");
        require(block.timestamp < c.expiry, "SparkPass: campaign expired");
        require(c.claimedCount < c.claimLimit, "SparkPass: sold out");

        UserCoupon storage uc = _coupons[campaignId][msg.sender];
        require(!uc.claimed, "SparkPass: already claimed");

        uc.claimed = true;
        uc.claimedAt = uint64(block.timestamp);
        c.claimedCount += 1;

        _mint(msg.sender, campaignId, 1, "");
        emit CouponClaimed(campaignId, msg.sender, c.expiry);
    }

    /// @dev Coupons are soulbound: only mint (from == 0) and burn (to == 0) are allowed.
    function _update(
        address from,
        address to,
        uint256[] memory ids,
        uint256[] memory values
    ) internal override {
        require(from == address(0) || to == address(0), "SparkPass: coupon is non-transferable");
        super._update(from, to, ids, values);
    }

    // ---------------------------------------------------------------------
    // Settlement: gas sponsorship + fee rebate
    // ---------------------------------------------------------------------

    /// @notice Settle a partner-attested trade using a user's coupon.
    /// @dev Called by an authorized relayer. The relayer pays gas and is reimbursed from the
    ///      campaign gas budget (capped by the user's signed maxGasReimbursement). The user's
    ///      coupon is consumed by one gas use and a share of the fee is rebated in USDC.
    function settleTradeWithCoupon(
        TradeParams calldata p,
        bytes calldata signature
    ) external nonReentrant {
        Campaign storage c = _requireCampaign(p.campaignId);
        require(c.active, "SparkPass: campaign paused");
        require(isRelayer[p.campaignId][msg.sender], "SparkPass: not relayer");
        require(p.user != address(0), "SparkPass: zero user");
        require(p.tradeNotional > 0 && p.feePaid <= p.tradeNotional, "SparkPass: bad trade");
        require(block.timestamp <= p.deadline, "SparkPass: signature expired");
        require(block.timestamp < c.expiry, "SparkPass: campaign expired");

        UserCoupon storage uc = _coupons[p.campaignId][p.user];
        require(uc.claimed, "SparkPass: no coupon");
        require(uc.gasUsed < c.freeGasUses, "SparkPass: coupon exhausted");
        require(c.gasBudget > c.gasSpent, "SparkPass: gas budget empty");
        require(!usedNonces[p.user][p.nonce], "SparkPass: nonce used");

        bytes32 digest = hashTrade(p);
        address signer = ECDSA.recover(digest, signature);
        require(signer == p.user, "SparkPass: bad signature");

        usedNonces[p.user][p.nonce] = true;
        uint256 gasStart = gasleft();

        // 1) Consume one gas use.
        uc.gasUsed += 1;
        c.usedCount += 1;

        // 2) Pay trading-fee rebate in USDC, capped by campaign budget and per-user cap.
        uint256 rebate = _previewRebate(c, uc, p.feePaid);
        if (rebate > 0) {
            uc.rebateEarned += rebate;
            c.rebateSpent += rebate;
            usdc.safeTransfer(p.user, rebate);
            emit RebatePaid(p.campaignId, p.user, rebate);
        }

        emit TradeSettled(p.campaignId, p.user, msg.sender, p.tradeNotional, p.feePaid);

        // 3) Reimburse the relayer in INJ from the campaign gas budget.
        uint256 gasUsed = gasStart - gasleft() + GAS_OVERHEAD;
        uint256 gasCost = gasUsed * tx.gasprice;
        if (gasCost > p.maxGasReimbursement) gasCost = p.maxGasReimbursement;
        uint256 gasRemaining = c.gasBudget - c.gasSpent;
        if (gasCost > gasRemaining) gasCost = gasRemaining;

        if (gasCost > 0) {
            c.gasSpent += gasCost;
            (bool ok, ) = payable(msg.sender).call{value: gasCost}("");
            require(ok, "SparkPass: gas reimbursement failed");
            emit GasSponsored(p.campaignId, p.user, msg.sender, gasCost);
        }

        if (uc.gasUsed == c.freeGasUses) {
            emit CouponExhausted(p.campaignId, p.user);
        }
    }

    // ---------------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------------

    function getCampaign(uint256 campaignId) external view returns (Campaign memory) {
        return _requireCampaign(campaignId);
    }

    function getUserCoupon(uint256 campaignId, address user) external view returns (UserCoupon memory) {
        return _coupons[campaignId][user];
    }

    /// @notice Remaining gas uses for a user's coupon (0 if not claimed).
    function remainingGasUses(uint256 campaignId, address user) external view returns (uint256) {
        Campaign storage c = _campaigns[campaignId];
        UserCoupon storage uc = _coupons[campaignId][user];
        if (!uc.claimed || uc.gasUsed >= c.freeGasUses) return 0;
        return c.freeGasUses - uc.gasUsed;
    }

    /// @notice Whether a user can currently settle a trade with this coupon.
    function isCouponUsable(uint256 campaignId, address user) external view returns (bool) {
        Campaign storage c = _campaigns[campaignId];
        UserCoupon storage uc = _coupons[campaignId][user];
        return
            c.active &&
            block.timestamp < c.expiry &&
            uc.claimed &&
            uc.gasUsed < c.freeGasUses &&
            c.gasBudget > c.gasSpent;
    }

    /// @notice Rebate a user would receive for a given feePaid, after applying caps.
    function previewRebate(
        uint256 campaignId,
        address user,
        uint256 feePaid
    ) external view returns (uint256) {
        Campaign storage c = _campaigns[campaignId];
        UserCoupon storage uc = _coupons[campaignId][user];
        return _previewRebate(c, uc, feePaid);
    }

    /// @notice EIP-712 digest that the user signs to authorize one coupon use.
    function hashTrade(TradeParams calldata p) public view returns (bytes32) {
        return
            _hashTypedDataV4(
                keccak256(
                    abi.encode(
                        TRADE_USE_TYPEHASH,
                        p.campaignId,
                        p.user,
                        p.tradeNotional,
                        p.feePaid,
                        p.maxGasReimbursement,
                        p.nonce,
                        p.deadline
                    )
                )
            );
    }

    function domainSeparator() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    // ---------------------------------------------------------------------
    // Internal
    // ---------------------------------------------------------------------

    function _requireCampaign(uint256 campaignId) internal view returns (Campaign storage c) {
        require(campaignId > 0 && campaignId <= campaignCount, "SparkPass: unknown campaign");
        c = _campaigns[campaignId];
    }

    function _previewRebate(
        Campaign storage c,
        UserCoupon storage uc,
        uint256 feePaid
    ) internal view returns (uint256) {
        uint256 rebate = (feePaid * c.rebateBps) / MAX_BPS;
        if (rebate == 0) return 0;

        uint256 budgetLeft = c.rebateBudget - c.rebateSpent;
        if (rebate > budgetLeft) rebate = budgetLeft;

        uint256 capLeft = uc.rebateEarned >= c.rebateCapPerUser ? 0 : c.rebateCapPerUser - uc.rebateEarned;
        if (rebate > capLeft) rebate = capLeft;

        return rebate;
    }
}
