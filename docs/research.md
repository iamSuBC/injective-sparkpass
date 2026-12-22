# 调研笔记：Injective 体验券（SparkPass）

> 调研时间：2026-12-22。所有链上数值为当日实测或官方文档口径；价格按 INJ ≈ $23 折算。

## 1. 一句话结论

在 Injective 上做“链上优惠券”，**泛泛地发券没有机会**（流量在 Web2 平台手里，且已有 Dmail 等前车之鉴）；但把券做成 **Injective 生态的“按效果付费获客券”**——免 Gas 体验 + 手续费返现，预算由 dApp 出、按核销结算——是一个有真实买家、且没看到直接竞品的窄口。

---

## 2. Injective 费用机制（决定产品形态）

### 2.1 Gas 实测

| 项目 | 数值 |
|---|---|
| EVM Chain ID | 主网 `1776` / 测试网 `1439`（`0x6f0` / `0x59f`，实测） |
| `eth_gasPrice`（2026-12-22 实测） | 主网与测试网均为 `0x9896800` = `160,000,000 wei` = **0.16 gwei** |
| 普通转账（21,000 gas） | `0.00000336 INJ` ≈ **$0.00008** |
| ERC-20 转账（65,000 gas） | `0.0000104 INJ` ≈ **$0.00024** |
| Gas Compression（2024-01 上线） | 当时官方口径单笔约 `0.00001 INJ` / `$0.0003` |
| 原生交易 gas | 同为 0.16 gwei 级别；`txfees` 支持 EIP-1559（`Mempool1559Enabled` 默认 false，`MinGasPrice` 160,000,000） |

- 官方 EVM Equivalence 表给出的 Injective 数据（0.16 nINJ、$0.0014 创建 4337 账户、$0.00008 普通转账、$0.0002 ERC-20 转账）与实测一致。
- **推论**：Gas 券面值极小，用户感知不到“省钱”；它的价值是 **免门槛**——新用户不需要先买 INJ / 跨链就能完成第一笔交互。

### 2.2 交易手续费与分成

- Exchange 协议全局最低：**maker 0.1% / taker 0.2%**（`defi/tokens/inj-coin`）。
- 每笔交易手续费 **40% 固定给 fee recipient**（由发起订单的 relayer / dApp 设置），**60% 进入 buyback & burn**。
- 自 relayer 的交易可把 40% 收回自己地址；文档例子：taker 0.05% 自返后等效 0.03%。
- **Helix fee discounts**：按“28 天滚动质押 INJ + 交易量”给折扣（`defi/open-liquidity-program/fee-tiers`），文档示例 tier 4 = taker 8 折；Exchange Lane 也按账户 fee discount tier 排优先级。
- **推论**：第三方券改不了协议费率，但可以：
  1. 券方做 relayer / 与 dApp 合作，拿 40% fee recipient 分成，再按券返给用户；
  2. dApp 出营销预算，按真实交易手续费做返现。
- 单位经济（$500 交易，0.2% 费率）：手续费 $1.00 → 40% fee recipient = $0.40 → 20% 返现 = **$0.20**；Gas ≈ **$0.0002**。返现价值是 Gas 的约 1000 倍。

### 2.3 免 Gas 的三条路径

| 路径 | 机制 | 现状 / 限制 |
|---|---|---|
| **A. 原生 `x/feegrant`** | granter 给 grantee 授信（Basic / Periodic / AllowedMsg 白名单）；用户发原生交易指定 `fee_granter`，费用从 granter 扣 | 每对 (granter, grantee) 只能一条有效授权；白名单每条消息额外 10 gas；到期 EndBlocker 清理；**文档只覆盖原生 Cosmos 交易，EVM 交易是否支持未说明（需实测）** |
| **B. Relayer 代付 + Gas 池报销** | 用户签意图，中继器提交并垫 gas，合约从活动 Gas 池按实际 gas 报销（本 demo 采用） | 需信任中继器（用授权中继器 + EIP-712 上限约束）；EVM 通用，今天就能跑 |
| **C. 先付后返** | 用户先付 gas，券按次返固定 INJ/USDC | 实现最轻，但不解决“没 INJ 进不了门” |

- EVM 账户抽象：`EVM Equivalence` 表里列了 ERC-4337 账户创建 gas（385,266），说明 4337 合约可部署；但官方文档**没有** paymaster / gasless 页面。第三方（thirdweb、Alchemy、QuickNode 等）把 Injective 列为支持链，但 paymaster / bundler 是否可用需逐个实测。
- 地址互通：`0x…` 与 `inj1…` 是同一个账户的两种格式（EVM FAQ）——为“EVM 领券、原生层 feegrant 免 Gas”留了空间。

### 2.4 测试网可用性（实测）

