import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Coins,
  Fuel,
  Link2,
  Pause,
  Play,
  Plus,
  Ticket,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import type { CouponTheme, EventType } from '../lib/types';
import type { SparkPassApi } from '../lib/useSparkPass';
import { copyText, fmtInj, fmtNum, fmtUsd, pct, shortHash, timeLeft } from '../lib/format';
import { loc, useI18n, type MessageKey } from '../lib/i18n';
import { useEscape } from '../lib/useEscape';

interface SponsorDashboardProps {
  api: SparkPassApi;
}

const EVENT_META: Record<EventType, { labelKey: MessageKey; tone: string }> = {
  campaign: { labelKey: 'sponsor.evtCampaign', tone: 'blue' },
  claim: { labelKey: 'sponsor.evtClaim', tone: 'cyan' },
  trade: { labelKey: 'sponsor.evtTrade', tone: 'violet' },
  rebate: { labelKey: 'sponsor.evtRebate', tone: 'amber' },
  gas: { labelKey: 'sponsor.evtGas', tone: 'green' },
  fund: { labelKey: 'sponsor.evtBudget', tone: 'blue' },
  pause: { labelKey: 'sponsor.evtStatus', tone: 'muted' },
};

interface FormState {
  name: string;
  partner: string;
  description: string;
  freeGasUses: string;
  rebatePercent: string;
  rebateCapPerUser: string;
  claimLimit: string;
  expiryDays: string;
  gasBudget: string;
  rebateBudget: string;
  theme: CouponTheme;
}

const EMPTY_FORM: FormState = {
  name: '',
  partner: '',
  description: '',
  freeGasUses: '2',
  rebatePercent: '25',
  rebateCapPerUser: '3',
  claimLimit: '200',
  expiryDays: '7',
  gasBudget: '0.02',
  rebateBudget: '200',
  theme: 'cyan',
};

