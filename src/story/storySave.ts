import { createDefaultProgress } from '../game/storage';
import { MenuItemId, PlayerProgress, VenueTier } from '../game/types';
import { STORY_DAY_START_HOUR } from './storyDayCycle';
import {
  createInitialPhoneChats,
  DEFAULT_INITIAL_BREAD_STOCK,
  DEFAULT_INITIAL_EXTRAS_STOCK,
  DEFAULT_INITIAL_MEAT_STOCK,
  generateDailyContracts,
  generateInitialPhoneMessages,
  generateInitialReviews,
  MAX_BREAD_STOCK,
  MAX_EXTRAS_STOCK,
  MAX_MEAT_STOCK,
} from './storyLifeSim';
import {
  BusinessTier,
  DialogueLine,
  HousingTier,
  StoryChapter,
  StoryChapter1Progress,
  StoryEquipmentState,
  StoryIngredientId,
  StoryObjective,
  StorySaveData,
  StoryShopId,
} from './storyTypes';

export const STORY_SAVE_KEY = 'kebda_story_save_v1';
export const DEFAULT_STORY_PLAYER_NAME = 'مالك';
export const CHAPTER4_CHALLENGE_TARGET_ORDERS = 10;
export const CHAPTER4_CHALLENGE_BONUS = 1000;
export const CHAPTER6_TRIGGER_CASH = 40000;
export const CHAPTER6_TRIGGER_HOUR = 18.5; // 06:30 م
export const TIER3_RESTAURANT_COST = 60000;
export const DREAM_VILLA_GOAL_CASH = 150000;

export interface ButcherShopItem {
  id: StoryIngredientId;
  shopId: StoryShopId;
  name: string;
  description: string;
  price: number;
  requiredBusinessTier: BusinessTier;
  lockBadge?: string;
}

export const BUTCHER_SHOP_ITEMS: readonly ButcherShopItem[] = [
  {
    id: 'kebda',
    shopId: 'butcher',
    name: 'كبدة إسكندراني وبلدي طازة',
    description: 'الأساس في الشغل — مفتوحة من أول يوم',
    price: 0,
    requiredBusinessTier: 0,
  },
  {
    id: 'sogoq',
    shopId: 'butcher',
    name: 'سجق بلدي متبّل',
    description: 'يزوّد تنوع الطلبات وأرباح الصاج',
    price: 400,
    requiredBusinessTier: 0,
  },
  {
    id: 'kalawi',
    shopId: 'butcher',
    name: 'كلاوي طازة',
    description: 'صنف شعبي مطلوب وسعره عالي',
    price: 650,
    requiredBusinessTier: 0,
  },
  {
    id: 'kofta',
    shopId: 'butcher',
    name: 'كفتة بلدي مشوية',
    description: 'تفتح ساندوتشات الكفتة الدسمة',
    price: 900,
    requiredBusinessTier: 0,
  },
  {
    id: 'hawawshi',
    shopId: 'butcher',
    name: 'حواوشي إسكندراني',
    description: 'وجبة لحم مفروم متبّل بسعر ومكسب ممتاز',
    price: 2500,
    requiredBusinessTier: 2,
    lockBadge: 'يُفتح بعد المطعم الصغير 🔒',
  },
  {
    id: 'condiments',
    shopId: 'spices',
    name: 'خلطة طحينة ومخلل وشطة متوصية',
    description: 'خلطة العطار السرية ترفع البقشيش ورضا الزباين',
    price: 500,
    requiredBusinessTier: 0,
  },
  {
    id: 'fries',
    shopId: 'supermarket',
    name: 'بطاطس مقرمشة ومقرمشات المطعم',
    description: 'سناكس وباكيتات بطاطس جاهزة للقلي بمكسب سريع',
    price: 1800,
    requiredBusinessTier: 2,
    lockBadge: 'يُفتح بعد المطعم الصغير 🔒',
  },
  {
    id: 'drinks',
    shopId: 'supermarket',
    name: 'قسم المشروبات الباردة والمياه الغازية',
    description: 'تشكيلة مشروبات ساقعة وعصاير باردة مع الوجبات',
    price: 2200,
    requiredBusinessTier: 2,
    lockBadge: 'يُفتح بعد المطعم الصغير 🔒',
  },
  {
    id: 'coffee',
    shopId: 'qahwa',
    name: 'ركن القهوة البلدي ☕',
    description: 'قهوة سادة ومظبوط وزيادة على السبرتاية بمكسب كبير',
    price: 5000,
    requiredBusinessTier: 3,
    lockBadge: 'يُفتح بعد المطعم الكبير 🔒',
  },
];

export function getUnlockableItemsForShop(shopId: StoryShopId): readonly ButcherShopItem[] {
  return BUTCHER_SHOP_ITEMS.filter((item) => item.shopId === shopId);
}

export type EquipmentUpgradeId =
  | 'grill_speed'
  | 'extra_slots'
  | 'fast_prep'
  | 'aziza_stick'
  | 'mute_caller'
  | 'delivery_phone'
  | 'drinks_fridge'
  | 'bright_lights';

export interface EquipmentShopItem {
  id: EquipmentUpgradeId;
  name: string;
  description: string;
  price: number;
  requiredBusinessTier: BusinessTier;
  lockBadge?: string;
}

