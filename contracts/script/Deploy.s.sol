// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Script, console2 } from "forge-std/Script.sol";
import { SparkPass } from "../src/SparkPass.sol";
import { MockUSDC } from "../src/mocks/MockUSDC.sol";
import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @notice Deploy SparkPass to Injective EVM (testnet 1439 / mainnet 1776) or a local anvil chain.
///
/// Required env:
///   PRIVATE_KEY          deployer private key (0x...)
/// Optional env:
///   USDC_ADDRESS         USDC address; if unset/zero a MockUSDC is deployed (local demo only)
///   OWNER_ADDRESS        contract owner (defaults to deployer)
///   RELAYER_ADDRESS      authorized relayer for seeded campaigns (defaults to deployer)
///   SEED_DEMO            "true" to create three demo campaigns (deployer must hold USDC + INJ)
///   GAS_BUDGET_WEI       INJ per seeded campaign (default 0.02 ether)
///   REBATE_BUDGET_USDC   USDC per seeded campaign, whole USDC (default 100)
contract Deploy is Script {
    function run() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(pk);

        address usdcAddr = vm.envOr("USDC_ADDRESS", address(0));
        address owner = vm.envOr("OWNER_ADDRESS", deployer);
        address relayer = vm.envOr("RELAYER_ADDRESS", deployer);
        bool seed = vm.envOr("SEED_DEMO", false);
        uint256 gasBudget = vm.envOr("GAS_BUDGET_WEI", uint256(0.02 ether));
        uint256 rebateWhole = vm.envOr("REBATE_BUDGET_USDC", uint256(100));

        vm.startBroadcast(pk);

        MockUSDC mock;
        if (usdcAddr == address(0)) {
            mock = new MockUSDC();
            usdcAddr = address(mock);
            console2.log("MockUSDC deployed:", usdcAddr);
        }

        SparkPass spark = new SparkPass(IERC20(usdcAddr), owner);
        console2.log("SparkPass deployed:", address(spark));
        console2.log("USDC:", usdcAddr);
        console2.log("Owner:", owner);

        if (seed) {
            IERC20 usdc = IERC20(usdcAddr);
            uint256 rebateBudget = rebateWhole * 1e6;
            if (address(mock) != address(0)) {
                // Local demo only: mint mock USDC to the deployer/sponsor.
                mock.mint(deployer, rebateBudget * 3);
            }
            usdc.approve(address(spark), type(uint256).max);

            uint256 id1 = spark.createCampaign{ value: gasBudget }(
                SparkPass.CampaignParams({
                    name: unicode"新手体验券",
                    partner: "SparkPass Genesis",
                    freeGasUses: 3,
                    rebateBps: 2000,
                    expiry: uint64(block.timestamp + 7 days),
                    claimLimit: 500,
                    rebateCapPerUser: 2e6
                }),
                gasBudget,
                rebateBudget
            );
            spark.setRelayer(id1, relayer, true);

            uint256 id2 = spark.createCampaign{ value: gasBudget }(
                SparkPass.CampaignParams({
                    name: unicode"Helix 首单券",
                    partner: "Helix DEX",
                    freeGasUses: 2,
                    rebateBps: 3000,
                    expiry: uint64(block.timestamp + 14 days),
                    claimLimit: 300,
                    rebateCapPerUser: 5e6
                }),
                gasBudget,
                rebateBudget
            );
            spark.setRelayer(id2, relayer, true);

            uint256 id3 = spark.createCampaign{ value: gasBudget }(
                SparkPass.CampaignParams({
                    name: unicode"RWA 体验券",
                    partner: "Injective RWA",
                    freeGasUses: 1,
                    rebateBps: 1500,
                    expiry: uint64(block.timestamp + 3 days),
                    claimLimit: 200,
                    rebateCapPerUser: 1500_000
                }),
                gasBudget,
                rebateBudget
            );
            spark.setRelayer(id3, relayer, true);

            console2.log("Seeded campaigns:", id1, id2, id3);
            console2.log("Relayer:", relayer);
        }

        vm.stopBroadcast();
    }
}
