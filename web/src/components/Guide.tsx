import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Compass, X } from 'lucide-react';
import type { SparkPassApi } from '../lib/useSparkPass';
import { useI18n, type MessageKey } from '../lib/i18n';

interface GuideProps {
  api: SparkPassApi;
}

interface GuideStep {
  key: string;
  titleKey: MessageKey;
  hintKey: MessageKey;
  done: boolean;
  action: () => void;
}

/** First-run guide: a small pill that walks a new visitor through claim → redeem → inspect. */
export function Guide({ api }: GuideProps) {
  const { state } = api;
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  if (state.guideHidden) return null;

  const claimed = state.coupons.length > 0;
  const traded = state.user.totalGasSaved > 0;
  const peeked = Boolean(state.visited?.sponsor || state.visited?.ledger);

  const usable = state.coupons.find((coupon) => {
    const c = state.campaigns.find((x) => x.id === coupon.campaignId);
    return c && c.active && c.expiry > Date.now() && coupon.gasUsed < c.freeGasUses;
  });

  const steps: GuideStep[] = [
    {
      key: 'claim',
      titleKey: 'guide.step1t',
      hintKey: 'guide.step1h',
      done: claimed,
      action: () => {
        api.setView('claim');
        setOpen(false);
      },
    },
    {
      key: 'trade',
      titleKey: 'guide.step2t',
      hintKey: 'guide.step2h',
      done: traded,
      action: () => {
        if (usable) api.goTrade(usable.campaignId);
        else api.setView('claim');
        setOpen(false);
      },
    },
    {
      key: 'peek',
      titleKey: 'guide.step3t',
      hintKey: 'guide.step3h',
      done: peeked,
      action: () => {
        api.setView(state.visited?.sponsor ? 'ledger' : 'sponsor');
        setOpen(false);
      },
    },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  const allDone = doneCount === steps.length;
  const nextKey = steps.find((s) => !s.done)?.key;

  return (
    <div className="guide">
      <AnimatePresence>
        {open && (
          <motion.div
            className="guide__panel"
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.18 }}
          >
            <div className="guide__head">
              <div>
                <b>{allDone ? t('guide.allDone') : t('guide.head')}</b>
                <span>{allDone ? t('guide.doneSub') : t('guide.headSub')}</span>
              </div>
              <button className="guide__close" onClick={api.dismissGuide} aria-label={t('guide.hide')}>
                <X size={14} />
              </button>
            </div>
            <ol className="guide__steps">
              {steps.map((step, i) => (
                <li
                  key={step.key}
                  className={step.done ? 'is-done' : step.key === nextKey ? 'is-next' : ''}
                >
                  <button className="guide__step" onClick={step.action}>
                    <span className="guide__dot">{step.done ? <Check size={12} /> : i + 1}</span>
                    <span className="guide__text">
                      <b>{t(step.titleKey)}</b>
                      <em>{t(step.hintKey)}</em>
                    </span>
                    {!step.done && <ArrowRight size={14} />}
                  </button>
                </li>
              ))}
            </ol>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        className={`guide__pill ${allDone ? 'is-done' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={t('guide.aria')}
      >
        {allDone ? <Check size={15} /> : <Compass size={15} />}
        <span>{allDone ? t('guide.allDone') : t('guide.pill')}</span>
        <span className="guide__count">{doneCount}/3</span>
      </button>
    </div>
  );
}
