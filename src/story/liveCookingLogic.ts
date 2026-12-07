import { getStorySalePayout } from './storySave';
import {
  HOSE_BLESSING_ATTRACTION_BONUS,
  HOSE_BLESSING_PAYOUT_MULTIPLIER,
  isMorningHoseBlessingActive,
} from './morningHoseLogic';
import { StoryIngredientId, StorySaveData } from './storyTypes';

export type LiveMeatKind = 'kebda' | 'sogoq' | 'kalawi' | 'kofta';
export type LiveBreadKind = 'fino' | 'baladi';
export type LiveToppingKind = 'tahina' | 'pickles' | 'shatta';
export type GrillSlotPhase = 'empty' | 'cooking' | 'cooked' | 'warning' | 'burnt';

export const BATCH_PORTIONS = 4;
/** Cooked batch stays fresh and piping-hot for 60 full seconds before warning begins */
export const FRESHNESS_DURATION_SEC = 60;
/** Warning window after 60s untouched: 20s of darker smoke + stir prompt before burning (~80s total) */
export const WARNING_DURATION_SEC = 20;
export const TOTAL_UNTOUCHED_BURN_SEC = FRESHNESS_DURATION_SEC + WARNING_DURATION_SEC;
/** Classic-aligned affordable Egyptian street sandwich pricing (15-20 EGP) */
export const STORY_SANDWICH_MIN_PRICE = 15;
export const STORY_SANDWICH_MAX_PRICE = 20;
/** Strict 10% dine-and-dash probability when the عزيزة toggle in التحية ✨ is ON */
export const DINE_AND_DASH_CHANCE = 0.1;

/**
 * Strictly couples the عزيزة / الهروب toggle in التحية ✨:
 * - OFF -> always false (zero customers run away)
 * - ON  -> exact 10% probability (rng() < 0.10)
 */
export function shouldTriggerDineAndDash(
  azizaToggleEnabled: boolean,
  rng: () => number = Math.random,
): boolean {
  if (!azizaToggleEnabled) return false;
  return rng() < DINE_AND_DASH_CHANCE;
}

export interface LiveGrillSlot {
  index: number;
  meat: LiveMeatKind | null;
  phase: GrillSlotPhase;
  /** 0..1 from raw to golden-brown cooked (~5-6s) */
  cookProgress: number;
  /** 0..1 normalized freshness/burn ratio across the full 80s untouched window */
  burnProgress: number;
  /** Seconds elapsed since batch finished cooking or was last stirred (0..80) */
  freshnessElapsed: number;
  /** Remaining sandwich scoops in this cooked batch (4 -> 3 -> 2 -> 1 -> 0) */
  portionsRemaining: number;
}

export type HeldItemState =
  | { kind: 'none' }
  | {
      kind: 'sandwich';
      bread: LiveBreadKind;
      meat: LiveMeatKind | null;
      toppings: LiveToppingKind[];
    }
  | { kind: 'burnt_meat' }
  | { kind: 'stock_crate'; crateType: 'meat_crate' | 'bread_sack' | 'extras_crate'; amount: number }
  | { kind: 'cleaning_rag' }
  | { kind: 'hose_nozzle' };

export interface LiveCustomerOrder {
  bread: LiveBreadKind;
  meat: LiveMeatKind;
  toppings: LiveToppingKind[];
  basePrice: number;
  requestLine: string;
  customerName: string;
}

export type PedestrianAiState =
  | 'WALKING_CITY'
  | 'APPROACHING_CART'
  | 'ORDERING_WAITING'
  | 'SERVED_HAPPY'
  | 'ANGRY_LEAVE'
  | 'FLEEING_RUNNER';

export const MEAT_META: Readonly<
  Record<
    LiveMeatKind,
    { arabic: string; emoji: string; basePrice: number; rawHex: number; cookedHex: number; burntHex: number }
  >
