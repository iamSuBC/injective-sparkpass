import { ArrowRight, Check, Clock, Coins, Fuel, Percent, Zap } from 'lucide-react';
import type { Campaign, UserCoupon } from '../lib/types';
import { fmtUsd, pct, timeLeft } from '../lib/format';

interface CouponCardProps {
  campaign: Campaign;
  coupon?: UserCoupon;
  mode?: 'claim' | 'hero' | 'compact';
  busy?: boolean;
  onClaim?: () => void;
  onUse?: () => void;
}

export function CouponCard({ campaign, coupon, mode = 'claim', busy = false, onClaim, onUse }: CouponCardProps) {
  const claimed = Boolean(coupon);
  const remaining = coupon ? Math.max(0, campaign.freeGasUses - coupon.gasUsed) : campaign.freeGasUses;
  const exhausted = claimed && remaining === 0;
  const expired = Date.now() >= campaign.expiry;
  const soldOut = !claimed && campaign.claimedCount >= campaign.claimLimit;
  const usable = claimed && !exhausted && !expired && campaign.active;
  const budgetPct = campaign.rebateBudget > 0 ? Math.min(100, (campaign.rebateSpent / campaign.rebateBudget) * 100) : 0;

  let actionLabel = '立即领取';
  let actionIcon = <Zap size={15} />;
  let actionDisabled = false;
  let action: (() => void) | undefined = onClaim;

  if (busy) {
    actionLabel = '上链确认中…';
    actionDisabled = true;
  } else if (claimed) {
    if (usable) {
      actionLabel = '去使用';
      actionIcon = <ArrowRight size={15} />;
      action = onUse;
    } else if (exhausted) {
      actionLabel = '次数已用完';
      actionIcon = <Check size={15} />;
      actionDisabled = true;
    } else if (expired) {
      actionLabel = '已过期';
      actionDisabled = true;
    } else {
      actionLabel = '活动已暂停';
      actionDisabled = true;
    }
  } else if (expired) {
    actionLabel = '已结束';
    actionDisabled = true;
  } else if (!campaign.active) {
    actionLabel = '活动已暂停';
    actionDisabled = true;
  } else if (soldOut) {
    actionLabel = '已领完';
    actionDisabled = true;
  }

  const stamp = claimed ? (exhausted ? '已用完' : expired ? '已过期' : '已领取') : null;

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
          <h3 className="ticket__title">{campaign.name}</h3>
          {campaign.tag && !claimed && <span className="ticket__tag">{campaign.tag}</span>}
          {claimed && mode === 'compact' && (
            <span className="ticket__tag">{exhausted ? '已用完' : expired ? '已过期' : '已领取'}</span>
          )}
        </div>

        {mode !== 'compact' && <p className="ticket__desc">{campaign.description}</p>}

        <div className="ticket__perks">
          <span className="perk">
            <Fuel size={13} />
            免 Gas <b>×{campaign.freeGasUses}</b>
          </span>
          <span className="perk">
            <Percent size={13} />
            手续费返现 <b>{pct(campaign.rebateBps)}</b>
          </span>
          {mode !== 'compact' && (
            <span className="perk perk--ghost">
              <Coins size={13} />
              单人上限 <b>${campaign.rebateCapPerUser}</b>
            </span>
          )}
        </div>

        {mode === 'claim' && (
          <div className="ticket__budget">
            <div className="ticket__budget-head">
              <span>返现池已用</span>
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
              剩余免 Gas <b>{remaining}</b> / {campaign.freeGasUses} 次
            </span>
            <span>
              已返现 <b>{fmtUsd(coupon?.rebateEarned ?? 0)}</b>
            </span>
          </div>
        )}
      </div>

      <div className="ticket__stub">
        <div className="ticket__stub-left">
          <span className="ticket__sponsor">{campaign.sponsor}</span>
          <span className="ticket__expiry">
            <Clock size={12} />
            {timeLeft(campaign.expiry)}
            {mode === 'claim' && ` · 已领 ${campaign.claimedCount}/${campaign.claimLimit}`}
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
          <span className="ticket__stub-mark">仅限 INJECTIVE</span>
        )}
      </div>

      {stamp && <div className="ticket__stamp">{stamp}</div>}
    </article>
  );
}
