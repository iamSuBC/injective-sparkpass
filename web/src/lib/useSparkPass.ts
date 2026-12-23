import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ActionResult,
  Campaign,
  DemoState,
  LedgerEvent,
  Localized,
  NewCampaignInput,
  TradeInput,
  TradeResult,
  View,
} from './types';
import { createSeedState, FEE_RATE, GAS_PER_USE_INJ, THEME_ORDER } from './data';
import { randomHex, round } from './format';
import { localize, loc, translate, useI18n, type Lang, type MessageKey } from './i18n';

export interface ToastItem {
  id: string;
  tone: 'success' | 'info' | 'warn' | 'error';
  title: string;
  message?: string;
}

function bumpToday(arr: number[]): number[] {
  const next = [...arr];
  next[next.length - 1] = (next[next.length - 1] ?? 0) + 1;
  return next;
}

function nextId(prefix: string): string {
  return `${prefix}-${randomHex(6)}`;
}

type Vars = Record<string, string | number>;

const STORAGE_KEY = 'sparkpass.demo.v3';

/** Restore the demo from localStorage so a refresh keeps your passes, budgets and ledger. Falls back to a fresh seed. */
function loadInitialState(): DemoState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<DemoState> | null;
      const usable =
        saved &&
        Array.isArray(saved.campaigns) &&
        saved.campaigns.length > 0 &&
        Array.isArray(saved.coupons) &&
        Array.isArray(saved.events) &&
        saved.user &&
        typeof saved.user.address === 'string' &&
        typeof saved.user.usdc === 'number' &&
        typeof saved.block === 'number' &&
        typeof saved.price === 'number' &&
        typeof saved.view === 'string' &&
        saved.campaigns.every((c) => c && typeof c.expiry === 'number') &&
        saved.campaigns.some((c) => c.expiry > Date.now());
      if (usable) return saved as DemoState;
    }
  } catch {
    /* corrupted or unavailable storage — fall through to a clean demo */
  }
  return createSeedState();
}

