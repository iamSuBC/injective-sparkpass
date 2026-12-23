import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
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
import { useEscape } from '../lib/useEscape';

interface SponsorDashboardProps {
  api: SparkPassApi;
}

const DAY_LABELS = ['6 天前', '5 天前', '4 天前', '3 天前', '2 天前', '昨天', '今天'];

const EVENT_META: Record<EventType, { label: string; tone: string }> = {
  campaign: { label: '发布活动', tone: 'blue' },
  claim: { label: '领取', tone: 'cyan' },
  trade: { label: '交易', tone: 'violet' },
  rebate: { label: '返现', tone: 'amber' },
  gas: { label: '免 Gas', tone: 'green' },
  fund: { label: '预算', tone: 'blue' },
  pause: { label: '状态', tone: 'muted' },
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
          title: '活动已发布',
          message: `「${res.campaign.name}」已出现在领券中心，预算已存入。`,
        });
      } else {
        setFormError(res.error ?? '创建失败');
      }
    }, 620);
  };

  const handleToggle = () => {
    const res = api.toggleCampaign(campaign.id);
    if (res.ok) {
      api.pushToast({
        tone: 'info',
        title: campaign.active ? '活动已暂停' : '活动已恢复',
        message: campaign.active ? '暂停期间用户不能领券或核销。' : '用户现在可以继续领券和核销。',
      });
    }
  };

  const handleTopUp = (inj: number, usdc: number) => {
    const res = api.topUp(campaign.id, inj, usdc);
    if (res.ok) {
      api.pushToast({
        tone: 'success',
        title: '预算已追加',
        message: inj > 0 ? `Gas 池 +${inj} INJ` : `返现池 +$${usdc} USDC`,
      });
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyText(`https://sparkpass.demo/c/${campaign.id}`);
    api.pushToast({ tone: ok ? 'success' : 'warn', title: ok ? '活动链接已复制' : '复制失败', message: `sparkpass.demo/c/${campaign.id}` });
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="kicker">SPONSOR CONSOLE</span>
          <h1 className="page-title">活动后台</h1>
          <p className="page-sub">项目方视角：预算、核销、返现，每一笔都上链。</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowNew(true)}>
          <Plus size={16} />
          新建活动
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
              <b>{c.name}</b>
              <em>{c.partner}</em>
            </span>
            {!c.active && <span className="campaign-tab__paused">已暂停</span>}
          </button>
        ))}
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-icon kpi-icon--blue">
            <Ticket size={17} />
          </span>
          <em>已领取</em>
          <b>{fmtNum(campaign.claimedCount)}</b>
          <span className="kpi-sub">
            发行 {fmtNum(campaign.claimLimit)} 张 · 领取率 {claimRate.toFixed(0)}%
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-icon kpi-icon--violet">
            <CheckCircle2 size={17} />
          </span>
          <em>已核销</em>
          <b>{fmtNum(campaign.usedCount)} 笔</b>
          <span className="kpi-sub">核销率 {useRate.toFixed(0)}% · 用一次花一次</span>
        </div>
        <div className="kpi-card kpi-card--amber">
          <span className="kpi-icon kpi-icon--amber">
            <Coins size={17} />
          </span>
          <em>返现支出</em>
          <b>{fmtUsd(campaign.rebateSpent)}</b>
          <span className="kpi-sub">剩余预算 {fmtUsd(rebateLeft)}</span>
        </div>
        <div className="kpi-card kpi-card--cyan">
          <span className="kpi-icon kpi-icon--cyan">
            <Fuel size={17} />
          </span>
          <em>免 Gas 代付</em>
          <b>{fmtNum(campaign.usedCount)} 次</b>
          <span className="kpi-sub">
            {fmtInj(campaign.gasSpent, 6)} INJ ≈ {fmtUsd(gasUsd, 4)}
          </span>
        </div>
      </div>

      <div className="sponsor-grid">
        <div className="sponsor-main">
          <div className="panel budget-panel">
            <div className="panel-head">
              <div>
                <span className="panel-kicker">BUDGET</span>
                <h3>预算花在哪</h3>
              </div>
              <span className={`status-pill ${campaign.active ? 'is-ok' : 'is-warn'}`}>
                {campaign.active ? '进行中' : '已暂停'}
              </span>
            </div>

            <div className="budget-row">
              <div className="budget-row__head">
                <span>
                  <i className="dot dot--amber" />
                  返现预算
                  <em>主要成本</em>
                </span>
                <b>
                  {fmtUsd(campaign.rebateSpent)} <small>/ {fmtUsd(campaign.rebateBudget, 0)}</small>
                </b>
              </div>
              <div className="bar bar--lg bar--amber">
                <i style={{ width: `${Math.min(100, rebatePct)}%` }} />
              </div>
              <div className="budget-row__foot">
                <span>已用 {rebatePct.toFixed(1)}%</span>
                <span>剩余 {fmtUsd(rebateLeft)}</span>
              </div>
            </div>

            <div className="budget-row">
              <div className="budget-row__head">
                <span>
                  <i className="dot dot--cyan" />
                  Gas 池
                  <em>按实际 gas 报销给中继器</em>
                </span>
                <b>
                  {fmtInj(campaign.gasSpent, 6)} <small>/ {fmtInj(campaign.gasBudget, 4)} INJ</small>
                </b>
              </div>
              <div className="bar bar--lg bar--cyan">
                <i style={{ width: `${Math.min(100, gasPct)}%` }} />
              </div>
              <div className="budget-row__foot">
                <span>已用 {gasPct.toFixed(1)}%</span>
                <span>剩余 {fmtInj(gasLeft, 4)} INJ</span>
              </div>
            </div>

            <div className="insight-note">
              <TrendingUp size={15} />
              <span>
                Gas 池只花了 <b>{fmtUsd(gasUsd, 4)}</b>，返现池花了 <b>{fmtUsd(campaign.rebateSpent)}</b>。
                在 Injective，免 Gas 是体验问题，返现才是真预算。
              </span>
            </div>
          </div>

          <div className="panel chart-panel">
            <div className="panel-head">
              <div>
                <span className="panel-kicker">LAST 7 DAYS</span>
                <h3>近 7 天领取与核销</h3>
              </div>
              <div className="legend">
                <span>
                  <i className="legend-dot legend-dot--blue" />
                  领取
                </span>
                <span>
                  <i className="legend-dot legend-dot--cyan" />
                  核销
                </span>
              </div>
            </div>

            {!hasChartData ? (
              <div className="chart-empty">
                <TrendingUp size={20} />
                <span>还没有领取与核销记录。新活动发布后，这里会显示近 7 天数据。</span>
              </div>
            ) : (
            <div className="bar-chart">
              {campaign.dailyClaims.map((claims, i) => {
                const uses = campaign.dailyUses[i] ?? 0;
                return (
                  <div className="bar-group" key={i} title={`${DAY_LABELS[i]}：领取 ${claims} · 核销 ${uses}`}>
                    <div className="bar-group__bars">
                      <div className="bar-col bar-col--blue" style={{ height: `${Math.max(4, (claims / maxDaily) * 100)}%` }}>
                        <span>{claims}</span>
                      </div>
                      <div className="bar-col bar-col--cyan" style={{ height: `${Math.max(4, (uses / maxDaily) * 100)}%` }}>
                        <span>{uses}</span>
                      </div>
                    </div>
                    <em className={i === 6 ? 'is-today' : ''}>{DAY_LABELS[i]}</em>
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
                <h3>活动控制</h3>
              </div>
            </div>

            <div className="control-meta">
              <div>
                <span>主办方</span>
                <b>{campaign.sponsor}</b>
              </div>
              <div>
                <span>有效期</span>
                <b>
                  <Clock size={13} /> {timeLeft(campaign.expiry)}
                </b>
              </div>
              <div>
                <span>券权益</span>
                <b>
                  免 Gas ×{campaign.freeGasUses} · 返现 {pct(campaign.rebateBps)}
                </b>
              </div>
              <div>
                <span>单人返现上限</span>
                <b>${campaign.rebateCapPerUser} USDC</b>
              </div>
            </div>

            <div className="control-actions">
              <button className={`btn ${campaign.active ? 'btn-soft-warn' : 'btn-soft'}`} onClick={handleToggle}>
                {campaign.active ? <Pause size={15} /> : <Play size={15} />}
                {campaign.active ? '暂停活动' : '恢复活动'}
              </button>
              <button className="btn btn-soft" onClick={handleCopyLink}>
                <Link2 size={15} />
                复制活动链接
              </button>
            </div>

            <div className="topup-row">
              <span>追加预算</span>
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
                <h3>最近核销</h3>
              </div>
              <button className="link-btn" onClick={() => api.setView('ledger')}>
                全部
                <ArrowUpRight size={13} />
              </button>
            </div>

            {recentEvents.length === 0 ? (
              <p className="muted-text">还没有记录，去领券中心领一张券试试。</p>
            ) : (
              <ul className="recent-list">
                {recentEvents.map((e) => {
                  const meta = EVENT_META[e.type];
                  return (
                    <li key={e.id}>
                      <span className={`event-dot event-dot--${meta.tone}`} />
                      <div>
                        <b>{e.detail}</b>
                        <em>
                          {e.amount ?? ''} · #{e.block.toLocaleString('en-US')}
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
              <button className="modal-close" onClick={() => setShowNew(false)} aria-label="关闭">
                <X size={16} />
              </button>
              <span className="panel-kicker">NEW CAMPAIGN</span>
              <h3>新建体验券活动</h3>
              <p className="modal-sub">填好权益和预算，发布后会立刻出现在领券中心。</p>

              <div className="form-grid">
                <label className="field field--full">
                  <span>活动名称</span>
                  <input value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="例：新人首单券" maxLength={24} />
                </label>
                <label className="field">
                  <span>合作方 / 品牌</span>
                  <input value={form.partner} onChange={(e) => setField('partner', e.target.value)} placeholder="例：Helix DEX" maxLength={24} />
                </label>
                <label className="field">
                  <span>主题色</span>
                  <div className="theme-picker">
                    {(['cyan', 'violet', 'amber'] as CouponTheme[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={`theme-swatch theme-swatch--${t} ${form.theme === t ? 'is-active' : ''}`}
                        onClick={() => setField('theme', t)}
                        aria-label={t}
                      />
                    ))}
                  </div>
                </label>
                <label className="field field--full">
                  <span>一句话说明</span>
                  <input
                    value={form.description}
                    onChange={(e) => setField('description', e.target.value)}
                    placeholder="例：首单手续费返现 25%，体验 Injective 订单簿速度。"
                    maxLength={60}
                  />
                </label>
                <label className="field">
                  <span>免 Gas 次数</span>
                  <input type="number" min={1} max={10} value={form.freeGasUses} onChange={(e) => setField('freeGasUses', e.target.value)} />
                </label>
                <label className="field">
                  <span>手续费返现（%）</span>
                  <input type="number" min={0} max={50} value={form.rebatePercent} onChange={(e) => setField('rebatePercent', e.target.value)} />
                </label>
                <label className="field">
                  <span>单人返现上限（USDC）</span>
                  <input type="number" min={0.5} step={0.5} value={form.rebateCapPerUser} onChange={(e) => setField('rebateCapPerUser', e.target.value)} />
                </label>
                <label className="field">
                  <span>发行量（张）</span>
                  <input type="number" min={1} value={form.claimLimit} onChange={(e) => setField('claimLimit', e.target.value)} />
                </label>
                <label className="field">
                  <span>有效期（天）</span>
                  <input type="number" min={1} max={30} value={form.expiryDays} onChange={(e) => setField('expiryDays', e.target.value)} />
                </label>
                <label className="field">
                  <span>Gas 预算（INJ）</span>
                  <input type="number" min={0.001} step={0.005} value={form.gasBudget} onChange={(e) => setField('gasBudget', e.target.value)} />
                </label>
                <label className="field field--full">
                  <span>返现预算（USDC）</span>
                  <input type="number" min={10} step={10} value={form.rebateBudget} onChange={(e) => setField('rebateBudget', e.target.value)} />
                </label>
              </div>

              {formError && <p className="form-error">{formError}</p>}

              <div className="modal-actions">
                <button className="btn btn-ghost" onClick={() => setShowNew(false)}>
                  取消
                </button>
                <button className="btn btn-primary" onClick={handleCreate} disabled={creating}>
                  {creating ? <i className="spinner" /> : <Wallet size={15} />}
                  {creating ? '正在发布…' : '发布活动并存入预算'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