> = {
  kebda: {
    arabic: 'كبدة',
    emoji: '🥩',
    basePrice: 15,
    rawHex: 0xa63a3a,
    cookedHex: 0x6b3a1e,
    burntHex: 0x1c1714,
  },
  sogoq: {
    arabic: 'سجق',
    emoji: '🌭',
    basePrice: 16,
    rawHex: 0xc24942,
    cookedHex: 0x8a3b1b,
    burntHex: 0x1f1916,
  },
  kalawi: {
    arabic: 'كلاوي',
    emoji: '🍖',
    basePrice: 16,
    rawHex: 0x993545,
    cookedHex: 0x5c301c,
    burntHex: 0x1b1614,
  },
  kofta: {
    arabic: 'كفتة',
    emoji: '🍢',
    basePrice: 17,
    rawHex: 0xb35244,
    cookedHex: 0x733d20,
    burntHex: 0x1e1915,
  },
};

/**
 * Classic-aligned sandwich order pricing strictly bounded to [15, 20] ج.م:
 * - Basic plain sandwich: 15–17 ج.م
 * - Deluxe sandwich with Tahina / Pickles / Shatta: +2 ج.م per topping, capped strictly at 20 ج.م
 */
export function calculateOrderPrice(
  meat: LiveMeatKind,
  toppings: readonly LiveToppingKind[],
): number {
  const base = MEAT_META[meat]?.basePrice ?? STORY_SANDWICH_MIN_PRICE;
  const uniqueToppings = new Set(toppings).size;
  const raw = base + uniqueToppings * 2;
  return Math.max(STORY_SANDWICH_MIN_PRICE, Math.min(STORY_SANDWICH_MAX_PRICE, Math.round(raw)));
}

export const BREAD_META: Readonly<Record<LiveBreadKind, { arabic: string; emoji: string }>> = {
  fino: { arabic: 'فينو', emoji: '🥖' },
  baladi: { arabic: 'بلدي', emoji: '🍞' },
};

export const TOPPING_META: Readonly<Record<LiveToppingKind, { arabic: string; emoji: string }>> = {
  tahina: { arabic: 'طحينة', emoji: '🥛' },
  pickles: { arabic: 'مخلل', emoji: '🥒' },
  shatta: { arabic: 'شطة', emoji: '🌶️' },
};

const CUSTOMER_NAMES = [
  'أبو حميد',
  'كابتن طارق',
  'أم يوسف',
  'إسلام',
  'عم سعيد',
  'مروة',
  'الأسطى رضا',
  'شادي',
  'الحاجة سعاد',
  'بشمهندس رامي',
];

const HAPPY_LINES = [
  'تسلم إيدك يا معلم! أحلى ساندوتش في الحتة 🔥',
  'الله يباركلك يا نجم.. الطعم عالمي!',
  'ده كلام كبير أوي! هاجي تاني بكره 😋',
  'يا سلام على التتبيلة والسرعة! عاش يا بطل 💸',
  'أقسم بالله ملك الكبدة بجد! ❤️',
];

const ANGRY_LINES = [
  'إيه يا عم هنام واقف؟! ماشي أشوف غيرك 😤',
  'أنا جعان من الصبح يا أسطى.. سلام!',
  'الوقت ضاع وأنا مستني الرغيف! 😒',
  'هروح أتعشى في البيت أحسن! 🚶',
];

export function createInitialGrillSlots(extraSlots: boolean): LiveGrillSlot[] {
  const count = extraSlots ? 6 : 4;
  return Array.from({ length: count }, (_, index) => ({
    index,
    meat: null,
    phase: 'empty',
    cookProgress: 0,
    burnProgress: 0,
    freshnessElapsed: 0,
    portionsRemaining: 0,
  }));
}

export function getGrillCookDurationSeconds(grillSpeedLevel: 0 | 1 | 2 | 3): number {
  if (grillSpeedLevel === 3) return 3.2;
  if (grillSpeedLevel === 2) return 4.0;
  if (grillSpeedLevel === 1) return 4.8;
  return 5.5;
}

export function getGrillBurnGraceSeconds(grillSpeedLevel: 0 | 1 | 2 | 3): number {
  // Full 60s fresh + 20s warning (~80s total untouched) with small upgrade headroom
  return TOTAL_UNTOUCHED_BURN_SEC + grillSpeedLevel * 4;
}

