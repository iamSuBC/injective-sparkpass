import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeftRight,
  Check,
  Coins,
  Copy,
  Fuel,
  Megaphone,
  PauseCircle,
  RotateCcw,
  ScrollText,
  Ticket,
  Wallet,
} from 'lucide-react';
import type { EventType, LedgerEvent } from '../lib/types';
import type { SparkPassApi } from '../lib/useSparkPass';
import { DEMO_CONTRACT, NETWORK } from '../lib/data';
import { copyText, fmtClock, shortHash } from '../lib/format';
import { loc, useI18n, type MessageKey } from '../lib/i18n';

interface LedgerProps {
  api: SparkPassApi;
}

type FilterKey = 'all' | 'campaign' | 'claim' | 'trade' | 'rebate' | 'gas';

const EVENT_META: Record<EventType, { labelKey: MessageKey; tone: string; icon: typeof Ticket }> = {
  campaign: { labelKey: 'ledger.evtCampaign', tone: 'blue', icon: Megaphone },
  fund: { labelKey: 'ledger.evtFund', tone: 'blue', icon: Wallet },
  pause: { labelKey: 'ledger.evtPause', tone: 'muted', icon: PauseCircle },
  claim: { labelKey: 'ledger.evtClaim', tone: 'cyan', icon: Ticket },
  trade: { labelKey: 'ledger.evtTrade', tone: 'violet', icon: ArrowLeftRight },
  rebate: { labelKey: 'ledger.evtRebate', tone: 'amber', icon: Coins },
  gas: { labelKey: 'ledger.evtGas', tone: 'green', icon: Fuel },
};

const FILTERS: Array<{ key: FilterKey; labelKey: MessageKey }> = [
  { key: 'all', labelKey: 'ledger.fAll' },
  { key: 'campaign', labelKey: 'ledger.fCampaigns' },
  { key: 'claim', labelKey: 'ledger.fClaims' },
  { key: 'trade', labelKey: 'ledger.fTrades' },
  { key: 'rebate', labelKey: 'ledger.fRebates' },
  { key: 'gas', labelKey: 'ledger.fGas' },
];

function matchesFilter(event: LedgerEvent, filter: FilterKey): boolean {
  if (filter === 'all') return true;
  if (filter === 'campaign') return event.type === 'campaign' || event.type === 'fund' || event.type === 'pause';
  return event.type === filter;
}

export function Ledger({ api }: LedgerProps) {
  const { state } = api;
  const { lang, t } = useI18n();
  const [filter, setFilter] = useState<FilterKey>('all');
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => state.events.filter((e) => matchesFilter(e, filter)), [state.events, filter]);

  const handleCopy = async (text: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    }
    api.pushToast({
      tone: ok ? 'success' : 'warn',
      title: ok ? t('ledger.copied') : t('ledger.copyFailed'),
      message: text,
    });
  };

  const handleReset = () => {
    api.reset();
    api.pushToast({
      tone: 'info',
      title: t('ledger.toastReset'),
      message: t('ledger.toastResetMsg'),
    });
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="kicker">ON-CHAIN LEDGER</span>
          <h1 className="page-title">{t('ledger.title')}</h1>
          <p className="page-sub">{t('ledger.sub')}</p>
        </div>
        <button className="btn btn-soft" onClick={handleReset}>
          <RotateCcw size={15} />
          {t('ledger.reset')}
        </button>
      </div>

      <div className="ledger-meta">
        <div className="meta-card">
          <em>{t('ledger.network')}</em>
          <b>
            <i className="pulse-dot" /> {NETWORK.name}
          </b>
          <span>{t('ledger.chainNote', { id: NETWORK.chainId })}</span>
        </div>
        <div className="meta-card">
          <em>{t('ledger.gasPrice')}</em>
          <b>{NETWORK.gasPriceGwei} gwei</b>
          <span>{t('ledger.gasNote')}</span>
        </div>
        <div className="meta-card meta-card--contract">
          <em>{t('ledger.contract')}</em>
          <b>
            {shortHash(DEMO_CONTRACT)}
            <button
              className="icon-btn icon-btn--sm"
              onClick={() => handleCopy(DEMO_CONTRACT)}
              aria-label={t('ledger.copyContract')}
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
            </button>
          </b>
          <span>Solidity 0.8.24 · ERC-1155 SBT · EIP-712</span>
        </div>
        <div className="meta-card">
          <em>{t('ledger.currentBlock')}</em>
          <b>#{state.block.toLocaleString('en-US')}</b>
          <span>{t('ledger.eventsNote', { n: state.events.length })}</span>
        </div>
      </div>

      <div className="filter-row">
        {FILTERS.map((f) => {
          const count = state.events.filter((e) => matchesFilter(e, f.key)).length;
          return (
            <button
              key={f.key}
              className={`filter-chip ${filter === f.key ? 'is-active' : ''}`}
              onClick={() => setFilter(f.key)}
            >
              {t(f.labelKey)}
              <i>{count}</i>
            </button>
          );
        })}
        <span className="filter-row__live">
          <i className="pulse-dot" /> LIVE
        </span>
      </div>

      <div className="panel ledger-panel">
        <div className="ledger-head">
          <span>{t('ledger.colBlock')}</span>
          <span>{t('ledger.colEvent')}</span>
          <span>{t('ledger.colDetail')}</span>
          <span>{t('ledger.colAmount')}</span>
          <span>{t('ledger.colHash')}</span>
          <span>{t('ledger.colTime')}</span>
        </div>

        <div className="ledger-body">
          {filtered.length === 0 ? (
            <div className="ledger-empty">
              <ScrollText size={22} />
              <p>{t('ledger.empty')}</p>
            </div>
          ) : (
            filtered.map((event) => {
              const meta = EVENT_META[event.type];
              const Icon = meta.icon;
              return (
                <motion.div
                  key={event.id}
                  className="ledger-row"
                  layout
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  <span className="ledger-block">#{event.block.toLocaleString('en-US')}</span>
                  <span className={`event-badge event-badge--${meta.tone}`}>
                    <Icon size={13} />
                    {t(meta.labelKey)}
                  </span>
                  <div className="ledger-detail">
                    <b>{loc(lang, event.detail, event.detailI18n)}</b>
                    <em>{event.title}</em>
                  </div>
                  <span
                    className={`ledger-amount ${
                      event.tone === 'plus' ? 'is-plus' : event.tone === 'minus' ? 'is-minus' : ''
                    }`}
                  >
                    {loc(lang, event.amount, event.amountI18n) || '—'}
                  </span>
                  <button className="ledger-hash" onClick={() => handleCopy(event.txHash)} title={event.txHash}>
                    {shortHash(event.txHash)}
                    <Copy size={12} />
                  </button>
                  <span className="ledger-time">{fmtClock(event.timestamp)}</span>
                </motion.div>
              );
            })
          )}
        </div>
      </div>

      <p className="ledger-note">
        {t('ledger.note1')}
        <code>contracts/src/SparkPass.sol</code>
        {t('ledger.note2')}
      </p>
    </div>
  );
}