export function SponsorDashboard({ api }: SponsorDashboardProps) {
  const { state } = api;
  const { lang, t } = useI18n();
  const [selectedId, setSelectedId] = useState<number>(state.campaigns[0]?.id ?? 1);
  const [showNew, setShowNew] = useState(false);
  useEscape(showNew, () => setShowNew(false));
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [creating, setCreating] = useState(false);

  const campaign = state.campaigns.find((c) => c.id === selectedId) ?? state.campaigns[0];

  const recentEvents = useMemo(
    () => state.events.filter((e) => e.campaignId === campaign?.id).slice(0, 5),
    [state.events, campaign?.id],
  );

  if (!campaign) return null;

  const claimRate = campaign.claimLimit > 0 ? (campaign.claimedCount / campaign.claimLimit) * 100 : 0;
  const useRate = campaign.claimedCount > 0 ? (campaign.usedCount / campaign.claimedCount) * 100 : 0;
  const rebatePct = campaign.rebateBudget > 0 ? (campaign.rebateSpent / campaign.rebateBudget) * 100 : 0;
  const gasPct = campaign.gasBudget > 0 ? (campaign.gasSpent / campaign.gasBudget) * 100 : 0;
  const rebateLeft = Math.max(0, campaign.rebateBudget - campaign.rebateSpent);
  const gasLeft = Math.max(0, campaign.gasBudget - campaign.gasSpent);
  const gasUsd = campaign.gasSpent * state.price;
  const maxDaily = Math.max(1, ...campaign.dailyClaims, ...campaign.dailyUses);
  const hasChartData = campaign.dailyClaims.some((v) => v > 0) || campaign.dailyUses.some((v) => v > 0);
  const days = t('sponsor.days').split('|');

  const setField = (key: keyof FormState, value: string | CouponTheme) => {
    setForm((f) => ({ ...f, [key]: value }));
    setFormError('');
  };

  const handleCreate = () => {
    if (creating) return;
    setCreating(true);
    const res = api.createCampaign({
      name: form.name,
      partner: form.partner,
      description: form.description,
      freeGasUses: Number(form.freeGasUses),
      rebatePercent: Number(form.rebatePercent),
      rebateCapPerUser: Number(form.rebateCapPerUser),
      claimLimit: Number(form.claimLimit),
      expiryDays: Number(form.expiryDays),
      gasBudget: Number(form.gasBudget),
      rebateBudget: Number(form.rebateBudget),
      theme: form.theme,
    });
    window.setTimeout(() => {
      setCreating(false);
      if (res.ok) {
        setSelectedId(res.campaign.id);
        setShowNew(false);
        setForm(EMPTY_FORM);
        setFormError('');
        api.pushToast({
          tone: 'success',
          title: t('sponsor.toastPublished'),
          message: t('sponsor.toastPublishedMsg', { name: res.campaign.name }),
        });
      } else {
        setFormError(res.error ?? t('sponsor.toastCreateFailed'));
      }
    }, 620);
  };

  const handleToggle = () => {
    const res = api.toggleCampaign(campaign.id);
    if (res.ok) {
      api.pushToast({
        tone: 'info',
        title: campaign.active ? t('sponsor.toastPaused') : t('sponsor.toastResumed'),
        message: campaign.active ? t('sponsor.toastPausedMsg') : t('sponsor.toastResumedMsg'),
      });
    }
  };

  const handleTopUp = (inj: number, usdc: number) => {
    const res = api.topUp(campaign.id, inj, usdc);
    if (res.ok) {
      api.pushToast({
        tone: 'success',
        title: t('sponsor.toastTopUp'),
        message:
          inj > 0
            ? t('sponsor.toastTopUpGas', { n: inj })
            : t('sponsor.toastTopUpRebate', { n: usdc }),
      });
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyText(`https://sparkpass.demo/c/${campaign.id}`);
    api.pushToast({
      tone: ok ? 'success' : 'warn',
      title: ok ? t('sponsor.toastLinkCopied') : t('sponsor.toastCopyFailed'),
      message: `sparkpass.demo/c/${campaign.id}`,
    });
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="kicker">SPONSOR CONSOLE</span>
          <h1 className="page-title">{t('sponsor.title')}</h1>
          <p className="page-sub">{t('sponsor.sub')}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowNew(true)}>
          <Plus size={16} />
          {t('sponsor.newCampaign')}
        </button>
      </div>

      <div className="campaign-tabs">
        {state.campaigns.map((c) => (
          <button
            key={c.id}
            className={`campaign-tab ${c.id === campaign.id ? 'is-active' : ''}`}
            onClick={() => setSelectedId(c.id)}
          >
            <i className={`dot dot--${c.theme}`} />
            <span>
              <b>{loc(lang, c.name, c.nameI18n)}</b>
              <em>{c.partner}</em>
            </span>
            {!c.active && <span className="campaign-tab__paused">{t('sponsor.paused')}</span>}
          </button>
        ))}
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-icon kpi-icon--blue">
            <Ticket size={17} />
          </span>
          <em>{t('sponsor.claimed')}</em>
          <b>{fmtNum(campaign.claimedCount)}</b>
          <span className="kpi-sub">
            {t('sponsor.claimedSub', { issued: fmtNum(campaign.claimLimit), rate: claimRate.toFixed(0) })}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-icon kpi-icon--violet">
            <CheckCircle2 size={17} />
          </span>
          <em>{t('sponsor.redeemed')}</em>
          <b>{t('sponsor.redeemedCount', { n: fmtNum(campaign.usedCount) })}</b>
          <span className="kpi-sub">{t('sponsor.redeemedSub', { rate: useRate.toFixed(0) })}</span>
        </div>
        <div className="kpi-card kpi-card--amber">
          <span className="kpi-icon kpi-icon--amber">
            <Coins size={17} />
          </span>
          <em>{t('sponsor.rebateSpend')}</em>
          <b>{fmtUsd(campaign.rebateSpent)}</b>
          <span className="kpi-sub">{t('sponsor.rebateSub', { left: fmtUsd(rebateLeft) })}</span>
        </div>
        <div className="kpi-card kpi-card--cyan">
          <span className="kpi-icon kpi-icon--cyan">
            <Fuel size={17} />
          </span>
          <em>{t('sponsor.gasSponsored')}</em>
          <b>{t('sponsor.gasCount', { n: fmtNum(campaign.usedCount) })}</b>
          <span className="kpi-sub">
            <bdi dir="ltr">
              {fmtInj(campaign.gasSpent, 6)} INJ ≈ {fmtUsd(gasUsd, 4)}
            </bdi>
          </span>
        </div>
      </div>

      <div className="sponsor-grid">
        <div className="sponsor-main">
          <div className="panel budget-panel">
            <div className="panel-head">
              <div>
                <span className="panel-kicker">BUDGET</span>
                <h3>{t('sponsor.budgetTitle')}</h3>
              </div>
              <span className={`status-pill ${campaign.active ? 'is-ok' : 'is-warn'}`}>
                {campaign.active ? t('sponsor.active') : t('sponsor.paused')}
              </span>
            </div>

            <div className="budget-row">
              <div className="budget-row__head">
                <span>
                  <i className="dot dot--amber" />
                  {t('sponsor.rebateBudget')}
                  <em>{t('sponsor.mainCost')}</em>
                </span>
                <b>
                  {fmtUsd(campaign.rebateSpent)} <small>/ {fmtUsd(campaign.rebateBudget, 0)}</small>
                </b>
              </div>
              <div className="bar bar--lg bar--amber">
                <i style={{ width: `${Math.min(100, rebatePct)}%` }} />
              </div>
              <div className="budget-row__foot">
                <span>{t('sponsor.used', { p: rebatePct.toFixed(1) })}</span>
                <span>{t('sponsor.left', { v: fmtUsd(rebateLeft) })}</span>
              </div>
            </div>

            <div className="budget-row">
              <div className="budget-row__head">
                <span>
                  <i className="dot dot--cyan" />
                  {t('sponsor.gasPool')}
                  <em>{t('sponsor.gasPoolHint')}</em>
                </span>
                <b>
                  <bdi dir="ltr">
                    {fmtInj(campaign.gasSpent, 6)} <small>/ {fmtInj(campaign.gasBudget, 4)} INJ</small>
                  </bdi>
                </b>
              </div>
              <div className="bar bar--lg bar--cyan">
                <i style={{ width: `${Math.min(100, gasPct)}%` }} />
              </div>
              <div className="budget-row__foot">
                <span>{t('sponsor.used', { p: gasPct.toFixed(1) })}</span>
                <span>{t('sponsor.left', { v: `${fmtInj(gasLeft, 4)} INJ` })}</span>
              </div>
            </div>

            <div className="insight-note">
              <TrendingUp size={15} />
              <span>
                {t('sponsor.insight1')}
                <b>{fmtUsd(gasUsd, 4)}</b>
                {t('sponsor.insight2')}
                <b>{fmtUsd(campaign.rebateSpent)}</b>
                {t('sponsor.insight3')}
              </span>
            </div>
          </div>

          <div className="panel chart-panel">
            <div className="panel-head">
              <div>
                <span className="panel-kicker">LAST 7 DAYS</span>
                <h3>{t('sponsor.chartTitle')}</h3>
              </div>
              <div className="legend">
                <span>
                  <i className="legend-dot legend-dot--blue" />
                  {t('sponsor.legendClaims')}
                </span>
                <span>
                  <i className="legend-dot legend-dot--cyan" />
                  {t('sponsor.legendRedemptions')}
                </span>
              </div>
            </div>

            {!hasChartData ? (
              <div className="chart-empty">
                <TrendingUp size={20} />
                <span>{t('sponsor.chartEmpty')}</span>
              </div>
            ) : (
              <div className="bar-chart">
                {campaign.dailyClaims.map((claims, i) => {
                  const uses = campaign.dailyUses[i] ?? 0;
                  return (
                    <div
                      className="bar-group"
                      key={i}
                      title={t('sponsor.tooltip', { day: days[i], claims, uses })}
                    >
                      <div className="bar-group__bars">
                        <div className="bar-col bar-col--blue" style={{ height: `${Math.max(4, (claims / maxDaily) * 100)}%` }}>
                          <span>{claims}</span>
                        </div>
                        <div className="bar-col bar-col--cyan" style={{ height: `${Math.max(4, (uses / maxDaily) * 100)}%` }}>
                          <span>{uses}</span>
                        </div>
                      </div>
                      <em className={i === 6 ? 'is-today' : ''}>{days[i]}</em>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <aside className="sponsor-side">
          <div className="panel control-panel">
            <div className="panel-head">
              <div>
                <span className="panel-kicker">CONTROLS</span>
                <h3>{t('sponsor.controls')}</h3>
              </div>
            </div>

            <div className="control-meta">
              <div>
                <span>{t('sponsor.sponsor')}</span>
                <b>{loc(lang, campaign.sponsor, campaign.sponsorI18n)}</b>
              </div>
              <div>
                <span>{t('sponsor.expires')}</span>
                <b>
                  <Clock size={13} /> {timeLeft(campaign.expiry, lang)}
                </b>
              </div>
              <div>
                <span>{t('sponsor.perks')}</span>
                <b>{t('sponsor.perksValue', { n: campaign.freeGasUses, pct: pct(campaign.rebateBps) })}</b>
              </div>
              <div>
                <span>{t('sponsor.cap')}</span>
                <b>${campaign.rebateCapPerUser} USDC</b>
              </div>
            </div>

            <div className="control-actions">
              <button className={`btn ${campaign.active ? 'btn-soft-warn' : 'btn-soft'}`} onClick={handleToggle}>
                {campaign.active ? <Pause size={15} /> : <Play size={15} />}
                {campaign.active ? t('sponsor.pause') : t('sponsor.resume')}
              </button>
              <button className="btn btn-soft" onClick={handleCopyLink}>
                <Link2 size={15} />
                {t('sponsor.copyLink')}
              </button>
            </div>

            <div className="topup-row">
              <span>{t('sponsor.topUp')}</span>
              <div>
                <button onClick={() => handleTopUp(0.005, 0)}>+0.005 INJ</button>
                <button onClick={() => handleTopUp(0, 50)}>+$50 USDC</button>
              </div>
            </div>
          </div>

          <div className="panel recent-panel">
            <div className="panel-head">
              <div>
                <span className="panel-kicker">LIVE ACTIVITY</span>
                <h3>{t('sponsor.recent')}</h3>
              </div>
              <button className="link-btn" onClick={() => api.setView('ledger')}>
                {t('sponsor.all')}
                <ArrowUpRight size={13} />
              </button>
            </div>

            {recentEvents.length === 0 ? (
              <p className="muted-text">{t('sponsor.recentEmpty')}</p>
            ) : (
              <ul className="recent-list">
                {recentEvents.map((e) => {
                  const meta = EVENT_META[e.type];
                  const amount = loc(lang, e.amount, e.amountI18n);
                  return (
                    <li key={e.id}>
                      <span className={`event-dot event-dot--${meta.tone}`} />
                      <div>
                        <b>{loc(lang, e.detail, e.detailI18n)}</b>
                        <em>
                          {amount ? `${amount} · ` : ''}#{e.block.toLocaleString('en-US')}
                        </em>
                      </div>
                      <span className="recent-hash">{shortHash(e.txHash).slice(0, 8)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* --------------------------- New campaign modal -------------------------- */}
      <AnimatePresence>
        {showNew && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowNew(false)}
          >
            <motion.div
              className="modal modal--form"
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button className="modal-close" onClick={() => setShowNew(false)} aria-label={t('trade.close')}>
                <X size={16} />
              </button>
              <span className="panel-kicker">NEW CAMPAIGN</span>
              <h3>{t('sponsor.newTitle')}</h3>
              <p className="modal-sub">{t('sponsor.newSub')}</p>

              <div className="form-grid">
                <label className="field field--full">
                  <span>{t('sponsor.fName')}</span>
                  <input
                    value={form.name}
                    onChange={(e) => setField('name', e.target.value)}
                    placeholder={t('sponsor.fNamePh')}
                    maxLength={24}
                  />
                </label>
                <label className="field">
                  <span>{t('sponsor.fPartner')}</span>
                  <input
                    value={form.partner}
                    onChange={(e) => setField('partner', e.target.value)}
                    placeholder={t('sponsor.fPartnerPh')}
                    maxLength={24}
                  />
                </label>
                <label className="field">
                  <span>{t('sponsor.fTheme')}</span>
                  <div className="theme-picker">
                    {(['cyan', 'violet', 'amber'] as CouponTheme[]).map((theme) => (
                      <button
                        key={theme}
                        type="button"
                        className={`theme-swatch theme-swatch--${theme} ${form.theme === theme ? 'is-active' : ''}`}
                        onClick={() => setField('theme', theme)}
                        aria-label={theme}
                      />
                    ))}
                  </div>
                </label>
                <label className="field field--full">
                  <span>{t('sponsor.fDesc')}</span>
                  <input
                    value={form.description}
                    onChange={(e) => setField('description', e.target.value)}
                    placeholder={t('sponsor.fDescPh')}
                    maxLength={60}
                  />
                </label>
                <label className="field">
                  <span>{t('sponsor.fUses')}</span>
                  <input type="number" min={1} max={10} value={form.freeGasUses} onChange={(e) => setField('freeGasUses', e.target.value)} />
                </label>
                <label className="field">
                  <span>{t('sponsor.fRebate')}</span>
                  <input type="number" min={0} max={50} value={form.rebatePercent} onChange={(e) => setField('rebatePercent', e.target.value)} />
                </label>
                <label className="field">
                  <span>{t('sponsor.fCap')}</span>
                  <input type="number" min={0.5} step={0.5} value={form.rebateCapPerUser} onChange={(e) => setField('rebateCapPerUser', e.target.value)} />
                </label>
                <label className="field">
                  <span>{t('sponsor.fSupply')}</span>
                  <input type="number" min={1} value={form.claimLimit} onChange={(e) => setField('claimLimit', e.target.value)} />
                </label>
                <label className="field">
                  <span>{t('sponsor.fExpiry')}</span>
                  <input type="number" min={1} max={30} value={form.expiryDays} onChange={(e) => setField('expiryDays', e.target.value)} />
                </label>
                <label className="field">
                  <span>{t('sponsor.fGas')}</span>
                  <input type="number" min={0.001} step={0.005} value={form.gasBudget} onChange={(e) => setField('gasBudget', e.target.value)} />
                </label>
                <label className="field field--full">
                  <span>{t('sponsor.fRebateBudget')}</span>
                  <input type="number" min={10} step={10} value={form.rebateBudget} onChange={(e) => setField('rebateBudget', e.target.value)} />
                </label>
              </div>

              {formError && <p className="form-error">{formError}</p>}

              <div className="modal-actions">
                <button className="btn btn-ghost" onClick={() => setShowNew(false)}>
                  {t('sponsor.fCancel')}
                </button>
                <button className="btn btn-primary" onClick={handleCreate} disabled={creating}>
                  {creating ? <i className="spinner" /> : <Wallet size={15} />}
                  {creating ? t('sponsor.fPublishing') : t('sponsor.fPublish')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