export function useSparkPass() {
  const { lang, t } = useI18n();
  const langRef = useRef<Lang>(lang);
  langRef.current = lang;
  const tRef = useRef(t);
  tRef.current = t;

  const [state, setState] = useState<DemoState>(() => loadInitialState());
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked (private mode) — the demo still works in memory */
    }
  }, [state]);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = randomHex(4);
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      window.setTimeout(() => dismissToast(id), 4200);
    },
    [dismissToast],
  );

  const setView = useCallback((view: View) => {
    setState((s) => {
      const visited =
        view === 'sponsor' || view === 'ledger' ? { ...(s.visited ?? {}), [view]: true } : s.visited;
      if (view !== 'trade') return { ...s, view, visited };
      const current = s.tradeCouponId;
      const currentUsable =
        current !== null &&
        s.coupons.some((c) => c.campaignId === current) &&
        s.campaigns.some(
          (c) =>
            c.id === current &&
            c.active &&
            c.expiry > Date.now() &&
            (s.coupons.find((x) => x.campaignId === current)?.gasUsed ?? 0) < c.freeGasUses,
        );
      if (currentUsable) return { ...s, view, visited };
      const firstUsable = s.coupons.find((coupon) => {
        const c = s.campaigns.find((x) => x.id === coupon.campaignId);
        return c && c.active && c.expiry > Date.now() && coupon.gasUsed < c.freeGasUses;
      });
      return { ...s, view, visited, tradeCouponId: firstUsable ? firstUsable.campaignId : current };
    });
  }, []);

  const goTrade = useCallback((campaignId: number) => {
    setState((s) => ({ ...s, tradeCouponId: campaignId, view: 'trade' }));
  }, []);

  const setTradeCoupon = useCallback((campaignId: number) => {
    setState((s) => ({ ...s, tradeCouponId: campaignId }));
  }, []);

  /** Ledger events store Chinese base text plus translations for every other locale. */
  const loc_ = useCallback((l: Lang, key: MessageKey, vars?: Vars) => translate(l, key, vars), []);

  const claim = useCallback((campaignId: number): ActionResult => {
    const E = tRef.current;
    const s = stateRef.current;
    const c = s.campaigns.find((x) => x.id === campaignId);
    if (!c) return { ok: false, error: E('err.campaignMissing') };
    if (!c.active) return { ok: false, error: E('err.campaignPaused') };
    if (Date.now() >= c.expiry) return { ok: false, error: E('err.campaignEnded') };
    if (c.claimedCount >= c.claimLimit) return { ok: false, error: E('err.soldOut') };
    if (s.coupons.some((x) => x.campaignId === campaignId)) {
      return { ok: false, error: E('err.alreadyClaimed') };
    }

    const block = s.block + 1;
    const txHash = randomHex();
    const now = Date.now();
    const detail = localize('evt.claimDetail', { name: loc('zh', c.name, c.nameI18n) });
    const detailI18n: Localized = {
      en: loc_('en', 'evt.claimDetail', { name: loc('en', c.name, c.nameI18n) }),
      ja: loc_('ja', 'evt.claimDetail', { name: loc('ja', c.name, c.nameI18n) }),
      ar: loc_('ar', 'evt.claimDetail', { name: loc('ar', c.name, c.nameI18n) }),
      vi: loc_('vi', 'evt.claimDetail', { name: loc('vi', c.name, c.nameI18n) }),
    };
    const amount = localize('evt.sbtPass');
    const event: LedgerEvent = {
      id: nextId('claim'),
      type: 'claim',
      block,
      txHash,
      timestamp: now,
      campaignId,
      user: s.user.address,
      title: 'CouponClaimed',
      detail: detail.zh,
      detailI18n,
      amount: amount.zh,
      amountI18n: amount.i18n,
      tone: 'neutral',
    };

    setState({
      ...s,
      block,
      campaigns: s.campaigns.map((x) =>
        x.id === campaignId
          ? { ...x, claimedCount: x.claimedCount + 1, dailyClaims: bumpToday(x.dailyClaims) }
          : x,
      ),
      coupons: [...s.coupons, { campaignId, claimedAt: now, gasUsed: 0, rebateEarned: 0 }],
      events: [event, ...s.events],
    });
    return { ok: true, txHash, block };
  }, [loc_]);

  const trade = useCallback(
    (input: TradeInput): { ok: true; result: TradeResult } | { ok: false; error: string } => {
      const E = tRef.current;
      const s = stateRef.current;
      const c = s.campaigns.find((x) => x.id === input.campaignId);
      const coupon = s.coupons.find((x) => x.campaignId === input.campaignId);
      if (!c) return { ok: false, error: E('err.pickClaimed') };
      if (!coupon) return { ok: false, error: E('err.notClaimed') };
      if (!c.active) return { ok: false, error: E('err.pausedNoRedeem') };
      if (Date.now() >= c.expiry) return { ok: false, error: E('err.couponExpired') };
      if (coupon.gasUsed >= c.freeGasUses) return { ok: false, error: E('err.usesExhausted') };
      if (c.gasBudget <= c.gasSpent) return { ok: false, error: E('err.gasPoolEmpty') };

      const amount = round(input.amount, 2);
      if (!Number.isFinite(amount) || amount < 10) return { ok: false, error: E('err.minAmount') };
      if (amount > 100_000) return { ok: false, error: E('err.maxAmount') };
      if (input.side === 'sell' && s.user.mockInj + 1e-6 < amount / s.price) {
        return { ok: false, error: E('err.notEnoughInj') };
      }

      const fee = round(amount * FEE_RATE, 6);
      const rawRebate = round((fee * c.rebateBps) / 10_000, 6);
      const budgetLeft = Math.max(0, round(c.rebateBudget - c.rebateSpent, 6));
      const capLeft = Math.max(0, round(c.rebateCapPerUser - coupon.rebateEarned, 6));
      const rebate = round(Math.min(rawRebate, budgetLeft, capLeft), 6);

      const gasCostInj = GAS_PER_USE_INJ;
      const gasCostUsd = gasCostInj * s.price;
      const usdcDelta =
        input.side === 'buy' ? -round(amount + fee - rebate, 6) : round(amount - fee + rebate, 6);
      const mockDelta =
        input.side === 'buy' ? amount / s.price : -Math.min(amount / s.price, s.user.mockInj);

      const block = s.block + 1;
      const txHash = randomHex();
      const now = Date.now();
      const newGasUsed = coupon.gasUsed + 1;
      const remainingUses = Math.max(0, c.freeGasUses - newGasUsed);
      const exhausted = remainingUses === 0;
      const amountLabel = `$${amount.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
      const tradeKey: MessageKey = input.side === 'buy' ? 'evt.tradeBuy' : 'evt.tradeSell';

      const mk = (key: MessageKey, varsFor: (l: Lang) => Vars = () => ({})) => {
        const i18n: Localized = {};
        for (const l of ['en', 'ja', 'ar', 'vi'] as const) {
          i18n[l] = loc_(l, key, varsFor(l));
        }
        return { zh: loc_('zh', key, varsFor('zh')), i18n };
      };

      const tradeDetail = mk(tradeKey, (l) => ({ name: loc(l, c.name, c.nameI18n), amount: amountLabel }));
      const feeAmount = mk('evt.fee', () => ({ v: `$${fee.toFixed(2)}` }));
      const rebateDetail = mk('evt.rebatePaid', () => ({ p: c.rebateBps / 100 }));
      const gasDetail = mk('evt.gasDetail');

      const events: LedgerEvent[] = [
        {
          id: nextId('trade'),
          type: 'trade',
          block,
          txHash,
          timestamp: now,
          campaignId: c.id,
          user: s.user.address,
          title: 'TradeSettled',
          detail: tradeDetail.zh,
          detailI18n: tradeDetail.i18n,
          amount: feeAmount.zh,
          amountI18n: feeAmount.i18n,
          tone: 'neutral',
        },
        {
          id: nextId('rebate'),
          type: 'rebate',
          block,
          txHash,
          timestamp: now,
          campaignId: c.id,
          user: s.user.address,
          title: 'RebatePaid',
          detail: rebateDetail.zh,
          detailI18n: rebateDetail.i18n,
          amount: `+$${rebate.toFixed(2)}`,
          tone: rebate > 0 ? 'plus' : 'neutral',
        },
        {
          id: nextId('gas'),
          type: 'gas',
          block,
          txHash,
          timestamp: now,
          campaignId: c.id,
          user: s.user.address,
          title: 'GasSponsored',
          detail: gasDetail.zh,
          detailI18n: gasDetail.i18n,
          amount: `${gasCostInj.toFixed(7)} INJ`,
          tone: 'neutral',
        },
      ];

      setState({
        ...s,
        block,
        campaigns: s.campaigns.map((x) =>
          x.id === c.id
            ? {
                ...x,
                usedCount: x.usedCount + 1,
                rebateSpent: round(x.rebateSpent + rebate, 6),
                gasSpent: round(x.gasSpent + gasCostInj, 9),
                dailyUses: bumpToday(x.dailyUses),
              }
            : x,
        ),
        coupons: s.coupons.map((x) =>
          x.campaignId === c.id
            ? { ...x, gasUsed: newGasUsed, rebateEarned: round(x.rebateEarned + rebate, 6) }
            : x,
        ),
        user: {
          ...s.user,
          usdc: round(s.user.usdc + usdcDelta, 6),
          mockInj: Math.max(0, round(s.user.mockInj + mockDelta, 8)),
          totalRebate: round(s.user.totalRebate + rebate, 6),
          totalGasSaved: s.user.totalGasSaved + 1,
        },
        events: [...events, ...s.events],
        tradeCouponId: exhausted ? s.tradeCouponId : c.id,
      });

      return {
        ok: true,
        result: {
          ok: true,
          txHash,
          block,
          campaignName: c.name,
          campaignNameI18n: c.nameI18n,
          side: input.side,
          amount,
          fee,
          rebate,
          gasCostInj,
          gasCostUsd,
          usdcDelta,
          mockDelta,
          gasUsed: newGasUsed,
          freeGasUses: c.freeGasUses,
          remainingUses,
          exhausted,
          timestamp: now,
        },
      };
    },
    [loc_],
  );

  const createCampaign = useCallback(
    (input: NewCampaignInput): { ok: true; campaign: Campaign } | { ok: false; error: string } => {
      const E = tRef.current;
      const s = stateRef.current;
      const name = input.name.trim();
      const partner = input.partner.trim();
      const description = input.description.trim();
      const numbers = [
        input.freeGasUses,
        input.rebatePercent,
        input.rebateCapPerUser,
        input.claimLimit,
        input.expiryDays,
        input.gasBudget,
        input.rebateBudget,
      ];
      if (numbers.some((n) => !Number.isFinite(n))) return { ok: false, error: E('err.numbersRequired') };
      if (name.length < 2) return { ok: false, error: E('err.nameTooShort') };
      if (partner.length < 2) return { ok: false, error: E('err.partnerRequired') };
      if (description.length < 4) return { ok: false, error: E('err.descTooShort') };
      if (input.freeGasUses < 1 || input.freeGasUses > 10) return { ok: false, error: E('err.usesRange') };
      if (input.rebatePercent < 0 || input.rebatePercent > 50) return { ok: false, error: E('err.rebateRange') };
      if (input.rebateCapPerUser < 0.5) return { ok: false, error: E('err.capTooLow') };
      if (input.claimLimit < 1) return { ok: false, error: E('err.supplyTooLow') };
      if (input.expiryDays < 1 || input.expiryDays > 30) return { ok: false, error: E('err.expiryRange') };
      if (input.gasBudget < 0.001) return { ok: false, error: E('err.gasBudgetLow') };
      if (input.rebateBudget < 10) return { ok: false, error: E('err.rebateBudgetLow') };

      const id = Math.max(0, ...s.campaigns.map((c) => c.id)) + 1;
      const now = Date.now();
      const theme = input.theme ?? THEME_ORDER[(id - 1) % THEME_ORDER.length];
      const sponsor = localize('evt.sponsorYou');
      const tag = localize('evt.tagNew');
      const campaign: Campaign = {
        id,
        name,
        partner,
        sponsor: sponsor.zh,
        sponsorI18n: sponsor.i18n,
        description,
        freeGasUses: Math.round(input.freeGasUses),
        rebateBps: Math.round(input.rebatePercent * 100),
        expiry: now + Math.round(input.expiryDays) * 86_400_000,
        claimLimit: Math.round(input.claimLimit),
        claimedCount: 0,
        usedCount: 0,
        rebateCapPerUser: round(input.rebateCapPerUser, 2),
        gasBudget: round(input.gasBudget, 6),
        gasSpent: 0,
        rebateBudget: round(input.rebateBudget, 2),
        rebateSpent: 0,
        active: true,
        theme,
        tag: tag.zh,
        tagI18n: tag.i18n,
        dailyClaims: [0, 0, 0, 0, 0, 0, 0],
        dailyUses: [0, 0, 0, 0, 0, 0, 0],
      };

      const block = s.block + 1;
      const txHash = randomHex();
      const launched = localize('evt.launched', { name });
      const passes = localize('evt.passesRebate', { n: campaign.claimLimit, p: input.rebatePercent });
      const funded = localize('evt.fundedDetail', {
        gas: campaign.gasBudget,
        rebate: campaign.rebateBudget.toLocaleString('en-US'),
      });
      const deposited = localize('evt.budgetDeposited');
      const events: LedgerEvent[] = [
        {
          id: nextId('campaign'),
          type: 'campaign',
          block,
          txHash,
          timestamp: now,
          campaignId: id,
          title: 'CampaignCreated',
          detail: launched.zh,
          detailI18n: launched.i18n,
          amount: passes.zh,
          amountI18n: passes.i18n,
          tone: 'neutral',
        },
        {
          id: nextId('fund'),
          type: 'fund',
          block,
          txHash,
          timestamp: now,
          campaignId: id,
          title: 'CampaignFunded',
          detail: funded.zh,
          detailI18n: funded.i18n,
          amount: deposited.zh,
          amountI18n: deposited.i18n,
          tone: 'neutral',
        },
      ];

      setState({
        ...s,
        block,
        campaigns: [...s.campaigns, campaign],
        events: [...events, ...s.events],
      });
      return { ok: true, campaign };
    },
    [],
  );

  const toggleCampaign = useCallback((campaignId: number): ActionResult => {
    const E = tRef.current;
    const s = stateRef.current;
    const c = s.campaigns.find((x) => x.id === campaignId);
    if (!c) return { ok: false, error: E('err.campaignMissing') };
    const nextActive = !c.active;
    const block = s.block + 1;
    const txHash = randomHex();
    const key: MessageKey = nextActive ? 'evt.resumed' : 'evt.paused';
    const detail = localize(key, { name: loc('zh', c.name, c.nameI18n) });
    const detailI18n: Localized = {
      en: loc_('en', key, { name: loc('en', c.name, c.nameI18n) }),
      ja: loc_('ja', key, { name: loc('ja', c.name, c.nameI18n) }),
      ar: loc_('ar', key, { name: loc('ar', c.name, c.nameI18n) }),
      vi: loc_('vi', key, { name: loc('vi', c.name, c.nameI18n) }),
    };
    const stateLabel = localize(nextActive ? 'evt.active' : 'evt.pausedState');
    const event: LedgerEvent = {
      id: nextId('pause'),
      type: 'pause',
      block,
      txHash,
      timestamp: Date.now(),
      campaignId,
      title: 'CampaignStatusChanged',
      detail: detail.zh,
      detailI18n,
      amount: stateLabel.zh,
      amountI18n: stateLabel.i18n,
      tone: 'neutral',
    };
    setState({
      ...s,
      block,
      campaigns: s.campaigns.map((x) => (x.id === campaignId ? { ...x, active: nextActive } : x)),
      events: [event, ...s.events],
    });
    return { ok: true, txHash, block };
  }, [loc_]);

  const topUp = useCallback((campaignId: number, injAmount: number, usdcAmount: number): ActionResult => {
    const E = tRef.current;
    const s = stateRef.current;
    const c = s.campaigns.find((x) => x.id === campaignId);
    if (!c) return { ok: false, error: E('err.campaignMissing') };
    const block = s.block + 1;
    const txHash = randomHex();
    const detail = localize('evt.toppedUp', { name: loc('zh', c.name, c.nameI18n) });
    const detailI18n: Localized = {
      en: loc_('en', 'evt.toppedUp', { name: loc('en', c.name, c.nameI18n) }),
      ja: loc_('ja', 'evt.toppedUp', { name: loc('ja', c.name, c.nameI18n) }),
      ar: loc_('ar', 'evt.toppedUp', { name: loc('ar', c.name, c.nameI18n) }),
      vi: loc_('vi', 'evt.toppedUp', { name: loc('vi', c.name, c.nameI18n) }),
    };
    const event: LedgerEvent = {
      id: nextId('fund'),
      type: 'fund',
      block,
      txHash,
      timestamp: Date.now(),
      campaignId,
      title: 'CampaignFunded',
      detail: detail.zh,
      detailI18n,
      amount: `+${injAmount} INJ · +$${usdcAmount} USDC`,
      tone: 'neutral',
    };
    setState({
      ...s,
      block,
      campaigns: s.campaigns.map((x) =>
        x.id === campaignId
          ? {
              ...x,
              gasBudget: round(x.gasBudget + injAmount, 6),
              rebateBudget: round(x.rebateBudget + usdcAmount, 2),
            }
          : x,
      ),
      events: [event, ...s.events],
    });
    return { ok: true, txHash, block };
  }, [loc_]);

  const reset = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    setState(createSeedState());
  }, []);

  const dismissGuide = useCallback(() => {
    setState((s) => ({ ...s, guideHidden: true }));
  }, []);

  return {
    state,
    toasts,
    pushToast,
    dismissToast,
    setView,
    goTrade,
    setTradeCoupon,
    claim,
    trade,
    createCampaign,
    toggleCampaign,
    topUp,
    reset,
    dismissGuide,
  };
}

export type SparkPassApi = ReturnType<typeof useSparkPass>;
