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
import { loc, useI18n, type MessageKey } from '../lib/i18n';
import { useEscape } from '../lib/useEscape';
import { CouponCard } from './CouponCard';

interface TradeDeskProps {
  api: SparkPassApi;
}

const PROCESS_STEPS: MessageKey[] = ['trade.step1', 'trade.step2', 'trade.step3'];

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
  const { lang, t } = useI18n();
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
    ? t('trade.disabledClaim')
    : !campaign.active
      ? t('trade.disabledPaused')
      : expired
        ? t('trade.disabledExpired')
        : exhausted
          ? t('trade.disabledExhausted')
          : campaign.gasBudget <= campaign.gasSpent
            ? t('trade.disabledGasPool')
            : !amountValid
              ? t('trade.disabledAmount')
              : !sellEnough
                ? t('trade.disabledInj')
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
          title: t('trade.toastOk'),
          message: t('trade.toastOkMsg', { usd: fmtUsd(res.result.rebate) }),
        });
      } else {
        api.pushToast({ tone: 'warn', title: t('trade.toastFail'), message: res.error });
      }
    }, 1680);
  };

  const handleCopy = async (text: string) => {
    const ok = await copyText(text);
    api.pushToast({
      tone: ok ? 'success' : 'warn',
      title: ok ? t('trade.copied') : t('trade.copyFailed'),
      message: ok ? text : t('trade.copyManual'),
    });
  };

  if (claimed.length === 0) {
    return (
      <div className="page">
        <div className="page-head">
          <div>
            <span className="kicker">TRY IT OUT</span>
            <h1 className="page-title">{t('trade.title')}</h1>
            <p className="page-sub">{t('trade.sub')}</p>
          </div>
        </div>
        <div className="empty-state">
          <span className="empty-state__icon">
            <Ticket size={26} />
          </span>
          <h2>{t('trade.emptyTitle')}</h2>
          <p>{t('trade.emptyText')}</p>
          <button className="btn btn-primary" onClick={() => api.setView('claim')}>
            <Ticket size={16} />
            {t('trade.goClaim')}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    );
  }

  const resultName = result ? loc(lang, result.campaignName, result.campaignNameI18n) : '';

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="kicker">TRY IT OUT</span>
          <h1 className="page-title">{t('trade.title')}</h1>
          <p className="page-sub">{t('trade.sub')}</p>
        </div>
        <div className="desk-balance">
          <div>
            <em>{t('trade.usdcBalance')}</em>
            <b>{fmtUsd(state.user.usdc)}</b>
          </div>
          <div>
            <em>{t('trade.injHoldings')}</em>
            <b>{fmtNum(state.user.mockInj, 4)}</b>
          </div>
          <div>
            <em>{t('trade.totalRebates')}</em>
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
                  <span>{t('trade.marketSub')}</span>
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

            <div className="side-toggle" role="tablist" aria-label={t('trade.sideAria')}>
              <button
                className={side === 'buy' ? 'is-active is-buy' : ''}
                onClick={() => setSide('buy')}
                role="tab"
                aria-selected={side === 'buy'}
              >
                {t('trade.buy')}
              </button>
              <button
                className={side === 'sell' ? 'is-active is-sell' : ''}
                onClick={() => setSide('sell')}
                role="tab"
                aria-selected={side === 'sell'}
              >
                {t('trade.sell')}
              </button>
            </div>

            <div className="amount-field">
              <label htmlFor="trade-amount">{t('trade.amount')}</label>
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
                  {side === 'buy' ? t('trade.receive') : t('trade.sellQty')} <b>{fmtNum(mockQty, 4)}</b> INJ
                </span>
              </div>
            </div>

            <div className="coupon-picker">
              <div className="coupon-picker__head">
                <span>{t('trade.usePass')}</span>
                <em>{t('trade.passHint')}</em>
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
                        <b>{loc(lang, c.name, c.nameI18n)}</b>
                        <em>
                          {usable
                            ? t('trade.optionUsable', { n: left, r: c.rebateBps / 100 })
                            : left === 0
                              ? t('trade.noUses')
                              : t('trade.unavailable')}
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
                <span>{t('trade.tradeAmount')}</span>
                <b>{fmtUsd(safeAmount)}</b>
              </div>
              <div className="bd-row">
                <span>
                  {t('trade.tradingFee')} <em>({FEE_BPS / 100}%)</em>
                </span>
                <b className="text-red">−{fmtUsd(fee)}</b>
              </div>
              <div className="bd-row">
                <span>
                  {t('trade.gasFee')} <em>(≈{GAS_PER_USE_INJ.toFixed(7)} INJ)</em>
                </span>
                {canUse ? (
                  <b className="bd-gas">
                    <s>{fmtUsd(gasUsd, 4)}</s>
                    <i>{t('trade.coveredByPass')}</i>
                  </b>
                ) : (
                  <b className="text-red">−{fmtUsd(gasUsd, 4)}</b>
                )}
              </div>
              <div className="bd-row">
                <span>
                  {t('trade.feeRebate')} <em>({campaign ? campaign.rebateBps / 100 : 0}%)</em>
                </span>
                <b className={canUse ? 'text-amber' : 'text-muted'}>
                  {canUse ? `+${fmtUsd(rebate)}` : '—'}
                </b>
              </div>
              {rebateCapped && (
                <div className="bd-note">
                  <Info size={13} />
                  {campaign && coupon && capLeft < budgetLeft ? t('trade.capNoteUser') : t('trade.capNoteCampaign')}
                </div>
              )}
              <div className="bd-total">
                <span>{side === 'buy' ? t('trade.totalPaid') : t('trade.youReceive')}</span>
                <b>{fmtUsd(usdcTotal)}</b>
              </div>
            </div>

            <button className="btn btn-primary btn-block btn-lg" disabled={!canSubmit} onClick={handleConfirm}>
              {processingStep !== null ? <Loader2 size={17} className="spin" /> : <Sparkles size={17} />}
              {processingStep !== null
                ? t('trade.confirming')
                : !canUse
                  ? t('trade.passUnavailable')
                  : side === 'buy'
                    ? t('trade.confirmBuy')
                    : t('trade.confirmSell')}
            </button>
            {disabledReason && <p className="form-hint form-hint--warn">{disabledReason}</p>}
            {!disabledReason && (
              <p className="form-hint">
                <Info size={13} /> {t('trade.feeHint')}
              </p>
            )}
          </div>
        </div>

        {/* ------------------------------- Right ----------------------------- */}
        <aside className="trade-side">
          {campaign && coupon && (
            <div className="panel preview-panel">
              <div className="panel-head">
                <span className="panel-kicker">{t('trade.selectedPass')}</span>
                <span className={`status-pill ${canUse ? 'is-ok' : 'is-warn'}`}>
                  {canUse ? t('trade.active') : t('trade.inactive')}
                </span>
              </div>
              <CouponCard campaign={campaign} coupon={coupon} mode="compact" />
              <div className="preview-stats">
                <div>
                  <span>{t('trade.freeGas')}</span>
                  <b className={canUse ? 'text-cyan' : ''}>{canUse ? t('trade.oneUse') : '—'}</b>
                </div>
                <div>
                  <span>{t('trade.rebate')}</span>
                  <b className={canUse ? 'text-amber' : ''}>{canUse ? `+${fmtUsd(rebate)}` : '—'}</b>
                </div>
                <div>
                  <span>{t('trade.usesLeft')}</span>
                  <b>
                    {t('trade.usesCount', {
                      n: Math.max(0, campaign.freeGasUses - coupon.gasUsed - (canUse ? 1 : 0)),
                    })}
                  </b>
                </div>
              </div>
            </div>
          )}

          <div className="panel flow-panel">
            <div className="panel-head">
              <span className="panel-kicker">{t('trade.flowKicker')}</span>
            </div>
            <ol className="flow-list">
              <li>
                <span className="flow-icon">
                  <PenLine size={15} />
                </span>
                <div>
                  <b>{t('trade.flow1t')}</b>
                  <em>{t('trade.flow1d')}</em>
                </div>
              </li>
              <li>
                <span className="flow-icon">
                  <Send size={15} />
                </span>
                <div>
                  <b>{t('trade.flow2t')}</b>
                  <em>{t('trade.flow2d')}</em>
                </div>
              </li>
              <li>
                <span className="flow-icon">
                  <Coins size={15} />
                </span>
                <div>
                  <b>{t('trade.flow3t')}</b>
                  <em>{t('trade.flow3d')}</em>
                </div>
              </li>
            </ol>
          </div>

          <div className="panel wallet-mini">
            <div className="panel-head">
              <span className="panel-kicker">{t('trade.myAssets')}</span>
              <Wallet size={15} />
            </div>
            <div className="wallet-mini__row">
              <span>{t('trade.usdcBalance')}</span>
              <b>{fmtUsd(state.user.usdc)}</b>
            </div>
            <div className="wallet-mini__row">
              <span>{t('trade.injHoldings')}</span>
              <b>{fmtNum(state.user.mockInj, 4)} INJ</b>
            </div>
            <div className="wallet-mini__row">
              <span>{t('trade.totalRebates')}</span>
              <b className="text-amber">{fmtUsd(state.user.totalRebate)}</b>
            </div>
            <div className="wallet-mini__row">
              <span>{t('trade.freeGasUses')}</span>
              <b className="text-cyan">{t('trade.usesCount', { n: state.user.totalGasSaved })}</b>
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
              <h3>{t('trade.processingTitle')}</h3>
              <p className="modal-sub">{t('trade.processingSub')}</p>
              <ul className="process-steps">
                {PROCESS_STEPS.map((key, i) => {
                  const stateClass = i < processingStep ? 'is-done' : i === processingStep ? 'is-active' : '';
                  return (
                    <li key={key} className={stateClass}>
                      <span className="process-step__dot">
                        {i < processingStep ? <Check size={13} /> : i === processingStep ? <Loader2 size={13} className="spin" /> : i + 1}
                      </span>
                      {t(key)}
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
              <button className="modal-close" onClick={() => setResult(null)} aria-label={t('trade.close')}>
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
              <h3>{t('trade.successTitle')}</h3>
              <p className="modal-sub">
                {t(result.side === 'buy' ? 'trade.successSubBuy' : 'trade.successSubSell', {
                  name: resultName,
                  amount: fmtUsd(result.amount),
                })}
              </p>

              <div className="result-grid">
                <div className="result-cell result-cell--amber">
                  <em>{t('trade.resultRebate')}</em>
                  <b>+{fmtUsd(result.rebate)}</b>
                  <span>{t('trade.creditedUsdc')}</span>
                </div>
                <div className="result-cell result-cell--cyan">
                  <em>{t('trade.resultGas')}</em>
                  <b>{result.gasCostInj.toFixed(7)} INJ</b>
                  <span>{t('trade.resultGasSub', { usd: fmtUsd(result.gasCostUsd, 4) })}</span>
                </div>
                <div className="result-cell">
                  <em>{result.side === 'buy' ? t('trade.totalPaid') : t('trade.youReceive')}</em>
                  <b>{fmtUsd(Math.abs(result.usdcDelta))}</b>
                  <span>{result.side === 'buy' ? t('trade.usdcDebited') : t('trade.usdcCredited')}</span>
                </div>
                <div className="result-cell">
                  <em>{t('trade.resultRemaining')}</em>
                  <b>{t('trade.resultRemainingCount', { n: result.remainingUses })}</b>
                  <span>
                    {result.exhausted
                      ? t('trade.passUsedUp')
                      : t('trade.redeemedCount', { used: result.gasUsed, total: result.freeGasUses })}
                  </span>
                </div>
              </div>

              <div className="tx-row">
                <div>
                  <em>{t('trade.txHash')}</em>
                  <b>{shortHash(result.txHash)}</b>
                </div>
                <button
                  className="icon-btn"
                  onClick={() => handleCopy(result.txHash)}
                  aria-label={t('trade.copyHash')}
                >
                  <Copy size={14} />
                </button>
                <span className="tx-row__block">
                  {t('trade.block')} #{result.block.toLocaleString('en-US')}
                </span>
              </div>

              <div className="modal-actions">
                <button className="btn btn-ghost" onClick={() => setResult(null)}>
                  <ArrowDownUp size={15} />
                  {t('trade.tradeAgain')}
                </button>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setResult(null);
                    api.setView('sponsor');
                  }}
                >
                  {t('trade.sponsorConsole')}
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
