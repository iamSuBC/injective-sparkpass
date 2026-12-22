import { motion } from 'framer-motion';
import { Home, Ticket, CandlestickChart, LayoutDashboard, ScrollText, Zap } from 'lucide-react';
import type { View } from '../lib/types';
import { shortAddress, fmtUsd } from '../lib/format';
import { Logo } from './Logo';

const NAV_ITEMS: Array<{ id: View; label: string; icon: typeof Home }> = [
  { id: 'home', label: '首页', icon: Home },
  { id: 'claim', label: '领券中心', icon: Ticket },
  { id: 'trade', label: '体验交易', icon: CandlestickChart },
  { id: 'sponsor', label: '活动后台', icon: LayoutDashboard },
  { id: 'ledger', label: '链上账本', icon: ScrollText },
];

interface NavbarProps {
  view: View;
  onNavigate: (view: View) => void;
  address: string;
  usdc: number;
  couponCount: number;
}

export function Navbar({ view, onNavigate, address, usdc, couponCount }: NavbarProps) {
  return (
    <header className="navbar">
      <div className="shell nav-inner">
        <button className="brand" onClick={() => onNavigate('home')} aria-label="SparkPass 首页">
          <Logo size={36} />
          <span className="brand-text">
            <strong>SparkPass</strong>
            <span>Injective 体验券</span>
          </span>
        </button>

        <nav className="nav-tabs" aria-label="主导航">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                className={`nav-tab ${active ? 'is-active' : ''}`}
                onClick={() => onNavigate(item.id)}
              >
                {active && <motion.span layoutId="nav-active" className="nav-tab__bg" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <Icon size={15} strokeWidth={2.1} />
                <span>{item.label}</span>
                {item.id === 'claim' && couponCount > 0 && <i className="nav-dot">{couponCount}</i>}
              </button>
            );
          })}
        </nav>

        <div className="nav-right">
          <span className="net-pill" title="演示环境：模拟账本；合约已在本地 Anvil 验证">
            <i className="pulse-dot" />
            <span>Injective Testnet</span>
            <b>1439</b>
            <i className="demo-tag">DEMO</i>
          </span>
          <span className="wallet-pill" title={address}>
            <span className="wallet-avatar">
              <Zap size={13} />
            </span>
            <span className="wallet-meta">
              <b>{shortAddress(address)}</b>
              <em>{fmtUsd(usdc)} USDC</em>
            </span>
          </span>
        </div>
      </div>
    </header>
  );
}