- 测试网 RPC 正常：`https://k8s.testnet.json-rpc.injective.network/`，chainId `1439`。
- 测试网 LCD 返回 **217 个 Active 现货市场**，含 `INJ/USDC`、`INJ/USDT`、`WETH/USDC` 等，可用于真实下单 / fee recipient 实验。
- 测试网水龙头 `testnet.faucet.injective.network` 需要 hCaptcha / Turnstile 验证码（后端 `/v2/faucet` 会校验），无法纯脚本领取测试 INJ。

---

## 3. 竞品与先例

### 3.1 直接相关：Injective 生态

- **未发现成型的“体验券 / Gas 券”产品**。
- 相邻机制：
  - `x/feegrant`：原生费用授权（基础设施，不是产品）。
  - 40% fee recipient：dApp / relayer 自营返佣，没有标准化成“券”。
  - Helix fee tiers：按质押 + 交易量给折扣（忠诚度体系，不是新客券）。
  - 2021-12 Injective 做过“免 Gas 充值返 Gas”营销活动（先例，非产品）。
- 结论：作为“面向 dApp 的券标准 + 发行/核销/结算工具”是空位。

### 3.2 通用基础设施（替代方案，不是券）

- **ERC-4337 paymaster**：Biconomy、Pimlico、Alchemy Gas Manager、Gelato、thirdweb、Stackup、Kriptonio 等，做通用 Gas 代付；对 Injective 的支持未文档化，需要实测。
- **Cosmos `x/feegrant`**：原生授信，见上。
- **CEX 对标**：币安 / OKX 的手续费抵扣券、体验金、返券体系很成熟，但属于 CeFi；Injective DEX 侧没有等价物。

### 3.3 泛“链上优惠券 / 忠诚度”（前车之鉴）

| 项目 | 做了什么 | 结局 / 启示 |
|---|---|---|
| **Blackbird** | Web3 餐饮支付 + 积分（`$FLY`），a16z 领投，累计融资约 8500 万美元；号称餐饮“公共积分联盟”、复购 +40% | 最接近的相邻玩家；做忠诚度与支付，不做券的二级市场。说明“链上消费权益”有资本认可，但需要重运营与商户网络 |
| **Devour** | Web3 外卖 / 返积分 | 规模小 |
| **qiibee** | 2018 年起的 B2B 区块链忠诚度 / 积分交换基础设施 | 活着，但偏企业积分互换，不碰消费者券 |
| **Loyyal** | 企业区块链忠诚度 SaaS | 偏 B2B |
| **星巴克 Odyssey** | NFT 会员计划 | 2024-03-31 关停；品牌 NFT 会员大多熄火 |
| **上海静安“区块链+公益配送券”** | 政府用区块链发公共文化消费券 | 验证“券上链可审计”，但许可链、政府主导 |
| **Dmail** | 去中心化 Web3 邮箱，405 万链上域账户、9000 万条消息 | 2026-04-03 宣布 5-15 起逐步停运（存储 / 计算成本高） |
| **EtherMail** | 钱包邮件 | 转型“许可式营销 / 注意力奖励”，不替代 Gmail |
| **Mailchain / Skiff** | 钱包私信 / 加密邮箱 | 小而窄；Skiff 被 Notion 收购后关停 |

- **名字撞车**：`Coupon Finance` 是 DeFi 固定利率协议，不是消费券；搜索 “on-chain coupon” 时注意区分。
- **二手券痛点（若做 C 端券市场）**：闲鱼 / 微信群的二手券交易大量存在但无保障——假券、已核销、卖家被“白嫖退款”、奶茶券诈骗被警方提示（2024-08）；2026-06 仍有“网咖会员卡 / 优惠券二手转卖风险”报道。这说明“券的信任层”是真痛点，但冷启动与合规（单用途预付卡）较重。

---

## 4. 产品推理：为什么是“体验券”而不是“优惠券平台”

1. **不做发券 SaaS**：发券是流量生意，微信卡包 / 支付宝 / 美团 / 抖音团购已经把“发券 + 核销 + 流量”做完了，链给不了流量。
2. **不做通用二手券市场**：有痛点，但需要海量 C 端供给与商户认可，冷启动慢，且预付券监管复杂。
3. **做 Injective 生态获客券**：
   - 买家明确：Injective 生态 dApp / 生态基金有拉新预算；
   - 价值主张清楚：把“空投预算”换成“按核销付费的体验券”——用一次花一次，防女巫，可追踪；
   - 用上 Injective 的费用结构：40% fee recipient 分成、0.16 gwei、0.59s 出块、EVM 与原生同地址；
   - 技术差异化：SBT、EIP-712 用券意图、授权中继器、Gas 池计量报销、返现双重封顶；下一版可接原生 feegrant 与 CypherOS。

### 4.1 防刷 / 风控清单