export const EQUIPMENT_SHOP_ITEMS: readonly EquipmentShopItem[] = [
  {
    id: 'grill_speed',
    name: 'تطوير نار وسرعة الصاج 🔥',
    description: 'يسوّي الأكل أسرع (حتى مستوى 3)',
    price: 750,
    requiredBusinessTier: 0,
  },
  {
    id: 'extra_slots',
    name: 'توسيع فتحات الصاج 🍳',
    description: 'مساحة أكبر لرص اللحوم والسجق سوا',
    price: 1100,
    requiredBusinessTier: 0,
  },
  {
    id: 'fast_prep',
    name: 'تحضير وتغليف سريع ⚡',
    description: 'يزوّد سرعة التعبئة ورفع البقشيش',
    price: 950,
    requiredBusinessTier: 0,
  },
  {
    id: 'aziza_stick',
    name: 'العصاية عزيزة 🏏',
    description: 'تمسك الزبون الهربان وترجّع فلوسك فوراً',
    price: 850,
    requiredBusinessTier: 0,
  },
  {
    id: 'mute_caller',
    name: 'المنادي الأخرس 🕺',
    description: 'يجذب زباين أكتر للشارع بنسبة +25%',
    price: 1400,
    requiredBusinessTier: 0,
  },
  {
    id: 'delivery_phone',
    name: 'تليفون الدليفري 📞',
    description: 'استقبل طلبات دليفري بمكسب إضافي',
    price: 3200,
    requiredBusinessTier: 2,
    lockBadge: 'يُفتح بعد المطعم الصغير 🔒',
  },
  {
    id: 'drinks_fridge',
    name: 'ثلاجة المشروبات 🧊',
    description: 'مشروبات ساقعة جاهزة للتقديم السريع',
    price: 2800,
    requiredBusinessTier: 2,
    lockBadge: 'يُفتح بعد المطعم الصغير 🔒',
  },
  {
    id: 'bright_lights',
    name: 'إضاءة ولمبات عربية قوية 💡',
    description: 'كشافات دافية تنوّر عربيتك بالليل وتزوّد بقشيش المساء +10%',
    price: 650,
    requiredBusinessTier: 0,
  },
];

export interface BusinessVenueOption {
  tier: BusinessTier;
  name: string;
  description: string;
  price: number;
  profitLabel: string;
}

export const STORY_BUSINESS_OPTIONS: readonly BusinessVenueOption[] = [
  {
    tier: 1,
    name: 'عربيتك الخاصة 🛒',
    description: 'عربية كبدة متطورة باسمك في ميدان عم أحمد',
    price: 3000,
    profitLabel: 'تحتفظ بـ 100% من المكسب',
  },
  {
    tier: 2,
    name: 'المطعم الصغير 🏪',
    description: 'مطعم شعبي بقعدات وتندة ويفتح أصناف المستوى التاني',
    price: 25000,
    profitLabel: '+35% زيادة في أسعار الطلبات',
  },
  {
    tier: 3,
    name: 'المطعم الكبير الحديث 🏢',
    description: 'مطعم فخم في حي الكورنيش بزبائن VIP وركن القهوة ☕',
    price: TIER3_RESTAURANT_COST,
    profitLabel: '+75% زيادة في الإيرادات + يفتح بيت الأحلام',
  },
];

export interface HousingOption {
  tier: HousingTier;
  name: string;
  description: string;
  price: number;
  tipBonusPct: number;
  requiresTier3Business?: boolean;
}

export const STORY_HOUSING_OPTIONS: readonly HousingOption[] = [
  {
    tier: 0,
    name: 'فرشة الكرتون جمب الزبالة',
    description: 'بداية المشوار في حارة البداية',
    price: 0,
    tipBonusPct: 0,
  },
  {
    tier: 1,
    name: 'أوضة صغيرة على السطوح 🛏️',
    description: 'أوضة دافية بمروحة وسرير مريح في حي السطوح',
    price: 1500,
    tipBonusPct: 10,
  },
  {
    tier: 2,
    name: 'شقة شعبية محترمة 🏠',
    description: 'شقة كاملة بأنتريه وتلفزيون وبلكونة وسرير مريح',
    price: 12000,
    tipBonusPct: 20,
  },
  {
    tier: 3,
    name: 'فيلا بيت الأحلام + الجواز 💍',
    description: 'فيلا فخمة في حي الكورنيش وحفل الفرح الكبير',
    price: DREAM_VILLA_GOAL_CASH,
    tipBonusPct: 35,
    requiresTier3Business: true,
  },
];

export function getHousingTipBonusPct(housingTier: HousingTier): number {
  const found = STORY_HOUSING_OPTIONS.find((h) => h.tier === housingTier);
  return found ? found.tipBonusPct : 0;
}

export function getStorySalePayout(
  grossSale: number,
  businessTier: BusinessTier,
  housingTier: HousingTier,
  outageDoubleBonus = false,
): { netAmount: number; label: string } {
  const base = Math.max(1, Math.round(grossSale));
  const tipMultiplier = 1 + getHousingTipBonusPct(housingTier) / 100;
  const outageMult = outageDoubleBonus ? 2 : 1;

  if (businessTier === 0) {
    const netAmount = Math.max(1, Math.round(base * 0.6 * tipMultiplier * outageMult));
    return { netAmount, label: `+${netAmount} ج.م (نصيبك 60%)` };
  }
  if (businessTier === 2) {
    const netAmount = Math.max(1, Math.round(base * 1.35 * tipMultiplier * outageMult));
    return {
      netAmount,
      label: outageDoubleBonus ? `+${netAmount} ج.م (ليلة التكاتف x2 🔥)` : `+${netAmount} ج.م (مطعم +35%)`,
    };
  }
  if (businessTier === 3) {
    const netAmount = Math.max(1, Math.round(base * 1.75 * tipMultiplier * outageMult));
    return {
      netAmount,
      label: outageDoubleBonus ? `+${netAmount} ج.م (x2 🔥)` : `+${netAmount} ج.م (VIP +75%)`,
    };
  }
  const netAmount = Math.max(1, Math.round(base * tipMultiplier * outageMult));
  return { netAmount, label: `+${netAmount} ج.م` };
}

export function shouldTriggerChapter6Outage(save: StorySaveData): boolean {
  if (save.businessTier !== 2) return false;
  if (save.chapter6OutageDone) return false;
  if (save.timeOfDayHours < CHAPTER6_TRIGGER_HOUR) return false;
  const enoughCash = save.cash >= CHAPTER6_TRIGGER_CASH;
  const secondEveningAfterCh5 = save.chapter5CutsceneDone && save.day >= save.chapter5CompletedDay + 2;
  return enoughCash || secondEveningAfterCh5;
}

