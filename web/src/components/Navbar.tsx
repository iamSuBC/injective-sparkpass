import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Home,
  Ticket,
  CandlestickChart,
  LayoutDashboard,
  ScrollText,
  Zap,
  Globe,
  Check,
  ChevronDown,
} from 'lucide-react';
import type { View } from '../lib/types';
import { shortAddress, fmtUsd } from '../lib/format';
import { LANGS, useI18n, type MessageKey } from '../lib/i18n';
import { Logo } from './Logo';

const NAV_ITEMS: Array<{ id: View; key: MessageKey; icon: typeof Home }> = [
  { id: 'home', key: 'nav.home', icon: Home },
  { id: 'claim', key: 'nav.claim', icon: Ticket },
  { id: 'trade', key: 'nav.trade', icon: CandlestickChart },
  { id: 'sponsor', key: 'nav.sponsor', icon: LayoutDashboard },
  { id: 'ledger', key: 'nav.ledger', icon: ScrollText },
];

interface NavbarProps {
  view: View;
  onNavigate: (view: View) => void;
  address: string;
  usdc: number;
  couponCount: number;
}

export function Navbar({ view, onNavigate, address, usdc, couponCount }: NavbarProps) {
  const { lang, setLang, t } = useI18n();
  const [langOpen, setLangOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const current = LANGS.find((l) => l.code === lang) ?? LANGS[0];

  useEffect(() => {
    if (!langOpen) return;
    const onDown = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) setLangOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [langOpen]);

  return (
    <header className="navbar">
      <div className="shell nav-inner">
        <button className="brand" onClick={() => onNavigate('home')} aria-label={t('nav.brandAria')}>
          <Logo size={36} />
          <span className="brand-text">
            <strong>SparkPass</strong>
            <span>{t('nav.brandSub')}</span>
          </span>
        </button>

        <nav className="nav-tabs" aria-label={t('nav.aria')}>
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
                <span>{t(item.key)}</span>
                {item.id === 'claim' && couponCount > 0 && <i className="nav-dot">{couponCount}</i>}
              </button>
            );
          })}
        </nav>

        <div className="nav-right">
          <span className="net-pill" title={t('nav.netTitle')}>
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

        <div className={`lang-picker ${langOpen ? 'is-open' : ''}`} ref={pickerRef}>
          <button
            className="lang-toggle"
            onClick={() => setLangOpen((v) => !v)}
            aria-haspopup="listbox"
            aria-expanded={langOpen}
            aria-label={t('lang.switch')}
            title={t('lang.switch')}
          >
            <Globe size={14} />
            <span>{current.short}</span>
            <ChevronDown size={12} className="lang-caret" />
          </button>

          {langOpen && (
            <div className="lang-menu" role="listbox" aria-label={t('lang.switch')}>
              {LANGS.map((l) => (
                <button
                  key={l.code}
                  role="option"
                  aria-selected={l.code === lang}
                  className={`lang-menu__item ${l.code === lang ? 'is-active' : ''}`}
                  onClick={() => {
                    setLang(l.code);
                    setLangOpen(false);
                  }}
                >
                  <span className="lang-menu__short">{l.short}</span>
                  <span className="lang-menu__label">{l.label}</span>
                  {l.code === lang && <Check size={13} />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
