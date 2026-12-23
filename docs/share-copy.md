# 社区分享文案（可直接发 X / 即刻 / 公众号）· Share copy (zh / en)

> 在线体验：<https://iamsubc.github.io/injective-sparkpass/> · 源码：<https://github.com/iamSuBC/injective-sparkpass>

## 一句话

> 不撒币，发体验券：把 Injective 的 Gas 补贴和手续费返现做成一张链上券，用户用一次、项目方才花一次钱。

## X 推文（单条）

不撒币，发体验券。

做了个 Injective 小 demo「SparkPass」：
· 用户领一张 SBT 体验券 → 交易免 Gas + 手续费返现
· 项目方存 Gas 池 + 返现池，按核销付费
· 每一笔领取 / 核销 / 返现都上链

调研完 Injective 费用结构才想明白：0.16 gwei 的 Gas 根本不值得“省”，真正值钱的是那 40% 的 fee recipient 分成。

合约 27 个测试全过，本地 Anvil 真跑通了领券 + 用券结算。

在线试试 👉 https://iamsubc.github.io/injective-sparkpass/
源码 👉 https://github.com/iamSuBC/injective-sparkpass

## X 串（Thread）

**1/**
空投买的是地址，体验券买的是第一次真实体验。

SparkPass 是我给 Injective 做的一个“体验券”demo：
新用户不用先买 INJ，领券就能体验 dApp；项目方不用先撒空投，用户真用一次才花一次钱。

**2/**
为什么是 Injective？

实测主网/测试网 gas price 都是 0.16 gwei：
· 普通转账 ≈ $0.00008
· ERC-20 交互 ≈ $0.0002
Gas 便宜到没有“省”的意义，免 Gas 是体验问题，不是成本问题。

**3/**
真正值钱的是交易手续费：
· 协议最低 maker 0.1% / taker 0.2%
· 40% 分给 fee recipient（relayer / dApp 设置），60% 回购销毁
· 一笔 $500 交易手续费 $1.00，20% 返现 = $0.20，是 Gas 的约 1000 倍

所以券的重点是“手续费返现”，Gas 抵扣只是“不用先买 INJ”的入场体验。

**4/**
合约怎么保证不被薅：
· ERC-1155 SBT，不可转赠，单地址每活动限领 1 张
· 用户签 EIP-712 用券意图，锁定金额 / 手续费 / Gas 报销上限 / nonce / deadline
· 只有活动授权的中继器能提交结算
· 返现受“单人上限 + 活动返现池”双重封顶
· Gas 池按实际 gas 报销给中继器

27 个 Foundry 测试全过（含 fuzz）。

**5/**
Demo 有 5 个页面：
首页 / 领券中心 / 体验交易 / 活动后台 / 链上账本

可以领券 → 用券买一笔模拟 INJ/USDC → 看返现到账、Gas 被活动池报销 → 去后台看预算消耗。

**6/**
诚实说边界：
· web 端是模拟账本，合约已在本地 Anvil 链上真实执行
· 还没部署 Injective 测试网（水龙头要人工验证码）
· 下一版想接原生 x/feegrant 和真实 Exchange 的 fee recipient

Injective 生态里搜了一圈，还没看到成型的“体验券”产品。
不撒币，发体验券——你觉得这个方向有搞头吗？

在线体验 👉 https://iamsubc.github.io/injective-sparkpass/
源码 👉 https://github.com/iamSuBC/injective-sparkpass

## 配图建议

1. `docs/screenshots/01-home.png`（首页首屏）
2. `docs/screenshots/04-success.png`（用券成功：返现 +$0.20，Gas 已代付）
3. `docs/screenshots/05-sponsor.png`（活动后台：预算与核销）
4. `docs/screenshots/06-ledger.png`（链上账本）

## 一句话回答“这和普通优惠券有什么区别？”

普通优惠券是流量生意，平台发、平台核销；SparkPass 是 Injective dApp 的**按效果付费获客券**——券是 SBT，核销在链上，预算跟着真实交易走，返现来自 Injective 的 40% fee recipient 分成。

---

## English · X post (single)

Don't airdrop. Drop experience passes.

I built SparkPass, a small demo for Injective:
· Users claim a soulbound pass → gas covered + trading-fee rebates
· Projects fund a gas pool + rebate pool and pay only when a pass is redeemed
· Every claim, redemption and rebate is on-chain

Digging into Injective's fee structure changed my mind: at 0.16 gwei, gas is too cheap to "save". The real money is the 40% fee-recipient share.

27 Foundry tests passing; claim + settlement ran for real on local Anvil.

Try it live 👉 https://iamsubc.github.io/injective-sparkpass/
Code 👉 https://github.com/iamSuBC/injective-sparkpass

## English · X thread

**1/**
Airdrops buy addresses. Experience passes buy a first real experience.

SparkPass is a small demo for Injective: new users don't need to buy INJ first — claim a pass and try a dApp; projects don't need to spray an airdrop — they pay only when a pass is actually used.

**2/**
Why Injective?

Mainnet and testnet both quote 0.16 gwei:
· simple transfer ≈ $0.00008
· ERC-20 interaction ≈ $0.0002
Gas is too cheap to be worth "saving". Gas-free is an onboarding problem, not a cost problem.

**3/**
The real value is the trading fee:
· protocol minimum 0.1% maker / 0.2% taker
· 40% goes to the fee recipient (set by the relayer / dApp), 60% to buyback & burn
· a $500 trade pays $1.00 in fees; a 20% rebate = $0.20, roughly 1000× the gas cost

So the pass is really about fee rebates; covering gas is just what lets a new user start without buying INJ.

**4/**
How the contract resists abuse:
· ERC-1155 SBT, non-transferable, one pass per address per campaign
· user signs an EIP-712 TradeUse intent locking notional, fee, max gas reimbursement, nonce and deadline
· only a relayer authorized for that campaign can submit settlement
· rebates are capped twice: per-user cap + campaign rebate pool
· gas pool reimburses the relayer at actual gas used

27 Foundry tests passing (incl. fuzz).

**5/**
The demo has 5 pages:
Home / Claim Center / Trade Desk / Sponsor Dashboard / Ledger

Claim a pass → buy $500 of simulated INJ/USDC with it → watch the rebate arrive and the gas get reimbursed from the campaign pool → check budget consumption in the dashboard.

**6/**
Honest boundaries:
· the web app uses a simulated ledger; the contract ran for real on local Anvil
· not deployed to Injective testnet yet (faucet needs a manual captcha)
· next: native x/feegrant and a real Exchange fee recipient

I looked around the Injective ecosystem and haven't seen a packaged "experience pass" product yet.
Don't airdrop. Drop experience passes. Would you use this?

Live 👉 https://iamsubc.github.io/injective-sparkpass/
Code 👉 https://github.com/iamSuBC/injective-sparkpass
