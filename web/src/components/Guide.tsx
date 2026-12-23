import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Compass, X } from 'lucide-react';
import type { SparkPassApi } from '../lib/useSparkPass';
import { useI18n } from '../lib/i18n';

interface GuideProps {
  api: SparkPassApi;
}

/** First-run guide: a small pill that walks a new visitor through claim → redeem → inspect. */
export function Guide({ api }: GuideProps) {
  const { state } = api;
  const { lang } = useI18n();
  const en = lang === 'en';
  const [open, setOpen] = useState(false);

  if (state.guideHidden) return null;

  const claimed = state.coupons.length > 0;
  const traded = state.user.totalGasSaved > 0;
  const peeked = Boolean(state.visited?.sponsor || state.visited?.ledger);

  const usable = state.coupons.find((coupon) => {
    const c = state.campaigns.find((x) => x.id === coupon.campaignId);
    return c && c.active && c.expiry > Date.now() && coupon.gasUsed < c.freeGasUses;
  });

  const steps = [
    {
      key: 'claim',
      title: en ? 'Claim a pass' : '领一张体验券',
      hint: en ? 'SBT pass, non-transferable' : 'SBT 券，不可转赠',
      done: claimed,
      action: () => {
        api.setView('claim');
        setOpen(false);
      },
    },
    {
      key: 'trade',
      title: en ? 'Trade once with the pass' : '用券完成一笔交易',
      hint: en ? 'Free gas + fee rebate' : '免 Gas + 手续费返现',
      done: traded,
      action: () => {
        if (usable) api.goTrade(usable.campaignId);
        else api.setView('claim');
        setOpen(false);
      },
    },
    {
      key: 'peek',
      title: en ? 'Explore the console & ledger' : '逛逛活动后台与账本',
      hint: en ? 'See how budget is redeemed' : '看预算怎么被核销',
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
                <b>{allDone ? (en ? 'All done' : '体验完成') : en ? 'SparkPass in 3 steps' : '3 步体验 SparkPass'}</b>
                <span>
                  {allDone
                    ? en
                      ? "You've claimed, redeemed and checked the books."
                      : '你已经走完领券、核销、查账全流程。'
                    : en
                      ? 'Follow along — about 30 seconds.'
                      : '跟着做一遍，大约 30 秒。'}
                </span>
              </div>
              <button
                className="guide__close"
                onClick={api.dismissGuide}
                aria-label={en ? 'Hide this guide' : '不再显示引导'}
              >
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
                      <b>{step.title}</b>
                      <em>{step.hint}</em>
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
        aria-label={en ? 'Quick tour' : '新手引导'}
      >
        {allDone ? <Check size={15} /> : <Compass size={15} />}
        <span>{allDone ? (en ? 'Done' : '体验完成') : en ? 'Quick tour' : '新手引导'}</span>
        <span className="guide__count">{doneCount}/3</span>
      </button>
    </div>
  );
}