export function advanceGrillSlots(
  slots: readonly LiveGrillSlot[],
  dtSeconds: number,
  grillSpeedLevel: 0 | 1 | 2 | 3,
  speedMultiplier = 1,
): { slots: LiveGrillSlot[]; newlyCooked: number[]; newlyWarning: number[]; newlyBurnt: number[] } {
  const dt = Math.max(0, dtSeconds);
  const cookDur = getGrillCookDurationSeconds(grillSpeedLevel) / Math.max(0.5, speedMultiplier);
  const totalBurnSec = getGrillBurnGraceSeconds(grillSpeedLevel);
  const warningStartSec = Math.max(55, totalBurnSec - WARNING_DURATION_SEC);
  const newlyCooked: number[] = [];
  const newlyWarning: number[] = [];
  const newlyBurnt: number[] = [];

  const nextSlots = slots.map((slot) => {
    if (slot.phase === 'cooking' && slot.meat) {
      const nextCook = slot.cookProgress + dt / cookDur;
      if (nextCook >= 1) {
        newlyCooked.push(slot.index);
        return {
          ...slot,
          phase: 'cooked' as const,
          cookProgress: 1,
          burnProgress: 0,
          freshnessElapsed: 0,
          portionsRemaining: slot.portionsRemaining > 0 ? slot.portionsRemaining : BATCH_PORTIONS,
        };
      }
      return { ...slot, cookProgress: nextCook };
    }

    if ((slot.phase === 'cooked' || slot.phase === 'warning') && slot.meat) {
      const nextElapsed = slot.freshnessElapsed + dt;
      const nextBurn = Math.min(1, nextElapsed / totalBurnSec);
      if (nextElapsed >= totalBurnSec) {
        newlyBurnt.push(slot.index);
        return {
          ...slot,
          phase: 'burnt' as const,
          freshnessElapsed: totalBurnSec,
          burnProgress: 1,
        };
      }
      if (nextElapsed >= warningStartSec) {
        if (slot.phase !== 'warning') {
          newlyWarning.push(slot.index);
        }
        return {
          ...slot,
          phase: 'warning' as const,
          freshnessElapsed: nextElapsed,
          burnProgress: nextBurn,
        };
      }
      return {
        ...slot,
        phase: 'cooked' as const,
        freshnessElapsed: nextElapsed,
        burnProgress: nextBurn,
      };
    }

    return slot;
  });

  return { slots: nextSlots, newlyCooked, newlyWarning, newlyBurnt };
}

export function dropMeatOnGrill(
  slots: readonly LiveGrillSlot[],
  meat: LiveMeatKind,
): { ok: boolean; slots: LiveGrillSlot[]; slotIndex: number; reason?: string } {
  const emptyIdx = slots.findIndex((s) => s.phase === 'empty');
  if (emptyIdx === -1) {
    return {
      ok: false,
      slots: [...slots],
      slotIndex: -1,
      reason: 'الصاج مليان! اغرف أو قلّب المستوي الأول 🔥',
    };
  }
  const next = slots.map((s, idx) =>
    idx === emptyIdx
      ? {
          ...s,
          meat,
          phase: 'cooking' as const,
          cookProgress: 0,
          burnProgress: 0,
          freshnessElapsed: 0,
          portionsRemaining: BATCH_PORTIONS,
        }
      : s,
  );
  return { ok: true, slots: next, slotIndex: emptyIdx };
}

/**
 * Interactive Stir / Flip (`تقليب الكبدة 🔄`):
 * Resets the 60-second freshness timer back to 0 on any cooked or warning batch!
 */
