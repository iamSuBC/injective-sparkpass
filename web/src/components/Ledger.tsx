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

interface LedgerProps {
  api: SparkPassApi;
}

type FilterKey = 'all' | 'campaign' | 'claim' | 'trade' | 'rebate' | 'gas';

const EVENT_META: Record<EventType, { label: string; tone: string; icon: typeof Ticket }> = {
  campaign: { label: '发布活动', tone: 'blue', icon: Megaphone },
  fund: { label: '追加预算', tone: 'blue', icon: Wallet },
  pause: { label: '状态变更', tone: 'muted', icon: PauseCircle },
  claim: { label: '领券', tone: 'cyan', icon: Ticket },
  trade: { label: '交易', tone: 'violet', icon: ArrowLeftRight },
  rebate: { label: '返现', tone: 'amber', icon: Coins },
  gas: { label: '免 Gas', tone: 'green', icon: Fuel },
};

const FILTERS: Array<{ key: FilterKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'campaign', label: '活动' },
  { key: 'claim', label: '领券' },
  { key: 'trade', label: '交易' },
  { key: 'rebate', label: '返现' },
  { key: 'gas', label: '免 Gas' },
];

function matchesFilter(event: LedgerEvent, filter: FilterKey): boolean {
  if (filter === 'all') return true;
  if (filter === 'campaign') return event.type === 'campaign' || event.type === 'fund' || event.type === 'pause';
  return event.type === filter;
}

export function Ledger({ api }: LedgerProps) {
  const { state } = api;
  const [filter, setFilter] = useState<FilterKey>('all');
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => state.events.filter((e) => matchesFilter(e, filter)), [state.events, filter]);

  const handleCopy = async (text: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    }
    api.pushToast({ tone: ok ? 'success' : 'warn', title: ok ? '已复制' : '复制失败', message: text });
  };

  const handleReset = () => {
    api.reset();
    api.pushToast({ tone: 'info', title: '演示数据已重置', message: '活动、券包、账本都回到初始状态。' });
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="kicker">ON-CHAIN LEDGER</span>
          <h1 className="page-title">链上账本</h1>
          <p className="page-sub">所有领券、核销、返现、Gas 补贴都会留下记录。演示账本实时同步你在页面里的每一步操作。</p>
        </div>
        <button className="btn btn-soft" onClick={handleReset}>
          <RotateCcw size={15} />
          重置演示数据
        </button>
      </div>

      <div className="ledger-meta">
        <div className="meta-card">
          <em>网络</em>
          <b>
            <i className="pulse-dot" /> {NETWORK.name}
          </b>
          <span>Chain ID {NETWORK.chainId} · 演示账本</span>
        </div>
        <div className="meta-card">
          <em>Gas 价格</em>
          <b>{NETWORK.gasPriceGwei} gwei</b>
          <span>一笔 ERC-20 交互 ≈ 0.0000104 INJ</span>
        </div>
        <div className="meta-card meta-card--contract">
          <em>SparkPass 合约</em>
          <b>
            {shortHash(DEMO_CONTRACT)}
            <button className="icon-btn icon-btn--sm" onClick={() => handleCopy(DEMO_CONTRACT)} aria-label="复制合约地址">
              {copied ? <Check size={13} /> : <Copy size={13} />}
            </button>
          </b>
          <span>Solidity 0.8.24 · ERC-1155 SBT · EIP-712</span>
        </div>
        <div className="meta-card">
          <em>当前区块</em>
          <b>#{state.block.toLocaleString('en-US')}</b>
          <span>{state.events.length} 条事件 · 出块 ≈ 0.59s</span>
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
              {f.label}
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
          <span>区块</span>
          <span>事件</span>
          <span>明细</span>
          <span>金额</span>
          <span>交易哈希</span>
          <span>时间</span>
        </div>

        <div className="ledger-body">
          {filtered.length === 0 ? (
            <div className="ledger-empty">
              <ScrollText size={22} />
              <p>这个筛选下还没有记录。</p>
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
                    {meta.label}
                  </span>
                  <div className="ledger-detail">
                    <b>{event.detail}</b>
                    <em>{event.title}</em>
                  </div>
                  <span
                    className={`ledger-amount ${
                      event.tone === 'plus' ? 'is-plus' : event.tone === 'minus' ? 'is-minus' : ''
                    }`}
                  >
                    {event.amount ?? '—'}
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
        演示账本的事件、哈希由前端按合约事件结构模拟生成；<code>contracts/src/SparkPass.sol</code> 已在本地 Anvil
        链上真实跑通领券与用券结算（返现 + Gas 报销）。部署到 Injective 测试网后，这里会直接读链上事件。
      </p>
    </div>
  );
}
