import {
  BusinessTier,
  HousingTier,
  NeighborhoodContract,
  PhoneChatThread,
  PhoneContactId,
  PhoneMessage,
  StockCrateKind,
  StoryChapter,
  StoryIngredientId,
  StoryShopId,
  StreetReview,
  WalletTransaction,
} from './storyTypes';
import { LiveMeatKind, MEAT_META } from './liveCookingLogic';

function injectPlayerName(template: string, playerName: string): string {
  const safeName = (playerName ?? '').trim() || 'مالك';
  return template.replace(/\{playerName\}/g, safeName);
}

export const DEFAULT_INITIAL_MEAT_STOCK = 25;
export const DEFAULT_INITIAL_BREAD_STOCK = 35;
export const DEFAULT_INITIAL_EXTRAS_STOCK = 30;
export const MAX_MEAT_STOCK = 25;
export const MAX_BREAD_STOCK = 35;
export const MAX_EXTRAS_STOCK = 30;
export const LOW_STOCK_THRESHOLD = 5;

export const MEAT_CRATE_AMOUNT = 20;
export const MEAT_CRATE_BASE_PRICE = 60;
export const BREAD_SACK_AMOUNT = 30;
export const BREAD_SACK_PRICE = 30;
export const EXTRAS_CRATE_AMOUNT = 25;
export const EXTRAS_CRATE_PRICE = 45;
export const EXPRESS_DELIVERY_FEE = 20;
export const EXPRESS_DELIVERY_SECONDS = 10;
export const STREET_DRINK_PRICE = 20;

export const EAT_SANDWICH_HUNGER_GAIN = 45;
export const EAT_SANDWICH_ENERGY_GAIN = 25;
export const DRINK_ENERGY_GAIN = 40;
export const DRINK_BOOST_DURATION_SEC = 60;

export const COUNTER_DIRT_THRESHOLD = 10;
export const BLOGGER_TREND_DURATION_SEC = 90;

export interface RushHourStatus {
  active: boolean;
  kind: 'lunch' | 'dinner' | 'calm' | 'normal';
  label: string;
  demandBoost: number;
  cooldownMult: number;
}

export function clampVital(value: number): number {
  if (!Number.isFinite(value)) return 100;
  return Math.max(0, Math.min(100, value));
}

export function shouldAutoRefillUncleAhmedStock(businessTier: BusinessTier, day: number): boolean {
  return businessTier === 0 && day <= 1;
}

export function getMeatCratePrice(
  butcherFlashSaleActive: boolean,
  butcherChatDiscountActive = false,
): number {
  if (butcherFlashSaleActive) return Math.round(MEAT_CRATE_BASE_PRICE * 0.7);
  if (butcherChatDiscountActive) return Math.round(MEAT_CRATE_BASE_PRICE * 0.75);
  return MEAT_CRATE_BASE_PRICE;
}

export function getRestockCrateBasePrice(
  crateType: StockCrateKind,
  butcherFlashSaleActive = false,
  butcherChatDiscountActive = false,
): number {
  if (crateType === 'meat_crate') {
    return getMeatCratePrice(butcherFlashSaleActive, butcherChatDiscountActive);
  }
  if (crateType === 'bread_sack') return BREAD_SACK_PRICE;
  return EXTRAS_CRATE_PRICE;
}

export function getRestockCrateAmount(crateType: StockCrateKind): number {
  if (crateType === 'meat_crate') return MEAT_CRATE_AMOUNT;
  if (crateType === 'bread_sack') return BREAD_SACK_AMOUNT;
  return EXTRAS_CRATE_AMOUNT;
}

export function getExpressDeliveryCost(
  crateType: StockCrateKind,
  butcherFlashSaleActive = false,
  butcherChatDiscountActive = false,
): number {
  return (
    getRestockCrateBasePrice(crateType, butcherFlashSaleActive, butcherChatDiscountActive) +
    EXPRESS_DELIVERY_FEE
  );
}

export function getLowStockWarning(
  meatStock: number,
  breadStock: number,
  extrasStock = DEFAULT_INITIAL_EXTRAS_STOCK,
): string | null {
  if (meatStock <= 0 || breadStock <= 0 || extrasStock <= 0) {
    return 'نفذ المخزن! محتاج ريستوك 📦';
  }
  if (
    meatStock <= LOW_STOCK_THRESHOLD ||
    breadStock <= LOW_STOCK_THRESHOLD ||
    extrasStock <= LOW_STOCK_THRESHOLD
  ) {
    return 'المخزون قليل! اطلب أو روح جيب بضاعة 📦';
  }
  return null;
}

/**
 * Balanced vital drain across a 7-minute day (~420s):
 * Idle / gentle walking drains slowly so eating & upgrading homes feel rewarding, never tedious.
 */