export function stirGrillSlot(
  slots: readonly LiveGrillSlot[],
  slotIndex: number,
): { ok: boolean; slots: LiveGrillSlot[]; reason?: string } {
  const slot = slots[slotIndex];
  if (!slot || !slot.meat || slot.phase === 'empty') {
    return { ok: false, slots: [...slots], reason: 'المكان ده فاضي على الصاج' };
  }
  if (slot.phase === 'cooking') {
    return { ok: false, slots: [...slots], reason: 'لسه بتستوي على الصاج.. استنى ثانية 🔥' };
  }
  if (slot.phase === 'burnt') {
    return { ok: false, slots: [...slots], reason: 'اتحرقت خلاص! شيلها وارميها في الزبالة 🗑️' };
  }
  const next = slots.map((s, idx) =>
    idx === slotIndex
      ? {
          ...s,
          phase: 'cooked' as const,
          freshnessElapsed: 0,
          burnProgress: 0,
        }
      : s,
  );
  return { ok: true, slots: next };
}

export function pickUpBread(
  held: HeldItemState,
  bread: LiveBreadKind,
): { ok: boolean; held: HeldItemState; reason?: string } {
  if (held.kind === 'stock_crate') {
    return { ok: false, held, reason: 'فضّي البضاعة في العربية الأول 📦' };
  }
  if (held.kind === 'cleaning_rag') {
    return { ok: false, held, reason: 'بتنضف الطاولة دلوقتي 🧽' };
  }
  if (held.kind === 'hose_nozzle') {
    return { ok: false, held, reason: 'سيب الخرطوم الأول 💧' };
  }
  if (held.kind === 'burnt_meat') {
    return { ok: false, held, reason: 'ارمي المحروق في الزبالة الأول 🗑️' };
  }
  if (held.kind === 'sandwich') {
    if (held.meat !== null) {
      return {
        ok: false,
        held,
        reason: 'في إيدك ساندوتش جاهز! سلّمه للزبون أو ارميه في الزبالة',
      };
    }
    return {
      ok: true,
      held: { kind: 'sandwich', bread, meat: null, toppings: [] },
    };
  }
  return {
    ok: true,
    held: { kind: 'sandwich', bread, meat: null, toppings: [] },
  };
}

export function scoopMeatFromGrill(
  slots: readonly LiveGrillSlot[],
  held: HeldItemState,
  slotIndex: number,
): { ok: boolean; slots: LiveGrillSlot[]; held: HeldItemState; portionsLeft?: number; reason?: string } {
  const slot = slots[slotIndex];
  if (!slot || slot.phase === 'empty' || !slot.meat) {
    return { ok: false, slots: [...slots], held, reason: 'المكان ده فاضي على الصاج' };
  }

  if (slot.phase === 'burnt') {
    if (held.kind !== 'none') {
      return { ok: false, slots: [...slots], held, reason: 'فضّي إيدك عشان تشيل المحروق 🗑️' };
    }
    const nextSlots = slots.map((s, idx) =>
      idx === slotIndex
        ? {
            ...s,
            meat: null,
            phase: 'empty' as const,
            cookProgress: 0,
            burnProgress: 0,
            freshnessElapsed: 0,
            portionsRemaining: 0,
          }
        : s,
    );
    return { ok: true, slots: nextSlots, held: { kind: 'burnt_meat' }, portionsLeft: 0 };
  }

  if (slot.phase === 'cooking') {
    return { ok: false, slots: [...slots], held, reason: 'لسه بيستوي على الصاج.. استنى ثانية 🔥' };
  }

  // slot.phase === 'cooked' || 'warning'
  if (held.kind !== 'sandwich') {
    return {
      ok: false,
      slots: [...slots],
      held,
      reason: 'امسك رغيف عيش (فينو أو بلدي) الأول 🥖',
    };
  }
  if (held.meat !== null) {
    return {
      ok: false,
      slots: [...slots],
      held,
      reason: 'الرغيف فيه حشو بالفعل! ضيف الإضافات أو سلّمه للزبون',
    };
  }

  const remainingAfterScoop = Math.max(0, (slot.portionsRemaining || 1) - 1);
  const nextSlots = slots.map((s, idx) => {
    if (idx !== slotIndex) return s;
    if (remainingAfterScoop <= 0) {
      return {
        ...s,
        meat: null,
        phase: 'empty' as const,
        cookProgress: 0,
        burnProgress: 0,
        freshnessElapsed: 0,
        portionsRemaining: 0,
      };
    }
    return {
      ...s,
      portionsRemaining: remainingAfterScoop,
    };
  });

  return {
    ok: true,
    slots: nextSlots,
    portionsLeft: remainingAfterScoop,
    held: {
      ...held,
      meat: slot.meat,
    },
  };
}

