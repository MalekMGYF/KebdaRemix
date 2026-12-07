import {
  DEFAULT_CART_RATING,
  DEFAULT_COMMUNITY_TOGGLES,
  DEFAULT_CUSTOMER_REVIEWS,
  NEGATIVE_REVIEW_TEXTS_SLOW,
  NEGATIVE_REVIEW_TEXTS_WRONG,
  POSITIVE_REVIEW_TEXTS_4,
  POSITIVE_REVIEW_TEXTS_5,
  REVIEW_AUTHORS,
} from './community';
import { DialogueCategory, pickNonRepeatingDialogue } from './dialogue';
import { MAX_DAYS, STARTER_ITEMS } from './storage';
import {
  BreadType,
  CartThemeId,
  CommunityFeatureToggles,
  CustomerAppearance,
  CustomerOrder,
  CustomerReview,
  CustomerState,
  CustomerType,
  DaySummary,
  DeliveryOrderState,
  DineAndDashRunnerState,
  DrinkPrepState,
  DrinkType,
  GameEvent,
  GameState,
  GriddleSlotState,
  HawawshiState,
  MenuItemConfig,
  MenuItemId,
  MunicipalityRaidState,
  PlayerProgress,
  RadioStation,
  RivalCartState,
  SandwichOrderItem,
  SandwichState,
  ScheduledStreetEvent,
  StationId,
  StrayDogState,
  TaxCollectorState,
  TutorialStep,
  VenueConfig,
  VenueTier,
  WeatherType,
} from './types';
import {
  getWeatherModifiers,
  setGameWeather,
  stepWeatherCycle,
  WEATHER_CYCLE_SECONDS,
} from './weather';

export { getWeatherModifiers, setGameWeather, stepWeatherCycle, WEATHER_CYCLE_SECONDS };

export interface TutorialStepMeta {
  stepNumber: number;
  totalSteps: number;
  targetStation: StationId | null;
  text: string;
  isSwipe?: boolean;
}

export const TUTORIAL_STEP_META: Record<Exclude<TutorialStep, 'none'>, TutorialStepMeta> = {
  grab_baladi: {
    stepNumber: 1,
    totalSteps: 8,
    targetStation: 'bread_baladi',
    text: 'دوس على العيش البلدي عشان تمسك رغيف',
  },
  scoop_kebda: {
    stepNumber: 2,
    totalSteps: 8,
    targetStation: 'kebda',
    text: 'دوس مرتين على الكبدة عشان تعبي الرغيف',
  },
  tap_tahina: {
    stepNumber: 3,
    totalSteps: 8,
    targetStation: 'tahina',
    text: 'دوس على الطحينة',
  },
  draw_tahina: {
    stepNumber: 4,
    totalSteps: 8,
    targetStation: null,
    text: 'اسحب صباعك على الساندوتش عشان تحط طحينة',
    isSwipe: true,
  },
  serve_sandwich: {
    stepNumber: 5,
    totalSteps: 8,
    targetStation: 'customer',
    text: 'دوس على الزبون عشان تديله الساندوتش',
  },
  tap_pickle_bags: {
    stepNumber: 6,
    totalSteps: 8,
    targetStation: 'pickle_bags',
    text: 'الزبون طالب مخلل! دوس على الأكياس',
  },
  tap_pickles_tub: {
    stepNumber: 7,
    totalSteps: 8,
    targetStation: 'pickles_tub',
    text: 'دوس على المخلل عشان تعبي الكيس وتقفله',
  },
  serve_pickles: {
    stepNumber: 8,
    totalSteps: 8,
    targetStation: 'customer',
    text: 'دوس على الزبون عشان تديله المخلل',
  },
};

export function isStationAllowedDuringTutorial(state: GameState, station: StationId): boolean {
  if (state.tutorialStep === 'none') return true;
  const meta = TUTORIAL_STEP_META[state.tutorialStep];
  if (!meta.targetStation) return false;
  return station === meta.targetStation;
}

export function skipTutorial(state: GameState): GameEvent[] {
  if (state.tutorialStep === 'none') return [];
  state.tutorialStep = 'none';
  return [{ type: 'tutorial_complete', message: 'يلا ابدأ الشغل يا معلم! 🔥' }];
}

export const ALL_MENU_ITEMS: MenuItemId[] = [
  'kebda',
  'sogoq',
  'kofta',
  'kalawi',
  'fries',
  'smoked_sogoq',
  'kebda_radda',
  'kebd_qawanes',
  'burger',
];

export const SHOP_MENU_ITEMS: MenuItemId[] = [
  'fries',
  'smoked_sogoq',
  'kebda_radda',
  'kebd_qawanes',
  'burger',
];

export const MENU_CONFIG: Record<MenuItemId, MenuItemConfig> = {
  kebda: {
    id: 'kebda',
    arabicName: 'كبدة',
    englishName: 'Kebda',
    shopCost: 0,
    requiredVenueTier: 0,
    finoPrice: 10,
    baladiPrice: 15,
    allowedBreads: ['fino', 'baladi'],
    requiredScoops: 2,
    requiresVeggies: false,
    cookedColor: 0x5c301c,
    rawColor: 0x9b2c3a,
    accentColor: '#c95c2b',
    description: 'كبدة إسكندراني بالفلفل الأخضر والتوم',
  },
  sogoq: {
    id: 'sogoq',
    arabicName: 'سجق',
    englishName: 'Sogoq',
    shopCost: 0,
    requiredVenueTier: 0,
    finoPrice: 10,
    baladiPrice: 15,
    allowedBreads: ['fino', 'baladi'],
    requiredScoops: 2,
    requiresVeggies: false,
    cookedColor: 0x9e321b,
    rawColor: 0xd96b6b,
    accentColor: '#d9482c',
    description: 'سجق بلدي متشوح بالتوابل',
  },
  kofta: {
    id: 'kofta',
    arabicName: 'كفتة',
    englishName: 'Kofta',
    shopCost: 0,
    requiredVenueTier: 0,
    finoPrice: 10,
    baladiPrice: 15,
    allowedBreads: ['fino', 'baladi'],
    requiredScoops: 2,
    requiresVeggies: false,
    cookedColor: 0x4c2918,
    rawColor: 0xb85252,
    accentColor: '#9e4724',
    description: 'صوابع كفتة مشوية على الصاج',
  },
  kalawi: {
    id: 'kalawi',
    arabicName: 'كلاوي',
    englishName: 'Kalawi',
    shopCost: 0,
    requiredVenueTier: 0,
    finoPrice: 10,
    baladiPrice: 15,
    allowedBreads: ['fino', 'baladi'],
    requiredScoops: 2,
    requiresVeggies: false,
    cookedColor: 0x6b2c22,
    rawColor: 0xab3b4e,
    accentColor: '#a63e38',
    description: 'شرائح كلاوي طازة بالبصل',
  },
  fries: {
    id: 'fries',
    arabicName: 'بطاطس',
    englishName: 'Fries',
    shopCost: 1400,
    requiredVenueTier: 2,
    finoPrice: 10,
    baladiPrice: 10,
    allowedBreads: ['fino', 'baladi'],
    requiredScoops: 2,
    requiresVeggies: false,
    isFryer: true,
    cookedColor: 0xebb134,
    rawColor: 0xede3b4,
    accentColor: '#eab308',
    description: 'قلاية بطاطس مقرمشة وسخنة على الجنب',
  },
  smoked_sogoq: {
    id: 'smoked_sogoq',
    arabicName: 'سجق مدخن',
    englishName: 'Smoked Sogoq',
    shopCost: 2200,
    requiredVenueTier: 2,
    finoPrice: 15,
    baladiPrice: 20,
    allowedBreads: ['fino', 'baladi'],
    requiredScoops: 2,
    requiresVeggies: false,
    cookedColor: 0x5c1f14,
    rawColor: 0x993d3d,
    accentColor: '#991b1b',
    description: 'سجق مدخن بنكهة الشواء القوية (15-20 ج.م)',
  },
  kebda_radda: {
    id: 'kebda_radda',
    arabicName: 'كبدة بالردة',
    englishName: 'Bran Kebda',
    shopCost: 3200,
    requiredVenueTier: 2,
    finoPrice: 15,
    baladiPrice: 20,
    allowedBreads: ['fino', 'baladi'],
    requiredScoops: 2,
    requiresVeggies: false,
    cookedColor: 0xb8762c,
    rawColor: 0xc29874,
    accentColor: '#ca8a04',
    description: 'شرائح كبدة مقرمشة بالردة الذهبية (15-20 ج.م)',
  },
  kebd_qawanes: {
    id: 'kebd_qawanes',
    arabicName: 'كبد وقوانص',
    englishName: 'Liver & Gizzards',
    shopCost: 4800,
    requiredVenueTier: 3,
    finoPrice: 15,
    baladiPrice: 20,
    allowedBreads: ['fino', 'baladi'],
    requiredScoops: 2,
    requiresVeggies: false,
    cookedColor: 0x59261b,
    rawColor: 0x993445,
    accentColor: '#7f1d1d',
    description: 'كبد وقوانص متبلة بالفلفل والبصل (15-20 ج.م)',
  },
  burger: {
    id: 'burger',
    arabicName: 'برجر',
    englishName: 'Burger',
    shopCost: 7500,
    requiredVenueTier: 3,
    finoPrice: 20,
    baladiPrice: 20,
    kaiserPrice: 20,
    allowedBreads: ['kaiser'],
    requiredScoops: 1,
    requiresVeggies: true,
    cookedColor: 0x4f2414,
    rawColor: 0xbd4444,
    accentColor: '#b45309',
    description: 'برجر مشوي + عيش كايزر + خس وطماطم (20 ج.م)',
  },
};

export const VENUE_UPGRADES: VenueConfig[] = [
  {
    tier: 0,
    arabicName: 'عربية كبدة صغيرة',
    cost: 0,
    cookSpeedMultiplier: 1.0,
    hasWaiter: false,
    description: 'عربية شارع مصرية كلاسيكية — البداية الصح',
  },
  {
    tier: 1,
    arabicName: 'عربية أكبر',
    cost: 1800,
    cookSpeedMultiplier: 1.15,
    hasWaiter: false,
    description: 'عربية أوسع وإضاءة فرح + تسوية أسرع 15%',
  },
  {
    tier: 2,
    arabicName: 'مطعم صغير',
    cost: 6500,
    cookSpeedMultiplier: 1.25,
    hasWaiter: false,
    description: 'محل مرخص بدون بلدية + أوردرات دليفري (x2 فلوس)',
  },
  {
    tier: 3,
    arabicName: 'مطعم كبير وعصري',
    cost: 18000,
    cookSpeedMultiplier: 1.35,
    hasWaiter: true,
    description: 'مطعم فاخر بنيون باسمك + دليفري + جارسون (+10 ج.م)',
  },
];

export const BREAD_NAMES: Record<BreadType, string> = {
  fino: 'فينو',
  baladi: 'بلدي',
  kaiser: 'كايزر',
};

export const DRINK_NAMES: Record<DrinkType, string> = {
  pepsi: 'بيبسي',
  water: 'مية',
  sugarcane: 'عصير قصب',
  mint_tea: 'شاي بالنعناع',
  coffee_sada: 'قهوة سادة',
  coffee_mazboot: 'قهوة مظبوط',
  coffee_ziyada: 'قهوة زيادة',
};

export function isCoffeeDrink(drink: DrinkType | null | undefined): drink is 'coffee_sada' | 'coffee_mazboot' | 'coffee_ziyada' {
  return drink === 'coffee_sada' || drink === 'coffee_mazboot' || drink === 'coffee_ziyada';
}

export interface CartThemeConfig {
  id: CartThemeId;
  arabicName: string;
  cost: number;
  description: string;
  accentHex: string;
}

export const CART_THEMES: CartThemeConfig[] = [
  {
    id: 'classic',
    arabicName: 'كلاسيك',
    cost: 0,
    description: 'ستايل عربية الكبدة المصرية الأصلي بالإستانلس والخشب',
    accentHex: '#f59e0b',
  },
  {
    id: 'ramadan',
    arabicName: 'أجواء رمضان 🌙',
    cost: 2500,
    description: 'قماش خيامية فاخر + فانوس رمضان بينور ويتمرجح + حبال نور',
    accentHex: '#ef4444',
  },
  {
    id: 'neon',
    arabicName: 'مودرن نيون ⚡',
    cost: 4500,
    description: 'عربية ميتاليك داكنة + شرائط نيون سماوي وفوشيا + إضاءة سفلية',
    accentHex: '#06b6d4',
  },
];

export const PICKLES_PRICE = 5;
export const DRINK_PRICE = 10;
export const COFFEE_PRICE = 20;
export const HAWAWSHI_PRICE = 25;
export const SPICE_TIP = 5;
export const SUGARCANE_PERFECT_TIP = 3;

export const DRINKS_COOLER_COST = 2000;
export const MINT_TEA_COST = 3600;
export const COFFEE_COST = 4800;
export const HAWAWSHI_COST = 4200;
export const ASSISTANT_COST = 9500;
export const SILENT_HUSTLER_COST = 2400;

export function getDrinkPrice(drink: DrinkType): number {
  return isCoffeeDrink(drink) ? COFFEE_PRICE : DRINK_PRICE;
}

export const MAX_SERVINGS_PER_SLOT = 4;
export const BASE_COOK_DURATION_SECONDS = 3.0;
export const DEFAULT_SHIFT_SECONDS = 150;
export const MAX_CLASSIC_DAY_DURATION_SECONDS = 300;

/**
 * Dynamic Classic Mode shift duration:
 * - Days 1–9: strictly 150 seconds (02:30).
 * - Day 10+: starts at 150s and scales progressively upward with day & target cash growth,
 *   rounded cleanly to 5-second increments up to a 300s (05:00) cap.
 */
export function getClassicDayDurationSeconds(day: number, targetCash: number): number {
  const clampedDay = Math.max(1, Math.round(day));
  if (clampedDay <= 9) {
    return DEFAULT_SHIFT_SECONDS;
  }
  const dayBonus = (clampedDay - 9) * 8;
  const cashBonus = Math.max(0, targetCash - 310) * 0.12;
  const raw = DEFAULT_SHIFT_SECONDS + dayBonus + cashBonus;
  const rounded = Math.round(raw / 5) * 5;
  return Math.max(DEFAULT_SHIFT_SECONDS, Math.min(MAX_CLASSIC_DAY_DURATION_SECONDS, rounded));
}
export const QUEUE_SIZE = 4;
export const CUSTOMER_LEAVE_DURATION = 0.55;
export const WAITER_TIP_INTERVAL = 11.0;
export const WAITER_TIP_AMOUNT = 10;

export const MAX_REPUTATION_HEARTS = 3;
export const BURN_WARNING_SECONDS = 5;
export const RUSHED_SPEED_TIP = 10;
export const BLOGGER_HYPE_DURATION = 15;
export const RUSH_HOUR_TRIGGER_SECONDS = 25;
export const POWER_OUTAGE_DURATION = 10;
export const GAS_TAPS_REQUIRED = 3;

export const FEVER_STREAK_REQUIRED = 5;
export const FEVER_DURATION = 12;
export const HAWAWSHI_SIDE_SECONDS = 3.0;
export const POUR_GREEN_MIN = 0.65;
export const POUR_GREEN_MAX = 0.9;
export const POUR_OVERFLOW_THRESHOLD = 1.0;
export const COOLER_AUTO_CLOSE_SECONDS = 5.0;
export const RAID_DURATION = 8.5;
export const RAID_FINE = 50;
export const DELIVERY_DURATION = 34;
export const ASSISTANT_GAS_DELAY = 1.5;

export const HAPPY_CUSTOMER_QUOTES = [
  'تسلم إيدك يا عالمي! 🔥',
  'إيه الجمدان ده!',
  'أحلى ساندوتش في المنطقة!',
  'دي كبدة ولا سحر؟',
];

export const SLOW_CUSTOMER_QUOTES = [
  'أنت بتسويها على شمعة؟',
  'أنا جعان هموت!',
  'انجز يا أسطى ورايا شغل!',
];

export const ANGRY_CUSTOMER_QUOTES = [
  'فين الطحينة يا أسطى؟',
  'مش ده اللي طلبته!',
  'أنا ماشي ومش راجع!',
];

export const SPICY_CUSTOMER_QUOTES = [
  'نار يا معلم! 🔥🌶️',
  'الشطة ولّعت الدنيا! 🌶️🔥',
];

const lastQuotedLineByTone: Partial<Record<DialogueCategory, string>> = {};

export function pickCustomerQuote(
  tone: 'ordering' | 'happy' | 'slow' | 'angry' | 'spicy',
  rng: RngFn = Math.random,
): string {
  const category: DialogueCategory = tone === 'slow' ? 'waiting' : tone;
  const line = pickNonRepeatingDialogue(category, lastQuotedLineByTone[category], rng);
  lastQuotedLineByTone[category] = line;
  return line;
}

const SKIN_TONES = [0xdba078, 0xc78458, 0xe8b68e, 0xb27049, 0x9c5e3c];
const SHIRT_COLORS = [0x6e4a2e, 0x2f855a, 0x627c85, 0x2b6cb0, 0x9b2c2c, 0x8f5b28, 0x4a5568, 0x2c7a7b];
const PANTS_COLORS = [0x2d3748, 0x3b322c, 0x1e293b, 0x4a3f35];
const ACCENT_COLORS = [0x9e8c72, 0x1b6b63, 0x8c2332, 0x2a4d8f, 0xa86b2d];

export type RngFn = () => number;

export function getBurnDuration(day: number): number {
  if (day < 2) return 0;
  const t = Math.max(0, Math.min(1, (day - 2) / (MAX_DAYS - 2)));
  return Number((60 - t * 36).toFixed(2));
}

export function isSlotBurnWarning(slot: GriddleSlotState): boolean {
  return (
    slot.phase === 'ready' &&
    slot.stock > 0 &&
    slot.burnDuration > 0 &&
    slot.burnTimer > 0 &&
    slot.burnTimer <= BURN_WARNING_SECONDS
  );
}

export function getOrderPrice(
  item: MenuItemId,
  bread: BreadType,
  wantsPickles = false,
  isHawawshi = false,
): number {
  if (isHawawshi) {
    return HAWAWSHI_PRICE + (wantsPickles ? PICKLES_PRICE : 0);
  }
  const cfg = MENU_CONFIG[item];
  const sandwichPrice =
    bread === 'kaiser'
      ? (cfg.kaiserPrice ?? cfg.baladiPrice)
      : bread === 'baladi'
        ? cfg.baladiPrice
        : cfg.finoPrice;
  return sandwichPrice + (wantsPickles ? PICKLES_PRICE : 0);
}

