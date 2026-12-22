# 社区分享文案（可直接发 X / 即刻 / 公众号）

## 一句话

> 不撒币，发体验券：把 Injective 的 Gas 补贴和手续费返现做成一张链上券，用户用一次、项目方才花一次钱。

## X 推文（单条）

不撒币，发体验券。

做了个 Injective 小 demo「SparkPass」：
· 用户领一张 SBT 体验券 → 交易免 Gas + 手续费返现
· 项目方存 Gas 池 + 返现池，按核销付费
· 每一笔领取 / 核销 / 返现都上链

调研完 Injective 费用结构才想明白：0.16 gwei 的 Gas 根本不值得“省”，真正值钱的是那 40% 的 fee recipient 分成。

合约 27 个测试全过，本地 Anvil 真跑通了领券 + 用券结算 👇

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

## 配图建议

1. `docs/screenshots/01-home.png`（首页首屏）
2. `docs/screenshots/04-success.png`（用券成功：返现 +$0.20，Gas 已代付）
3. `docs/screenshots/05-sponsor.png`（活动后台：预算与核销）
4. `docs/screenshots/06-ledger.png`（链上账本）

## 一句话回答“这和普通优惠券有什么区别？”

普通优惠券是流量生意，平台发、平台核销；SparkPass 是 Injective dApp 的**按效果付费获客券**——券是 SBT，核销在链上，预算跟着真实交易走，返现来自 Injective 的 40% fee recipient 分成。
