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
  const { lang } = useI18n();
  const en = lang === 'en';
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
        const name = loc(lang, campaign.name, campaign.nameEn);
        api.pushToast({
          tone: 'success',
          title: en ? 'Pass claimed' : '领取成功',
          message: en ? `"${name}" is in your wallet · block #${res.block}` : `「${name}」已进入券包 · 区块 #${res.block}`,
        });
      } else {
        api.pushToast({ tone: 'warn', title: en ? 'Claim failed' : '领取失败', message: res.error });
      }
    }, 720);
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="kicker">CLAIM CENTER</span>
          <h1 className="page-title">{en ? 'Claim Center' : '领券中心'}</h1>
          <p className="page-sub">
            {en
              ? 'Pick a pass and head straight to the trading desk. One per address per campaign.'
              : '挑一张体验券，领完直接去体验交易台用。每个地址每个活动限领 1 张。'}
          </p>
        </div>

        <div className="wallet-strip">
          <div className="wallet-strip__item">
            <span className="wallet-strip__icon">
              <Wallet size={15} />
            </span>
            <div>
              <em>{en ? 'My address' : '我的地址'}</em>
              <b>{shortAddress(state.user.address)}</b>
            </div>
          </div>
          <div className="wallet-strip__item">
            <span className="wallet-strip__icon wallet-strip__icon--cyan">
              <Ticket size={15} />
            </span>
            <div>
              <em>{en ? 'Passes' : '已领券'}</em>
              <b>{en ? `${claimedCount}` : `${claimedCount} 张`}</b>
            </div>
          </div>
          <div className="wallet-strip__item">
            <span className="wallet-strip__icon wallet-strip__icon--green">
              <Fuel size={15} />
            </span>
            <div>
              <em>{en ? 'Free gas left' : '剩余免 Gas'}</em>
              <b>{en ? `${remainingGas} uses` : `${remainingGas} 次`}</b>
            </div>
          </div>
          <div className="wallet-strip__item">
            <span className="wallet-strip__icon wallet-strip__icon--amber">
              <Coins size={15} />
            </span>
            <div>
              <em>{en ? 'Total rebates' : '累计返现'}</em>
              <b>{fmtUsd(state.user.totalRebate)}</b>
            </div>
          </div>
        </div>
      </div>

      {state.coupons.length > 0 && (
        <motion.div className="my-coupons" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <span className="my-coupons__label">{en ? 'My passes' : '我的券包'}</span>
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
                  <span>{loc(lang, c.name, c.nameEn)}</span>
                  <b>{left > 0 ? (en ? `${left} left` : `剩 ${left} 次`) : en ? 'Used up' : '已用完'}</b>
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
          {en ? (
            <>
              Passes are ERC-1155 SBTs and cannot be transferred. Rebates come from the campaign budget, capped by fee
              share and a per-user limit. The demo uses a simulated ledger whose rules match{' '}
              <code>contracts/src/SparkPass.sol</code>.
            </>
          ) : (
            <>
              券是 ERC-1155 SBT，不可转赠；返现来自活动预算，按手续费比例与单人上限自动封顶。演示环境使用模拟账本，规则与
              <code>contracts/src/SparkPass.sol</code> 一致。
            </>
          )}
        </span>
        <button className="link-btn" onClick={() => api.setView('ledger')}>
          <ScrollText size={14} />
          {en ? 'View ledger' : '看链上账本'}
        </button>
      </div>
    </div>
  );
}