- 券：SBT 不可转赠 + 单地址每活动限领 1 张（合约已实现）。
- 结算：仅活动授权中继器可提交；用户 EIP-712 签名锁定金额、手续费、Gas 报销上限、nonce、deadline；篡改 / 重放 / 过期都会 revert（已测试）。
- 预算：单人返现上限 + 活动返现池余额双重封顶；Gas 池按实际 gas 报销并受签名上限约束（已测试）。
- 生产环境还需：反女巫（设备 / 人格 / 链上行为）、真实交易核验（合作 dApp 事件 / 净手续费 / 持仓时间）、中继器风控与限额。

### 4.2 待验证清单

- [ ] `x/feegrant` 是否覆盖 EVM 交易（`MsgEthereumTx`）以及 exchange 消息的下单 / 撤单。
- [ ] Injective EVM 上第三方 4337 bundler / paymaster 是否可用（thirdweb / Pimlico / Biconomy 等）。
- [ ] 测试网 relayer 下单 + 设置 `feeRecipient` + 40% 分成结算的实际流程与到账时点。
- [ ] Helix fee tier 的具体门槛（质押量 / 交易量）与是否可与券叠加。
- [ ] CypherOS 测试网是否开放第三方合约 / indexer 接入（目前文档“计划中”）。

---

## 5. 来源

**Injective 官方文档 / 博客**

- Gas and Fees：https://docs.injective.network/defi/transaction-fees （2026-11-19 更新）
- Trading Fees and Rebates：https://docs.injective.network/defi/trading/fees （2026-03-31）
- INJ coin（40% fee recipient / 60% buyback & burn / 最低费率）：https://docs.injective.network/defi/tokens/inj-coin （2026-12-17）
- Txfees（EIP-1559、MinGasPrice）：https://docs.injective.network/developers-native/injective/txfees
- Lanes（Exchange Lane 按 fee discount tier 排序）：https://docs.injective.network/developers-native/injective/lanes
- feegrant 模块：https://docs.injective.network/developers-native/core/feegrant
- feegrant 示例：https://docs.injective.network/developers-native/examples/feegrant
- EVM Equivalence（gas 对照表）：https://docs.injective.network/developers-evm/evm-equivalence
- EVM Network Information：https://docs.injective.network/developers-evm/network-information
- EVM Integrations FAQ：https://docs.injective.network/developers-evm/evm-integrations-faq （2026-10-26）
- EVM Integrations Cheat Sheet：https://docs.injective.network/developers-evm/evm-integrations-cheat-sheet （2026-11-19）
- Exchange Precompile：https://docs.injective.network/developers-evm/exchange-precompile （2026-12-15）
- OLP Fee Tiers：https://docs.injective.network/defi/open-liquidity-program/fee-tiers
- Testnet Public Endpoints：https://docs.injective.network/testnet/public-endpoints
- CypherOS 测试网公告：https://injective.com/blog/introducing-the-cypher-os-testnet-privacy-for-internet-capital-markets
- Crypto Briefing 对 CypherOS 的报道（2026-12-01）：https://cryptobriefing.com/?p=423150
- Veyra / IIP-717（2026-11-24 激活，99.51%）：https://www.528btc.com/e/action/ShowInfo.php?classid=115&id=826162

**链上实测（2026-12-22）**

- `eth_chainId`：主网 `0x6f0`（1776）、测试网 `0x59f`（1439）
- `eth_gasPrice`：两者均 `0x9896800`（0.16 gwei）
- 测试网 LCD `injective/exchange/v1beta1/spot/markets`：217 个 Active 市场

**竞品 / 先例**

- Dmail 关停：https://dmial.com/ ；微博《熊市第一批阵亡名单》（2026-04-08）
- EtherMail：https://ethermail.io/ ；https://tokenomics.ethermail.io/
- Mailchain：https://app.mailchain.com/
- 星巴克 Odyssey 关停（2024-03-17 报道）：https://baijiahao.baidu.com/s?id=1793736651470345109
- Blackbird 融资与模式：https://36kr.com/p/2520422445000198 ；https://baijiahao.baidu.com/s?id=1828982612505263678 ；https://zhuanlan.zhihu.com/p/1901380747702571800
- qiibee：https://qiibee.com/ ；Loyyal（CB Insights 对比页）
- 静安“区块链+公益配送券”：https://www.jingan.gov.cn/uploadfile/f3225a50-3a34-402f-b5d2-3b2dc286e17d/区块链+公益配送券--静安公共文化配送%20触手可及.pdf
- 二手券风险：澎湃/百家号（2024-01）https://baijiahao.baidu.com/s?id=1788515090324688541 ；新浪（2026-06-25）https://k.sina.com.cn/article_7880068208_1d5b04c7006801g3ik.html ；反诈提示（2024-08）
