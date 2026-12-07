import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  Check,
  Clock,
  CloudRain,
  Flame,
  Hand,
  Heart,
  Lightbulb,
  Moon,
  Pause,
  PhoneCall,
  Plus,
  Radio,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { getCustomerVoicePitch } from '../game/dialogue';
import {
  BREAD_NAMES,
  DRINK_NAMES,
  findMatchingPendingSandwichIndex,
  GAS_TAPS_REQUIRED,
  getComboMultiplier,
  getOrderSandwiches,
  isSlotBurnWarning,
  MENU_CONFIG,
  POUR_GREEN_MAX,
  POUR_GREEN_MIN,
  TUTORIAL_STEP_META,
} from '../game/rules';
import { GameState, MenuItemId, StationAnchors, StationId } from '../game/types';
import { WEATHER_CONFIG } from '../game/weather';
import {
  BreadIcon,
  ChiliBadgeIcon,
  CoinIcon,
  DrinkIcon,
  FireRefillIcon,
  HawawshiIcon,
  MenuItemIcon,
  PicklesBagIcon,
  SpiceRefillIcon,
  TahinaBadgeIcon,
} from './FoodIcons';

export interface FloatingFeedback {
  id: number;
  text: string;
  tone: 'gold' | 'red' | 'info' | 'waiter';
}

export interface CustomerQuoteBubble {
  id: number;
  text: string;
  tone: 'ordering' | 'happy' | 'slow' | 'angry' | 'spicy';
  customerId?: number;
}

export interface AchievementToast {
  id: number;
  title: string;
  reward: number;
  icon: string;
}

