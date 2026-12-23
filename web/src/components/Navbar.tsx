import { motion } from 'framer-motion';
import { Home, Ticket, CandlestickChart, LayoutDashboard, ScrollText, Zap, Globe } from 'lucide-react';
import type { View } from '../lib/types';
import { shortAddress, fmtUsd } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { Logo } from './Logo';

const NAV_ITEMS: Array<{ id: View; label: string; labelEn: string; icon: typeof Home }> = [
  { id: 'home', label: '首页', labelEn: 'Home', icon: Home },
  { id: 'claim', label: '领券中心', labelEn: 'Claim', icon: Ticket },
  { id: 'trade', label: '体验交易', labelEn: 'Trade', icon: CandlestickChart },
  { id: 'sponsor', label: '活动后台', labelEn: 'Sponsor', icon: LayoutDashboard },
  { id: 'ledger', label: '链上账本', labelEn: 'Ledger', icon: ScrollText },
];

interface NavbarProps {
  view: View;
  onNavigate: (view: View) => void;
  address: string;
  usdc: number;
  couponCount: number;
}

export function Navbar({ view, onNavigate, address, usdc, couponCount }: NavbarProps) {
  const { lang, toggle } = useI18n();
  const en = lang === 'en';

  return (
    <header className="navbar">
      <div className="shell nav-inner">
        <button className="brand" onClick={() => onNavigate('home')} aria-label={en ? 'SparkPass home' : 'SparkPass 首页'}>
          <Logo size={36} />
          <span className="brand-text">
            <strong>SparkPass</strong>
            <span>{en ? 'Injective Pass' : 'Injective 体验券'}</span>
          </span>
        </button>

        <nav className="nav-tabs" aria-label={en ? 'Main navigation' : '主导航'}>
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
                <span>{en ? item.labelEn : item.label}</span>
                {item.id === 'claim' && couponCount > 0 && <i className="nav-dot">{couponCount}</i>}
              </button>
            );
          })}
        </nav>

        <div className="nav-right">
          <span
            className="net-pill"
            title={en ? 'Demo environment: simulated ledger; contract verified on local Anvil' : '演示环境：模拟账本；合约已在本地 Anvil 验证'}
          >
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

        <button
          className="lang-toggle"
          onClick={toggle}
          aria-label={en ? '切换到中文' : 'Switch to English'}
          title={en ? '切换到中文' : 'Switch to English'}
        >
          <Globe size={14} />
          <span>{en ? '中文' : 'EN'}</span>
        </button>
      </div>
    </header>
  );
}