export function getOrderSandwiches(
  order: CustomerOrder,
  fallbackDelivered = false,
): SandwichOrderItem[] {
  if (order.sandwiches && order.sandwiches.length > 0) {
    return order.sandwiches;
  }
  return [
    {
      id: 's0',
      item: order.item,
      bread: order.bread,
      wantsTahina: order.wantsTahina,
      wantsChili: order.wantsChili,
      isHawawshi: order.isHawawshi,
      delivered: fallbackDelivered,
    },
  ];
}

export function getCustomerTotalOrderPrice(order: CustomerOrder): number {
  const list = getOrderSandwiches(order, false);
  let total = 0;
  for (const s of list) {
    total += getOrderPrice(s.item, s.bread, false, Boolean(s.isHawawshi));
  }
  if (order.wantsPickles) {
    total += PICKLES_PRICE;
  }
  if (order.drink) {
    total += getDrinkPrice(order.drink);
  }
  return total;
}

export function getDailyTarget(day: number): number {
  const clamped = Math.max(1, Math.min(MAX_DAYS, Math.round(day)));
  const d = clamped - 1;
  return Math.round((200 + d * 12 + Math.pow(d, 1.55) * 0.65) / 5) * 5;
}

export function computeDayStars(dayEarnings: number, targetEarnings: number): 0 | 1 | 2 | 3 {
  if (targetEarnings <= 0) return 3;
  const ratio = dayEarnings / targetEarnings;
  if (ratio >= 1.6) return 3;
  if (ratio >= 1.3) return 2;
  if (ratio >= 1.0) return 1;
  return 0;
}

export function getComboMultiplier(combo: number): number {
  if (combo <= 1) return 1;
  return Math.min(5, combo);
}

export function getCookDuration(venueTier: VenueTier): number {
  const mult = VENUE_UPGRADES[venueTier]?.cookSpeedMultiplier ?? 1.0;
  return BASE_COOK_DURATION_SECONDS / mult;
}

export function createEmptySandwich(): SandwichState {
  return {
    bread: null,
    item: null,
    scoops: 0,
    hasLettuce: false,
    hasTomato: false,
    hasTahina: false,
    tahinaDrawing: false,
    tahinaProgress: 0,
    hasChili: false,
    chiliShaking: false,
    chiliProgress: 0,
    isHawawshi: false,
  };
}

export function createEmptyDrinkPrep(): DrinkPrepState {
  return {
    activeDrink: null,
    pepsiUncapped: false,
    cupPlaced: false,
    pouring: false,
    pourProgress: 0,
    teaHasMint: false,
    readyToServe: false,
    perfectPour: false,
  };
}

export function createEmptyHawawshi(): HawawshiState {
  return {
    phase: 'none',
    cookProgress: 0,
    sliceProgress: 0,
  };
}

export function createEmptyRaid(): MunicipalityRaidState {
  return {
    active: false,
    timer: 0,
    duration: RAID_DURATION,
    coverProgress: 0,
    covered: false,
  };
}

export function createEmptyDelivery(): DeliveryOrderState {
  return {
    phase: 'none',
    items: [],
    wantsPickles: false,
    picklesPacked: false,
    payout: 0,
    timer: 0,
    maxTimer: DELIVERY_DURATION,
  };
}

export function isSandwichReadyToServe(sandwich: SandwichState): boolean {
  if (sandwich.isHawawshi) return true;
  if (!sandwich.bread || !sandwich.item) return false;
  const cfg = MENU_CONFIG[sandwich.item];
  if (sandwich.scoops < cfg.requiredScoops) return false;
  if (cfg.requiresVeggies && (!sandwich.hasLettuce || !sandwich.hasTomato)) return false;
  return true;
}

export function findMatchingPendingSandwichIndex(
  sandwich: SandwichState,
  customer: CustomerState,
): number {
  if (
    !isSandwichReadyToServe(sandwich) ||
    sandwich.tahinaDrawing ||
    sandwich.chiliShaking
  ) {
    return -1;
  }
  const list = getOrderSandwiches(customer.order, customer.sandwichDelivered);
  return list.findIndex((entry) => {
    if (entry.delivered) return false;
    if (Boolean(entry.isHawawshi) !== Boolean(sandwich.isHawawshi)) return false;
    if (entry.isHawawshi) return true;
    return (
      entry.bread === sandwich.bread &&
      entry.item === sandwich.item &&
      entry.wantsTahina === sandwich.hasTahina &&
      Boolean(entry.wantsChili) === Boolean(sandwich.hasChili)
    );
  });
}

export function doesSandwichMatchOrder(sandwich: SandwichState, order: CustomerOrder): boolean {
  if (
    !isSandwichReadyToServe(sandwich) ||
    sandwich.tahinaDrawing ||
    sandwich.chiliShaking
  ) {
    return false;
  }
  const list = getOrderSandwiches(order, false);
  return list.some((entry) => {
    if (entry.delivered) return false;
    if (Boolean(entry.isHawawshi) !== Boolean(sandwich.isHawawshi)) return false;
    if (entry.isHawawshi) return true;
    return (
      entry.bread === sandwich.bread &&
      entry.item === sandwich.item &&
      entry.wantsTahina === sandwich.hasTahina &&
      Boolean(entry.wantsChili) === Boolean(sandwich.hasChili)
    );
  });
}

export function createInitialGriddle(day = 1): Record<MenuItemId, GriddleSlotState> {
  const map = {} as Record<MenuItemId, GriddleSlotState>;
  const burnDuration = getBurnDuration(day);
  const staggerOffsets = [0, 3.4, 6.8, 10.2, 5.1, 8.5, 11.9, 1.9, 13.4];
  ALL_MENU_ITEMS.forEach((id, idx) => {
    map[id] = {
      item: id,
      stock: MAX_SERVINGS_PER_SLOT,
      maxStock: MAX_SERVINGS_PER_SLOT,
      phase: 'ready',
      cookProgress: 0,
      burnTimer: burnDuration > 0 ? burnDuration + (staggerOffsets[idx] ?? idx * 2.2) : 0,
      burnDuration,
      burnWarned: false,
    };
  });
  return map;
}

function generateDiverseAppearance(rng: RngFn, id: number): CustomerAppearance {
  const archetype = id % 5;
  const skinTone = SKIN_TONES[Math.floor(rng() * SKIN_TONES.length)];
  const pantsColor = PANTS_COLORS[Math.floor(rng() * PANTS_COLORS.length)];
  const accentColor = ACCENT_COLORS[Math.floor(rng() * ACCENT_COLORS.length)];

  if (archetype === 1) {
    return {
      skinTone,
      shirtColor: 0x6b472a,
      pantsColor,
      accentColor,
      outfitStyle: 'jacket',
      headwear: 'none',
      hairStyle: 'gray_temple',
      facialHair: 'mustache',
      hasKeffiyeh: true,
      hasGlasses: rng() < 0.25,
    };
  }
  if (archetype === 2) {
    return {
      skinTone,
      shirtColor: 0x607b82,
      pantsColor: 0x4d646b,
      accentColor: 0xb59b78,
      outfitStyle: 'galabeya',
      headwear: 'taqiya',
      hairStyle: 'bald_sides',
      facialHair: 'white_beard',
      hasKeffiyeh: false,
      hasGlasses: true,
    };
  }
  if (archetype === 3) {
    return {
      skinTone,
      shirtColor: SHIRT_COLORS[Math.floor(rng() * SHIRT_COLORS.length)],
      pantsColor,
      accentColor: 0x8f8a6e,
      outfitStyle: 'shirt',
      headwear: 'cap',
      hairStyle: 'short_dark',
      facialHair: rng() < 0.35 ? 'mustache' : 'none',
      hasKeffiyeh: rng() < 0.2,
      hasGlasses: rng() < 0.2,
    };
  }
  if (archetype === 4) {
    return {
      skinTone,
      shirtColor: SHIRT_COLORS[Math.floor(rng() * SHIRT_COLORS.length)],
      pantsColor,
      accentColor,
      outfitStyle: rng() < 0.5 ? 'jacket' : 'galabeya',
      headwear: 'hijab',
      hairStyle: 'short_dark',
      facialHair: 'none',
      hasKeffiyeh: false,
      hasGlasses: rng() < 0.3,
    };
  }
  return {
    skinTone,
    shirtColor: SHIRT_COLORS[Math.floor(rng() * SHIRT_COLORS.length)],
    pantsColor,
    accentColor,
    outfitStyle: rng() < 0.55 ? 'jacket' : 'shirt',
    headwear: rng() < 0.3 ? 'taqiya' : 'none',
    hairStyle: rng() < 0.5 ? 'short_dark' : 'gray_temple',
    facialHair: rng() < 0.5 ? 'dark_beard' : 'mustache',
    hasKeffiyeh: rng() < 0.35,
    hasGlasses: rng() < 0.3,
  };
}

function pickCustomerType(
  day: number,
  id: number,
  rng: RngFn,
  previousType?: CustomerType,
): CustomerType {
  if (day < 3) return 'normal';
  if (day === 3 && id === 1) return 'normal';

  const roll = rng();
  if (day >= 60) {
    if (roll < 0.27 && previousType !== 'picky') return 'picky';
    if (roll < 0.43 && previousType !== 'blogger') return 'blogger';
    if (roll < 0.73 && previousType !== 'rushed') return 'rushed';
    return 'normal';
  }
  if (day >= 25) {
    if (roll < 0.22 && previousType !== 'picky') return 'picky';
    if (roll < 0.37 && previousType !== 'blogger') return 'blogger';
    if (roll < 0.61 && previousType !== 'rushed') return 'rushed';
    return 'normal';
  }
  if (day >= 7) {
    if (roll < 0.17 && previousType !== 'picky') return 'picky';
    if (roll < 0.31 && previousType !== 'blogger') return 'blogger';
    if (roll < 0.49 && previousType !== 'rushed') return 'rushed';
    return 'normal';
  }
  if (day >= 5) {
    if (roll < 0.17 && previousType !== 'blogger') return 'blogger';
    if (roll < 0.37 && previousType !== 'rushed') return 'rushed';
    return 'normal';
  }
  if (roll < 0.25 && previousType !== 'rushed') return 'rushed';
  return 'normal';
}

function tailorAppearanceForType(
  base: CustomerAppearance,
  customerType: CustomerType,
): CustomerAppearance {
  if (customerType === 'rushed') {
    return {
      ...base,
      shirtColor: 0xf97316,
      accentColor: 0xfacc15,
      outfitStyle: 'shirt',
      headwear: 'cap',
      hasKeffiyeh: false,
    };
  }
  if (customerType === 'blogger') {
    return {
      ...base,
      shirtColor: 0x0ea5e9,
      accentColor: 0xf43f5e,
      outfitStyle: 'jacket',
      headwear: 'none',
      hasGlasses: true,
    };
  }
  if (customerType === 'picky') {
    return {
      ...base,
      shirtColor: 0x581c3a,
      pantsColor: 0x18181b,
      accentColor: 0xd4af37,
      outfitStyle: 'jacket',
      headwear: 'none',
      facialHair: 'mustache',
      hasGlasses: true,
      hasKeffiyeh: false,
    };
  }
  return base;
}

export interface CustomerFeatureFlags {
  drinksCoolerUnlocked?: boolean;
  hawawshiUnlocked?: boolean;
  mintTeaUnlocked?: boolean;
  coffeeUnlocked?: boolean;
}

function buildSingleSandwichSpec(
  pool: MenuItemId[],
  day: number,
  dayFactor: number,
  rng: RngFn,
  avoidItem?: MenuItemId,
  index = 0,
  hawawshiUnlocked = false,
): SandwichOrderItem {
  if (hawawshiUnlocked && rng() < 0.24) {
    return {
      id: `s${index + 1}`,
      item: 'kebda',
      bread: 'baladi',
      wantsTahina: false,
      wantsChili: false,
      isHawawshi: true,
      delivered: false,
    };
  }

  let itemIdx = Math.floor(rng() * pool.length);
  if (avoidItem && pool.length > 1 && pool[itemIdx] === avoidItem && rng() < 0.65) {
    itemIdx = (itemIdx + 1 + Math.floor(rng() * (pool.length - 1))) % pool.length;
  }
  const item = pool[itemIdx];
  const cfg = MENU_CONFIG[item];
  const bread = cfg.allowedBreads[Math.floor(rng() * cfg.allowedBreads.length)];
  const wantsTahina = rng() < 0.44 + dayFactor * 0.28;

  // Extra Spicy Chili topping
  const wantsChili =
    day >= 1 && item !== 'fries' && rng() < (day === 1 ? 0.18 : 0.24 + dayFactor * 0.26);

  return {
    id: `s${index + 1}`,
    item,
    bread,
    wantsTahina,
    wantsChili,
    delivered: false,
  };
}

export function generateCustomer(
  id: number,
  queueIndex: number,
  day: number,
  unlockedItems: MenuItemId[],
  rng: RngFn = Math.random,
  previousItem?: MenuItemId,
  previousType?: CustomerType,
  forcedType?: CustomerType,
  features?: CustomerFeatureFlags,
): CustomerState {
  const dayFactor = Math.max(0, Math.min(1, (day - 1) / (MAX_DAYS - 1)));
  const customerType = forcedType ?? pickCustomerType(day, id, rng, previousType);

  const pool = unlockedItems.length > 0 ? unlockedItems : STARTER_ITEMS;
  const firstSandwich = buildSingleSandwichSpec(
    pool,
    day,
    dayFactor,
    rng,
    previousItem,
    0,
    Boolean(features?.hawawshiUnlocked),
  );

  let sandwichCount = 1;
  if (customerType === 'picky') {
    const pickyTripleChance = day >= 40 ? 0.55 : day >= 14 ? 0.35 : 0;
    sandwichCount = rng() < pickyTripleChance ? 3 : 2;
  } else if (day >= 4) {
    const multiChance = Math.min(0.82, 0.32 + (day - 4) * 0.0085);
    if (rng() < multiChance) {
      const tripleChance = day >= 10 ? Math.min(0.48, 0.1 + (day - 10) * 0.0065) : 0;
      sandwichCount = rng() < tripleChance ? 3 : 2;
    }
  }

  const sandwiches: SandwichOrderItem[] = [firstSandwich];
  for (let s = 1; s < sandwichCount; s += 1) {
    sandwiches.push(
      buildSingleSandwichSpec(
        pool,
        day,
        dayFactor,
        rng,
        sandwiches[s - 1].item,
        s,
        Boolean(features?.hawawshiUnlocked),
      ),
    );
  }

  // Optional drink order when Drinks Cooler, Mint Tea, or Tier 3 Coffee Station is unlocked
  const availableDrinks: DrinkType[] = [];
  if (features?.drinksCoolerUnlocked) {
    availableDrinks.push('pepsi', 'water', 'sugarcane');
  }
  if (features?.mintTeaUnlocked) {
    availableDrinks.push('mint_tea');
  }
  if (features?.coffeeUnlocked) {
    availableDrinks.push('coffee_sada', 'coffee_mazboot', 'coffee_ziyada');
  }
  let drink: DrinkType | null = null;
  const drinkChance = 0.42 + dayFactor * 0.24;
  if (availableDrinks.length > 0 && (sandwichCount <= 2 || day >= 35) && rng() < drinkChance) {
    drink = availableDrinks[Math.floor(rng() * availableDrinks.length)];
  }

  let wantsPickles = false;
  if (sandwichCount >= 3 && day < 50) {
    wantsPickles = false;
  } else if (sandwichCount === 2 && drink !== null && day < 30) {
    wantsPickles = false;
  } else if (customerType === 'picky') {
    wantsPickles = rng() < 0.72;
  } else if (id === 1 && day === 1) {
    wantsPickles = true;
  } else {
    wantsPickles = rng() < (sandwichCount >= 2 ? 0.42 + dayFactor * 0.14 : 0.48 + dayFactor * 0.18);
  }

  const basePatience = 28 - dayFactor * 16.5;
  const lateTightener = 1 - dayFactor * 0.25;
  const multiBonus =
    ((sandwichCount - 1) * 7 +
      (wantsPickles && sandwichCount >= 2 ? 2.5 : 0) +
      (drink ? 4.5 : 0) +
      (sandwiches.some((s) => s.isHawawshi) ? 5.5 : 0)) *
    lateTightener;
  const patienceDuration = Math.max(9.5, basePatience + multiBonus);

  const baseAppearance = generateDiverseAppearance(rng, id);
  const appearance = tailorAppearanceForType(baseAppearance, customerType);

  const order: CustomerOrder =
    sandwiches.length > 1
      ? {
          item: firstSandwich.item,
          bread: firstSandwich.bread,
          wantsTahina: firstSandwich.wantsTahina,
          wantsChili: firstSandwich.wantsChili,
          isHawawshi: firstSandwich.isHawawshi,
          wantsPickles,
          drink,
          sandwiches,
        }
      : {
          item: firstSandwich.item,
          bread: firstSandwich.bread,
          wantsTahina: firstSandwich.wantsTahina,
          wantsChili: firstSandwich.wantsChili,
          isHawawshi: firstSandwich.isHawawshi,
          wantsPickles,
          drink,
        };

  return {
    id,
    customerType,
    order,
    sandwichDelivered: false,
    picklesDelivered: false,
    drinkDelivered: drink === null,
    orderingQuoted: false,
    midPatienceQuoted: false,
    lowPatienceQuoted: false,
    status: queueIndex === 0 ? 'entering' : 'waiting',
    transitionProgress: queueIndex === 0 ? 0.35 : 1,
    queueIndex,
    patience: 1,
    patienceDuration,
    appearance,
  };
}

function buildScheduledEventsForDay(
  day: number,
  shiftDuration: number,
  venueTier: VenueTier,
  rng: RngFn,
): ScheduledStreetEvent[] {
  if (shiftDuration < 35) return [];

  const events: ScheduledStreetEvent[] = [];

  // Restaurant Delivery call (Tier 2 & 3 ONLY; Day 25+ can trigger a 2nd rush delivery!)
  if (venueTier >= 2 && day >= 2) {
    const callAt = Math.round(shiftDuration * (0.72 + rng() * 0.1));
    events.push({
      kind: 'delivery_call',
      triggerAtRemaining: Math.max(48, callAt),
      triggered: false,
    });
    if (day >= 25 && shiftDuration >= 75) {
      events.push({
        kind: 'delivery_call',
        triggerAtRemaining: Math.max(26, Math.round(shiftDuration * (0.34 + rng() * 0.08))),
        triggered: false,
      });
    }
  }

  // Municipality Raid (Cart Tiers 0 & 1 ONLY, Day 3+)
  if (venueTier <= 1 && day >= 3) {
    const raidChance = day >= 25 ? 0.9 : day >= 5 ? 0.72 : 0.52;
    if (rng() < raidChance) {
      const raidAt = Math.round(shiftDuration * (0.44 + rng() * 0.16));
      events.push({
        kind: 'municipality_raid',
        triggerAtRemaining: Math.max(33, raidAt),
        triggered: false,
      });
    }
  }

  if (day < 3) return events;

  if (day < 6) {
    const triggerAt = Math.round(shiftDuration * (0.55 + rng() * 0.15));
    events.push({ kind: 'gas_out', triggerAtRemaining: Math.max(36, triggerAt), triggered: false });
    return events;
  }

  const gasFirst = rng() < 0.55;
  const firstAt = Math.round(shiftDuration * (0.68 + rng() * 0.09));
  const secondAt = Math.round(shiftDuration * (0.38 + rng() * 0.09));

  events.push({
    kind: gasFirst ? 'gas_out' : 'power_outage',
    triggerAtRemaining: Math.max(52, firstAt),
    triggered: false,
  });

  if (day >= 8 || rng() < 0.65) {
    events.push({
      kind: gasFirst ? 'power_outage' : 'gas_out',
      triggerAtRemaining: Math.max(32, secondAt),
      triggered: false,
    });
  }

  // Intense late-game extra street disruption (Days 35+ guaranteed gas/power crunch near rush hour)
  if (day >= 35 && (day >= 60 || rng() < 0.65)) {
    const thirdAt = Math.round(shiftDuration * (0.2 + rng() * 0.07));
    events.push({
      kind: rng() < 0.6 ? 'gas_out' : 'power_outage',
      triggerAtRemaining: Math.max(16, thirdAt),
      triggered: false,
    });
  }

  return events;
}