export function computeVitalDrain(
  dtSeconds: number,
  state: { isMoving: boolean; isSprinting: boolean; isWorkingGrill: boolean },
): { energyDelta: number; hungerDelta: number } {
  const dt = Math.max(0, dtSeconds);
  let energyPerSec = 0.045;
  let hungerPerSec = 0.065;

  if (state.isWorkingGrill) {
    energyPerSec += 0.075;
    hungerPerSec += 0.055;
  }
  if (state.isSprinting && state.isMoving) {
    energyPerSec += 0.24;
    hungerPerSec += 0.11;
  } else if (state.isMoving) {
    energyPerSec += 0.03;
    hungerPerSec += 0.025;
  }

  return {
    energyDelta: -energyPerSec * dt,
    hungerDelta: -hungerPerSec * dt,
  };
}

export function getMovementSpeedMultiplier(params: {
  energy: number;
  morningBuffActive: boolean;
  carryingCrate: boolean;
}): number {
  let mult = 1.0;
  if (params.energy < 20) {
    mult *= 0.78;
  }
  if (params.morningBuffActive) {
    mult *= 1.14;
  }
  if (params.carryingCrate) {
    mult *= 0.92;
  }
  return mult;
}

export function getCookingSpeedMultiplier(params: {
  energy: number;
  morningBuffActive: boolean;
  drinkBoostRemaining: number;
}): number {
  let mult = 1.0;
  if (params.energy < 20) {
    mult *= 0.88;
  }
  if (params.morningBuffActive) {
    mult *= 1.18;
  }
  if (params.drinkBoostRemaining > 0) {
    mult *= 1.32;
  }
  return mult;
}

export interface SleepRecoveryOutcome {
  energy: number;
  hunger: number;
  morningBuff: boolean;
  label: string;
}

export function getSleepRecoveryForHousing(housingTier: HousingTier): SleepRecoveryOutcome {
  if (housingTier === 0) {
    return {
      energy: 70,
      hunger: 68,
      morningBuff: false,
      label: 'نومة على الكرتونة • الطاقة رجعت 70%',
    };
  }
  if (housingTier === 1) {
    return {
      energy: 90,
      hunger: 82,
      morningBuff: false,
      label: 'أوضة السطوح المريحة • الطاقة رجعت 90%',
    };
  }
  return {
    energy: 100,
    hunger: 95,
    morningBuff: true,
    label: 'نومة هنية + مزاج رايق ✨ • الطاقة 100% وسرعة مشي وطبخ أعلى!',
  };
}

export function getRushHourStatus(timeOfDayHours: number): RushHourStatus {
  if (timeOfDayHours >= 13.0 && timeOfDayHours <= 15.0) {
    return {
      active: true,
      kind: 'lunch',
      label: 'ساعة الزحمة 🔥',
      demandBoost: 0.28,
      cooldownMult: 0.62,
    };
  }
  if (timeOfDayHours >= 20.0 && timeOfDayHours <= 22.0) {
    return {
      active: true,
      kind: 'dinner',
      label: 'ساعة الزحمة 🔥',
      demandBoost: 0.34,
      cooldownMult: 0.56,
    };
  }
  if (timeOfDayHours >= 15.5 && timeOfDayHours <= 18.0) {
    return {
      active: false,
      kind: 'calm',
      label: '',
      demandBoost: -0.1,
      cooldownMult: 1.25,
    };
  }
  return {
    active: false,
    kind: 'normal',
    label: '',
    demandBoost: 0,
    cooldownMult: 1.0,
  };
}

/** Smooth 3D distance attenuation (0..1) for sizzling griddle audio */
export function computeSpatialSizzleGain(distanceMeters: number, activeGrillCount: number): number {
  if (activeGrillCount <= 0) return 0;
  const clampedDist = Math.max(0, distanceMeters);
  if (clampedDist >= 14) return 0;
  const distFactor = clampedDist <= 1.8 ? 1 : Math.pow(1 - (clampedDist - 1.8) / 12.2, 1.65);
  const intensity = Math.min(1, 0.58 + activeGrillCount * 0.14);
  return Math.max(0, Math.min(1, distFactor * intensity));
}

export function generateInitialPhoneMessages(playerName: string): PhoneMessage[] {
  return [
    {
      id: 'msg_uncle_welcome',
      senderId: 'uncle_ahmed',
      senderName: 'عم أحمد',
      avatarEmoji: '👨‍🍳',
      text: injectPlayerName(
        'صباح الرزق يا {playerName}! سر الصنعة إنك تقلّب الكبدة كل شوية وتخلّي العيش سخن.. ربنا يفتحها عليك!',
        playerName,
      ),
      timeLabel: '08:15 ص',
      unread: true,
    },
  ];
}

/**
 * Creates realistic organic two-way WhatsApp threads (NOT all dumped on Day 1!).
 * Only Uncle Ahmed has a warm welcome message initially; other contacts unlock & message organically.
 */
