import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  CircleDollarSign,
  Fingerprint,
  Fuel,
  Gauge,
  LayoutDashboard,
  Percent,
  ShieldCheck,
  Sparkles,
  Ticket,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import type { Campaign } from '../lib/types';
import { useI18n, type MessageKey } from '../lib/i18n';
import { CouponCard } from './CouponCard';

interface LandingProps {
  campaigns: Campaign[];
  onGoClaim: () => void;
  onGoSponsor: () => void;
  onGoLedger: () => void;
}

const STEPS: Array<{ no: string; icon: typeof Ticket; title: MessageKey; text: MessageKey; tag: MessageKey }> = [
  { no: '01', icon: Ticket, title: 'step1.title', text: 'step1.text', tag: 'step1.tag' },
  { no: '02', icon: Fuel, title: 'step2.title', text: 'step2.text', tag: 'step2.tag' },
  { no: '03', icon: CircleDollarSign, title: 'step3.title', text: 'step3.text', tag: 'step3.tag' },
];

const AIRDROP_POINTS: MessageKey[] = ['why.airdrop1', 'why.airdrop2', 'why.airdrop3', 'why.airdrop4'];
const PASS_POINTS: MessageKey[] = ['why.pass1', 'why.pass2', 'why.pass3', 'why.pass4'];

const INJECTIVE_EDGE: Array<{ icon: typeof Fuel; title: MessageKey; text: MessageKey }> = [
  { icon: Fuel, title: 'edge1.title', text: 'edge1.text' },
  { icon: Fingerprint, title: 'edge2.title', text: 'edge2.text' },
  { icon: Percent, title: 'edge3.title', text: 'edge3.text' },
  { icon: Gauge, title: 'edge4.title', text: 'edge4.text' },
];