export function createDaySummary(state: GameState, failedByReputation = false): DaySummary {
  const stars = failedByReputation
    ? 0
    : state.endlessMode
      ? 3
      : computeDayStars(state.dayEarnings, state.targetEarnings);
  return {
    day: state.day,
    dayEarnings: state.dayEarnings,
    targetEarnings: state.targetEarnings,
    stars,
    passed: state.endlessMode ? true : !failedByReputation && stars >= 1,
    failedByReputation,
    isEndless: state.endlessMode,
    isNightShift: state.isNightShift,
    burntCount: state.burntCountToday,
    sandwichesServed: state.sandwichesServed,
    servedCount: state.servedCount,
    perfectCount: state.perfectCount,
    wrongCount: state.wrongCount,
    missedCount: state.missedCount,
    bestCombo: state.bestCombo,
    waiterTips: state.waiterTips,
    tipsEarned: state.tipsEarned + state.waiterTips,
    cartRating: state.cartRating,
    recentReviews: state.reviews.slice(0, 12),
  };
}

/** Voluntarily finish an Endless Shift from pause/HUD, preserving all earnings & high score */
export function finishEndlessShift(state: GameState): GameEvent[] {
  if (!state.endlessMode || (state.phase !== 'playing' && state.phase !== 'paused')) {
    return [];
  }
  state.phase = 'day_end';
  state.summary = createDaySummary(state, false);
  return [{ type: 'day_end', message: 'انتهى الشيفت المفتوح! 🏆' }];
}

export function createEmptyRivalCart(): RivalCartState {
  return {
    active: false,
    discountActive: false,
    beaten: false,
    triggeredToday: false,
    commentCooldown: 9,
  };
}

export function createEmptyTaxCollector(): TaxCollectorState {
  return {
    active: false,
    fee: 50,
    resolvedToday: false,
    treated: false,
    arrivalProgress: 0,
    leaving: false,
  };
}

export function getTaxFeeForDay(day: number): number {
  const step = Math.max(0, Math.floor(day / 5) - 1);
  return Math.min(350, 50 + step * 15);
}

export interface DayTrafficConfig {
  initialQueueCount: number;
  maxQueueSize: number;
  spawnIntervalMin: number;
  spawnIntervalMax: number;
}

/**
 * Progressive Cairo street foot-traffic curve (Days 1–100):
 * - Day 1: Calm opening day! One customer at a time with a 3.4–5.2s breather between customers.
 * - Day 2: Word spreads — up to 2 customers can queue up.
 * - Days 3–4: Growing neighborhood buzz — queues up to 3.
 * - Days 5–8: Busy street spot — full 4-customer queues with lively refills.
 * - Days 9–24 / Endless: Packed peak traffic — instant 4-customer line & fast arrivals.
 * - Days 25–59: Heavy mid-game street rush — rapid queue refills (0.30–0.65s).
 * - Days 60–100: Legendary nonstop crunch — near-instant refills (0.18–0.42s).
 */
export function getDayTrafficConfig(day: number, endlessMode = false): DayTrafficConfig {
  if (!endlessMode && day >= 60) {
    return {
      initialQueueCount: QUEUE_SIZE,
      maxQueueSize: QUEUE_SIZE,
      spawnIntervalMin: 0.18,
      spawnIntervalMax: 0.42,
    };
  }
  if (!endlessMode && day >= 25) {
    return {
      initialQueueCount: QUEUE_SIZE,
      maxQueueSize: QUEUE_SIZE,
      spawnIntervalMin: 0.3,
      spawnIntervalMax: 0.65,
    };
  }
  if (endlessMode || day >= 9) {
    return {
      initialQueueCount: QUEUE_SIZE,
      maxQueueSize: QUEUE_SIZE,
      spawnIntervalMin: 0.45,
      spawnIntervalMax: 0.95,
    };
  }
  if (day <= 1) {
    return {
      initialQueueCount: 1,
      maxQueueSize: 1,
      spawnIntervalMin: 3.4,
      spawnIntervalMax: 5.2,
    };
  }
  if (day === 2) {
    return {
      initialQueueCount: 2,
      maxQueueSize: 2,
      spawnIntervalMin: 2.2,
      spawnIntervalMax: 3.5,
    };
  }
  if (day <= 4) {
    return {
      initialQueueCount: 2,
      maxQueueSize: 3,
      spawnIntervalMin: 1.5,
      spawnIntervalMax: 2.5,
    };
  }
  return {
    initialQueueCount: 3,
    maxQueueSize: QUEUE_SIZE,
    spawnIntervalMin: 0.9,
    spawnIntervalMax: 1.6,
  };
}

function rollCustomerSpawnInterval(cfg: DayTrafficConfig, rng: RngFn): number {
  return cfg.spawnIntervalMin + rng() * Math.max(0, cfg.spawnIntervalMax - cfg.spawnIntervalMin);
}

export function getTrafficSpeedMultiplier(state: GameState): number {
  let mult = 1.0;
  if (state.silentHustlerUnlocked && state.communityToggles.soska) {
    mult *= 1.25;
  }
  if (state.communityToggles.farida) {
    if (state.cartRating >= 4.5) mult *= 1.15;
    else if (state.cartRating <= 3.0) mult *= 0.78;
  }
  return mult;
}

function recordCustomerReview(
  state: GameState,
  stars: 1 | 2 | 3 | 4 | 5,
  kind: 'fast' | 'good' | 'slow' | 'wrong',
  rng: RngFn,
): GameEvent | null {
  if (!state.communityToggles.farida) return null;
  const pool =
    kind === 'fast'
      ? POSITIVE_REVIEW_TEXTS_5
      : kind === 'good'
        ? POSITIVE_REVIEW_TEXTS_4
        : kind === 'slow'
          ? NEGATIVE_REVIEW_TEXTS_SLOW
          : NEGATIVE_REVIEW_TEXTS_WRONG;
  const text = pool[Math.floor(rng() * pool.length) % pool.length];
  const author = REVIEW_AUTHORS[Math.floor(rng() * REVIEW_AUTHORS.length) % REVIEW_AUTHORS.length];
  const review: CustomerReview = {
    id: `rev-${state.day}-${Date.now()}-${Math.floor(rng() * 100000)}`,
    stars,
    text,
    author,
    day: state.day,
  };
  state.reviews = [review, ...state.reviews].slice(0, 12);
  // Weighted moving average so rating feels responsive without jarring jumps
  const blended = state.cartRating * 0.84 + stars * 0.16;
  state.cartRating = Math.max(1.0, Math.min(5.0, Math.round(blended * 10) / 10));
  return {
    type: 'review_added',
    amount: stars,
    message: text,
    station: 'rating_board',
  };
}

export interface CreateGameOptions {
  endlessMode?: boolean;
  radioStation?: RadioStation;
  initialWeather?: WeatherType;
  communityToggles?: CommunityFeatureToggles;
}

export function createGameState(
  phase: GameState['phase'],
  progress: PlayerProgress,
  dayOverride?: number,
  shiftDuration?: number,
  rng: RngFn = Math.random,
  options?: CreateGameOptions,
): GameState {
  const endlessMode = Boolean(options?.endlessMode);
  const day = endlessMode ? 1 : (dayOverride ?? progress.currentDay);
  const isNightShift = !endlessMode && day >= 5 && day % 5 === 0;
  // On Cart Tiers (0-1) Night Shift starts waiting for the player to flick the physical light switch!
  // On Indoor Restaurants (2-3) lights are ready immediately (or players can still flick accent light).
  const nightLightsOn = !isNightShift || progress.venueTier >= 2;
  const targetEarnings = endlessMode ? 0 : getDailyTarget(day);
  const resolvedShiftDuration =
    shiftDuration ?? (endlessMode ? DEFAULT_SHIFT_SECONDS : getClassicDayDurationSeconds(day, targetEarnings));
  const unlockedItems =
    progress.unlockedItems.length > 0 ? [...progress.unlockedItems] : [...STARTER_ITEMS];

  const shouldRunTutorial =
    phase === 'playing' && !endlessMode && day === 1 && !progress.tutorialCompleted;

  const communityTogglesPreview: CommunityFeatureToggles = {
    ...DEFAULT_COMMUNITY_TOGGLES,
    ...(options?.communityToggles ?? {}),
  };

  const featureFlags: CustomerFeatureFlags = {
    drinksCoolerUnlocked: progress.drinksCoolerUnlocked,
    hawawshiUnlocked: progress.hawawshiUnlocked,
    mintTeaUnlocked: progress.mintTeaUnlocked,
    coffeeUnlocked:
      Boolean(progress.coffeeUnlocked) && progress.venueTier >= 3 && communityTogglesPreview.jana,
  };

  const trafficCfg = getDayTrafficConfig(day, endlessMode);
  let nextId = 1;
  const queue: CustomerState[] = [];
  if (phase === 'playing') {
    let prev: MenuItemId | undefined;
    let prevType: CustomerType | undefined;
    for (let q = 0; q < trafficCfg.initialQueueCount; q += 1) {
      const c = generateCustomer(
        nextId++,
        q,
        endlessMode ? 3 : day,
        unlockedItems,
        rng,
        prev,
        prevType,
        shouldRunTutorial && q === 0 ? 'normal' : undefined,
        shouldRunTutorial && q === 0 ? undefined : featureFlags,
      );
      if (shouldRunTutorial && q === 0) {
        c.customerType = 'normal';
        c.order = {
          item: 'kebda',
          bread: 'baladi',
          wantsTahina: true,
          wantsPickles: true,
        };
        c.drinkDelivered = true;
        c.status = 'waiting';
        c.transitionProgress = 1;
        c.patience = 1;
      }
      prev = c.order.item;
      prevType = c.customerType;
      queue.push(c);
    }
  }
  const initialCustomerSpawnTimer =
    phase === 'playing' && queue.length < trafficCfg.maxQueueSize
      ? rollCustomerSpawnInterval(trafficCfg, rng)
      : 0;

  const communityToggles: CommunityFeatureToggles = {
    ...DEFAULT_COMMUNITY_TOGGLES,
    ...(options?.communityToggles ?? {}),
  };

  const defaultRadioStation: RadioStation =
    options?.radioStation ?? (phase === 'playing' && communityToggles.yahia ? 'shaabi' : 'off');

  const initialReviews =
    Array.isArray(progress.recentReviews) && progress.recentReviews.length > 0
      ? progress.recentReviews.map((r) => ({ ...r }))
      : DEFAULT_CUSTOMER_REVIEWS.map((r) => ({ ...r }));

  return {
    phase,
    day,
    endlessMode,
    elapsedShiftSeconds: 0,
    isNightShift,
    nightLightsOn,
    dayEarnings: 0,
    targetEarnings,
    timeRemaining: endlessMode ? 9999 : resolvedShiftDuration,
    shiftDuration: resolvedShiftDuration,
    hearts: MAX_REPUTATION_HEARTS,
    maxHearts: MAX_REPUTATION_HEARTS,
    hypeTimer: 0,
    feverStreak: 0,
    feverTimer: 0,
    rushHourActive: false,
    gasOut: false,
    gasTapsRemaining: 0,
    powerOutageTimer: 0,
    scheduledEvents:
      phase === 'playing' && !shouldRunTutorial && !endlessMode
        ? buildScheduledEventsForDay(day, resolvedShiftDuration, progress.venueTier, rng)
        : [],
    combo: 0,
    bestCombo: 0,
    servedCount: 0,
    sandwichesServed: 0,
    perfectCount: 0,
    wrongCount: 0,
    missedCount: 0,
    burntCountToday: 0,
    tipsEarned: 0,
    waiterTips: 0,
    waiterTipTimer: WAITER_TIP_INTERVAL * 0.7,
    venueTier: progress.venueTier,
    unlockedItems,
    drinksCoolerUnlocked: progress.drinksCoolerUnlocked,
    hawawshiUnlocked: progress.hawawshiUnlocked,
    mintTeaUnlocked: progress.mintTeaUnlocked,
    coffeeUnlocked: Boolean(progress.coffeeUnlocked),
    assistantHired: progress.assistantHired,
    silentHustlerUnlocked: Boolean(progress.silentHustlerUnlocked),
    communityToggles,
    rivalCart: createEmptyRivalCart(),
    cartRating:
      typeof progress.cartRating === 'number' && Number.isFinite(progress.cartRating)
        ? Math.max(1.0, Math.min(5.0, Math.round(progress.cartRating * 10) / 10))
        : DEFAULT_CART_RATING,
    reviews: initialReviews,
    taxCollector: createEmptyTaxCollector(),
    strayDogs: [],
    nextDogId: 1,
    dogSpawnTimer: day >= 2 || endlessMode ? 24 + rng() * 14 : 9999,
    runner: null,
    assistantBusyTimer: 0,
    assistantGasTimer: 0,
    coolerDoorTimer: 0,
    seasoningActive: false,
    seasoningProgress: 0,
    nextCustomerId: nextId,
    griddle: createInitialGriddle(endlessMode ? 2 : day),
    sandwich: createEmptySandwich(),
    pickleBag: 'none',
    drinkPrep: createEmptyDrinkPrep(),
    hawawshi: createEmptyHawawshi(),
    flies: [],
    nextFlyId: 1,
    flySpawnTimer: day >= 2 || endlessMode ? 16 + rng() * 10 : 9999,
    raid: createEmptyRaid(),
    delivery: createEmptyDelivery(),
    radioStation: defaultRadioStation,
    weather: options?.initialWeather ?? 'sunny',
    weatherTimer: WEATHER_CYCLE_SECONDS,
    spicyReactionTimer: 0,
    spicyReactionCustomerId: null,
    tutorialStep: shouldRunTutorial ? 'grab_baladi' : 'none',
    refillHintItem: null,
    refillHintCompleted: Boolean(progress.refillHintCompleted),
    customerSpawnTimer: initialCustomerSpawnTimer,
    queue,
    departingCustomer: null,
    summary: null,
  };
}

export function flickNightLightSwitch(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (!state.isNightShift) {
    return [{ type: 'hint', message: 'النهار طالع! النور شغال وقت الشيفت الليلي 🌙', station: 'light_switch' }];
  }
  if (state.nightLightsOn) {
    return [];
  }
  state.nightLightsOn = true;
  return [
    {
      type: 'night_lights_on',
      station: 'light_switch',
      message: 'النور ولّع! أهلاً بشيفت السهر 🌙💡',
    },
  ];
}

export function getRadioStationLabel(station: RadioStation): string {
  switch (station) {
    case 'shaabi':
      return '📻 شغال الآن: تراك الكبدة (عفروتو) 🎶';
    case 'om_kolthom':
      return '📻 شغال الآن: أم كلثوم 🎶';
    case 'george_wasoof':
      return '📻 شغال الآن: جورج وسوف 🎶';
    case 'el_hob':
      return '📻 شغال الآن: الحب مالي بيتنا 🎶';
    case 'chill':
      return '📻 شغال الآن: سهرة هادية 🌙';
    default:
      return '📻 الراديو: مطفي 🔇';
  }
}

export function cycleRadioStation(state: GameState): GameEvent[] {
  const order: RadioStation[] = state.communityToggles.jana
    ? ['shaabi', 'om_kolthom', 'george_wasoof', 'el_hob', 'chill', 'off']
    : ['shaabi', 'chill', 'off'];
  const idx = order.indexOf(state.radioStation);
  const next = order[(idx + 1) % order.length];
  state.radioStation = next;
  return [
    {
      type: 'radio_switch',
      radioStation: next,
      station: 'radio',
      message: getRadioStationLabel(next),
    },
  ];
}

function clearInteractiveToppings(state: GameState): void {
  state.sandwich.tahinaDrawing = false;
  if (!state.sandwich.hasTahina) {
    state.sandwich.tahinaProgress = 0;
  }
  state.sandwich.chiliShaking = false;
  if (!state.sandwich.hasChili) {
    state.sandwich.chiliProgress = 0;
  }
  state.seasoningActive = false;
}

export function grabBread(state: GameState, bread: BreadType): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (bread === 'kaiser' && !state.unlockedItems.includes('burger')) return [];
  clearInteractiveToppings(state);
  if (state.sandwich.bread || state.sandwich.isHawawshi) {
    return [{ type: 'hint', message: 'الساندوتش في إيدك بالفعل!', station: `bread_${bread}` }];
  }
  state.sandwich = createEmptySandwich();
  state.sandwich.bread = bread;
  if (state.tutorialStep === 'grab_baladi' && bread === 'baladi') {
    state.tutorialStep = 'scoop_kebda';
  }
  return [{ type: 'grab_bread', bread, station: `bread_${bread}` }];
}

export function stirGriddleSlot(state: GameState, item: MenuItemId): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (!state.unlockedItems.includes(item)) return [];
  const slot = state.griddle[item];
  if (!slot || slot.phase !== 'ready' || slot.burnDuration <= 0) return [];
  slot.burnTimer = slot.burnDuration;
  slot.burnWarned = false;
  return [{ type: 'stir_meat', item, station: item, message: 'قلّبتها في الوقت! 🔥👍' }];
}

export function tapGasCylinder(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (!state.gasOut) return [];
  state.gasTapsRemaining = Math.max(0, state.gasTapsRemaining - 1);
  if (state.gasTapsRemaining <= 0) {
    state.gasOut = false;
    state.assistantGasTimer = 0;
    return [{ type: 'gas_fixed', station: 'gas_cylinder', message: 'الأنبوبة ركبت والنار ولعت! 🔥' }];
  }
  return [
    {
      type: 'gas_tap',
      amount: state.gasTapsRemaining,
      station: 'gas_cylinder',
      message: `باقي ${state.gasTapsRemaining} دوسة!`,
    },
  ];
}

