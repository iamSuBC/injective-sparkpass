# SparkPass · Injective 体验券

**不撒币，发体验券。**

**简体中文** | [English](README.en.md)

[![CI](https://github.com/iamSuBC/injective-sparkpass/actions/workflows/ci.yml/badge.svg)](https://github.com/iamSuBC/injective-sparkpass/actions/workflows/ci.yml) [![Live demo](https://img.shields.io/badge/live_demo-iamsubc.github.io%2Finjective--sparkpass-38e1ff)](https://iamsubc.github.io/injective-sparkpass/)

🔗 **在线演示（免安装）：https://iamsubc.github.io/injective-sparkpass/**

SparkPass 把 Gas 补贴和手续费返现做成一张链上券：新用户零成本体验 Injective dApp，项目方按核销付费。

![SparkPass 封面](docs/cover.svg)

![SparkPass 首页](docs/screenshots/01-home.png)

## 为什么做这个

调研 Injective 费用结构后，有三个判断：

1. **Gas 便宜到不值得“省”**：实测主网/测试网 gas price 都是 `0.16 gwei`；一笔 ERC-20 交互约 `0.0000104 INJ`（≈ `$0.0002`）。Gas 券的价值是“新用户不用先买 INJ 就能体验”，不是省钱。
2. **真正值钱的是手续费返现**：Exchange 协议最低 maker `0.1%` / taker `0.2%`，其中 **40% 固定分给 fee recipient**（由 relayer/dApp 设置），60% 回购销毁。一笔 $500 的交易手续费 $1.00，20% 返现 = $0.20，是 gas 的几百倍。
3. **“体验券”在 Injective 生态是空位**：Helix 有按质押 + 交易量的 fee tiers，dApp 有 40% fee recipient 返佣，但没有面向新用户的“可核销、按效果付费”的券产品；搜了一圈，没发现直接竞品。

所以 SparkPass 不是“链上优惠券”，而是 **Injective dApp 的按效果付费获客券**——空投的替代品。

## 它怎么运作

![SparkPass 如何运作](docs/flow.svg)

| 角色 | 得到什么 |
|---|---|
| 用户 | 领一张不可转赠的 SBT 体验券 → 在合作 dApp 交易免 Gas + 手续费返现；不用先买 INJ |
| 项目方 | 建活动、存 Gas 池 + 返现池；用户用一次核销一次，预算按真实行为消耗；后台看领取 / 核销 / 预算 |
| Injective | 40% fee recipient 分成变成拉新预算，Gas 补贴留在生态内；每一笔核销上链可查 |

一笔 $500 的演示交易（0.20% 费率、返现 20%）：

```
交易金额            $500.00
交易手续费 (0.20%)  −$1.00
Gas 费              ≈ 0.0000104 INJ ≈ $0.0002  → 券抵扣（免 1 次）
手续费返现 (20%)    +$0.20
实付                $500.80
```

## 演示（web/）

**在线版：<https://iamsubc.github.io/injective-sparkpass/>**（GitHub Pages，每次 push 自动部署）

零配置、纯前端、模拟账本，规则与合约一致。五个页面：

- **首页**：产品故事、为什么不是空投、为什么是 Injective
- **领券中心**：三张不同权益的体验券，领券后进入券包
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

### 部署到 Injective 测试网

```bash
cd contracts
cp .env.example .env    # 填 PRIVATE_KEY、USDC_ADDRESS、RELAYER_ADDRESS、SEED_DEMO=true
forge script script/Deploy.s.sol \
  --rpc-url https://k8s.testnet.json-rpc.injective.network/ \
  --private-key $PRIVATE_KEY --broadcast
```

- 测试网 EVM：Chain ID `1439`，RPC `https://k8s.testnet.json-rpc.injective.network/`；主网 `1776`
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
│   └── deploy-pages.yml       # 自动部署 web 演示到 GitHub Pages
├── docs/
│   ├── cover.svg, flow.svg    # 双语封面 / 流程图
│   └── screenshots/
├── README.md                  # 中文
├── README.en.md               # English
├── Makefile                   # dev / build / test / fmt / demo 快捷命令
└── LICENSE                    # MIT
```

## 风险与边界（诚实版）

- **Gas 券面值很小**：别宣传“省钱”，价值在“不用先买 INJ 就能试”。
- **返现防刷**：合约已有 SBT、单地址限领、授权中继器、EIP-712 上限、双重封顶；生产环境还需要反女巫、真实交易核验（合作 dApp 事件 / 净手续费 / 持仓时间）。
- **依赖合作方**：返现依赖合作 dApp 的订单流与 fee recipient 设置；web 里的交易是模拟盘。
- **未做原生 feegrant / CypherOS 隐私**：调研过但不在本 demo 实现范围内（CypherOS 目前只有测试网、仅 INJ/USDC 屏蔽转账，文档未齐）。
- **合规**：券是营销权益，不是投资品 / 证券；SBT 不可转赠；主网前需确认预付 / 营销相关合规。
- **演示 ≠ 主网**：web 端是模拟账本；合约已测试并在本地 Anvil 真实执行，但尚未部署到 Injective 测试网（水龙头需要人工验证码）。

## Roadmap

1. 部署 Injective 测试网 + 事件 indexer + 中继器服务（代付、验签、Gas 计量、返现结算）
2. 原生 `x/feegrant` 免 Gas 版：EVM 领券 → 同一地址在原生层使用 fee grant
3. 接真实 Exchange 订单流：relayer 下单 + `feeRecipient` 设成活动池，40% 分成自动进返现池
4. 防女巫与风控：设备 / 人格 / 链上行为评分，返现按净手续费与持仓时间加权
5. CypherOS 隐私：私密发券与返现（等主网与文档）

---

License: [MIT](LICENSE)
