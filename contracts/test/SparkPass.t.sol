// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {SparkPass} from "../src/SparkPass.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract SparkPassTest is Test {
    SparkPass internal spark;
    MockUSDC internal usdc;

    address internal sponsor = makeAddr("sponsor");
    address internal relayer = makeAddr("relayer");
    address internal otherRelayer = makeAddr("otherRelayer");
    address internal stranger = makeAddr("stranger");
    address internal user;
    uint256 internal userPk = 0xA11CE;

    uint64 internal expiry;
    uint256 internal constant GAS_BUDGET = 0.05 ether;
    uint256 internal constant REBATE_BUDGET = 300e6;
    uint256 internal constant MAX_GAS_REIMB = 0.01 ether;

    function setUp() public {
        user = vm.addr(userPk);
        usdc = new MockUSDC();
        spark = new SparkPass(IERC20(address(usdc)), address(this));

        usdc.mint(sponsor, 100_000e6);
        usdc.mint(user, 10_000e6);
        vm.deal(sponsor, 100 ether);
        vm.deal(relayer, 1 ether);
        vm.deal(stranger, 1 ether);
        expiry = uint64(block.timestamp + 7 days);
    }

    // ---------------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------------

    function _params() internal view returns (SparkPass.CampaignParams memory) {
        return
            SparkPass.CampaignParams({
                name: unicode"新手体验券",
                partner: "SparkPass Genesis",
                freeGasUses: 3,
                rebateBps: 2000,
                expiry: expiry,
                claimLimit: 500,
                rebateCapPerUser: 2e6
            });
    }

    function _createCampaign() internal returns (uint256 id) {
        return _createCampaignWith(GAS_BUDGET, REBATE_BUDGET);
    }

    function _createCampaignWith(uint256 gasBudget, uint256 rebateBudget) internal returns (uint256 id) {
        vm.startPrank(sponsor);
        usdc.approve(address(spark), type(uint256).max);
        id = spark.createCampaign{value: gasBudget}(_params(), gasBudget, rebateBudget);
        spark.setRelayer(id, relayer, true);
        vm.stopPrank();
    }

    function _claim(uint256 id, address who) internal {
        vm.prank(who);
        spark.claim(id);
    }

    function _trade(
        uint256 id,
        address who,
        uint256 notional,
        uint256 feePaid,
        uint256 nonce
    ) internal view returns (SparkPass.TradeParams memory) {
        return
            SparkPass.TradeParams({
                campaignId: id,
                user: who,
                tradeNotional: notional,
                feePaid: feePaid,
                maxGasReimbursement: MAX_GAS_REIMB,
                nonce: nonce,
                deadline: block.timestamp + 1 hours
            });
    }

    function _sign(uint256 pk, SparkPass.TradeParams memory p) internal view returns (bytes memory) {
        bytes32 digest = spark.hashTrade(p);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    function _settle(uint256 id, uint256 notional, uint256 feePaid, uint256 nonce) internal {
        SparkPass.TradeParams memory p = _trade(id, user, notional, feePaid, nonce);
        bytes memory sig = _sign(userPk, p);
        vm.prank(relayer);
        spark.settleTradeWithCoupon(p, sig);
    }

    // ---------------------------------------------------------------------
    // Campaign lifecycle
    // ---------------------------------------------------------------------

    function test_CreateCampaignStoresBudgetsAndEmits() public {
        uint256 id = _createCampaign();
        SparkPass.Campaign memory c = spark.getCampaign(id);

        assertEq(id, 1);
        assertEq(c.sponsor, sponsor);
        assertEq(c.name, unicode"新手体验券");
        assertEq(c.partner, "SparkPass Genesis");
        assertEq(c.freeGasUses, 3);
        assertEq(c.rebateBps, 2000);
        assertEq(c.claimLimit, 500);
        assertEq(c.rebateCapPerUser, 2e6);
        assertEq(c.gasBudget, GAS_BUDGET);
        assertEq(c.rebateBudget, REBATE_BUDGET);
        assertEq(c.gasSpent, 0);
        assertEq(c.rebateSpent, 0);
        assertTrue(c.active);
        assertEq(address(spark).balance, GAS_BUDGET);
        assertEq(usdc.balanceOf(address(spark)), REBATE_BUDGET);
    }

    function test_CreateCampaignRejectsBadParams() public {
        SparkPass.CampaignParams memory p = _params();
        p.freeGasUses = 0;
        vm.prank(sponsor);
        vm.expectRevert(bytes("SparkPass: bad gas uses"));
        spark.createCampaign{value: 0.01 ether}(p, 0.01 ether, 0);

        p = _params();
        p.expiry = uint64(block.timestamp - 1);
        vm.prank(sponsor);
        vm.expectRevert(bytes("SparkPass: expiry in past"));
        spark.createCampaign{value: 0.01 ether}(p, 0.01 ether, 0);

        p = _params();
        vm.prank(sponsor);
        vm.expectRevert(bytes("SparkPass: bad gas budget"));
        spark.createCampaign{value: 0.01 ether}(p, 0.02 ether, 0);

        p = _params();
        p.rebateBps = 10_001;
        vm.prank(sponsor);
        vm.expectRevert(bytes("SparkPass: bad rebate bps"));
        spark.createCampaign{value: 0.01 ether}(p, 0.01 ether, 0);
    }

    function test_FundCampaignOnlySponsor() public {
        uint256 id = _createCampaign();

        vm.startPrank(sponsor);
        usdc.approve(address(spark), type(uint256).max);
        spark.fundCampaign{value: 0.02 ether}(id, 50e6);
        vm.stopPrank();

        SparkPass.Campaign memory c = spark.getCampaign(id);
        assertEq(c.gasBudget, GAS_BUDGET + 0.02 ether);
        assertEq(c.rebateBudget, REBATE_BUDGET + 50e6);

        vm.prank(stranger);
        vm.expectRevert(bytes("SparkPass: not sponsor"));
        spark.fundCampaign{value: 0.01 ether}(id, 0);
    }

    function test_PauseBlocksClaimAndSettle() public {
        uint256 id = _createCampaign();
        _claim(id, user);

        vm.prank(sponsor);
        spark.setCampaignActive(id, false);

        vm.prank(stranger);
        vm.expectRevert(bytes("SparkPass: campaign paused"));
        spark.claim(id);

        SparkPass.TradeParams memory p = _trade(id, user, 1000e6, 2e6, 1);
        bytes memory sig = _sign(userPk, p);
        vm.prank(relayer);
        vm.expectRevert(bytes("SparkPass: campaign paused"));
        spark.settleTradeWithCoupon(p, sig);

        vm.prank(sponsor);
        spark.setCampaignActive(id, true);
        vm.prank(relayer);
        spark.settleTradeWithCoupon(p, sig);
    }

    function test_OnlySponsorCanConfigureRelayer() public {
        uint256 id = _createCampaign();
        vm.prank(stranger);
        vm.expectRevert(bytes("SparkPass: not sponsor"));
        spark.setRelayer(id, stranger, true);

        vm.prank(sponsor);
        spark.setRelayer(id, otherRelayer, true);
        assertTrue(spark.isRelayer(id, otherRelayer));
    }

    // ---------------------------------------------------------------------
    // Coupon claims & SBT
    // ---------------------------------------------------------------------

    function test_ClaimMintsSoulboundCoupon() public {
        uint256 id = _createCampaign();
        _claim(id, user);

        assertEq(spark.balanceOf(user, id), 1);
        assertEq(spark.remainingGasUses(id, user), 3);
        assertTrue(spark.isCouponUsable(id, user));

        SparkPass.UserCoupon memory uc = spark.getUserCoupon(id, user);
        assertTrue(uc.claimed);
        assertEq(uc.gasUsed, 0);
        assertEq(uc.rebateEarned, 0);
        assertEq(spark.getCampaign(id).claimedCount, 1);
    }

    function test_CannotClaimTwice() public {
        uint256 id = _createCampaign();
        _claim(id, user);

        vm.prank(user);
        vm.expectRevert(bytes("SparkPass: already claimed"));
        spark.claim(id);
    }

    function test_ClaimLimitSoldOut() public {
        SparkPass.CampaignParams memory p = _params();
        p.claimLimit = 1;
        vm.startPrank(sponsor);
        usdc.approve(address(spark), type(uint256).max);
        uint256 id = spark.createCampaign{value: GAS_BUDGET}(p, GAS_BUDGET, REBATE_BUDGET);
        vm.stopPrank();

        _claim(id, user);
        address user2 = makeAddr("user2");
        vm.prank(user2);
        vm.expectRevert(bytes("SparkPass: sold out"));
        spark.claim(id);
    }

    function test_ClaimAfterExpiryReverts() public {
        uint256 id = _createCampaign();
        vm.warp(expiry + 1);
        vm.prank(user);
        vm.expectRevert(bytes("SparkPass: campaign expired"));
        spark.claim(id);
    }

    function test_CouponIsNonTransferable() public {
        uint256 id = _createCampaign();
        _claim(id, user);

        vm.prank(user);
        vm.expectRevert(bytes("SparkPass: coupon is non-transferable"));
        spark.safeTransferFrom(user, stranger, id, 1, "");

        uint256[] memory ids = new uint256[](1);
        uint256[] memory amounts = new uint256[](1);
        ids[0] = id;
        amounts[0] = 1;
        vm.prank(user);
        vm.expectRevert(bytes("SparkPass: coupon is non-transferable"));
        spark.safeBatchTransferFrom(user, stranger, ids, amounts, "");
    }

    // ---------------------------------------------------------------------
    // Settlement: rebate + gas
    // ---------------------------------------------------------------------

    function test_SettleTradePaysRebateAndReimbursesGas() public {
        uint256 id = _createCampaign();
        _claim(id, user);

        vm.txGasPrice(0.16 gwei);
        uint256 relayerBefore = relayer.balance;
        uint256 userUsdcBefore = usdc.balanceOf(user);

        _settle(id, 1000e6, 2e6, 1); // 0.2% fee on 1000 USDC = 2 USDC, 20% rebate = 0.4 USDC

        SparkPass.Campaign memory c = spark.getCampaign(id);
        SparkPass.UserCoupon memory uc = spark.getUserCoupon(id, user);

        assertEq(usdc.balanceOf(user) - userUsdcBefore, 400_000);
        assertEq(uc.rebateEarned, 400_000);
        assertEq(uc.gasUsed, 1);
        assertEq(spark.remainingGasUses(id, user), 2);
        assertEq(c.usedCount, 1);
        assertEq(c.rebateSpent, 400_000);
        assertGt(c.gasSpent, 0);
        assertLe(c.gasSpent, MAX_GAS_REIMB);
        assertEq(relayer.balance - relayerBefore, c.gasSpent);
        assertEq(address(spark).balance, GAS_BUDGET - c.gasSpent);
        assertEq(usdc.balanceOf(address(spark)), REBATE_BUDGET - 400_000);
    }

    function test_GasReimbursementCappedBySignedMax() public {
        uint256 id = _createCampaign();
        _claim(id, user);

        vm.txGasPrice(1 gwei);
        SparkPass.TradeParams memory p = _trade(id, user, 1000e6, 2e6, 1);
        p.maxGasReimbursement = 1234;
        bytes memory sig = _sign(userPk, p);

        uint256 relayerBefore = relayer.balance;
        vm.prank(relayer);
        spark.settleTradeWithCoupon(p, sig);

        assertEq(spark.getCampaign(id).gasSpent, 1234);
        assertEq(relayer.balance - relayerBefore, 1234);
    }

    function test_RebateCappedByPerUserCap() public {
        uint256 id = _createCampaign();
        _claim(id, user);
        vm.txGasPrice(0.16 gwei);

        // fee 100 USDC -> 20 USDC rebate, but per-user cap is 2 USDC.
        uint256 before1 = usdc.balanceOf(user);
        _settle(id, 100_000e6, 100e6, 1);
        assertEq(usdc.balanceOf(user) - before1, 2e6);
        assertEq(spark.getUserCoupon(id, user).rebateEarned, 2e6);

        // Second trade: cap reached, rebate is zero, gas still sponsored.
        uint256 before2 = usdc.balanceOf(user);
        _settle(id, 100_000e6, 100e6, 2);
        assertEq(usdc.balanceOf(user) - before2, 0);
        assertEq(spark.getUserCoupon(id, user).gasUsed, 2);
        assertEq(spark.previewRebate(id, user, 100e6), 0);
    }

    function test_RebateCappedByCampaignBudget() public {
        SparkPass.CampaignParams memory p = _params();
        p.rebateCapPerUser = 100e6; // per-user cap high enough so the campaign budget binds
        vm.startPrank(sponsor);
        usdc.approve(address(spark), type(uint256).max);
        uint256 id = spark.createCampaign{value: GAS_BUDGET}(p, GAS_BUDGET, 5e6);
        spark.setRelayer(id, relayer, true);
        vm.stopPrank();
        _claim(id, user);
        vm.txGasPrice(0.16 gwei);

        uint256 before1 = usdc.balanceOf(user);
        _settle(id, 100_000e6, 100e6, 1); // 20 USDC rebate capped to 5 USDC budget
        assertEq(usdc.balanceOf(user) - before1, 5e6);
        assertEq(spark.getCampaign(id).rebateSpent, 5e6);

        uint256 before2 = usdc.balanceOf(user);
        _settle(id, 100_000e6, 100e6, 2);
        assertEq(usdc.balanceOf(user) - before2, 0);
        assertEq(spark.getCampaign(id).rebateSpent, 5e6);
    }

    function test_CouponExhaustedAfterFreeGasUses() public {
        uint256 id = _createCampaign();
        _claim(id, user);
        vm.txGasPrice(0.16 gwei);

        _settle(id, 1000e6, 2e6, 1);
        _settle(id, 1000e6, 2e6, 2);
        _settle(id, 1000e6, 2e6, 3);

        assertEq(spark.remainingGasUses(id, user), 0);
        assertFalse(spark.isCouponUsable(id, user));

        SparkPass.TradeParams memory p = _trade(id, user, 1000e6, 2e6, 4);
        bytes memory sig = _sign(userPk, p);
        vm.prank(relayer);
        vm.expectRevert(bytes("SparkPass: coupon exhausted"));
        spark.settleTradeWithCoupon(p, sig);
    }

    function test_ReplayNonceReverts() public {
        uint256 id = _createCampaign();
        _claim(id, user);
        vm.txGasPrice(0.16 gwei);

        SparkPass.TradeParams memory p = _trade(id, user, 1000e6, 2e6, 7);
        bytes memory sig = _sign(userPk, p);
        vm.prank(relayer);
        spark.settleTradeWithCoupon(p, sig);

        vm.prank(relayer);
        vm.expectRevert(bytes("SparkPass: nonce used"));
        spark.settleTradeWithCoupon(p, sig);
    }

    function test_OnlyAuthorizedRelayerCanSettle() public {
        uint256 id = _createCampaign();
        _claim(id, user);

        SparkPass.TradeParams memory p = _trade(id, user, 1000e6, 2e6, 1);
        bytes memory sig = _sign(userPk, p);
        vm.prank(otherRelayer);
        vm.expectRevert(bytes("SparkPass: not relayer"));
        spark.settleTradeWithCoupon(p, sig);
    }

    function test_BadSignatureReverts() public {
        uint256 id = _createCampaign();
        _claim(id, user);

        SparkPass.TradeParams memory p = _trade(id, user, 1000e6, 2e6, 1);
        bytes memory sig = _sign(0xB0B, p); // signed by someone else
        vm.prank(relayer);
        vm.expectRevert();
        spark.settleTradeWithCoupon(p, sig);
    }

    function test_TamperedTradeReverts() public {
        uint256 id = _createCampaign();
        _claim(id, user);

        SparkPass.TradeParams memory p = _trade(id, user, 1000e6, 2e6, 1);
        bytes memory sig = _sign(userPk, p);
        p.feePaid = 50e6; // relayer inflates fee after signature
        vm.prank(relayer);
        vm.expectRevert();
        spark.settleTradeWithCoupon(p, sig);
    }

    function test_ExpiredSignatureReverts() public {
        uint256 id = _createCampaign();
        _claim(id, user);

        SparkPass.TradeParams memory p = _trade(id, user, 1000e6, 2e6, 1);
        p.deadline = block.timestamp - 1;
        bytes memory sig = _sign(userPk, p);
        vm.prank(relayer);
        vm.expectRevert(bytes("SparkPass: signature expired"));
        spark.settleTradeWithCoupon(p, sig);
    }

    function test_SettleWithoutCouponReverts() public {
        uint256 id = _createCampaign();
        SparkPass.TradeParams memory p = _trade(id, user, 1000e6, 2e6, 1);
        bytes memory sig = _sign(userPk, p);
        vm.prank(relayer);
        vm.expectRevert(bytes("SparkPass: no coupon"));
        spark.settleTradeWithCoupon(p, sig);
    }

    function test_SettleAfterExpiryReverts() public {
        uint256 id = _createCampaign();
        _claim(id, user);
        SparkPass.TradeParams memory p = _trade(id, user, 1000e6, 2e6, 1);
        p.deadline = expiry + 100;
        bytes memory sig = _sign(userPk, p);

        vm.warp(expiry + 1);
        vm.prank(relayer);
        vm.expectRevert(bytes("SparkPass: campaign expired"));
        spark.settleTradeWithCoupon(p, sig);
    }

    function test_PreviewRebateMath() public {
        uint256 id = _createCampaign();
        _claim(id, user);
        assertEq(spark.previewRebate(id, user, 2e6), 400_000);
        assertEq(spark.previewRebate(id, user, 0), 0);
        assertEq(spark.previewRebate(id, user, 100e6), 2e6); // capped
    }

    function test_HashTradeMatchesEIP712Digest() public view {
        SparkPass.TradeParams memory p = _trade(1, user, 1000e6, 2e6, 9);
        bytes32 structHash = keccak256(
            abi.encode(
                spark.TRADE_USE_TYPEHASH(),
                p.campaignId,
                p.user,
                p.tradeNotional,
                p.feePaid,
                p.maxGasReimbursement,
                p.nonce,
                p.deadline
            )
        );
        bytes32 expected = keccak256(abi.encodePacked("\x19\x01", spark.domainSeparator(), structHash));
        assertEq(spark.hashTrade(p), expected);
    }

    // ---------------------------------------------------------------------
    // Withdrawals
    // ---------------------------------------------------------------------

    function test_WithdrawUnusedOnlyAfterExpiry() public {
        uint256 id = _createCampaign();
        _claim(id, user);
        vm.txGasPrice(0.16 gwei);
        _settle(id, 1000e6, 2e6, 1);

        SparkPass.Campaign memory c = spark.getCampaign(id);
        uint256 gasLeft = c.gasBudget - c.gasSpent;
        uint256 rebateLeft = c.rebateBudget - c.rebateSpent;

        vm.prank(sponsor);
        vm.expectRevert(bytes("SparkPass: campaign still active"));
        spark.withdrawUnused(id);

        vm.warp(expiry + 1);
        uint256 sponsorInjBefore = sponsor.balance;
        uint256 sponsorUsdcBefore = usdc.balanceOf(sponsor);

        vm.prank(sponsor);
        spark.withdrawUnused(id);

        assertEq(sponsor.balance - sponsorInjBefore, gasLeft);
        assertEq(usdc.balanceOf(sponsor) - sponsorUsdcBefore, rebateLeft);
        assertEq(address(spark).balance, 0);
        assertEq(usdc.balanceOf(address(spark)), 0);

        SparkPass.Campaign memory c2 = spark.getCampaign(id);
        assertEq(c2.gasSpent, c2.gasBudget);
        assertEq(c2.rebateSpent, c2.rebateBudget);
    }

    function test_WithdrawUnusedOnlySponsor() public {
        uint256 id = _createCampaign();
        vm.warp(expiry + 1);
        vm.prank(stranger);
        vm.expectRevert(bytes("SparkPass: not sponsor"));
        spark.withdrawUnused(id);
    }

    // ---------------------------------------------------------------------
    // Fuzz
    // ---------------------------------------------------------------------

    function testFuzz_PreviewRebateNeverExceedsCaps(uint96 feePaid) public {
        uint256 id = _createCampaign();
        _claim(id, user);
        uint256 fee = bound(uint256(feePaid), 0, 1_000_000e6);
        uint256 rebate = spark.previewRebate(id, user, fee);
        assertLe(rebate, 2e6);
        assertLe(rebate, (fee * 2000) / 10_000);
        assertLe(rebate, REBATE_BUDGET);
    }
}