export function isReadyForDreamVillaFinale(save: StorySaveData): boolean {
  return save.businessTier >= 3 && save.cash >= DREAM_VILLA_GOAL_CASH && !save.chapter7FinaleDone;
}

export function sanitizeStoryPlayerName(raw: string | null | undefined): string {
  const cleaned = (raw ?? '').trim().replace(/\s+/g, ' ').slice(0, 20);
  return cleaned.length > 0 ? cleaned : DEFAULT_STORY_PLAYER_NAME;
}

export function injectPlayerName(template: string, playerName: string): string {
  const safeName = sanitizeStoryPlayerName(playerName);
  return template.replace(/\{playerName\}/g, safeName);
}

export function createDefaultEquipment(): StoryEquipmentState {
  return {
    grillSpeedLevel: 0,
    extraGrillSlots: false,
    fastPrep: false,
    azizaStick: false,
    muteCaller: false,
    deliveryPhone: false,
    drinksFridge: false,
    brightLights: false,
  };
}

export function createNewStorySave(playerName: string): StorySaveData {
  const safeName = sanitizeStoryPlayerName(playerName);
  return {
    version: 1,
    playerName: safeName,
    chapter: 1,
    day: 1,
    cash: 0,
    totalCashEarned: 0,
    totalSandwichesServed: 0,
    housingTier: 0,
    businessTier: 0,
    scene: 'apartment',
    timeOfDayHours: STORY_DAY_START_HOUR,
    chapter1: {
      clothesCollected: false,
      foodCollected: false,
      evictionCutsceneDone: false,
    },
    chapter2Slept: false,
    chapter3MetUncleAhmed: false,
    chapter4CutsceneDone: false,
    chapter4ChallengeActive: false,
    chapter4ChallengeServed: 0,
    chapter4ChallengeFailed: false,
    chapter4ChallengeDone: false,
    chapter5CutsceneDone: false,
    chapter5CompletedDay: 0,
    chapter6OutageDone: false,
    chapter6OutageNightActive: false,
    chapter7FinaleDone: false,
    sandboxUnlocked: false,
    unlockedIngredients: ['kebda'],
    equipment: createDefaultEquipment(),
    todayEarnings: 0,
    todayOrders: 0,
    meatStock: DEFAULT_INITIAL_MEAT_STOCK,
    breadStock: DEFAULT_INITIAL_BREAD_STOCK,
    extrasStock: DEFAULT_INITIAL_EXTRAS_STOCK,
    energy: 100,
    hunger: 100,
    morningBuffActive: false,
    starRating: 4.5,
    ordersSinceClean: 0,
    phoneMessages: generateInitialPhoneMessages(safeName),
    phoneChats: createInitialPhoneChats(safeName),
    walletTransactions: [],
    phoneWallpaper: 'cairo_night',
    phoneSilentMode: false,
    butcherChatDiscountDay: 0,
    milestoneCallsDone: [],
    activeGpsTarget: null,
    dailyContracts: generateDailyContracts(1, ['kebda']),
    reviews: generateInitialReviews(safeName),
    butcherFlashSaleDay: 0,
    dailyEventDoneDay: 0,
    spiceBonusPct: 0,
    spiceBonusDay: 0,
    coldDrinksStock: 0,
    morningHoseCleanedDay: 0,
    morningHoseBuffDay: 0,
    morningHoseCompletedAtHour: 0,
    updatedAt: Date.now(),
  };
}

function isValidChapter(value: unknown): value is StoryChapter {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 7;
}