export function loseHeart(state: GameState, reason?: string): GameEvent[] {
  if (state.phase !== 'playing') return [];
  state.hearts = Math.max(0, state.hearts - 1);
  state.feverStreak = 0;
  const events: GameEvent[] = [
    {
      type: 'heart_lost',
      amount: state.hearts,
      message: reason ?? 'خسرت قلب سمعة! 💔',
      station: 'customer',
    },
  ];

  if (state.hearts <= 0) {
    state.phase = 'day_end';
    state.summary = createDaySummary(state, !state.endlessMode);
    events.push({
      type: 'reputation_fail',
      message: state.endlessMode ? 'انتهى الشيفت المفتوح! 🏆' : 'سمعة المحل باظت! ❌',
    });
    events.push({ type: 'day_end' });
  }
  return events;
}

export function tapGriddleSlot(state: GameState, item: MenuItemId): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (!state.unlockedItems.includes(item)) return [];
  clearInteractiveToppings(state);

  if (state.raid.active && state.raid.covered) {
    return [{ type: 'hint', message: 'استنى عربية البلدية تعدّي الأول! 🤫', station: 'raid_cover' }];
  }

  const slot = state.griddle[item];
  const cfg = MENU_CONFIG[item];

  if (slot.phase === 'burnt') {
    slot.phase = 'empty';
    slot.stock = 0;
    slot.burnTimer = 0;
    slot.burnWarned = false;
    return [
      {
        type: 'discard_burnt',
        item,
        station: item,
        message: `رميت ${cfg.arabicName} المحروقة في الزبالة! 🗑️`,
      },
    ];
  }

  if (slot.phase === 'empty') {
    slot.phase = 'raw';
    slot.cookProgress = 0;
    return [{ type: 'drop_raw', item, station: item }];
  }

  if (slot.phase === 'raw') {
    return [{ type: 'hint', message: 'امسك التوابل وهزّها فوق الصاج!', item, station: 'spices' }];
  }

  if (slot.phase === 'cooking') {
    if (state.gasOut) {
      return [{ type: 'hint', message: 'الأنبوبة خلصت! غيرها بسرعة ⛽', station: 'gas_cylinder' }];
    }
    return [{ type: 'hint', message: 'لسه بيستوي...', item, station: item }];
  }

  if (!state.sandwich.bread) {
    if (slot.burnDuration > 0 && (isSlotBurnWarning(slot) || slot.burnTimer < slot.burnDuration - 1)) {
      return stirGriddleSlot(state, item);
    }
    return [{ type: 'hint', message: 'امسك عيش الأول!', station: 'bread_fino' }];
  }

  if (state.sandwich.isHawawshi) {
    return [{ type: 'hint', message: 'في إيدك حواوشي جاهز للتقديم!', station: 'customer' }];
  }

  if (item === 'burger' && state.sandwich.bread !== 'kaiser') {
    return [{ type: 'hint', message: 'البرجر محتاج عيش كايزر!', station: 'bread_kaiser' }];
  }
  if (item !== 'burger' && state.sandwich.bread === 'kaiser') {
    return [{ type: 'hint', message: 'الكايزر للبرجر بس!', station: 'trash' }];
  }

  if (state.sandwich.item !== null && state.sandwich.item !== item) {
    return [{ type: 'hint', message: 'الساندوتش فيه صنف تاني!', station: 'trash' }];
  }

  if (state.sandwich.scoops >= cfg.requiredScoops) {
    return [
      {
        type: 'hint',
        message: cfg.requiresVeggies
          ? 'ضيف الخس والطماطم!'
          : 'الساندوتش مليان! اضغط على الزبون للتقديم',
        station: cfg.requiresVeggies ? 'lettuce' : 'customer',
      },
    ];
  }

  if (state.sandwich.scoops === 0) {
    slot.stock = Math.max(0, slot.stock - 1);
    if (slot.stock === 0) {
      slot.phase = 'empty';
      slot.burnTimer = 0;
      slot.burnWarned = false;
      if (!state.refillHintCompleted && state.refillHintItem === null) {
        state.refillHintItem = item;
      }
    }
    state.sandwich.item = item;
  }

  state.sandwich.scoops += 1;

  if (state.sandwich.scoops >= cfg.requiredScoops) {
    if (state.tutorialStep === 'scoop_kebda' && item === 'kebda') {
      state.tutorialStep = 'tap_tahina';
    }
    return [
      {
        type: 'scoop_complete',
        item,
        scoops: state.sandwich.scoops,
        station: item,
      },
    ];
  }

  return [
    {
      type: 'scoop_meat',
      item,
      scoops: state.sandwich.scoops,
      station: item,
    },
  ];
}

export function tapVeggie(state: GameState, veggie: 'lettuce' | 'tomato'): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (!state.unlockedItems.includes('burger')) return [];
  clearInteractiveToppings(state);

  if (state.sandwich.item !== 'burger' || state.sandwich.scoops < 1) {
    return [{ type: 'hint', message: 'حط قطعة البرجر الأول!', station: 'burger' }];
  }

  if (veggie === 'lettuce') {
    if (state.sandwich.hasLettuce) {
      return [{ type: 'hint', message: 'الخس موجود بالفعل!', station: 'tomato' }];
    }
    state.sandwich.hasLettuce = true;
    return [{ type: 'add_veggie', veggie: 'lettuce', station: 'lettuce' }];
  }

  if (state.sandwich.hasTomato) {
    return [{ type: 'hint', message: 'الطماطم موجودة بالفعل!', station: 'customer' }];
  }
  state.sandwich.hasTomato = true;
  return [{ type: 'add_veggie', veggie: 'tomato', station: 'tomato' }];
}

/**
 * Interactive Shake-to-Season start (drag left-right over raw griddle slot).
 */
export function startSeasoningShake(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  clearInteractiveToppings(state);
  const rawSlots = state.unlockedItems.filter((id) => state.griddle[id].phase === 'raw');
  if (rawSlots.length === 0) {
    return [{ type: 'hint', message: 'حط صنف ني على الصاج الأول!', station: 'spices' }];
  }
  state.seasoningActive = true;
  state.seasoningProgress = 0;
  return [{ type: 'seasoning_start', item: rawSlots[0], station: 'spices', message: 'هزّ التوابل يمين وشمال فوق الصاج! 🧂' }];
}

export function advanceSeasoningShake(state: GameState, delta: number): GameEvent[] {
  if (state.phase !== 'playing' || !state.seasoningActive) return [];
  state.seasoningProgress = Math.min(1, state.seasoningProgress + Math.max(0, delta));
  if (state.seasoningProgress >= 1) {
    state.seasoningActive = false;
    state.seasoningProgress = 0;
    return tapSpices(state);
  }
  return [{ type: 'seasoning_tick', station: 'spices' }];
}

export function tapSpices(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  clearInteractiveToppings(state);
  const rawSlots = state.unlockedItems.filter((id) => state.griddle[id].phase === 'raw');
  if (rawSlots.length === 0) {
    return [{ type: 'hint', message: 'حط صنف ني على الصاج الأول!', station: 'spices' }];
  }

  for (const id of rawSlots) {
    state.griddle[id].phase = 'cooking';
    state.griddle[id].cookProgress = 0;
  }

  state.refillHintCompleted = true;
  if (state.refillHintItem !== null && rawSlots.includes(state.refillHintItem)) {
    state.refillHintItem = null;
  }

  return [{ type: 'sprinkle_spices', item: rawSlots[0], items: rawSlots, station: 'spices' }];
}

/**
 * Put down accidentally grabbed Tahina bottle or Chili jar (wiping any partial spray)
 * without throwing away the sandwich in hand.
 */
export function cancelToppingHold(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (state.sandwich.tahinaDrawing) {
    if (state.tutorialStep === 'draw_tahina') return [];
    state.sandwich.tahinaDrawing = false;
    if (!state.sandwich.hasTahina) {
      state.sandwich.tahinaProgress = 0;
    }
    return [{ type: 'hint', station: 'tahina', message: 'سبت الطحينة' }];
  }
  if (state.sandwich.chiliShaking) {
    state.sandwich.chiliShaking = false;
    if (!state.sandwich.hasChili) {
      state.sandwich.chiliProgress = 0;
    }
    return [{ type: 'hint', station: 'chili_jar', message: 'سبت الشطة' }];
  }
  if (state.seasoningActive) {
    state.seasoningActive = false;
    state.seasoningProgress = 0;
    return [{ type: 'hint', station: 'spices', message: 'سبت التوابل' }];
  }
  return [];
}

export function tapTahinaBottle(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (!state.sandwich.bread) {
    return [{ type: 'hint', message: 'امسك عيش الأول!', station: 'bread_fino' }];
  }
  if (!state.sandwich.item || state.sandwich.scoops < MENU_CONFIG[state.sandwich.item].requiredScoops) {
    return [{ type: 'hint', message: 'املأ الساندوتش الأول (2 مغرفة)!', station: state.sandwich.item ?? 'kebda' }];
  }
  if (state.sandwich.hasTahina) {
    if (state.tutorialStep !== 'none') {
      return [{ type: 'hint', message: 'الطحينة اترشت بالفعل!', station: 'customer' }];
    }
    state.sandwich.hasTahina = false;
    state.sandwich.tahinaProgress = 0;
    state.sandwich.tahinaDrawing = false;
    return [{ type: 'hint', message: 'مسحت الطحينة', station: 'tahina' }];
  }
  if (state.sandwich.tahinaDrawing) {
    if (state.tutorialStep === 'draw_tahina') {
      return [];
    }
    state.sandwich.tahinaDrawing = false;
    state.sandwich.tahinaProgress = 0;
    return [{ type: 'hint', message: 'سبت الطحينة', station: 'tahina' }];
  }

  state.sandwich.chiliShaking = false;
  if (!state.sandwich.hasChili) {
    state.sandwich.chiliProgress = 0;
  }
  state.sandwich.tahinaDrawing = true;
  state.sandwich.tahinaProgress = 0;
  if (state.tutorialStep === 'tap_tahina') {
    state.tutorialStep = 'draw_tahina';
  }
  return [{ type: 'tahina_mode_start', station: 'tahina' }];
}

export function advanceTahinaDraw(state: GameState, deltaProgress: number): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (!state.sandwich.tahinaDrawing || state.sandwich.hasTahina) return [];

  state.sandwich.tahinaProgress = Math.min(1, state.sandwich.tahinaProgress + Math.max(0, deltaProgress));
  if (state.sandwich.tahinaProgress >= 1) {
    state.sandwich.hasTahina = true;
    state.sandwich.tahinaDrawing = false;
    if (state.tutorialStep === 'draw_tahina') {
      state.tutorialStep = 'serve_sandwich';
    }
    return [{ type: 'tahina_complete', station: 'tahina' }];
  }
  return [{ type: 'tahina_draw_tick', station: 'tahina' }];
}

/**
 * Extra Spicy Chili (شطة نار): Tap chili jar & shake left-right over sandwich!
 * Tap again while holding to put it down, or tap after applying to wipe accidental chili.
 */
export function tapChiliJar(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (!isSandwichReadyToServe(state.sandwich) || state.sandwich.isHawawshi) {
    return [{ type: 'hint', message: 'حضّر الساندوتش الأول قبل الشطة! 🌶️', station: 'bread_baladi' }];
  }
  if (state.sandwich.chiliShaking) {
    state.sandwich.chiliShaking = false;
    state.sandwich.chiliProgress = 0;
    return [{ type: 'hint', station: 'chili_jar', message: 'سبت الشطة' }];
  }
  if (state.sandwich.hasChili) {
    state.sandwich.hasChili = false;
    state.sandwich.chiliProgress = 0;
    state.sandwich.chiliShaking = false;
    return [{ type: 'hint', message: 'مسحت الشطة', station: 'chili_jar' }];
  }
  clearInteractiveToppings(state);
  state.sandwich.chiliShaking = true;
  state.sandwich.chiliProgress = 0;
  return [{ type: 'chili_start', station: 'chili_jar', message: 'هزّ علبة الشطة يمين وشمال فوق الساندوتش! 🌶️' }];
}

export function advanceChiliShake(state: GameState, deltaProgress: number): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (!state.sandwich.chiliShaking || state.sandwich.hasChili) return [];
  state.sandwich.chiliProgress = Math.min(1, state.sandwich.chiliProgress + Math.max(0, deltaProgress));
  if (state.sandwich.chiliProgress >= 1) {
    state.sandwich.hasChili = true;
    state.sandwich.chiliShaking = false;
    return [{ type: 'chili_complete', station: 'chili_jar', message: 'شطة نار يا معلم! 🌶️🔥' }];
  }
  return [{ type: 'chili_tick', station: 'chili_jar' }];
}

/**
 * Tactile Drinks Cooler & Sugarcane Juice + Mint Tea
 */
export function swipeCoolerDoor(state: GameState): GameEvent[] {
  if (state.phase !== 'playing' || !state.drinksCoolerUnlocked) return [];
  state.coolerDoorTimer = COOLER_AUTO_CLOSE_SECONDS;
  return [{ type: 'cooler_open', station: 'drinks_cooler', message: 'الثلاجة اتفتحت! اختار بيبسي أو مية 🧊' }];
}

export function grabCoolerDrink(state: GameState, drink: 'pepsi' | 'water'): GameEvent[] {
  if (state.phase !== 'playing' || !state.drinksCoolerUnlocked) return [];
  if (state.coolerDoorTimer <= 0) {
    return [{ type: 'hint', message: 'اسحب باب الثلاجة عشان تفتحه الأول! 🧊', station: 'drinks_cooler' }];
  }
  if (state.drinkPrep.activeDrink) {
    return [{ type: 'hint', message: 'في إيدك مشروب بالفعل!', station: 'customer' }];
  }
  state.drinkPrep = {
    activeDrink: drink,
    pepsiUncapped: drink === 'water',
    cupPlaced: false,
    pouring: false,
    pourProgress: 0,
    teaHasMint: false,
    readyToServe: drink === 'water',
    perfectPour: false,
  };
  return [
    {
      type: 'grab_drink',
      drink,
      station: drink === 'pepsi' ? 'drink_pepsi' : 'drink_water',
      message:
        drink === 'pepsi'
          ? 'اسحب لفوق على غطاء البيبسي عشان تفتحه! 🥤'
          : 'المية ساقعة وجاهزة! قدّمها للزبون 💧',
    },
  ];
}

export function flickPepsiCap(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (state.drinkPrep.activeDrink !== 'pepsi' || state.drinkPrep.pepsiUncapped) return [];
  state.drinkPrep.pepsiUncapped = true;
  state.drinkPrep.readyToServe = true;
  return [{ type: 'pepsi_uncap', drink: 'pepsi', station: 'drink_pepsi', message: 'تششش! البيبسي اتفتحت وجاهزة 🥤✨' }];
}

export function tapSugarcaneTap(state: GameState): GameEvent[] {
  if (state.phase !== 'playing' || !state.drinksCoolerUnlocked) return [];
  if (state.drinkPrep.activeDrink && state.drinkPrep.activeDrink !== 'sugarcane') {
    return [{ type: 'hint', message: 'قدّم المشروب اللي في إيدك الأول!', station: 'customer' }];
  }
  if (!state.drinkPrep.cupPlaced) {
    state.drinkPrep = {
      activeDrink: 'sugarcane',
      pepsiUncapped: true,
      cupPlaced: true,
      pouring: false,
      pourProgress: 0,
      teaHasMint: false,
      readyToServe: false,
      perfectPour: false,
    };
    return [{ type: 'grab_drink', drink: 'sugarcane', station: 'sugarcane_tap', message: 'اضغط واستمر على الحنفية لصب عصير القصب! 🧃' }];
  }
  return [];
}

export function tapTeaCups(state: GameState): GameEvent[] {
  if (state.phase !== 'playing' || !state.mintTeaUnlocked) return [];
  if (state.drinkPrep.activeDrink && state.drinkPrep.activeDrink !== 'mint_tea') {
    return [{ type: 'hint', message: 'قدّم المشروب اللي في إيدك الأول!', station: 'customer' }];
  }
  if (!state.drinkPrep.cupPlaced) {
    state.drinkPrep = {
      activeDrink: 'mint_tea',
      pepsiUncapped: true,
      cupPlaced: true,
      pouring: false,
      pourProgress: 0,
      teaHasMint: false,
      readyToServe: false,
      perfectPour: false,
    };
    return [{ type: 'grab_drink', drink: 'mint_tea', station: 'tea_cups', message: 'اضغط واستمر على البراد لصب الشاي! 🫖' }];
  }
  return [];
}

export function startDrinkPour(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (
    (state.drinkPrep.activeDrink !== 'sugarcane' && state.drinkPrep.activeDrink !== 'mint_tea') ||
    !state.drinkPrep.cupPlaced ||
    state.drinkPrep.readyToServe
  ) {
    return [];
  }
  state.drinkPrep.pouring = true;
  return [{ type: 'pour_start', drink: state.drinkPrep.activeDrink }];
}

export function stepDrinkPour(state: GameState, dt: number): GameEvent[] {
  if (state.phase !== 'playing' || !state.drinkPrep.pouring) return [];
  const rate = state.drinkPrep.activeDrink === 'sugarcane' ? 0.56 : 0.6;
  state.drinkPrep.pourProgress += dt * rate;
  if (state.drinkPrep.pourProgress > POUR_OVERFLOW_THRESHOLD) {
    const spilledDrink = state.drinkPrep.activeDrink;
    state.drinkPrep = createEmptyDrinkPrep();
    return [
      {
        type: 'pour_overflow',
        drink: spilledDrink ?? undefined,
        message: 'الكوباية دلقت! صبها تاني بهدوء 💦',
        station: spilledDrink === 'mint_tea' ? 'teapot' : 'sugarcane_tap',
      },
    ];
  }
  return [];
}

export function releaseDrinkPour(state: GameState): GameEvent[] {
  if (state.phase !== 'playing' || !state.drinkPrep.pouring) return [];
  state.drinkPrep.pouring = false;
  const p = state.drinkPrep.pourProgress;
  const drink = state.drinkPrep.activeDrink;
  if (p < POUR_GREEN_MIN) {
    return [
      {
        type: 'hint',
        message: 'الكوباية لسه ناقصة! كمّل صب لحد العلامة الخضراء',
        station: drink === 'mint_tea' ? 'teapot' : 'sugarcane_tap',
      },
    ];
  }

  const isPerfect = p >= POUR_GREEN_MIN && p <= POUR_GREEN_MAX;
  state.drinkPrep.perfectPour = isPerfect;

  if (drink === 'sugarcane') {
    state.drinkPrep.readyToServe = true;
    return [
      {
        type: 'pour_complete',
        drink: 'sugarcane',
        perfectSugarcane: isPerfect,
        station: 'sugarcane_tap',
        message: isPerfect ? 'صبّة عصير قصب مظبوطة بالرغوة! 🧃✨' : 'عصير القصب جاهز! 🧃',
      },
    ];
  }

  // Mint Tea needs the mint leaf dropped in next!
  return [
    {
      type: 'pour_complete',
      drink: 'mint_tea',
      station: 'mint_bowl',
      message: 'دوس على النعناع عشان ترمي ورقة في الكوباية! 🌿',
    },
  ];
}

