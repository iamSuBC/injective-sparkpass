# SparkPass · Experience Passes for Injective

**Don't airdrop. Drop experience passes.**

简体中文 | **English** · [阅读中文版](README.md)

[![CI](https://github.com/iamSuBC/injective-sparkpass/actions/workflows/ci.yml/badge.svg)](https://github.com/iamSuBC/injective-sparkpass/actions/workflows/ci.yml) [![Live demo](https://img.shields.io/badge/live_demo-iamsubc.github.io%2Finjective--sparkpass-38e1ff)](https://iamsubc.github.io/injective-sparkpass/)

🔗 **Live demo (no install): https://iamsubc.github.io/injective-sparkpass/**

SparkPass turns gas sponsorship and trading-fee rebates into a single on-chain pass: new users try Injective dApps at zero cost, and projects pay only when a pass is actually redeemed.

![SparkPass cover](docs/cover.svg)

![SparkPass home](docs/screenshots/01-home.png)

## Why this exists

After digging into Injective's fee structure, three conclusions stood out:

1. **Gas is too cheap to "save"**: mainnet and testnet both quote a gas price of `0.16 gwei`; an ERC-20 interaction costs about `0.0000104 INJ` (≈ `$0.0002`). The point of a gas pass is *"a new user can try without buying INJ first"*, not saving money.
2. **The real value is in the fee rebate**: the Exchange protocol's minimum fee is `0.1%` maker / `0.2%` taker, of which **40% goes to the fee recipient** (set by the relayer/dApp) and 60% goes to buyback & burn. On a $500 trade the fee is $1.00; a 20% rebate is $0.20 — hundreds of times the gas cost.
3. **"Experience passes" are a gap in the Injective ecosystem**: Helix has fee tiers based on 28-day staked INJ and volume, dApps get the 40% fee-recipient share, but nobody offers new users a redeemable, pay-per-outcome pass. A broad search turned up no direct competitor.

So SparkPass is not a generic "on-chain coupon" — it is **a pay-for-performance acquisition pass for Injective dApps**, an alternative to airdrops.

## How it works

![How it works](docs/flow.svg)

| Role | What they get |
|---|---|
| User | Claims a non-transferable SBT pass → trades on partner dApps with gas covered + a fee rebate; no need to buy INJ upfront |
| Project | Creates a campaign, deposits a gas pool + a rebate pool; budget is consumed one redemption at a time; dashboard shows claims / redemptions / budgets |
| Injective | The 40% fee-recipient share becomes acquisition budget, gas subsidies stay inside the ecosystem; every redemption is verifiable on-chain |

A $500 demo trade (0.20% fee rate, 20% rebate):

```
Trade notional        $500.00
Trading fee (0.20%)   −$1.00
Gas                   ≈ 0.0000104 INJ ≈ $0.0002  → covered by the pass (1 use)
Fee rebate (20%)      +$0.20
Net paid              $500.80
```

## Demo (`web/`)

**Live: <https://iamsubc.github.io/injective-sparkpass/>** (GitHub Pages, redeployed on every push)

Zero config, pure frontend, simulated ledger, rules identical to the contract. Five pages:

- **Home**: the story, why not an airdrop, why Injective
- **Claim Center**: three passes with different perks; claimed passes go into your pass wallet
- **Trade Desk**: INJ/USDC simulated market, trade with a pass, live breakdown of gas coverage and fee rebate
- **Sponsor Dashboard**: project-side view — budget progress, 7-day claims / redemptions, pause / top up / create campaign
- **Ledger**: stream of claim, redemption, rebate and gas-reimbursement events, filterable by type

A small "first-run guide" pill in the bottom-left walks new visitors through claim → redeem → inspect (steps tick themselves off as state changes, and it can be dismissed).

The UI supports **13 languages**: 中文 / English / 日本語 / 한국어 / Español / Português / Русский / Türkçe / Français / Tiếng Việt / Bahasa Indonesia / हिन्दी / العربية (right-to-left, RTL). Pick one from the globe menu at the top-right of the navbar: it follows the browser language by default and remembers your choice; every page, seed campaign, ledger event, date and relative time, and error message is translated, and Arabic flips the whole layout to RTL automatically.

```bash
cd web
npm install
npm run dev        # http://127.0.0.1:5173
# or: npm run build && npm run preview
npm run e2e        # Playwright smoke test: 150 checks (claim / trade / rebate / dashboard / ledger / persistence / reset / 13 languages & RTL / 11 browser locales / mobile)
```

Shortcuts at the repo root: `make dev` · `make build` · `make test` · `make fmt` · `make demo` (real local Anvil run).

More screenshots: [Claim Center](docs/screenshots/02-claim.png) · [Trade Desk](docs/screenshots/03-trade.png) · [Trade success](docs/screenshots/04-success.png) · [Sponsor Dashboard](docs/screenshots/05-sponsor.png) · [Ledger](docs/screenshots/06-ledger.png)

> **Demo boundary**: the web app uses a simulated ledger persisted in browser localStorage (survives refresh, one-click reset on the Ledger page) so it opens with zero dependencies. The real on-chain logic lives in `contracts/` — covered by tests and executed for real on a local Anvil chain.

## Contracts (`contracts/`)

Foundry project, Solidity 0.8.24 + OpenZeppelin v5.1.

- `src/SparkPass.sol`
  - **Pass**: ERC-1155 SBT (`_update` only allows mint / burn, so passes are non-transferable); one pass per address per campaign
  - **Campaign**: name, partner, free-gas uses, rebate bps, per-user rebate cap, supply, expiry, gas pool (INJ), rebate pool (USDC)
  - **Redeem** `settleTradeWithCoupon(TradeParams, signature)`:
    - Only a relayer authorized for that campaign may submit; the user signs EIP-712 `TradeUse(campaignId,user,tradeNotional,feePaid,maxGasReimbursement,nonce,deadline)`
    - Checks that the pass is valid, unexpired, has uses left, and the nonce is unused; `ECDSA.recover` must equal the user
    - Rebate = `feePaid × rebateBps / 10000`, capped by both the campaign rebate pool and the per-user cap
    - Gas reimbursement = `(gasStart − gasleft() + 55,000) × tx.gasprice`, capped by both the user-signed maximum and the campaign gas pool, paid from the contract's INJ balance to the relayer
    - Each redemption consumes 1 free-gas use; emits `CouponExhausted` when the last one is used
  - **Budget management**: `fundCampaign` to top up, `setCampaignActive` to pause / resume, `setRelayer` to authorize relayers, `withdrawUnused` to reclaim leftover budget after expiry
- `test/SparkPass.t.sol`: 27 tests (including 1 fuzz test) covering claim limits, non-transferability, EIP-712 verification / tampering / expiry / replay, gas reimbursement caps, dual rebate caps, pausing and post-expiry withdrawal
- `script/Deploy.s.sol`: deploy + optionally seed 3 demo campaigns
- `script/local-demo.sh`: spin up a temporary Anvil (chainId 1439) → deploy → claim → real settlement → print results

```bash
cd contracts
# dependencies are not committed; install them once (requires forge)
forge install foundry-rs/forge-std@v1.18.0 --no-commit
forge install OpenZeppelin/openzeppelin-contracts@v5.1.0 --no-commit
forge test                      # 27 passed
bash script/local-demo.sh       # real transaction demo (needs anvil / forge / cast / jq)
```

Sample output from a real local on-chain run (hashes differ per run):

```
SparkPass deployed: 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512
claim  tx: 0x797892e6...  block: 5  status: 1
settle tx: 0x0e21a9a6...  block: 6  gasUsed: 193900
getUserCoupon → (claimed=true, gasUsed=1, rebateEarned=400000)   # 0.4 USDC rebate received
```

### Deploying to Injective Testnet

```bash
cd contracts
cp .env.example .env    # fill in PRIVATE_KEY, USDC_ADDRESS, RELAYER_ADDRESS, SEED_DEMO=true
forge script script/Deploy.s.sol \
  --rpc-url https://k8s.testnet.json-rpc.injective.network/ \
  --private-key $PRIVATE_KEY --broadcast
```

- Testnet EVM: Chain ID `1439`, RPC `https://k8s.testnet.json-rpc.injective.network/`; mainnet `1776`
- The testnet faucet is captcha-protected, so test INJ has to be claimed manually (official faucet, or Google Cloud Web3 Faucet with a Google login); testnet USDC comes from the Circle faucet (address per Injective docs, not hardcoded in this repo)
- The contract uses no precompiles, so Anvil and Injective EVM behave the same

## Repository layout

```
.
├── contracts/                 # Foundry project
│   ├── src/SparkPass.sol
│   ├── src/mocks/MockUSDC.sol
│   ├── test/SparkPass.t.sol
│   └── script/Deploy.s.sol, local-demo.sh
├── web/                       # Vite + React + TypeScript demo app
│   ├── e2e/smoke.mjs          # Playwright smoke test (npm run e2e)
│   └── src/...                # lib/i18n.tsx + lib/locales/{zh,en,ja,ko,es,pt,ru,tr,fr,vi,id,hi,ar}.ts: 13 languages & RTL
├── .github/workflows/
│   ├── ci.yml                 # forge fmt/test + web build + e2e
│   └── deploy-pages.yml       # auto-deploy the web demo to GitHub Pages
├── docs/
│   ├── cover.svg, flow.svg    # bilingual cover & flow diagram
│   └── screenshots/
├── README.md                  # 中文
├── README.en.md               # English
├── Makefile                   # dev / build / test / fmt / demo shortcuts
└── LICENSE                    # MIT
```

## Risks and boundaries (honest version)

- **The gas pass has a tiny face value**: don't pitch it as "saving money"; the value is *"try it without buying INJ first"*.
- **Anti-abuse for rebates**: the contract already enforces SBT, one pass per address, authorized relayers, EIP-712 caps and dual caps; production still needs sybil resistance and genuine-trade verification (partner dApp events / net fees / holding time).
- **Depends on partners**: rebates rely on partner dApp order flow and fee-recipient settings; the trades in `web/` are simulated.
- **No native feegrant / CypherOS privacy**: researched but out of scope for this demo (CypherOS is testnet-only, shielded transfers for INJ/USDC only, docs incomplete).
- **Compliance**: the pass is a marketing perk, not an investment product or security; SBT is non-transferable; confirm prepaid / marketing rules before mainnet.
- **Demo ≠ mainnet**: `web/` is a simulated ledger; contracts are tested and ran for real on local Anvil, but have not been deployed to Injective Testnet yet (faucet requires a manual captcha).

## Roadmap

1. Deploy to Injective Testnet + event indexer + relayer service (sponsor, verify signatures, meter gas, settle rebates)
2. Native `x/feegrant` gas-free edition: claim on EVM → use the fee grant on the native layer with the same address
3. Integrate real Exchange order flow: relayer places orders with `feeRecipient` set to the campaign pool so the 40% share flows back into the rebate pool automatically
4. Sybil resistance and risk control: device / personhood / on-chain behaviour scoring; rebates weighted by net fees and holding time
5. CypherOS privacy: private pass issuance and rebates (waiting on mainnet and docs)

---

License: [MIT](LICENSE)
