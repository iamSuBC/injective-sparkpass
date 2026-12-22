#!/usr/bin/env bash
# Reproducible local on-chain proof for SparkPass.
# Spins up a throwaway Anvil chain (chain id 1439, same as Injective testnet EVM),
# deploys the contracts, seeds three campaigns, then claims a coupon and settles a
# trade with an EIP-712 signature — all as real transactions.
#
# Requirements: anvil, forge, cast, jq.
set -euo pipefail
cd "$(dirname "$0")/.."

RPC="http://127.0.0.1:8546"
RELAYER_KEY="0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" # anvil #0
USER_KEY="0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d"   # anvil #1
LOG="$(mktemp -t sparkpass-anvil)"

anvil --port 8546 --chain-id 1439 --silent >"$LOG" 2>&1 &
ANVIL_PID=$!
cleanup() { kill "$ANVIL_PID" 2>/dev/null || true; rm -f "$LOG"; }
trap cleanup EXIT

for _ in $(seq 1 60); do
  if cast chain-id --rpc-url "$RPC" >/dev/null 2>&1; then break; fi
  sleep 0.25
done

echo "== 1. Deploy + seed campaigns =="
DEPLOY_OUT=$(PRIVATE_KEY="$RELAYER_KEY" SEED_DEMO=true GAS_BUDGET_WEI=20000000000000000 REBATE_BUDGET_USDC=100 \
  forge script script/Deploy.s.sol --rpc-url "$RPC" --private-key "$RELAYER_KEY" --broadcast 2>&1)
echo "$DEPLOY_OUT" | grep -E "MockUSDC deployed|SparkPass deployed|Seeded campaigns|ONCHAIN EXECUTION"
SPARK=$(echo "$DEPLOY_OUT" | awk '/SparkPass deployed:/ {print $3}' | tr -d '\r')
USDC=$(echo "$DEPLOY_OUT" | awk '/MockUSDC deployed:/ {print $3}' | tr -d '\r')

USER=$(cast wallet address --private-key "$USER_KEY")

echo
echo "== 2. User claims campaign #1 (soulbound ERC-1155 coupon) =="
CLAIM_JSON=$(cast send "$SPARK" "claim(uint256)" 1 --rpc-url "$RPC" --private-key "$USER_KEY" --json)
CLAIM_TX=$(echo "$CLAIM_JSON" | jq -r .transactionHash)
CLAIM_BLOCK=$(echo "$CLAIM_JSON" | jq -r .blockNumber)
CLAIM_STATUS=$(echo "$CLAIM_JSON" | jq -r .status)
echo "claim tx: $CLAIM_TX  block: $((CLAIM_BLOCK))  status: $((CLAIM_STATUS))"

echo
echo "== 3. Relayer settles a \$1,000 trade (0.2% fee -> 20% rebate + gas reimbursement) =="
DEADLINE=$(( $(date +%s) + 3600 ))
DIGEST=$(cast call "$SPARK" \
  "hashTrade((uint256,address,uint256,uint256,uint256,uint256,uint256))(bytes32)" \
  "(1,$USER,1000000000,2000000,10000000000000000,1,$DEADLINE)" --rpc-url "$RPC" | tr -d '\r')
SIG=$(cast wallet sign --no-hash "$DIGEST" --private-key "$USER_KEY")
SETTLE_JSON=$(cast send "$SPARK" \
  "settleTradeWithCoupon((uint256,address,uint256,uint256,uint256,uint256,uint256),bytes)" \
  "(1,$USER,1000000000,2000000,10000000000000000,1,$DEADLINE)" "$SIG" \
  --rpc-url "$RPC" --private-key "$RELAYER_KEY" --json)
SETTLE_TX=$(echo "$SETTLE_JSON" | jq -r .transactionHash)
SETTLE_BLOCK=$(echo "$SETTLE_JSON" | jq -r .blockNumber)
SETTLE_GAS=$(echo "$SETTLE_JSON" | jq -r .gasUsed)
echo "settle tx: $SETTLE_TX  block: $((SETTLE_BLOCK))  gasUsed: $((SETTLE_GAS))"

echo
echo "== 4. Read state =="
cast call "$SPARK" "getUserCoupon(uint256,address)((bool,uint64,uint16,uint256))" 1 "$USER" --rpc-url "$RPC"
echo "USDC balance of user (raw units, 6 decimals): $(cast call "$USDC" "balanceOf(address)(uint256)" "$USER" --rpc-url "$RPC" | awk '{print $1}')"
cast call "$SPARK" "getCampaign(uint256)((address,string,string,uint16,uint16,uint64,uint32,uint32,uint32,bool,uint256,uint256,uint256,uint256,uint256))" 1 --rpc-url "$RPC"