export function tapMintBowl(state: GameState): GameEvent[] {
  if (state.phase !== 'playing' || !state.mintTeaUnlocked) return [];
  if (
    state.drinkPrep.activeDrink !== 'mint_tea' ||
    !state.drinkPrep.cupPlaced ||
    state.drinkPrep.pourProgress < POUR_GREEN_MIN
  ) {
    return [{ type: 'hint', message: 'صب الشاي في الكوباية الأول! 🫖', station: 'tea_cups' }];
  }
  if (state.drinkPrep.teaHasMint) {
    return [{ type: 'hint', message: 'الشاي بالنعناع جاهز للتقديم! 🍵', station: 'customer' }];
  }
  state.drinkPrep.teaHasMint = true;
  state.drinkPrep.readyToServe = true;
  return [{ type: 'mint_added', drink: 'mint_tea', station: 'mint_bowl', message: 'أحلى كوباية شاي بالنعناع! 🍵🌿' }];
}

/**
 * Jana (@janaehab.00) — Tier 3 Exclusive Egyptian Coffee Corner (ركن القهوة ☕).
 * Simple 1-tap tactile brew: selects the requested sugar level (سادة / مظبوط / زيادة)
 * and hands the player a fresh hot finjan ready to serve for bonus cash!
 */
export function brewEgyptianCoffee(
  state: GameState,
  variant?: 'coffee_sada' | 'coffee_mazboot' | 'coffee_ziyada',
): GameEvent[] {
  if (
    state.phase !== 'playing' ||
    state.venueTier < 3 ||
    !state.coffeeUnlocked ||
    !state.communityToggles.jana
  ) {
    return [];
  }
  const frontDrink = state.queue[0]?.order.drink;
  const chosen: 'coffee_sada' | 'coffee_mazboot' | 'coffee_ziyada' =
    variant ?? (isCoffeeDrink(frontDrink) ? frontDrink : 'coffee_mazboot');

  state.drinkPrep = {
    activeDrink: chosen,
    pepsiUncapped: true,
    cupPlaced: true,
    pouring: false,
    pourProgress: 1,
    teaHasMint: false,
    readyToServe: true,
    perfectPour: true,
  };
  return [
    {
      type: 'pour_complete',
      drink: chosen,
      station: 'coffee_station',
      message: `أحلى فنجان ${DRINK_NAMES[chosen]} بوش! ☕✨`,
    },
  ];
}

/**
 * Hawawshi (حواوشي) 3-Step Tactile Prep:
 * 1. Tap stack -> places on grill press (3s side 1)
 * 2. Swipe sideways when ready_flip -> flips loaf (3s side 2)
 * 3. Swipe straight down when ready_slice -> slices cleanly in half -> ready to serve!
 */
export function tapHawawshiStack(state: GameState): GameEvent[] {
  if (state.phase !== 'playing' || !state.hawawshiUnlocked) return [];
  if (state.hawawshi.phase !== 'none') {
    if (state.hawawshi.phase === 'ready_flip') {
      return [{ type: 'hint', message: 'اسحب بالعرض على الجريل عشان تقلب الحواوشي! 🔄', station: 'hawawshi_press' }];
    }
    if (state.hawawshi.phase === 'ready_slice') {
      return [{ type: 'hint', message: 'اسحب لتحت على الحواوشي عشان تقطعه نصين! 🔪', station: 'hawawshi_board' }];
    }
    if (state.hawawshi.phase === 'sliced') {
      return pickUpSlicedHawawshi(state);
    }
    return [{ type: 'hint', message: 'الحواوشي بيتحمص على الجريل... 🔥', station: 'hawawshi_press' }];
  }
  state.hawawshi = { phase: 'cooking_side1', cookProgress: 0, sliceProgress: 0 };
  return [{ type: 'hawawshi_place', station: 'hawawshi_press', message: 'الحواوشي نزل على الجريل! 🫓🔥' }];
}

export function flipHawawshi(state: GameState): GameEvent[] {
  if (state.phase !== 'playing' || state.hawawshi.phase !== 'ready_flip') return [];
  state.hawawshi.phase = 'cooking_side2';
  state.hawawshi.cookProgress = 0;
  return [{ type: 'hawawshi_flip', station: 'hawawshi_press', message: 'قلبت الحواوشي على الوش التاني! 🔥' }];
}

export function sliceHawawshi(state: GameState, delta = 1): GameEvent[] {
  if (state.phase !== 'playing' || state.hawawshi.phase !== 'ready_slice') return [];
  state.hawawshi.sliceProgress = Math.min(1, state.hawawshi.sliceProgress + Math.max(0.25, delta));
  if (state.hawawshi.sliceProgress >= 1) {
    state.hawawshi.phase = 'sliced';
    // Automatically pick up sliced Hawawshi if hands are free!
    if (!state.sandwich.bread && !state.sandwich.isHawawshi) {
      state.sandwich = { ...createEmptySandwich(), bread: 'baladi', item: 'kebda', isHawawshi: true };
      state.hawawshi = createEmptyHawawshi();
    }
    return [{ type: 'hawawshi_slice', station: 'hawawshi_board', message: 'حواوشي مقرمش متقطع وجاهز! 🫓🔪' }];
  }
  return [];
}

export function pickUpSlicedHawawshi(state: GameState): GameEvent[] {
  if (state.phase !== 'playing' || state.hawawshi.phase !== 'sliced') return [];
  if (state.sandwich.bread || state.sandwich.isHawawshi) {
    return [{ type: 'hint', message: 'فضّي إيدك الأول عشان تمسك الحواوشي!', station: 'customer' }];
  }
  state.sandwich = { ...createEmptySandwich(), bread: 'baladi', item: 'kebda', isHawawshi: true };
  state.hawawshi = createEmptyHawawshi();
  return [{ type: 'grab_bread', bread: 'baladi', station: 'hawawshi_board', message: 'الحواوشي في إيدك! قدّمه للزبون 🫓' }];
}

/**
 * Street Events: Flies, Municipality Raid, Restaurant Delivery
 */
export function swatFly(state: GameState, flyId?: number): GameEvent[] {
  if (state.phase !== 'playing' || state.flies.length === 0) return [];
  if (flyId !== undefined) {
    const idx = state.flies.findIndex((f) => f.id === flyId);
    if (idx >= 0) state.flies.splice(idx, 1);
    else state.flies.shift();
  } else {
    state.flies.shift();
  }
  return [{ type: 'fly_swat', message: 'هشّيت الدبانة! 👏🪰' }];
}

export function usePyrosolSpray(state: GameState, rng: RngFn = Math.random): GameEvent[] {
  if (state.phase !== 'playing') return [];
  // Always exit any active interactive drag/shake/pour mode when grabbing Pyrosol so hands never softlock
  if (state.tutorialStep !== 'draw_tahina') {
    clearInteractiveToppings(state);
  } else {
    state.sandwich.chiliShaking = false;
    state.seasoningActive = false;
  }
  state.drinkPrep.pouring = false;

  if (state.flies.length === 0) {
    return [{ type: 'pyrosol_spray', station: 'pyrosol', message: 'مفيش دبان دلوقتي! 💨' }];
  }
  state.flies = [];
  state.flySpawnTimer = 26 + rng() * 14;
  return [
    {
      type: 'pyrosol_spray',
      station: 'pyrosol',
      message: 'رشّيت بيروسول! الدبان طفش 💨🪰',
    },
  ];
}

export function advanceRaidCover(state: GameState, delta: number): GameEvent[] {
  if (state.phase !== 'playing' || !state.raid.active || state.raid.covered) return [];
  state.raid.coverProgress = Math.min(1, state.raid.coverProgress + Math.max(0.25, delta));
  if (state.raid.coverProgress >= 1) {
    state.raid.covered = true;
    state.raid.timer = Math.min(state.raid.timer, 3.2);
    return [{ type: 'raid_cover_tick', station: 'raid_cover', message: 'غطّيت الصاج! خليك هادي لحد ما يعدّوا 🤫' }];
  }
  return [{ type: 'raid_cover_tick', station: 'raid_cover' }];
}

export function acceptDeliveryOrder(state: GameState, rng: RngFn = Math.random): GameEvent[] {
  if (state.phase !== 'playing' || state.venueTier < 2) return [];
  if (state.delivery.phase !== 'ringing') return [];

  const pool = state.unlockedItems.length > 0 ? state.unlockedItems : STARTER_ITEMS;
  const dayFactor = Math.max(0, Math.min(1, (state.day - 1) / (MAX_DAYS - 1)));
  const count = rng() < 0.45 ? 3 : 2;
  const items: SandwichOrderItem[] = [];
  let baseTotal = 0;
  for (let i = 0; i < count; i += 1) {
    const s = buildSingleSandwichSpec(pool, state.day, dayFactor, rng, items[i - 1]?.item, i, false);
    // Keep delivery specs crisp & readable (bread + meat + optional tahina)
    s.wantsChili = false;
    items.push(s);
    baseTotal += getOrderPrice(s.item, s.bread, false);
  }
  const wantsPickles = rng() < 0.65;
  if (wantsPickles) baseTotal += PICKLES_PRICE;

  state.delivery = {
    phase: 'packing',
    items,
    wantsPickles,
    picklesPacked: !wantsPickles,
    payout: baseTotal * 2,
    timer: DELIVERY_DURATION,
    maxTimer: DELIVERY_DURATION,
  };
  return [
    {
      type: 'delivery_accept',
      station: 'delivery_bag',
      amount: state.delivery.payout,
      message: `أوردر دليفري بـ ${state.delivery.payout} ج.م! عبّي الكيس الورق 🛵`,
    },
  ];
}

export function packDeliveryItem(state: GameState): GameEvent[] {
  if (state.phase !== 'playing' || state.delivery.phase !== 'packing') return [];
  if (state.pickleBag === 'filled') state.pickleBag = 'tied';

  if (state.pickleBag === 'tied' && state.delivery.wantsPickles && !state.delivery.picklesPacked) {
    state.pickleBag = 'none';
    state.delivery.picklesPacked = true;
    const allPacked = state.delivery.items.every((i) => i.delivered) && state.delivery.picklesPacked;
    return [
      {
        type: 'delivery_pack',
        station: 'delivery_bag',
        message: allPacked ? 'الأوردر كمل! اسحب لتحت لقفل الكيس الورق 🛍️' : 'حطيت المخلل في كيس الدليفري ✓',
      },
    ];
  }

  if (isSandwichReadyToServe(state.sandwich) && !state.sandwich.tahinaDrawing) {
    const idx = state.delivery.items.findIndex(
      (entry) =>
        !entry.delivered &&
        entry.bread === state.sandwich.bread &&
        entry.item === state.sandwich.item &&
        entry.wantsTahina === state.sandwich.hasTahina,
    );
    if (idx >= 0) {
      state.delivery.items[idx].delivered = true;
      state.sandwich = createEmptySandwich();
      const allPacked = state.delivery.items.every((i) => i.delivered) && state.delivery.picklesPacked;
      return [
        {
          type: 'delivery_pack',
          station: 'delivery_bag',
          message: allPacked ? 'الأوردر كمل! اسحب لتحت لقفل الكيس الورق 🛍️' : 'اتعبّى في كيس الدليفري ✓',
        },
      ];
    }
    return [{ type: 'hint', message: 'الساندوتش ده مش ضمن أوردر الدليفري!', station: 'delivery_bag' }];
  }

  const allPacked = state.delivery.items.every((i) => i.delivered) && state.delivery.picklesPacked;
  if (allPacked) {
    return sealDeliveryBag(state);
  }
  return [{ type: 'hint', message: 'حضّر طلب الدليفري الأول وحطه في الكيس!', station: 'delivery_bag' }];
}

export function sealDeliveryBag(state: GameState): GameEvent[] {
  if (state.phase !== 'playing' || state.delivery.phase !== 'packing') return [];
  const allPacked = state.delivery.items.every((i) => i.delivered) && state.delivery.picklesPacked;
  if (!allPacked) {
    return [{ type: 'hint', message: 'كمّل تعبئة أوردر الدليفري قبل ما تقفله!', station: 'delivery_bag' }];
  }
  state.delivery.phase = 'sealed';
  return [{ type: 'delivery_seal', station: 'delivery_rider', message: 'الكيس اتقفل! دوس على الطيار عشان يسلّمه 🛵' }];
}

export function handoffDeliveryOrder(state: GameState): GameEvent[] {
  if (state.phase !== 'playing' || state.delivery.phase !== 'sealed') return [];
  const earned = state.feverTimer > 0 || state.hypeTimer > 0 ? state.delivery.payout * 2 : state.delivery.payout;
  const itemCount = state.delivery.items.length;
  const servedItems = state.delivery.items.map((i) => i.item);
  state.dayEarnings += earned;
  state.sandwichesServed += itemCount;
  state.servedCount += 1;
  state.delivery = createEmptyDelivery();
  return [
    {
      type: 'delivery_complete',
      amount: earned,
      servedItems,
      station: 'delivery_rider',
      message: `تم تسليم أوردر الدليفري! +${earned} ج.م 🛵🔥`,
    },
  ];
}

/**
 * Pickles Station
 */
export function tapPickleBags(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  clearInteractiveToppings(state);

  if (state.pickleBag === 'none') {
    state.pickleBag = 'open';
    if (state.tutorialStep === 'tap_pickle_bags') {
      state.tutorialStep = 'tap_pickles_tub';
    }
    return [{ type: 'pickle_bag_open', station: 'pickle_bags' }];
  }
  if (state.pickleBag === 'open') {
    return [{ type: 'hint', message: 'اغرف مخلل من العلبة!', station: 'pickles_tub' }];
  }
  if (state.pickleBag === 'filled') {
    state.pickleBag = 'tied';
    if (state.tutorialStep === 'tap_pickles_tub') {
      state.tutorialStep = 'serve_pickles';
    }
    return [{ type: 'pickle_tie', station: 'pickle_bags' }];
  }
  return [{ type: 'hint', message: 'كيس المخلل جاهز! اضغط على الزبون', station: 'customer' }];
}

export function tapPicklesTub(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  clearInteractiveToppings(state);

  if (state.pickleBag === 'none') {
    return [{ type: 'hint', message: 'افتح كيس مخلل الأول!', station: 'pickle_bags' }];
  }
  if (state.pickleBag === 'open') {
    state.pickleBag = 'filled';
    return [{ type: 'pickle_scoop', station: 'pickles_tub' }];
  }
  if (state.pickleBag === 'filled') {
    state.pickleBag = 'tied';
    if (state.tutorialStep === 'tap_pickles_tub') {
      state.tutorialStep = 'serve_pickles';
    }
    return [{ type: 'pickle_tie', station: 'pickle_bags' }];
  }
  return [{ type: 'hint', message: 'كيس المخلل مربوط وجاهز!', station: 'customer' }];
}

export function tiePickleBag(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (state.pickleBag !== 'filled') return [];
  state.pickleBag = 'tied';
  if (state.tutorialStep === 'tap_pickles_tub') {
    state.tutorialStep = 'serve_pickles';
  }
  return [{ type: 'pickle_tie', station: 'pickle_bags' }];
}

export function tapTrash(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  const hadInteractiveMode =
    state.sandwich.tahinaDrawing ||
    state.sandwich.chiliShaking ||
    state.seasoningActive ||
    state.drinkPrep.pouring;
  clearInteractiveToppings(state);
  state.drinkPrep.pouring = false;

  if (state.sandwich.bread || state.sandwich.isHawawshi) {
    state.sandwich = createEmptySandwich();
    return [{ type: 'discard', station: 'trash' }];
  }
  if (state.drinkPrep.activeDrink) {
    state.drinkPrep = createEmptyDrinkPrep();
    return [{ type: 'discard', station: 'trash' }];
  }
  if (state.pickleBag !== 'none') {
    state.pickleBag = 'none';
    return [{ type: 'discard', station: 'trash' }];
  }
  if (hadInteractiveMode) {
    return [{ type: 'hint', message: 'سبت اللي في إيدك', station: 'trash' }];
  }
  return [{ type: 'hint', message: 'مفيش حاجة تترمي!', station: 'trash' }];
}

function spawnNextQueuedCustomer(state: GameState, rng: RngFn): void {
  const effectiveDay = state.endlessMode
    ? Math.min(MAX_DAYS, 2 + Math.floor(state.elapsedShiftSeconds / 20))
    : state.day;

  const lastCustomer = state.queue[state.queue.length - 1];
  const queueIdx = state.queue.length;
  const newCustomer = generateCustomer(
    state.nextCustomerId++,
    queueIdx,
    effectiveDay,
    state.unlockedItems,
    rng,
    lastCustomer?.order.item,
    lastCustomer?.customerType,
    undefined,
    {
      drinksCoolerUnlocked: state.drinksCoolerUnlocked,
      hawawshiUnlocked: state.hawawshiUnlocked,
      mintTeaUnlocked: state.mintTeaUnlocked,
      coffeeUnlocked: state.coffeeUnlocked && state.venueTier >= 3 && state.communityToggles.jana,
    },
  );
  if (queueIdx === 0) {
    newCustomer.status = 'entering';
    newCustomer.transitionProgress = 0;
  }
  state.queue.push(newCustomer);
}

function advanceQueue(state: GameState, leavingStatus: 'leaving_happy' | 'leaving_annoyed', rng: RngFn): void {
  const front = state.queue.shift();
  if (front) {
    front.status = leavingStatus;
    front.transitionProgress = 0;
    state.departingCustomer = front;
  }

  for (let i = 0; i < state.queue.length; i += 1) {
    state.queue[i].queueIndex = i;
    if (i === 0) {
      state.queue[i].status = 'entering';
      state.queue[i].transitionProgress = 0;
    }
  }

  const cfg = getDayTrafficConfig(state.day, state.endlessMode);
  const effectiveMaxQueue = state.rushHourActive
    ? Math.min(QUEUE_SIZE, cfg.maxQueueSize + 1)
    : cfg.maxQueueSize;

  if (state.queue.length < effectiveMaxQueue) {
    if (state.queue.length === 0 || state.customerSpawnTimer <= 0) {
      state.customerSpawnTimer = rollCustomerSpawnInterval(cfg, rng);
    }
  } else {
    state.customerSpawnTimer = 0;
  }
}

