export type View = 'home' | 'claim' | 'trade' | 'sponsor' | 'ledger';

export type CouponTheme = 'cyan' | 'violet' | 'amber';

export type EventType = 'campaign' | 'claim' | 'trade' | 'rebate' | 'gas' | 'fund' | 'pause';

export interface Campaign {
  id: number;
  name: string;
  /** English display variants (seed campaigns carry them; user-created ones fall back to the base text) */
  nameEn?: string;
  partner: string;
  sponsor: string;
  sponsorEn?: string;
  description: string;
  descriptionEn?: string;
  freeGasUses: number;
  /** share of the trading fee rebated to the user, in bps (2000 = 20%) */
  rebateBps: number;
  expiry: number;
  claimLimit: number;
  claimedCount: number;
  usedCount: number;
  rebateCapPerUser: number;
  gasBudget: number;
  gasSpent: number;
  rebateBudget: number;
  rebateSpent: number;
  active: boolean;
  theme: CouponTheme;
  tag?: string;
  tagEn?: string;
  dailyClaims: number[];
  dailyUses: number[];
}

export interface UserCoupon {
  campaignId: number;
  claimedAt: number;
  gasUsed: number;
  rebateEarned: number;
}

export interface LedgerEvent {
  id: string;
  type: EventType;
  block: number;
  txHash: string;
  timestamp: number;
  campaignId: number;
  user?: string;
  title: string;
  detail: string;
  detailEn?: string;
  amount?: string;
  amountEn?: string;
  tone?: 'plus' | 'minus' | 'neutral';
}

export interface DemoUser {
  address: string;
  usdc: number;
  inj: number;
  mockInj: number;
  totalRebate: number;
  totalGasSaved: number;
}

export interface DemoState {
  view: View;
  campaigns: Campaign[];
  coupons: UserCoupon[];
  user: DemoUser;
  events: LedgerEvent[];
  block: number;
  price: number;
  tradeCouponId: number | null;
  /** Which pages the visitor has opened — drives the first-run guide. */
  visited?: { sponsor?: boolean; ledger?: boolean };
  /** Set when the visitor dismisses the guide pill. */
  guideHidden?: boolean;
}

export interface TradeInput {
  campaignId: number;
  side: 'buy' | 'sell';
  amount: number;
}

export interface TradeResult {
  ok: true;
  txHash: string;
  block: number;
  campaignName: string;
  campaignNameEn?: string;
  side: 'buy' | 'sell';
  amount: number;
  fee: number;
  rebate: number;
  gasCostInj: number;
  gasCostUsd: number;
  usdcDelta: number;
  mockDelta: number;
  gasUsed: number;
  freeGasUses: number;
  remainingUses: number;
  exhausted: boolean;
  timestamp: number;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  txHash?: string;
  block?: number;
}

export interface NewCampaignInput {
  name: string;
  partner: string;
  description: string;
  freeGasUses: number;
  rebatePercent: number;
  rebateCapPerUser: number;
  claimLimit: number;
  expiryDays: number;
  gasBudget: number;
  rebateBudget: number;
  theme: CouponTheme;
}
