import { ArrowRight, Check, Clock, Coins, Fuel, Percent, Zap } from 'lucide-react';
import type { Campaign, UserCoupon } from '../lib/types';
import { fmtUsd, pct, timeLeft } from '../lib/format';
import { loc, useI18n } from '../lib/i18n';

interface CouponCardProps {
  campaign: Campaign;
  coupon?: UserCoupon;
  mode?: 'claim' | 'hero' | 'compact';
  busy?: boolean;
  onClaim?: () => void;
  onUse?: () => void;
}

export function CouponCard({ campaign, coupon, mode = 'claim', busy = false, onClaim, onUse }: CouponCardProps) {
  const { lang } = useI18n();
  const en = lang === 'en';
  const claimed = Boolean(coupon);
  const remaining = coupon ? Math.max(0, campaign.freeGasUses - coupon.gasUsed) : campaign.freeGasUses;
  const exhausted = claimed && remaining === 0;
  const expired = Date.now() >= campaign.expiry;
  const soldOut = !claimed && campaign.claimedCount >= campaign.claimLimit;
  const usable = claimed && !exhausted && !expired && campaign.active;
  const budgetPct = campaign.rebateBudget > 0 ? Math.min(100, (campaign.rebateSpent / campaign.rebateBudget) * 100) : 0;

  let actionLabel = en ? 'Claim now' : '立即领取';
  let actionIcon = <Zap size={15} />;
  let actionDisabled = false;
  let action: (() => void) | undefined = onClaim;

  if (busy) {
    actionLabel = en ? 'Confirming…' : '上链确认中…';
    actionDisabled = true;
  } else if (claimed) {
    if (usable) {
      actionLabel = en ? 'Use it' : '去使用';
      actionIcon = <ArrowRight size={15} />;
      action = onUse;
    } else if (exhausted) {
      actionLabel = en ? 'No uses left' : '次数已用完';
      actionIcon = <Check size={15} />;
      actionDisabled = true;
    } else if (expired) {
      actionLabel = en ? 'Expired' : '已过期';
      actionDisabled = true;
    } else {
      actionLabel = en ? 'Paused' : '活动已暂停';
      actionDisabled = true;
    }
  } else if (expired) {
    actionLabel = en ? 'Ended' : '已结束';
    actionDisabled = true;
  } else if (!campaign.active) {
    actionLabel = en ? 'Paused' : '活动已暂停';
    actionDisabled = true;
  } else if (soldOut) {
    actionLabel = en ? 'Sold out' : '已领完';
    actionDisabled = true;
  }

  const stamp = claimed ? (exhausted ? (en ? 'Used up' : '已用完') : expired ? (en ? 'Expired' : '已过期') : en ? 'Claimed' : '已领取') : null;
  const stampShort = exhausted ? (en ? 'Used up' : '已用完') : expired ? (en ? 'Expired' : '已过期') : en ? 'Claimed' : '已领取';

  return (
    <article
      className={`ticket ticket--${campaign.theme} ticket--${mode} ${claimed ? 'is-claimed' : ''} ${
        exhausted || expired ? 'is-dead' : ''
      }`}
    >
      <div className="ticket__body">
        <Zap className="ticket__watermark" size={150} strokeWidth={1.2} aria-hidden="true" />
        <div className="ticket__top">
          <span className="ticket__partner">
            <i className="ticket__dot" />
            {campaign.partner}
          </span>
          <span className="ticket__id">#SP-{String(campaign.id).padStart(4, '0')}</span>
        </div>

        <div className="ticket__title-row">
          <h3 className="ticket__title">{loc(lang, campaign.name, campaign.nameEn)}</h3>
          {campaign.tag && !claimed && <span className="ticket__tag">{loc(lang, campaign.tag, campaign.tagEn)}</span>}
          {claimed && mode === 'compact' && <span className="ticket__tag">{stampShort}</span>}
        </div>

        {mode !== 'compact' && <p className="ticket__desc">{loc(lang, campaign.description, campaign.descriptionEn)}</p>}

        <div className="ticket__perks">
          <span className="perk">
            <Fuel size={13} />
            {en ? 'Free gas' : '免 Gas'} <b>×{campaign.freeGasUses}</b>
          </span>
          <span className="perk">
            <Percent size={13} />
            {en ? 'Fee rebate' : '手续费返现'} <b>{pct(campaign.rebateBps)}</b>
          </span>
          {mode !== 'compact' && (
            <span className="perk perk--ghost">
              <Coins size={13} />
              {en ? 'Per-user cap' : '单人上限'} <b>${campaign.rebateCapPerUser}</b>
            </span>
          )}
        </div>

        {mode === 'claim' && (
          <div className="ticket__budget">
            <div className="ticket__budget-head">
              <span>{en ? 'Rebate pool used' : '返现池已用'}</span>
              <b>
                {fmtUsd(campaign.rebateSpent)} / {fmtUsd(campaign.rebateBudget, 0)}
              </b>
            </div>
            <div className="bar">
              <i style={{ width: `${budgetPct}%` }} />
            </div>
          </div>
        )}

        {mode === 'compact' && claimed && (
          <div className="ticket__mini-progress">
            <span>
              {en ? 'Free gas left ' : '剩余免 Gas '}
              <b>{remaining}</b> / {campaign.freeGasUses} {en ? 'uses' : '次'}
            </span>
            <span>
              {en ? 'Rebated ' : '已返现 '}
              <b>{fmtUsd(coupon?.rebateEarned ?? 0)}</b>
            </span>
          </div>
        )}
      </div>

      <div className="ticket__stub">
        <div className="ticket__stub-left">
          <span className="ticket__sponsor">{loc(lang, campaign.sponsor, campaign.sponsorEn)}</span>
          <span className="ticket__expiry">
            <Clock size={12} />
            {timeLeft(campaign.expiry, lang)}
            {mode === 'claim' &&
              (en
                ? ` · ${campaign.claimedCount}/${campaign.claimLimit} claimed`
                : ` · 已领 ${campaign.claimedCount}/${campaign.claimLimit}`)}
          </span>
        </div>

        {mode === 'claim' ? (
          <button
            className={`ticket__cta ${usable ? 'ticket__cta--use' : ''}`}
            disabled={actionDisabled}
            onClick={action}
          >
            {busy && <i className="spinner" />}
            {!busy && actionIcon}
            {actionLabel}
          </button>
        ) : (
          <span className="ticket__stub-mark">{en ? 'INJECTIVE ONLY' : '仅限 INJECTIVE'}</span>
        )}
      </div>

      {stamp && <div className="ticket__stamp">{stamp}</div>}
    </article>
  );
}