function completeCustomerOrder(
  state: GameState,
  front: CustomerState,
  rng: RngFn,
  extras?: { spiceTip?: number; perfectSugarcane?: boolean },
): GameEvent[] {
  const events: GameEvent[] = [];
  state.combo += 1;
  if (state.combo > state.bestCombo) state.bestCombo = state.combo;
  const mult = getComboMultiplier(state.combo);
  const basePrice = getCustomerTotalOrderPrice(front.order);

  const rushedBonus = front.customerType === 'rushed' && front.patience >= 0.5 ? RUSHED_SPEED_TIP : 0;
  const speedTip = rushedBonus > 0 ? rushedBonus : front.patience > 0.6 ? 2 : 0;
  const comboTip = mult >= 3 ? Math.min(5, mult - 1) : 0;
  const spiceTip = extras?.spiceTip ?? 0;
  const sugarcaneTip = extras?.perfectSugarcane ? SUGARCANE_PERFECT_TIP : 0;

  const hypeActive = state.hypeTimer > 0;
  const feverActive = state.feverTimer > 0;
  const rawEarned = basePrice + speedTip + comboTip + spiceTip + sugarcaneTip;
  let earned = rawEarned;
  if (hypeActive) earned *= 2;
  if (feverActive) earned *= 2;

  // Farida's Rival Cart "-20% Price Discount" toggle
  if (state.communityToggles.farida && state.rivalCart.active && state.rivalCart.discountActive) {
    earned = Math.max(1, Math.round(earned * 0.8));
  }

  const list = getOrderSandwiches(front.order, true);
  const servedItems = list.filter((s) => !s.isHawawshi).map((s) => s.item);

  // Yassin's Dine-and-Dash Runner event: strictly bypassed when OFF, exact 10% (rng() < 0.10) when ON!
  const canBolt =
    state.communityToggles.yassin &&
    state.tutorialStep === 'none' &&
    !state.runner &&
    state.servedCount >= 2 &&
    state.hypeTimer <= 0 &&
    state.feverTimer <= 0 &&
    front.customerType === 'normal' &&
    rng() < 0.10;

  if (canBolt) {
    const hasFriendlyDog = state.strayDogs.some((d) => d.friendly);
    state.runner = {
      active: true,
      orderValue: earned,
      progress: 0,
      caught: false,
      escaped: false,
      slowedByDog: hasFriendlyDog,
      appearance: { ...front.appearance },
    };
    state.servedCount += 1;
    state.sandwichesServed += list.length;
    advanceQueue(state, 'leaving_annoyed', rng);
    events.push({
      type: 'runner_bolt',
      amount: earned,
      message: 'هرب من غير ما يدفع! الحقوه بـ عزيزة! 🏃‍♂️💨',
      station: 'aziza_stick',
    });
    if (hasFriendlyDog) {
      events.push({
        type: 'dog_bark_runner',
        message: 'الكلب البلدي نبح عليه وبطّأه! 🐕⚡',
        station: 'stray_dog',
      });
    }
    return events;
  }

  state.dayEarnings += earned;
  state.tipsEarned += speedTip + comboTip + spiceTip + sugarcaneTip;
  state.servedCount += 1;
  state.sandwichesServed += list.length;
  state.perfectCount += 1;

  // Farida's live Rating Signboard & Reviews
  const reviewEv = recordCustomerReview(
    state,
    front.patience >= 0.45 ? 5 : 4,
    front.patience >= 0.45 ? 'fast' : 'good',
    rng,
  );
  if (reviewEv) events.push(reviewEv);

  // Beat Farida's Rival Cart via fast high-combo service (combo >= 4)!
  if (state.communityToggles.farida && state.rivalCart.active && state.combo >= 4) {
    state.rivalCart.active = false;
    state.rivalCart.discountActive = false;
    state.rivalCart.beaten = true;
    events.push({
      type: 'rival_beat',
      message: 'كسّحت العربية المنافسة بالكومبو والسرعة! الزباين رجعتلك! 🏆🔥',
      station: 'rating_board',
    });
  }

  // Fever Streak tracking (5 consecutive perfect serves -> 12s Fever Mode!)
  if (state.feverTimer <= 0) {
    state.feverStreak += 1;
    if (state.feverStreak >= FEVER_STREAK_REQUIRED) {
      state.feverStreak = 0;
      state.feverTimer = FEVER_DURATION;
      events.push({
        type: 'fever_start',
        amount: FEVER_DURATION,
        message: '🔥 الشغل نار! x2 سرعة وفلوس',
        station: 'customer',
      });
    }
  }

  const wasBlogger = front.customerType === 'blogger';
  advanceQueue(state, 'leaving_happy', rng);

  events.unshift({
    type: 'serve_perfect',
    amount: earned,
    combo: state.combo,
    speedBonus: rushedBonus,
    spiceTip,
    hypeMultiplied: hypeActive,
    feverMultiplied: feverActive,
    item: front.order.item,
    servedItems,
    wasBlogger,
    perfectSugarcane: extras?.perfectSugarcane,
    station: 'customer',
  });

  // Adam 3omar's Egyptian customer dialogue on fast/spicy perfect serves!
  if (state.communityToggles.adam3omar) {
    if (spiceTip > 0) {
      events.push({
        type: 'customer_quote',
        quoteTone: 'spicy',
        customerId: front.id,
        message: pickCustomerQuote('spicy', rng),
        station: 'customer',
      });
    } else if (front.patience >= 0.42) {
      events.push({
        type: 'customer_quote',
        quoteTone: 'happy',
        customerId: front.id,
        message: pickCustomerQuote('happy', rng),
        station: 'customer',
      });
    }
  }

  if (wasBlogger) {
    state.hypeTimer = BLOGGER_HYPE_DURATION;
    events.push({
      type: 'blogger_hype',
      amount: BLOGGER_HYPE_DURATION,
      message: 'x2 فلوس (دعاية الفود بلوجر 🔥)',
      station: 'customer',
    });
  }

  return events;
}

export function serveCustomer(state: GameState, rng: RngFn = Math.random): GameEvent[] {
  if (state.phase !== 'playing') return [];
  const front = state.queue[0];
  if (!front || front.status !== 'waiting') {
    return [{ type: 'hint', message: 'استنى الزبون يوصل!', station: 'customer' }];
  }
  if (state.sandwich.tahinaDrawing) {
    return [{ type: 'hint', message: 'اسحب صباعك لرش الطحينة!', station: 'tahina' }];
  }
  if (state.sandwich.chiliShaking) {
    return [{ type: 'hint', message: 'هزّ علبة الشطة فوق الساندوتش! 🌶️', station: 'chili_jar' }];
  }

  const order: CustomerOrder = front.order;

  // Auto-pick sliced hawawshi if hands are empty
  if (!state.sandwich.bread && !state.sandwich.isHawawshi && state.hawawshi.phase === 'sliced') {
    state.sandwich = { ...createEmptySandwich(), bread: 'baladi', item: 'kebda', isHawawshi: true };
    state.hawawshi = createEmptyHawawshi();
  }

  const hasReadySandwich = isSandwichReadyToServe(state.sandwich);
  if (state.pickleBag === 'filled') {
    state.pickleBag = 'tied';
  }
  const canDeliverPickles =
    state.pickleBag === 'tied' && order.wantsPickles && !front.picklesDelivered;
  const hasReadyDrink = state.drinkPrep.readyToServe && state.drinkPrep.activeDrink !== null;
  const needsDrink = Boolean(order.drink) && !front.drinkDelivered;
  const canDeliverDrink = hasReadyDrink && needsDrink && state.drinkPrep.activeDrink === order.drink;

  const sandwichesList = getOrderSandwiches(order, front.sandwichDelivered);
  const needsSandwich = sandwichesList.some((s) => !s.delivered);

  // Case 1: Player holds a ready drink and customer wants that exact drink
  if (canDeliverDrink && (!hasReadySandwich || !needsSandwich)) {
    const perfectSugarcane =
      state.drinkPrep.activeDrink === 'sugarcane' && state.drinkPrep.perfectPour;
    const drinkName = DRINK_NAMES[state.drinkPrep.activeDrink!];
    state.drinkPrep = createEmptyDrinkPrep();
    front.drinkDelivered = true;
    front.patience = Math.min(1, front.patience + 0.22);

    const allDone = !needsSandwich && (!order.wantsPickles || front.picklesDelivered);
    if (allDone) {
      return completeCustomerOrder(state, front, rng, { perfectSugarcane });
    }
    return [
      {
        type: 'deliver_part',
        part: 'drink',
        perfectSugarcane,
        message: `تم تسليم ${drinkName} ✓`,
        station: 'customer',
      },
    ];
  }

  // Wrong drink held when trying to serve drink
  if (hasReadyDrink && !hasReadySandwich && !canDeliverPickles) {
    if (!order.drink || state.drinkPrep.activeDrink !== order.drink) {
      if (front.customerType === 'picky') {
        state.drinkPrep = createEmptyDrinkPrep();
        state.combo = 0;
        state.feverStreak = 0;
        state.wrongCount += 1;
        advanceQueue(state, 'leaving_annoyed', rng);
        return [
          {
            type: 'serve_wrong',
            amount: 0,
            message: 'مش ده المشروب اللي طلبته! 🧐',
            station: 'customer',
          },
          ...loseHeart(state, 'الزبون الغتت زعل! 💔'),
        ];
      }
      return [
        {
          type: 'hint',
          message: order.drink
            ? `الزبون طالب ${DRINK_NAMES[order.drink]}!`
            : 'الزبون مش طالب مشروبات!',
          station: 'customer',
        },
      ];
    }
  }

  // Case 2: Nothing ready to deliver (or unwanted pickles)
  if (!hasReadySandwich && !canDeliverPickles && !canDeliverDrink) {
    if (state.drinkPrep.activeDrink === 'pepsi' && !state.drinkPrep.pepsiUncapped) {
      return [{ type: 'hint', message: 'اسحب لفوق على غطاء البيبسي عشان تفتحه! 🥤', station: 'drink_pepsi' }];
    }
    if (state.pickleBag === 'tied' && !order.wantsPickles) {
      if (front.customerType === 'picky') {
        state.pickleBag = 'none';
        state.combo = 0;
        state.feverStreak = 0;
        state.wrongCount += 1;
        advanceQueue(state, 'leaving_annoyed', rng);
        return [
          {
            type: 'serve_wrong',
            amount: 0,
            message: 'أنا ما طلبتش مخلل! 🧐',
            station: 'customer',
          },
          ...loseHeart(state, 'الزبون الغتت زعل! 💔'),
        ];
      }
      return [{ type: 'hint', message: 'الزبون ده مش طالب مخلل!', station: 'customer' }];
    }
    if (state.sandwich.bread && state.sandwich.item) {
      const cfg = MENU_CONFIG[state.sandwich.item];
      if (state.sandwich.scoops < cfg.requiredScoops) {
        return [{ type: 'hint', message: 'محتاج مغرفة كمان!', station: state.sandwich.item }];
      }
      if (cfg.requiresVeggies && (!state.sandwich.hasLettuce || !state.sandwich.hasTomato)) {
        return [
          {
            type: 'hint',
            message: 'ناقص الخس والطماطم!',
            station: !state.sandwich.hasLettuce ? 'lettuce' : 'tomato',
          },
        ];
      }
    }
    if (!needsSandwich && order.wantsPickles && !front.picklesDelivered) {
      return [{ type: 'hint', message: 'ناقص كيس المخلل!', station: 'pickle_bags' }];
    }
    if (!needsSandwich && needsDrink && order.drink) {
      return [
        {
          type: 'hint',
          message: `ناقص ${DRINK_NAMES[order.drink]}!`,
          station: isCoffeeDrink(order.drink) ? 'coffee_station' : 'drinks_cooler',
        },
      ];
    }
    return [{ type: 'hint', message: 'حضّر الطلب الأول!', station: 'bread_fino' }];
  }

  const events: GameEvent[] = [];

  // Case 3: Deliver Pickles bag first when appropriate
  if (canDeliverPickles && (!hasReadySandwich || !needsSandwich)) {
    state.pickleBag = 'none';
    front.picklesDelivered = true;
    front.patience = Math.min(1, front.patience + 0.25);

    if (!needsSandwich && !needsDrink) {
      events.push(...completeCustomerOrder(state, front, rng));
      if (state.tutorialStep !== 'none') {
        state.tutorialStep = 'none';
        events.push({
          type: 'tutorial_complete',
          message: 'عاش يا معلم! يلا ابدأ الشغل 🔥',
        });
      }
    } else {
      events.push({
        type: 'deliver_part',
        part: 'pickles',
        message: 'تم تسليم المخلل ✓',
        station: 'customer',
      });
    }
    return events;
  }

  // Case 4: Deliver Sandwich / Hawawshi
  if (hasReadySandwich && needsSandwich) {
    const matchIdx = findMatchingPendingSandwichIndex(state.sandwich, front);
    const heldBread = state.sandwich.bread;
    const heldItem = state.sandwich.item;
    const heldTahina = state.sandwich.hasTahina;
    const heldChili = state.sandwich.hasChili;
    const heldHawawshi = state.sandwich.isHawawshi;

    state.sandwich = createEmptySandwich();

    if (matchIdx >= 0) {
      if (order.sandwiches && order.sandwiches.length > 0) {
        order.sandwiches[matchIdx].delivered = true;
        front.sandwichDelivered = order.sandwiches.every((s) => s.delivered);
      } else {
        front.sandwichDelivered = true;
      }
      front.patience = Math.min(1, front.patience + 0.25);

      const spicyBonus = heldChili ? SPICE_TIP : 0;
      if (heldChili) {
        state.spicyReactionTimer = 2.6;
        state.spicyReactionCustomerId = front.id;
        events.push({
          type: 'spicy_reaction',
          spiceTip: SPICE_TIP,
          message: 'نار يا معلم! 🔥🌶️ +5 ج.م',
          station: 'customer',
        });
      }

      if (canDeliverPickles) {
        state.pickleBag = 'none';
        front.picklesDelivered = true;
      }

      let perfectSugarcane = false;
      if (canDeliverDrink) {
        perfectSugarcane =
          state.drinkPrep.activeDrink === 'sugarcane' && state.drinkPrep.perfectPour;
        state.drinkPrep = createEmptyDrinkPrep();
        front.drinkDelivered = true;
      }

      const remainingSandwiches = getOrderSandwiches(order, front.sandwichDelivered).filter(
        (s) => !s.delivered,
      ).length;
      const allDone =
        remainingSandwiches === 0 &&
        (!order.wantsPickles || front.picklesDelivered) &&
        (!order.drink || front.drinkDelivered);

      if (allDone) {
        events.push(
          ...completeCustomerOrder(state, front, rng, {
            spiceTip: spicyBonus,
            perfectSugarcane,
          }),
        );
        if (state.tutorialStep !== 'none') {
          state.tutorialStep = 'none';
          events.push({
            type: 'tutorial_complete',
            message: 'عاش يا معلم! يلا ابدأ الشغل 🔥',
          });
        }
      } else {
        if (state.tutorialStep === 'serve_sandwich') {
          state.tutorialStep = 'tap_pickle_bags';
        }
        let remMsg = 'تم تسليم الساندوتش ✓';
        if (remainingSandwiches > 0) {
          remMsg = `تم تسليم ساندوتش ✓ — باقي ${remainingSandwiches}!`;
        } else if (order.wantsPickles && !front.picklesDelivered) {
          remMsg = 'تم تسليم الساندوتش ✓ — ناقص المخلل!';
        } else if (order.drink && !front.drinkDelivered) {
          remMsg = `تم تسليم الساندوتش ✓ — ناقص ${DRINK_NAMES[order.drink]}!`;
        }
        events.push({
          type: 'deliver_part',
          part: 'sandwich',
          message: remMsg,
          station: 'customer',
        });
      }
      return events;
    }

    // Wrong sandwich delivered
    const firstPending = sandwichesList.find((s) => !s.delivered) ?? sandwichesList[0];
    const itemMatches = !heldHawawshi && !firstPending.isHawawshi && heldItem === firstPending.item;
    const breadMatches = heldBread === firstPending.bread;
    const tahinaMatches = heldTahina === firstPending.wantsTahina;
    const chiliMatches = Boolean(heldChili) === Boolean(firstPending.wantsChili);

    const isStrictCustomer =
      front.customerType === 'picky' || front.customerType === 'blogger';

    const basePrice = getOrderPrice(
      firstPending.item,
      firstPending.bread,
      false,
      Boolean(firstPending.isHawawshi),
    );
    const partialPay = !isStrictCustomer && itemMatches ? Math.round(basePrice * 0.4) : 0;
    state.dayEarnings += partialPay;
    state.combo = 0;
    state.feverStreak = 0;
    if (partialPay > 0) state.servedCount += 1;
    state.wrongCount += 1;
    const lostType = front.customerType;
    advanceQueue(state, 'leaving_annoyed', rng);

    let reason = 'مش ده اللي طلبته!';
    if (lostType === 'picky') {
      reason = 'الزبون الغتت رفض الطلب كله! 🧐';
    } else if (lostType === 'blogger') {
      reason = 'البلوجر صوّر الغلطة ومشي زعلان! 📸';
    } else if (firstPending.isHawawshi && !heldHawawshi) {
      reason = 'قولتلك عايز حواوشي! 🫓';
    } else if (itemMatches && !breadMatches) {
      reason = `قولتلك عيش ${BREAD_NAMES[firstPending.bread]}!`;
    } else if (itemMatches && !tahinaMatches) {
      reason = firstPending.wantsTahina ? 'فين الطحينة يا أسطى؟' : 'قولتلك بدون طحينة!';
    } else if (itemMatches && !chiliMatches) {
      reason = firstPending.wantsChili ? 'فين الشطة النار؟ 🌶️' : 'إيه الشطة دي! قولتلك بارد!';
    }

    const wrongEvents: GameEvent[] = [
      {
        type: 'serve_wrong',
        amount: partialPay,
        message: reason,
        station: 'customer',
      },
      ...(state.communityToggles.adam3omar
        ? [
            {
              type: 'customer_quote' as const,
              quoteTone: 'angry' as const,
              customerId: front.id,
              message: reason,
              station: 'customer' as const,
            },
          ]
        : []),
    ];

    const wrongReview = recordCustomerReview(state, 1, 'wrong', rng);
    if (wrongReview) wrongEvents.push(wrongReview);

    if (isStrictCustomer) {
      wrongEvents.push(
        ...loseHeart(
          state,
          lostType === 'blogger' ? 'دعاية سلبية من الفود بلوجر! 💔' : 'الزبون الغتت ضيّع قلب! 💔',
        ),
      );
    }

    return wrongEvents;
  }

  return [{ type: 'hint', message: 'ناقص كيس المخلل!', station: 'pickle_bags' }];
}