export function loadStorySave(): StorySaveData | null {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(STORY_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StorySaveData>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!isValidChapter(parsed.chapter)) return null;

    const playerName = sanitizeStoryPlayerName(parsed.playerName);
    const day = typeof parsed.day === 'number' && parsed.day >= 1 ? Math.floor(parsed.day) : 1;
    const cash =
      typeof parsed.cash === 'number' && Number.isFinite(parsed.cash)
        ? Math.max(0, Math.floor(parsed.cash))
        : 0;
    const totalCashEarned =
      typeof parsed.totalCashEarned === 'number' && Number.isFinite(parsed.totalCashEarned)
        ? Math.max(cash, Math.floor(parsed.totalCashEarned))
        : cash;
    const totalSandwichesServed =
      typeof parsed.totalSandwichesServed === 'number' && Number.isFinite(parsed.totalSandwichesServed)
        ? Math.max(0, Math.floor(parsed.totalSandwichesServed))
        : 0;
    const housingTier: HousingTier =
      parsed.housingTier === 0 || parsed.housingTier === 1 || parsed.housingTier === 2 || parsed.housingTier === 3
        ? parsed.housingTier
        : 0;
    const businessTier: BusinessTier =
      parsed.businessTier === 0 || parsed.businessTier === 1 || parsed.businessTier === 2 || parsed.businessTier === 3
        ? parsed.businessTier
        : 0;

    let scene: StorySaveData['scene'] = 'apartment';
    if (parsed.scene === 'home_villa' && housingTier >= 3) scene = 'home_villa';
    else if (parsed.scene === 'home_apartment' && housingTier >= 2) scene = 'home_apartment';
    else if (parsed.scene === 'home_rooftop' && housingTier >= 1) scene = 'home_rooftop';
    else if (parsed.scene === 'city' || parsed.chapter >= 2) scene = 'city';

    const ch1 = parsed.chapter1;
    const chapter1: StoryChapter1Progress = {
      clothesCollected: Boolean(ch1?.clothesCollected),
      foodCollected: Boolean(ch1?.foodCollected),
      evictionCutsceneDone: Boolean(ch1?.evictionCutsceneDone),
    };

    const validIngredientIds = new Set<string>(BUTCHER_SHOP_ITEMS.map((item) => item.id));
    const rawIngredients: StoryIngredientId[] = Array.isArray(parsed.unlockedIngredients)
      ? parsed.unlockedIngredients.filter(
          (id): id is StoryIngredientId => typeof id === 'string' && validIngredientIds.has(id),
        )
      : [];
    const unlockedIngredients = Array.from(new Set<StoryIngredientId>(['kebda', ...rawIngredients]));

    const eq = parsed.equipment;
    const grillLvl =
      eq?.grillSpeedLevel === 1 || eq?.grillSpeedLevel === 2 || eq?.grillSpeedLevel === 3
        ? eq.grillSpeedLevel
        : 0;
    const equipment: StoryEquipmentState = {
      grillSpeedLevel: grillLvl,
      extraGrillSlots: Boolean(eq?.extraGrillSlots),
      fastPrep: Boolean(eq?.fastPrep),
      azizaStick: Boolean(eq?.azizaStick),
      muteCaller: Boolean(eq?.muteCaller),
      deliveryPhone: Boolean(eq?.deliveryPhone),
      drinksFridge: Boolean(eq?.drinksFridge),
      brightLights: Boolean(eq?.brightLights),
    };

    const timeOfDayHours =
      typeof parsed.timeOfDayHours === 'number' && Number.isFinite(parsed.timeOfDayHours)
        ? Math.max(6.5, Math.min(23.0, parsed.timeOfDayHours))
        : STORY_DAY_START_HOUR;

    return {
      version: 1,
      playerName,
      chapter: parsed.chapter,
      day,
      cash,
      totalCashEarned,
      totalSandwichesServed,
      housingTier,
      businessTier,
      scene,
      timeOfDayHours,
      chapter1,
      chapter2Slept: Boolean(parsed.chapter2Slept || parsed.chapter >= 3),
      chapter3MetUncleAhmed: Boolean(parsed.chapter3MetUncleAhmed || parsed.chapter >= 4),
      chapter4CutsceneDone: Boolean(parsed.chapter4CutsceneDone),
      chapter4ChallengeActive: Boolean(parsed.chapter4ChallengeActive),
      chapter4ChallengeServed:
        typeof parsed.chapter4ChallengeServed === 'number' ? Math.max(0, parsed.chapter4ChallengeServed) : 0,
      chapter4ChallengeFailed: Boolean(parsed.chapter4ChallengeFailed),
      chapter4ChallengeDone: Boolean(parsed.chapter4ChallengeDone),
      chapter5CutsceneDone: Boolean(parsed.chapter5CutsceneDone),
      chapter5CompletedDay:
        typeof parsed.chapter5CompletedDay === 'number' ? Math.max(0, Math.floor(parsed.chapter5CompletedDay)) : 0,
      chapter6OutageDone: Boolean(parsed.chapter6OutageDone),
      chapter6OutageNightActive: Boolean(parsed.chapter6OutageNightActive),
      chapter7FinaleDone: Boolean(parsed.chapter7FinaleDone),
      sandboxUnlocked: Boolean(parsed.sandboxUnlocked),
      unlockedIngredients,
      equipment,
      todayEarnings: typeof parsed.todayEarnings === 'number' ? Math.max(0, Math.floor(parsed.todayEarnings)) : 0,
      todayOrders: typeof parsed.todayOrders === 'number' ? Math.max(0, Math.floor(parsed.todayOrders)) : 0,
      meatStock:
        typeof parsed.meatStock === 'number' && Number.isFinite(parsed.meatStock)
          ? Math.max(0, Math.min(MAX_MEAT_STOCK, Math.floor(parsed.meatStock)))
          : DEFAULT_INITIAL_MEAT_STOCK,
      breadStock:
        typeof parsed.breadStock === 'number' && Number.isFinite(parsed.breadStock)
          ? Math.max(0, Math.min(MAX_BREAD_STOCK, Math.floor(parsed.breadStock)))
          : DEFAULT_INITIAL_BREAD_STOCK,
      extrasStock:
        typeof parsed.extrasStock === 'number' && Number.isFinite(parsed.extrasStock)
          ? Math.max(0, Math.min(MAX_EXTRAS_STOCK, Math.floor(parsed.extrasStock)))
          : DEFAULT_INITIAL_EXTRAS_STOCK,
      energy:
        typeof parsed.energy === 'number' && Number.isFinite(parsed.energy)
          ? Math.max(0, Math.min(100, parsed.energy))
          : 100,
      hunger:
        typeof parsed.hunger === 'number' && Number.isFinite(parsed.hunger)
          ? Math.max(0, Math.min(100, parsed.hunger))
          : 100,
      morningBuffActive: Boolean(parsed.morningBuffActive),
      starRating:
        typeof parsed.starRating === 'number' && Number.isFinite(parsed.starRating)
          ? Math.max(1.0, Math.min(5.0, parsed.starRating))
          : 4.5,
      ordersSinceClean:
        typeof parsed.ordersSinceClean === 'number' && Number.isFinite(parsed.ordersSinceClean)
          ? Math.max(0, Math.floor(parsed.ordersSinceClean))
          : 0,
      phoneMessages:
        Array.isArray(parsed.phoneMessages) && parsed.phoneMessages.length > 0
          ? parsed.phoneMessages
          : generateInitialPhoneMessages(playerName),
      phoneChats:
        parsed.phoneChats && typeof parsed.phoneChats === 'object'
          ? { ...createInitialPhoneChats(playerName), ...parsed.phoneChats }
          : createInitialPhoneChats(playerName),
      walletTransactions: Array.isArray(parsed.walletTransactions) ? parsed.walletTransactions : [],
      phoneWallpaper:
        parsed.phoneWallpaper === 'cairo_night' ||
        parsed.phoneWallpaper === 'sunset_nile' ||
        parsed.phoneWallpaper === 'obsidian_gold' ||
        parsed.phoneWallpaper === 'emerald_glass'
          ? parsed.phoneWallpaper
          : 'cairo_night',
      phoneSilentMode: Boolean(parsed.phoneSilentMode),
      butcherChatDiscountDay:
        typeof parsed.butcherChatDiscountDay === 'number'
          ? Math.max(0, Math.floor(parsed.butcherChatDiscountDay))
          : 0,
      milestoneCallsDone: Array.isArray(parsed.milestoneCallsDone) ? parsed.milestoneCallsDone : [],
      activeGpsTarget:
        parsed.activeGpsTarget &&
        typeof parsed.activeGpsTarget.x === 'number' &&
        typeof parsed.activeGpsTarget.z === 'number'
          ? parsed.activeGpsTarget
          : null,
      dailyContracts:
        Array.isArray(parsed.dailyContracts) && parsed.dailyContracts.length > 0
          ? parsed.dailyContracts
          : generateDailyContracts(day, unlockedIngredients),
      reviews:
        Array.isArray(parsed.reviews) && parsed.reviews.length > 0
          ? parsed.reviews
          : generateInitialReviews(playerName),
      butcherFlashSaleDay:
        typeof parsed.butcherFlashSaleDay === 'number' ? Math.max(0, Math.floor(parsed.butcherFlashSaleDay)) : 0,
      dailyEventDoneDay:
        typeof parsed.dailyEventDoneDay === 'number' ? Math.max(0, Math.floor(parsed.dailyEventDoneDay)) : 0,
      spiceBonusPct:
        typeof parsed.spiceBonusPct === 'number' && Number.isFinite(parsed.spiceBonusPct)
          ? Math.max(0, Math.min(40, Math.floor(parsed.spiceBonusPct)))
          : 0,
      spiceBonusDay:
        typeof parsed.spiceBonusDay === 'number' ? Math.max(0, Math.floor(parsed.spiceBonusDay)) : 0,
      coldDrinksStock:
        typeof parsed.coldDrinksStock === 'number' && Number.isFinite(parsed.coldDrinksStock)
          ? Math.max(0, Math.min(60, Math.floor(parsed.coldDrinksStock)))
          : 0,
      morningHoseCleanedDay:
        typeof parsed.morningHoseCleanedDay === 'number'
          ? Math.max(0, Math.floor(parsed.morningHoseCleanedDay))
          : 0,
      morningHoseBuffDay:
        typeof parsed.morningHoseBuffDay === 'number'
          ? Math.max(0, Math.floor(parsed.morningHoseBuffDay))
          : 0,
      morningHoseCompletedAtHour:
        typeof parsed.morningHoseCompletedAtHour === 'number' &&
        Number.isFinite(parsed.morningHoseCompletedAtHour)
          ? Math.max(0, Math.min(23.9, parsed.morningHoseCompletedAtHour))
          : 0,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveStorySave(data: StorySaveData): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return;
  }
  try {
    const now = Date.now();
    const payload: StorySaveData = {
      ...data,
      version: 1,
      playerName: sanitizeStoryPlayerName(data.playerName),
      updatedAt: now,
    };
    window.localStorage.setItem(STORY_SAVE_KEY, JSON.stringify(payload));
    window.localStorage.setItem('kebda_local_updated_at_v1', String(now));
    if (typeof window.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kebda-story-saved'));
    }
  } catch {
    // Ignore storage quota errors in restricted webviews
  }
}

