import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ActionResult,
  Campaign,
  DemoState,
  LedgerEvent,
  NewCampaignInput,
  TradeInput,
  TradeResult,
  View,
} from './types';
import { createSeedState, FEE_RATE, GAS_PER_USE_INJ, THEME_ORDER } from './data';
import { randomHex, round } from './format';
import { useI18n, type Lang } from './i18n';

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

const ZH = {
  campaignMissing: '活动不存在',
  campaignPaused: '活动已暂停',
  campaignEnded: '活动已结束',
  soldOut: '这张券已经领完了',
  alreadyClaimed: '你已经领过这张券了',
  pickClaimed: '请选择一张已领取的体验券',
  notClaimed: '还没有领取这张券',
  pausedNoRedeem: '活动已暂停，暂时不能核销',
  couponExpired: '这张券已经过期了',
  usesExhausted: '这张券的免 Gas 次数用完了',
  gasPoolEmpty: '活动 Gas 预算已用完',
  minAmount: '单笔金额至少 $10',
  maxAmount: '演示市场单笔上限 $100,000',
  notEnoughInj: '演示 INJ 持仓不足，先买入一些',
  numbersRequired: '请把数字字段填写完整',
  nameTooShort: '活动名称至少 2 个字',
  partnerRequired: '请填写合作方 / 品牌名',
  descTooShort: '写一句活动说明吧',
  usesRange: '免 Gas 次数需在 1–10 之间',
  rebateRange: '返现比例需在 0–50% 之间',
  capTooLow: '单人返现上限至少 0.5 USDC',
  supplyTooLow: '发行量至少 1 张',
  expiryRange: '有效期需在 1–30 天之间',
  gasBudgetLow: 'Gas 预算至少 0.001 INJ',
  rebateBudgetLow: '返现预算至少 10 USDC',
};

type Copy = typeof ZH;

const EN: Copy = {
  campaignMissing: 'Campaign not found',
  campaignPaused: 'This campaign is paused',
  campaignEnded: 'This campaign has ended',
  soldOut: 'All passes have been claimed',
  alreadyClaimed: 'You already claimed this pass',
  pickClaimed: 'Pick a pass you have claimed',
  notClaimed: "You haven't claimed this pass yet",
  pausedNoRedeem: 'This campaign is paused — redemption is off',
  couponExpired: 'This pass has expired',
  usesExhausted: 'No free-gas uses left on this pass',
  gasPoolEmpty: "The campaign's gas pool is empty",
  minAmount: 'Minimum trade size is $10',
  maxAmount: 'Demo market caps a single trade at $100,000',
  notEnoughInj: 'Not enough demo INJ — buy some first',
  numbersRequired: 'Please fill in every number field',
  nameTooShort: 'Campaign name needs at least 2 characters',
  partnerRequired: 'Add a partner / brand name',
  descTooShort: 'Add a one-line description',
  usesRange: 'Free-gas uses must be between 1 and 10',
  rebateRange: 'Rebate must be between 0% and 50%',
  capTooLow: 'Per-user rebate cap must be at least 0.5 USDC',
  supplyTooLow: 'Supply must be at least 1 pass',
  expiryRange: 'Expiry must be between 1 and 30 days',
  gasBudgetLow: 'Gas budget must be at least 0.001 INJ',
  rebateBudgetLow: 'Rebate budget must be at least 10 USDC',
};

const ERRORS: Record<Lang, Copy> = { zh: ZH, en: EN };

