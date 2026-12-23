import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  CircleDollarSign,
  Fingerprint,
  Fuel,
  Gauge,
  LayoutDashboard,
  Percent,
  ShieldCheck,
  Sparkles,
  Ticket,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import type { Campaign } from '../lib/types';
import { useI18n } from '../lib/i18n';
import { CouponCard } from './CouponCard';

interface LandingProps {
  campaigns: Campaign[];
  onGoClaim: () => void;
  onGoSponsor: () => void;
  onGoLedger: () => void;
}

const STEPS = [
  {
    no: '01',
    icon: Ticket,
    title: '领券',
    titleEn: 'Claim',
    text: '连接钱包，领一张不可转赠的 SBT 体验券。每个地址每个活动限领 1 张，防女巫、防转卖。',
    textEn: 'Connect a wallet and claim a non-transferable SBT pass. One per address per campaign — sybil- and resale-resistant.',
    tag: '用户 · 零门槛',
    tagEn: 'User · zero friction',
  },
  {
    no: '02',
    icon: Fuel,
    title: '用券交易',
    titleEn: 'Trade with it',
    text: '在合作 dApp 下单，你只签一张 EIP-712 用券意图；中继器代付 Gas，再从活动 Gas 池报销。',
    textEn: 'Place an order on a partner dApp — you only sign one EIP-712 intent. A relayer pays gas and is reimbursed from the campaign gas pool.',
    tag: '中继器 · 代付 Gas',
    tagEn: 'Relayer · gas sponsored',
  },
  {
    no: '03',
    icon: CircleDollarSign,
    title: '自动结算',
    titleEn: 'Auto-settle',
    text: '合约核销一次免 Gas 次数，按手续费比例把 USDC 返现打给你；活动预算按真实核销扣减。',
    textEn: 'The contract burns one free-gas use and sends you a USDC rebate proportional to the fee. The campaign budget is only charged on real redemptions.',
    tag: '项目方 · 按效果付费',
    tagEn: 'Sponsor · pay per outcome',
  },
];

const COMPARE = {
  airdrop: [
    { zh: '领了就走，钱包里多一笔横财', en: 'Claim and leave — just another windfall in the wallet' },
    { zh: '女巫批量刷地址，预算被薅穿', en: 'Sybil farms drain the budget with throwaway addresses' },
    { zh: '上线即抛压，社区只记得砸盘', en: 'Listing-day sell pressure is all the community remembers' },
    { zh: '预算一次性烧完，不知道花在哪', en: 'Budget burns in one shot, with no idea where it went' },
  ],
  pass: [
    { zh: '用一次核销一次，预算跟着真实行为走', en: 'Redeemed once, paid once — budget follows real behavior' },
    { zh: 'SBT 不可转赠 + 单地址限领，防批量薅', en: 'Non-transferable SBT + one per address blocks bulk farming' },
    { zh: '返现绑定真实交易，不制造抛压', en: 'Rebates are tied to real trades, not sell pressure' },
    { zh: '领取、核销、返现、Gas 报销全部上链', en: 'Claims, redemptions, rebates and gas reimbursements all on-chain' },
  ],
};

const INJECTIVE_EDGE = [
  {
    icon: Fuel,
    title: 'Gas 池 + 中继器报销',
    titleEn: 'Gas pool + relayer reimbursement',
    text: '活动先存 INJ Gas 池；中继器代付后按实际 gas 报销，单次上限由用户签名锁定，下一版可接原生 x/feegrant。',
    textEn: "Campaigns fund an INJ gas pool. Relayers are reimbursed for actual gas, with a per-use cap locked in the user's signature; native x/feegrant is the next step.",
  },
  {
    icon: Fingerprint,
    title: '同一地址，两种 VM',
    titleEn: 'One account, two VMs',
    text: '0x… 和 inj1… 是同一个账户的两种写法。EVM 领券，原生层也能用，这是 Injective MultiVM 才有的顺手。',
    textEn: '0x… and inj1… are two spellings of the same account. Claim on the EVM, use on the native layer — the kind of convenience only Injective MultiVM allows.',
  },
  {
    icon: Percent,
    title: '40% 手续费分成',
    titleEn: '40% fee share',
    text: 'Injective 交易费固定 40% 分给 fee recipient，60% 回购销毁。券方把这 40% 里的一部分返给用户，不碰协议费。',
    textEn: 'Injective sends 40% of trading fees to the fee recipient and 60% to buyback-and-burn. Sponsors share part of that 40% back with users — without touching protocol fees.',
  },
  {
    icon: Gauge,
    title: '0.16 gwei · 0.59s',
    titleEn: '0.16 gwei · 0.59s',
    text: 'Gas 便宜到可以忽略。免 Gas 是体验问题，不是成本问题；真正的预算花在手续费返现上。',
    textEn: 'Gas is cheap enough to ignore. Free gas is a UX problem, not a cost problem; the real budget goes to fee rebates.',
  },
];

