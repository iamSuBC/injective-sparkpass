import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownUp,
  ArrowRight,
  Check,
  Coins,
  Copy,
  Fuel,
  Info,
  Loader2,
  PenLine,
  Send,
  Sparkles,
  Ticket,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import type { TradeResult } from '../lib/types';
import type { SparkPassApi } from '../lib/useSparkPass';
import { FEE_BPS, FEE_RATE, GAS_PER_USE_INJ, PRICE_SERIES } from '../lib/data';
import { copyText, fmtNum, fmtUsd, shortHash } from '../lib/format';
import { loc, useI18n } from '../lib/i18n';
import { useEscape } from '../lib/useEscape';
import { CouponCard } from './CouponCard';

interface TradeDeskProps {
  api: SparkPassApi;
}

const PROCESS_STEPS = {
  zh: ['正在签名 EIP-712 用券意图…', '中继器提交交易，代付 Gas…', '等待区块确认…'],
  en: ['Signing the EIP-712 pass intent…', 'Relayer submits the trade and pays gas…', 'Waiting for block confirmation…'],
};

function Sparkline({ values }: { values: number[] }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const w = 168;
  const h = 48;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * w;
    const y = h - 4 - ((v - min) / (max - min || 1)) * (h - 10);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = pts.join(' ');
  const area = `0,${h} ${line} ${w},${h}`;
  return (
    <svg className="sparkline" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      <defs>
        <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#38e1ff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#38e1ff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill="url(#spark-fill)" />
      <polyline points={line} fill="none" stroke="#38e1ff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TradeDesk({ api }: TradeDeskProps) {
  const { state } = api;
  const { lang } = useI18n();
  const en = lang === 'en';
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [amountStr, setAmountStr] = useState('500');
  const [processingStep, setProcessingStep] = useState<number | null>(null);
  const [result, setResult] = useState<TradeResult | null>(null);
  useEscape(result !== null, () => setResult(null));

  const claimed = useMemo(
    () =>
      state.coupons
        .map((coupon) => ({ coupon, campaign: state.campaigns.find((c) => c.id === coupon.campaignId) }))
        .filter((x): x is { coupon: (typeof state.coupons)[number]; campaign: NonNullable<typeof x.campaign> } => Boolean(x.campaign)),
    [state.coupons, state.campaigns],
  );

  const usableList = claimed.filter(
    ({ coupon, campaign }) =>
      campaign.active &&
      campaign.expiry > Date.now() &&
      coupon.gasUsed < campaign.freeGasUses &&
      campaign.gasBudget > campaign.gasSpent,
  );

  const selectedId =
    state.tradeCouponId !== null && claimed.some((x) => x.campaign.id === state.tradeCouponId)
      ? state.tradeCouponId
      : (usableList[0]?.campaign.id ?? claimed[0]?.campaign.id ?? null);

  const campaign = selectedId !== null ? state.campaigns.find((c) => c.id === selectedId) : undefined;
  const coupon = selectedId !== null ? state.coupons.find((c) => c.campaignId === selectedId) : undefined;

  const amount = Number(amountStr);
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const fee = safeAmount * FEE_RATE;
  const rawRebate = campaign ? (fee * campaign.rebateBps) / 10_000 : 0;
  const budgetLeft = campaign ? Math.max(0, campaign.rebateBudget - campaign.rebateSpent) : 0;
  const capLeft = campaign && coupon ? Math.max(0, campaign.rebateCapPerUser - coupon.rebateEarned) : 0;
  const gasUsd = GAS_PER_USE_INJ * state.price;

  const expired = campaign ? campaign.expiry <= Date.now() : false;
  const exhausted = campaign && coupon ? coupon.gasUsed >= campaign.freeGasUses : false;
  const canUse = Boolean(
    campaign && coupon && campaign.active && !expired && !exhausted && campaign.gasBudget > campaign.gasSpent,
  );
  const rebate = canUse ? Math.min(rawRebate, budgetLeft, capLeft) : 0;
  const rebateCapped = canUse && rawRebate - rebate > 1e-9;
  const sellEnough = side === 'buy' || state.user.mockInj + 1e-6 >= safeAmount / state.price;
  const amountValid = safeAmount >= 10 && safeAmount <= 100_000;
  const canSubmit = canUse && amountValid && sellEnough && processingStep === null;

  const usdcTotal = side === 'buy' ? safeAmount + fee - rebate : safeAmount - fee + rebate;
  const mockQty = safeAmount / state.price;

  const disabledReason = !campaign || !coupon
    ? en ? 'Claim a pass first' : '先领一张体验券'
    : !campaign.active
      ? en ? 'Campaign paused — redemptions are off' : '活动已暂停，暂时不能核销'
      : expired
        ? en ? 'This pass has expired' : '这张券已过期'
        : exhausted
          ? en ? 'No free-gas uses left on this pass' : '这张券的免 Gas 次数用完了'
          : campaign.gasBudget <= campaign.gasSpent
            ? en ? 'The campaign gas pool is empty' : '活动 Gas 预算已用完'
            : !amountValid
              ? en ? 'Trade size must be between $10 and $100,000' : '单笔金额需在 $10 – $100,000 之间'
              : !sellEnough
                ? en ? 'Not enough demo INJ holdings' : '演示 INJ 持仓不足'
                : '';

  const handleConfirm = () => {
    if (!campaign || !canSubmit) return;
    setProcessingStep(0);
    window.setTimeout(() => setProcessingStep(1), 520);
    window.setTimeout(() => setProcessingStep(2), 1080);
    window.setTimeout(() => {
      const res = api.trade({ campaignId: campaign.id, side, amount: safeAmount });
      setProcessingStep(null);
      if (res.ok) {
        setResult(res.result);
        api.pushToast({
          tone: 'success',
          title: en ? 'Pass redeemed' : '用券成功',
          message: en
            ? `Rebate +${fmtUsd(res.result.rebate)} credited · gas sponsored`
            : `返现 +${fmtUsd(res.result.rebate)} 已到账 · 本次免 Gas`,
        });
      } else {
        api.pushToast({ tone: 'warn', title: en ? 'Trade failed' : '交易未完成', message: res.error });
      }
    }, 1680);
  };

  const handleCopy = async (text: string) => {
    const ok = await copyText(text);
    api.pushToast({
      tone: ok ? 'success' : 'warn',
      title: ok ? (en ? 'Copied' : '已复制') : en ? 'Copy failed' : '复制失败',
      message: ok ? text : en ? 'Please copy manually' : '请手动复制',
    });
  };

  if (claimed.length === 0) {
    return (
      <div className="page">
        <div className="page-head">
          <div>
            <span className="kicker">TRY IT OUT</span>
            <h1 className="page-title">{en ? 'Trading Desk' : '体验交易台'}</h1>
            <p className="page-sub">
              {en
                ? 'Use a pass for a simulated trade: gas is covered by the campaign budget, and fees are rebated by the pass.'
                : '用券完成一笔模拟交易：Gas 由活动预算代付，手续费按券返现。'}
            </p>
          </div>
        </div>
        <div className="empty-state">
          <span className="empty-state__icon">
            <Ticket size={26} />
          </span>
          <h2>{en ? "You don't have a pass yet" : '你还没有体验券'}</h2>
          <p>
            {en
              ? 'Claim one in the Claim Center, then come back to make your first trade with it. Claiming is free — no INJ needed.'
              : '先去领券中心领一张，再回来用券完成第一笔交易。领券免费，不需要持有 INJ。'}
          </p>
          <button className="btn btn-primary" onClick={() => api.setView('claim')}>
            <Ticket size={16} />
            {en ? 'Go to Claim Center' : '去领券中心'}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="kicker">TRY IT OUT</span>
          <h1 className="page-title">{en ? 'Trading Desk' : '体验交易台'}</h1>
          <p className="page-sub">
            {en
              ? 'Use a pass for a simulated trade: gas is covered by the campaign budget, and fees are rebated by the pass.'
              : '用券完成一笔模拟交易：Gas 由活动预算代付，手续费按券返现。'}
          </p>
        </div>
        <div className="desk-balance">
          <div>
            <em>{en ? 'USDC balance' : 'USDC 余额'}</em>
            <b>{fmtUsd(state.user.usdc)}</b>
          </div>
          <div>
            <em>{en ? 'Demo INJ holdings' : '演示 INJ 持仓'}</em>
            <b>{fmtNum(state.user.mockInj, 4)}</b>
          </div>
          <div>
            <em>{en ? 'Total rebates' : '累计返现'}</em>
            <b className="text-amber">{fmtUsd(state.user.totalRebate)}</b>
          </div>
        </div>
      </div>

      <div className="trade-grid">
        {/* ------------------------------- Left ------------------------------ */}
        <div className="trade-main">
          <div className="panel trade-panel">
            <div className="market-head">
              <div className="market-id">
                <span className="market-icon">
                  <Zap size={18} />
                </span>
                <div>
                  <strong>INJ / USDC</strong>
                  <span>{en ? 'Simulated market · demo price' : '模拟盘 · 演示价格'}</span>
                </div>
              </div>
              <div className="market-price">
                <div>
                  <b>${state.price.toFixed(2)}</b>
                  <span className="market-change">+2.4%</span>
                </div>
                <Sparkline values={PRICE_SERIES} />
              </div>
            </div>

            <div className="side-toggle" role="tablist" aria-label={en ? 'Trade side' : '买卖方向'}>
              <button
                className={side === 'buy' ? 'is-active is-buy' : ''}
                onClick={() => setSide('buy')}
                role="tab"
                aria-selected={side === 'buy'}
              >
                {en ? 'Buy INJ' : '买入 INJ'}
              </button>
              <button
                className={side === 'sell' ? 'is-active is-sell' : ''}
                onClick={() => setSide('sell')}
                role="tab"
                aria-selected={side === 'sell'}
              >
                {en ? 'Sell INJ' : '卖出 INJ'}
              </button>
            </div>

            <div className="amount-field">
              <label htmlFor="trade-amount">{en ? 'Trade amount' : '交易金额'}</label>
              <div className="amount-input">
                <span>$</span>
                <input
                  id="trade-amount"
                  inputMode="decimal"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value.replace(/[^\d.]/g, ''))}
                  placeholder="0.00"
                />
                <em>USDC</em>
              </div>
              <div className="quick-chips">
                {[100, 500, 1000, 2000].map((v) => (
                  <button key={v} onClick={() => setAmountStr(String(v))}>
                    ${v.toLocaleString('en-US')}
                  </button>
                ))}
                <span className="amount-hint">
                  {side === 'buy' ? (en ? 'You receive' : '预计得到') : en ? 'You sell' : '预计卖出'}{' '}
                  <b>{fmtNum(mockQty, 4)}</b> INJ
                </span>
              </div>
            </div>

            <div className="coupon-picker">
              <div className="coupon-picker__head">
                <span>{en ? 'Use a pass' : '使用体验券'}</span>
                <em>{en ? 'Each redemption uses 1 free gas + pays a fee rebate' : '每次核销 1 次免 Gas + 手续费返现'}</em>
              </div>
              <div className="coupon-options">
                {claimed.map(({ coupon: cp, campaign: c }) => {
                  const left = Math.max(0, c.freeGasUses - cp.gasUsed);
                  const usable = c.active && c.expiry > Date.now() && left > 0 && c.gasBudget > c.gasSpent;
                  const active = c.id === selectedId;
                  return (
                    <button
                      key={c.id}
                      className={`coupon-option ${active ? 'is-active' : ''} ${usable ? '' : 'is-dead'}`}
                      onClick={() => api.setTradeCoupon(c.id)}
                    >
                      <span className={`coupon-option__dot dot--${c.theme}`} />
                      <span className="coupon-option__name">
                        <b>{loc(lang, c.name, c.nameEn)}</b>
                        <em>
                          {usable
                            ? en
                              ? `${left} free gas left · ${c.rebateBps / 100}% rebate`
                              : `剩 ${left} 次免 Gas · 返现 ${c.rebateBps / 100}%`
                            : left === 0
                              ? en
                                ? 'No uses left'
                                : '次数已用完'
                              : en
                                ? 'Unavailable'
                                : '暂不可用'}
                        </em>
                      </span>
                      <span className="coupon-option__radio">{active && <Check size={13} />}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="breakdown">
              <div className="bd-row">
                <span>{en ? 'Trade amount' : '交易金额'}</span>
                <b>{fmtUsd(safeAmount)}</b>
              </div>
              <div className="bd-row">
                <span>
                  {en ? 'Trading fee' : '交易手续费'} <em>({FEE_BPS / 100}%)</em>
                </span>
                <b className="text-red">−{fmtUsd(fee)}</b>
              </div>
              <div className="bd-row">
                <span>
                  {en ? 'Gas fee' : 'Gas 费'} <em>(≈{GAS_PER_USE_INJ.toFixed(7)} INJ)</em>
                </span>
                {canUse ? (
                  <b className="bd-gas">
                    <s>{fmtUsd(gasUsd, 4)}</s>
                    <i>{en ? 'covered by pass' : '券抵扣'}</i>
                  </b>
                ) : (
                  <b className="text-red">−{fmtUsd(gasUsd, 4)}</b>
                )}
              </div>
              <div className="bd-row">
                <span>
                  {en ? 'Fee rebate' : '手续费返现'} <em>({campaign ? campaign.rebateBps / 100 : 0}%)</em>
                </span>
                <b className={canUse ? 'text-amber' : 'text-muted'}>
                  {canUse ? `+${fmtUsd(rebate)}` : '—'}
                </b>
              </div>
              {rebateCapped && (
                <div className="bd-note">
                  <Info size={13} />
                  {en
                    ? `Rebate hit the ${campaign && coupon && capLeft < budgetLeft ? 'per-user cap' : 'campaign budget cap'}; the excess is not rebated.`
                    : `返现已触达${campaign && coupon && capLeft < budgetLeft ? '单人上限' : '活动预算上限'}，超出部分不再返现`}
                </div>
              )}
              <div className="bd-total">
                <span>{side === 'buy' ? (en ? 'Total paid' : '实付') : en ? 'You receive' : '到手'}</span>
                <b>{fmtUsd(usdcTotal)}</b>
              </div>
            </div>

            <button className="btn btn-primary btn-block btn-lg" disabled={!canSubmit} onClick={handleConfirm}>
              {processingStep !== null ? <Loader2 size={17} className="spin" /> : <Sparkles size={17} />}
              {processingStep !== null
                ? en
                  ? 'Confirming…'
                  : '正在上链…'
                : !canUse
                  ? en
                    ? 'Pass unavailable'
                    : '当前券不可用'
                  : side === 'buy'
                    ? en
                      ? 'Confirm buy · gas-free'
                      : '确认买入 · 用券免 Gas'
                    : en
                      ? 'Confirm sell · gas-free'
                      : '确认卖出 · 用券免 Gas'}
            </button>
            {disabledReason && <p className="form-hint form-hint--warn">{disabledReason}</p>}
            {!disabledReason && (
              <p className="form-hint">
                <Info size={13} />{' '}
                {en
                  ? '0.20% is the flat demo market fee; rebates come from the campaign budget, not protocol fees.'
                  : '0.20% 为演示市场统一费率；返现来自活动预算，不从协议费里出。'}
              </p>
            )}
          </div>
        </div>

        {/* ------------------------------- Right ----------------------------- */}
        <aside className="trade-side">
          {campaign && coupon && (
            <div className="panel preview-panel">
              <div className="panel-head">
                <span className="panel-kicker">{en ? 'SELECTED PASS' : '本次用券'}</span>
                <span className={`status-pill ${canUse ? 'is-ok' : 'is-warn'}`}>
                  {canUse ? (en ? 'Active' : '可用') : en ? 'Unavailable' : '不可用'}
                </span>
              </div>
              <CouponCard campaign={campaign} coupon={coupon} mode="compact" />
              <div className="preview-stats">
                <div>
                  <span>{en ? 'Free gas' : '本次免 Gas'}</span>
                  <b className={canUse ? 'text-cyan' : ''}>{canUse ? (en ? '1 use' : '1 次') : '—'}</b>
                </div>
                <div>
                  <span>{en ? 'Rebate' : '本次返现'}</span>
                  <b className={canUse ? 'text-amber' : ''}>{canUse ? `+${fmtUsd(rebate)}` : '—'}</b>
                </div>
                <div>
                  <span>{en ? 'Uses left' : '券剩余'}</span>
                  <b>
                    {Math.max(0, campaign.freeGasUses - coupon.gasUsed - (canUse ? 1 : 0))} {en ? 'uses' : '次'}
                  </b>
                </div>
              </div>
            </div>
          )}

          <div className="panel flow-panel">
            <div className="panel-head">
              <span className="panel-kicker">{en ? 'ON-CHAIN SETTLEMENT' : '链上结算流程'}</span>
            </div>
            <ol className="flow-list">
              <li>
                <span className="flow-icon">
                  <PenLine size={15} />
                </span>
                <div>
                  <b>{en ? 'User signs one pass intent' : '用户签一张用券意图'}</b>
                  <em>
                    {en
                      ? 'EIP-712 signature locks the amount, fee and max gas reimbursement'
                      : 'EIP-712 签名，锁定金额、手续费与 Gas 报销上限'}
                  </em>
                </div>
              </li>
              <li>
                <span className="flow-icon">
                  <Send size={15} />
                </span>
                <div>
                  <b>{en ? 'Relayer submits the trade' : '中继器提交交易'}</b>
                  <em>
                    {en
                      ? 'Pays gas upfront and is reimbursed for actual usage from the campaign gas pool'
                      : '代付 Gas，从活动 Gas 池按实际用量报销'}
                  </em>
                </div>
              </li>
              <li>
                <span className="flow-icon">
                  <Coins size={15} />
                </span>
                <div>
                  <b>{en ? 'Contract redeems and rebates' : '合约核销并返现'}</b>
                  <em>
                    {en
                      ? 'Burns 1 free-gas use and sends USDC proportional to the fee'
                      : '扣 1 次免 Gas，按手续费比例把 USDC 打给你'}
                  </em>
                </div>
              </li>
            </ol>
          </div>

          <div className="panel wallet-mini">
            <div className="panel-head">
              <span className="panel-kicker">{en ? 'MY ASSETS' : '我的资产'}</span>
              <Wallet size={15} />
            </div>
            <div className="wallet-mini__row">
              <span>{en ? 'USDC balance' : 'USDC 余额'}</span>
              <b>{fmtUsd(state.user.usdc)}</b>
            </div>
            <div className="wallet-mini__row">
              <span>{en ? 'Demo INJ holdings' : '演示 INJ 持仓'}</span>
              <b>{fmtNum(state.user.mockInj, 4)} INJ</b>
            </div>
            <div className="wallet-mini__row">
              <span>{en ? 'Total rebates' : '累计返现'}</span>
              <b className="text-amber">{fmtUsd(state.user.totalRebate)}</b>
            </div>
            <div className="wallet-mini__row">
              <span>{en ? 'Free gas uses' : '已免 Gas 次数'}</span>
              <b className="text-cyan">
                {state.user.totalGasSaved} {en ? 'uses' : '次'}
              </b>
            </div>
          </div>
        </aside>
      </div>

      {/* ------------------------------ Modals ------------------------------ */}
      <AnimatePresence>
        {processingStep !== null && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="modal modal--process"
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
            >
              <div className="process-orb">
                <Loader2 size={28} className="spin" />
              </div>
              <h3>{en ? 'Redeeming your pass' : '正在用券结算'}</h3>
              <p className="modal-sub">
                {en ? "Don't close this page — the trade is being confirmed on-chain." : '不要关闭页面，交易正在上链。'}
              </p>
              <ul className="process-steps">
                {PROCESS_STEPS[lang].map((label, i) => {
                  const stateClass = i < processingStep ? 'is-done' : i === processingStep ? 'is-active' : '';
                  return (
                    <li key={label} className={stateClass}>
                      <span className="process-step__dot">
                        {i < processingStep ? <Check size={13} /> : i === processingStep ? <Loader2 size={13} className="spin" /> : i + 1}
                      </span>
                      {label}
                    </li>
                  );
                })}
              </ul>
            </motion.div>
          </motion.div>
        )}

        {result && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setResult(null)}
          >
            <motion.div
              className="modal modal--success"
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button className="modal-close" onClick={() => setResult(null)} aria-label={en ? 'Close' : '关闭'}>
                <X size={16} />
              </button>
              <div className="success-burst" aria-hidden="true">
                <span className="spark s1" />
                <span className="spark s2" />
                <span className="spark s3" />
                <span className="spark s4" />
                <span className="spark s5" />
                <span className="spark s6" />
                <span className="success-check">
                  <Check size={30} strokeWidth={3} />
                </span>
              </div>
              <h3>{en ? 'Pass redeemed' : '用券成功'}</h3>
              <p className="modal-sub">
                {en
                  ? `Completed a ${fmtUsd(result.amount)} ${result.side === 'buy' ? 'buy' : 'sell'} trade on "${loc(lang, result.campaignName, result.campaignNameEn)}"`
                  : `在「${result.campaignName}」完成一笔 ${fmtUsd(result.amount)} ${result.side === 'buy' ? '买入' : '卖出'}交易`}
              </p>

              <div className="result-grid">
                <div className="result-cell result-cell--amber">
                  <em>{en ? 'Fee rebate' : '手续费返现'}</em>
                  <b>+{fmtUsd(result.rebate)}</b>
                  <span>{en ? 'Credited in USDC' : '已到账 USDC'}</span>
                </div>
                <div className="result-cell result-cell--cyan">
                  <em>{en ? 'Gas sponsored' : 'Gas 已代付'}</em>
                  <b>{result.gasCostInj.toFixed(7)} INJ</b>
                  <span>
                    ≈ {fmtUsd(result.gasCostUsd, 4)} · {en ? 'reimbursed from campaign budget' : '活动预算报销'}
                  </span>
                </div>
                <div className="result-cell">
                  <em>{result.side === 'buy' ? (en ? 'Total paid' : '实付') : en ? 'You receive' : '到手'}</em>
                  <b>{fmtUsd(Math.abs(result.usdcDelta))}</b>
                  <span>
                    {result.side === 'buy' ? (en ? 'USDC debited' : 'USDC 已扣款') : en ? 'USDC credited' : 'USDC 已入账'}
                  </span>
                </div>
                <div className="result-cell">
                  <em>{en ? 'Free gas left' : '券剩余免 Gas'}</em>
                  <b>
                    {result.remainingUses} {en ? 'uses' : '次'}
                  </b>
                  <span>
                    {result.exhausted
                      ? en
                        ? 'This pass is used up'
                        : '这张券已用完'
                      : en
                        ? `${result.gasUsed} of ${result.freeGasUses} uses redeemed`
                        : `已核销 ${result.gasUsed} / ${result.freeGasUses} 次`}
                  </span>
                </div>
              </div>

              <div className="tx-row">
                <div>
                  <em>{en ? 'Tx hash' : '交易哈希'}</em>
                  <b>{shortHash(result.txHash)}</b>
                </div>
                <button
                  className="icon-btn"
                  onClick={() => handleCopy(result.txHash)}
                  aria-label={en ? 'Copy transaction hash' : '复制交易哈希'}
                >
                  <Copy size={14} />
                </button>
                <span className="tx-row__block">
                  {en ? 'Block' : '区块'} #{result.block.toLocaleString('en-US')}
                </span>
              </div>

              <div className="modal-actions">
                <button className="btn btn-ghost" onClick={() => setResult(null)}>
                  <ArrowDownUp size={15} />
                  {en ? 'Trade again' : '再来一笔'}
                </button>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setResult(null);
                    api.setView('sponsor');
                  }}
                >
                  {en ? 'Sponsor console' : '看活动后台'}
                  <ArrowRight size={15} />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
