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
  const { lang } = useI18n();
  const en = lang === 'en';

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
              <span>{en ? 'Injective Experience Pass · concept demo' : 'Injective 体验券 · 概念 demo'}</span>
            </div>
          </div>
          <p>
            {en ? (
              <>
                Don&apos;t airdrop — drop experience passes. The demo ledger lives in your browser and can be reset from
                the On-chain Ledger page; contract source and 27 tests are in{' '}
                <a
                  href="https://github.com/iamSuBC/injective-sparkpass/tree/main/contracts"
                  target="_blank"
                  rel="noreferrer"
                >
                  GitHub · contracts/
                </a>
                . Not investment advice.
              </>
            ) : (
              <>
                不撒币，发体验券。演示账本保存在浏览器本地，可在「链上账本」一键重置；合约源码与 27 个测试见{' '}
                <a
                  href="https://github.com/iamSuBC/injective-sparkpass/tree/main/contracts"
                  target="_blank"
                  rel="noreferrer"
                >
                  GitHub · contracts/
                </a>
                ，非投资建议。
              </>
            )}
          </p>
          <span className="footer-meta">Season 0 · Injective Testnet 1439</span>
        </div>
      </footer>

      <Guide api={api} />
      <Toasts toasts={api.toasts} onDismiss={api.dismissToast} />
    </div>
  );
}
