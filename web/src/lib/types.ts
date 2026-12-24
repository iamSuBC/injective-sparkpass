export type View = 'home' | 'claim' | 'trade' | 'sponsor' | 'ledger';

/** UI languages: Simplified Chinese (source), English, Japanese, Korean, Spanish, Portuguese, Russian, Turkish, French, Vietnamese, Indonesian, Hindi, Arabic (RTL). */
export type Lang =
  | 'zh'
  | 'en'
  | 'ja'
  | 'ko'
  | 'es'
  | 'pt'
  | 'ru'
  | 'tr'
  | 'fr'
  | 'vi'
  | 'id'
  | 'hi'
  | 'ar';

/** Translations for non-Chinese locales; missing entries fall back to the base (Chinese) text. */
export type Localized = Partial<Record<Exclude<Lang, 'zh'>, string>>;

export type CouponTheme = 'cyan' | 'violet' | 'amber';

export type EventType = 'campaign' | 'claim' | 'trade' | 'rebate' | 'gas' | 'fund' | 'pause';

export interface Campaign {
  id: number;
  name: string;
  /** Translations of the name / sponsor / description / tag (seed campaigns carry them; user-created ones fall back) */
  nameI18n?: Localized;
  partner: string;
  sponsor: string;
  sponsorI18n?: Localized;
  description: string;
  descriptionI18n?: Localized;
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
  tagI18n?: Localized;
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
  detailI18n?: Localized;
  amount?: string;
  amountI18n?: Localized;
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
  campaignNameI18n?: Localized;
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
