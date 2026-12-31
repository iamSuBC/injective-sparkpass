<a id="en"></a>

# SparkPass · Experience Passes for Injective

**Don't airdrop. Drop experience passes.**

**English** | [简体中文](#zh)

[![CI](https://github.com/iamSuBC/injective-sparkpass/actions/workflows/ci.yml/badge.svg)](https://github.com/iamSuBC/injective-sparkpass/actions/workflows/ci.yml) [![Live demo](https://img.shields.io/badge/live_demo-iamsubc.github.io%2Finjective--sparkpass-38e1ff)](https://iamsubc.github.io/injective-sparkpass/)

🔗 **Live demo (no install): https://iamsubc.github.io/injective-sparkpass/** · **Vercel**: https://injective-sparkpass.vercel.app/

SparkPass brings the coupon function on-chain on Injective: projects issue coupons and deposit a budget, users claim a coupon and use it to get a discount on their fees in partner dApps, and the discount is settled from the budget only when the coupon is redeemed. Unredeemed budget stays untouched.

![SparkPass home](docs/screenshots/01-home-en.png?v=4)

## Why this exists

The coupon is a proven, simple mechanic in every industry: issue coupons, let people claim them, take the discount at checkout, and settle per coupon used. Putting that mechanic on-chain makes the budget, the caps and every redemption transparent.

1. **It is simply the coupon function**: sponsors issue coupons with rules (how much off, how many per person, expiry, supply); users claim and redeem them on partner dApps. There is no separate "subsidy product" — everything revolves around the coupon lifecycle.
2. **Why Injective**: when a user trades on Injective, two fees can come up — **network gas** (paid to validators, tiny: `0.16 gwei` on mainnet and testnet, about `0.0000104 INJ` ≈ `$0.0002`) and **platform trading fees** (charged by the app/protocol; Injective Exchange minimum `0.1%` maker / `0.2%` taker, of which 40% goes to the fee recipient). Using a coupon reduces the fees the user pays under the coupon rules, so a newcomer can complete a first trade without friction. And 0.59s finality keeps redemption instant.
3. **A gap in the ecosystem**: Helix has fee tiers and dApps get the 40% fee-recipient share, but there is no redeemable, pay-per-use coupon tool aimed at bringing in new users.

So SparkPass is **an on-chain coupon tool for Injective dApps** — an airdrop alternative that settles per actual redemption.

## How it works

![How it works](docs/flow-en.svg)

| Role | What they get |
|---|---|
| User | Claims a non-transferable coupon (SBT) → uses it on partner dApps to get the fee discount defined by the coupon |
| Project | Issues coupons like a promotion: set the perks, deposit budget, spend only per actual redemption; dashboard shows claims / redemptions / budgets |
| Injective | The 40% fee-recipient share can fund coupon budgets that stay in the ecosystem; every claim and redemption is verifiable on-chain |

A $500 demo trade (0.20% fee rate, 20% rebate):

```
Trade notional        $500.00
Trading fee (0.20%)   −$1.00
Gas                   ≈ 0.0000104 INJ ≈ $0.0002  → covered by the pass (1 use)
Fee rebate (20%)      +$0.20
Net paid              $500.80
```

## Demo (`web/`)

**Live: <https://iamsubc.github.io/injective-sparkpass/>** (hosted on both GitHub Pages and Vercel, redeployed automatically on every push)

Zero config, pure frontend, simulated ledger, rules identical to the contract. Five pages:

- **Home**: the coupon model, why coupons instead of airdrops, why Injective
- **Claim Center**: three coupons with different perks; claimed coupons go into your coupon wallet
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

More screenshots: [Claim Center](docs/screenshots/02-claim-en.png) · [Trade Desk](docs/screenshots/03-trade-en.png) · [Trade success](docs/screenshots/04-success-en.png) · [Sponsor Dashboard](docs/screenshots/05-sponsor-en.png) · [Ledger](docs/screenshots/06-ledger-en.png)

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

### Live on Injective Testnet

SparkPass is deployed on Injective EVM Testnet (chainId `1439`) with three seeded demo campaigns:

| Contract | Address | Source |
|---|---|---|
| SparkPass | `0x796bB1F4FB9598a163139674fBdfADB925f9DCA6` | [verified](https://testnet.blockscout.injective.network/address/0x796bB1F4FB9598a163139674fBdfADB925f9DCA6) |
| MockUSDC (demo, 6 decimals) | `0x0632F5DA37dC34906FBea34f2415716D17BC78F9` | [verified](https://testnet.blockscout.injective.network/address/0x0632F5DA37dC34906FBea34f2415716D17BC78F9) |

- Campaigns 1–3 are active on-chain (100 USDC rebate budget + 0.02 INJ gas budget each, relayer authorized for the deployer).
- Full deployment record with all transaction hashes: [`deployments/injective-testnet.json`](deployments/injective-testnet.json).
- The web demo is still a simulated ledger; wiring its buttons to this deployed contract (wallet connect + relayer) is the next step.

### Deploying to Injective Testnet

```bash
cd contracts
cp .env.example .env    # fill in PRIVATE_KEY, USDC_ADDRESS, RELAYER_ADDRESS, SEED_DEMO=true
forge script script/Deploy.s.sol \
  --rpc-url https://k8s.testnet.json-rpc.injective.network/ \
  --private-key $PRIVATE_KEY --broadcast
```

- Testnet EVM: Chain ID `1439`, RPC `https://k8s.testnet.json-rpc.injective.network/` (if it is temporarily down, public fallback `https://injectiveevm-testnet-rpc.polkachu.com`); mainnet `1776`
- Testnet USDC (ERC-20, 6 decimals, verified on Blockscout): `0x0C382e685bbeeFE5d3d9C29e29E341fEE8E84C5d`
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
│   ├── deploy-pages.yml       # auto-deploy the web demo to GitHub Pages
│   └── deploy-vercel.yml      # auto-deploy the web demo to Vercel
├── deployments/              # on-chain deployment records (testnet addresses + tx hashes)
├── docs/
│   ├── flow.svg, flow-en.svg  # flow diagrams (zh / en); cover.svg = og card
│   └── screenshots/
├── README.md                  # English first, 简体中文 below (same page)
├── Makefile                   # dev / build / test / fmt / demo shortcuts
└── LICENSE                    # MIT
```

## Risks and boundaries (honest version)

- **Discounts are budget-bounded**: every discount comes from the sponsor's prepaid budget and is bounded by the coupon rules (rate, per-user cap, supply, expiry). Once budget or uses run out, redemptions stop.
- **Anti-abuse for rebates**: the contract already enforces SBT, one pass per address, authorized relayers, EIP-712 caps and dual caps; production still needs sybil resistance and genuine-trade verification (partner dApp events / net fees / holding time).
- **Depends on partners**: rebates rely on partner dApp order flow and fee-recipient settings; the trades in `web/` are simulated.
- **No native feegrant / CypherOS privacy**: researched but out of scope for this demo (CypherOS is testnet-only, shielded transfers for INJ/USDC only, docs incomplete).
- **Compliance**: the pass is a marketing perk, not an investment product or security; SBT is non-transferable; confirm prepaid / marketing rules before mainnet.
- **Demo ≠ mainnet**: `web/` is a simulated ledger; the contracts are tested locally and deployed on Injective Testnet (see above, demo MockUSDC), not on mainnet yet.

## Roadmap

1. ~~Deploy to Injective Testnet~~ (done) + event indexer + relayer service (sponsor, verify signatures, meter gas, settle rebates)
2. Native `x/feegrant` gas-free edition: claim on EVM → use the fee grant on the native layer with the same address
3. Integrate real Exchange order flow: relayer places orders with `feeRecipient` set to the campaign pool so the 40% share flows back into the rebate pool automatically
4. Sybil resistance and risk control: device / personhood / on-chain behaviour scoring; rebates weighted by net fees and holding time
5. CypherOS privacy: private pass issuance and rebates (waiting on mainnet and docs)

---

License: [MIT](LICENSE)

---

<a id="zh"></a>

# SparkPass · Injective 体验券

**不空投，发体验券。**

[English](#en) | **简体中文**

[![CI](https://github.com/iamSuBC/injective-sparkpass/actions/workflows/ci.yml/badge.svg)](https://github.com/iamSuBC/injective-sparkpass/actions/workflows/ci.yml) [![Live demo](https://img.shields.io/badge/live_demo-iamsubc.github.io%2Finjective--sparkpass-38e1ff)](https://iamsubc.github.io/injective-sparkpass/)

🔗 **在线演示（免安装）：https://iamsubc.github.io/injective-sparkpass/** · **Vercel 镜像**：https://injective-sparkpass.vercel.app/

SparkPass 把「优惠券功能」搬到了 Injective 链上：项目方发优惠券并预存预算，用户领券后在合作应用用券减免费用，券核销时才从预算里结算这笔优惠；没核销的预算原样留在池子里。

![SparkPass 首页](docs/screenshots/01-home-zh.png?v=4)

## 为什么做这个

优惠券是各行各业最成熟的获客机制：发券、领券、结账时用券减免、按核销结算。把这件事搬到链上，预算多少、规则是什么、哪张券被核销了，全部公开透明、可查可验。

1. **这就是优惠券功能本身**：项目方发券时定规则（减多少、每人限领几张、有效期、发行量），用户在合作应用领券、用券、享受减免。没有什么「补贴工具」，一切围绕一张券的生命周期运转。
2. **为什么在 Injective 上做**：用户在 Injective 交易时会遇到两类费用——**链上 Gas**（付给网络验证节点，极便宜：实测主网/测试网都是 `0.16 gwei`，一笔约 `0.0000104 INJ` ≈ `$0.0002`）和**平台手续费**（交易应用收取的服务费，Exchange 最低 maker `0.1%` / taker `0.2%`，其中 40% 分给 fee recipient）。用券就是按券面规则帮用户减免这些费用，让新用户顺利用出第一笔交易；0.59 秒出块也让核销几乎即时完成。
3. **生态里缺这个工具**：Helix 有费率等级，dApp 有 fee recipient 分成，但没有专门面向新用户的「领券—用券—核销」优惠券产品。

所以 SparkPass 是 **Injective dApp 的链上优惠券工具**——替代空投、按真实核销结算。

## 它怎么运作

![SparkPass 如何运作](docs/flow.svg)

| 角色 | 得到什么 |
|---|---|
| 用户 | 领一张不可转赠的优惠券（SBT）→ 在合作 dApp 用券享受券面规定的费用减免 |
| 项目方 | 像发优惠券一样建活动、定权益、存预算；用户核销一张才花一张的钱；后台看领取 / 核销 / 预算 |
| Injective | 40% fee recipient 分成可变成优惠券预算，回流生态；每一笔领券与核销上链可查 |

一笔 $500 的演示交易（0.20% 费率、返现 20%）：

```
交易金额            $500.00
交易手续费 (0.20%)  −$1.00
Gas 费              ≈ 0.0000104 INJ ≈ $0.0002  → 券抵扣（免 1 次）
手续费返现 (20%)    +$0.20
实付                $500.80
```

## 演示（web/）

**在线版：<https://iamsubc.github.io/injective-sparkpass/>**（同时部署在 GitHub Pages 与 Vercel，每次 push 自动更新）

零配置、纯前端、模拟账本，规则与合约一致。五个页面：

- **首页**：优惠券模式、为什么用券替代空投、为什么是 Injective
- **领券中心**：三张不同优惠权益的优惠券，领券后进入券包
- **体验交易**：INJ/USDC 模拟盘，用券交易，实时拆解 Gas 抵扣与手续费返现
- **活动后台**：项目方视角，预算进度、7 日领取 / 核销、暂停 / 追加预算 / 新建活动
- **链上账本**：领取、核销、返现、Gas 报销事件流，可按类型筛选

左下角的「新手引导」胶囊会带第一次来的访客走完 领券 → 用券 → 查账 三步（进度随状态自动打勾，可关闭）。

界面支持 **13 种语言**：中文 / English / 日本語 / 한국어 / Español / Português / Русский / Türkçe / Français / Tiếng Việt / Bahasa Indonesia / हिन्दी / العربية（从右到左 RTL）。点导航栏右上角地球按钮在菜单里选择：默认跟随浏览器语言，选择会被记住；所有页面文案、种子活动、账本事件、日期与相对时间、错误提示都已翻译，阿拉伯语整站自动切换为 RTL 排版。

```bash
cd web
npm install
npm run dev        # http://127.0.0.1:5173
# 或 npm run build && npm run preview
npm run e2e        # Playwright 冒烟测试：150 项检查（领券 / 用券 / 返现 / 后台 / 账本 / 刷新保持 / 重置 / 13 语言与 RTL / 11 种浏览器语言识别 / 移动端）
```

仓库根目录还有快捷命令：`make dev` · `make build` · `make test` · `make fmt` · `make demo`（本地 Anvil 真实上链演示）。

更多截图：[领券中心](docs/screenshots/02-claim.png) · [体验交易](docs/screenshots/03-trade.png) · [用券成功](docs/screenshots/04-success.png) · [活动后台](docs/screenshots/05-sponsor.png) · [链上账本](docs/screenshots/06-ledger.png)

> **演示边界**：web 端用前端模拟账本（数据存在浏览器 localStorage，刷新不丢，可在「链上账本」一键重置），方便零依赖打开；真实链上逻辑在 `contracts/`，已通过测试并在本地 Anvil 链上真实执行。

## 合约（contracts/）

Foundry 工程，Solidity 0.8.24 + OpenZeppelin v5.1。

- `src/SparkPass.sol`
  - **体验券**：ERC-1155 SBT（`_update` 只允许 mint / burn，不可转赠），每地址每活动限领 1 张
  - **活动**：名称、合作方、免 Gas 次数、返现比例、单人返现上限、发行量、有效期、Gas 池（INJ）、返现池（USDC）
  - **用券结算** `settleTradeWithCoupon(TradeParams, signature)`：
    - 仅活动授权中继器可提交；用户需签 EIP-712 `TradeUse(campaignId,user,tradeNotional,feePaid,maxGasReimbursement,nonce,deadline)`
    - 校验券有效、未过期、次数未用完、nonce 未用；`ECDSA.recover` 必须等于用户
    - 返现 = `feePaid × rebateBps / 10000`，受活动返现池余额与单人上限双重封顶
    - Gas 报销 = `(gasStart − gasleft() + 55,000) × tx.gasprice`，受用户签名上限与活动 Gas 池双重封顶，从合约 INJ 余额转给中继器
    - 每次核销扣 1 次免 Gas 次数；用完发 `CouponExhausted`
  - **预算管理**：`fundCampaign` 追加、`setCampaignActive` 暂停 / 恢复、`setRelayer` 授权中继器、`withdrawUnused` 到期后取回剩余预算
- `test/SparkPass.t.sol`：27 个测试（含 1 个 fuzz），覆盖领券限制、SBT 不可转赠、EIP-712 验签 / 篡改 / 过期 / 重放、Gas 报销上限、返现双重封顶、暂停、到期回收
- `script/Deploy.s.sol`：部署 + 可选创建 3 个演示活动
- `script/local-demo.sh`：启动临时 Anvil（chainId 1439）→ 部署 → 领券 → 真实结算 → 打印结果

```bash
cd contracts
# 依赖未入库，首次运行先安装（需 forge）
forge install foundry-rs/forge-std@v1.18.0 --no-commit
forge install OpenZeppelin/openzeppelin-contracts@v5.1.0 --no-commit
forge test                      # 27 passed
bash script/local-demo.sh       # 真实交易演示（需要 anvil / forge / cast / jq）
```

本地真实上链验证示例输出（每次运行哈希不同）：

```
SparkPass deployed: 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512
claim  tx: 0x797892e6...  block: 5  status: 1
settle tx: 0x0e21a9a6...  block: 6  gasUsed: 193900
getUserCoupon → (claimed=true, gasUsed=1, rebateEarned=400000)   # 0.4 USDC 返现到账
```

### 已部署到 Injective 测试网

SparkPass 已部署在 Injective EVM 测试网（chainId `1439`），并已建好 3 个演示活动：

| 合约 | 地址 | 源码 |
|---|---|---|
| SparkPass | `0x796bB1F4FB9598a163139674fBdfADB925f9DCA6` | [已验证](https://testnet.blockscout.injective.network/address/0x796bB1F4FB9598a163139674fBdfADB925f9DCA6) |
| MockUSDC（演示用，6 位小数） | `0x0632F5DA37dC34906FBea34f2415716D17BC78F9` | [已验证](https://testnet.blockscout.injective.network/address/0x0632F5DA37dC34906FBea34f2415716D17BC78F9) |

- 活动 1–3 已链上生效（各 100 USDC 返现预算 + 0.02 INJ gas 预算，部署者地址已授权为中继器）。
- 完整部署记录（含全部交易哈希）见 [`deployments/injective-testnet.json`](deployments/injective-testnet.json)。
- 网页目前仍是模拟账本；把页面按钮接到这份已部署合约（钱包连接 + 中继器）是下一步。

### 部署到 Injective 测试网

```bash
cd contracts
cp .env.example .env    # 填 PRIVATE_KEY、USDC_ADDRESS、RELAYER_ADDRESS、SEED_DEMO=true
forge script script/Deploy.s.sol \
  --rpc-url https://k8s.testnet.json-rpc.injective.network/ \
  --private-key $PRIVATE_KEY --broadcast
```

- 测试网 EVM：Chain ID `1439`，RPC `https://k8s.testnet.json-rpc.injective.network/`（若临时故障，可用公共备用 `https://injectiveevm-testnet-rpc.polkachu.com`）；主网 `1776`
- 测试网 USDC（ERC-20，6 位小数，已在 Blockscout 验证）：`0x0C382e685bbeeFE5d3d9C29e29E341fEE8E84C5d`
- 测试网水龙头有验证码，需要手动领测试 INJ（官方 faucet，或 Google Cloud Web3 Faucet 用 Google 账号登录领取）；测试网 USDC 用 Circle faucet（地址以 Injective 文档为准，未硬编码进仓库）
- 合约没有使用 precompile，Anvil 与 Injective EVM 行为一致

## 仓库结构

```
.
├── contracts/                 # Foundry 合约工程
│   ├── src/SparkPass.sol
│   ├── src/mocks/MockUSDC.sol
│   ├── test/SparkPass.t.sol
│   └── script/Deploy.s.sol, local-demo.sh
├── web/                       # Vite + React + TypeScript 演示应用
│   ├── e2e/smoke.mjs          # Playwright 冒烟测试（npm run e2e）
│   └── src/...                # lib/i18n.tsx + lib/locales/{zh,en,ja,ko,es,pt,ru,tr,fr,vi,id,hi,ar}.ts：13 语言与 RTL
├── .github/workflows/
│   ├── ci.yml                 # forge fmt/test + web build + e2e
│   ├── deploy-pages.yml       # 自动部署 web 演示到 GitHub Pages
│   └── deploy-vercel.yml      # 自动部署 web 演示到 Vercel
├── deployments/              # on-chain deployment records (testnet addresses + tx hashes)
├── docs/
│   ├── flow.svg, flow-en.svg  # 中/英流程图；cover.svg 为分享卡源文件
│   └── screenshots/
├── README.md                  # 英文在前、中文在后（同一页内跳转）
├── Makefile                   # dev / build / test / fmt / demo 快捷命令
└── LICENSE                    # MIT
```

## 风险与边界（诚实版）

- **优惠额度受预算约束**：所有减免都从项目方预存的预算里出，并受券面规则限制（减免比例、单人上限、发行量、有效期）；预算或次数用完即停止核销。
- **返现防刷**：合约已有 SBT、单地址限领、授权中继器、EIP-712 上限、双重封顶；生产环境还需要反女巫、真实交易核验（合作 dApp 事件 / 净手续费 / 持仓时间）。
- **依赖合作方**：返现依赖合作 dApp 的订单流与 fee recipient 设置；web 里的交易是模拟盘。
- **未做原生 feegrant / CypherOS 隐私**：调研过但不在本 demo 实现范围内（CypherOS 目前只有测试网、仅 INJ/USDC 屏蔽转账，文档未齐）。
- **合规**：券是营销权益，不是投资品 / 证券；SBT 不可转赠；主网前需确认预付 / 营销相关合规。
- **演示 ≠ 主网**：web 端是模拟账本；合约已通过测试并在 Injective 测试网真实部署（见上文，演示用 MockUSDC），尚未上主网。

## Roadmap

1. ~~部署 Injective 测试网~~（已完成）+ 事件 indexer + 中继器服务（代付、验签、Gas 计量、返现结算）
2. 原生 `x/feegrant` 免 Gas 版：EVM 领券 → 同一地址在原生层使用 fee grant
3. 接真实 Exchange 订单流：relayer 下单 + `feeRecipient` 设成活动池，40% 分成自动进返现池
4. 防女巫与风控：设备 / 人格 / 链上行为评分，返现按净手续费与持仓时间加权
5. CypherOS 隐私：私密发券与返现（等主网与文档）

---

License: [MIT](LICENSE)