export function createInitialPhoneChats(playerName: string): Record<PhoneContactId, PhoneChatThread> {
  return {
    uncle_ahmed: {
      contactId: 'uncle_ahmed',
      name: 'عم أحمد',
      roleLabel: 'أستاذ الكبدة',
      avatarEmoji: '👨‍🍳',
      accentHex: '#d97706',
      unlocked: true,
      unreadCount: 1,
      messages: [
        {
          id: 'wa_uncle_1',
          from: 'npc',
          text: injectPlayerName(
            'أهلاً بيك يا {playerName} يا ابني! الصاج جاهز في الميدان.. لما الكبدة تستوي تطلع 4 ساندوتشات، وقلّبها قبل ما تبرد أو تتحرق!',
            playerName,
          ),
          timeLabel: '08:15 ص',
          read: false,
        },
      ],
      quickReplies: [
        {
          id: 'qr_uncle_thanks',
          label: 'الله يكرمك يا عم أحمد 🙌',
          replyText: 'الله يكرمك يا عم أحمد! مش هكسفك وهخلي الحارة كلها تحلف بطعم الكبدة 🔥',
          npcResponse: injectPlayerName(
            'عاش يا {playerName}! روحك الحلوة دي هتجيبلك الرزق، خد دفعة طاقة ومعنويات عالية النهارده ⚡',
            playerName,
          ),
          effect: 'uncle_morale_boost',
        },
        {
          id: 'qr_uncle_secret',
          label: 'إيه سر التتبيلة يا معلم؟ 🌶️',
          replyText: 'قولي بقى إيه سر الخلطة بتاعتك اللي بتجيب الزباين من آخر الشارع؟',
          npcResponse:
            'السر في التقليب المستمر على الصاج والطحينة المتوصية ونضافة العربية.. الزبون بيحب المعلم النضيف!',
          effect: 'uncle_morale_boost',
        },
      ],
    },
    butcher: {
      contactId: 'butcher',
      name: 'المعلم الجزار',
      roleLabel: 'جزارة المعلم 🥩',
      avatarEmoji: '🥩',
      accentHex: '#b91c1c',
      unlocked: true,
      unreadCount: 1,
      messages: [
        {
          id: 'wa_butcher_1',
          from: 'npc',
          text: injectPlayerName(
            'صباح اللحمة البلدي يا {playerName}! لو محتاج قفص خامات أو سجق طازة، رد عليا هنا وأعملك خصم جدعنة 25% النهارده!',
            playerName,
          ),
          timeLabel: '08:40 ص',
          read: false,
        },
      ],
      quickReplies: [
        {
          id: 'qr_butcher_deal',
          label: 'احجزلي خصم 25% يا معلم! 🥩',
          replyText: 'يا ريت والله يا معلم! احجزلي قفص كبدة طازة بخصم الـ 25% وأنا جايلك المحل 💸',
          npcResponse: injectPlayerName(
            'تم يا {playerName}! خصم 25% متفعّل ليك في جزارة المعلم طول النهارده (90 ج.م بدل 120 ج.م) ✅',
            playerName,
          ),
          effect: 'butcher_discount_25',
        },
        {
          id: 'qr_butcher_later',
          label: 'لسه معايا بضاعة دلوقتي 👍',
          replyText: 'تسلم يا معلم، معايا خامات دلوقتي وأول ما تقرب تخلص هعدّي عليك فوراً!',
          npcResponse: 'تنور في أي وقت يا نجم.. والخصم شغّال ليك النهارده برضه عشانك جدع!',
          effect: 'butcher_discount_25',
        },
      ],
    },
    benefactor: {
      contactId: 'benefactor',
      name: 'أ. كريم (فاعل الخير)',
      roleLabel: 'داعمك الأول 🤝',
      avatarEmoji: '🤝',
      accentHex: '#0284c7',
      unlocked: true,
      unreadCount: 0,
      messages: [
        {
          id: 'wa_karim_1',
          from: 'npc',
          text: injectPlayerName(
            'طمّني عليك يا {playerName}.. عامل إيه مع عم أحمد في أول يوم شغل؟',
            playerName,
          ),
          timeLabel: '09:10 ص',
          read: true,
        },
      ],
      quickReplies: [
        {
          id: 'qr_karim_great',
          label: 'الحمد لله الشغل ماشي نار 🔥',
          replyText: 'الحمد لله يا أستاذ كريم! الزباين بتشكر في الأكل وبحوّش لعربيتي الخاصة 🛒',
          npcResponse: injectPlayerName(
            'برافو عليك يا {playerName}! هبعتلك أصحابي يشتروا منك النهارده — خد 50 ج.م شاي ومواصلات على حسابي 💸',
            playerName,
          ),
          effect: 'karim_tip_bonus',
        },
        {
          id: 'qr_karim_advice',
          label: 'محتاج نصيحة عشان أكبر 📈',
          replyText: 'تنصحني أشتري إيه الأول لما أجمع فلوس؟',
          npcResponse:
            'افتح السجق من الجزارة، واشترِ عربيتك الخاصة من السمسار بـ 3,000 ج.م عشان تاخد 100% من المكسب!',
        },
      ],
    },
    landlord: {
      contactId: 'landlord',
      name: 'الحاج حنفي',
      roleLabel: 'صاحب العمارة 😠',
      avatarEmoji: '😠',
      accentHex: '#7c2d12',
      unlocked: true,
      unreadCount: 0,
      messages: [
        {
          id: 'wa_landlord_1',
          from: 'npc',
          text: injectPlayerName(
            'سمعت إنك شغال على عربية كبدة يا {playerName}؟ هههه نشوف هتكمل كام يوم!',
            playerName,
          ),
          timeLabel: '10:05 ص',
          read: true,
        },
      ],
      quickReplies: [
        {
          id: 'qr_landlord_bold',
          label: 'بكرا تشوف مطعمي الكبير 🔥',
          replyText: 'اضحك براحتك يا حاج.. بكرا هتشوف مطعمي في حي الكورنيش والناس واقفة طابور!',
          npcResponse: 'ههه كلام في الهوا! لما تبقى تفتح محل بجد ابقى كلمني يا شاطر!',
          effect: 'landlord_spark',
        },
        {
          id: 'qr_landlord_calm',
          label: 'ربنا يسهل والرزق على الله 🤲',
          replyText: 'الرزق على الله يا حاج، والشغل مش عيب!',
          npcResponse: 'ماشي يا سيدي.. الأيام بينا وهنشوف!',
          effect: 'landlord_spark',
        },
      ],
    },
    salma: {
      contactId: 'salma',
      name: 'سلمى',
      roleLabel: 'بنت الحاج حنفي 💐',
      avatarEmoji: '💐',
      accentHex: '#db2777',
      unlocked: false,
      unreadCount: 0,
      messages: [],
      quickReplies: [
        {
          id: 'qr_salma_promise',
          label: 'أوعدك هحقق حلمنا 💍',
          replyText: 'أوعدك يا سلمى هفتح المطعم الكبير وأشتري بيت الأحلام قريب جداً ❤️',
          npcResponse: injectPlayerName(
            'أنا واثقة فيك من أول يوم يا {playerName}! ربنا يوفقك ويقويك دايماً ✨',
            playerName,
          ),
          effect: 'salma_energy',
        },
      ],
    },
  };
}