const STORAGE_KEY = 'sparkpass.demo.v2';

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
  const { lang } = useI18n();
  const langRef = useRef<Lang>(lang);
  langRef.current = lang;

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
    setToasts((prev) => prev.filter((t) => t.id !== id));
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

  const claim = useCallback((campaignId: number): ActionResult => {
    const E = ERRORS[langRef.current];
    const s = stateRef.current;
    const c = s.campaigns.find((x) => x.id === campaignId);
    if (!c) return { ok: false, error: E.campaignMissing };
    if (!c.active) return { ok: false, error: E.campaignPaused };
    if (Date.now() >= c.expiry) return { ok: false, error: E.campaignEnded };
    if (c.claimedCount >= c.claimLimit) return { ok: false, error: E.soldOut };
    if (s.coupons.some((x) => x.campaignId === campaignId)) {
      return { ok: false, error: E.alreadyClaimed };
    }

    const block = s.block + 1;
    const txHash = randomHex();
    const now = Date.now();
    const event: LedgerEvent = {
      id: nextId('claim'),
      type: 'claim',
      block,
      txHash,
      timestamp: now,
      campaignId,
      user: s.user.address,
      title: 'CouponClaimed',
      detail: `你领取了「${c.name}」`,
      detailEn: `You claimed "${c.nameEn ?? c.name}"`,
      amount: '1 张 SBT',
      amountEn: '1 SBT pass',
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
  }, []);

  const trade = useCallback(
    (input: TradeInput): { ok: true; result: TradeResult } | { ok: false; error: string } => {
      const E = ERRORS[langRef.current];
      const s = stateRef.current;
      const c = s.campaigns.find((x) => x.id === input.campaignId);
      const coupon = s.coupons.find((x) => x.campaignId === input.campaignId);
      if (!c) return { ok: false, error: E.pickClaimed };
      if (!coupon) return { ok: false, error: E.notClaimed };
      if (!c.active) return { ok: false, error: E.pausedNoRedeem };
      if (Date.now() >= c.expiry) return { ok: false, error: E.couponExpired };
      if (coupon.gasUsed >= c.freeGasUses) return { ok: false, error: E.usesExhausted };
      if (c.gasBudget <= c.gasSpent) return { ok: false, error: E.gasPoolEmpty };

      const amount = round(input.amount, 2);
      if (!Number.isFinite(amount) || amount < 10) return { ok: false, error: E.minAmount };
      if (amount > 100_000) return { ok: false, error: E.maxAmount };
      if (input.side === 'sell' && s.user.mockInj + 1e-6 < amount / s.price) {
        return { ok: false, error: E.notEnoughInj };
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
      const sideLabel = input.side === 'buy' ? '买入' : '卖出';
      const amountLabel = `$${amount.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
      const nameEn = c.nameEn ?? c.name;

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
          detail: `你在「${c.name}」完成一笔 ${amountLabel} ${sideLabel}交易`,
          detailEn: `You ${input.side === 'buy' ? 'bought' : 'sold'} ${amountLabel} on "${nameEn}"`,
          amount: `手续费 $${fee.toFixed(2)}`,
          amountEn: `Fee $${fee.toFixed(2)}`,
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
          detail: `手续费返现 ${c.rebateBps / 100}% 已到账`,
          detailEn: `${c.rebateBps / 100}% fee rebate paid out`,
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
          detail: '中继器代付 Gas，由活动预算报销',
          detailEn: 'Relayer paid gas, reimbursed by the campaign budget',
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
          campaignNameEn: nameEn,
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
    [],
  );

  const createCampaign = useCallback(
    (input: NewCampaignInput): { ok: true; campaign: Campaign } | { ok: false; error: string } => {
      const E = ERRORS[langRef.current];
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
      if (numbers.some((n) => !Number.isFinite(n))) return { ok: false, error: E.numbersRequired };
      if (name.length < 2) return { ok: false, error: E.nameTooShort };
      if (partner.length < 2) return { ok: false, error: E.partnerRequired };
      if (description.length < 4) return { ok: false, error: E.descTooShort };
      if (input.freeGasUses < 1 || input.freeGasUses > 10) return { ok: false, error: E.usesRange };
      if (input.rebatePercent < 0 || input.rebatePercent > 50) return { ok: false, error: E.rebateRange };
      if (input.rebateCapPerUser < 0.5) return { ok: false, error: E.capTooLow };
      if (input.claimLimit < 1) return { ok: false, error: E.supplyTooLow };
      if (input.expiryDays < 1 || input.expiryDays > 30) return { ok: false, error: E.expiryRange };
      if (input.gasBudget < 0.001) return { ok: false, error: E.gasBudgetLow };
      if (input.rebateBudget < 10) return { ok: false, error: E.rebateBudgetLow };

      const id = Math.max(0, ...s.campaigns.map((c) => c.id)) + 1;
      const now = Date.now();
      const theme = input.theme ?? THEME_ORDER[(id - 1) % THEME_ORDER.length];
      const campaign: Campaign = {
        id,
        name,
        partner,
        sponsor: '你（Demo 项目方）',
        sponsorEn: 'You (demo sponsor)',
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
        tag: '新活动',
        tagEn: 'New',
        dailyClaims: [0, 0, 0, 0, 0, 0, 0],
        dailyUses: [0, 0, 0, 0, 0, 0, 0],
      };

      const block = s.block + 1;
      const txHash = randomHex();
      const events: LedgerEvent[] = [
        {
          id: nextId('campaign'),
          type: 'campaign',
          block,
          txHash,
          timestamp: now,
          campaignId: id,
          title: 'CampaignCreated',
          detail: `你发布了「${name}」`,
          detailEn: `You launched "${name}"`,
          amount: `${campaign.claimLimit} 张 · 返现 ${input.rebatePercent}%`,
          amountEn: `${campaign.claimLimit} passes · ${input.rebatePercent}% rebate`,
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
          detail: `Gas 池 ${campaign.gasBudget} INJ · 返现池 $${campaign.rebateBudget.toLocaleString('en-US')} USDC`,
          detailEn: `Gas pool ${campaign.gasBudget} INJ · rebate pool $${campaign.rebateBudget.toLocaleString('en-US')} USDC`,
          amount: '预算已存入',
          amountEn: 'Budget deposited',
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
    const E = ERRORS[langRef.current];
    const s = stateRef.current;
    const c = s.campaigns.find((x) => x.id === campaignId);
    if (!c) return { ok: false, error: E.campaignMissing };
    const nextActive = !c.active;
    const block = s.block + 1;
    const txHash = randomHex();
    const event: LedgerEvent = {
      id: nextId('pause'),
      type: 'pause',
      block,
      txHash,
      timestamp: Date.now(),
      campaignId,
      title: 'CampaignStatusChanged',
      detail: `你${nextActive ? '恢复' : '暂停'}了「${c.name}」`,
      detailEn: `You ${nextActive ? 'resumed' : 'paused'} "${c.nameEn ?? c.name}"`,
      amount: nextActive ? 'active' : 'paused',
      tone: 'neutral',
    };
    setState({
      ...s,
      block,
      campaigns: s.campaigns.map((x) => (x.id === campaignId ? { ...x, active: nextActive } : x)),
      events: [event, ...s.events],
    });
    return { ok: true, txHash, block };
  }, []);

  const topUp = useCallback((campaignId: number, injAmount: number, usdcAmount: number): ActionResult => {
    const E = ERRORS[langRef.current];
    const s = stateRef.current;
    const c = s.campaigns.find((x) => x.id === campaignId);
    if (!c) return { ok: false, error: E.campaignMissing };
    const block = s.block + 1;
    const txHash = randomHex();
    const event: LedgerEvent = {
      id: nextId('fund'),
      type: 'fund',
      block,
      txHash,
      timestamp: Date.now(),
      campaignId,
      title: 'CampaignFunded',
      detail: `你为「${c.name}」追加预算`,
      detailEn: `You topped up "${c.nameEn ?? c.name}"`,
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
  }, []);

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