export function resetStorySave(): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(STORY_SAVE_KEY);
  } catch {
    // ignore
  }
}

export function canExitApartment(chapter1: StoryChapter1Progress): boolean {
  return chapter1.clothesCollected && chapter1.foodCollected;
}

export function getEquipmentPrice(item: EquipmentShopItem, eq: StoryEquipmentState): number {
  if (item.id === 'grill_speed') {
    return item.price + eq.grillSpeedLevel * 650;
  }
  return item.price;
}

export function isEquipmentMaxed(id: EquipmentUpgradeId, eq: StoryEquipmentState): boolean {
  switch (id) {
    case 'grill_speed':
      return eq.grillSpeedLevel >= 3;
    case 'extra_slots':
      return eq.extraGrillSlots;
    case 'fast_prep':
      return eq.fastPrep;
    case 'aziza_stick':
      return eq.azizaStick;
    case 'mute_caller':
      return eq.muteCaller;
    case 'delivery_phone':
      return eq.deliveryPhone;
    case 'drinks_fridge':
      return eq.drinksFridge;
    case 'bright_lights':
      return Boolean(eq.brightLights);
  }
}

export function buyStoryIngredient(
  save: StorySaveData,
  id: StoryIngredientId,
): { ok: boolean; save: StorySaveData; reason?: string } {
  const item = BUTCHER_SHOP_ITEMS.find((i) => i.id === id);
  if (!item) return { ok: false, save, reason: 'الصنف غير موجود' };
  if (save.unlockedIngredients.includes(id)) {
    return { ok: false, save, reason: 'الصنف مفتوح بالفعل!' };
  }
  if (save.businessTier < item.requiredBusinessTier) {
    return { ok: false, save, reason: item.lockBadge ?? 'مقفول حالياً' };
  }
  if (save.cash < item.price) {
    return { ok: false, save, reason: 'الفلوس مش كفاية!' };
  }
  return {
    ok: true,
    save: {
      ...save,
      cash: save.cash - item.price,
      unlockedIngredients: [...save.unlockedIngredients, id],
    },
  };
}

export function buyStoryEquipment(
  save: StorySaveData,
  id: EquipmentUpgradeId,
): { ok: boolean; save: StorySaveData; reason?: string } {
  const item = EQUIPMENT_SHOP_ITEMS.find((i) => i.id === id);
  if (!item) return { ok: false, save, reason: 'المعدة غير موجودة' };
  if (isEquipmentMaxed(id, save.equipment)) {
    return { ok: false, save, reason: 'تمت الترقية لأقصى مستوى!' };
  }
  if (save.businessTier < item.requiredBusinessTier) {
    return { ok: false, save, reason: item.lockBadge ?? 'مقفول حالياً' };
  }
  const price = getEquipmentPrice(item, save.equipment);
  if (save.cash < price) {
    return { ok: false, save, reason: 'الفلوس مش كفاية!' };
  }

  const nextEq: StoryEquipmentState = { ...save.equipment };
  if (id === 'grill_speed') nextEq.grillSpeedLevel = Math.min(3, nextEq.grillSpeedLevel + 1) as 0 | 1 | 2 | 3;
  else if (id === 'extra_slots') nextEq.extraGrillSlots = true;
  else if (id === 'fast_prep') nextEq.fastPrep = true;
  else if (id === 'aziza_stick') nextEq.azizaStick = true;
  else if (id === 'mute_caller') nextEq.muteCaller = true;
  else if (id === 'delivery_phone') nextEq.deliveryPhone = true;
  else if (id === 'drinks_fridge') nextEq.drinksFridge = true;
  else if (id === 'bright_lights') nextEq.brightLights = true;

  return {
    ok: true,
    save: {
      ...save,
      cash: save.cash - price,
      equipment: nextEq,
    },
  };
}