export function stepGameSimulation(
  state: GameState,
  rawDt: number,
  rng: RngFn = Math.random,
): GameEvent[] {
  if (state.phase !== 'playing') return [];
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const events: GameEvent[] = [];

  const inTutorial = state.tutorialStep !== 'none';
  const waitingForNightLights = state.isNightShift && !state.nightLightsOn;

  // Cooler door auto-closes gently after ~5s
  if (state.coolerDoorTimer > 0) {
    state.coolerDoorTimer = Math.max(0, state.coolerDoorTimer - dt);
  }

  if (state.spicyReactionTimer > 0) {
    state.spicyReactionTimer = Math.max(0, state.spicyReactionTimer - dt);
    if (state.spicyReactionTimer === 0) {
      state.spicyReactionCustomerId = null;
    }
  }

  if (state.assistantBusyTimer > 0) {
    state.assistantBusyTimer = Math.max(0, state.assistantBusyTimer - dt);
  }

  // Active drink pouring tick
  if (state.drinkPrep.pouring) {
    events.push(...stepDrinkPour(state, dt));
  }

  // Waiter tips (Venue Tier 3)
  if (!inTutorial && VENUE_UPGRADES[state.venueTier]?.hasWaiter) {
    state.waiterTipTimer -= dt;
    if (state.waiterTipTimer <= 0) {
      state.waiterTipTimer = WAITER_TIP_INTERVAL;
      const tipAmount =
        state.hypeTimer > 0 || state.feverTimer > 0 ? WAITER_TIP_AMOUNT * 2 : WAITER_TIP_AMOUNT;
      state.dayEarnings += tipAmount;
      state.waiterTips += tipAmount;
      events.push({
        type: 'waiter_tip',
        amount: tipAmount,
        hypeMultiplied: state.hypeTimer > 0,
      });
    }
  }

  // Pause shift timer & customer stress while waiting for Day 1 tutorial OR Night Shift light switch
  if (!inTutorial && !waitingForNightLights) {
    state.elapsedShiftSeconds += dt;

    if (!state.endlessMode) {
      state.timeRemaining = Math.max(0, state.timeRemaining - dt);
      if (state.timeRemaining <= 0) {
        state.phase = 'day_end';
        state.summary = createDaySummary(state, false);
        events.push({ type: 'day_end' });
        return events;
      }
    }

    events.push(...stepWeatherCycle(state, dt));

    if (state.hypeTimer > 0) {
      state.hypeTimer = Math.max(0, state.hypeTimer - dt);
    }

    if (state.feverTimer > 0) {
      state.feverTimer = Math.max(0, state.feverTimer - dt);
      if (state.feverTimer <= 0) {
        events.push({ type: 'fever_end', message: 'هدّي شوية — خلصت موجة الشغل النار!' });
      }
    }

    if (state.powerOutageTimer > 0) {
      state.powerOutageTimer = Math.max(0, state.powerOutageTimer - dt);
      if (state.powerOutageTimer <= 0) {
        events.push({
          type: 'power_outage_end',
          message: 'النور رجع تاني! 💡',
        });
      }
    }

    // Rush Hour (final 25s on Day 3+ OR after 45s in Endless Mode)
    if (
      !state.rushHourActive &&
      ((!state.endlessMode && state.day >= 3 && state.timeRemaining <= RUSH_HOUR_TRIGGER_SECONDS) ||
        (state.endlessMode && state.elapsedShiftSeconds >= 45))
    ) {
      state.rushHourActive = true;
      events.push({
        type: 'rush_hour_start',
        message: '🔥 ساعة الذروة! الزباين زادت!',
      });
    }

    // Swatting Flies Event (Day 2+ or Endless; escalates across Days 30–100)
    const maxFlies = state.day >= 30 || state.endlessMode ? 3 : 2;
    if ((state.day >= 2 || state.endlessMode) && state.flies.length < maxFlies && !state.raid.active) {
      state.flySpawnTimer -= dt;
      if (state.flySpawnTimer <= 0) {
        const dayFactor = Math.max(0, Math.min(1, (state.day - 1) / (MAX_DAYS - 1)));
        const count =
          state.day >= 50
            ? rng() < 0.45
              ? 3
              : 2
            : state.day >= 8 || state.endlessMode
              ? rng() < 0.45 + dayFactor * 0.3
                ? 2
                : 1
              : 1;
        for (let f = 0; f < count && state.flies.length < maxFlies; f += 1) {
          state.flies.push({
            id: state.nextFlyId++,
            target: f % 2 === 0 ? 'bread' : 'griddle',
            phase: rng() * Math.PI * 2,
          });
        }
        const flyMin = Math.max(9, 22 - dayFactor * 13);
        const flySpread = Math.max(5, 14 - dayFactor * 9);
        state.flySpawnTimer = flyMin + rng() * flySpread;
        events.push({
          type: 'fly_spawn',
          message: 'هشّ الدبان بسرعة! اسحب صباعك عليه 🪰',
        });
      }
    }

    // 1) Farida — Rival Kebda Cart (Day 10+ or Endless after 35s)
    if (
      state.communityToggles.farida &&
      !state.rivalCart.triggeredToday &&
      !state.rivalCart.active &&
      !state.rivalCart.beaten &&
      ((!state.endlessMode && state.day >= 10 && state.elapsedShiftSeconds >= 10) ||
        (state.endlessMode && state.elapsedShiftSeconds >= 35))
    ) {
      state.rivalCart.active = true;
      state.rivalCart.triggeredToday = true;
      state.rivalCart.commentCooldown = 7;
      events.push({
        type: 'rival_start',
        message: 'عربية كبدة منافسة فتحت قدامك وأسعارها أرخص! 🚨',
        station: 'rating_board',
      });
    }

    if (state.communityToggles.farida && state.rivalCart.active && !state.rivalCart.discountActive) {
      state.rivalCart.commentCooldown -= dt;
      if (state.rivalCart.commentCooldown <= 0) {
        state.rivalCart.commentCooldown = 12 + rng() * 6;
        events.push({
          type: 'customer_quote',
          quoteTone: 'slow',
          message: 'رخص الأسعار شوية، العربية اللي قدامك أرخص!',
          station: 'customer',
        });
      }
    }

    // 2) Adam Ayman — Tax Collector Adam every 5 days (Days 5, 10, 15...)
    if (
      state.communityToggles.adam &&
      !state.endlessMode &&
      state.day >= 5 &&
      state.day % 5 === 0 &&
      !state.taxCollector.active &&
      !state.taxCollector.resolvedToday &&
      state.elapsedShiftSeconds >= 14
    ) {
      const fee = getTaxFeeForDay(state.day);
      state.taxCollector = {
        active: true,
        fee,
        resolvedToday: false,
        treated: false,
        arrivalProgress: 0,
        leaving: false,
      };
      events.push({
        type: 'adam_arrive',
        amount: fee,
        message: 'مساء الفل، محصل الضرايب آدم معاكم.. هات اللي عليك!',
        station: 'tax_adam',
      });
    }

    if (state.taxCollector.active) {
      if (state.taxCollector.leaving) {
        state.taxCollector.arrivalProgress = Math.max(0, state.taxCollector.arrivalProgress - dt * 1.6);
        if (state.taxCollector.arrivalProgress <= 0) {
          state.taxCollector.active = false;
          state.taxCollector.leaving = false;
        }
      } else {
        state.taxCollector.arrivalProgress = Math.min(1, state.taxCollector.arrivalProgress + dt * 1.4);
      }
    }

    // 3) Adam Ayman — Stray Dogs (auto-spawn Day 2+ or Endless; always tick active dogs if toggle is ON)
    if (!state.communityToggles.adam) {
      if (state.strayDogs.length > 0) {
        state.strayDogs = [];
      }
    } else if (state.strayDogs.length > 0) {
      for (const dog of state.strayDogs) {
        dog.lifeTimer -= dt;
        if (!dog.friendly) {
          dog.barkTimer -= dt;
          if (dog.barkTimer <= 0) {
            dog.barkTimer = 4.2 + rng() * 2.5;
          }
        }
      }
      state.strayDogs = state.strayDogs.filter((d) => d.lifeTimer > 0);
    } else if (state.day >= 2 || state.endlessMode) {
      state.dogSpawnTimer -= dt;
      if (state.dogSpawnTimer <= 0) {
        const dogCount = state.day >= 6 || state.endlessMode ? (rng() < 0.45 ? 2 : 1) : 1;
        for (let i = 0; i < dogCount; i += 1) {
          state.strayDogs.push({
            id: state.nextDogId++,
            x: i === 0 ? -0.92 : 0.96,
            z: -2.25 - i * 0.28,
            facing: i === 0 ? 0.35 : -0.35,
            friendly: false,
            barkTimer: 2.5 + rng() * 2.5,
            lifeTimer: 32,
          });
        }
        state.dogSpawnTimer = 28 + rng() * 14;
        events.push({
          type: 'dog_spawn',
          message: 'كلاب بلدي جت عند العربية! ارميلهم بواقي كبدة 🐕🍖',
          station: 'stray_dog',
        });
      }
    }

    // 4) Yassin — Dine-and-Dash Runner escape progression
    if (state.runner && state.runner.active) {
      const escapeDuration = state.runner.slowedByDog ? 13.5 : 7.5;
      state.runner.progress = Math.min(1, state.runner.progress + dt / escapeDuration);
      if (state.runner.progress >= 1) {
        const lost = state.runner.orderValue;
        state.runner.active = false;
        state.runner.escaped = true;
        state.runner = null;
        events.push({
          type: 'runner_escaped',
          amount: lost,
          message: `الزبون هرب بـ ${lost} ج.م! كان لازم تلحقه بعزيزة 🏃‍♂️💨`,
          station: 'aziza_stick',
        });
      }
    }

    // Municipality Raid countdown
    if (state.raid.active) {
      state.raid.timer = Math.max(0, state.raid.timer - dt);
      if (state.raid.timer <= 0) {
        const wasCovered = state.raid.covered;
        state.raid = createEmptyRaid();
        if (wasCovered) {
          events.push({
            type: 'raid_pass',
            message: 'عدّت على خير! عربية البلدية مشيت 😅',
          });
        } else {
          state.dayEarnings = Math.max(0, state.dayEarnings - RAID_FINE);
          events.push({
            type: 'raid_fine',
            amount: RAID_FINE,
            message: `البلدية خالفتك! -${RAID_FINE} ج.م 🚨`,
          });
        }
      }
    }

    // Restaurant Delivery countdown
    if (state.delivery.phase === 'packing' || state.delivery.phase === 'sealed') {
      state.delivery.timer = Math.max(0, state.delivery.timer - dt);
      if (state.delivery.timer <= 0) {
        state.delivery = createEmptyDelivery();
        events.push({
          type: 'delivery_expired',
          message: 'أوردر الدليفري اتأخر واتلغى! 🛵',
        });
      }
    }

    // Scheduled Mid-Shift Street Events (never overlap)
    if (
      !state.gasOut &&
      state.powerOutageTimer <= 0 &&
      !state.raid.active &&
      state.refillHintItem === null
    ) {
      for (const scheduled of state.scheduledEvents) {
        if (!scheduled.triggered && state.timeRemaining <= scheduled.triggerAtRemaining) {
          scheduled.triggered = true;
          if (scheduled.kind === 'gas_out') {
            state.gasOut = true;
            state.gasTapsRemaining = GAS_TAPS_REQUIRED;
            state.assistantGasTimer = state.assistantHired ? ASSISTANT_GAS_DELAY : 0;
            events.push({
              type: 'gas_out',
              station: 'gas_cylinder',
              message: 'الأنبوبة خلصت! غيرها بسرعة ⛽',
            });
          } else if (scheduled.kind === 'power_outage') {
            state.powerOutageTimer = POWER_OUTAGE_DURATION;
            events.push({
              type: 'power_outage_start',
              amount: POWER_OUTAGE_DURATION,
              message: 'النور قطع! 💡',
            });
          } else if (scheduled.kind === 'municipality_raid' && state.venueTier <= 1) {
            state.raid = {
              active: true,
              timer: RAID_DURATION,
              duration: RAID_DURATION,
              coverProgress: 0,
              covered: false,
            };
            events.push({
              type: 'raid_start',
              station: 'raid_cover',
              message: 'البلدية جاية! غطّي الصاج بسرعة! 🚨',
            });
          } else if (
            scheduled.kind === 'delivery_call' &&
            state.venueTier >= 2 &&
            state.delivery.phase === 'none'
          ) {
            state.delivery = {
              ...createEmptyDelivery(),
              phase: 'ringing',
            };
            events.push({
              type: 'delivery_ring',
              station: 'delivery_phone',
              message: 'تليفون الدليفري بيرن! رد بسرعة ☎️🛵',
            });
          }
          break;
        }
      }
    }
  }

  // Hireable Assistant (تعيين صبي) auto-swaps empty gas cylinder after 1.5s!
  if (state.assistantHired && state.gasOut) {
    if (state.assistantGasTimer <= 0) {
      state.assistantGasTimer = ASSISTANT_GAS_DELAY;
    } else {
      state.assistantGasTimer = Math.max(0, state.assistantGasTimer - dt);
      if (state.assistantGasTimer <= 0) {
        state.gasOut = false;
        state.gasTapsRemaining = 0;
        state.assistantBusyTimer = 1.1;
        events.push({
          type: 'assistant_gas',
          station: 'gas_cylinder',
          message: 'الصبي غيّر الأنبوبة والنار ولعت! 👨‍🍳⛽',
        });
      }
    }
  }

  // Hawawshi Grill Press & Griddle cooking (2x faster during Fever, scaled by Weather!)
  const weatherMod = getWeatherModifiers(state.weather);
  const cookSpeedBonus = (state.feverTimer > 0 ? 2.0 : 1.0) * weatherMod.cookSpeedMultiplier;
  if (
    !state.gasOut &&
    !state.raid.covered &&
    (state.hawawshi.phase === 'cooking_side1' || state.hawawshi.phase === 'cooking_side2')
  ) {
    state.hawawshi.cookProgress += (dt * cookSpeedBonus) / HAWAWSHI_SIDE_SECONDS;
    if (state.hawawshi.cookProgress >= 1) {
      state.hawawshi.cookProgress = 0;
      if (state.hawawshi.phase === 'cooking_side1') {
        state.hawawshi.phase = 'ready_flip';
        events.push({
          type: 'hawawshi_ready_flip',
          station: 'hawawshi_press',
          message: 'اقلب الحواوشي بالعرض! 🔄🫓',
        });
      } else {
        state.hawawshi.phase = 'ready_slice';
        events.push({
          type: 'hawawshi_ready_slice',
          station: 'hawawshi_board',
          message: 'اسحب لتحت لتقطيع الحواوشي! 🔪🫓',
        });
      }
    }
  }

  // Griddle cooking & Day 2+ Burning countdown
  const cookDuration = getCookDuration(state.venueTier) / cookSpeedBonus;
  const canBurn =
    !inTutorial &&
    !waitingForNightLights &&
    (state.day >= 2 || state.endlessMode) &&
    !state.gasOut &&
    !state.raid.covered &&
    state.refillHintItem === null;

  for (const id of state.unlockedItems) {
    const slot = state.griddle[id];
    if (slot.phase === 'cooking' && !state.gasOut) {
      slot.cookProgress += dt / cookDuration;
      if (slot.cookProgress >= 1) {
        slot.cookProgress = 0;
        slot.phase = 'ready';
        slot.stock = slot.maxStock;
        slot.burnTimer = slot.burnDuration;
        slot.burnWarned = false;
        events.push({ type: 'batch_ready', item: id, station: id });
      }
    } else if (
      canBurn &&
      slot.phase === 'ready' &&
      slot.stock > 0 &&
      slot.burnDuration > 0
    ) {
      slot.burnTimer = Math.max(0, slot.burnTimer - dt);
      if (slot.burnTimer > 0 && slot.burnTimer <= BURN_WARNING_SECONDS && !slot.burnWarned) {
        if (state.assistantHired) {
          // Assistant automatically stirs any griddle slot entering burn warning!
          slot.burnTimer = slot.burnDuration;
          slot.burnWarned = false;
          state.assistantBusyTimer = 0.9;
          events.push({
            type: 'assistant_stir',
            item: id,
            station: id,
            message: `الصبي قلّب ${MENU_CONFIG[id].arabicName} قبل ما تتحرق! 👨‍🍳🔥`,
          });
        } else {
          slot.burnWarned = true;
          events.push({
            type: 'slot_burn_warning',
            item: id,
            station: id,
            message: `قلّب ${MENU_CONFIG[id].arabicName} قبل ما تتحرق! 🔥`,
          });
        }
      } else if (slot.burnTimer <= 0) {
        slot.phase = 'burnt';
        slot.burnWarned = false;
        state.burntCountToday += 1;
        state.feverStreak = 0;
        events.push({
          type: 'slot_burnt',
          item: id,
          station: id,
          message: `${MENU_CONFIG[id].arabicName} اتحرقت! 🔥`,
        });
      }
    }
  }

  if (state.departingCustomer) {
    state.departingCustomer.transitionProgress += dt / CUSTOMER_LEAVE_DURATION;
    if (state.departingCustomer.transitionProgress >= 1) {
      state.departingCustomer = null;
    }
  }

  // Progressive customer arrival timer (calm 1-by-1 gaps on Day 1 -> busy queues on Day 2+)
  if (!inTutorial && !waitingForNightLights) {
    const trafficCfg = getDayTrafficConfig(state.day, state.endlessMode);
    const effectiveMaxQueue = state.rushHourActive
      ? Math.min(QUEUE_SIZE, trafficCfg.maxQueueSize + 1)
      : trafficCfg.maxQueueSize;
    if (state.queue.length < effectiveMaxQueue) {
      if (state.customerSpawnTimer <= 0) {
        state.customerSpawnTimer = rollCustomerSpawnInterval(trafficCfg, rng);
      } else {
        const spawnSpeed = getTrafficSpeedMultiplier(state) * (state.rushHourActive ? 1.5 : 1);
        state.customerSpawnTimer -= dt * spawnSpeed;
        if (state.customerSpawnTimer <= 0) {
          spawnNextQueuedCustomer(state, rng);
          state.customerSpawnTimer =
            state.queue.length < effectiveMaxQueue
              ? rollCustomerSpawnInterval(trafficCfg, rng)
              : 0;
        }
      }
    } else {
      state.customerSpawnTimer = 0;
    }
  }

  const front = state.queue[0];
  if (front) {
    if (front.status === 'entering') {
      const baseEnterDuration = state.rushHourActive ? 0.24 : 0.42;
      const trafficMult = getTrafficSpeedMultiplier(state);
      const enterDuration = baseEnterDuration / trafficMult;
      front.transitionProgress += dt / enterDuration;
      if (front.transitionProgress >= 1) {
        front.transitionProgress = 1;
        front.status = 'waiting';
      }
    } else if (front.status === 'waiting') {
      // Adam 3omar: Emit varied ordering dialogue once when customer steps up to counter
      if (state.communityToggles.adam3omar && !front.orderingQuoted && !waitingForNightLights) {
        front.orderingQuoted = true;
        events.push({
          type: 'customer_quote',
          quoteTone: 'ordering',
          customerId: front.id,
          message: pickCustomerQuote('ordering', rng),
          station: 'customer',
        });
      }

      const freezePatience = inTutorial || waitingForNightLights || state.refillHintItem !== null;
      if (!freezePatience) {
        let drainMult = weatherMod.patienceDrainMultiplier;
        if (front.customerType === 'rushed') drainMult *= 2.0;
        if (state.rushHourActive) drainMult *= 1.25;
        // Buzzing flies drain customer patience 30% faster!
        if (state.flies.length > 0) drainMult *= 1.3;
        // Rival cart price pressure increases impatience unless player discounts
        if (state.communityToggles.farida && state.rivalCart.active && !state.rivalCart.discountActive) {
          drainMult *= 1.15;
        }
        // Stray dogs: barking unfed dogs annoy slightly; fed friendly dogs calm customers!
        if (state.communityToggles.adam && state.strayDogs.length > 0) {
          const hasUnfed = state.strayDogs.some((d) => !d.friendly);
          drainMult *= hasUnfed ? 1.12 : 0.88;
        }

        front.patience = Math.max(0, front.patience - (dt * drainMult) / front.patienceDuration);

        // Mid-patience impatient Egyptian quote (~52%)
        if (
          state.communityToggles.adam3omar &&
          !front.midPatienceQuoted &&
          front.patience > 0.28 &&
          front.patience <= 0.54
        ) {
          front.midPatienceQuoted = true;
          events.push({
            type: 'customer_quote',
            quoteTone: 'slow',
            customerId: front.id,
            message:
              state.flies.length > 0
                ? 'إيه الدبان ده يا أسطى! 🪰'
                : pickCustomerQuote('slow', rng),
            station: 'customer',
          });
        }

        // Low-patience angry/scolding Egyptian quote (ردح خفيف) once when crossing below 26%
        if (!front.lowPatienceQuoted && front.patience > 0 && front.patience <= 0.26) {
          front.lowPatienceQuoted = true;
          if (state.communityToggles.adam3omar) {
            events.push({
              type: 'customer_quote',
              quoteTone: 'angry',
              customerId: front.id,
              message:
                state.flies.length > 0
                  ? 'إيه الدبان ده يا أسطى! 🪰'
                  : state.communityToggles.farida &&
                      state.rivalCart.active &&
                      !state.rivalCart.discountActive
                    ? 'رخص الأسعار شوية، العربية اللي قدامك أرخص!'
                    : pickCustomerQuote('angry', rng),
              station: 'customer',
            });
          }
        }

        if (front.patience <= 0) {
          state.combo = 0;
          state.feverStreak = 0;
          state.missedCount += 1;
          const timedOutType = front.customerType;
          advanceQueue(state, 'leaving_annoyed', rng);
          const slowReview = recordCustomerReview(state, 2, 'slow', rng);
          if (slowReview) events.push(slowReview);
          events.push({
            type: 'customer_timeout',
            message:
              timedOutType === 'blogger'
                ? 'الفود بلوجر مشي زعلان! 📸'
                : 'الزبون زهق ومشي!',
            station: 'customer',
          });
          events.push(
            ...loseHeart(
              state,
              timedOutType === 'blogger'
                ? 'الفود بلوجر مشي زعلان! 💔'
                : 'الزبون مشي زعلان! 💔',
            ),
          );
          if (state.hearts <= 0) {
            return events;
          }
        }
      }
    }
  }

  return events;
}