export function Landing({ campaigns, onGoClaim, onGoSponsor, onGoLedger }: LandingProps) {
  const { lang, t } = useI18n();
  const [c1, c2, c3] = campaigns;
  const titleClass = lang === 'zh' ? '' : lang === 'en' ? 'hero-title--en' : 'hero-title--intl';

  return (
    <div className="landing">
      {/* ------------------------------- Hero ------------------------------- */}
      <section className="hero">
        <div className="hero-copy">
          <motion.span
            className="eyebrow"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <Sparkles size={14} />
            {t('hero.eyebrow')}
          </motion.span>

          <motion.h1
            className={`hero-title ${titleClass}`}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.06 }}
          >
            {t('hero.title1')}
            <br />
            <span className="grad-text">{t('hero.title2')}</span>
          </motion.h1>

          <motion.p
            className="hero-sub"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.14 }}
          >
            {t('hero.sub1')}
            <br className="hide-mobile" /> {t('hero.sub2')}
          </motion.p>

          <motion.div
            className="hero-cta"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <button className="btn btn-primary btn-lg" onClick={onGoClaim}>
              <Ticket size={17} />
              {t('hero.cta1')}
              <ArrowRight size={16} />
            </button>
            <button className="btn btn-ghost btn-lg" onClick={onGoSponsor}>
              <LayoutDashboard size={16} />
              {t('hero.cta2')}
            </button>
          </motion.div>

          <motion.div
            className="hero-trust"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <span>
              <ShieldCheck size={14} /> {t('hero.trust1')}
            </span>
            <span>
              <Fuel size={14} /> {t('hero.trust2')}
            </span>
            <span>
              <Percent size={14} /> {t('hero.trust3')}
            </span>
          </motion.div>
        </div>

        <div className="hero-stage" aria-hidden="true">
          <div className="stage-glow" />
          <div className="stage-ring stage-ring--one" />
          <div className="stage-ring stage-ring--two" />

          {c1 && (
            <div className="stage-ticket stage-ticket--one">
              <CouponCard campaign={c1} mode="hero" />
            </div>
          )}
          {c2 && (
            <div className="stage-ticket stage-ticket--two">
              <CouponCard campaign={c2} mode="hero" />
            </div>
          )}
          {c3 && (
            <div className="stage-ticket stage-ticket--three">
              <CouponCard campaign={c3} mode="hero" />
            </div>
          )}

          <div className="float-chip float-chip--rebate">
            <span className="float-chip__icon float-chip__icon--amber">
              <CircleDollarSign size={15} />
            </span>
            <div>
              <em>RebatePaid</em>
              <b>+$0.40 USDC</b>
            </div>
          </div>
          <div className="float-chip float-chip--gas">
            <span className="float-chip__icon float-chip__icon--cyan">
              <Fuel size={15} />
            </span>
            <div>
              <em>GasSponsored</em>
              <b>0.0000104 INJ</b>
            </div>
          </div>
          <div className="float-chip float-chip--claimed">
            <span className="float-chip__icon float-chip__icon--violet">
              <Ticket size={15} />
            </span>
            <div>
              <em>CouponClaimed</em>
              <b>{t('hero.chip')}</b>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------- Stats ------------------------------ */}
      <motion.section
        className="stats-strip"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.24 }}
      >
        <div className="stat">
          <b>0.16 gwei</b>
          <span>{t('stats.1')}</span>
        </div>
        <div className="stat">
          <b>0.59s</b>
          <span>{t('stats.2')}</span>
        </div>
        <div className="stat">
          <b>40%</b>
          <span>{t('stats.3')}</span>
        </div>
        <div className="stat">
          <b>100%</b>
          <span>{t('stats.4')}</span>
        </div>
      </motion.section>

      {/* ---------------------------- How it works -------------------------- */}
      <section className="section">
        <div className="section-head">
          <span className="kicker">HOW IT WORKS</span>
          <h2 className="h2">{t('how.h2')}</h2>
          <p className="lead">{t('how.lead')}</p>
        </div>

        <div className="steps-grid">
          {STEPS.map((step, i) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.no}
                className="step-card"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.3 + i * 0.08 }}
              >
                <div className="step-card__top">
                  <span className="step-card__no">{step.no}</span>
                  <span className="step-card__icon">
                    <Icon size={19} />
                  </span>
                </div>
                <h3>{t(step.title)}</h3>
                <p>{t(step.text)}</p>
                <span className="step-card__tag">{t(step.tag)}</span>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* --------------------------- Why not airdrop ------------------------ */}
      <section className="section">
        <div className="section-head">
          <span className="kicker">WHY NOT AIRDROP</span>
          <h2 className="h2">{t('why.h2')}</h2>
        </div>

        <div className="compare">
          <motion.div
            className="compare-col compare-col--old"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, delay: 0.35 }}
          >
            <div className="compare-col__head">
              <span className="compare-col__badge">{t('why.airdropBadge')}</span>
              <h3>{t('why.airdropTitle')}</h3>
            </div>
            <ul>
              {AIRDROP_POINTS.map((key) => (
                <li key={key}>
                  <span className="compare-x">
                    <X size={13} />
                  </span>
                  {t(key)}
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            className="compare-col compare-col--new"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, delay: 0.41 }}
          >
            <div className="compare-col__head">
              <span className="compare-col__badge compare-col__badge--new">
                <Zap size={13} /> {t('why.passBadge')}
              </span>
              <h3>{t('why.passTitle')}</h3>
            </div>
            <ul>
              {PASS_POINTS.map((key) => (
                <li key={key}>
                  <span className="compare-check">
                    <Check size={13} />
                  </span>
                  {t(key)}
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      </section>

      {/* -------------------------- Injective edge -------------------------- */}
      <section className="section">
        <div className="section-head">
          <span className="kicker">BUILT FOR INJECTIVE</span>
          <h2 className="h2">{t('edge.h2')}</h2>
          <p className="lead">{t('edge.lead')}</p>
        </div>

        <div className="edge-grid">
          {INJECTIVE_EDGE.map((edge, i) => {
            const Icon = edge.icon;
            return (
              <motion.div
                key={edge.title}
                className="edge-card"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.45 + i * 0.06 }}
              >
                <span className="edge-card__icon">
                  <Icon size={18} />
                </span>
                <h3>{t(edge.title)}</h3>
                <p>{t(edge.text)}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* ------------------------------- CTA -------------------------------- */}
      <section className="cta-band">
        <div className="cta-band__glow" />
        <div className="cta-band__copy">
          <span className="kicker">NEXT SEASON</span>
          <h2>{t('cta.h2')}</h2>
          <p>{t('cta.p')}</p>
        </div>
        <div className="cta-band__actions">
          <button className="btn btn-primary btn-lg" onClick={onGoClaim}>
            <Ticket size={17} />
            {t('cta.btn1')}
            <ArrowRight size={16} />
          </button>
          <button className="btn btn-ghost" onClick={onGoLedger}>
            <TrendingUp size={16} />
            {t('cta.btn2')}
          </button>
        </div>
      </section>
    </div>
  );
}