export function buyStoryBusinessTier(
  save: StorySaveData,
  targetTier: BusinessTier,
): { ok: boolean; save: StorySaveData; reason?: string } {
  const option = STORY_BUSINESS_OPTIONS.find((b) => b.tier === targetTier);
  if (!option) return { ok: false, save, reason: 'غير متاح' };
  if (save.businessTier >= targetTier) {
    return { ok: false, save, reason: 'تمتلك هذا المكان بالفعل!' };
  }
  if (targetTier > save.businessTier + 1) {
    return { ok: false, save, reason: 'لازم تشتري المستوى السابق الأول!' };
  }
  if (save.cash < option.price) {
    return { ok: false, save, reason: 'الفلوس مش كفاية!' };
  }

  let nextChapter = save.chapter;
  if (targetTier === 1 && nextChapter < 4) nextChapter = 4;
  if (targetTier === 2 && nextChapter < 5) nextChapter = 5;
  if (targetTier === 3 && nextChapter < 7) nextChapter = 7;

  return {
    ok: true,
    save: {
      ...save,
      cash: save.cash - option.price,
      businessTier: targetTier,
      chapter: nextChapter,
    },
  };
}

export function buyStoryHousingTier(
  save: StorySaveData,
  targetTier: HousingTier,
): { ok: boolean; save: StorySaveData; triggersFinale?: boolean; reason?: string } {
  const option = STORY_HOUSING_OPTIONS.find((h) => h.tier === targetTier);
  if (!option) return { ok: false, save, reason: 'غير متاح' };
  if (option.requiresTier3Business && save.businessTier < 3) {
    return { ok: false, save, reason: 'يُفتح بعد امتلاك المطعم الكبير 🔒' };
  }
  if (save.housingTier >= targetTier) {
    return { ok: false, save, reason: 'تمتلك هذا السكن بالفعل!' };
  }
  if (save.cash < option.price) {
    return { ok: false, save, reason: 'الفلوس مش كفاية!' };
  }
  const triggersFinale = targetTier === 3 && !save.chapter7FinaleDone;
  return {
    ok: true,
    triggersFinale,
    save: {
      ...save,
      cash: save.cash - option.price,
      housingTier: targetTier,
      chapter: targetTier === 3 ? 7 : save.chapter,
    },
  };
}

/**
 * Translates Story Mode saves, unlocks, and equipment into a Classic `PlayerProgress`
 * snapshot so the embedded Widescreen Cooking Station uses all real upgrades cleanly.
 */
export function storySaveToPlayerProgress(save: StorySaveData): PlayerProgress {
  const base = createDefaultProgress();
  const unlockedItems: MenuItemId[] = ['kebda'];
  if (save.unlockedIngredients.includes('sogoq')) unlockedItems.push('sogoq');
  if (save.unlockedIngredients.includes('kalawi')) unlockedItems.push('kalawi');
  if (save.unlockedIngredients.includes('kofta')) unlockedItems.push('kofta');
  if (save.unlockedIngredients.includes('fries')) unlockedItems.push('fries');
  if (save.unlockedIngredients.includes('hawawshi')) unlockedItems.push('kebda_radda');

  const venueTier: VenueTier =
    save.businessTier === 0
      ? 0
      : save.businessTier === 1
        ? 1
        : save.businessTier === 2
          ? 2
          : 3;

  const cartName =
    save.businessTier === 0 ? 'عربية عم أحمد' : `كبدة ${save.playerName}`;

  return {
    ...base,
    cartName,
    totalMoney: save.cash,
    currentDay: Math.max(1, save.day),
    highestUnlockedDay: Math.max(1, save.day),
    venueTier,
    unlockedItems,
    tutorialCompleted: true,
    refillHintCompleted: true,
    drinksCoolerUnlocked:
      save.equipment.drinksFridge || save.unlockedIngredients.includes('drinks'),
    hawawshiUnlocked: save.unlockedIngredients.includes('hawawshi'),
    mintTeaUnlocked: save.unlockedIngredients.includes('drinks'),
    coffeeUnlocked: save.unlockedIngredients.includes('coffee'),
    assistantHired: save.equipment.fastPrep || save.businessTier >= 2,
    silentHustlerUnlocked: save.equipment.muteCaller,
  };
}

export function getChapter1Objectives(chapter1: StoryChapter1Progress): StoryObjective[] {
  return [
    {
      id: 'wardrobe',
      label: 'لمّ هدومك من الدولاب',
      completed: chapter1.clothesCollected,
    },
    {
      id: 'fridge',
      label: 'خد الأكل من التلاجة',
      completed: chapter1.foodCollected,
    },
    {
      id: 'exit_door',
      label: 'اخرج من باب الشقة',
      completed: false,
    },
  ];
}