export function applyToppingToHeld(
  held: HeldItemState,
  topping: LiveToppingKind,
): { ok: boolean; held: HeldItemState; reason?: string } {
  if (held.kind !== 'sandwich') {
    return { ok: false, held, reason: 'امسك رغيف عيش الأول عشان تحط الإضافات 🥖' };
  }
  if (held.meat === null) {
    return { ok: false, held, reason: 'حط الكبدة أو السجق في الرغيف قبل الإضافات 🔥' };
  }
  if (held.toppings.includes(topping)) {
    return { ok: false, held, reason: `حطيت ${TOPPING_META[topping].arabic} بالفعل ✅` };
  }
  return {
    ok: true,
    held: {
      ...held,
      toppings: [...held.toppings, topping],
    },
  };
}

export function discardHeldItem(held: HeldItemState): { ok: boolean; held: HeldItemState } {
  if (held.kind === 'none') {
    return { ok: false, held };
  }
  return { ok: true, held: { kind: 'none' } };
}

export function formatHeldItemArabic(held: HeldItemState): string | null {
  if (held.kind === 'none') return null;
  if (held.kind === 'burnt_meat') return 'لحمة محروقة (ارميها في الزبالة 🗑️)';
  if (held.kind === 'cleaning_rag') return 'فوطة التنظيف (بتمسح الطاولة) 🧽';
  if (held.kind === 'hose_nozzle') return 'خرطوم المية (رش قدام المحل 💧)';
  if (held.kind === 'stock_crate') {
    if (held.crateType === 'meat_crate') {
      return `قفص كبدة ولحمة (+${held.amount} وجبة) 📦`;
    }
    if (held.crateType === 'extras_crate') {
      return `قفص إضافات وتوابل (+${held.amount}) 🌶️📦`;
    }
    return `شنطة عيش (+${held.amount} رغيف) 🥖📦`;
  }
  const breadLabel = BREAD_META[held.bread].arabic;
  if (!held.meat) return `رغيف ${breadLabel} فاضي 🥖`;
  const meatLabel = MEAT_META[held.meat].arabic;
  const extras =
    held.toppings.length > 0
      ? ` + ${held.toppings.map((t) => TOPPING_META[t].arabic).join(' و')}`
      : '';
  return `${breadLabel} ${meatLabel}${extras}`;
}

export function generateCustomerOrder(
  unlockedIngredients: readonly StoryIngredientId[],
  rng: () => number = Math.random,
): LiveCustomerOrder {
  const availableMeats: LiveMeatKind[] = ['kebda'];
  if (unlockedIngredients.includes('sogoq')) availableMeats.push('sogoq');
  if (unlockedIngredients.includes('kalawi')) availableMeats.push('kalawi');
  if (unlockedIngredients.includes('kofta')) availableMeats.push('kofta');

  const meat = availableMeats[Math.floor(rng() * availableMeats.length)] ?? 'kebda';
  const bread: LiveBreadKind = rng() < 0.52 ? 'fino' : 'baladi';

  const toppings: LiveToppingKind[] = [];
  const hasRichCondiments = unlockedIngredients.includes('condiments');
  if (rng() < (hasRichCondiments ? 0.65 : 0.45)) toppings.push('tahina');
  if (rng() < (hasRichCondiments ? 0.48 : 0.25)) toppings.push('pickles');
  if (rng() < (hasRichCondiments ? 0.42 : 0.2)) toppings.push('shatta');

  const meatInfo = MEAT_META[meat];
  const breadInfo = BREAD_META[bread];
  const basePrice = calculateOrderPrice(meat, toppings);

  const extrasPhrase =
    toppings.length === 0
      ? 'سادة'
      : `بـ ${toppings.map((t) => TOPPING_META[t].arabic).join(' و')}`;

  const templates = [
    `واحد ${breadInfo.arabic} ${meatInfo.arabic} ${extrasPhrase} يا معلم!`,
    `لو سمحت ${breadInfo.arabic} ${meatInfo.arabic} ${extrasPhrase} على السريع 🔥`,
    `أحلى ${breadInfo.arabic} ${meatInfo.arabic} ${extrasPhrase} من إيدك يا نجم!`,
  ];
  const requestLine = templates[Math.floor(rng() * templates.length)] ?? templates[0];
  const customerName = CUSTOMER_NAMES[Math.floor(rng() * CUSTOMER_NAMES.length)] ?? 'زبون';

  return {
    bread,
    meat,
    toppings,
    basePrice,
    requestLine,
    customerName,
  };
}

