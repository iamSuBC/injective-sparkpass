import type { Campaign, DemoState, LedgerEvent, Localized } from './types';

export const FEE_BPS = 20; // 0.20% demo taker fee
export const FEE_RATE = FEE_BPS / 10_000;
export const GAS_PER_USE_INJ = 0.0000104; // ~65k gas * 0.16 gwei
export const INJ_PRICE = 23;
export const DAY = 86_400_000;

export const USER_ADDRESS = '0x7A3f4C8b9D2e5F1a6B3c0D7e8F4a2B6c9D1e9C2e';
export const DEMO_CONTRACT = '0x5FbD8c2A1e4B7d9C3a6F0E2b8D1c4A7f9E3B0aa3';

export const NETWORK = {
  name: 'Injective Testnet',
  chainId: '1439',
  gasPriceGwei: '0.16',
  rpc: 'https://k8s.testnet.json-rpc.injective.network/',
  explorer: 'https://testnet.blockscout.injective.network/',
};

export const PRICE_SERIES = [
  22.42, 22.68, 22.51, 22.87, 22.74, 23.06, 22.91, 23.18, 23.02, 22.88, 23.11, 23.0,
];

const HASH_TAIL = 'a3f9c2e4b18d6a1f0e5c8d3b7f24a6c9e1d39c2e7b4f1a6d8c0e2f5b7a9d3c6e';

export function seedHash(index: number): string {
  const prefix = index.toString(16).padStart(8, '0');
  return `0x${(prefix + HASH_TAIL).slice(0, 64)}`;
}

/** Shorthand: English, Japanese, Arabic, Vietnamese variants. */
function l(en: string, ja: string, ar: string, vi: string): Localized {
  return { en, ja, ar, vi };
}

function buildCampaigns(now: number): Campaign[] {
  return [
    {
      id: 1,
      name: '新手体验券',
      nameI18n: l('Starter Pass', 'スターターパス', 'تصريح البداية', 'Vé Khởi Đầu'),
      partner: 'SparkPass Genesis',
      sponsor: 'Injective 生态新手计划',
      sponsorI18n: l(
        'Injective Starter Program',
        'Injective スタータープログラム',
        'برنامج Injective للمبتدئين',
        'Chương trình khởi đầu Injective',
      ),
      description: '第一次来 Injective？这张券请你体验第一笔链上交易。',
      descriptionI18n: l(
        'First time on Injective? This pass covers your first on-chain trade.',
        'Injective は初めてですか？このパスが最初のオンチェーン取引をサポートします。',
        'أول مرة على Injective؟ هذا التصريح يدعوك لتجربة أول صفقة على السلسلة.',
        'Lần đầu đến Injective? Tấm vé này mời bạn trải nghiệm giao dịch trên chuỗi đầu tiên.',
      ),
      freeGasUses: 3,
      rebateBps: 2000,
      expiry: now + 7 * DAY,
      claimLimit: 500,
      claimedCount: 128,
      usedCount: 74,
      rebateCapPerUser: 2,
      gasBudget: 0.02,
      gasSpent: 74 * GAS_PER_USE_INJ,
      rebateBudget: 300,
      rebateSpent: 86.4,
      active: true,
      theme: 'cyan',
      tag: '新手必领',
      tagI18n: l('Must-claim', '初心者必携', 'ضروري للمبتدئين', 'Nhất định phải nhận'),
      dailyClaims: [12, 18, 22, 26, 19, 31, 0],
      dailyUses: [4, 9, 13, 16, 11, 21, 0],
    },
    {
      id: 2,
      name: 'Helix 首单券',
      nameI18n: l('Helix First Trade', 'Helix 初回取引パス', 'تصريح Helix للصفقة الأولى', 'Vé đơn đầu Helix'),
      partner: 'Helix DEX',
      sponsor: 'Helix',
      sponsorI18n: l('Helix', 'Helix', 'Helix', 'Helix'),
      description: '首单手续费返现 30%，体验 Injective 订单簿的速度。',
      descriptionI18n: l(
        "30% off your first trade fee — feel the speed of Injective's order book.",
        '初回取引の手数料を 30% 還元。Injective オーダーブックの速さを体験。',
        'استرداد 30% من رسوم أول صفقة — جرّب سرعة دفتر أوامر Injective.',
        'Hoàn 30% phí giao dịch đầu tiên — cảm nhận tốc độ sổ lệnh Injective.',
      ),
      freeGasUses: 2,
      rebateBps: 3000,
      expiry: now + 14 * DAY,
      claimLimit: 300,
      claimedCount: 86,
      usedCount: 41,
      rebateCapPerUser: 5,
      gasBudget: 0.02,
      gasSpent: 41 * GAS_PER_USE_INJ,
      rebateBudget: 500,
      rebateSpent: 118.5,
      active: true,
      theme: 'violet',
      tag: '返现最高',
      tagI18n: l('Top rebate', '還元率最高', 'أعلى استرداد', 'Hoàn cao nhất'),
      dailyClaims: [8, 11, 14, 17, 12, 24, 0],
      dailyUses: [3, 5, 8, 9, 6, 10, 0],
    },
    {
      id: 3,
      name: 'RWA 体验券',
      nameI18n: l('RWA Pass', 'RWA 体験パス', 'تصريح RWA', 'Vé RWA'),
      partner: 'RWA Markets',
      sponsor: 'Injective RWA',
      sponsorI18n: l('Injective RWA', 'Injective RWA', 'Injective RWA', 'Injective RWA'),
      description: '一键体验 RWA 交易，Gas 与手续费都有补贴。',
      descriptionI18n: l(
        'Try an RWA trade in one click — gas and fees both subsidised.',
        'ワンクリックで RWA 取引を体験。Gas と手数料の両方を補助。',
        'جرّب تداول RWA بنقرة واحدة — الغاز والرسوم مدعومان معًا.',
        'Trải nghiệm giao dịch RWA chỉ một cú nhấp — gas và phí đều được trợ cấp.',
      ),
      freeGasUses: 1,
      rebateBps: 1500,
      expiry: now + 3 * DAY,
      claimLimit: 200,
      claimedCount: 54,
      usedCount: 19,
      rebateCapPerUser: 1.5,
      gasBudget: 0.02,
      gasSpent: 19 * GAS_PER_USE_INJ,
      rebateBudget: 150,
      rebateSpent: 21.3,
      active: true,
      theme: 'amber',
      tag: '限时 3 天',
      tagI18n: l('3 days only', '3 日間限定', '3 أيام فقط', 'Chỉ 3 ngày'),
      dailyClaims: [6, 9, 11, 13, 8, 7, 0],
      dailyUses: [2, 3, 4, 5, 3, 2, 0],
    },
  ];
}

