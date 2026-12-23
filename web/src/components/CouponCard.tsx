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
  const { lang, t } = useI18n();
  const claimed = Boolean(coupon);
  const remaining = coupon ? Math.max(0, campaign.freeGasUses - coupon.gasUsed) : campaign.freeGasUses;
  const exhausted = claimed && remaining === 0;
  const expired = Date.now() >= campaign.expiry;
  const soldOut = !claimed && campaign.claimedCount >= campaign.claimLimit;
  const usable = claimed && !exhausted && !expired && campaign.active;
  const budgetPct = campaign.rebateBudget > 0 ? Math.min(100, (campaign.rebateSpent / campaign.rebateBudget) * 100) : 0;

  let actionLabel = t('card.claimNow');
  let actionIcon = <Zap size={15} />;
  let actionDisabled = false;
  let action: (() => void) | undefined = onClaim;

  if (busy) {
    actionLabel = t('card.confirming');
    actionDisabled = true;
  } else if (claimed) {
    if (usable) {
      actionLabel = t('card.use');
      actionIcon = <ArrowRight size={15} />;
      action = onUse;
    } else if (exhausted) {
      actionLabel = t('card.noUses');
      actionIcon = <Check size={15} />;
      actionDisabled = true;
    } else if (expired) {
      actionLabel = t('card.expired');
      actionDisabled = true;
    } else {
      actionLabel = t('card.paused');
      actionDisabled = true;
    }
  } else if (expired) {
    actionLabel = t('card.ended');
    actionDisabled = true;
  } else if (!campaign.active) {
    actionLabel = t('card.paused');
    actionDisabled = true;
  } else if (soldOut) {
    actionLabel = t('card.soldOut');
    actionDisabled = true;
  }

  const stampShort = exhausted ? t('card.usedUp') : expired ? t('card.expired') : t('card.claimed');
  const stamp = claimed ? stampShort : null;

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
          <h3 className="ticket__title">{loc(lang, campaign.name, campaign.nameI18n)}</h3>
          {campaign.tag && !claimed && <span className="ticket__tag">{loc(lang, campaign.tag, campaign.tagI18n)}</span>}
          {claimed && mode === 'compact' && <span className="ticket__tag">{stampShort}</span>}
        </div>

        {mode !== 'compact' && (
          <p className="ticket__desc">{loc(lang, campaign.description, campaign.descriptionI18n)}</p>
        )}

        <div className="ticket__perks">
          <span className="perk">
            <Fuel size={13} />
            {t('card.freeGas')} <b>×{campaign.freeGasUses}</b>
          </span>
          <span className="perk">
            <Percent size={13} />
            {t('card.rebate')} <b>{pct(campaign.rebateBps)}</b>
          </span>
          {mode !== 'compact' && (
            <span className="perk perk--ghost">
              <Coins size={13} />
              {t('card.cap')} <b>${campaign.rebateCapPerUser}</b>
            </span>
          )}
        </div>

        {mode === 'claim' && (
          <div className="ticket__budget">
            <div className="ticket__budget-head">
              <span>{t('card.poolUsed')}</span>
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
              {t('card.freeGasLeft')} <b>{remaining}</b> / {campaign.freeGasUses} {t('card.uses')}
            </span>
            <span>
              {t('card.rebated')} <b>{fmtUsd(coupon?.rebateEarned ?? 0)}</b>
            </span>
          </div>
        )}
      </div>

      <div className="ticket__stub">
        <div className="ticket__stub-left">
          <span className="ticket__sponsor">{loc(lang, campaign.sponsor, campaign.sponsorI18n)}</span>
          <span className="ticket__expiry">
            <Clock size={12} />
            {timeLeft(campaign.expiry, lang)}
            {mode === 'claim' &&
              ` · ${t('card.claimedSuffix', { a: campaign.claimedCount, b: campaign.claimLimit })}`}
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
          <span className="ticket__stub-mark">{t('card.injectiveOnly')}</span>
        )}
      </div>

      {stamp && <div className="ticket__stamp">{stamp}</div>}
    </article>
  );
}