export function evaluateSandwichDelivery(
  held: HeldItemState,
  order: LiveCustomerOrder,
  patienceRatio: number,
  save: StorySaveData,
  rng: () => number = Math.random,
  hoseBlessingActive?: boolean,
): {
  ok: boolean;
  exactExtras: boolean;
  payout: number;
  tip: number;
  reactionLine: string;
  reason?: string;
} {
  if (held.kind !== 'sandwich') {
    return {
      ok: false,
      exactExtras: false,
      payout: 0,
      tip: 0,
      reactionLine: '',
      reason: 'امسك ساندوتش جاهز الأول عشان تسلمه للزبون 🥖',
    };
  }
  if (!held.meat) {
    return {
      ok: false,
      exactExtras: false,
      payout: 0,
      tip: 0,
      reactionLine: '',
      reason: 'الرغيف فاضي! حط فيه اللحمة المستوية من الصاج الأول 🔥',
    };
  }
  if (held.bread !== order.bread) {
    return {
      ok: false,
      exactExtras: false,
      payout: 0,
      tip: 0,
      reactionLine: '',
      reason: `الزبون طالب عيش ${BREAD_META[order.bread].arabic} مش ${BREAD_META[held.bread].arabic}!`,
    };
  }
  if (held.meat !== order.meat) {
    return {
      ok: false,
      exactExtras: false,
      payout: 0,
      tip: 0,
      reactionLine: '',
      reason: `الزبون طالب ${MEAT_META[order.meat].arabic} مش ${MEAT_META[held.meat].arabic}!`,
    };
  }

  const matchedToppings = order.toppings.filter((t) => held.toppings.includes(t)).length;
  const exactExtras =
    matchedToppings === order.toppings.length && held.toppings.length === order.toppings.length;

  const speedTip = patienceRatio > 0.62 ? 3 : patienceRatio > 0.35 ? 1 : 0;
  const extrasBonus = exactExtras ? 2 : matchedToppings > 0 ? 1 : 0;
  const activeSpiceBonusPct =
    save.spiceBonusDay === save.day && (save.spiceBonusPct ?? 0) > 0
      ? Math.min(40, save.spiceBonusPct ?? 0)
      : 0;
  const baseTip = speedTip + extrasBonus;
  const spiceBonusEgp =
    activeSpiceBonusPct > 0 ? Math.max(2, Math.round((order.basePrice + baseTip) * (activeSpiceBonusPct / 100))) : 0;
  const hoseBuff = hoseBlessingActive ?? isMorningHoseBlessingActive(save);
  const preHoseGross =
    Math.max(
      STORY_SANDWICH_MIN_PRICE,
      Math.min(STORY_SANDWICH_MAX_PRICE, Math.round(order.basePrice)),
    ) +
    baseTip +
    spiceBonusEgp;
  const hoseBonusEgp = hoseBuff
    ? Math.max(2, Math.round(preHoseGross * (HOSE_BLESSING_PAYOUT_MULTIPLIER - 1)))
    : 0;
  const tip = baseTip + spiceBonusEgp + hoseBonusEgp;

  const normalizedBase = Math.max(
    STORY_SANDWICH_MIN_PRICE,
    Math.min(STORY_SANDWICH_MAX_PRICE, Math.round(order.basePrice)),
  );
  const gross = normalizedBase + tip;
  const payout = getStorySalePayout(
    gross,
    save.businessTier,
    save.housingTier,
    save.chapter6OutageNightActive,
  ).netAmount;

  const reactionLine = HAPPY_LINES[Math.floor(rng() * HAPPY_LINES.length)] ?? HAPPY_LINES[0];
  return {
    ok: true,
    exactExtras,
    payout,
    tip,
    reactionLine,
  };
}

