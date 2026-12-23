import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSparkPass } from './lib/useSparkPass';
import { useI18n } from './lib/i18n';
import { Navbar } from './components/Navbar';
import { Landing } from './components/Landing';
import { ClaimCenter } from './components/ClaimCenter';
import { TradeDesk } from './components/TradeDesk';
import { SponsorDashboard } from './components/SponsorDashboard';
import { Ledger } from './components/Ledger';
import { Toasts } from './components/Toasts';
import { Guide } from './components/Guide';
import { Logo } from './components/Logo';

export default function App() {
  const api = useSparkPass();
  const { state } = api;
  const { t } = useI18n();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [state.view]);

  return (
    <div className="app">
      <div className="bg-aurora" aria-hidden="true" />
      <div className="bg-grid" aria-hidden="true" />

      <Navbar
        view={state.view}
        onNavigate={api.setView}
        address={state.user.address}
        usdc={state.user.usdc}
        couponCount={state.coupons.length}
      />

      <main className="main">
        <AnimatePresence mode="wait">
          <motion.div
            key={state.view}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.26 }}
          >
            {state.view === 'home' && (
              <Landing
                campaigns={state.campaigns}
                onGoClaim={() => api.setView('claim')}
                onGoSponsor={() => api.setView('sponsor')}
                onGoLedger={() => api.setView('ledger')}
              />
            )}
            {state.view === 'claim' && <ClaimCenter api={api} />}
            {state.view === 'trade' && <TradeDesk api={api} />}
            {state.view === 'sponsor' && <SponsorDashboard api={api} />}
            {state.view === 'ledger' && <Ledger api={api} />}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="footer">
        <div className="shell footer-inner">
          <div className="footer-brand">
            <Logo size={30} />
            <div>
              <b>SparkPass</b>
              <span>{t('footer.sub')}</span>
            </div>
          </div>
          <p>
            {t('footer.p1')}
            <a
              href="https://github.com/iamSuBC/injective-sparkpass/tree/main/contracts"
              target="_blank"
              rel="noreferrer"
            >
              GitHub · contracts/
            </a>
            {t('footer.p2')}
          </p>
          <span className="footer-meta">Season 0 · Injective Testnet 1439</span>
        </div>
      </footer>

      <Guide api={api} />
      <Toasts toasts={api.toasts} onDismiss={api.dismissToast} />
    </div>
  );
}