export function toggleRivalDiscount(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (!state.communityToggles.farida || !state.rivalCart.active) return [];
  state.rivalCart.discountActive = !state.rivalCart.discountActive;
  return [
    {
      type: 'discount_toggle',
      message: state.rivalCart.discountActive
        ? 'تم تخفيض الأسعار (-20%)! الزباين هديت ورجعتلك 📉🔥'
        : 'تم إلغاء التخفيض — رجعت للأسعار الأصلية 💰',
      station: 'rating_board',
    },
  ];
}

export function payTaxCollector(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (!state.taxCollector.active || state.taxCollector.leaving) return [];
  const fee = state.taxCollector.fee;
  state.dayEarnings = Math.max(0, state.dayEarnings - fee);
  state.taxCollector.resolvedToday = true;
  state.taxCollector.treated = false;
  state.taxCollector.leaving = true;
  return [
    {
      type: 'adam_pay',
      amount: fee,
      message: `دفعت ضريبة آدم (${fee} ج.م) ومشي مبسوط! 📋💸`,
      station: 'tax_adam',
    },
  ];
}

export function treatTaxCollector(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (!state.taxCollector.active || state.taxCollector.leaving) return [];
  // If player is holding a kebda sandwich, serve it; otherwise hand him a complimentary kebda sandwich
  if (state.sandwich.bread && state.sandwich.item === 'kebda' && state.sandwich.scoops >= 1) {
    state.sandwich = createEmptySandwich();
  } else if (state.griddle.kebda.phase === 'ready' && state.griddle.kebda.stock > 0) {
    state.griddle.kebda.stock = Math.max(0, state.griddle.kebda.stock - 1);
    if (state.griddle.kebda.stock === 0) {
      state.griddle.kebda.phase = 'empty';
      state.griddle.kebda.burnTimer = 0;
      state.griddle.kebda.burnWarned = false;
    }
  }
  state.taxCollector.resolvedToday = true;
  state.taxCollector.treated = true;
  state.taxCollector.leaving = true;
  return [
    {
      type: 'adam_treat',
      message: 'آدم اتبسط من ساندوتش الكبدة ولغى الضريبة! 🥖😄',
      station: 'tax_adam',
    },
  ];
}

export function feedStrayDogs(state: GameState): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (!state.communityToggles.adam || state.strayDogs.length === 0) return [];
  const hadUnfed = state.strayDogs.some((d) => !d.friendly);
  if (!hadUnfed) {
    return [
      {
        type: 'hint',
        message: 'الكلاب شبعانة ومبسوطة وبتحرس العربية! 🐕💛',
        station: 'stray_dog',
      },
    ];
  }
  for (const dog of state.strayDogs) {
    dog.friendly = true;
    dog.lifeTimer = Math.max(dog.lifeTimer, 36);
  }
  // Friendly dogs cheer up the waiting customer!
  const front = state.queue[0];
  if (front && front.status === 'waiting') {
    front.patience = Math.min(1, front.patience + 0.16);
  }
  if (state.runner && state.runner.active && !state.runner.slowedByDog) {
    state.runner.slowedByDog = true;
  }
  return [
    {
      type: 'dog_feed',
      message: 'رميتلهم بواقي كبدة! الكلاب بقت صحابك وهتحمي العربية 🐕🍖',
      station: 'stray_dog',
    },
  ];
}

export function useAzizaStick(state: GameState, rng: RngFn = Math.random): GameEvent[] {
  if (state.phase !== 'playing') return [];
  if (!state.communityToggles.yassin) return [];
  if (!state.runner || !state.runner.active) {
    return [
      {
        type: 'aziza_throw',
        message: 'عزيزة جاهزة! استنى أي زبون يحاول يهرب 🏏',
        station: 'aziza_stick',
      },
    ];
  }
  const multiplier = 1.5 + rng() * 0.5; // 1.5x to 2.0x recovery
  const recovered = Math.max(state.runner.orderValue + 5, Math.round(state.runner.orderValue * multiplier));
  state.dayEarnings += recovered;
  state.perfectCount += 1;
  state.runner.active = false;
  state.runner.caught = true;
  state.runner = null;
  return [
    {
      type: 'aziza_hit',
      amount: recovered,
      message: `خلاص يا معلم توبة! 💸 (+${recovered} ج.م)`,
      station: 'aziza_stick',
    },
  ];
}

export type CommunityTestScenario = 'all' | 'rival' | 'adam' | 'dogs' | 'runner';

export function applyCommunityTestScenario(
  state: GameState,
  scenario: CommunityTestScenario,
  rng: RngFn = Math.random,
): GameEvent[] {
  const events: GameEvent[] = [];
  if (scenario === 'rival' || scenario === 'all') {
    state.communityToggles.farida = true;
    state.rivalCart = {
      active: true,
      discountActive: false,
      beaten: false,
      triggeredToday: true,
      commentCooldown: 10,
    };
    events.push({
      type: 'rival_start',
      message: 'عربية كبدة منافسة فتحت قدامك وأسعارها أرخص! 🚨',
      station: 'rating_board',
    });
  }
  if (scenario === 'adam' || scenario === 'all') {
    state.communityToggles.adam = true;
    const fee = getTaxFeeForDay(Math.max(5, state.day));
    state.taxCollector = {
      active: true,
      fee,
      resolvedToday: false,
      treated: false,
      arrivalProgress: 1,
      leaving: false,
    };
    events.push({
      type: 'adam_arrive',
      amount: fee,
      message: 'مساء الفل، محصل الضرايب آدم معاكم.. هات اللي عليك!',
      station: 'tax_adam',
    });
  }
  if (scenario === 'dogs' || scenario === 'all') {
    state.communityToggles.adam = true;
    state.strayDogs = [
      {
        id: state.nextDogId++,
        x: -0.92,
        z: -2.25,
        facing: 0.35,
        friendly: false,
        barkTimer: 3,
        lifeTimer: 60,
      },
      {
        id: state.nextDogId++,
        x: 0.96,
        z: -2.45,
        facing: -0.35,
        friendly: false,
        barkTimer: 4,
        lifeTimer: 60,
      },
    ];
    events.push({
      type: 'dog_spawn',
      message: 'كلاب بلدي جت عند العربية! ارميلهم بواقي كبدة 🐕🍖',
      station: 'stray_dog',
    });
  }
  if (scenario === 'runner' || scenario === 'all') {
    state.communityToggles.yassin = true;
    const sampleAppearance = state.queue[0]?.appearance ?? generateDiverseAppearance(rng, 999);
    state.runner = {
      active: true,
      orderValue: 30,
      progress: 0.25,
      caught: false,
      escaped: false,
      slowedByDog: false,
      appearance: { ...sampleAppearance },
    };
    events.push({
      type: 'runner_bolt',
      amount: 30,
      message: 'هرب من غير ما يدفع! الحقوه بـ عزيزة! 🏃‍♂️💨',
      station: 'aziza_stick',
    });
  }
  if (scenario === 'all') {
    state.communityToggles.soska = true;
    state.silentHustlerUnlocked = true;
  }
  return events;
}

export const MAX_TOTAL_STARS = MAX_DAYS * 3;

export function getTotalEarnedStars(progress: PlayerProgress): number {
  let total = 0;
  for (let d = 1; d <= MAX_DAYS; d += 1) {
    const s = Number(progress.dayStars[d] ?? 0);
    if (s > 0) total += Math.min(3, Math.floor(s));
  }
  return total;
}

export function applyDayCompletionToProgress(
  progress: PlayerProgress,
  summary: DaySummary,
): PlayerProgress {
  const nextMoney = progress.totalMoney + summary.dayEarnings;
  const nextStats = { ...progress.stats };

  const nextRating =
    typeof summary.cartRating === 'number' ? summary.cartRating : progress.cartRating;
  const nextReviews =
    Array.isArray(summary.recentReviews) && summary.recentReviews.length > 0
      ? summary.recentReviews.slice(0, 12)
      : progress.recentReviews;

  if (summary.isEndless) {
    return {
      ...progress,
      totalMoney: nextMoney,
      cartRating: nextRating,
      recentReviews: nextReviews,
      endlessHighScore: Math.max(progress.endlessHighScore, summary.sandwichesServed ?? summary.servedCount),
      endlessBestEarnings: Math.max(progress.endlessBestEarnings, summary.dayEarnings),
      stats: nextStats,
    };
  }

  if (summary.passed && (summary.burntCount ?? 0) === 0 && summary.day >= 2) {
    nextStats.zeroBurnDaysCompleted += 1;
  }
  if (summary.passed && summary.isNightShift) {
    nextStats.nightShiftsCompleted += 1;
  }

  const prevStars = progress.dayStars[summary.day] ?? 0;
  const nextStarsMap = { ...progress.dayStars };
  if (summary.stars > prevStars) {
    nextStarsMap[summary.day] = summary.stars as 1 | 2 | 3;
  }

  let highest = progress.highestUnlockedDay;
  if (summary.passed && summary.day < MAX_DAYS) {
    highest = Math.max(highest, summary.day + 1);
  }

  return {
    ...progress,
    totalMoney: nextMoney,
    highestUnlockedDay: highest,
    currentDay: highest,
    dayStars: nextStarsMap,
    cartRating: nextRating,
    recentReviews: nextReviews,
    stats: nextStats,
  };
}

export function purchaseVenueUpgrade(
  progress: PlayerProgress,
  targetTier: VenueTier,
): { ok: boolean; progress: PlayerProgress; reason?: string; celebration?: string } {
  const cfg = VENUE_UPGRADES[targetTier];
  if (!cfg) return { ok: false, progress, reason: 'ترقية غير متاحة' };
  if (progress.venueTier >= targetTier) return { ok: false, progress, reason: 'تم الشراء بالفعل' };
  if (targetTier !== progress.venueTier + 1) {
    return { ok: false, progress, reason: 'اشتري الترقية السابقة الأول' };
  }
  if (progress.totalMoney < cfg.cost) {
    return { ok: false, progress, reason: 'الفلوس مش كفاية!' };
  }
  return {
    ok: true,
    celebration:
      targetTier >= 2
        ? 'مبروك المحل المرخص! مفيش بلدية تاني! 🎉🛵'
        : undefined,
    progress: {
      ...progress,
      totalMoney: progress.totalMoney - cfg.cost,
      venueTier: targetTier,
    },
  };
}

export type SpecialUpgradeId =
  | 'drinks_cooler'
  | 'mint_tea'
  | 'coffee'
  | 'hawawshi'
  | 'assistant'
  | 'silent_hustler';

export const SPECIAL_UPGRADE_REQUIRED_TIER: Record<SpecialUpgradeId, VenueTier> = {
  drinks_cooler: 2,
  hawawshi: 2,
  silent_hustler: 2,
  mint_tea: 3,
  coffee: 3,
  assistant: 3,
};

export function getMenuItemRequiredVenueTier(item: MenuItemId): VenueTier {
  return MENU_CONFIG[item]?.requiredVenueTier ?? 0;
}

export function getSpecialUpgradeRequiredVenueTier(id: SpecialUpgradeId): VenueTier {
  return SPECIAL_UPGRADE_REQUIRED_TIER[id] ?? 0;
}

export function getVenueUnlockRequirementLabel(requiredTier: VenueTier): string | null {
  if (requiredTier <= 0) return null;
  if (requiredTier === 1) return 'يُفتح بعد شراء: العربية الأكبر';
  if (requiredTier === 2) return 'يُفتح بعد شراء: المطعم الصغير';
  return 'يُفتح بعد شراء: المطعم الحديث';
}

export function purchaseMenuItem(
  progress: PlayerProgress,
  item: MenuItemId,
): { ok: boolean; progress: PlayerProgress; reason?: string } {
  const cfg = MENU_CONFIG[item];
  if (!cfg) return { ok: false, progress, reason: 'صنف غير متاح' };
  if (progress.unlockedItems.includes(item)) {
    return { ok: false, progress, reason: 'مفتوح بالفعل' };
  }
  const requiredTier = getMenuItemRequiredVenueTier(item);
  if (progress.venueTier < requiredTier) {
    return {
      ok: false,
      progress,
      reason: getVenueUnlockRequirementLabel(requiredTier) ?? 'قم بترقية المكان الأول!',
    };
  }
  if (progress.totalMoney < cfg.shopCost) {
    return { ok: false, progress, reason: 'الفلوس مش كفاية!' };
  }
  return {
    ok: true,
    progress: {
      ...progress,
      totalMoney: progress.totalMoney - cfg.shopCost,
      unlockedItems: [...progress.unlockedItems, item],
    },
  };
}

export function purchaseSpecialUpgrade(
  progress: PlayerProgress,
  id: SpecialUpgradeId,
): { ok: boolean; progress: PlayerProgress; reason?: string } {
  const map: Record<SpecialUpgradeId, { cost: number; owned: boolean; apply: (p: PlayerProgress) => PlayerProgress }> = {
    drinks_cooler: {
      cost: DRINKS_COOLER_COST,
      owned: progress.drinksCoolerUnlocked,
      apply: (p) => ({ ...p, drinksCoolerUnlocked: true }),
    },
    mint_tea: {
      cost: MINT_TEA_COST,
      owned: progress.mintTeaUnlocked,
      apply: (p) => ({ ...p, mintTeaUnlocked: true }),
    },
    coffee: {
      cost: COFFEE_COST,
      owned: Boolean(progress.coffeeUnlocked),
      apply: (p) => ({ ...p, coffeeUnlocked: true }),
    },
    hawawshi: {
      cost: HAWAWSHI_COST,
      owned: progress.hawawshiUnlocked,
      apply: (p) => ({ ...p, hawawshiUnlocked: true }),
    },
    assistant: {
      cost: ASSISTANT_COST,
      owned: progress.assistantHired,
      apply: (p) => ({ ...p, assistantHired: true }),
    },
    silent_hustler: {
      cost: SILENT_HUSTLER_COST,
      owned: Boolean(progress.silentHustlerUnlocked),
      apply: (p) => ({ ...p, silentHustlerUnlocked: true }),
    },
  };
  const entry = map[id];
  if (entry.owned) return { ok: false, progress, reason: 'تم الشراء بالفعل' };
  const requiredTier = getSpecialUpgradeRequiredVenueTier(id);
  if (progress.venueTier < requiredTier) {
    return {
      ok: false,
      progress,
      reason: getVenueUnlockRequirementLabel(requiredTier) ?? 'قم بترقية المكان الأول!',
    };
  }
  if (progress.totalMoney < entry.cost) {
    return { ok: false, progress, reason: 'الفلوس مش كفاية!' };
  }
  return {
    ok: true,
    progress: entry.apply({
      ...progress,
      totalMoney: progress.totalMoney - entry.cost,
    }),
  };
}

export function purchaseOrEquipTheme(
  progress: PlayerProgress,
  themeId: CartThemeId,
): { ok: boolean; progress: PlayerProgress; reason?: string } {
  const cfg = CART_THEMES.find((t) => t.id === themeId);
  if (!cfg) return { ok: false, progress, reason: 'ستايل غير متاح' };

  if (progress.unlockedThemes.includes(themeId)) {
    return {
      ok: true,
      progress: { ...progress, equippedTheme: themeId },
    };
  }
  if (progress.totalMoney < cfg.cost) {
    return { ok: false, progress, reason: 'الفلوس مش كفاية!' };
  }
  return {
    ok: true,
    progress: {
      ...progress,
      totalMoney: progress.totalMoney - cfg.cost,
      unlockedThemes: [...progress.unlockedThemes, themeId],
      equippedTheme: themeId,
    },
  };
}

export function hasAnySizzlingSlot(state: GameState): boolean {
  if (state.gasOut) return false;
  if (
    state.hawawshi.phase === 'cooking_side1' ||
    state.hawawshi.phase === 'cooking_side2'
  ) {
    return true;
  }
  return state.unlockedItems.some(
    (id) => state.griddle[id].phase === 'raw' || state.griddle[id].phase === 'cooking',
  );
}
