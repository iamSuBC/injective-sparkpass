import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Coins, Fuel, Info, ScrollText, Ticket, Wallet } from 'lucide-react';
import type { Campaign } from '../lib/types';
import type { SparkPassApi } from '../lib/useSparkPass';
import { fmtUsd, shortAddress } from '../lib/format';
import { loc, useI18n } from '../lib/i18n';
import { CouponCard } from './CouponCard';

interface ClaimCenterProps {
  api: SparkPassApi;
}

export function ClaimCenter({ api }: ClaimCenterProps) {
  const { state } = api;
  const { lang, t } = useI18n();
  const [busyId, setBusyId] = useState<number | null>(null);

  const claimedCount = state.coupons.length;
  const remainingGas = state.coupons.reduce((sum, coupon) => {
    const c = state.campaigns.find((x) => x.id === coupon.campaignId);
    return sum + (c ? Math.max(0, c.freeGasUses - coupon.gasUsed) : 0);
  }, 0);

  const handleClaim = (campaign: Campaign) => {
    if (busyId !== null) return;
    setBusyId(campaign.id);
    window.setTimeout(() => {
      const res = api.claim(campaign.id);
      setBusyId(null);
      if (res.ok) {
        const name = loc(lang, campaign.name, campaign.nameI18n);
        api.pushToast({
          tone: 'success',
          title: t('claim.toastOk'),
          message: t('claim.toastOkMsg', { name, block: res.block ?? 0 }),
        });
      } else {
        api.pushToast({ tone: 'warn', title: t('claim.toastFail'), message: res.error });
      }
    }, 720);
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="kicker">CLAIM CENTER</span>
          <h1 className="page-title">{t('claim.title')}</h1>
          <p className="page-sub">{t('claim.sub')}</p>
        </div>

        <div className="wallet-strip">
          <div className="wallet-strip__item">
            <span className="wallet-strip__icon">
              <Wallet size={15} />
            </span>
            <div>
              <em>{t('claim.myAddress')}</em>
              <b>{shortAddress(state.user.address)}</b>
            </div>
          </div>
          <div className="wallet-strip__item">
            <span className="wallet-strip__icon wallet-strip__icon--cyan">
              <Ticket size={15} />
            </span>
            <div>
              <em>{t('claim.passes')}</em>
              <b>{t('claim.passCount', { n: claimedCount })}</b>
            </div>
          </div>
          <div className="wallet-strip__item">
            <span className="wallet-strip__icon wallet-strip__icon--green">
              <Fuel size={15} />
            </span>
            <div>
              <em>{t('claim.freeGasLeft')}</em>
              <b>{t('claim.usesCount', { n: remainingGas })}</b>
            </div>
          </div>
          <div className="wallet-strip__item">
            <span className="wallet-strip__icon wallet-strip__icon--amber">
              <Coins size={15} />
            </span>
            <div>
              <em>{t('claim.totalRebates')}</em>
              <b>{fmtUsd(state.user.totalRebate)}</b>
            </div>
          </div>
        </div>
      </div>

      {state.coupons.length > 0 && (
        <motion.div className="my-coupons" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <span className="my-coupons__label">{t('claim.myPasses')}</span>
          <div className="my-coupons__list">
            {state.coupons.map((coupon) => {
              const c = state.campaigns.find((x) => x.id === coupon.campaignId);
              if (!c) return null;
              const left = Math.max(0, c.freeGasUses - coupon.gasUsed);
              const usable = left > 0 && c.active && c.expiry > Date.now();
              return (
                <button
                  key={coupon.campaignId}
                  className={`my-coupon-chip ${usable ? '' : 'is-dead'}`}
                  onClick={() => api.goTrade(coupon.campaignId)}
                  disabled={!usable}
                >
                  <i className={`dot dot--${c.theme}`} />
                  <span>{loc(lang, c.name, c.nameI18n)}</span>
                  <b>{left > 0 ? t('claim.left', { n: left }) : t('claim.usedUp')}</b>
                  {usable && <ArrowRight size={13} />}
                </button>
              );
            })}
          </div>
        </motion.div>
      )}

      <div className="coupon-grid">
        {state.campaigns.map((campaign, i) => {
          const coupon = state.coupons.find((x) => x.campaignId === campaign.id);
          return (
            <motion.div
              key={campaign.id}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: i * 0.06 }}
            >
              <CouponCard
                campaign={campaign}
                coupon={coupon}
                mode="claim"
                busy={busyId === campaign.id}
                onClaim={() => handleClaim(campaign)}
                onUse={() => api.goTrade(campaign.id)}
              />
            </motion.div>
          );
        })}
      </div>

      <div className="claim-note">
        <Info size={15} />
        <span>
          {t('claim.note1')}
          <code>contracts/src/SparkPass.sol</code>
          {t('claim.note2')}
        </span>
        <button className="link-btn" onClick={() => api.setView('ledger')}>
          <ScrollText size={14} />
          {t('claim.viewLedger')}
        </button>
      </div>
    </div>
  );
}