const SBT_PASS = l('1 SBT pass', 'SBT パス 1 枚', 'تصريح SBT واحد', '1 vé SBT');
const RELAYER_GAS = l(
  'Relayer paid gas, reimbursed by the campaign budget',
  'リレイヤーが Gas を立て替え、キャンペーン予算から精算',
  'دفع الريلاي الغاز وتمت تسويته من ميزانية الحملة',
  'Relayer trả gas, được hoàn từ ngân sách chiến dịch',
);

function buildSeedEvents(now: number): LedgerEvent[] {
  const events: LedgerEvent[] = [];
  let n = 100;

  const push = (e: Omit<LedgerEvent, 'id' | 'txHash'> & { txHash?: string }) => {
    n += 1;
    events.push({ ...e, id: `seed-${n}`, txHash: e.txHash ?? seedHash(n) });
  };

  // Trade group: 0x3B0e…D912 on Helix First Trade
  const tx2 = seedHash(2);
  push({
    type: 'trade',
    block: 18392096,
    txHash: tx2,
    timestamp: now - 5 * 60_000,
    campaignId: 2,
    user: '0x3B0e7A51c2F84d19a6E0b3C7D5f8A1e2D912',
    title: 'TradeSettled',
    detail: '在「Helix 首单券」完成一笔 $1,280.00 买入交易',
    detailI18n: l(
      'Bought $1,280.00 on "Helix First Trade"',
      '「Helix 初回取引パス」で $1,280.00 の買い取引',
      'شراء بقيمة $1,280.00 على «تصريح Helix للصفقة الأولى»',
      'Mua $1,280.00 trên «Vé đơn đầu Helix»',
    ),
    amount: '手续费 $2.56',
    amountI18n: l('Fee $2.56', '手数料 $2.56', 'الرسوم $2.56', 'Phí $2.56'),
    tone: 'neutral',
  });
  push({
    type: 'rebate',
    block: 18392096,
    txHash: tx2,
    timestamp: now - 5 * 60_000,
    campaignId: 2,
    user: '0x3B0e7A51c2F84d19a6E0b3C7D5f8A1e2D912',
    title: 'RebatePaid',
    detail: '手续费返现 30% 已到账',
    detailI18n: l(
      '30% fee rebate paid out',
      '手数料還元 30% が入金されました',
      'تم دفع استرداد رسوم بنسبة 30%',
      'Đã hoàn 30% phí giao dịch',
    ),
    amount: '+$0.77',
    tone: 'plus',
  });
  push({
    type: 'gas',
    block: 18392096,
    txHash: tx2,
    timestamp: now - 5 * 60_000,
    campaignId: 2,
    user: '0x3B0e7A51c2F84d19a6E0b3C7D5f8A1e2D912',
    title: 'GasSponsored',
    detail: '中继器代付 Gas，由活动预算报销',
    detailI18n: RELAYER_GAS,
    amount: '0.0000104 INJ',
    tone: 'neutral',
  });

  push({
    type: 'claim',
    block: 18392101,
    timestamp: now - 2 * 60_000,
    campaignId: 1,
    user: '0x91c24F7b8E3a5D60c1B9e2A4d7F3c8E64A7f',
    title: 'CouponClaimed',
    detail: '0x91c2…4A7f 领取了「新手体验券」',
    detailI18n: l(
      '0x91c2…4A7f claimed "Starter Pass"',
      '0x91c2…4A7f が「スターターパス」を受け取りました',
      'حصل 0x91c2…4A7f على «تصريح البداية»',
      '0x91c2…4A7f đã nhận «Vé Khởi Đầu»',
    ),
    amount: '1 张 SBT',
    amountI18n: SBT_PASS,
    tone: 'neutral',
  });

  push({
    type: 'claim',
    block: 18392071,
    timestamp: now - 9 * 60_000,
    campaignId: 1,
    user: '0x5C77a1D9e4B2f803c6A0d5E7b9F1c2D3E3A1',
    title: 'CouponClaimed',
    detail: '0x5C77…E3A1 领取了「新手体验券」',
    detailI18n: l(
      '0x5C77…E3A1 claimed "Starter Pass"',
      '0x5C77…E3A1 が「スターターパス」を受け取りました',
      'حصل 0x5C77…E3A1 على «تصريح البداية»',
      '0x5C77…E3A1 đã nhận «Vé Khởi Đầu»',
    ),
    amount: '1 张 SBT',
    amountI18n: SBT_PASS,
    tone: 'neutral',
  });

  // Trade group: 0x8D19…B6F0 on Starter Pass
  const tx4 = seedHash(4);
  push({
    type: 'trade',
    block: 18392042,
    txHash: tx4,
    timestamp: now - 14 * 60_000,
    campaignId: 1,
    user: '0x8D19f3A6c0E7b245d9F1a8C4e6B2d7A3B6F0',
    title: 'TradeSettled',
    detail: '在「新手体验券」完成一笔 $640.00 买入交易',
    detailI18n: l(
      'Bought $640.00 on "Starter Pass"',
      '「スターターパス」で $640.00 の買い取引',
      'شراء بقيمة $640.00 على «تصريح البداية»',
      'Mua $640.00 trên «Vé Khởi Đầu»',
    ),
    amount: '手续费 $1.28',
    amountI18n: l('Fee $1.28', '手数料 $1.28', 'الرسوم $1.28', 'Phí $1.28'),
    tone: 'neutral',
  });
  push({
    type: 'rebate',
    block: 18392042,
    txHash: tx4,
    timestamp: now - 14 * 60_000,
    campaignId: 1,
    user: '0x8D19f3A6c0E7b245d9F1a8C4e6B2d7A3B6F0',
    title: 'RebatePaid',
    detail: '手续费返现 20% 已到账',
    detailI18n: l(
      '20% fee rebate paid out',
      '手数料還元 20% が入金されました',
      'تم دفع استرداد رسوم بنسبة 20%',
      'Đã hoàn 20% phí giao dịch',
    ),
    amount: '+$0.26',
    tone: 'plus',
  });
  push({
    type: 'gas',
    block: 18392042,
    txHash: tx4,
    timestamp: now - 14 * 60_000,
    campaignId: 1,
    user: '0x8D19f3A6c0E7b245d9F1a8C4e6B2d7A3B6F0',
    title: 'GasSponsored',
    detail: '中继器代付 Gas，由活动预算报销',
    detailI18n: RELAYER_GAS,
    amount: '0.0000104 INJ',
    tone: 'neutral',
  });

  push({
    type: 'campaign',
    block: 18391960,
    timestamp: now - 2 * 3600_000,
    campaignId: 3,
    title: 'CampaignCreated',
    detail: 'Injective RWA 发布了「RWA 体验券」',
    detailI18n: l(
      'Injective RWA launched "RWA Pass"',
      'Injective RWA が「RWA 体験パス」を公開',
      'أطلقت Injective RWA «تصريح RWA»',
      'Injective RWA đã phát hành «Vé RWA»',
    ),
    amount: '200 张 · 返现 15%',
    amountI18n: l(
      '200 passes · 15% rebate',
      '200 枚 · 還元 15%',
      '200 تصريح · استرداد 15%',
      '200 vé · hoàn 15%',
    ),
    tone: 'neutral',
  });
  push({
    type: 'campaign',
    block: 18391955,
    timestamp: now - 3 * 3600_000,
    campaignId: 2,
    title: 'CampaignCreated',
    detail: 'Helix 发布了「Helix 首单券」',
    detailI18n: l(
      'Helix launched "Helix First Trade"',
      'Helix が「Helix 初回取引パス」を公開',
      'أطلقت Helix «تصريح Helix للصفقة الأولى»',
      'Helix đã phát hành «Vé đơn đầu Helix»',
    ),
    amount: '300 张 · 返现 30%',
    amountI18n: l(
      '300 passes · 30% rebate',
      '300 枚 · 還元 30%',
      '300 تصريح · استرداد 30%',
      '300 vé · hoàn 30%',
    ),
    tone: 'neutral',
  });
  push({
    type: 'claim',
    block: 18391880,
    timestamp: now - 4 * 3600_000,
    campaignId: 3,
    user: '0x2A6f9B1c4D7e0F3a6B9c2D5e8F1a4B7cC4D8',
    title: 'CouponClaimed',
    detail: '0x2A6f…C4D8 领取了「RWA 体验券」',
    detailI18n: l(
      '0x2A6f…C4D8 claimed "RWA Pass"',
      '0x2A6f…C4D8 が「RWA 体験パス」を受け取りました',
      'حصل 0x2A6f…C4D8 على «تصريح RWA»',
      '0x2A6f…C4D8 đã nhận «Vé RWA»',
    ),
    amount: '1 张 SBT',
    amountI18n: SBT_PASS,
    tone: 'neutral',
  });
  push({
    type: 'claim',
    block: 18391844,
    timestamp: now - 5 * 3600_000,
    campaignId: 2,
    user: '0xB4E27C9a1F6d3B8e0A5c2D7f4E9b1C6a19A6',
    title: 'CouponClaimed',
    detail: '0xB4E2…19A6 领取了「Helix 首单券」',
    detailI18n: l(
      '0xB4E2…19A6 claimed "Helix First Trade"',
      '0xB4E2…19A6 が「Helix 初回取引パス」を受け取りました',
      'حصل 0xB4E2…19A6 على «تصريح Helix للصفقة الأولى»',
      '0xB4E2…19A6 đã nhận «Vé đơn đầu Helix»',
    ),
    amount: '1 张 SBT',
    amountI18n: SBT_PASS,
    tone: 'neutral',
  });

  return events.sort((a, b) => b.block - a.block || a.id.localeCompare(b.id));
}

export function createSeedState(): DemoState {
  const now = Date.now();
  return {
    view: 'home',
    campaigns: buildCampaigns(now),
    coupons: [],
    user: {
      address: USER_ADDRESS,
      usdc: 1000,
      inj: 0,
      mockInj: 0,
      totalRebate: 0,
      totalGasSaved: 0,
    },
    events: buildSeedEvents(now),
    block: 18392104,
    price: INJ_PRICE,
    tradeCouponId: null,
  };
}

export const THEME_ORDER: Array<Campaign['theme']> = ['cyan', 'violet', 'amber'];