export function pickAngryLeaveLine(rng: () => number = Math.random): string {
  return ANGRY_LINES[Math.floor(rng() * ANGRY_LINES.length)] ?? ANGRY_LINES[0];
}

/**
 * Computes per-check probability (0..1) that a passing city pedestrian decides
 * to step off the sidewalk and join the cart's customer queue.
 */
export function computeAttractionChance(params: {
  isShopOpen: boolean;
  starRating: number;
  timeOfDayHours: number;
  muteCallerUnlocked: boolean;
  openQueueSlots: number;
  chapter6OutageNightActive?: boolean;
  rushDemandBoost?: number;
  viralTrendActive?: boolean;
  hoseBlessingActive?: boolean;
}): number {
  if (!params.isShopOpen || params.openQueueSlots <= 0) return 0;

  let chance = 0.28;
  // Star rating bonus (1.0 .. 5.0)
  chance += Math.max(0, Math.min(5, params.starRating) - 3.0) * 0.08;
  // Morning Blessing ("بركة الصبح": 08:00 - 11:00)
  if (params.timeOfDayHours >= 8.0 && params.timeOfDayHours <= 11.0) {
    chance += 0.14;
  }
  // Morning Hose Ritual Blessing ("بركة الصبح 💧": +15% customer attraction!)
  if (params.hoseBlessingActive) {
    chance += HOSE_BLESSING_ATTRACTION_BONUS;
  }
  // Silent Hustler ("من غير منادي") word-of-mouth bonus
  if (params.muteCallerUnlocked) {
    chance += 0.12;
  }
  // Rush Hour / Calm Afternoon modifier
  if (typeof params.rushDemandBoost === 'number') {
    chance += params.rushDemandBoost;
  }
  // Food Blogger Viral Trend boost!
  if (params.viralTrendActive) {
    chance += 0.34;
  }
  // Chapter 6 neighborhood rally night flood!
  if (params.chapter6OutageNightActive) {
    chance += 0.32;
  }
  return Math.max(0.08, Math.min(0.96, chance));
}

export interface OrderChecklistStatus {
  breadMatched: boolean;
  meatMatched: boolean;
  matchedToppings: LiveToppingKind[];
  allToppingsMatched: boolean;
  readyToServe: boolean;
  exactPerfect: boolean;
}

/**
 * Pure recipe progress matcher comparing a waiting customer's order against
 * what the player currently holds in hand — drives live green checkmarks & golden Ready highlight!
 */
export function evaluateOrderChecklist(
  order: LiveCustomerOrder,
  held: HeldItemState,
): OrderChecklistStatus {
  if (held.kind !== 'sandwich') {
    return {
      breadMatched: false,
      meatMatched: false,
      matchedToppings: [],
      allToppingsMatched: order.toppings.length === 0,
      readyToServe: false,
      exactPerfect: false,
    };
  }
  const breadMatched = held.bread === order.bread;
  const meatMatched = held.meat === order.meat;
  const matchedToppings = order.toppings.filter((t) => held.toppings.includes(t));
  const allToppingsMatched =
    order.toppings.length === matchedToppings.length &&
    held.toppings.every((t) => order.toppings.includes(t));
  const readyToServe = breadMatched && meatMatched;
  const exactPerfect = readyToServe && allToppingsMatched;
  return {
    breadMatched,
    meatMatched,
    matchedToppings,
    allToppingsMatched,
    readyToServe,
    exactPerfect,
  };
}