export function Landing({ campaigns, onGoClaim, onGoSponsor, onGoLedger }: LandingProps) {
  const { lang } = useI18n();
  const en = lang === 'en';
  const [c1, c2, c3] = campaigns;

  return (
    <div className="landing">
      {/* ------------------------------- Hero ------------------------------- */}
      <section className="hero">
        <div className="hero-copy">
          <motion.span
            className="eyebrow"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <Sparkles size={14} />
            {en ? 'SEASON 0 · INJECTIVE EXPERIENCE PASS' : 'SEASON 0 · INJECTIVE 生态体验券'}
          </motion.span>

          <motion.h1
            className={`hero-title ${en ? 'hero-title--en' : ''}`}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.06 }}
          >
            {en ? (
              <>
                Don&apos;t airdrop.
                <br />
                <span className="grad-text">Drop experience passes.</span>
              </>
            ) : (
              <>
                不撒币，
                <br />
                <span className="grad-text">发体验券。</span>
              </>
            )}
          </motion.h1>

          <motion.p
            className="hero-sub"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.14 }}
          >
            {en ? (
              <>
                SparkPass turns gas subsidies and fee rebates into one on-chain pass:
                <br className="hide-mobile" />{' '}
                new users try Injective dApps at zero cost, and projects pay only when a pass is redeemed.
              </>
            ) : (
              <>
                SparkPass 把 Gas 补贴和手续费返现做成一张链上券：
                <br className="hide-mobile" />
                新用户零成本体验 Injective dApp，项目方按核销付费。
              </>
            )}
          </motion.p>

          <motion.div
            className="hero-cta"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <button className="btn btn-primary btn-lg" onClick={onGoClaim}>
              <Ticket size={17} />
              {en ? 'Claim a pass' : '领一张体验券'}
              <ArrowRight size={16} />
            </button>
            <button className="btn btn-ghost btn-lg" onClick={onGoSponsor}>
              <LayoutDashboard size={16} />
              {en ? 'Sponsor console' : '看活动后台'}
            </button>
          </motion.div>

          <motion.div
            className="hero-trust"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <span>
              <ShieldCheck size={14} /> {en ? 'On-chain SBT · non-transferable' : '链上 SBT · 不可转赠'}
            </span>
            <span>
              <Fuel size={14} /> {en ? 'Gas-free trial' : '免 Gas 体验'}
            </span>
            <span>
              <Percent size={14} /> {en ? 'Fee rebates' : '手续费返现'}
            </span>
          </motion.div>
        </div>

        <div className="hero-stage" aria-hidden="true">
          <div className="stage-glow" />
          <div className="stage-ring stage-ring--one" />
          <div className="stage-ring stage-ring--two" />

          {c1 && (
            <div className="stage-ticket stage-ticket--one">
              <CouponCard campaign={c1} mode="hero" />
            </div>
          )}
          {c2 && (
            <div className="stage-ticket stage-ticket--two">
              <CouponCard campaign={c2} mode="hero" />
            </div>
          )}
          {c3 && (
            <div className="stage-ticket stage-ticket--three">
              <CouponCard campaign={c3} mode="hero" />
            </div>
          )}

          <div className="float-chip float-chip--rebate">
            <span className="float-chip__icon float-chip__icon--amber">
              <CircleDollarSign size={15} />
            </span>
            <div>
              <em>RebatePaid</em>
              <b>+$0.40 USDC</b>
            </div>
          </div>
          <div className="float-chip float-chip--gas">
            <span className="float-chip__icon float-chip__icon--cyan">
              <Fuel size={15} />
            </span>
            <div>
              <em>GasSponsored</em>
              <b>0.0000104 INJ</b>
            </div>
          </div>
          <div className="float-chip float-chip--claimed">
            <span className="float-chip__icon float-chip__icon--violet">
              <Ticket size={15} />
            </span>
            <div>
              <em>CouponClaimed</em>
              <b>{en ? '1 SBT · on-chain' : '1 张 SBT · 已上链'}</b>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------- Stats ------------------------------ */}
      <motion.section
        className="stats-strip"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.24 }}
      >
        <div className="stat">
          <b>0.16 gwei</b>
          <span>{en ? 'Network gas price' : '网络 Gas 价格'}</span>
        </div>
        <div className="stat">
          <b>0.59s</b>
          <span>{en ? 'Avg. block time' : '平均出块时间'}</span>
        </div>
        <div className="stat">
          <b>40%</b>
          <span>{en ? 'Fee share rebatable' : '手续费分成可返'}</span>
        </div>
        <div className="stat">
          <b>100%</b>
          <span>{en ? 'Redemptions on-chain' : '核销记录上链'}</span>
        </div>
      </motion.section>

      {/* ---------------------------- How it works -------------------------- */}
      <section className="section">
        <div className="section-head">
          <span className="kicker">HOW IT WORKS</span>
          <h2 className="h2">{en ? 'One pass, the full activation loop.' : '一张券，走完整个体验闭环。'}</h2>
          <p className="lead">
            {en
              ? "Users don't buy INJ first. Projects don't airdrop first. Passes are issued, redeemed and settled on-chain."
              : '用户不用先买 INJ，项目方不用先撒空投。券在链上发行、核销、结算。'}
          </p>
        </div>

        <div className="steps-grid">
          {STEPS.map((step, i) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.no}
                className="step-card"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.3 + i * 0.08 }}
              >
                <div className="step-card__top">
                  <span className="step-card__no">{step.no}</span>
                  <span className="step-card__icon">
                    <Icon size={19} />
                  </span>
                </div>
                <h3>{en ? step.titleEn : step.title}</h3>
                <p>{en ? step.textEn : step.text}</p>
                <span className="step-card__tag">{en ? step.tagEn : step.tag}</span>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* --------------------------- Why not airdrop ------------------------ */}
      <section className="section">
        <div className="section-head">
          <span className="kicker">WHY NOT AIRDROP</span>
          <h2 className="h2">
            {en ? 'An airdrop buys addresses. A pass buys a first real experience.' : '空投买的是地址，体验券买的是第一次真实体验。'}
          </h2>
        </div>

        <div className="compare">
          <motion.div
            className="compare-col compare-col--old"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, delay: 0.35 }}
          >
            <div className="compare-col__head">
              <span className="compare-col__badge">{en ? 'Airdrop' : '空投 Airdrop'}</span>
              <h3>{en ? "Over the moment it's sent" : '发完即结束'}</h3>
            </div>
            <ul>
              {COMPARE.airdrop.map((item) => (
                <li key={item.zh}>
                  <span className="compare-x">
                    <X size={13} />
                  </span>
                  {en ? item.en : item.zh}
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            className="compare-col compare-col--new"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, delay: 0.41 }}
          >
            <div className="compare-col__head">
              <span className="compare-col__badge compare-col__badge--new">
                <Zap size={13} /> {en ? 'Experience Pass · SparkPass' : '体验券 SparkPass'}
              </span>
              <h3>{en ? "Spend only when it's used" : '用一次，花一次'}</h3>
            </div>
            <ul>
              {COMPARE.pass.map((item) => (
                <li key={item.zh}>
                  <span className="compare-check">
                    <Check size={13} />
                  </span>
                  {en ? item.en : item.zh}
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      </section>

      {/* -------------------------- Injective edge -------------------------- */}
      <section className="section">
        <div className="section-head">
          <span className="kicker">BUILT FOR INJECTIVE</span>
          <h2 className="h2">{en ? 'A pass that only works on Injective.' : '只属于 Injective 的券。'}</h2>
          <p className="lead">
            {en
              ? "Not a generic coupon pasted on-chain — a sustainable acquisition tool built on Injective's fee structure."
              : '不是把通用优惠券搬到链上，而是用 Injective 的费用结构，把券做成一个可持续的获客工具。'}
          </p>
        </div>

        <div className="edge-grid">
          {INJECTIVE_EDGE.map((edge, i) => {
            const Icon = edge.icon;
            return (
              <motion.div
                key={edge.title}
                className="edge-card"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.45 + i * 0.06 }}
              >
                <span className="edge-card__icon">
                  <Icon size={18} />
                </span>
                <h3>{en ? edge.titleEn : edge.title}</h3>
                <p>{en ? edge.textEn : edge.text}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* ------------------------------- CTA -------------------------------- */}
      <section className="cta-band">
        <div className="cta-band__glow" />
        <div className="cta-band__copy">
          <span className="kicker">NEXT SEASON</span>
          <h2>{en ? 'Turn your next airdrop budget into experience passes.' : '把下一笔空投预算，换成体验券。'}</h2>
          <p>
            {en
              ? 'Users get a zero-cost first experience. Projects get a verifiable activation.'
              : '用户得到一次零成本的体验，项目方得到一次可验证的激活。'}
          </p>
        </div>
        <div className="cta-band__actions">
          <button className="btn btn-primary btn-lg" onClick={onGoClaim}>
            <Ticket size={17} />
            {en ? 'Claim center' : '去领券中心'}
            <ArrowRight size={16} />
          </button>
          <button className="btn btn-ghost" onClick={onGoLedger}>
            <TrendingUp size={16} />
            {en ? 'View ledger' : '看链上账本'}
          </button>
        </div>
      </section>
    </div>
  );
}