export function appendWalletTransaction(
  existing: readonly WalletTransaction[],
  entry: Omit<WalletTransaction, 'id'>,
): WalletTransaction[] {
  const next: WalletTransaction = {
    ...entry,
    id: `tx_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
  };
  return [next, ...existing].slice(0, 25);
}

export function declineNeighborhoodContract(
  contracts: readonly NeighborhoodContract[],
  contractId: string,
): NeighborhoodContract[] {
  return contracts.map((c) => (c.id === contractId ? { ...c, accepted: false, declined: true } : c));
}

export function buildMorningPhoneMessages(params: {
  day: number;
  chapter: StoryChapter;
  cash: number;
  playerName: string;
  butcherFlashSale: boolean;
}): PhoneMessage[] {
  const { day, chapter, cash, playerName, butcherFlashSale } = params;
  const out: PhoneMessage[] = [];

  if (butcherFlashSale) {
    out.push({
      id: `msg_butcher_sale_d${day}`,
      senderId: 'butcher',
      senderName: 'المعلم الجزار',
      avatarEmoji: '🥩',
      text: injectPlayerName(
        'يا {playerName} الحق العرض! خصم 30% على قفص خامات الكبدة النهارده بس (84 ج.م بدل 120 ج.م)!',
        playerName,
      ),
      timeLabel: '08:05 ص',
      unread: true,
      flashSaleDiscountPct: 30,
    });
  }

  if (chapter >= 5) {
    out.push({
      id: `msg_salma_d${day}`,
      senderId: 'salma',
      senderName: 'سلمى',
      avatarEmoji: '💐',
      text: injectPlayerName(
        'صباح الخير يا {playerName}، فخورة بيك جداً! الحارة كلها بتتكلم عن أكل مطعمك وشطارتك.',
        playerName,
      ),
      timeLabel: '08:20 ص',
      unread: true,
    });
  } else if (day % 2 === 0) {
    out.push({
      id: `msg_uncle_tip_d${day}`,
      senderId: 'uncle_ahmed',
      senderName: 'عم أحمد',
      avatarEmoji: '👨‍🍳',
      text: injectPlayerName(
        'صباح الفل يا {playerName}! متنساش تمسح الطاولة بالفوطة لما تتوسخ، النظافة بترفع التقييم والبقشيش!',
        playerName,
      ),
      timeLabel: '08:10 ص',
      unread: true,
    });
  }

  if (cash >= 3500 && day >= 2) {
    out.push({
      id: `msg_landlord_nervous_d${day}`,
      senderId: 'landlord',
      senderName: 'الحاج حنفي',
      avatarEmoji: '😰',
      text: injectPlayerName(
        'إيه ده يا {playerName}؟ الناس كلها واقفة طابور عندك! بقولك إيه.. لو احتجت شريك أنا موجود هاه!',
        playerName,
      ),
      timeLabel: '08:30 ص',
      unread: true,
    });
  }

  return out;
}

export function generateDailyContracts(
  day: number,
  unlockedIngredients: readonly StoryIngredientId[],
  rng: () => number = Math.random,
): NeighborhoodContract[] {
  const meats: LiveMeatKind[] = ['kebda'];
  if (unlockedIngredients.includes('sogoq')) meats.push('sogoq');
  if (unlockedIngredients.includes('kalawi')) meats.push('kalawi');
  if (unlockedIngredients.includes('kofta')) meats.push('kofta');

  const pool: { client: string; count: number; baseReward: number }[] = [
    { client: 'قهوة المعلم', count: 3, baseReward: 220 },
    { client: 'ورشة الميكانيكي', count: 4, baseReward: 300 },
    { client: 'مكتبة الشارع', count: 3, baseReward: 240 },
    { client: 'محل الحلاقة', count: 2, baseReward: 170 },
    { client: 'عمال الميدان', count: 5, baseReward: 390 },
  ];

  const firstIdx = Math.floor(rng() * pool.length);
  const secondIdx = (firstIdx + 1 + Math.floor(rng() * (pool.length - 1))) % pool.length;

  const pickedIndices = [firstIdx, secondIdx];
  return pickedIndices.map((pIdx, idx) => {
    const spec = pool[pIdx];
    const meat: LiveMeatKind =
      idx === 1 && meats.length > 1 ? meats[1 + Math.floor(rng() * (meats.length - 1))] : 'kebda';
    const meatName = MEAT_META[meat].arabic;
    const rewardCash = spec.baseReward + (meat !== 'kebda' ? 40 : 0);
    return {
      id: `contract_d${day}_${idx}`,
      clientName: spec.client,
      title: `${spec.client} طالبة ${spec.count} ساندوتشات ${meatName} — مكافأة +${rewardCash} ج.م`,
      meat,
      targetCount: spec.count,
      progress: 0,
      rewardCash,
      accepted: false,
      completed: false,
    };
  });
}

export function advanceContractProgress(
  contracts: readonly NeighborhoodContract[],
  deliveredMeat: LiveMeatKind,
): { contracts: NeighborhoodContract[]; completedContract: NeighborhoodContract | null } {
  let completedContract: NeighborhoodContract | null = null;
  let applied = false;

  const next = contracts.map((c) => {
    if (applied || !c.accepted || c.completed || c.meat !== deliveredMeat) {
      return c;
    }
    applied = true;
    const nextProgress = Math.min(c.targetCount, c.progress + 1);
    const completed = nextProgress >= c.targetCount;
    const updated: NeighborhoodContract = {
      ...c,
      progress: nextProgress,
      completed,
    };
    if (completed) {
      completedContract = updated;
    }
    return updated;
  });

  return { contracts: next, completedContract };
}

export function generateInitialReviews(playerName: string): StreetReview[] {
  return [
    {
      id: 'rev_init_1',
      author: 'أبو حميد',
      rating: 5,
      text: injectPlayerName('ريحة الكبدة واصلة لآخر الشارع! عاش يا {playerName} 🔥', playerName),
      timeLabel: 'اليوم',
    },
    {
      id: 'rev_init_2',
      author: 'أم يوسف',
      rating: 4,
      text: 'العيش طازة والطحينة مظبوطة، بس ساعة الغدا بتبقى زحمة شوية!',
      timeLabel: 'اليوم',
    },
  ];
}

export function generateReviewForDelivery(params: {
  playerName: string;
  customerName: string;
  exactExtras: boolean;
  isBlogger: boolean;
  isRegular: boolean;
  timeLabel: string;
  rng?: () => number;
}): StreetReview {
  const rng = params.rng ?? Math.random;
  if (params.isBlogger) {
    return {
      id: `rev_${Date.now()}_${Math.floor(rng() * 999)}`,
      author: `${params.customerName} 🎥`,
      rating: 5,
      text: injectPlayerName(
        'عملت ريفيو لايف لأشهر عربية كبدة في الحارة! طعم عالمي يا {playerName} و10 من 10 🔥',
        params.playerName,
      ),
      timeLabel: params.timeLabel,
    };
  }
  if (params.isRegular) {
    return {
      id: `rev_${Date.now()}_${Math.floor(rng() * 999)}`,
      author: `${params.customerName} ⭐`,
      rating: 5,
      text: injectPlayerName(
        'زبونك الدائم يا {playerName}! عمري ما أكلت ساندوتش بالجمال ده في الحتة كلها.',
        params.playerName,
      ),
      timeLabel: params.timeLabel,
    };
  }
  const goodPool = [
    'التتبيلة تحفة والعيش سخن نار! أنصح الكل يجربه 🔥',
    'أسرع إيد على الصاج في الميدان كله.. تسلم إيدك يا معلم!',
    'الطحينة والشطة في حتة تانية خالص.. هاجي تاني بكره 😋',
    'أحلى كبدة إسكندراني وسعرها على قد الإيد 💸',
  ];
  const okPool = [
    'الطعم ممتاز بس كنت نفسي الإضافات تبقى مظبوطة أكتر.',
    'ساندوتش حلو ويشبّع، ربنا يوسع رزقك!',
  ];
  const list = params.exactExtras ? goodPool : okPool;
  return {
    id: `rev_${Date.now()}_${Math.floor(rng() * 999)}`,
    author: params.customerName,
    rating: params.exactExtras ? 5 : 4,
    text: list[Math.floor(rng() * list.length)] ?? list[0],
    timeLabel: params.timeLabel,
  };
}

export const LOYAL_REGULARS: readonly { name: string; greetingTemplate: string; bonusTip: number }[] = [
  {
    name: 'الأسطى محسن (زبون دائم)',
    greetingTemplate: 'أهلاً يا {playerName}! اعملّي المعتاد من إيدك الحلوة ⭐',
    bonusTip: 20,
  },
  {
    name: 'الحاجة أمينة (زبونة دائمة)',
    greetingTemplate: 'ربنا يباركلك يا {playerName} يا ابني.. أحلى ساندوتش في الحارة ⭐',
    bonusTip: 18,
  },
  {
    name: 'كابتن سمير (زبون دائم)',
    greetingTemplate: 'مساء الفل يا نجم {playerName}! جاي مخصوص عشان كبدتك ⭐',
    bonusTip: 22,
  },
];

export const AMBIENT_PEDESTRIAN_GREETINGS: readonly string[] = [
  'صباح الفل يا {playerName}!',
  'تسلم إيدك يا معلم!',
  'الريحة تجنن النهارده 🔥',
  'الله ينوّر يا {playerName}!',
  'عربية شيك ونضيفة ما شاء الله',
];

// ============================================================================
// MARKET STREET WALK-IN SHOPS: BAKERY, SPICE SHOP, SUPERMARKET & BALADI QAHWA
// ============================================================================

export interface MarketShopProduct {
  id: string;
  shop: 'bakery' | 'spices' | 'supermarket' | 'qahwa';
  name: string;
  description: string;
  price: number;
  icon: string;
  breadGain?: number;
  spiceTipBonusPct?: number;
  coldDrinksGain?: number;
  energyGain?: number;
  hungerGain?: number;
  drinkBoostSec?: number;
}

export const BAKERY_SHOP_ITEMS: readonly MarketShopProduct[] = [
  {
    id: 'bakery_fino_bundle',
    shop: 'bakery',
    name: 'ربطة عيش فينو سخن (+20 رغيف)',
    description: 'عيش فينو مقرمش طالع من الفرن حالاً للزباين',
    price: 40,
    icon: '🥖',
    breadGain: 20,
  },
  {
    id: 'bakery_baladi_bundle',
    shop: 'bakery',
    name: 'ربطة عيش بلدي طازة (+20 رغيف)',
    description: 'عيش بلدي مدوّر دافي من الفرن البلدي',
    price: 35,
    icon: '🫓',
    breadGain: 20,
  },
  {
    id: 'bakery_kaiser_shami',
    shop: 'bakery',
    name: 'عيش كيزر وشامي طازة (+25 رغيف)',
    description: 'تشكيلة عيش كيزر وشامي طري جاهز للساندوتشات السريعة',
    price: 48,
    icon: '🍞',
    breadGain: 25,
  },
  {
    id: 'bakery_crate_combo',
    shop: 'bakery',
    name: 'قفص عيش مشكّل للمعلم (+40 رغيف)',
    description: 'كمية موفرة فينو وبلدي تكفّيك طول اليوم!',
    price: 65,
    icon: '📦',
    breadGain: 40,
  },
];

export const SPICE_SHOP_ITEMS: readonly MarketShopProduct[] = [
  {
    id: 'spices_khalta',
    shop: 'spices',
    name: 'خلطة توابل الكبدة السرية',
    description: 'كمون + كزبرة + فلفل أسود — ترفع بقشيش اليوم +15%',
    price: 90,
    icon: '🌶️',
    spiceTipBonusPct: 15,
  },
  {
    id: 'spices_tahina_gold',
    shop: 'spices',
    name: 'طحينة خام سمسم بلدي',
    description: 'طعم غني وجودة عالية — ترفع بقشيش اليوم +20%',
    price: 115,
    icon: '🥣',
    spiceTipBonusPct: 20,
  },
  {
    id: 'spices_daqa_garlic',
    shop: 'spices',
    name: 'شطة ودقة وثوم إسكندراني',
    description: 'ريحة الكبدة تجيب آخر الشارع! ترفع بقشيش اليوم +25%',
    price: 145,
    icon: '🧄',
    spiceTipBonusPct: 25,
  },
  {
    id: 'spices_baladi_pickles',
    shop: 'spices',
    name: 'مخلل بلدي متوصي وطعم بيتي',
    description: 'لفت وجزر وخيار مخلل متبّل — يرفع بقشيش اليوم +15%',
    price: 95,
    icon: '🥒',
    spiceTipBonusPct: 15,
  },
];

export const SUPERMARKET_SHOP_ITEMS: readonly MarketShopProduct[] = [
  {
    id: 'super_cold_water',
    shop: 'supermarket',
    name: 'مياه غازية ومياه معدنية ساقعة',
    description: 'تنعشك فوراً وتستعيد +25% طاقة',
    price: 15,
    icon: '💧',
    energyGain: 25,
    hungerGain: 10,
  },
  {
    id: 'super_juice_snack',
    shop: 'supermarket',
    name: 'عصير بارد + سناكس ومقرمشات',
    description: 'وجبة خفيفة سريعة: +40% طاقة و +35% شبع',
    price: 30,
    icon: '🧃',
    energyGain: 40,
    hungerGain: 35,
  },
  {
    id: 'super_canned_groceries',
    shop: 'supermarket',
    name: 'سلع ومعلبات وسناكس عائلية',
    description: 'تموين وبقالة سريعة ترفع الشبع +45% والطاقة +30%',
    price: 35,
    icon: '🥫',
    energyGain: 30,
    hungerGain: 45,
  },
  {
    id: 'super_energy_drink',
    shop: 'supermarket',
    name: 'مشروب طاقة ومياه غازية مثلّجة ⚡',
    description: '+65% طاقة + سرعة طبخ فائقة لمدة 90 ثانية!',
    price: 55,
    icon: '⚡',
    energyGain: 65,
    hungerGain: 15,
    drinkBoostSec: 90,
  },
  {
    id: 'super_soda_case',
    shop: 'supermarket',
    name: 'كرتونة مشروبات وكانز للبيع (+15 زجاجة)',
    description: 'تبيعها مع الساندوتشات وتكسب +18 ج.م إضافي لكل زبون!',
    price: 85,
    icon: '🥤',
    coldDrinksGain: 15,
  },
];

export const QAHWA_MENU_ITEMS: readonly MarketShopProduct[] = [
  {
    id: 'qahwa_mint_tea',
    shop: 'qahwa',
    name: 'كوباية شاي كشري بالنعناع 🍵',
    description: 'تظبّط المزاج وترجّعلك +35% طاقة فوراً',
    price: 15,
    icon: '🍵',
    energyGain: 35,
    hungerGain: 10,
  },
  {
    id: 'qahwa_mazboot',
    shop: 'qahwa',
    name: 'فنجان قهوة مظبوط / سادة ☕',
    description: '+50% طاقة + تركيز وسرعة طبخ لمدة 75 ثانية!',
    price: 25,
    icon: '☕',
    energyGain: 50,
    hungerGain: 10,
    drinkBoostSec: 75,
  },
  {
    id: 'qahwa_sahlab',
    shop: 'qahwa',
    name: 'سحلب ومشروبات ساخنة بالمكسرات 🥛',
    description: '+60% طاقة و +45% شبع عشان تكمل الشيفت ببطولة!',
    price: 35,
    icon: '🥛',
    energyGain: 60,
    hungerGain: 45,
  },
];

export const ALL_MARKET_SHOP_PRODUCTS: readonly MarketShopProduct[] = [
  ...BAKERY_SHOP_ITEMS,
  ...SPICE_SHOP_ITEMS,
  ...SUPERMARKET_SHOP_ITEMS,
  ...QAHWA_MENU_ITEMS,
];

export function getMarketProductsForShop(shopId: StoryShopId): readonly MarketShopProduct[] {
  return ALL_MARKET_SHOP_PRODUCTS.filter((p) => p.shop === shopId);
}

export function getStockCratesForShop(shopId: StoryShopId): readonly StockCrateKind[] {
  if (shopId === 'butcher') return ['meat_crate'];
  if (shopId === 'bakery') return ['bread_sack'];
  if (shopId === 'spices') return ['extras_crate'];
  return [];
}

export const QAHWA_TIPS: readonly string[] = [
  'القهوجي بيقولك: "من 1 الظهر لـ 3 العصر ومن 8 لـ 10 بالليل دي ساعة الزحمة.. حضّر الكبدة قبلها!" 🔥',
  'نصيحة المعلم: "خلطة التوابل من عطارة أبو الخير بتزود البقشيش طول اليوم وتخلي الزبون يسيب 5 نجوم!" ⭐',
  'سر الحارة: "افتح الواتساب كل يوم الصبح.. المعلم الجزار ساعات بيبعت خصم 30% على أقفاص اللحمة!" 💬',
  'نصيحة القهوجي: "لما تشتري كرتونة كانز من السوبر ماركت، كل زبون بياخد ساقع ويزوّد مكسبك +18 ج.م!" 🥫',
  'حكمة القهوة: "العيش السخن من الفرن أرخص بكتير.. ومتنساش تقلّب الصاج قبل ما ينشف!" 🥖',
  'كلام كبير: "اشترك في أوضة السطوح أو الشقة من مكتب السمسار.. النوم المريح بيديك طاقة 100% وبونص بقشيش!" 🏠',
];

export const COLD_DRINK_SALE_BONUS_EGP = 18;
export const MAX_DAILY_SPICE_BONUS_PCT = 40;

export interface MarketPurchaseState {
  cash: number;
  day: number;
  breadStock: number;
  energy: number;
  hunger: number;
  spiceBonusPct: number;
  spiceBonusDay: number;
  coldDrinksStock: number;
}

export interface MarketPurchaseResult {
  ok: boolean;
  reason?: string;
  product?: MarketShopProduct;
  next: MarketPurchaseState;
  drinkBoostSec: number;
  toastText?: string;
}

/**
 * Pure deterministic handler for Bakery, Spice Shop, Supermarket, and Qahwa purchases.
 */
export function applyMarketShopPurchase(
  state: MarketPurchaseState,
  productId: string,
): MarketPurchaseResult {
  const product = ALL_MARKET_SHOP_PRODUCTS.find((p) => p.id === productId);
  if (!product) {
    return { ok: false, reason: 'المنتج غير متاح', next: state, drinkBoostSec: 0 };
  }
  if (state.cash < product.price) {
    return { ok: false, reason: 'الفلوس مش كفاية!', next: state, drinkBoostSec: 0 };
  }

  const activeSpicePct = state.spiceBonusDay === state.day ? state.spiceBonusPct : 0;
  if (product.spiceTipBonusPct && activeSpicePct >= MAX_DAILY_SPICE_BONUS_PCT) {
    return {
      ok: false,
      reason: `وصلت لأقصى جودة توابل اليوم (+${MAX_DAILY_SPICE_BONUS_PCT}%)! ✨`,
      next: state,
      drinkBoostSec: 0,
    };
  }

  const nextBread = product.breadGain
    ? Math.min(MAX_BREAD_STOCK, state.breadStock + product.breadGain)
    : state.breadStock;
  const nextEnergy = product.energyGain ? clampVital(state.energy + product.energyGain) : state.energy;
  const nextHunger = product.hungerGain ? clampVital(state.hunger + product.hungerGain) : state.hunger;
  const nextSpicePct = product.spiceTipBonusPct
    ? Math.min(MAX_DAILY_SPICE_BONUS_PCT, activeSpicePct + product.spiceTipBonusPct)
    : activeSpicePct;
  const nextSpiceDay = product.spiceTipBonusPct ? state.day : state.spiceBonusDay;
  const nextColdDrinks = product.coldDrinksGain
    ? Math.min(60, state.coldDrinksStock + product.coldDrinksGain)
    : state.coldDrinksStock;

  let toastText = `${product.icon} اشتريت ${product.name}!`;
  if (product.breadGain) {
    toastText = `🥖 تم تزويد العربية بـ +${product.breadGain} رغيف سخن (المخزون: ${nextBread})`;
  } else if (product.spiceTipBonusPct) {
    toastText = `🌶️ جودة الساندوتشات والبقشيش ارتفعت إلى +${nextSpicePct}% طول اليوم!`;
  } else if (product.coldDrinksGain) {
    toastText = `🥫 تم تخزين +${product.coldDrinksGain} كانز بارد (+${COLD_DRINK_SALE_BONUS_EGP} ج.م لكل طلب)!`;
  } else if (product.drinkBoostSec) {
    toastText = `${product.icon} بالهنا والشفا! طاقتك اتشحنت وسرعة الطبخ زادت ⚡`;
  }

  return {
    ok: true,
    product,
    next: {
      cash: state.cash - product.price,
      day: state.day,
      breadStock: nextBread,
      energy: nextEnergy,
      hunger: nextHunger,
      spiceBonusPct: nextSpicePct,
      spiceBonusDay: nextSpiceDay,
      coldDrinksStock: nextColdDrinks,
    },
    drinkBoostSec: product.drinkBoostSec ?? 0,
    toastText,
  };
}

/**
 * Pure handler for sitting & relaxing for 1 hour at the Baladi Qahwa (+1h clock, +28% energy).
 */
export function applyQahwaRestHour(params: {
  timeOfDayHours: number;
  energy: number;
}): { ok: boolean; timeOfDayHours: number; energy: number; reason?: string } {
  if (params.timeOfDayHours >= 22.0) {
    return {
      ok: false,
      timeOfDayHours: params.timeOfDayHours,
      energy: params.energy,
      reason: 'الليل ليّل يا معلم 🌙 روح نام في بيتك عشان يوم جديد!',
    };
  }
  return {
    ok: true,
    timeOfDayHours: Math.min(22.5, Number((params.timeOfDayHours + 1.0).toFixed(2))),
    energy: clampVital(params.energy + 28),
  };
}