export function getActiveStoryObjectiveLabel(save: StorySaveData): string {
  if (save.sandboxUnlocked) {
    return `وضع اللعب الحر 🌆 — ملك الكبدة: ${save.playerName}`;
  }
  if (save.chapter === 1) {
    if (!save.chapter1.clothesCollected) return 'لمّ هدومك من الدولاب في الشقة';
    if (!save.chapter1.foodCollected) return 'خد الأكل من التلاجة قبل ما تخرج';
    return 'اخرج من باب الشقة للشارع';
  }
  if (save.chapter === 2 && !save.chapter2Slept) {
    return 'روح نام على الكرتونة جنب الصندوق الأزرق 🛏️';
  }
  if (save.chapter === 3 && !save.chapter3MetUncleAhmed) {
    return 'روح ميدان عم أحمد وكلمه ⭐';
  }
  if (save.chapter4ChallengeActive && !save.chapter4ChallengeDone) {
    return `تحدي الحاج حنفي: قدّم ${save.chapter4ChallengeServed}/${CHAPTER4_CHALLENGE_TARGET_ORDERS} طلبات سعيدة 🔥`;
  }
  if (save.businessTier === 1 && !save.chapter4CutsceneDone) {
    return 'روح عربيتك الجديدة في ميدان عم أحمد ⭐';
  }
  if (save.businessTier === 2 && !save.chapter5CutsceneDone) {
    return 'زور مطعمك الصغير الجديد في ميدان عم أحمد ⭐';
  }
  if (save.chapter6OutageNightActive) {
    return 'ليلة تكاتف الحارة ⚡ شغّل الصاج واكسب ضعف الفلوس (2x) 🔥';
  }
  if (isReadyForDreamVillaFinale(save)) {
    return 'جمعت 150,000 ج.م! روح مكتب السمسار واشتري بيت الأحلام 🏡💍';
  }
  if (save.timeOfDayHours >= 22.5) {
    return 'الليل ليّل 🌙 ارجع بيتك عشان تنام وتبدأ يوم جديد';
  }
  if (save.businessTier === 0) {
    return 'اشتغل عند عم أحمد وحوّش 3,000 ج.م لعربيتك الخاصة 🔥';
  }
  if (save.businessTier === 1) {
    return 'طوّر شغلك وحوّش 25,000 ج.م للمطعم الصغير 🏪';
  }
  if (save.businessTier === 2) {
    return `حوّش 60,000 ج.م للمطعم الكبير الحديث (${save.cash.toLocaleString('en-US')} / 60,000 ج.م)`;
  }
  return `اجمع 150,000 ج.م واشتري بيت الأحلام من السمسار 💍 (${save.cash.toLocaleString('en-US')} / 150,000 ج.م)`;
}

export function getChapter1EvictionCutscene(playerName: string): DialogueLine[] {
  const name = sanitizeStoryPlayerName(playerName);
  return [
    {
      id: 'ch1_1',
      speakerId: 'player',
      speakerName: name,
      emotion: 'worried',
      text: injectPlayerName('ميين؟!', name),
      cameraLookAt: [0, 1.48, -3.15],
    },
    {
      id: 'ch1_2',
      speakerId: 'landlord',
      speakerName: 'الحاج حنفي (صاحب الشقة)',
      emotion: 'angry',
      text: injectPlayerName('بقالك شهرين مش بتدفع الإيجار يا {playerName}.. هتدفع امتى؟!', name),
      cameraLookAt: [0, 1.56, -3.05],
    },
    {
      id: 'ch1_3',
      speakerId: 'player',
      speakerName: name,
      emotion: 'worried',
      text: injectPlayerName('والله يا حاج بقالي شهر مش بشتغل، أعمل إيه طيب؟', name),
      cameraLookAt: [0, 1.52, -3.05],
    },
    {
      id: 'ch1_4',
      speakerId: 'landlord',
      speakerName: 'الحاج حنفي (صاحب الشقة)',
      emotion: 'angry',
      text: injectPlayerName('طب بص يا بابا.. اطلع برا الشقة بقى ولمّ حاجاتك وروح في أي داهية!', name),
      cameraLookAt: [0, 1.56, -3.05],
    },
  ];
}

export function getChapter2BenefactorCutscene(
  playerName: string,
  lookAt: [number, number, number],
): DialogueLine[] {
  const name = sanitizeStoryPlayerName(playerName);
  return [
    {
      id: 'ch2_1',
      speakerId: 'benefactor',
      speakerName: 'الأستاذ كريم (فاعل خير)',
      emotion: 'smiling',
      text: injectPlayerName('مالك نايم هنا ليه يا ابني؟ ده أنت شكلك نضيف وابن ناس!', name),
      cameraLookAt: lookAt,
    },
    {
      id: 'ch2_2',
      speakerId: 'player',
      speakerName: name,
      emotion: 'determined',
      text: injectPlayerName('والله الدنيا مزنقة معايا يا أستاذ، بقالي شهر من غير شغل وصاحب الشقة طردني...', name),
      cameraLookAt: lookAt,
    },
    {
      id: 'ch2_3',
      speakerId: 'benefactor',
      speakerName: 'الأستاذ كريم (فاعل خير)',
      emotion: 'smiling',
      text: injectPlayerName(
        'ولا يهمك، الدنيا لسه بخير.. تعالى معايا هوديك لـ عم أحمد يشغّلك في عربية كبدة لحد ما تقف على رجلك.',
        name,
      ),
      cameraLookAt: lookAt,
    },
  ];
}

export function getChapter3UncleAhmedCutscene(
  playerName: string,
  lookAt: [number, number, number],
): DialogueLine[] {
  const name = sanitizeStoryPlayerName(playerName);
  return [
    {
      id: 'ch3_1',
      speakerId: 'player',
      speakerName: name,
      emotion: 'determined',
      text: injectPlayerName('السلام عليكم يا عم أحمد، الأستاذ كريم بعتني عشان أشتغل معاك.', name),
      cameraLookAt: lookAt,
    },
    {
      id: 'ch3_2',
      speakerId: 'uncle_ahmed',
      speakerName: 'عم أحمد',
      emotion: 'warm',
      text: injectPlayerName(
        'نورت يا {playerName}! امسك الصاج ووريني شطارتك.. ليك 60% من المكسب لحد ما تحوّش وتفتح عربيتك ومطعمك بإيدك!',
        name,
      ),
      cameraLookAt: lookAt,
    },
  ];
}