interface GameHudProps {
  state: GameState;
  anchors: StationAnchors;
  muted: boolean;
  dangerFlashOpacity: number;
  toast: FloatingFeedback | null;
  customerQuote: CustomerQuoteBubble | null;
  achievementToast: AchievementToast | null;
  lowFpsWarningVisible?: boolean;
  onApplyLowGraphics?: () => void;
  onIgnoreFpsWarning?: () => void;
  onVoiceBlipTick?: (playbackRate: number, blipIndex: 0 | 1) => void;
  onVoiceBlipStop?: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onSkipTutorial: () => void;
  onInteract: (station: StationId) => void;
  onStirSlot: (item: MenuItemId) => void;
  onOpenReviews: () => void;
  onToggleRivalDiscount: () => void;
  onPayTaxCollector: () => void;
  onTreatTaxCollector: () => void;
  onFeedStrayDogs: () => void;
  onUseAziza: () => void;
  onCancelTopping: () => void;
  landscapeMode?: boolean;
}

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  state,
  anchors,
  muted,
  dangerFlashOpacity,
  toast,
  customerQuote,
  achievementToast,
  lowFpsWarningVisible = false,
  onApplyLowGraphics,
  onIgnoreFpsWarning,
  onVoiceBlipTick,
  onVoiceBlipStop,
  onToggleMute,
  onPause,
  onSkipTutorial,
  onInteract,
  onStirSlot,
  onOpenReviews,
  onToggleRivalDiscount,
  onPayTaxCollector,
  onTreatTaxCollector,
  onFeedStrayDogs,
  onUseAziza,
  onCancelTopping,
  landscapeMode = false,
}) => {
  const [typedLength, setTypedLength] = useState(0);
  const blipTickRef = useRef(onVoiceBlipTick);
  const blipStopRef = useRef(onVoiceBlipStop);
  blipTickRef.current = onVoiceBlipTick;
  blipStopRef.current = onVoiceBlipStop;

  const adam3omarEnabled = Boolean(state.communityToggles.adam3omar);
  const activeQuote = adam3omarEnabled && state.phase === 'playing' ? customerQuote : null;

  useEffect(() => {
    if (!activeQuote || !activeQuote.text) {
      setTypedLength(0);
      blipStopRef.current?.();
      return;
    }

    const fullText = activeQuote.text;
    const voicePitch = getCustomerVoicePitch(activeQuote.customerId ?? activeQuote.id);
    const blipIndex: 0 | 1 = (Math.abs(activeQuote.customerId ?? activeQuote.id) % 2) as 0 | 1;

    setTypedLength(0);
    let idx = 0;
    let nonSpaceSeen = 0;

    const intervalId = window.setInterval(() => {
      idx += 1;
      setTypedLength(idx);

      const ch = fullText[idx - 1];
      if (ch && ch.trim().length > 0) {
        nonSpaceSeen += 1;
        if (nonSpaceSeen % 2 === 1) {
          blipTickRef.current?.(voicePitch, blipIndex);
        }
      }

      if (idx >= fullText.length) {
        window.clearInterval(intervalId);
        // CRITICAL: immediately stop and disconnect voice blip audio the exact instant text finishes
        blipStopRef.current?.();
      }
    }, 36);

    return () => {
      window.clearInterval(intervalId);
      // CRITICAL: immediately stop and disconnect voice blip audio when bubble closes or customer leaves
      blipStopRef.current?.();
    };
  }, [activeQuote?.id, activeQuote?.text, activeQuote?.customerId]);

  const frontCustomer = state.queue[0] ?? null;
  const comboMult = getComboMultiplier(state.combo);
  const targetRatio = Math.min(1, state.dayEarnings / Math.max(1, state.targetEarnings));
  const targetMet = state.dayEarnings >= state.targetEarnings;
  const hasAnyRaw = state.unlockedItems.some((id) => state.griddle[id]?.phase === 'raw');

  const customerAnchor = anchors.customer ?? { x: 50, y: 26, visible: true };
  const patiencePct = frontCustomer ? Math.max(0, Math.min(100, frontCustomer.patience * 100)) : 0;
  const patienceColor =
    patiencePct > 55 ? '#22c55e' : patiencePct > 28 ? '#f59e0b' : '#ef4444';

  const tutorialMeta =
    state.tutorialStep !== 'none' ? TUTORIAL_STEP_META[state.tutorialStep] : null;

  // Compute screen coordinates for the bouncing tutorial pointer arrow
  let tutorialPointerPos: { x: number; y: number } | null = null;
  if (tutorialMeta?.targetStation) {
    if (tutorialMeta.targetStation === 'customer') {
      tutorialPointerPos = {
        x: Math.max(25, Math.min(75, customerAnchor.x)),
        y: Math.min(48, customerAnchor.y + 12),
      };
    } else {
      const targetAnc = anchors[tutorialMeta.targetStation];
      if (targetAnc?.visible) {
        tutorialPointerPos = { x: targetAnc.x, y: Math.max(22, targetAnc.y - 3) };
      }
    }
  }

  // First-time contextual Refill Hint (non-blocking)
  const activeRefillSlot =
    !tutorialMeta && state.refillHintItem ? state.griddle[state.refillHintItem] : null;
  const showRefillHint =
    activeRefillSlot !== null &&
    (activeRefillSlot.phase === 'empty' || activeRefillSlot.phase === 'raw');
  const refillTargetStation: StationId | null = showRefillHint
    ? activeRefillSlot.phase === 'empty'
      ? state.refillHintItem
      : 'spices'
    : null;
  const refillPointerAnchor = refillTargetStation ? anchors[refillTargetStation] : null;

  // Multi-Sandwich Order items + live matching preview
  const orderSandwiches = frontCustomer
    ? getOrderSandwiches(frontCustomer.order, frontCustomer.sandwichDelivered)
    : [];
  const matchingIdx = frontCustomer
    ? findMatchingPendingSandwichIndex(state.sandwich, frontCustomer)
    : -1;

  const picklesReadyInHand = state.pickleBag === 'tied';
  const picklesChecked =
    frontCustomer !== null &&
    frontCustomer.order.wantsPickles &&
    (frontCustomer.picklesDelivered || picklesReadyInHand);

  const orderedDrink = frontCustomer?.order.drink ?? null;
  const drinkReadyInHand =
    state.drinkPrep.readyToServe && state.drinkPrep.activeDrink === orderedDrink;
  const drinkChecked =
    frontCustomer !== null &&
    orderedDrink !== null &&
    (frontCustomer.drinkDelivered || drinkReadyInHand);

  const customerReadyToReceive =
    frontCustomer !== null &&
    frontCustomer.status === 'waiting' &&
    !state.sandwich.tahinaDrawing &&
    !state.sandwich.chiliShaking &&
    (matchingIdx >= 0 ||
      (frontCustomer.order.wantsPickles && !frontCustomer.picklesDelivered && picklesReadyInHand) ||
      (orderedDrink !== null && !frontCustomer.drinkDelivered && drinkReadyInHand));

  const totalOrderItems =
    orderSandwiches.length +
    (frontCustomer?.order.wantsPickles ? 1 : 0) +
    (orderedDrink ? 1 : 0);
  const compactOrder = totalOrderItems >= 3;

  const waitingForNightLights = state.isNightShift && !state.nightLightsOn;
  const hasHungryDogs =
    state.communityToggles.adam && state.strayDogs.some((d) => !d.friendly);
  const hasEventBanner =
    !tutorialMeta &&
    !showRefillHint &&
    (state.raid.active || state.powerOutageTimer > 0 || hasHungryDogs);

  const hasSpecialTag = frontCustomer !== null && frontCustomer.customerType !== 'normal';
  const bubbleTopCss =
    tutorialMeta || showRefillHint
      ? 'calc(var(--safe-top) + 124px)'
      : 'calc(var(--safe-top) + 90px)';

  const radioLabel =
    state.radioStation === 'shaabi'
      ? state.communityToggles.yahia
        ? 'تراك الكبدة 🎵'
        : 'شعبي رايق'
      : state.radioStation === 'om_kolthom'
        ? 'أم كلثوم'
        : state.radioStation === 'george_wasoof'
          ? 'جورج وسوف'
          : state.radioStation === 'el_hob'
            ? 'الحب مالي بيتنا'
            : state.radioStation === 'chill'
              ? 'سهرة هادية'
              : 'الراديو مطفي';

  const weatherMeta = WEATHER_CONFIG[state.weather] ?? WEATHER_CONFIG.sunny;

  // Pouring gauge active when cup is placed under Sugarcane tap or Teapot and not yet ready
  const showPourGauge =
    state.drinkPrep.cupPlaced &&
    (state.drinkPrep.activeDrink === 'sugarcane' || state.drinkPrep.activeDrink === 'mint_tea') &&
    !state.drinkPrep.readyToServe &&
    !(state.drinkPrep.activeDrink === 'mint_tea' && state.drinkPrep.pourProgress >= POUR_GREEN_MIN && !state.drinkPrep.pouring);

  const pourPct = Math.min(100, Math.round(state.drinkPrep.pourProgress * 100));
  const inGreenZone =
    state.drinkPrep.pourProgress >= POUR_GREEN_MIN &&
    state.drinkPrep.pourProgress <= POUR_GREEN_MAX;

  const clampedDangerOpacity = Math.max(0, Math.min(0.35, dangerFlashOpacity));
  const dragGestureActive =
    state.sandwich.tahinaDrawing ||
    state.sandwich.chiliShaking ||
    state.seasoningActive ||
    state.drinkPrep.pouring ||
    (state.raid.active && !state.raid.covered);

  return (
    <div className="absolute inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Fever Mode Blue-Gold Rim Glow (الشغل نار 🔥) */}
      {state.feverTimer > 0 && (
        <div
          data-fever-glow="true"
          className="absolute inset-0 pointer-events-none z-[4]"
          style={{
            boxShadow:
              'inset 0 0 38px rgba(56, 189, 248, 0.48), inset 0 0 16px rgba(251, 191, 36, 0.65)',
          }}
        />
      )}

      {/* Golden Hype Screen Rim Glow while Food Blogger x2 Buff is active */}
      {state.hypeTimer > 0 && state.feverTimer <= 0 && (
        <div
          data-hype-glow="true"
          className="absolute inset-0 pointer-events-none z-[4]"
          style={{
            boxShadow:
              'inset 0 0 32px rgba(250, 204, 21, 0.48), inset 0 0 8px rgba(254, 240, 138, 0.65)',
          }}
        />
      )}

      {/* Single Clean State-Driven Danger/Damage Edge Vignette (z-[5], strictly below HUD & bubbles, max opacity 0.35) */}
      {clampedDangerOpacity > 0.005 && (
        <div
          data-danger-vignette="true"
          className="absolute inset-0 pointer-events-none z-[5]"
          style={{
            opacity: clampedDangerOpacity,
            background:
              'radial-gradient(ellipse at center, rgba(220,38,38,0) 58%, rgba(220,38,38,0.92) 100%)',
          }}
        />
      )}

      {/* Subtle Top Gradient Scrim so HUD stays legible */}
      <div
        className="absolute inset-x-0 top-0 h-28 z-[10] pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(16,8,3,0.72) 0%, rgba(16,8,3,0.24) 60%, rgba(16,8,3,0) 100%)',
        }}
      />

      {/* TOP BAR (Respects Phone Safe Area, strictly above edge vignettes) */}
      <div
        dir="ltr"
        data-hud-topbar="true"
        className="relative z-20 w-full flex items-start justify-between gap-1.5 pointer-events-none"
        style={{
          paddingTop: 'var(--safe-top)',
          paddingLeft: 'var(--safe-left)',
          paddingRight: 'var(--safe-right)',
        }}
      >
        {/* Top-Left: Day / Endless Badge + Earnings + 3 Reputation Hearts + Live Rating Signboard */}
        <div className="flex flex-col items-start gap-1 pointer-events-auto">
          <div
            className="flex flex-col gap-1 rounded-2xl px-2.5 py-1.5 border-2 border-[#f5b82e]/85 shadow-[inset_0_1px_0_rgba(255,238,194,0.22),0_8px_18px_rgba(0,0,0,0.45)]"
            style={{
              background: 'linear-gradient(180deg, rgba(48,25,14,0.95) 0%, rgba(28,14,8,0.95) 100%)',
            }}
          >
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-black px-1.5 py-0.5 rounded-lg bg-[#522914] border border-[#f5b82e]/35 text-[#ffe082] tabular-nums whitespace-nowrap flex items-center gap-1">
                {state.endlessMode ? (
                  <>
                    <Flame className="w-3 h-3 text-[#fb923c]" />
                    <span>مفتوح</span>
                  </>
                ) : (
                  <>
                    {state.isNightShift && <Moon className="w-3 h-3 text-[#93c5fd]" />}
                    <span>يوم {state.day}</span>
                  </>
                )}
              </span>
              <div dir="rtl" className="flex items-center gap-1 whitespace-nowrap">
                <CoinIcon size={15} />
                <span dir="ltr" className="text-[13px] font-black text-[#fff7e6] tabular-nums">
                  {state.dayEarnings}
                  {!state.endlessMode && (
                    <span className="text-[10px] font-bold text-[#d4a872]">
                      {' '}
                      / {state.targetEarnings}
                    </span>
                  )}
                </span>
                <span className="text-[10px] font-bold text-[#f7c873]">ج.م</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* 3 Red Reputation Hearts */}
              <div
                data-hud-hearts={state.hearts}
                aria-label={`السمعة ${state.hearts} من ${state.maxHearts}`}
                className="flex items-center gap-0.5 shrink-0"
              >
                {Array.from({ length: state.maxHearts }, (_, idx) => {
                  const alive = idx < state.hearts;
                  return (
                    <Heart
                      key={idx}
                      className={`w-3.5 h-3.5 transition-all duration-200 ${
                        alive
                          ? 'text-[#ef4444] fill-[#ef4444] drop-shadow-[0_0_5px_rgba(239,68,68,0.65)]'
                          : 'text-[#6b3424] fill-[#2a120a] scale-90 opacity-65'
                      }`}
                    />
                  );
                })}
              </div>

              {state.endlessMode ? (
                <span className="text-[10px] font-black text-[#fde047] tabular-nums whitespace-nowrap">
                  🥙 {state.sandwichesServed} ساندوتش
                </span>
              ) : (
                <div className="relative flex-1 min-w-[68px] h-1.5 rounded-full bg-[#3b2013] border border-[#f5b82e]/20 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-200"
                    style={{
                      width: `${targetRatio * 100}%`,
                      background: targetMet
                        ? 'linear-gradient(90deg, #16a34a 0%, #4ade80 100%)'
                        : 'linear-gradient(90deg, #d97706 0%, #fcd34d 100%)',
                      boxShadow: targetMet
                        ? '0 0 8px rgba(74,222,128,0.75)'
                        : '0 0 6px rgba(245,184,46,0.55)',
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Compact Rating + Optional Rival Discount Toggle Chip (Zero clutter over scene!) */}
          {(state.communityToggles.farida || (state.communityToggles.farida && state.rivalCart.active)) && (
            <div className="flex items-center gap-1">
              {state.communityToggles.farida && (
                <button
                  type="button"
                  dir="rtl"
                  data-rating-badge="true"
                  aria-label="افتح لافتة تقييمات الزباين"
                  onClick={onOpenReviews}
                  className="px-2 py-0.5 rounded-xl bg-[#2b150b]/92 border border-[#f5b82e]/75 text-[10px] font-black text-[#fde047] flex items-center gap-1 shadow cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
                >
                  <span>⭐</span>
                  <span dir="ltr" className="tabular-nums text-white">
                    {state.cartRating.toFixed(1)}
                  </span>
                </button>
              )}

              {state.communityToggles.farida && state.rivalCart.active && (
                <button
                  type="button"
                  dir="rtl"
                  data-rival-discount-btn="true"
                  aria-label="تبديل خصم 20% ضد المنافس"
                  onClick={onToggleRivalDiscount}
                  className={`px-2 py-0.5 rounded-xl border text-[10px] font-black shadow cursor-pointer active:scale-95 transition-colors whitespace-nowrap ${
                    state.rivalCart.discountActive
                      ? 'bg-[#15803d]/95 border-[#86efac] text-[#f0fdf4]'
                      : 'bg-[#b45309]/95 border-[#fde047] text-[#fffbeb]'
                  }`}
                >
                  {state.rivalCart.discountActive ? '🏷️ -20% ✓' : '🏷️ خصم -20%'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Top-Right: Shift Timer, Controls, Weather, Radio & Compact Buffs */}
        <div className="flex flex-col items-end gap-1 pointer-events-auto shrink-0">
          <div className="flex items-center gap-1">
            <div
              data-classic-timer="true"
              className={`flex items-center gap-1 px-2 h-9 rounded-2xl border-2 shadow-[inset_0_1px_0_rgba(255,238,194,0.2),0_8px_16px_rgba(0,0,0,0.42)] tabular-nums font-black text-[12px] whitespace-nowrap ${
                !state.endlessMode && (state.timeRemaining <= 20 || state.rushHourActive)
                  ? state.timeRemaining <= 10
                    ? 'bg-[#7f1d1d]/95 border-[#fca5a5] text-[#fef2f2] animate-pulse'
                    : 'bg-[#78350f]/95 border-[#fbbf24] text-[#fef3c7] animate-pulse'
                  : 'bg-[#28150c]/95 border-[#f5b82e]/80 text-[#fff7e6]'
              }`}
            >
              {state.rushHourActive ? (
                <Flame className="w-3.5 h-3.5 text-[#fde047] fill-[#fb923c]" />
              ) : (
                <Clock
                  className={`w-3.5 h-3.5 ${
                    !state.endlessMode && state.timeRemaining <= 20
                      ? 'text-[#fde68a]'
                      : 'text-[#ffd966]'
                  }`}
                />
              )}
              <span>
                {formatTimer(state.endlessMode ? state.elapsedShiftSeconds : state.timeRemaining)}
              </span>
            </div>

            <button
              type="button"
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              onClick={onToggleMute}
              className="w-9 h-9 rounded-2xl bg-[#28150c]/95 border-2 border-[#f5b82e]/75 flex items-center justify-center text-[#ffd966] shadow-[inset_0_1px_0_rgba(255,238,194,0.18),0_6px_14px_rgba(0,0,0,0.4)] cursor-pointer active:scale-95 transition-transform"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              aria-label="إيقاف مؤقت"
              onClick={onPause}
              className="w-9 h-9 rounded-2xl bg-[#28150c]/95 border-2 border-[#f5b82e]/75 flex items-center justify-center text-[#ffd966] shadow-[inset_0_1px_0_rgba(255,238,194,0.18),0_6px_14px_rgba(0,0,0,0.4)] cursor-pointer active:scale-95 transition-transform"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Compact Combo / x2 Buff, Weather & Radio Row */}
          <div className="flex items-center gap-1">
            {(state.feverTimer > 0 || state.hypeTimer > 0) && (
              <div
                data-buff-pill="true"
                className="px-1.5 py-0.5 rounded-xl border border-[#fde047] text-[10px] font-black text-[#fffbeb] tabular-nums shadow flex items-center gap-0.5 whitespace-nowrap"
                style={{
                  background:
                    state.feverTimer > 0
                      ? 'linear-gradient(90deg, #0284c7 0%, #f59e0b 100%)'
                      : 'linear-gradient(90deg, #ca8a04 0%, #ea580c 100%)',
                }}
              >
                <Sparkles className="w-2.5 h-2.5 text-[#fef08a] shrink-0" />
                <span>x2</span>
                <span>{Math.ceil(Math.max(state.feverTimer, state.hypeTimer))}s</span>
              </div>
            )}

            {comboMult > 1 && (
              <div
                className="px-1.5 py-0.5 rounded-xl border border-[#ffe082] text-[10px] font-black text-[#fff7e6] tabular-nums shadow-[0_4px_10px_rgba(184,41,33,0.5)] whitespace-nowrap"
                style={{
                  background: 'linear-gradient(180deg, #dc2626 0%, #991b1b 100%)',
                }}
              >
                x{comboMult}
              </div>
            )}

            <div
              dir="rtl"
              data-weather-badge={state.weather}
              title={weatherMeta.shortEffect}
              className={`px-2 py-0.5 rounded-xl border text-[10px] font-black flex items-center gap-1 shadow whitespace-nowrap ${
                state.weather === 'dusty'
                  ? 'bg-[#45260e]/92 border-[#f59e0b] text-[#fde68a]'
                  : state.weather === 'rainy'
                    ? 'bg-[#17283c]/92 border-[#60a5fa] text-[#dbeafe]'
                    : 'bg-[#2a170c]/90 border-[#f5b82e]/50 text-[#fef08a]'
              }`}
            >
              {state.weather === 'dusty' ? (
                <Wind className="w-3 h-3 text-[#fbbf24] shrink-0" />
              ) : state.weather === 'rainy' ? (
                <CloudRain className="w-3 h-3 text-[#60a5fa] shrink-0" />
              ) : (
                <Sun className="w-3 h-3 text-[#facc15] shrink-0" />
              )}
              <span>{weatherMeta.arabicName}</span>
            </div>

            <button
              type="button"
              dir="rtl"
              data-radio-pill="true"
              onClick={() => onInteract('radio')}
              className={`px-2 py-0.5 rounded-xl border text-[10px] font-black flex items-center gap-1 cursor-pointer active:scale-95 transition-transform shadow whitespace-nowrap ${
                state.radioStation === 'off'
                  ? 'bg-[#1f120b]/88 border-[#f5b82e]/35 text-[#bfa07a]'
                  : 'bg-[#3b2012]/92 border-[#fb923c] text-[#fde68a]'
              }`}
            >
              <Radio className="w-3 h-3 text-[#fb923c] shrink-0" />
              <span>{radioLabel}</span>
            </button>
          </div>
        </div>
      </div>

      {/* NIGHT SHIFT STARTUP LIGHT SWITCH CUE (Day 5, 10, 15...) */}
      {waitingForNightLights && (
        <div
          dir="rtl"
          data-night-switch-cue="true"
          className="absolute left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex flex-col items-center gap-2"
          style={{ top: 'calc(var(--safe-top) + 120px)' }}
        >
          <button
            type="button"
            onClick={() => onInteract('light_switch')}
            className="px-4 py-3 rounded-2xl bg-[#0f172a]/96 border-2 border-[#fde047] text-[#fef9c3] shadow-[0_0_26px_rgba(250,204,21,0.75)] flex items-center gap-2 font-black text-sm cursor-pointer active:scale-95 animate-bounce"
          >
            <Lightbulb className="w-5 h-5 text-[#fde047] fill-[#fde047]" />
            <span>ولّع النور عشان نبدأ الشيفت 💡</span>
          </button>
        </div>
      )}

      {/* SLEEK COMPACT DAY 1 TUTORIAL BANNER */}
      {tutorialMeta && (
        <div
          dir="rtl"
          data-tutorial-banner={state.tutorialStep}
          className="absolute z-20 flex items-center justify-between gap-2 border-2 border-[#f5b82e] rounded-2xl px-3 py-2 shadow-[inset_0_1px_0_rgba(255,244,204,0.22),0_10px_24px_rgba(0,0,0,0.55)] pointer-events-auto animate-modal-pop"
          style={{
            top: 'calc(var(--safe-top) + 64px)',
            left: 'var(--safe-left)',
            right: 'var(--safe-right)',
            background: 'linear-gradient(180deg, rgba(44,22,11,0.96) 0%, rgba(27,13,7,0.96) 100%)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="shrink-0 px-2 py-0.5 rounded-lg bg-[#f5b82e] text-[#2b1206] text-[11px] font-black tabular-nums shadow-sm">
              {tutorialMeta.stepNumber}/{tutorialMeta.totalSteps}
            </span>
            <p className="text-[12px] leading-snug font-black text-[#fff7e6]">
              {tutorialMeta.text}
              {state.tutorialStep === 'scoop_kebda' && state.sandwich.scoops === 1 && (
                <span className="mr-1.5 text-[#ffd966]">(1/2 — كمان مرة!)</span>
              )}
            </p>
          </div>

          <button
            type="button"
            data-tutorial-skip="true"
            onClick={onSkipTutorial}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-[#4d2714] hover:bg-[#61321a] border border-[#f5b82e]/65 text-[11px] font-black text-[#ffe4a0] cursor-pointer active:scale-95 transition-transform"
          >
            تخطي
          </button>
        </div>
      )}

      {/* CONTEXTUAL FIRST-TIME REFILL HINT TOOLTIP */}
      {showRefillHint && (
        <div
          dir="rtl"
          data-refill-hint={state.refillHintItem ?? ''}
          className="absolute z-20 flex items-center gap-2 bg-[#451a03]/96 border-2 border-[#fb923c] rounded-2xl px-3 py-2 shadow-[0_10px_22px_rgba(0,0,0,0.5)] pointer-events-none animate-modal-pop"
          style={{
            top: 'calc(var(--safe-top) + 64px)',
            left: 'var(--safe-left)',
            right: 'var(--safe-right)',
          }}
        >
          <span className="shrink-0">
            {activeRefillSlot?.phase === 'raw' ? (
              <SpiceRefillIcon size={20} />
            ) : (
              <FireRefillIcon size={20} />
            )}
          </span>
          <p className="text-[12px] leading-snug font-black text-[#fff7ed]">
            الصنف خلص! دوس عليه وهزّ التوابل فوق الصاج عشان تسخّن جديد
          </p>
        </div>
      )}

      {/* MINIMAL URGENT ALERTS ONLY (Raid cover, Power outage, or Hungry Stray Dogs — Zero clutter over customers!) */}
      {hasEventBanner && (
        <div
          dir="rtl"
          data-event-strip="true"
          className="absolute z-20 flex flex-col items-start gap-1 pointer-events-none max-w-[46%]"
          style={{
            top: 'calc(var(--safe-top) + 92px)',
            left: 'var(--safe-left)',
          }}
        >
          {/* Municipality Raid Alert (Cart Tiers 0 & 1 ONLY) */}
          {state.raid.active && (
            <button
              type="button"
              data-raid-banner="true"
              onClick={() => onInteract('raid_cover')}
              className={`pointer-events-auto flex flex-col items-center gap-1 px-2.5 py-1.5 rounded-2xl border-2 text-[11px] font-black shadow-lg cursor-pointer active:scale-95 ${
                state.raid.covered
                  ? 'bg-[#166534]/95 border-[#86efac] text-[#f0fdf4]'
                  : 'bg-[#991b1b]/96 border-[#fde047] text-white animate-pulse'
              }`}
            >
              <div className="flex items-center gap-1">
                <span>🚨</span>
                <span>
                  {state.raid.covered
                    ? `استخبينا (${Math.ceil(state.raid.timer)}s)`
                    : `غطّي الصاج! (${Math.ceil(state.raid.timer)}s)`}
                </span>
              </div>
              {!state.raid.covered && (
                <div className="w-32 h-1.5 rounded-full bg-[#450a0a] overflow-hidden">
                  <div
                    className="h-full bg-[#fde047] transition-[width] duration-75"
                    style={{ width: `${Math.round(state.raid.coverProgress * 100)}%` }}
                  />
                </div>
              )}
            </button>
          )}

          {state.powerOutageTimer > 0 && (
            <div
              data-outage-banner="true"
              className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#0f172a]/92 border border-[#facc15] text-[#fef9c3] text-[10.5px] font-black shadow"
            >
              <Zap className="w-3 h-3 text-[#fde047]" />
              <span>النور قطع</span>
              <span className="tabular-nums text-[#fde047]">
                {Math.ceil(state.powerOutageTimer)}s
              </span>
            </div>
          )}

          {/* Adam Ayman: Compact Stray Dogs Feed Action */}
          {hasHungryDogs && (
            <button
              type="button"
              data-dog-feed-btn="true"
              onClick={onFeedStrayDogs}
              className="pointer-events-auto flex items-center gap-1 px-2 py-1 rounded-xl bg-[#3b2012]/95 border border-[#fb923c] text-[#fef3c7] text-[10px] font-black shadow-md cursor-pointer active:scale-95 whitespace-nowrap"
            >
              <span>🐕</span>
              <span>أكّل الكلاب 🍖</span>
            </button>
          )}
        </div>
      )}

      {/* RESTAURANT DELIVERY ORDER PANEL (Tier 2 & 3 ONLY) */}
      {state.delivery.phase !== 'none' && (
        <div
          dir="rtl"
          data-delivery-panel={state.delivery.phase}
          className="absolute z-20 pointer-events-auto"
          style={{
            top: 'calc(var(--safe-top) + 110px)',
            left: 'var(--safe-left)',
          }}
        >
          {state.delivery.phase === 'ringing' ? (
            <button
              type="button"
              onClick={() => onInteract('delivery_phone')}
              className="px-3 py-2 rounded-2xl bg-[#166534]/95 border-2 border-[#86efac] text-white text-xs font-black shadow-[0_0_18px_rgba(34,197,94,0.7)] flex items-center gap-1.5 cursor-pointer active:scale-95 animate-bounce"
            >
              <PhoneCall className="w-4 h-4 text-[#fde047]" />
              <span>أوردر دليفري! رد ☎️</span>
            </button>
          ) : (
            <div className="rounded-2xl bg-[#27140a]/95 border-2 border-[#f5b82e] px-2.5 py-2 shadow-lg max-w-[168px] space-y-1">
              <div className="flex items-center justify-between gap-2 text-[10px] font-black text-[#fde047]">
                <span>🛵 دليفري (+{state.delivery.payout} ج.م)</span>
                <span className="tabular-nums text-white">{Math.ceil(state.delivery.timer)}s</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {state.delivery.items.map((it) => (
                  <span
                    key={it.id}
                    className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-black border ${
                      it.delivered
                        ? 'bg-[#166534] border-[#4ade80] text-[#dcfce7] line-through'
                        : 'bg-[#3d2113] border-[#f5b82e]/50 text-[#fff5df]'
                    }`}
                  >
                    {it.isHawawshi ? 'حواوشي' : `${BREAD_NAMES[it.bread]} ${MENU_CONFIG[it.item].arabicName}`}
                  </span>
                ))}
                {state.delivery.wantsPickles && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-black border ${
                      state.delivery.picklesPacked
                        ? 'bg-[#166534] border-[#4ade80] text-[#dcfce7] line-through'
                        : 'bg-[#3d2113] border-[#f5b82e]/50 text-[#fff5df]'
                    }`}
                  >
                    مخلل
                  </span>
                )}
              </div>
              {state.delivery.phase === 'packing' && (
                <button
                  type="button"
                  onClick={() => onInteract('delivery_bag')}
                  className="w-full py-1 rounded-lg bg-[#f5b82e] text-[#2b1206] text-[10px] font-black cursor-pointer active:scale-95"
                >
                  {state.delivery.items.every((i) => i.delivered) &&
                  (!state.delivery.wantsPickles || state.delivery.picklesPacked)
                    ? 'اسحب لتحت واقفل الشنطة 📦'
                    : 'حط الطلب في شنطة الدليفري 📦'}
                </button>
              )}
              {state.delivery.phase === 'sealed' && (
                <button
                  type="button"
                  onClick={() => onInteract('delivery_rider')}
                  className="w-full py-1 rounded-lg bg-[#16a34a] text-white text-[10px] font-black cursor-pointer active:scale-95 animate-pulse"
                >
                  سلّم الشنطة للمندوب 🛵
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ADAM 3OMAR: COMPACT SYNCHRONIZED TYPEWRITER DIALOGUE BUBBLE (Stops voice blips immediately when finished) */}
      {activeQuote && !waitingForNightLights && !tutorialMeta && (
        <div
          key={`quote-${activeQuote.id}`}
          dir="rtl"
          data-typewriter-dialogue="true"
          data-dialogue-tone={activeQuote.tone}
          data-dialogue-complete={typedLength >= activeQuote.text.length ? 'true' : 'false'}
          className="absolute z-[18] pointer-events-none"
          style={
            landscapeMode
              ? {
                  left: `${Math.max(12, Math.min(44, (customerAnchor.visible ? customerAnchor.x : 48) - 24))}%`,
                  top: `${Math.max(18, Math.min(34, (customerAnchor.visible ? customerAnchor.y : 26) - 4))}%`,
                  maxWidth: '250px',
                }
              : {
                  left: 'max(10px, var(--safe-left))',
                  top: 'calc(var(--safe-top) + 114px)',
                  maxWidth: '48%',
                }
          }
        >
          <div
            className={`relative rounded-2xl px-2.5 py-1.5 border-2 shadow-[0_8px_18px_rgba(0,0,0,0.42)] text-[11px] font-black leading-snug ${
              activeQuote.tone === 'angry'
                ? 'bg-[#7f1d1d]/95 border-[#fca5a5] text-[#fef2f2]'
                : activeQuote.tone === 'spicy'
                  ? 'bg-[#9a3412]/95 border-[#fdba74] text-[#fff7ed]'
                  : activeQuote.tone === 'slow'
                    ? 'bg-[#78350f]/95 border-[#fde047] text-[#fef9c3]'
                    : activeQuote.tone === 'happy'
                      ? 'bg-[#14532d]/95 border-[#86efac] text-[#f0fdf4]'
                      : 'bg-[#2b150b]/94 border-[#f5b82e] text-[#fff7e6]'
            }`}
          >
            <span>{activeQuote.text.slice(0, typedLength)}</span>
            {typedLength < activeQuote.text.length && (
              <span className="inline-block w-1.5 h-3 mr-0.5 align-middle bg-current opacity-80 animate-pulse" />
            )}
          </div>
        </div>
      )}

      {/* COMPACT CUSTOMER ORDER SPEECH BUBBLE (Anchored cleanly beside customer's head in Landscape, tucked right in Portrait) */}
      {frontCustomer &&
        !waitingForNightLights &&
        (frontCustomer.status === 'waiting' || frontCustomer.status === 'entering') && (() => {
          const landscapeBubbleLeftPct = customerAnchor.visible
            ? Math.max(54, Math.min(64, customerAnchor.x + 8.5))
            : 58;
          const landscapeBubbleTopPct = customerAnchor.visible
            ? Math.max(15, Math.min(25, customerAnchor.y - 6))
            : 19;

          return (
          <div
            key={`cust-${frontCustomer.id}`}
            className="absolute z-[15] pointer-events-auto"
            style={
              landscapeMode
                ? {
                    left: `${landscapeBubbleLeftPct}%`,
                    top: tutorialMeta || showRefillHint ? 'calc(var(--safe-top) + 114px)' : `${landscapeBubbleTopPct}%`,
                    right: 'auto',
                    maxWidth: totalOrderItems >= 3 ? '33%' : '29%',
                  }
                : {
                    right: 'max(8px, var(--safe-right))',
                    top: bubbleTopCss,
                    maxWidth:
                      totalOrderItems >= 3
                        ? '58%'
                        : totalOrderItems === 2
                          ? '50%'
                          : '42%',
                  }
            }
          >
            {/* Special Customer Tag Floating Cleanly Atop Bubble */}
            {hasSpecialTag && (
              <div className="flex justify-end mb-1 pointer-events-none">
                {frontCustomer.customerType === 'rushed' && (
                  <span
                    data-special-tag="rushed"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ea580c] border border-[#fef08a] text-white text-[9.5px] font-black shadow-md whitespace-nowrap"
                  >
                    <span>💧</span>
                    <span>مستعجل (+10 ج.م)</span>
                  </span>
                )}
                {frontCustomer.customerType === 'blogger' && (
                  <span
                    data-special-tag="blogger"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0284c7] border border-[#bae6fd] text-white text-[9.5px] font-black shadow-md whitespace-nowrap"
                  >
                    <span>📸</span>
                    <span>بلوجر (x2 فلوس)</span>
                  </span>
                )}
                {frontCustomer.customerType === 'picky' && (
                  <span
                    data-special-tag="picky"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#6b1533] border border-[#fcd34d] text-[#fef3c7] text-[9.5px] font-black shadow-md whitespace-nowrap"
                  >
                    <span>🧐</span>
                    <span>غتت (ممنوع الغلط!)</span>
                  </span>
                )}
              </div>
            )}

            <button
              type="button"
              data-customer-bubble="true"
              onClick={() => onInteract('customer')}
              className={`relative flex flex-col gap-1 bg-[#fffbf2]/96 rounded-2xl cursor-pointer active:scale-95 transition-all animate-bubble-pop ${
                compactOrder ? 'px-1.5 py-1' : 'px-2 py-1.5'
              } ${
                customerReadyToReceive
                  ? 'border-[2.5px] border-[#22c55e] shadow-[0_0_18px_rgba(34,197,94,0.48),0_8px_18px_rgba(0,0,0,0.36)]'
                  : frontCustomer.customerType === 'blogger'
                    ? 'border-2 border-[#0284c7] shadow-[0_0_14px_rgba(14,165,233,0.35),0_8px_18px_rgba(0,0,0,0.38)]'
                    : frontCustomer.customerType === 'picky'
                      ? 'border-2 border-[#7f1d1d] shadow-[0_8px_18px_rgba(0,0,0,0.4)]'
                      : 'border-2 border-[#3d2112] shadow-[0_8px_18px_rgba(0,0,0,0.38)]'
              }`}
            >
              <div className={`flex items-center justify-center flex-wrap ${compactOrder ? 'gap-1' : 'gap-1'}`}>
                {/* Multi-Sandwich / Hawawshi Order Items */}
                {orderSandwiches.map((swItem, idx) => {
                  const isDone = swItem.delivered;
                  const isMatchingInHand = !isDone && idx === matchingIdx;
                  const checked = isDone || isMatchingInHand;

                  return (
                    <React.Fragment key={swItem.id}>
                      {idx > 0 && (
                        <span className="text-[10px] font-black text-[#3d2112] leading-none">+</span>
                      )}
                      <div
                        data-order-sandwich={checked ? 'done' : 'pending'}
                        className={`relative flex flex-col items-center gap-0.5 rounded-xl border transition-colors px-1.5 py-1 ${
                          isDone
                            ? 'bg-[#dcfce7] border-[#16a34a]'
                            : isMatchingInHand
                              ? 'bg-[#ecfdf5] border-[#22c55e] ring-1 ring-[#22c55e]/50'
                              : 'bg-[#fcf4e3] border-[#e4cca0]'
                        }`}
                      >
                        {swItem.isHawawshi ? (
                          <>
                            <span className="text-[9.5px] font-black text-[#6b2110]">حواوشي</span>
                            <HawawshiIcon size={compactOrder ? 18 : 21} />
                          </>
                        ) : (
                          <>
                            <div className="flex items-center gap-0.5 whitespace-nowrap">
                              <BreadIcon bread={swItem.bread} size={compactOrder ? 12 : 14} />
                              <span className="text-[9px] font-black text-[#5c3014]">
                                {BREAD_NAMES[swItem.bread]}
                              </span>
                              <span className="text-[10px] font-black text-[#2b1409]">
                                {MENU_CONFIG[swItem.item].arabicName}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <MenuItemIcon item={swItem.item} size={compactOrder ? 17 : 20} />
                              <div
                                className={`${compactOrder ? 'w-4 h-4' : 'w-5 h-5'} rounded-md border flex items-center justify-center ${
                                  swItem.wantsTahina
                                    ? 'bg-[#fef3c7] border-[#d97706]'
                                    : 'bg-[#f5f5f4] border-[#a8a29e]'
                                }`}
                                title={swItem.wantsTahina ? 'بالطحينة' : 'بدون طحينة'}
                              >
                                <TahinaBadgeIcon wantsTahina={swItem.wantsTahina} size={compactOrder ? 10 : 12} />
                              </div>
                              {swItem.wantsChili && (
                                <div
                                  className={`${compactOrder ? 'w-4 h-4' : 'w-5 h-5'} rounded-md border bg-[#fee2e2] border-[#dc2626] flex items-center justify-center`}
                                  title="شطة نار"
                                >
                                  <ChiliBadgeIcon size={compactOrder ? 11 : 13} />
                                </div>
                              )}
                            </div>
                          </>
                        )}

                        {checked && (
                          <span
                            data-check="sandwich"
                            className="absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 rounded-full bg-[#22c55e] border-[1.5px] border-white shadow flex items-center justify-center text-white"
                          >
                            <Check className="w-2 h-2 stroke-[3.5]" />
                          </span>
                        )}
                      </div>
                    </React.Fragment>
                  );
                })}

                {/* Optional Pickles Bag (مخلل) */}
                {frontCustomer.order.wantsPickles && (
                  <>
                    <span className="text-[10px] font-black text-[#3d2112] leading-none">+</span>
                    <div
                      data-order-pickles={picklesChecked ? 'done' : 'pending'}
                      className={`relative flex flex-col items-center gap-0.5 rounded-xl border transition-colors px-1.5 py-1 ${
                        picklesChecked
                          ? 'bg-[#dcfce7] border-[#22c55e]'
                          : 'bg-[#f8fafc] border-[#cbd5e1]'
                      }`}
                    >
                      <span className="text-[9px] font-black text-[#334155]">مخلل</span>
                      <PicklesBagIcon size={compactOrder ? 17 : 20} />
                      {picklesChecked ? (
                        <span
                          data-check="pickles"
                          className="absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 rounded-full bg-[#22c55e] border-[1.5px] border-white shadow flex items-center justify-center text-white"
                        >
                          <Check className="w-2 h-2 stroke-[3.5]" />
                        </span>
                      ) : (
                        <span className="absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 rounded-full bg-[#16a34a] border-[1.5px] border-white shadow flex items-center justify-center text-white">
                          <Plus className="w-2 h-2 stroke-[3.5]" />
                        </span>
                      )}
                    </div>
                  </>
                )}

                {/* Optional Drink (بيبسي / مية / عصير قصب / شاي بالنعناع) */}
                {orderedDrink && (
                  <>
                    <span className="text-[10px] font-black text-[#3d2112] leading-none">+</span>
                    <div
                      data-order-drink={drinkChecked ? 'done' : 'pending'}
                      className={`relative flex flex-col items-center gap-0.5 rounded-xl border transition-colors px-1.5 py-1 ${
                        drinkChecked
                          ? 'bg-[#dcfce7] border-[#22c55e]'
                          : 'bg-[#eff6ff] border-[#93c5fd]'
                      }`}
                    >
                      <span className="text-[9px] font-black text-[#1e3a8a] whitespace-nowrap">
                        {DRINK_NAMES[orderedDrink]}
                      </span>
                      <DrinkIcon drink={orderedDrink} size={compactOrder ? 17 : 20} />
                      {drinkChecked && (
                        <span
                          data-check="drink"
                          className="absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 rounded-full bg-[#22c55e] border-[1.5px] border-white shadow flex items-center justify-center text-white"
                        >
                          <Check className="w-2 h-2 stroke-[3.5]" />
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Patience Bar */}
              <div className="w-full h-1.5 rounded-full bg-[#e6d7c3] overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-100"
                  style={{
                    width: `${patiencePct}%`,
                    backgroundColor: patienceColor,
                  }}
                />
              </div>

              {/* Side-Left Comic Speech Tail Pointing Toward Customer's Head */}
              <div
                className={`absolute -left-2 top-1/2 -translate-y-1/2 w-3 h-3 bg-[#fffbf2] rotate-45 ${
                  customerReadyToReceive
                    ? 'border-l-[2.5px] border-b-[2.5px] border-[#22c55e]'
                    : 'border-l-2 border-b-2 border-[#3d2112]'
                }`}
              />

              {/* Crisp Green Ready Checkmark Floating Cleanly on Bubble Corner */}
              {customerReadyToReceive && (
                <div
                  data-customer-ready="true"
                  className="absolute -bottom-3 -left-3 pointer-events-none"
                >
                  <div className="w-7 h-7 rounded-full bg-[#22c55e] border-2 border-white shadow-[0_4px_12px_rgba(22,163,74,0.65)] flex items-center justify-center text-white animate-bounce">
                    <Check className="w-4 h-4 stroke-[3.5]" />
                  </div>
                </div>
              )}
            </button>
          </div>
          );
        })()}

      {/* EASY-TO-TAP ARABIC LABELS ABOVE COUNTER STATIONS */}
      {(
        [
          {
            id: 'tahina' as const,
            label:
              state.sandwich.tahinaDrawing && state.tutorialStep !== 'draw_tahina'
                ? 'سيبها ✕'
                : state.sandwich.hasTahina && state.tutorialStep === 'none'
                  ? 'مسح الطحينة ✕'
                  : 'طحينة',
            show: true,
            tap: true,
            allowDuringDrag: state.sandwich.tahinaDrawing && state.tutorialStep !== 'draw_tahina',
            highlightCancel:
              (state.sandwich.tahinaDrawing && state.tutorialStep !== 'draw_tahina') ||
              (state.sandwich.hasTahina && state.tutorialStep === 'none'),
          },
          { id: 'bread_baladi' as const, label: 'بلدي', show: true, tap: true, allowDuringDrag: false, highlightCancel: false },
          { id: 'bread_fino' as const, label: 'فينو', show: true, tap: true, allowDuringDrag: false, highlightCancel: false },
          { id: 'bread_kaiser' as const, label: 'كايزر', show: state.unlockedItems.includes('burger'), tap: true, allowDuringDrag: false, highlightCancel: false },
          {
            id: 'chili_jar' as const,
            label: state.sandwich.chiliShaking
              ? 'سيبها ✕'
              : state.sandwich.hasChili
                ? 'مسح الشطة ✕'
                : 'شطة',
            show: true,
            tap: true,
            allowDuringDrag: state.sandwich.chiliShaking,
            highlightCancel: state.sandwich.chiliShaking || state.sandwich.hasChili,
          },
          { id: 'pickles_tub' as const, label: 'مخلل', show: true, tap: true, allowDuringDrag: false, highlightCancel: false },
          { id: 'pickle_bags' as const, label: 'أكياس', show: true, tap: true, allowDuringDrag: false, highlightCancel: false },
          { id: 'drinks_cooler' as const, label: 'ثلاجة', show: state.drinksCoolerUnlocked, tap: false, allowDuringDrag: false, highlightCancel: false },
          { id: 'sugarcane_tap' as const, label: 'قصب', show: state.drinksCoolerUnlocked, tap: false, allowDuringDrag: false, highlightCancel: false },
          { id: 'hawawshi_press' as const, label: 'حواوشي', show: state.hawawshiUnlocked, tap: false, allowDuringDrag: false, highlightCancel: false },
          { id: 'teapot' as const, label: 'شاي', show: state.mintTeaUnlocked, tap: false, allowDuringDrag: false, highlightCancel: false },
          { id: 'mint_bowl' as const, label: 'نعناع', show: state.mintTeaUnlocked, tap: true, allowDuringDrag: false, highlightCancel: false },
        ]
      ).map(({ id, label, show, tap, allowDuringDrag, highlightCancel }) => {
        if (!show) return null;
        const anc = anchors[id];
        if (!anc || !anc.visible) return null;
        const clampedLeft = Math.max(7, Math.min(93, anc.x));
        const interactive = tap && (!dragGestureActive || allowDuringDrag);
        return interactive ? (
          <button
            key={`lbl-${id}`}
            type="button"
            data-station-label={id}
            onClick={() => onInteract(id)}
            className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto px-2 py-[3px] rounded-full text-[10.5px] font-bold leading-none whitespace-nowrap border shadow-sm cursor-pointer active:scale-95 transition-transform ${
              highlightCancel
                ? 'text-[#fef08a] border-[#fde047]/80 z-20'
                : 'text-[#fffaf0] border-[#ffe0b2]/35'
            }`}
            style={{
              left: `${clampedLeft}%`,
              top: `${anc.y}%`,
              backgroundColor: highlightCancel ? 'rgba(153, 27, 27, 0.92)' : 'rgba(20, 14, 9, 0.72)',
            }}
          >
            {label}
          </button>
        ) : (
          <div
            key={`lbl-${id}`}
            data-station-label={id}
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none px-2 py-[3px] rounded-full text-[10.5px] font-bold leading-none text-[#fffaf0] whitespace-nowrap border border-[#ffe0b2]/25 shadow-sm"
            style={{
              left: `${clampedLeft}%`,
              top: `${anc.y}%`,
              backgroundColor: 'rgba(20, 14, 9, 0.65)',
            }}
          >
            {label}
          </div>
        );
      })}

      {/* JANA: TIER 3 EXCLUSIVE EGYPTIAN COFFEE CORNER QUICK BREW CONTROLS (سادة / مظبوط / زيادة) */}
      {state.venueTier >= 3 &&
        state.coffeeUnlocked &&
        state.communityToggles.jana &&
        anchors.coffee_station &&
        anchors.coffee_station.visible && (() => {
          const anc = anchors.coffee_station;
          const clampedLeft = Math.max(11, Math.min(87, anc.x - (landscapeMode ? 1.8 : 0)));
          const clampedTop = Math.max(30, Math.min(86, anc.y - (landscapeMode ? 2.2 : 0)));
          const coffeeButtons: Array<{
            id: 'coffee_sada' | 'coffee_mazboot' | 'coffee_ziyada';
            label: string;
          }> = [
            { id: 'coffee_sada', label: 'سادة' },
            { id: 'coffee_mazboot', label: 'مظبوط' },
            { id: 'coffee_ziyada', label: 'زيادة' },
          ];
          return (
            <div
              dir="rtl"
              data-coffee-corner-controls="true"
              className="absolute -translate-x-1/2 -translate-y-1/2 z-[19] pointer-events-auto flex flex-col items-center gap-1"
              style={{ left: `${clampedLeft}%`, top: `${clampedTop}%` }}
            >
              <span className="px-2 py-[2px] rounded-full bg-[#24130b]/90 border border-[#f5b82e]/70 text-[9.5px] font-black text-[#fde68a] shadow whitespace-nowrap">
                ركن القهوة ☕
              </span>
              <div className="flex items-center gap-1">
                {coffeeButtons.map((btn) => {
                  const wanted = orderedDrink === btn.id && !frontCustomer?.drinkDelivered;
                  const active =
                    state.drinkPrep.readyToServe && state.drinkPrep.activeDrink === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      data-coffee-btn={btn.id}
                      onClick={() => onInteract(btn.id)}
                      className={`px-1.5 py-1 rounded-lg text-[9.5px] font-black leading-none border cursor-pointer active:scale-95 transition-transform whitespace-nowrap shadow ${
                        active
                          ? 'bg-[#166534] border-[#86efac] text-[#f0fdf4]'
                          : wanted
                            ? 'bg-[#b45309] border-[#fde047] text-[#fffbeb] animate-pulse shadow-[0_0_12px_rgba(250,204,21,0.75)]'
                            : 'bg-[#2c150a]/92 border-[#f5b82e]/55 text-[#fde68a]'
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

      {/* DEDICATED PYROSOL (بيروسول) BUG SPRAY CAN LABEL — ALWAYS TAPPABLE & PULSES WHEN FLIES APPEAR */}
      {anchors.pyrosol && anchors.pyrosol.visible && (() => {
        const hasFlies = state.flies.length > 0;
        const clampedLeft = Math.max(12, Math.min(86, anchors.pyrosol.x));
        return (
          <button
            type="button"
            data-station-label="pyrosol"
            data-pyrosol-alert={hasFlies ? 'true' : 'false'}
            aria-label="رش بيروسول على الدبان"
            onClick={() => onInteract('pyrosol')}
            className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto rounded-full font-black leading-none whitespace-nowrap cursor-pointer active:scale-95 transition-transform ${
              hasFlies
                ? 'px-2 py-1 text-[10.5px] bg-[#dc2626] text-[#fef08a] border-2 border-[#facc15] shadow-[0_0_16px_rgba(250,204,21,0.9)] animate-pulse z-20'
                : 'px-2 py-[3px] text-[10px] text-[#fef08a] border border-[#ef4444]/65 shadow-sm'
            }`}
            style={{
              left: `${clampedLeft}%`,
              top: `${Math.min(92, anchors.pyrosol.y - (landscapeMode ? 3.5 : 0))}%`,
              backgroundColor: hasFlies ? '#dc2626' : 'rgba(127, 29, 29, 0.82)',
            }}
          >
            {hasFlies ? 'بيروسول 💨' : 'بيروسول'}
          </button>
        );
      })()}

      {/* YASSIN: AZIZA WOODEN STICK ("عزيزة 🏏") BESIDE FRONT-LEFT COUNTER — PULSES WHEN RUNNER BOLTS */}
      {state.communityToggles.yassin && anchors.aziza_stick && anchors.aziza_stick.visible && (() => {
        const runnerActive = Boolean(state.runner?.active);
        const clampedLeft = Math.max(12, Math.min(86, anchors.aziza_stick.x + (landscapeMode ? 2.5 : 0)));
        return (
          <button
            type="button"
            data-station-label="aziza_stick"
            data-aziza-alert={runnerActive ? 'true' : 'false'}
            aria-label="اضرب بالعصاية عزيزة"
            onClick={onUseAziza}
            className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto rounded-full font-black leading-none whitespace-nowrap cursor-pointer active:scale-95 transition-transform ${
              runnerActive
                ? 'px-2 py-1 text-[10.5px] bg-[#dc2626] text-[#fef08a] border-2 border-[#fde047] shadow-[0_0_18px_rgba(250,204,21,0.95)] animate-pulse z-20'
                : 'px-2 py-[3px] text-[10px] text-[#fde68a] border border-[#f59e0b]/65 shadow-sm'
            }`}
            style={{
              left: `${clampedLeft}%`,
              top: `${Math.min(94, anchors.aziza_stick.y + (landscapeMode ? 2.5 : 0))}%`,
              backgroundColor: runnerActive ? '#dc2626' : 'rgba(69, 26, 3, 0.85)',
            }}
          >
            عزيزة 🏏
          </button>
        );
      })()}

      {/* SUBTLE, UNOBTRUSIVE CENTER-SCREEN ALERTS FOR RUNNER (عزيزة) & FLIES (بيروسول) */}
      {!waitingForNightLights &&
        !tutorialMeta &&
        ((state.communityToggles.yassin && Boolean(state.runner?.active)) ||
          state.flies.length > 0) && (
          <div
            dir="rtl"
            data-center-alerts="true"
            className="absolute left-1/2 -translate-x-1/2 z-[26] flex flex-col items-center gap-1 pointer-events-none"
            style={{ top: landscapeMode ? '27%' : '35%' }}
          >
            {state.communityToggles.yassin && state.runner?.active && (
              <div
                role="status"
                data-center-alert="runner"
                aria-label="تنبيه زبون هربان - اضغط على العصاية عزيزة"
                className="pointer-events-none select-none flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#991b1b]/90 border-[1.5px] border-[#fde047] text-[#fffbeb] text-[11.5px] font-black shadow-[0_6px_18px_rgba(0,0,0,0.48),0_0_12px_rgba(250,204,21,0.45)] whitespace-nowrap animate-pulse"
              >
                <span>🏃‍♂️</span>
                <span>زبون هرب! اضغط على العصاية عزيزة 🏏</span>
              </div>
            )}
            {state.flies.length > 0 && (
              <button
                type="button"
                data-center-alert="flies"
                aria-label="تنبيه دبان - رش بيروسول"
                onClick={() => onInteract('pyrosol')}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#78350f]/90 border-[1.5px] border-[#fbbf24] text-[#fef9c3] text-[11px] font-black shadow-[0_6px_16px_rgba(0,0,0,0.45),0_0_10px_rgba(251,191,36,0.4)] cursor-pointer active:scale-95 transition-transform whitespace-nowrap animate-pulse"
              >
                <span>🪰</span>
                <span>دبان على الأكل! رش بيروسول 💨</span>
              </button>
            )}
          </div>
        )}

      {/* ADAM AYMAN: TAX COLLECTOR ADAM FLOATING ACTION CARD (Bottom Safe Area — Never Blocks Order Bubble) */}
      {state.communityToggles.adam && state.taxCollector.active && !state.taxCollector.leaving && (
        <div
          dir="rtl"
          data-adam-panel="true"
          className="absolute left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[92%] max-w-[336px] rounded-2xl border-2 border-[#38bdf8] bg-[#0f172a]/96 p-2.5 shadow-[0_12px_28px_rgba(0,0,0,0.75)] animate-modal-pop"
          style={{ bottom: 'calc(var(--safe-bottom) + 10px)' }}
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[11.5px] font-black text-[#7dd3fc] flex items-center gap-1">
              <span>📋</span>
              <span>محصل الضرايب &quot;آدم&quot;</span>
            </span>
            <span className="px-1.5 py-0.5 rounded-md bg-[#1e293b] border border-[#38bdf8]/40 text-[#fde047] text-[10px] font-black tabular-nums">
              {state.taxCollector.fee} ج.م
            </span>
          </div>
          <p className="text-[11px] font-bold text-[#e2e8f0] leading-snug mb-2">
            &quot;مساء الفل، محصل الضرايب آدم معاكم.. هات اللي عليك!&quot;
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-adam-pay-btn="true"
              onClick={onPayTaxCollector}
              className="py-1.5 px-2 rounded-xl bg-[#b91c1c] hover:bg-[#dc2626] border border-[#fca5a5] text-white text-[10.5px] font-black cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
            >
              ادفع الضريبة 💸 ({state.taxCollector.fee} ج.م)
            </button>
            <button
              type="button"
              data-adam-treat-btn="true"
              onClick={onTreatTaxCollector}
              className="py-1.5 px-2 rounded-xl bg-[#15803d] hover:bg-[#16a34a] border border-[#86efac] text-[#f0fdf4] text-[10.5px] font-black cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
            >
              اعزمه على ساندوتش كبدة 🥖
            </button>
          </div>
        </div>
      )}

      {/* HAWAWSHI INTERACTIVE STATUS BADGE OVER GRILL PRESS / BOARD */}
      {state.hawawshiUnlocked && state.hawawshi.phase !== 'none' && (() => {
        const targetId =
          state.hawawshi.phase === 'ready_slice' ? 'hawawshi_board' : 'hawawshi_press';
        const anc = anchors[targetId];
        if (!anc || !anc.visible) return null;
        const isAction =
          state.hawawshi.phase === 'ready_flip' || state.hawawshi.phase === 'ready_slice';
        return (
          <div
            data-hawawshi-status={state.hawawshi.phase}
            className={`absolute -translate-x-1/2 -translate-y-full pointer-events-none px-2 py-1 rounded-full text-[10px] font-black whitespace-nowrap border-2 shadow ${
              isAction
                ? 'bg-[#dc2626]/95 border-[#fde047] text-white animate-bounce'
                : 'bg-[#78350f]/95 border-[#fbbf24] text-[#fef3c7]'
            }`}
            style={{ left: `${anc.x}%`, top: `${Math.max(20, anc.y - 3)}%` }}
          >
            {state.hawawshi.phase === 'cooking_side1' &&
              `وش ١ (${Math.round(state.hawawshi.cookProgress * 100)}%)`}
            {state.hawawshi.phase === 'ready_flip' && 'اقلب بالعرض ↔'}
            {state.hawawshi.phase === 'cooking_side2' &&
              `وش ٢ (${Math.round(state.hawawshi.cookProgress * 100)}%)`}
            {state.hawawshi.phase === 'ready_slice' && 'قطّع لتحت ↓ 🔪'}
          </div>
        );
      })()}

      {/* SUBTLE LABELS, BURN WARNING STIR BUTTONS, BURNT TRASH INDICATOR & REFILL CUES */}
      {state.unlockedItems.map((itemId: MenuItemId) => {
        const slot = state.griddle[itemId];
        const anc = anchors[itemId];
        if (!slot || !anc || !anc.visible) return null;

        const compact = state.unlockedItems.length >= 7;

        if (slot.phase === 'burnt') {
          return (
            <button
              key={`burnt-${itemId}`}
              type="button"
              data-slot-burnt={itemId}
              aria-label={`ارمي ${MENU_CONFIG[itemId].arabicName} المحروقة`}
              onClick={() => onInteract(itemId)}
              className="absolute pointer-events-auto flex items-center gap-1 px-2 py-1 rounded-full bg-[#18181b]/95 border-2 border-[#ef4444] text-[#fecaca] text-[10px] font-black shadow-[0_0_16px_rgba(239,68,68,0.85)] cursor-pointer active:scale-95 animate-burn-pulse whitespace-nowrap"
              style={{ left: `${anc.x}%`, top: `${anc.y}%` }}
            >
              <Trash2 className="w-3.5 h-3.5 text-[#f87171]" />
              <span>محروق!</span>
            </button>
          );
        }

        if (slot.phase === 'ready' && isSlotBurnWarning(slot)) {
          return (
            <button
              key={`warn-${itemId}`}
              type="button"
              data-burn-warning={itemId}
              aria-label={`قلّب ${MENU_CONFIG[itemId].arabicName}`}
              onClick={() => onStirSlot(itemId)}
              className="absolute pointer-events-auto flex items-center gap-1 px-2 py-1 rounded-full bg-[#dc2626]/95 border-2 border-[#fde047] text-white text-[10px] font-black shadow-[0_0_18px_rgba(239,68,68,0.95)] cursor-pointer active:scale-95 animate-burn-pulse whitespace-nowrap"
              style={{ left: `${anc.x}%`, top: `${anc.y}%` }}
            >
              <span>🔥</span>
              <span>قلّب! {Math.ceil(slot.burnTimer)}</span>
            </button>
          );
        }

        if (slot.phase === 'ready') {
          return !dragGestureActive ? (
            <button
              key={`lbl-${itemId}`}
              type="button"
              data-station-label={itemId}
              onClick={() => onInteract(itemId)}
              className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto rounded-full font-bold leading-none text-[#fffaf0] whitespace-nowrap border border-[#ffe0b2]/35 shadow-sm cursor-pointer active:scale-95 transition-transform ${
                compact ? 'px-1.5 py-[2px] text-[9.5px]' : 'px-2 py-[3px] text-[11px]'
              }`}
              style={{
                left: `${anc.x}%`,
                top: `${anc.y}%`,
                backgroundColor: 'rgba(20, 14, 9, 0.72)',
              }}
            >
              {MENU_CONFIG[itemId].arabicName}
            </button>
          ) : (
            <div
              key={`lbl-${itemId}`}
              data-station-label={itemId}
              className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none rounded-full font-bold leading-none text-[#fffaf0] whitespace-nowrap border border-[#ffe0b2]/25 shadow-sm ${
                compact ? 'px-1 py-[2px] text-[9px]' : 'px-1.5 py-[2px] text-[10px]'
              }`}
              style={{
                left: `${anc.x}%`,
                top: `${anc.y}%`,
                backgroundColor: 'rgba(20, 14, 9, 0.62)',
              }}
            >
              {MENU_CONFIG[itemId].arabicName}
            </div>
          );
        }

        if (slot.phase === 'empty') {
          return (
            <button
              key={`ind-${itemId}`}
              type="button"
              aria-label={`إعادة ملء ${MENU_CONFIG[itemId].arabicName}`}
              onClick={() => onInteract(itemId)}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto w-10 h-10 rounded-full bg-[#7f1d1d]/95 border-2 border-[#fb923c] shadow-[0_0_14px_rgba(249,115,22,0.8)] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              style={{ left: `${anc.x}%`, top: `${anc.y}%` }}
            >
              <span className="animate-refill-bounce">
                <FireRefillIcon size={20} />
              </span>
            </button>
          );
        }

        if (slot.phase === 'raw') {
          return (
            <button
              key={`ind-${itemId}`}
              type="button"
              aria-label="رش التوابل"
              onClick={() => onInteract('spices')}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto w-10 h-10 rounded-full bg-[#78350f]/95 border-2 border-[#fcd34d] shadow-[0_0_14px_rgba(251,191,36,0.85)] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              style={{ left: `${anc.x}%`, top: `${anc.y}%` }}
            >
              <span className="animate-refill-bounce">
                <SpiceRefillIcon size={20} />
              </span>
            </button>
          );
        }

        const r = 13;
        const c = 2 * Math.PI * r;
        const dashOffset = c * (1 - Math.min(1, slot.cookProgress));
        return (
          <div
            key={`ind-${itemId}`}
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            style={{ left: `${anc.x}%`, top: `${anc.y}%` }}
          >
            <svg width="36" height="36" viewBox="0 0 34 34" className="drop-shadow">
              <circle cx="17" cy="17" r={r} fill="rgba(28,14,8,0.86)" stroke="#5c3622" strokeWidth="3.5" />
              <circle
                cx="17"
                cy="17"
                r={r}
                fill="none"
                stroke={state.gasOut ? '#64748b' : state.feverTimer > 0 ? '#38bdf8' : '#fb923c'}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 17 17)"
              />
            </svg>
          </div>
        );
      })}

      {/* Small spice indicator over Spices Jar ONLY while a slot is raw */}
      {hasAnyRaw && anchors.spices && anchors.spices.visible && (
        <button
          type="button"
          aria-label="رش التوابل الآن"
          onClick={() => onInteract('spices')}
          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto w-9 h-9 rounded-full bg-[#b45309]/95 border-2 border-[#fde68a] shadow-[0_0_14px_rgba(252,211,77,0.9)] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
          style={{ left: `${anchors.spices.x}%`, top: `${Math.max(16, anchors.spices.y - 4)}%` }}
        >
          <span className="animate-refill-bounce">
            <SpiceRefillIcon size={18} />
          </span>
        </button>
      )}

      {/* LIVE VERTICAL TARGET-ZONE POUR GAUGE (Sugarcane Juice & Egyptian Mint Tea) */}
      {showPourGauge && (
        <div
          dir="rtl"
          data-pour-gauge="true"
          className="absolute z-20 pointer-events-none flex items-center gap-2"
          style={{
            left: state.drinkPrep.activeDrink === 'sugarcane' ? '14%' : '76%',
            top: '56%',
            transform: 'translate(-50%, -50%)',
          }}
        >
          <div className="relative w-5 h-28 rounded-full bg-[#1c0f08]/92 border-2 border-[#f5b82e] overflow-hidden shadow-lg">
            {/* Green Perfect Target Zone (65%..90%) */}
            <div
              className="absolute inset-x-0 bg-[#22c55e]/45 border-y-2 border-[#4ade80]"
              style={{
                bottom: `${POUR_GREEN_MIN * 100}%`,
                height: `${(POUR_GREEN_MAX - POUR_GREEN_MIN) * 100}%`,
              }}
            />
            {/* Rising Liquid Level */}
            <div
              className="absolute inset-x-0 bottom-0 transition-[height] duration-75"
              style={{
                height: `${pourPct}%`,
                background:
                  state.drinkPrep.activeDrink === 'sugarcane'
                    ? inGreenZone
                      ? '#84cc16'
                      : '#bef264'
                    : inGreenZone
                      ? '#ea580c'
                      : '#b45309',
              }}
            />
          </div>
          <div className="px-2 py-1 rounded-xl bg-[#24130b]/95 border border-[#f5b82e] text-[10px] font-black text-[#fff7e6] whitespace-nowrap shadow">
            {inGreenZone ? 'سيب إيدك الآن! ✨' : 'اضغط واستمر للصب'}
          </div>
        </div>
      )}

      {/* COMPACT GAS SWAP BADGE FLOATING RIGHT ABOVE THE PERMANENT 3D GAS CYLINDER */}
      {state.gasOut && (() => {
        const gAnc = anchors.gas_cylinder;
        const leftPct = gAnc?.visible ? Math.max(15, Math.min(36, gAnc.x)) : 20;
        const topPct = gAnc?.visible ? Math.max(62, Math.min(82, gAnc.y - 3)) : 77;
        return (
          <button
            type="button"
            data-gas-button="true"
            dir="rtl"
            onClick={() => onInteract('gas_cylinder')}
            className="absolute -translate-x-1/2 -translate-y-full z-20 pointer-events-auto flex flex-col items-center gap-1 px-2.5 py-1.5 rounded-2xl border-2 border-[#fde047] shadow-[0_0_20px_rgba(234,88,12,0.85),0_8px_18px_rgba(0,0,0,0.65)] cursor-pointer active:scale-90 transition-transform animate-pulse"
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              background: 'linear-gradient(180deg, rgba(180,53,9,0.96) 0%, rgba(127,29,29,0.96) 100%)',
            }}
          >
            <div className="flex items-center gap-1 text-white font-black text-[11px] whitespace-nowrap leading-none">
              <span>⛽</span>
              <span>{state.assistantHired ? 'الصبي بيغيرها...' : 'غيّر الأنبوبة!'}</span>
            </div>
            {!state.assistantHired && (
              <div className="flex items-center gap-1">
                {Array.from({ length: GAS_TAPS_REQUIRED }, (_, idx) => {
                  const filled = idx < GAS_TAPS_REQUIRED - state.gasTapsRemaining;
                  return (
                    <span
                      key={idx}
                      className={`w-4 h-1.5 rounded-full border ${
                        filled
                          ? 'bg-[#4ade80] border-white shadow-[0_0_6px_#4ade80]'
                          : 'bg-[#1e293b]/80 border-[#fed7aa]/60'
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </button>
        );
      })()}

      {/* INTERACTIVE TACTILE GESTURE CUES (Tahina, Chili Shake, Spice Shake, Pepsi Cap Flick) */}
      {state.sandwich.tahinaDrawing && (
        <div
          data-tahina-guide="true"
          className="absolute left-1/2 -translate-x-1/2 pointer-events-none flex flex-col items-center gap-2 z-20"
          style={{ bottom: 'calc(var(--safe-bottom) + 11%)' }}
        >
          {state.tutorialStep === 'draw_tahina' && (
            <div className="relative w-36 h-10 flex items-center justify-center">
              <div className="w-28 h-2 rounded-full bg-[#ffd966]/35 border border-[#ffd966]/70" />
              <div className="absolute animate-tahina-swipe flex items-center justify-center w-9 h-9 rounded-full bg-[#f5b82e] border-2 border-[#fff8dc] text-[#2b1206] shadow-[0_0_16px_rgba(255,213,79,0.95)]">
                <Hand className="w-5 h-5" />
              </div>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <div className="px-3.5 py-1.5 rounded-2xl bg-[#24130b]/96 border-2 border-[#ffd966] shadow-[0_10px_22px_rgba(0,0,0,0.55)] flex items-center gap-2 whitespace-nowrap">
              <TahinaBadgeIcon wantsTahina size={18} />
              <span className="text-xs font-black text-[#fff5df]">
                {state.tutorialStep === 'draw_tahina'
                  ? 'اسحب صباعك على الساندوتش ← →'
                  : 'اسحب لرش الطحينة ↔'}
              </span>
            </div>
            {state.tutorialStep !== 'draw_tahina' && (
              <button
                type="button"
                data-cancel-tahina="true"
                aria-label="سيب الطحينة"
                onClick={onCancelTopping}
                className="pointer-events-auto px-3 py-1.5 rounded-2xl bg-[#991b1b]/95 hover:bg-[#b91c1c] border-2 border-[#fca5a5] text-white text-xs font-black shadow-lg cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
              >
                سيبها ✕
              </button>
            )}
          </div>
          <div className="w-44 h-2.5 rounded-full bg-[#24130b] border border-[#f5b82e]/80 overflow-hidden p-[1px]">
            <div
              className="h-full rounded-full bg-[#fff8e7] transition-[width] duration-75"
              style={{ width: `${Math.round(state.sandwich.tahinaProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {state.sandwich.chiliShaking && (
        <div
          data-chili-guide="true"
          className="absolute left-1/2 -translate-x-1/2 pointer-events-none flex flex-col items-center gap-1.5 z-20"
          style={{ bottom: 'calc(var(--safe-bottom) + 11%)' }}
        >
          <div className="flex items-center gap-1.5">
            <div className="px-3.5 py-1.5 rounded-2xl bg-[#450a0a]/96 border-2 border-[#f87171] shadow-lg flex items-center gap-2 whitespace-nowrap">
              <ChiliBadgeIcon size={18} />
              <span className="text-xs font-black text-[#fee2e2]">
                هزّ الشطة يمين وشمال ↔ 🌶️
              </span>
            </div>
            <button
              type="button"
              data-cancel-chili="true"
              aria-label="سيب الشطة"
              onClick={onCancelTopping}
              className="pointer-events-auto px-3 py-1.5 rounded-2xl bg-[#991b1b]/95 hover:bg-[#b91c1c] border-2 border-[#fca5a5] text-white text-xs font-black shadow-lg cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
            >
              سيبها ✕
            </button>
          </div>
          <div className="w-44 h-2.5 rounded-full bg-[#24130b] border border-[#ef4444]/80 overflow-hidden p-[1px]">
            <div
              className="h-full rounded-full bg-[#ef4444] transition-[width] duration-75"
              style={{ width: `${Math.round(state.sandwich.chiliProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {state.seasoningActive && (
        <div
          data-seasoning-guide="true"
          className="absolute left-1/2 -translate-x-1/2 pointer-events-none flex flex-col items-center gap-1.5 z-20"
          style={{ bottom: 'calc(var(--safe-bottom) + 11%)' }}
        >
          <div className="flex items-center gap-1.5">
            <div className="px-3.5 py-1.5 rounded-2xl bg-[#451a03]/96 border-2 border-[#fbbf24] shadow-lg flex items-center gap-2 whitespace-nowrap">
              <SpiceRefillIcon size={18} />
              <span className="text-xs font-black text-[#fef3c7]">
                هزّ التوابل فوق الصاج ↔ 🧂
              </span>
            </div>
            <button
              type="button"
              data-cancel-seasoning="true"
              aria-label="سيب التوابل"
              onClick={onCancelTopping}
              className="pointer-events-auto px-3 py-1.5 rounded-2xl bg-[#991b1b]/95 hover:bg-[#b91c1c] border-2 border-[#fca5a5] text-white text-xs font-black shadow-lg cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
            >
              سيبها ✕
            </button>
          </div>
          <div className="w-44 h-2.5 rounded-full bg-[#24130b] border border-[#f5b82e]/80 overflow-hidden p-[1px]">
            <div
              className="h-full rounded-full bg-[#fbbf24] transition-[width] duration-75"
              style={{ width: `${Math.round(state.seasoningProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {state.drinkPrep.activeDrink === 'pepsi' && !state.drinkPrep.pepsiUncapped && (
        <div
          data-pepsi-guide="true"
          className="absolute left-1/2 -translate-x-1/2 pointer-events-none flex flex-col items-center gap-1.5 z-20"
          style={{ bottom: 'calc(var(--safe-bottom) + 12%)' }}
        >
          <div className="px-3.5 py-1.5 rounded-2xl bg-[#1e3a8a]/96 border-2 border-[#93c5fd] shadow-lg flex items-center gap-2 whitespace-nowrap animate-bounce">
            <DrinkIcon drink="pepsi" size={18} />
            <span className="text-xs font-black text-white">
              اسحب لفوق ↑ عشان تفتح غطاء البيبسي!
            </span>
          </div>
        </div>
      )}

      {/* BOUNCING GLOWING TUTORIAL ARROW / FINGER TAP INDICATOR */}
      {tutorialPointerPos && (
        <div
          data-tutorial-pointer={tutorialMeta?.targetStation ?? ''}
          className="absolute -translate-x-1/2 -translate-y-full pointer-events-none z-20 flex flex-col items-center"
          style={{
            left: `${Math.max(10, Math.min(90, tutorialPointerPos.x))}%`,
            top: `${Math.max(24, Math.min(84, tutorialPointerPos.y))}%`,
          }}
        >
          <div className="animate-tutorial-bounce flex flex-col items-center">
            <div className="w-9 h-9 rounded-full bg-[#f5b82e] border-[2.5px] border-[#fffbeb] shadow-[0_0_18px_rgba(250,204,21,0.95)] flex items-center justify-center text-[#2b1206]">
              <ArrowDown className="w-5 h-5 stroke-[3.2]" />
            </div>
          </div>
          <div className="mt-1 w-6 h-2.5 rounded-full bg-[#ffd966]/70 border border-[#fffbeb] animate-ping" />
        </div>
      )}

      {/* BOUNCING POINTER FOR FIRST-TIME EMPTY SLOT REFILL HINT */}
      {showRefillHint && refillPointerAnchor?.visible && (
        <div
          data-refill-pointer={refillTargetStation ?? ''}
          className="absolute -translate-x-1/2 -translate-y-full pointer-events-none z-20 flex flex-col items-center"
          style={{
            left: `${Math.max(10, Math.min(90, refillPointerAnchor.x))}%`,
            top: `${Math.max(24, Math.min(84, refillPointerAnchor.y - 3))}%`,
          }}
        >
          <div className="animate-tutorial-bounce w-8 h-8 rounded-full bg-[#f97316] border-2 border-[#fff7ed] shadow-[0_0_16px_rgba(249,115,22,0.95)] flex items-center justify-center text-white">
            <ArrowDown className="w-4 h-4 stroke-[3.2]" />
          </div>
        </div>
      )}

      {/* ACHIEVEMENT UNLOCK SLIDE-DOWN TOAST */}
      {achievementToast && (
        <div
          key={`ach-${achievementToast.id}`}
          dir="rtl"
          data-achievement-toast="true"
          className="absolute left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3.5 py-2 rounded-2xl bg-[#27140a]/96 border-2 border-[#fde047] shadow-[0_10px_28px_rgba(0,0,0,0.65)] flex items-center gap-2 animate-modal-pop whitespace-nowrap"
          style={{ top: 'calc(var(--safe-top) + 12px)' }}
        >
          <Trophy className="w-4 h-4 text-[#fde047] shrink-0" />
          <span className="text-xs font-black text-[#fff7e6]">
            {achievementToast.icon} إنجاز جديد: {achievementToast.title}!
          </span>
          <span className="px-1.5 py-0.5 rounded-md bg-[#f5b82e] text-[#2b1206] text-[10px] font-black tabular-nums">
            +{achievementToast.reward} ج.م
          </span>
        </div>
      )}

      {/* SMART LOW-FPS PERFORMANCE WARNING TOAST (Dismissible forever via ignoreFpsWarning) */}
      {lowFpsWarningVisible && (
        <div
          dir="rtl"
          data-low-fps-toast="true"
          className="absolute left-1/2 -translate-x-1/2 z-[35] pointer-events-auto flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-2xl bg-[#1f110a]/96 border-2 border-[#fbbf24] shadow-[0_12px_28px_rgba(0,0,0,0.72)] max-w-[92%] animate-modal-pop"
          style={{
            top: landscapeMode
              ? 'calc(var(--safe-top) + 8px)'
              : tutorialMeta || showRefillHint
                ? 'calc(var(--safe-top) + 116px)'
                : 'calc(var(--safe-top) + 66px)',
          }}
        >
          <span className="text-[11.5px] font-black text-[#fef3c7] whitespace-nowrap">
            الفريمات قليلة ⚡ قلل الجرافيك من الإعدادات
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-low-fps-apply="true"
              onClick={onApplyLowGraphics}
              className="px-2.5 py-1 rounded-xl bg-[#f5b82e] hover:bg-[#fbbf24] text-[#2b1206] text-[10.5px] font-black border border-[#fff4cc] cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
            >
              تقليل الجرافيك ⚙️
            </button>
            <button
              type="button"
              data-low-fps-ignore="true"
              onClick={onIgnoreFpsWarning}
              className="px-2 py-1 rounded-xl bg-[#3d2113] hover:bg-[#4d2918] text-[#e6c8a0] text-[10.5px] font-black border border-[#f5b82e]/40 cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
            >
              تجاهل ✕
            </button>
          </div>
        </div>
      )}

      {/* NON-INTRUSIVE SINGLE TOP TOAST PILL */}
      {toast && (
        <div
          key={`toast-${toast.id}`}
          dir="rtl"
          data-toast-pill="true"
          className={`animate-top-toast absolute left-1/2 z-20 pointer-events-none px-3.5 py-1 rounded-full font-extrabold text-[12px] leading-snug shadow-[0_6px_16px_rgba(0,0,0,0.45)] border whitespace-nowrap max-w-[90%] truncate ${
            toast.tone === 'gold'
              ? 'bg-[#f5b82e]/95 border-[#fff4cc] text-[#351406]'
              : toast.tone === 'waiter'
                ? 'bg-[#166534]/95 border-[#86efac] text-[#f0fdf4]'
                : toast.tone === 'red'
                  ? 'bg-[#991b1b]/95 border-[#fecaca] text-white'
                  : 'bg-[#24130b]/92 border-[#f5b82e]/75 text-[#fff6e3]'
          }`}
          style={{
            top: 'calc(var(--safe-top) + 64px)',
          }}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
};