export function getChapter4LandlordPlotCutscene(
  playerName: string,
  lookAt: [number, number, number],
): DialogueLine[] {
  const name = sanitizeStoryPlayerName(playerName);
  return [
    {
      id: 'ch4_1',
      speakerId: 'landlord',
      speakerName: 'الحاج حنفي',
      emotion: 'angry',
      text: injectPlayerName(
        'إيه ده؟! بقى الواد اللي طردته من الشقة بقى عنده عربية وزباين؟! والله ما هسيبك يا {playerName}، ده أنا هكلملك أبو أنس والبلدية دلوقتي!',
        name,
      ),
      cameraLookAt: lookAt,
    },
    {
      id: 'ch4_2',
      speakerId: 'player',
      speakerName: name,
      emotion: 'determined',
      text: injectPlayerName('شغلي نضيف وزبايني عارفيني يا حاج.. وهثبتلك النهارده إني قد التحدي!', name),
      cameraLookAt: lookAt,
    },
  ];
}

export function getChapter4VictoryCutscene(
  playerName: string,
  lookAt: [number, number, number],
): DialogueLine[] {
  const name = sanitizeStoryPlayerName(playerName);
  return [
    {
      id: 'ch4_win_1',
      speakerId: 'uncle_ahmed',
      speakerName: 'عم أحمد',
      emotion: 'warm',
      text: injectPlayerName(
        'عاش يا بطل! أثبت للشارع كله إنك معلم بجد! خد الـ 1,000 ج.م دول مكافأة مني ليك يا {playerName}!',
        name,
      ),
      cameraLookAt: lookAt,
    },
  ];
}

export function getChapter5PlotTwistCutscene(
  playerName: string,
  lookAt: [number, number, number],
): DialogueLine[] {
  const name = sanitizeStoryPlayerName(playerName);
  return [
    {
      id: 'ch5_1',
      speakerId: 'uncle_ahmed',
      speakerName: 'عم أحمد',
      emotion: 'warm',
      text: injectPlayerName(
        'مبروك يا {playerName}.. آن الأوان تعرف الحقيقة! الأستاذ كريم اللي صحّاك من جنب الزبالة يبقى ابني! شافك ابن ناس وبعتك ليا عشان أختبر أمانتك، وأنت طلعت راجل قد المسؤولية!',
        name,
      ),
      cameraLookAt: lookAt,
    },
    {
      id: 'ch5_2',
      speakerId: 'benefactor',
      speakerName: 'الأستاذ كريم',
      emotion: 'smiling',
      text: injectPlayerName(
        'كسبت احترامنا كلنا يا {playerName}، بس استعد عشان في ضيف تقيل على الباب...',
        name,
      ),
      cameraLookAt: lookAt,
    },
    {
      id: 'ch5_3',
      speakerId: 'landlord',
      speakerName: 'الحاج حنفي',
      emotion: 'angry',
      text: injectPlayerName(
        'اسمع يا {playerName}.. أنت صحيح وقفت على رجلك، بس بنتي مهرها مش أي كلام! افتح المطعم الكبير الحديث، وحوّش 150,000 ج.م واشتري بيت الأحلام في حي الكورنيش.. وساعتها تيجي تطلب إيدها وأنا أول واحد أوافق!',
        name,
      ),
      cameraLookAt: lookAt,
    },
    {
      id: 'ch5_4',
      speakerId: 'salma',
      speakerName: 'سلمى',
      emotion: 'shy',
      text: injectPlayerName('أنا واثقة فيك يا {playerName}.. هتعملها!', name),
      cameraLookAt: lookAt,
    },
  ];
}

export function getChapter6PowerOutageCutscene(
  playerName: string,
  lookAt: [number, number, number],
): DialogueLine[] {
  const name = sanitizeStoryPlayerName(playerName);
  return [
    {
      id: 'ch6_1',
      speakerId: 'abu_anas',
      speakerName: 'أبو أنس (المنافس)',
      emotion: 'smug',
      text: injectPlayerName('اتفرج بقى هتشتغل إزاي في الضلمة يا نجم!', name),
      cameraLookAt: lookAt,
    },
    {
      id: 'ch6_2',
      speakerId: 'uncle_ahmed',
      speakerName: 'عم أحمد',
      emotion: 'warm',
      text: injectPlayerName('ولا يهمك يا {playerName}! الحارة كلها في ضهرك.. شغّل الصاج وولّع الليلة!', name),
      cameraLookAt: lookAt,
    },
    {
      id: 'ch6_3',
      speakerId: 'benefactor',
      speakerName: 'الأستاذ كريم',
      emotion: 'smiling',
      text: injectPlayerName(
        'جبنالك الكشافات والمولد وأهل الحارة كلهم هنا يدعموك — الليلة كل الأوردرات بـ ضعف المكسب (2x)!',
        name,
      ),
      cameraLookAt: lookAt,
    },
  ];
}

export function getChapter7WeddingFinaleCutscene(
  playerName: string,
  lookAt: [number, number, number],
): DialogueLine[] {
  const name = sanitizeStoryPlayerName(playerName);
  return [
    {
      id: 'ch7_1',
      speakerId: 'landlord',
      speakerName: 'الحاج حنفي',
      emotion: 'smiling',
      text: injectPlayerName(
        'حقك عليا يا {playerName}.. أنا غلطت في حقك زمان، بس أنت طلعت راجل بجد وشرّفتنا كلنا.. ألف مبروك يا عريس!',
        name,
      ),
      cameraLookAt: lookAt,
    },
    {
      id: 'ch7_2',
      speakerId: 'salma',
      speakerName: 'سلمى',
      emotion: 'shy',
      text: injectPlayerName('كنت متأكدة إنك قدها يا {playerName}! ❤️', name),
      cameraLookAt: lookAt,
    },
    {
      id: 'ch7_3',
      speakerId: 'uncle_ahmed',
      speakerName: 'عم أحمد وكريم وأهل الحارة',
      emotion: 'warm',
      text: injectPlayerName(
        'ألف مبروك يا ملك الكبدة! من فرشة كرتون لـ ملك الحارة وبيت الأحلام! 🎉💍',
        name,
      ),
      cameraLookAt: lookAt,
    },
  ];
}
