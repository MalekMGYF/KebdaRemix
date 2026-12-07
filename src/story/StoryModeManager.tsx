import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CheckSquare,
  Hand,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CommunityCreditsModal } from '../components/CommunityCreditsModal';
import { OfflineBanner } from '../components/OfflineBanner';
import {
  GameSettings,
  getRendererPerformanceProfile,
  loadSettings,
  OrientationPreference,
  resolveOrientationStage,
  saveSettings,
} from '../game/settings';
import { CommunityContributorId } from '../game/types';
import { lockScreenOrientation, unlockScreenOrientation } from '../utils/orientation';
import { buildEgyptianCity, BuiltEgyptianCity, CITY_LANDMARKS } from './CityBuilder';
import {
  ActiveCustomerTicket,
  CityCustomerManager,
  ProjectedCustomerBubble,
} from './CityCustomerManager';
import {
  FirstPersonController,
  VirtualJoystickVisualState,
} from './FirstPersonController';
import {
  COOKING_INTERACT_REACH_M,
  FirstPersonHandRig,
  getVenueAnchorForTier,
  InWorldKitchenRig,
  KitchenInteractKind,
  KitchenTargetMeta,
} from './InWorldKitchenRig';
import { MorningHoseRig } from './MorningHoseRig';
import {
  advanceHoseSprayPatches,
  createInitialHosePatches,
  HOSE_LOCAL_POS,
  isMorningHoseBlessingActive,
  isMorningHoseCleanedToday,
  isMorningHoseFeatureAvailable,
  shouldShowMorningHoseHint,
} from './morningHoseLogic';
import { OrderItemIcon } from './OrderItemIcon';
import {
  advanceGrillSlots,
  applyToppingToHeld,
  BREAD_META,
  createInitialGrillSlots,
  discardHeldItem,
  dropMeatOnGrill,
  evaluateOrderChecklist,
  formatHeldItemArabic,
  HeldItemState,
  LiveGrillSlot,
  MEAT_META,
  pickUpBread,
  scoopMeatFromGrill,
  stirGrillSlot,
  TOPPING_META,
} from './liveCookingLogic';
import { StoryAudioEngine, StoryMusicState, StoryMusicTrackId } from './StoryAudio';
import { StoryDialogue } from './StoryDialogue';
import { StoryMiniMap } from './StoryMiniMap';
import {
  ExpressDeliveryState,
  IncomingMilestoneCall,
  PhoneFastTravelDest,
  StoryPhone,
} from './StoryPhone';
import { StoryShopModal } from './StoryShopModal';
import {
  advanceStoryClock,
  formatStoryTimeArabic,
  sampleDayLighting,
  STORY_DAY_START_HOUR,
  STORY_LAST_CALL_HOUR,
  STORY_NIGHT_FAST_TRAVEL_HOUR,
} from './storyDayCycle';
import {
  advanceContractProgress,
  appendWalletTransaction,
  applyMarketShopPurchase,
  applyQahwaRestHour,
  BLOGGER_TREND_DURATION_SEC,
  buildMorningPhoneMessages,
  clampVital,
  COLD_DRINK_SALE_BONUS_EGP,
  computeSpatialSizzleGain,
  computeVitalDrain,
  COUNTER_DIRT_THRESHOLD,
  declineNeighborhoodContract,
  DEFAULT_INITIAL_BREAD_STOCK,
  DEFAULT_INITIAL_EXTRAS_STOCK,
  DEFAULT_INITIAL_MEAT_STOCK,
  DRINK_BOOST_DURATION_SEC,
  DRINK_ENERGY_GAIN,
  EAT_SANDWICH_ENERGY_GAIN,
  EAT_SANDWICH_HUNGER_GAIN,
  EXPRESS_DELIVERY_SECONDS,
  generateDailyContracts,
  generateReviewForDelivery,
  getCookingSpeedMultiplier,
  getExpressDeliveryCost,
  getLowStockWarning,
  getMovementSpeedMultiplier,
  getRestockCrateAmount,
  getRestockCrateBasePrice,
  getRushHourStatus,
  getSleepRecoveryForHousing,
  LOW_STOCK_THRESHOLD,
  MAX_BREAD_STOCK,
  MAX_EXTRAS_STOCK,
  MAX_MEAT_STOCK,
  shouldAutoRefillUncleAhmedStock,
  STREET_DRINK_PRICE,
} from './storyLifeSim';
import {
  buyStoryBusinessTier,
  buyStoryEquipment,
  buyStoryHousingTier,
  buyStoryIngredient,
  canExitApartment,
  CHAPTER4_CHALLENGE_BONUS,
  CHAPTER4_CHALLENGE_TARGET_ORDERS,
  createNewStorySave,
  DEFAULT_STORY_PLAYER_NAME,
  DREAM_VILLA_GOAL_CASH,
  EquipmentUpgradeId,
  getActiveStoryObjectiveLabel,
  getChapter1EvictionCutscene,
  getChapter1Objectives,
  getChapter2BenefactorCutscene,
  getChapter3UncleAhmedCutscene,
  getChapter4LandlordPlotCutscene,
  getChapter4VictoryCutscene,
  getChapter5PlotTwistCutscene,
  getChapter6PowerOutageCutscene,
  getChapter7WeddingFinaleCutscene,
  getHousingTipBonusPct,
  isReadyForDreamVillaFinale,
  loadStorySave,
  resetStorySave,
  sanitizeStoryPlayerName,
  saveStorySave,
  shouldTriggerChapter6Outage,
  TIER3_RESTAURANT_COST,
} from './storySave';
import {
  ApartmentBuiltScene,
  buildApartmentScene,
  buildHomeInteriorScene,
  StoryBuiltScene,
} from './storyScenes';
import {
  BusinessTier,
  DialogueLine,
  GpsTargetPin,
  HousingTier,
  InteractivePoint,
  MiniMapBlip,
  PhoneAppId,
  PhoneChatQuickReply,
  PhoneContactId,
  PhoneMessage,
  PhoneWallpaperId,
  SleepRecapData,
  StockCrateKind,
  StoryIngredientId,
  StorySaveData,
  StorySceneId,
  StoryShopId,
} from './storyTypes';

interface StoryModeManagerProps {
  settings: GameSettings;
  onUpdateSettings?: (next: GameSettings) => void;
  onExitToMainMenu: () => void;
}

type StoryScreenPhase = 'entry' | 'name_input' | 'playing';

interface ActiveCutsceneState {
  id: string;
  lines: DialogueLine[];
  index: number;
  cinematicLetterbox: boolean;
}

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const unmasked = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const raw = String(gl.getParameter(gl.RENDERER) ?? '');
    return /SwiftShader|llvmpipe|Software|Mesa/i.test(`${unmasked} ${raw}`);
  } catch {
    return false;
  }
}

function getWorkLandmark(businessTier: BusinessTier): { x: number; z: number } {
  if (businessTier === 0) return CITY_LANDMARKS.uncleAhmedCart;
  if (businessTier === 1 || businessTier === 2) return CITY_LANDMARKS.playerBusinessPlot;
  return CITY_LANDMARKS.tier3Restaurant;
}

function getHomeLandmark(housingTier: HousingTier): { x: number; z: number } {
  if (housingTier === 0) return CITY_LANDMARKS.cardboardBed;
  if (housingTier === 1) return CITY_LANDMARKS.rooftopDoor;
  if (housingTier === 2) return CITY_LANDMARKS.apartmentDoor;
  return CITY_LANDMARKS.dreamVilla;
}

function getHomeSceneForTier(housingTier: HousingTier): StorySceneId {
  if (housingTier === 1) return 'home_rooftop';
  if (housingTier === 2) return 'home_apartment';
  if (housingTier >= 3) return 'home_villa';
  return 'city';
}

function getQuestTargetLandmark(save: StorySaveData): { x: number; z: number } | null {
  if (save.scene !== 'city') return null;
  if (save.activeGpsTarget) {
    return { x: save.activeGpsTarget.x, z: save.activeGpsTarget.z };
  }
  if (save.chapter === 2 && !save.chapter2Slept) return CITY_LANDMARKS.cardboardBed;
  if (save.chapter === 3 && !save.chapter3MetUncleAhmed) return CITY_LANDMARKS.uncleAhmedCart;
  if (save.businessTier === 1 && !save.chapter4CutsceneDone) return CITY_LANDMARKS.playerBusinessPlot;
  if (save.businessTier === 2 && !save.chapter5CutsceneDone) return CITY_LANDMARKS.playerBusinessPlot;
  if (isReadyForDreamVillaFinale(save)) return CITY_LANDMARKS.brokerShop;
  if (save.timeOfDayHours >= STORY_LAST_CALL_HOUR) return getHomeLandmark(save.housingTier);
  if (save.sandboxUnlocked) return null;
  return getWorkLandmark(save.businessTier);
}

/**
 * Complete Story Mode Orchestrator (Parts 1–4):
 * - Automatic Landscape Lock + Portrait Warning Overlay
 * - Save/Load/Reset & Player Name Injection (`kebda_story_save_v1`)
 * - Isolated Three.js Renderer (60 FPS Mobile + Software WebGL safe + Zero Leaks)
 * - Chapters 1–7 Full Story Arc, 5-District Egyptian City, Rotating Mini-Map,
 *   7-Minute Day/Night Cycle, Interactive Street Shops, Enterable Homes,
 *   Widescreen Cooking Mode, Wedding Fireworks Finale & Endless Sandbox.
 */
export const StoryModeManager: React.FC<StoryModeManagerProps> = ({
  settings,
  onUpdateSettings,
  onExitToMainMenu,
}) => {
  const [existingSave, setExistingSave] = useState<StorySaveData | null>(() => loadStorySave());
  const [phase, setPhase] = useState<StoryScreenPhase>('entry');
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [nameInput, setNameInput] = useState<string>('');
  const [save, setSave] = useState<StorySaveData | null>(null);

  // Viewport size tracking combined with user OrientationPreference for Portrait vs Landscape HUD layout
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  // Gameplay UI overlays (ONE unified live Story HUD — never mounts Classic Mode!)
  const [cutscene, setCutscene] = useState<ActiveCutsceneState | null>(null);
  const [activeInteractLabel, setActiveInteractLabel] = useState<string | null>(null);
  const [hasInteractTarget, setHasInteractTarget] = useState(false);
  const [isShopOpen, setIsShopOpen] = useState(false);
  const [starRating, setStarRating] = useState(4.5);
  const [heldItem, setHeldItem] = useState<HeldItemState>({ kind: 'none' });
  const [customerBubbles, setCustomerBubbles] = useState<ProjectedCustomerBubble[]>([]);
  const [openShop, setOpenShop] = useState<StoryShopId | null>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneInitialApp, setPhoneInitialApp] = useState<PhoneAppId>('home');
  const [pushNotif, setPushNotif] = useState<{
    id: number;
    title: string;
    body: string;
    app: PhoneAppId;
    icon: string;
  } | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingMilestoneCall | null>(null);
  const [musicState, setMusicState] = useState<StoryMusicState>({
    trackId: 'silent',
    playing: false,
    volume: 0.55,
  });
  const [stirrableSlotIdx, setStirrableSlotIdx] = useState<number | null>(null);
  const [activeOrderTickets, setActiveOrderTickets] = useState<ActiveCustomerTicket[]>([]);
  const [drinkBoostRemaining, setDrinkBoostRemaining] = useState(0);
  const [viralTrendRemaining, setViralTrendRemaining] = useState(0);
  const [nearCart, setNearCart] = useState(false);
  const [missionExpanded, setMissionExpanded] = useState(false);
  const [stockExpanded, setStockExpanded] = useState(false);
  const [paused, setPaused] = useState(false);
  const [creditsModalOpen, setCreditsModalOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [fadeOpacity, setFadeOpacity] = useState(0);
  const [toastText, setToastText] = useState<string | null>(null);
  const [sleepRecap, setSleepRecap] = useState<SleepRecapData | null>(null);
  const [storyCompleteOpen, setStoryCompleteOpen] = useState(false);
  const [blackoutVisual, setBlackoutVisual] = useState(false);
  const [tapRipple, setTapRipple] = useState<{ id: number; x: number; y: number } | null>(null);
  const [expressDelivery, setExpressDelivery] = useState<ExpressDeliveryState | null>(null);
  const [fleeingRunner, setFleeingRunner] = useState<{
    npcId: number;
    owedPayout: number;
    remainingSec: number;
  } | null>(null);
  const [hoseProgressPct, setHoseProgressPct] = useState(0);
  const [isSprayingHose, setIsSprayingHose] = useState(false);
  const [morningHoseHintVisible, setMorningHoseHintVisible] = useState(false);
  const pushNotifTimerRef = useRef<number | null>(null);
  const [joystickVisual, setJoystickVisual] = useState<VirtualJoystickVisualState>({
    active: false,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
    sprinting: false,
    sprintLocked: false,
    deflection: 0,
  });

  // Throttled Mini-Map pose (~10 Hz)
  const [miniMapPose, setMiniMapPose] = useState({ x: 0, z: 0, yaw: 0 });

  // Refs for stable WebGL lifecycle
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<StoryAudioEngine | null>(null);
  const controllerRef = useRef<FirstPersonController | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const kitchenRigRef = useRef<InWorldKitchenRig | null>(null);
  const morningHoseRigRef = useRef<MorningHoseRig | null>(null);
  const handRigRef = useRef<FirstPersonHandRig | null>(null);
  const customerMgrRef = useRef<CityCustomerManager | null>(null);
  const builtInteriorRef = useRef<(StoryBuiltScene & Partial<ApartmentBuiltScene>) | null>(null);
  const builtCityRef = useRef<BuiltEgyptianCity | null>(null);
  const raycasterRef = useRef<THREE.Raycaster>(new THREE.Raycaster());
  const grillSlotsRef = useRef<LiveGrillSlot[]>(createInitialGrillSlots(false));
  const hosePatchesRef = useRef<number[]>(createInitialHosePatches(false));
  const hoseSprayingRef = useRef<boolean>(false);
  const tukTukSplashCooldownRef = useRef<number>(0);
  const tapRippleTimerRef = useRef<number | null>(null);
  const resizeStoryStageRef = useRef<(() => void) | null>(null);

  const saveRef = useRef<StorySaveData | null>(save);
  saveRef.current = save;

  const cutsceneRef = useRef<ActiveCutsceneState | null>(cutscene);
  cutsceneRef.current = cutscene;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const openShopRef = useRef(openShop);
  openShopRef.current = openShop;
  const phoneOpenRef = useRef(phoneOpen);
  phoneOpenRef.current = phoneOpen;
  const drinkBoostRef = useRef(drinkBoostRemaining);
  drinkBoostRef.current = drinkBoostRemaining;
  const viralTrendRef = useRef(viralTrendRemaining);
  viralTrendRef.current = viralTrendRemaining;
  const isShopOpenRef = useRef(isShopOpen);
  isShopOpenRef.current = isShopOpen;
  const starRatingRef = useRef(starRating);
  starRatingRef.current = starRating;
  const heldItemRef = useRef<HeldItemState>(heldItem);
  heldItemRef.current = heldItem;
  const sleepRecapRef = useRef(sleepRecap);
  sleepRecapRef.current = sleepRecap;
  const storyCompleteRef = useRef(storyCompleteOpen);
  storyCompleteRef.current = storyCompleteOpen;
  const blackoutRef = useRef(blackoutVisual);
  blackoutRef.current = blackoutVisual;
  const expressDeliveryRef = useRef<ExpressDeliveryState | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const adam878443Enabled = Boolean(settings.communityToggles?.adam878443 ?? true);
  const adam878443EnabledRef = useRef(adam878443Enabled);
  adam878443EnabledRef.current = adam878443Enabled;

  const pendingCityPoseRef = useRef<{ x: number; z: number; yaw: number; pitch?: number } | null>(
    null,
  );
  const toastTimerRef = useRef<number | null>(null);
  const customerBlipTimerRef = useRef<number | null>(null);
  const cleanTimerRef = useRef<number | null>(null);
  const eatTimerRef = useRef<number | null>(null);
  const tiredHintCooldownRef = useRef<number>(0);
  const lowStockHintCooldownRef = useRef<number>(0);
  const lastCallToastDayRef = useRef<number>(-1);
  const villaReadyToastShownRef = useRef<boolean>(false);
  const wardrobeOpenRef = useRef<boolean>(false);
  const fridgeOpenRef = useRef<boolean>(false);
  const exitDoorOpenRef = useRef<boolean>(false);
  const activeTargetRef = useRef<
    | { kind: 'kitchen'; meta: KitchenTargetMeta }
    | { kind: 'hose' }
    | { kind: 'customer'; npcId: number }
    | { kind: 'landmark'; point: InteractivePoint }
    | null
  >(null);
  const onInteractActionRef = useRef<() => void>(() => {});
  const onTapScreenRef = useRef<(clientX: number, clientY: number) => void>(() => {});

  const showToast = useCallback((msg: string, durationMs = 2800) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToastText(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToastText(null);
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  const commitSave = useCallback((updater: (prev: StorySaveData) => StorySaveData) => {
    setSave((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveRef.current = next;
      saveStorySave(next);
      return next;
    });
  }, []);

  const activeOrientationPref: OrientationPreference =
    settings.orientationPreference ?? (settings.landscapeMode ? 'landscape' : 'auto');
  const storyStageLayout = resolveOrientationStage(
    activeOrientationPref,
    viewportSize.width,
    viewportSize.height,
  );
  const isPortrait = !storyStageLayout.isLandscapeLayout;
  const isRotated90 = storyStageLayout.isRotated90;

  const handleChangeStoryOrientation = useCallback(
    (pref: OrientationPreference) => {
      const nextSettings: GameSettings = {
        ...settings,
        orientationPreference: pref,
        landscapeMode: pref === 'landscape',
      };
      if (onUpdateSettings) {
        onUpdateSettings(nextSettings);
      } else {
        saveSettings(nextSettings);
      }
      if (pref === 'landscape') {
        void lockScreenOrientation('landscape', { requestFullscreen: true });
      } else if (pref === 'portrait') {
        void lockScreenOrientation('portrait', { requestFullscreen: true });
      } else {
        void unlockScreenOrientation();
      }
    },
    [onUpdateSettings, settings],
  );

  // Sync rotated-90 touch mapping & resize WebGL renderer whenever rotated stage geometry updates
  useEffect(() => {
    controllerRef.current?.setRotated90(isRotated90);
    resizeStoryStageRef.current?.();
  }, [isRotated90, storyStageLayout.stageWidth, storyStageLayout.stageHeight]);

  // 1. Apply ONLY user-chosen screen orientation ('auto' never forces rotation; adapts cleanly in Portrait & Landscape)
  useEffect(() => {
    document.body.dataset.state = 'playing';

    if (activeOrientationPref === 'landscape') {
      void lockScreenOrientation('landscape', { requestFullscreen: false });
    } else if (activeOrientationPref === 'portrait') {
      void lockScreenOrientation('portrait', { requestFullscreen: false });
    } else {
      void unlockScreenOrientation();
    }

    const checkOrientation = () => {
      setViewportSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    checkOrientation();

    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);

    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
      void unlockScreenOrientation();
    };
  }, [activeOrientationPref]);

  // 2. Initialize isolated StoryAudioEngine once
  useEffect(() => {
    const audio = new StoryAudioEngine();
    audio.setVolume(settings.sfxVolume);
    audio.setMenuMusicVolume(settings.radioVolume ?? 0.55);
    audioRef.current = audio;
    return () => {
      if (customerBlipTimerRef.current !== null) {
        window.clearInterval(customerBlipTimerRef.current);
        customerBlipTimerRef.current = null;
      }
      if (cleanTimerRef.current !== null) window.clearTimeout(cleanTimerRef.current);
      if (eatTimerRef.current !== null) window.clearTimeout(eatTimerRef.current);
      if (tapRippleTimerRef.current !== null) window.clearTimeout(tapRippleTimerRef.current);
      if (pushNotifTimerRef.current !== null) window.clearTimeout(pushNotifTimerRef.current);
      audio.dispose();
      audioRef.current = null;
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, [settings.sfxVolume]);

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    audioRef.current?.setMenuMusicVolume(settings.radioVolume ?? 0.55);
  }, [settings.radioVolume]);

  const storyMenuMusicActive = phase === 'entry' || phase === 'name_input';

  useEffect(() => {
    audioRef.current?.setMenuMusicActive(storyMenuMusicActive);
  }, [storyMenuMusicActive]);

  useEffect(() => {
    if (!storyMenuMusicActive) return;
    const unlockStoryMenuAudio = () => {
      audioRef.current?.unlock();
    };
    window.addEventListener('pointerdown', unlockStoryMenuAudio, { capture: true, passive: true });
    window.addEventListener('keydown', unlockStoryMenuAudio, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockStoryMenuAudio, { capture: true });
      window.removeEventListener('keydown', unlockStoryMenuAudio, { capture: true });
    };
  }, [storyMenuMusicActive]);

  const stopHoseSpray = useCallback(() => {
    hoseSprayingRef.current = false;
    setIsSprayingHose(false);
    audioRef.current?.setWaterSprayActive(false);
    handRigRef.current?.setSprayActive(false);
  }, []);

  // Sync hose ground patch progress whenever save loads or a new morning begins
  useEffect(() => {
    if (!save) return;
    const done = isMorningHoseCleanedToday(save);
    hosePatchesRef.current = createInitialHosePatches(done);
    setHoseProgressPct(done ? 100 : 0);
  }, [save?.day, save?.morningHoseCleanedDay]);

  // Immediately stop spray sound/particles on pause, modal open, drop, or toggling @adam878443 OFF mid-session
  useEffect(() => {
    if (
      !adam878443Enabled ||
      paused ||
      Boolean(openShop) ||
      phoneOpen ||
      Boolean(cutscene) ||
      Boolean(sleepRecap) ||
      storyCompleteOpen ||
      heldItem.kind !== 'hose_nozzle'
    ) {
      stopHoseSpray();
    }
    if (!adam878443Enabled) {
      setMorningHoseHintVisible(false);
      morningHoseRigRef.current?.setEnabled(false);
      if (heldItemRef.current.kind === 'hose_nozzle') {
        heldItemRef.current = { kind: 'none' };
        setHeldItem({ kind: 'none' });
      }
    }
  }, [
    adam878443Enabled,
    cutscene,
    heldItem.kind,
    openShop,
    paused,
    phoneOpen,
    sleepRecap,
    stopHoseSpray,
    storyCompleteOpen,
  ]);

  // Release guard so pointerup/blur outside the spray button can never leave the hose stuck spraying
  useEffect(() => {
    if (!isSprayingHose) return;
    const handleRelease = () => {
      stopHoseSpray();
    };
    window.addEventListener('pointerup', handleRelease);
    window.addEventListener('pointercancel', handleRelease);
    window.addEventListener('blur', handleRelease);
    return () => {
      window.removeEventListener('pointerup', handleRelease);
      window.removeEventListener('pointercancel', handleRelease);
      window.removeEventListener('blur', handleRelease);
    };
  }, [isSprayingHose, stopHoseSpray]);

  const handleToggleCommunityFeatureInStory = useCallback(
    (id: CommunityContributorId) => {
      const curSettings = settingsRef.current;
      const nextSettings: GameSettings = {
        ...curSettings,
        communityToggles: {
          ...curSettings.communityToggles,
          [id]: !curSettings.communityToggles[id],
        },
      };
      saveSettings(nextSettings);
      onUpdateSettings?.(nextSettings);
    },
    [onUpdateSettings],
  );

  // Keep starRating state mirrored with persistent save.starRating
  useEffect(() => {
    if (save && typeof save.starRating === 'number') {
      setStarRating(save.starRating);
      starRatingRef.current = save.starRating;
    }
  }, [save?.starRating]);

  // 3. Smooth fade transition helper
  const runFadeTransition = useCallback((midAction: () => void, holdMs = 420) => {
    setFadeOpacity(1);
    window.setTimeout(() => {
      midAction();
      window.setTimeout(() => {
        setFadeOpacity(0);
      }, holdMs);
    }, 420);
  }, []);

  // 4. Cutscene launcher
  const startCutscene = useCallback(
    (id: string, lines: DialogueLine[], cinematicLetterbox = true) => {
      audioRef.current?.unlock();
      audioRef.current?.stopVoiceBlip();
      audioRef.current?.updateAmbientSizzle(0);
      setOpenShop(null);
      setPhoneOpen(false);
      setPaused(false);
      setCutscene({ id, lines, index: 0, cinematicLetterbox });
      if (lines[0]?.cameraLookAt) {
        controllerRef.current?.setCutsceneLookAt(lines[0].cameraLookAt);
      }
    },
    [],
  );

  // 5. Trigger Chapter 1 Eviction Cutscene upon entering Chapter 1 apartment fresh
  const triggerChapter1Opening = useCallback(
    (playerName: string) => {
      setFadeOpacity(1);
      window.setTimeout(() => {
        setFadeOpacity(0);
        audioRef.current?.unlock();
        audioRef.current?.playDoorKnock();
        controllerRef.current?.triggerCameraShake(0.032, 0.55);
        showToast('خبط.. خبط.. خبط! 🚪', 1500);
        window.setTimeout(() => {
          startCutscene('ch1_eviction', getChapter1EvictionCutscene(playerName), true);
        }, 900);
      }, 360);
    },
    [showToast, startCutscene],
  );

  // Entry Modal Handlers
  const handleContinueStory = () => {
    audioRef.current?.unlock();
    const loaded = loadStorySave();
    if (!loaded) {
      setPhase('name_input');
      return;
    }
    setSave(loaded);
    saveRef.current = loaded;
    setPhase('playing');
    if (loaded.chapter === 1 && !loaded.chapter1.evictionCutsceneDone) {
      triggerChapter1Opening(loaded.playerName);
    }
  };

  const handleStartNewStoryClick = () => {
    audioRef.current?.unlock();
    if (existingSave && !confirmOverwrite) {
      setConfirmOverwrite(true);
      return;
    }
    setConfirmOverwrite(false);
    setNameInput('');
    setPhase('name_input');
  };

  const handleConfirmName = (e?: React.FormEvent) => {
    e?.preventDefault();
    audioRef.current?.unlock();
    const finalName = sanitizeStoryPlayerName(nameInput);
    resetStorySave();
    const fresh = createNewStorySave(finalName);
    saveStorySave(fresh);
    setExistingSave(fresh);
    setSave(fresh);
    saveRef.current = fresh;
    setPhase('playing');
    triggerChapter1Opening(fresh.playerName);
  };

  // Trigger Chapter 6 Power Outage Cutscene ("ليلة انقطاع النور وتكاتف الحارة")
  const triggerChapter6Outage = useCallback(() => {
    const cur = saveRef.current;
    if (!cur || cur.chapter6OutageDone) return;
    setOpenShop(null);
    setBlackoutVisual(true);
    audioRef.current?.playBreakerTrip();
    controllerRef.current?.triggerCameraShake(0.048, 0.48);
    showToast('تككك.. النور قطع في الشارع كله! ⚡', 2600);
    commitSave((prev) => ({
      ...prev,
      chapter: 6,
      scene: 'city',
      chapter6OutageDone: true,
      chapter6OutageNightActive: true,
    }));
    pendingCityPoseRef.current = {
      x: CITY_LANDMARKS.playerBusinessPlot.x,
      z: 0.4,
      yaw: Math.PI,
      pitch: 0.04,
    };
    window.setTimeout(() => {
      startCutscene(
        'ch6_outage',
        getChapter6PowerOutageCutscene(cur.playerName, [
          CITY_LANDMARKS.playerBusinessPlot.x,
          1.55,
          1.8,
        ]),
        true,
      );
    }, 650);
  }, [commitSave, showToast, startCutscene]);

  // Trigger Chapter 7 Wedding Finale Cutscene
  const triggerChapter7Finale = useCallback(
    (playerName: string) => {
      setOpenShop(null);
      setIsShopOpen(false);
      runFadeTransition(() => {
        pendingCityPoseRef.current = {
          x: CITY_LANDMARKS.villaFinaleCamera.x,
          z: CITY_LANDMARKS.villaFinaleCamera.z,
          yaw: 0,
          pitch: 0.08,
        };
        commitSave((prev) => ({
          ...prev,
          chapter: 7,
          scene: 'city',
          timeOfDayHours: 21.0,
        }));
        window.setTimeout(() => {
          audioRef.current?.playFireworkBurst();
          startCutscene(
            'ch7_wedding_finale',
            getChapter7WeddingFinaleCutscene(playerName, [
              CITY_LANDMARKS.dreamVilla.x,
              1.9,
              CITY_LANDMARKS.dreamVilla.z + 5.5,
            ]),
            true,
          );
        }, 420);
      }, 480);
    },
    [commitSave, runFadeTransition, startCutscene],
  );

  // Advance Cutscene Line or Finish Cutscene
  const handleAdvanceCutscene = useCallback(() => {
    audioRef.current?.stopVoiceBlip();
    setCutscene((prev) => {
      if (!prev) return null;
      const nextIdx = prev.index + 1;
      if (nextIdx < prev.lines.length) {
        const nextLine = prev.lines[nextIdx];
        if (nextLine.cameraLookAt) {
          controllerRef.current?.setCutsceneLookAt(nextLine.cameraLookAt);
        }
        // In Chapter 6, turn on golden neighborhood floodlights on Uncle Ahmed's line!
        if (prev.id === 'ch6_outage' && nextIdx === 1) {
          setBlackoutVisual(false);
          audioRef.current?.playSunriseChord();
        }
        return { ...prev, index: nextIdx };
      }

      // Cutscene finished
      controllerRef.current?.setCutsceneLookAt(null);
      const id = prev.id;

      if (id === 'ch1_eviction') {
        commitSave((s) => ({
          ...s,
          chapter1: { ...s.chapter1, evictionCutsceneDone: true },
        }));
      } else if (id === 'ch2_benefactor') {
        commitSave((s) => ({
          ...s,
          chapter: 3,
          chapter2Slept: true,
          timeOfDayHours: STORY_DAY_START_HOUR,
        }));
        showToast('جاري التوجه لميدان عم أحمد... اتبع العمود الذهبي ⭐', 3600);
      } else if (id === 'ch3_uncle_ahmed') {
        commitSave((s) => ({
          ...s,
          chapter: 3,
          chapter3MetUncleAhmed: true,
        }));
        showToast('اقف ورا العربية واقلب اليافطة لـ "مفتوح 🟢" وابدأ شغلك على الصاج 🔥', 4200);
      } else if (id === 'ch4_landlord_plot') {
        commitSave((s) => ({
          ...s,
          chapter: 4,
          chapter4CutsceneDone: true,
          chapter4ChallengeActive: true,
          chapter4ChallengeServed: 0,
          chapter4ChallengeFailed: false,
        }));
        showToast(
          `تحدي الحاج حنفي بدأ! قدّم ${CHAPTER4_CHALLENGE_TARGET_ORDERS} طلبات سعيدة بدون ما يمشي زبون زعلان 🔥`,
          4200,
        );
      } else if (id === 'ch4_victory') {
        commitSave((s) => ({
          ...s,
          cash: s.cash + CHAPTER4_CHALLENGE_BONUS,
          totalCashEarned: s.totalCashEarned + CHAPTER4_CHALLENGE_BONUS,
          chapter4ChallengeActive: false,
          chapter4ChallengeDone: true,
        }));
        audioRef.current?.playItemCollect();
        showToast(`+${CHAPTER4_CHALLENGE_BONUS.toLocaleString('en-US')} ج.م مكافأة عم أحمد! 🏆`, 3600);
      } else if (id === 'ch5_plot_twist') {
        commitSave((s) => ({
          ...s,
          chapter: 6,
          chapter5CutsceneDone: true,
          chapter5CompletedDay: s.day,
        }));
        showToast('الهدف الكبير اتفتح: المطعم الكبير (60,000) + فيلا الأحلام (150,000) 💍', 4200);
      } else if (id === 'ch6_outage') {
        setBlackoutVisual(false);
        showToast('أهل الحارة نوّروا الشارع! كل الطلبات الليلة بـ ضعف الفلوس (2x) ⚡🔥', 4200);
      } else if (id === 'ch7_wedding_finale') {
        commitSave((s) => ({
          ...s,
          chapter: 7,
          chapter7FinaleDone: true,
          sandboxUnlocked: true,
        }));
        setStoryCompleteOpen(true);
      }

      return null;
    });
  }, [commitSave, showToast]);

  // Push live Smartphone notification toast (visible even when phone is pocketed!)
  const triggerPushNotification = useCallback(
    (title: string, body: string, app: PhoneAppId, icon: string) => {
      const cur = saveRef.current;
      if (cur && !cur.phoneSilentMode) {
        audioRef.current?.playPhonePing();
      }
      setPushNotif({ id: Date.now(), title, body, app, icon });
      if (pushNotifTimerRef.current !== null) {
        window.clearTimeout(pushNotifTimerRef.current);
      }
      pushNotifTimerRef.current = window.setTimeout(() => {
        setPushNotif(null);
        pushNotifTimerRef.current = null;
      }, 4800);
    },
    [],
  );

  // Sleep & Daily Earnings Recap (with Housing Sleep Quality, Morning Messages & Fresh Contracts)
  const triggerNormalSleep = useCallback(() => {
    const cur = saveRef.current;
    if (!cur) return;
    audioRef.current?.playNightCrickets();
    audioRef.current?.updateAmbientSizzle(0);
    const recovery = getSleepRecoveryForHousing(cur.housingTier);
    const nextDay = cur.day + 1;
    const butcherFlashSale = Math.random() < 0.48;
    const morningMessages = buildMorningPhoneMessages({
      day: nextDay,
      chapter: cur.chapter,
      cash: cur.cash,
      playerName: cur.playerName,
      butcherFlashSale,
    });
    const freshContracts = generateDailyContracts(nextDay, cur.unlockedIngredients);

    const recap: SleepRecapData = {
      dayCompleted: cur.day,
      cashEarnedToday: cur.todayEarnings,
      ordersServedToday: cur.todayOrders,
      housingTipBonusPct: getHousingTipBonusPct(cur.housingTier),
      totalCash: cur.cash,
      nextDay,
      sleepRecoveryLabel: recovery.label,
    };
    runFadeTransition(() => {
      stopHoseSpray();
      hosePatchesRef.current = createInitialHosePatches(false);
      setHoseProgressPct(0);
      setMorningHoseHintVisible(false);
      setIsShopOpen(false);
      isShopOpenRef.current = false;
      setHeldItem({ kind: 'none' });
      heldItemRef.current = { kind: 'none' };
      setDrinkBoostRemaining(0);
      drinkBoostRef.current = 0;
      setViralTrendRemaining(0);
      viralTrendRef.current = 0;
      grillSlotsRef.current = createInitialGrillSlots(cur.equipment.extraGrillSlots);
      customerMgrRef.current?.resetAllCustomers();
      const nextScene = getHomeSceneForTier(cur.housingTier);
      if (nextScene === 'city') {
        pendingCityPoseRef.current = {
          x: CITY_LANDMARKS.alleySpawn.x,
          z: CITY_LANDMARKS.alleySpawn.z - 1.2,
          yaw: 0,
        };
      }
      commitSave((prev) => ({
        ...prev,
        day: nextDay,
        timeOfDayHours: STORY_DAY_START_HOUR,
        todayEarnings: 0,
        todayOrders: 0,
        energy: recovery.energy,
        hunger: recovery.hunger,
        morningBuffActive: recovery.morningBuff,
        morningHoseCleanedDay: 0,
        morningHoseBuffDay: 0,
        morningHoseCompletedAtHour: 0,
        butcherFlashSaleDay: butcherFlashSale ? nextDay : prev.butcherFlashSaleDay,
        phoneMessages: [...morningMessages, ...prev.phoneMessages].slice(0, 20),
        dailyContracts: freshContracts,
        chapter6OutageNightActive: false,
        chapter4ChallengeFailed: false,
        chapter4ChallengeServed: prev.chapter4ChallengeActive ? 0 : prev.chapter4ChallengeServed,
        scene: nextScene,
      }));
      if (morningMessages.length > 0) {
        const firstMsg = morningMessages[0];
        window.setTimeout(
          () => triggerPushNotification(firstMsg.senderName, firstMsg.text, 'whatsapp', firstMsg.avatarEmoji),
          650,
        );
      }
      setSleepRecap(recap);
    }, 520);
  }, [commitSave, runFadeTransition, stopHoseSpray]);

  // Short crisp Voice Blip burst for live street customers (always hard-stops right when speech finishes)
  const playCustomerVoiceBurst = useCallback((npcId: number, text: string, tone: 'ordering' | 'happy' | 'angry') => {
    if (customerBlipTimerRef.current !== null) {
      window.clearInterval(customerBlipTimerRef.current);
      customerBlipTimerRef.current = null;
    }
    audioRef.current?.stopVoiceBlip();
    const totalTicks = Math.max(3, Math.min(7, Math.ceil(text.length / 8)));
    const speaker =
      tone === 'angry'
        ? 'landlord'
        : npcId % 3 === 0
          ? 'salma'
          : npcId % 2 === 0
            ? 'benefactor'
            : 'player';
    let tickIdx = 0;
    customerBlipTimerRef.current = window.setInterval(() => {
      if (tickIdx >= totalTicks) {
        if (customerBlipTimerRef.current !== null) {
          window.clearInterval(customerBlipTimerRef.current);
          customerBlipTimerRef.current = null;
        }
        audioRef.current?.stopVoiceBlip();
        return;
      }
      audioRef.current?.playVoiceBlip(speaker, tickIdx * 2 + npcId);
      tickIdx += 1;
    }, 68);
  }, []);

  // Live In-World First-Person Sale Reward Handler
  const handleLiveSaleEarned = useCallback(
    (netAmount: number) => {
      let wonCh4 = false;
      let trigger500Call = false;
      commitSave((prev) => {
        const nextCash = prev.cash + netAmount;
        let nextServedCh4 = prev.chapter4ChallengeServed;
        if (prev.chapter4ChallengeActive && !prev.chapter4ChallengeDone && !prev.chapter4ChallengeFailed) {
          nextServedCh4 += 1;
          if (nextServedCh4 >= CHAPTER4_CHALLENGE_TARGET_ORDERS) {
            wonCh4 = true;
          }
        }
        if (
          nextCash >= 500 &&
          !prev.milestoneCallsDone.includes('call_500_egp') &&
          prev.chapter >= 3
        ) {
          trigger500Call = true;
        }
        return {
          ...prev,
          cash: nextCash,
          totalCashEarned: prev.totalCashEarned + netAmount,
          totalSandwichesServed: prev.totalSandwichesServed + 1,
          todayEarnings: prev.todayEarnings + netAmount,
          todayOrders: prev.todayOrders + 1,
          chapter4ChallengeServed: nextServedCh4,
          walletTransactions: appendWalletTransaction(prev.walletTransactions, {
            label: 'بيع ساندوتش للزبون',
            amount: netAmount,
            timeLabel: formatStoryTimeArabic(prev.timeOfDayHours),
            day: prev.day,
          }),
        };
      });

      if (trigger500Call) {
        const cur = saveRef.current;
        if (cur && !cutsceneRef.current && !openShopRef.current) {
          setIncomingCall({
            id: 'call_500_egp',
            contactId: 'uncle_ahmed',
            callerName: 'عم أحمد 👴',
            callerAvatar: '👴',
            speakerId: 'uncle_ahmed',
            lines: [
              `مبروك يا ${cur.playerName}! عدّيت الـ 500 ج.م في جيبك من شغل إيدك!`,
              'كمّل يا بطل.. اول ما تجمع 2,500 ج.م روح مكتب السمسار واشتري عربيتك الخاصة 🛒🔥',
            ],
            rewardCash: 40,
          });
          setPhoneInitialApp('calls');
          setPhoneOpen(true);
          if (!cur.phoneSilentMode) {
            audioRef.current?.playPhoneRingtone();
          }
        }
      }

      if (wonCh4) {
        const cur = saveRef.current;
        if (cur) {
          startCutscene(
            'ch4_victory',
            getChapter4VictoryCutscene(cur.playerName, [
              CITY_LANDMARKS.uncleAhmedNpc.x,
              1.52,
              CITY_LANDMARKS.uncleAhmedNpc.z,
            ]),
            true,
          );
        }
      }
    },
    [commitSave, startCutscene],
  );

  // Apply full stock crate/sack refill with cheerful chime & sparkle particle burst!
  const applyStockCrateRefill = useCallback(
    (crateType: StockCrateKind, fromDelivery = false) => {
      commitSave((prev) => ({
        ...prev,
        meatStock: crateType === 'meat_crate' ? MAX_MEAT_STOCK : prev.meatStock,
        breadStock: crateType === 'bread_sack' ? MAX_BREAD_STOCK : prev.breadStock,
        extrasStock:
          crateType === 'extras_crate'
            ? MAX_EXTRAS_STOCK
            : (prev.extrasStock ?? DEFAULT_INITIAL_EXTRAS_STOCK),
      }));
      kitchenRigRef.current?.triggerRefillBurst(crateType);
      audioRef.current?.playCrateThud();
      audioRef.current?.playItemCollect();
      handRigRef.current?.triggerMicroPop();
      const prefix = fromDelivery ? 'استلمت الدليفري وفضّيته!' : 'فضّيت البضاعة في العربية!';
      const msg =
        crateType === 'meat_crate'
          ? `${prefix} مخزون الكبدة اتملأ (${MAX_MEAT_STOCK}/${MAX_MEAT_STOCK}) 🥩📦✨`
          : crateType === 'bread_sack'
            ? `${prefix} مخزون العيش اتملأ (${MAX_BREAD_STOCK}/${MAX_BREAD_STOCK}) 🥖📦✨`
            : `${prefix} مخزون الإضافات والتوابل اتملأ (${MAX_EXTRAS_STOCK}/${MAX_EXTRAS_STOCK}) 🌶️📦✨`;
      showToast(msg, 2800);
    },
    [commitSave, showToast],
  );

  // Unload carried Meat Crate, Bread Sack, or Extras Crate into the active Cart/Restaurant
  const unloadCarriedCrate = useCallback(() => {
    const held = heldItemRef.current;
    if (held.kind !== 'stock_crate') return false;
    heldItemRef.current = { kind: 'none' };
    setHeldItem({ kind: 'none' });
    applyStockCrateRefill(held.crateType, false);
    return true;
  }, [applyStockCrateRefill]);

  // Eat currently held cooked sandwich (+45% Hunger, +25% Energy)
  const handleEatHeldSandwich = useCallback(() => {
    const held = heldItemRef.current;
    if (held.kind !== 'sandwich' || held.meat === null) return;
    audioRef.current?.unlock();
    audioRef.current?.playCrunchBite();
    handRigRef.current?.triggerEatAnimation();
    commitSave((prev) => ({
      ...prev,
      hunger: clampVital(prev.hunger + EAT_SANDWICH_HUNGER_GAIN),
      energy: clampVital(prev.energy + EAT_SANDWICH_ENERGY_GAIN),
    }));
    if (eatTimerRef.current !== null) window.clearTimeout(eatTimerRef.current);
    eatTimerRef.current = window.setTimeout(() => {
      heldItemRef.current = { kind: 'none' };
      setHeldItem({ kind: 'none' });
      eatTimerRef.current = null;
    }, 380);
    showToast(
      `بالهنا والشفا! +${EAT_SANDWICH_HUNGER_GAIN}% شبع و +${EAT_SANDWICH_ENERGY_GAIN}% طاقة 🥖⚡`,
      2500,
    );
  }, [commitSave, showToast]);

  // Drink Baladi Coffee (Tier 3 station) for +40% Energy + 60s fast-cook boost
  const handleDrinkTier3Coffee = useCallback(() => {
    const cur = saveRef.current;
    if (!cur || !cur.unlockedIngredients.includes('coffee')) return;
    audioRef.current?.unlock();
    audioRef.current?.playDrinkSip();
    handRigRef.current?.triggerMicroPop();
    commitSave((prev) => ({
      ...prev,
      energy: clampVital(prev.energy + DRINK_ENERGY_GAIN),
    }));
    drinkBoostRef.current = DRINK_BOOST_DURATION_SEC;
    setDrinkBoostRemaining(DRINK_BOOST_DURATION_SEC);
    showToast(`شربت قهوة بلدي ☕ +${DRINK_ENERGY_GAIN}% طاقة وسرعة طبخ 60 ثانية!`, 2600);
  }, [commitSave, showToast]);

  // Morning Water Hose Pickup / Drop ("رش المية الصبح 💧")
  const handlePickUpMorningHose = useCallback(() => {
    const cur = saveRef.current;
    if (
      !cur ||
      !isMorningHoseFeatureAvailable({
        toggleEnabled: adam878443EnabledRef.current,
        scene: cur.scene,
        chapter: cur.chapter,
        chapter2Slept: cur.chapter2Slept,
      })
    ) {
      return;
    }
    audioRef.current?.unlock();
    if (isMorningHoseCleanedToday(cur)) {
      showToast('الأرض قدام المحل مرشوشة ومترطّبة النهاردة بالفعل 💧✨', 2200);
      return;
    }
    if (heldItemRef.current.kind !== 'none' && heldItemRef.current.kind !== 'hose_nozzle') {
      showToast('فضّي إيدك الأول عشان تمسك خرطوم المية 💧', 2200);
      return;
    }
    heldItemRef.current = { kind: 'hose_nozzle' };
    setHeldItem({ kind: 'hose_nozzle' });
    audioRef.current?.playScoop();
    handRigRef.current?.triggerMicroPop();
    showToast('مسكت الخرطوم! اضغط مطوّل على "رش مية 💦" ووجّه للأرض قدام المحل', 2900);
  }, [showToast]);

  const handleDropMorningHose = useCallback(() => {
    stopHoseSpray();
    if (heldItemRef.current.kind !== 'hose_nozzle') return;
    heldItemRef.current = { kind: 'none' };
    setHeldItem({ kind: 'none' });
    audioRef.current?.playScoop();
    showToast('سيبت خرطوم المية جنب المحل 💧', 1500);
  }, [showToast, stopHoseSpray]);

  // Live In-World Kitchen Station Action Handler (Zero screen switch!)
  const executeKitchenAction = useCallback(
    (action: KitchenInteractKind) => {
      const cur = saveRef.current;
      if (!cur) return;
      audioRef.current?.unlock();

      if (heldItemRef.current.kind === 'hose_nozzle' && action.type !== 'open_close_sign') {
        showToast('سيب الخرطوم الأول 💧', 1800);
        return;
      }

      // Express Delivery drop-off box beside the cart refills stock immediately!
      if (action.type === 'delivery_box') {
        const activeDel = expressDeliveryRef.current;
        if (!activeDel || !activeDel.boxReady) return;
        const deliveredType = activeDel.crateType;
        expressDeliveryRef.current = null;
        setExpressDelivery(null);
        kitchenRigRef.current?.syncExpressDeliveryVisual({
          active: false,
          progress01: 0,
          boxReady: false,
        });
        applyStockCrateRefill(deliveredType, true);
        return;
      }

      // If carrying a restock crate/sack, interacting with the cart unloads it!
      if (heldItemRef.current.kind === 'stock_crate' && action.type !== 'open_close_sign') {
        unloadCarriedCrate();
        return;
      }

      if (action.type === 'open_close_sign') {
        if (cur.chapter < 3 && !cur.chapter2Slept) {
          showToast('ارتاح في الحارة الأول وتابع القصة ⭐');
          return;
        }
        if (!cur.chapter3MetUncleAhmed) {
          showToast('كلّم عم أحمد جنب العربية الأول 👋');
          return;
        }
        // Trigger Chapter 4 or Chapter 5 dramatic cutscene the first time you open your new Tier 1 / Tier 2 venue!
        if (!isShopOpenRef.current && cur.businessTier === 1 && !cur.chapter4CutsceneDone) {
          startCutscene(
            'ch4_landlord_plot',
            getChapter4LandlordPlotCutscene(cur.playerName, [
              CITY_LANDMARKS.playerBusinessPlot.x - 1.5,
              1.56,
              1.4,
            ]),
            true,
          );
          return;
        }
        if (!isShopOpenRef.current && cur.businessTier === 2 && !cur.chapter5CutsceneDone) {
          startCutscene(
            'ch5_plot_twist',
            getChapter5PlotTwistCutscene(cur.playerName, [
              CITY_LANDMARKS.playerBusinessPlot.x - 0.6,
              1.52,
              1.6,
            ]),
            true,
          );
          return;
        }
        if (!isShopOpenRef.current && cur.timeOfDayHours >= STORY_LAST_CALL_HOUR) {
          showToast('الليل ليّل يا معلم 🌙 روح نام في مكانك وافتح الصبح');
          return;
        }
        const nextOpen = !isShopOpenRef.current;
        isShopOpenRef.current = nextOpen;
        setIsShopOpen(nextOpen);
        audioRef.current?.playSignFlip(nextOpen);
        if (!nextOpen) {
          customerMgrRef.current?.releaseAllApproaching();
          showToast('قفلت العربية (مغلق 🔴) — تقدر تتمشى أو تروح المحلات براحتك 🚶');
        } else {
          showToast('فتحت العربية (مفتوح 🟢) — الزباين في الشارع جايينلك دلوقتي! 🔥');
        }
        return;
      }

      if (action.type === 'cleaning_rag') {
        if (cur.ordersSinceClean <= 0) {
          showToast('الطاولة نضيفة وبتلمع أصلاً ✨', 1600);
          return;
        }
        const prevHeld = heldItemRef.current;
        heldItemRef.current = { kind: 'cleaning_rag' };
        setHeldItem({ kind: 'cleaning_rag' });
        kitchenRigRef.current?.triggerCleanSparkles();
        audioRef.current?.playWipeSparkle();
        const boostedRating = Math.min(5, Number((cur.starRating + 0.15).toFixed(2)));
        starRatingRef.current = boostedRating;
        setStarRating(boostedRating);
        commitSave((prev) => ({
          ...prev,
          ordersSinceClean: 0,
          starRating: boostedRating,
        }));
        if (cleanTimerRef.current !== null) window.clearTimeout(cleanTimerRef.current);
        cleanTimerRef.current = window.setTimeout(() => {
          const restore = prevHeld.kind === 'cleaning_rag' ? { kind: 'none' as const } : prevHeld;
          heldItemRef.current = restore;
          setHeldItem(restore);
          cleanTimerRef.current = null;
        }, 950);
        showToast('✨ مسحت الطاولة بالفوطة وبقت بتلمع! التقييم زاد ⭐', 2300);
        return;
      }

      if (action.type === 'raw_tray') {
        const autoRefill = shouldAutoRefillUncleAhmedStock(cur.businessTier, cur.day);
        let availableMeat = cur.meatStock;
        if (availableMeat <= 0) {
          if (autoRefill) {
            availableMeat = DEFAULT_INITIAL_MEAT_STOCK;
          } else {
            kitchenRigRef.current?.triggerEmptyShake(`tray_${action.meat}`);
            audioRef.current?.playLockedDoor();
            showToast('نفذ المخزن! محتاج ريستوك 📦 (روح جزارة المعلم أو اطلب دليفري)', 3000);
            return;
          }
        }
        const res = dropMeatOnGrill(grillSlotsRef.current, action.meat);
        if (!res.ok) {
          audioRef.current?.playLockedDoor();
          if (res.reason) showToast(res.reason);
          return;
        }
        grillSlotsRef.current = res.slots;
        const nextMeatStock = Math.max(0, availableMeat - 1);
        const finalMeatStock = autoRefill && nextMeatStock <= 2 ? DEFAULT_INITIAL_MEAT_STOCK : nextMeatStock;
        commitSave((prev) => ({ ...prev, meatStock: finalMeatStock }));
        audioRef.current?.playSizzleBurst();
        handRigRef.current?.triggerMicroPop();
        const warn = !autoRefill
          ? getLowStockWarning(
              finalMeatStock,
              cur.breadStock,
              cur.extrasStock ?? DEFAULT_INITIAL_EXTRAS_STOCK,
            )
          : null;
        if (warn && lowStockHintCooldownRef.current <= 0) {
          lowStockHintCooldownRef.current = 18;
          showToast(warn, 3000);
        } else {
          showToast(`نزّلت ${MEAT_META[action.meat].arabic} على الصاج الساخن 🔥`, 1500);
        }
        return;
      }

      if (action.type === 'bread_stack') {
        const swappingEmptyBread =
          heldItemRef.current.kind === 'sandwich' && heldItemRef.current.meat === null;
        const autoRefill = shouldAutoRefillUncleAhmedStock(cur.businessTier, cur.day);
        let availableBread = cur.breadStock;
        if (!swappingEmptyBread && availableBread <= 0) {
          if (autoRefill) {
            availableBread = DEFAULT_INITIAL_BREAD_STOCK;
          } else {
            kitchenRigRef.current?.triggerEmptyShake(
              action.bread === 'fino' ? 'bread_fino' : 'bread_baladi',
            );
            audioRef.current?.playLockedDoor();
            showToast('نفذ المخزن! محتاج ريستوك 📦 (روح فرن ومخبز بلدي أو اطلب دليفري)', 3000);
            return;
          }
        }
        const res = pickUpBread(heldItemRef.current, action.bread);
        if (!res.ok) {
          audioRef.current?.playLockedDoor();
          if (res.reason) showToast(res.reason);
          return;
        }
        heldItemRef.current = res.held;
        setHeldItem(res.held);
        if (!swappingEmptyBread) {
          const nextBreadStock = Math.max(0, availableBread - 1);
          const finalBreadStock = autoRefill && nextBreadStock <= 2 ? DEFAULT_INITIAL_BREAD_STOCK : nextBreadStock;
          commitSave((prev) => ({ ...prev, breadStock: finalBreadStock }));
          const warn = !autoRefill
            ? getLowStockWarning(
                cur.meatStock,
                finalBreadStock,
                cur.extrasStock ?? DEFAULT_INITIAL_EXTRAS_STOCK,
              )
            : null;
          if (warn && lowStockHintCooldownRef.current <= 0) {
            lowStockHintCooldownRef.current = 18;
            showToast(warn, 3000);
          } else {
            showToast(`مسكت رغيف ${BREAD_META[action.bread].arabic} في إيدك 🥖`, 1400);
          }
        } else {
          showToast(`بدّلت الرغيف لـ ${BREAD_META[action.bread].arabic} 🥖`, 1400);
        }
        audioRef.current?.playScoop();
        handRigRef.current?.triggerMicroPop();
        return;
      }

      if (action.type === 'grill_slot') {
        const targetSlot = grillSlotsRef.current[action.slotIndex];
        // Interactive Stirring (`تقليب الكبدة 🔄`) when empty-handed on a cooked/warning batch!
        if (
          targetSlot &&
          (targetSlot.phase === 'cooked' || targetSlot.phase === 'warning') &&
          heldItemRef.current.kind === 'none'
        ) {
          const stirred = stirGrillSlot(grillSlotsRef.current, action.slotIndex);
          if (stirred.ok) {
            grillSlotsRef.current = stirred.slots;
            kitchenRigRef.current?.triggerStirAnimation(action.slotIndex);
            audioRef.current?.playSpatulaFlip();
            showToast('قلّبت الكبدة على الصاج! رجعت طازة وسخنة 🔄🔥', 1800);
            return;
          }
        }

        const res = scoopMeatFromGrill(grillSlotsRef.current, heldItemRef.current, action.slotIndex);
        if (!res.ok) {
          audioRef.current?.playLockedDoor();
          if (res.reason) showToast(res.reason);
          return;
        }
        grillSlotsRef.current = res.slots;
        heldItemRef.current = res.held;
        setHeldItem(res.held);
        audioRef.current?.playScoop();
        handRigRef.current?.triggerMicroPop();
        if (res.held.kind === 'burnt_meat') {
          showToast('شيلت المحروق! ارميه في الزبالة جنب العربية 🗑️', 2200);
        } else if (res.held.kind === 'sandwich' && res.held.meat) {
          const leftPortions = res.slots[action.slotIndex]?.portionsRemaining ?? 0;
          const batchSuffix = leftPortions > 0 ? ` (باقي ${leftPortions}/4 في الطاسة)` : ' (الطاسة خلصت)';
          showToast(
            `حشيت ${MEAT_META[res.held.meat].arabic} في الرغيف!${batchSuffix} 🥖✨`,
            2000,
          );
        }
        return;
      }

      if (action.type === 'topping') {
        const autoRefill = shouldAutoRefillUncleAhmedStock(cur.businessTier, cur.day);
        let availableExtras = cur.extrasStock ?? DEFAULT_INITIAL_EXTRAS_STOCK;
        if (availableExtras <= 0) {
          if (autoRefill) {
            availableExtras = DEFAULT_INITIAL_EXTRAS_STOCK;
          } else {
            kitchenRigRef.current?.triggerEmptyShake(`topping_${action.topping}`);
            audioRef.current?.playLockedDoor();
            showToast('نفذ المخزن! محتاج ريستوك 📦 (روح العطارة أو اطلب دليفري)', 3000);
            return;
          }
        }
        const res = applyToppingToHeld(heldItemRef.current, action.topping);
        if (!res.ok) {
          audioRef.current?.playLockedDoor();
          if (res.reason) showToast(res.reason);
          return;
        }
        heldItemRef.current = res.held;
        setHeldItem(res.held);
        const nextExtras = Math.max(0, availableExtras - 1);
        const finalExtras =
          autoRefill && nextExtras <= 2 ? DEFAULT_INITIAL_EXTRAS_STOCK : nextExtras;
        commitSave((prev) => ({ ...prev, extrasStock: finalExtras }));
        audioRef.current?.playScoop();
        handRigRef.current?.triggerMicroPop();
        const warn = !autoRefill
          ? getLowStockWarning(cur.meatStock, cur.breadStock, finalExtras)
          : null;
        if (warn && lowStockHintCooldownRef.current <= 0) {
          lowStockHintCooldownRef.current = 18;
          showToast(warn, 3000);
        } else {
          showToast(`ضفت ${TOPPING_META[action.topping].arabic} ${TOPPING_META[action.topping].emoji}`, 1400);
        }
        return;
      }

      if (action.type === 'trash_bin') {
        const res = discardHeldItem(heldItemRef.current);
        if (!res.ok) {
          showToast('إيدك فاضية مفيش حاجة تترمي 🗑️', 1500);
          return;
        }
        heldItemRef.current = res.held;
        setHeldItem(res.held);
        audioRef.current?.playTrashDrop();
        showToast('رميته في الزبالة وإيدك نضفت 🗑️', 1500);
      }
    },
    [applyStockCrateRefill, commitSave, showToast, startCutscene, unloadCarriedCrate],
  );

  // Catch a fleeing dine-and-dash customer with Aziza (🏏)
  const handleCatchFleeingRunner = useCallback(
    (npcId?: number) => {
      const mgr = customerMgrRef.current;
      if (!mgr) return false;
      const caught = mgr.catchFleeingRunner(npcId);
      if (!caught.ok) return false;
      audioRef.current?.unlock();
      audioRef.current?.playCashRegister();
      handRigRef.current?.triggerMicroPop();
      setFleeingRunner(null);
      handleLiveSaleEarned(caught.recovered);
      showToast(`مسكته بـ عزيزة ورجّعت حقك! +${caught.recovered} ج.م 🏏💸`, 2800);
      return true;
    },
    [handleLiveSaleEarned, showToast],
  );

  // Live In-World Customer Hand-Over Handler (with Aziza 10% Toggle, Viral Blogger Trend, Contracts, Reviews & Hygiene)
  const executeCustomerServe = useCallback(
    (npcId: number) => {
      const cur = saveRef.current;
      const mgr = customerMgrRef.current;
      if (!cur || !mgr) return;
      audioRef.current?.unlock();

      const azizaEnabled = Boolean(
        settingsRef.current?.communityToggles?.yassin ?? loadSettings().communityToggles.yassin,
      );
      const hoseBlessing = isMorningHoseBlessingActive(cur, adam878443EnabledRef.current);
      const res = mgr.serveCustomer(
        npcId,
        heldItemRef.current,
        cur,
        viralTrendRef.current > 0,
        azizaEnabled,
        Math.random,
        hoseBlessing,
      );
      if (!res.ok) {
        audioRef.current?.playLockedDoor();
        if (res.reason) showToast(res.reason, 2400);
        return;
      }

      heldItemRef.current = { kind: 'none' };
      setHeldItem({ kind: 'none' });
      handRigRef.current?.triggerMicroPop();

      if (res.boltedWithoutPaying) {
        audioRef.current?.playLockedDoor();
        setFleeingRunner(mgr.getActiveFleeingRunner());
        showToast('الزبون هرب من غير ما يدفع! الحقه بـ عزيزة! 🏃‍♂️💨🏏', 3600);
        return;
      }

      audioRef.current?.playCashRegister();

      const isDirtyCounter = cur.ordersSinceClean >= COUNTER_DIRT_THRESHOLD;
      const starDelta = res.triggeredViralTrend
        ? 0.2
        : isDirtyCounter
          ? -0.05
          : res.exactExtras
            ? 0.08
            : 0.04;
      const nextStar = Math.max(1.5, Math.min(5, Number((starRatingRef.current + starDelta).toFixed(2))));
      starRatingRef.current = nextStar;
      setStarRating(nextStar);

      const timeLabel = formatStoryTimeArabic(cur.timeOfDayHours);
      const newReview = generateReviewForDelivery({
        playerName: cur.playerName,
        customerName: res.customerName || 'زبون الحارة',
        exactExtras: res.exactExtras,
        isBlogger: res.isBlogger,
        isRegular: res.isRegular,
        timeLabel,
      });

      const contractOutcome = res.deliveredMeat
        ? advanceContractProgress(cur.dailyContracts, res.deliveredMeat)
        : { contracts: cur.dailyContracts, completedContract: null };

      const extraMessages: PhoneMessage[] = [];
      let totalExtraCash = 0;

      if (res.triggeredViralTrend) {
        viralTrendRef.current = BLOGGER_TREND_DURATION_SEC;
        setViralTrendRemaining(BLOGGER_TREND_DURATION_SEC);
        extraMessages.push({
          id: `msg_viral_${Date.now()}`,
          senderId: 'blogger' as const,
          senderName: 'تيكتوكر الحارة 🎥',
          avatarEmoji: '🎥',
          text: `الفيديو بتاع عربيتك يا ${cur.playerName} جاب 200 ألف مشاهدة في دقيقة! الحارة كلها جاية تاكل عندك 🔥`,
          timeLabel,
          unread: true,
        });
      }

      if (contractOutcome.completedContract) {
        const done = contractOutcome.completedContract;
        totalExtraCash += done.rewardCash;
        extraMessages.push({
          id: `msg_contract_${done.id}`,
          senderId: 'uncle_ahmed' as const,
          senderName: done.clientName,
          avatarEmoji: '📋',
          text: `تسلم إيدك يا ${cur.playerName}! الساندوتشات وصلت سخنة ومظبوطة.. حوّلنالك مكافأة +${done.rewardCash} ج.م 💸`,
          timeLabel,
          unread: true,
        });
      }

      const soldColdDrink = (cur.coldDrinksStock ?? 0) > 0;
      if (soldColdDrink) {
        totalExtraCash += COLD_DRINK_SALE_BONUS_EGP;
      }

      commitSave((prev) => ({
        ...prev,
        starRating: nextStar,
        ordersSinceClean: prev.ordersSinceClean + 1,
        coldDrinksStock: soldColdDrink ? Math.max(0, (prev.coldDrinksStock ?? 0) - 1) : (prev.coldDrinksStock ?? 0),
        dailyContracts: contractOutcome.contracts,
        reviews: [newReview, ...prev.reviews].slice(0, 12),
        phoneMessages:
          extraMessages.length > 0
            ? [...extraMessages, ...prev.phoneMessages].slice(0, 20)
            : prev.phoneMessages,
      }));

      handleLiveSaleEarned(res.payout + totalExtraCash);

      if (extraMessages.length > 0) {
        const latest = extraMessages[0];
        triggerPushNotification(
          latest.senderName,
          latest.text,
          contractOutcome.completedContract ? 'orders' : 'whatsapp',
          latest.avatarEmoji,
        );
      }

      if (res.triggeredViralTrend) {
        showToast('تريند الحارة 🔥 (90 ثانية زحمة وبقشيش 2x!)', 3600);
      } else if (contractOutcome.completedContract) {
        showToast(
          `تم تسليم طلب ${contractOutcome.completedContract.clientName}! +${contractOutcome.completedContract.rewardCash} ج.م مكافأة 📋💸`,
          3400,
        );
      } else {
        const shareNote = cur.businessTier === 0 ? ' (نصيبك 60%)' : '';
        const roleTag = res.isRegular ? ' ⭐ زبون دائم' : res.exactExtras ? ' توصية 10/10! ⭐' : '';
        const drinkTag = soldColdDrink ? ` +${COLD_DRINK_SALE_BONUS_EGP} كانز 🥫` : '';
        showToast(`+${res.payout} ج.م${shareNote}${drinkTag} 💸${roleTag}`, 2500);
      }
    },
    [commitSave, handleLiveSaleEarned, showToast, triggerPushNotification],
  );

  // Shared World Landmark Interaction Executor (called by ✋ Button, Space/E, AND Direct Finger Tap!)
  const executeLandmarkPoint = useCallback(
    (pointId: string): boolean => {
      const cur = saveRef.current;
      if (!cur) return false;
      audioRef.current?.unlock();

      // --- Chapter 1 Realistic 2-Step Apartment Interactions (Open Door -> Collect Items) ---
      if (pointId === 'wardrobe') {
        if (cur.chapter1.clothesCollected) return false;
        if (!wardrobeOpenRef.current) {
          wardrobeOpenRef.current = true;
          audioRef.current?.playWoodCreak();
          showToast('فتحت الدولاب 🚪 اضغط تاني عشان تاخد هدومك والشنطة 👕', 2200);
          return true;
        }
        audioRef.current?.playItemCollect();
        commitSave((s) => ({ ...s, chapter1: { ...s.chapter1, clothesCollected: true } }));
        showToast('تم لمّ الهدوم والشنطة ✅');
        return true;
      }

      if (pointId === 'fridge') {
        if (cur.chapter1.foodCollected) return false;
        if (!fridgeOpenRef.current) {
          fridgeOpenRef.current = true;
          audioRef.current?.playFridgeDoor();
          showToast('فتحت التلاجة ❄️ اضغط تاني عشان تاخد الأكل 🥪', 2200);
          return true;
        }
        audioRef.current?.playItemCollect();
        commitSave((s) => ({ ...s, chapter1: { ...s.chapter1, foodCollected: true } }));
        showToast('تم أخذ الأكل ✅');
        return true;
      }

      if (pointId === 'exit_door') {
        if (!canExitApartment(cur.chapter1)) {
          audioRef.current?.playLockedDoor();
          showToast('لمّ حاجاتك من الدولاب والتلاجة الأول! 🔒');
          return true;
        }
        if (exitDoorOpenRef.current) return false;
        exitDoorOpenRef.current = true;
        audioRef.current?.playWoodCreak();
        window.setTimeout(() => {
          runFadeTransition(() => {
            pendingCityPoseRef.current = {
              x: CITY_LANDMARKS.alleySpawn.x,
              z: CITY_LANDMARKS.alleySpawn.z,
              yaw: CITY_LANDMARKS.alleySpawn.yaw,
            };
            commitSave((s) => ({
              ...s,
              chapter: 2,
              scene: 'city',
              timeOfDayHours: 19.6, // Quiet evening alley
            }));
          }, 460);
        }, 360);
        return true;
      }

      // --- Chapter 2 Cardboard Bed (First Night -> Sunrise Cutscene 2) OR Regular Sleep ---
      if (pointId === 'cardboard_bed') {
        if (cur.chapter === 2 && !cur.chapter2Slept) {
          audioRef.current?.playNightCrickets();
          runFadeTransition(() => {
            pendingCityPoseRef.current = {
              x: CITY_LANDMARKS.alleySpawn.x,
              z: CITY_LANDMARKS.cardboardBed.z + 2.3,
              yaw: 0.05,
              pitch: 0.05,
            };
            commitSave((s) => ({
              ...s,
              timeOfDayHours: 6.5, // Warm golden 06:30 ص sunrise
            }));
            window.setTimeout(() => {
              audioRef.current?.stopNightCrickets();
              audioRef.current?.playSunriseChord();
              startCutscene(
                'ch2_benefactor',
                getChapter2BenefactorCutscene(cur.playerName, [
                  CITY_LANDMARKS.benefactorSpot.x,
                  1.62,
                  CITY_LANDMARKS.benefactorSpot.z,
                ]),
                true,
              );
            }, 520);
          }, 700);
        } else {
          triggerNormalSleep();
        }
        return true;
      }

      // --- Chapter 3 Meet Uncle Ahmed ---
      if (pointId === 'talk_uncle_ahmed') {
        startCutscene(
          'ch3_uncle_ahmed',
          getChapter3UncleAhmedCutscene(cur.playerName, [
            CITY_LANDMARKS.uncleAhmedNpc.x,
            1.52,
            CITY_LANDMARKS.uncleAhmedNpc.z,
          ]),
          true,
        );
        return true;
      }

      // --- All Built-In Market Street Interactive Shops ---
      if (pointId === 'shop_butcher') {
        setOpenShop('butcher');
        return true;
      }
      if (pointId === 'shop_equipment') {
        setOpenShop('equipment');
        return true;
      }
      if (pointId === 'shop_broker') {
        setOpenShop('broker');
        return true;
      }
      if (pointId.startsWith('shop_bakery')) {
        setOpenShop('bakery');
        return true;
      }
      if (pointId.startsWith('shop_spices')) {
        setOpenShop('spices');
        return true;
      }
      if (pointId.startsWith('shop_supermarket')) {
        setOpenShop('supermarket');
        return true;
      }
      if (pointId.startsWith('shop_qahwa')) {
        setOpenShop('qahwa');
        return true;
      }

      // --- Enterable Owned Homes ---
      if (
        pointId === 'enter_home_rooftop' ||
        pointId === 'enter_home_apartment' ||
        pointId === 'enter_home_villa'
      ) {
        const targetScene: StorySceneId =
          pointId === 'enter_home_rooftop'
            ? 'home_rooftop'
            : pointId === 'enter_home_apartment'
              ? 'home_apartment'
              : 'home_villa';
        runFadeTransition(() => {
          commitSave((s) => ({ ...s, scene: targetScene }));
        }, 360);
        return true;
      }

      if (pointId === 'home_bed') {
        triggerNormalSleep();
        return true;
      }

      if (pointId === 'home_exit') {
        const homeDoor = getHomeLandmark(cur.housingTier);
        runFadeTransition(() => {
          pendingCityPoseRef.current = {
            x: homeDoor.x + (cur.housingTier === 3 ? 0 : 2.6),
            z: homeDoor.z + (cur.housingTier === 3 ? 5.2 : 0),
            yaw: cur.housingTier === 3 ? Math.PI : -Math.PI / 2,
          };
          commitSave((s) => ({ ...s, scene: 'city' }));
        }, 360);
        return true;
      }

      return false;
    },
    [commitSave, runFadeTransition, showToast, startCutscene, triggerNormalSleep],
  );

  // Handle World Interaction (✋ Button or Space/E)
  const handleInteract = useCallback(() => {
    const cur = saveRef.current;
    if (!cur || cutsceneRef.current || openShopRef.current || phoneOpenRef.current) return;

    // Allow unloading carried stock crate whenever standing near the active cart!
    if (heldItemRef.current.kind === 'stock_crate' && cur.scene === 'city' && controllerRef.current) {
      const anchor = getVenueAnchorForTier(cur.businessTier);
      const d = Math.hypot(controllerRef.current.position.x - anchor.x, controllerRef.current.position.z - anchor.z);
      if (d <= 4.2) {
        audioRef.current?.unlock();
        unloadCarriedCrate();
        return;
      }
    }

    let target = activeTargetRef.current;

    // Forgiving front-cone serve fallback when holding a finished sandwich near a waiting customer
    if (
      !target &&
      cur.scene === 'city' &&
      heldItemRef.current.kind === 'sandwich' &&
      heldItemRef.current.meat !== null &&
      customerMgrRef.current &&
      controllerRef.current
    ) {
      const fallbackNpc = customerMgrRef.current.findBestWaitingCustomerInView(
        controllerRef.current.position.x,
        controllerRef.current.position.z,
        controllerRef.current.yaw,
        heldItemRef.current,
      );
      if (fallbackNpc !== null) {
        target = { kind: 'customer', npcId: fallbackNpc };
      }
    }

    // Forgiving proximity/cone fallback for coiled morning water hose
    if (
      !target &&
      cur.scene === 'city' &&
      adam878443EnabledRef.current &&
      isMorningHoseFeatureAvailable({
        toggleEnabled: adam878443EnabledRef.current,
        scene: cur.scene,
        chapter: cur.chapter,
        chapter2Slept: cur.chapter2Slept,
      }) &&
      !isMorningHoseCleanedToday(cur) &&
      heldItemRef.current.kind === 'none' &&
      controllerRef.current
    ) {
      const anchor = getVenueAnchorForTier(cur.businessTier);
      const hoseX = anchor.x + HOSE_LOCAL_POS.x;
      const hoseZ = anchor.z + HOSE_LOCAL_POS.z;
      const dx = hoseX - controllerRef.current.position.x;
      const dz = hoseZ - controllerRef.current.position.z;
      const dist = Math.hypot(dx, dz);
      const fx = -Math.sin(controllerRef.current.yaw);
      const fz = -Math.cos(controllerRef.current.yaw);
      if (dist <= 2.4 && (dist < 0.85 || (dx * fx + dz * fz) / Math.max(0.001, dist) >= 0.45)) {
        target = { kind: 'hose' };
      }
    }

    if (!target) return;
    audioRef.current?.unlock();

    if (target.kind === 'hose') {
      if (heldItemRef.current.kind === 'hose_nozzle') {
        handleDropMorningHose();
      } else {
        handlePickUpMorningHose();
      }
      return;
    }

    if (target.kind === 'kitchen') {
      kitchenRigRef.current?.triggerTargetBounce(target.meta.id);
      executeKitchenAction(target.meta.action);
      return;
    }

    if (target.kind === 'customer') {
      executeCustomerServe(target.npcId);
      return;
    }

    executeLandmarkPoint(target.point.id);
  }, [
    executeCustomerServe,
    executeKitchenAction,
    executeLandmarkPoint,
    handleDropMorningHose,
    handlePickUpMorningHose,
    unloadCarriedCrate,
  ]);

  onInteractActionRef.current = handleInteract;

  // Brief expanding golden tap-feedback ring at finger coordinates
  const triggerTapRipple = useCallback((x: number, y: number) => {
    if (tapRippleTimerRef.current !== null) window.clearTimeout(tapRippleTimerRef.current);
    setTapRipple({ id: Date.now() + Math.random(), x, y });
    tapRippleTimerRef.current = window.setTimeout(() => {
      setTapRipple(null);
      tapRippleTimerRef.current = null;
    }, 340);
  }, []);

  // Direct Finger Tap-to-Interact Raycast Handler (ALL interactive 3D targets within 3.5m!)
  const handleTapScreen = useCallback(
    (clientX: number, clientY: number) => {
      const cur = saveRef.current;
      if (
        !cur ||
        cutsceneRef.current ||
        openShopRef.current ||
        pausedRef.current ||
        phoneOpenRef.current ||
        sleepRecapRef.current ||
        storyCompleteRef.current
      ) {
        return;
      }
      const cam = cameraRef.current;
      const host = canvasHostRef.current;
      const kitchenRig = kitchenRigRef.current;
      const morningHoseRig = morningHoseRigRef.current;
      const customerMgr = customerMgrRef.current;
      const builtInterior = builtInteriorRef.current;
      const builtCity = builtCityRef.current;
      if (!cam || !host) return;

      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      const ndcX = (clientX / w) * 2 - 1;
      const ndcY = -(clientY / h) * 2 + 1;

      const raycaster = raycasterRef.current;
      raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), cam);
      raycaster.far = COOKING_INTERACT_REACH_M;

      const targets: THREE.Object3D[] = [];
      if (morningHoseRig && adam878443EnabledRef.current) {
        targets.push(...morningHoseRig.raycastTargets);
      }
      if (kitchenRig) targets.push(...kitchenRig.raycastTargets);
      if (customerMgr) targets.push(...customerMgr.raycastTargets);
      if (builtInterior?.tapTargets) targets.push(...builtInterior.tapTargets);
      if (builtCity?.tapTargets) targets.push(...builtCity.tapTargets);
      if (targets.length === 0) return;

      const hits = raycaster.intersectObjects(targets, false);
      for (const hit of hits) {
        // Ensure entire ancestor chain is visible
        let vis = true;
        let obj: THREE.Object3D | null = hit.object;
        while (obj) {
          if (!obj.visible) {
            vis = false;
            break;
          }
          obj = obj.parent;
        }
        if (!vis) continue;

        const hoseTargetId = hit.object.userData.morningHoseTargetId as string | undefined;
        if (hoseTargetId === 'morning_hose_coil') {
          triggerTapRipple(clientX, clientY);
          if (heldItemRef.current.kind === 'hose_nozzle') {
            handleDropMorningHose();
          } else {
            handlePickUpMorningHose();
          }
          return;
        }

        const kId = hit.object.userData.kitchenTargetId as string | undefined;
        if (kId && kitchenRig) {
          const meta = kitchenRig.getTargetById(kId);
          if (meta) {
            triggerTapRipple(clientX, clientY);
            kitchenRig.triggerTargetBounce(kId);
            executeKitchenAction(meta.action);
            return;
          }
        }

        const npcId = hit.object.userData.customerNpcId as number | undefined;
        if (typeof npcId === 'number' && customerMgr) {
          const activeFleeing = customerMgr.getActiveFleeingRunner();
          if (activeFleeing && activeFleeing.npcId === npcId) {
            triggerTapRipple(clientX, clientY);
            handleCatchFleeingRunner(npcId);
            return;
          }
          if (customerMgr.isCustomerWaiting(npcId)) {
            triggerTapRipple(clientX, clientY);
            executeCustomerServe(npcId);
            return;
          }
        }

        const landmarkId = hit.object.userData.landmarkPointId as string | undefined;
        if (landmarkId) {
          // Verify landmark is currently enabled in this scene/chapter
          let allowed = false;
          if (builtInterior) {
            allowed = builtInterior.interactables.some(
              (pt) => pt.id === landmarkId && pt.enabled && !pt.completed,
            );
          } else if (builtCity) {
            const activePoints = builtCity.getInteractables({
              chapter: cur.chapter,
              chapter2Slept: cur.chapter2Slept,
              chapter3MetUncleAhmed: cur.chapter3MetUncleAhmed,
              businessTier: cur.businessTier,
              housingTier: cur.housingTier,
            });
            allowed = activePoints.some((pt) => pt.id === landmarkId && pt.enabled && !pt.completed);
          }
          if (allowed) {
            triggerTapRipple(clientX, clientY);
            executeLandmarkPoint(landmarkId);
            return;
          }
        }
      }
    },
    [
      executeCustomerServe,
      executeKitchenAction,
      executeLandmarkPoint,
      handleCatchFleeingRunner,
      handleDropMorningHose,
      handlePickUpMorningHose,
      triggerTapRipple,
    ],
  );

  onTapScreenRef.current = handleTapScreen;

  // Fast-Travel Home via Tuk-Tuk at night (>= 19:00)
  const handleFastTravelHome = () => {
    const cur = saveRef.current;
    if (!cur) return;
    audioRef.current?.playTukTukHorn();
    const targetScene = getHomeSceneForTier(cur.housingTier);
    runFadeTransition(() => {
      if (targetScene === 'city') {
        pendingCityPoseRef.current = {
          x: CITY_LANDMARKS.alleySpawn.x,
          z: CITY_LANDMARKS.alleySpawn.z - 1.2,
          yaw: 0,
        };
        if (controllerRef.current && cur.scene === 'city') {
          controllerRef.current.teleport(
            CITY_LANDMARKS.alleySpawn.x,
            CITY_LANDMARKS.alleySpawn.z - 1.2,
            0,
            0,
          );
        }
      } else {
        commitSave((s) => ({ ...s, scene: targetScene }));
      }
      showToast('التوكتوك وصّلك قدام بيتك 🚕🛏️');
    }, 380);
  };

  // Secondary HUD button handler: stir currently aimed cooked/warning batch even while holding bread!
  const handleStirAimedSlot = useCallback(() => {
    if (stirrableSlotIdx === null) return;
    const stirred = stirGrillSlot(grillSlotsRef.current, stirrableSlotIdx);
    if (!stirred.ok) return;
    grillSlotsRef.current = stirred.slots;
    kitchenRigRef.current?.triggerStirAnimation(stirrableSlotIdx);
    audioRef.current?.playSpatulaFlip();
    showToast('قلّبت الكبدة بالمقصوصة! رجعت طازة وسخنة 🔄🔥', 1800);
  }, [stirrableSlotIdx, showToast]);

  // Shop Purchase & Smartphone Handlers
  const handleBuyStockCrate = (crateType: StockCrateKind) => {
    const cur = saveRef.current;
    if (!cur) return;
    if (heldItemRef.current.kind === 'stock_crate') {
      audioRef.current?.playLockedDoor();
      showToast('إنت شايل بضاعة بالفعل! فضّيها في عربيتك الأول 📦');
      return;
    }
    const flashSale = cur.butcherFlashSaleDay === cur.day;
    const chatDiscount = cur.butcherChatDiscountDay === cur.day;
    const price = getRestockCrateBasePrice(crateType, flashSale, chatDiscount);
    const amount = getRestockCrateAmount(crateType);
    if (cur.cash < price) {
      audioRef.current?.playLockedDoor();
      showToast(`الفلوس مش كفاية! محتاج ${price} ج.م`);
      return;
    }
    const txLabel =
      crateType === 'meat_crate'
        ? 'شراء قفص كبدة 📦'
        : crateType === 'bread_sack'
          ? 'شراء شنطة عيش 🥖'
          : 'شراء كرتونة إضافات وتوابل 🌶️';
    commitSave((prev) => ({
      ...prev,
      cash: prev.cash - price,
      walletTransactions: appendWalletTransaction(prev.walletTransactions, {
        label: txLabel,
        amount: -price,
        timeLabel: formatStoryTimeArabic(prev.timeOfDayHours),
        day: prev.day,
      }),
    }));
    const nextHeld: HeldItemState = { kind: 'stock_crate', crateType, amount };
    heldItemRef.current = nextHeld;
    setHeldItem(nextHeld);
    setOpenShop(null);
    audioRef.current?.playItemCollect();
    handRigRef.current?.triggerMicroPop();
    showToast('شيلت البضاعة (السرعة تقيلة شوية)! ارجع عربيتك واضغط ✋ للتفريغ 📦', 3400);
  };

  // Smartphone Express Delivery (+20 EGP fee, 10s 3D runner down Market Street -> drop box beside cart!)
  const handleOrderExpressDelivery = (crateType: StockCrateKind) => {
    const cur = saveRef.current;
    if (!cur) return;
    if (expressDeliveryRef.current?.active || expressDeliveryRef.current?.boxReady) {
      audioRef.current?.playLockedDoor();
      showToast('فيه طلب دليفري شغال بالفعل! استلمه الأول 🛵');
      return;
    }
    const flashSale = cur.butcherFlashSaleDay === cur.day;
    const chatDiscount = cur.butcherChatDiscountDay === cur.day;
    const cost = getExpressDeliveryCost(crateType, flashSale, chatDiscount);
    if (cur.cash < cost) {
      audioRef.current?.playLockedDoor();
      showToast(`الفلوس مش كفاية! الدليفري السريع محتاج ${cost} ج.م 🛵`);
      return;
    }
    const txLabel =
      crateType === 'meat_crate'
        ? 'دليفري سريع: كبدة 🛵🥩'
        : crateType === 'bread_sack'
          ? 'دليفري سريع: عيش 🛵🥖'
          : 'دليفري سريع: إضافات وتوابل 🛵🌶️';
    commitSave((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      walletTransactions: appendWalletTransaction(prev.walletTransactions, {
        label: txLabel,
        amount: -cost,
        timeLabel: formatStoryTimeArabic(prev.timeOfDayHours),
        day: prev.day,
      }),
    }));
    const nextState: ExpressDeliveryState = {
      active: true,
      crateType,
      remainingSec: EXPRESS_DELIVERY_SECONDS,
      boxReady: false,
    };
    expressDeliveryRef.current = nextState;
    setExpressDelivery(nextState);
    setPhoneOpen(false);
    audioRef.current?.playItemCollect();
    showToast(
      `مندوب الدليفري بيجري في شارع السوق لعربيتك (${EXPRESS_DELIVERY_SECONDS} ثواني) 🛵💨`,
      3400,
    );
  };

  const handleBuyStreetDrink = () => {
    const cur = saveRef.current;
    if (!cur) return;
    if (cur.cash < STREET_DRINK_PRICE) {
      audioRef.current?.playLockedDoor();
      showToast(`محتاج ${STREET_DRINK_PRICE} ج.م عشان تجيب العصير`);
      return;
    }
    commitSave((prev) => ({
      ...prev,
      cash: prev.cash - STREET_DRINK_PRICE,
      energy: clampVital(prev.energy + DRINK_ENERGY_GAIN),
      walletTransactions: appendWalletTransaction(prev.walletTransactions, {
        label: 'عصير قصب / شاي ⚡',
        amount: -STREET_DRINK_PRICE,
        timeLabel: formatStoryTimeArabic(prev.timeOfDayHours),
        day: prev.day,
      }),
    }));
    drinkBoostRef.current = DRINK_BOOST_DURATION_SEC;
    setDrinkBoostRemaining(DRINK_BOOST_DURATION_SEC);
    audioRef.current?.playDrinkSip();
    showToast(`شربت عصير قصب ساقع 🥤 +${DRINK_ENERGY_GAIN}% طاقة وسرعة طبخ 60 ثانية!`, 2800);
  };

  const handleBuyMarketProduct = (productId: string) => {
    const cur = saveRef.current;
    if (!cur) return;
    const res = applyMarketShopPurchase(
      {
        cash: cur.cash,
        day: cur.day,
        breadStock: cur.breadStock,
        energy: cur.energy,
        hunger: cur.hunger,
        spiceBonusPct: cur.spiceBonusPct ?? 0,
        spiceBonusDay: cur.spiceBonusDay ?? 0,
        coldDrinksStock: cur.coldDrinksStock ?? 0,
      },
      productId,
    );
    if (!res.ok || !res.product) {
      audioRef.current?.playLockedDoor();
      showToast(res.reason || 'تعذر الشراء حالياً');
      return;
    }
    const product = res.product;
    commitSave((prev) => ({
      ...prev,
      cash: res.next.cash,
      breadStock: res.next.breadStock,
      energy: res.next.energy,
      hunger: res.next.hunger,
      spiceBonusPct: res.next.spiceBonusPct,
      spiceBonusDay: res.next.spiceBonusDay,
      coldDrinksStock: res.next.coldDrinksStock,
      walletTransactions: appendWalletTransaction(prev.walletTransactions, {
        label: `${product.name} ${product.icon}`,
        amount: -product.price,
        timeLabel: formatStoryTimeArabic(prev.timeOfDayHours),
        day: prev.day,
      }),
    }));
    if (res.drinkBoostSec > 0) {
      const nextBoost = Math.max(drinkBoostRef.current, res.drinkBoostSec);
      drinkBoostRef.current = nextBoost;
      setDrinkBoostRemaining(nextBoost);
      audioRef.current?.playDrinkSip();
    } else if (product.energyGain || product.hungerGain) {
      audioRef.current?.playDrinkSip();
    } else {
      audioRef.current?.playCashRegister();
    }
    showToast(res.toastText || `اشتريت ${product.name}`, 3000);
  };

  const handleQahwaRestHour = () => {
    const cur = saveRef.current;
    if (!cur) return;
    const res = applyQahwaRestHour({
      timeOfDayHours: cur.timeOfDayHours,
      energy: cur.energy,
    });
    if (!res.ok) {
      audioRef.current?.playLockedDoor();
      showToast(res.reason || 'الوقت متأخر، روح نام في بيتك 🌙', 2800);
      return;
    }
    commitSave((prev) => ({
      ...prev,
      timeOfDayHours: res.timeOfDayHours,
      energy: res.energy,
    }));
    audioRef.current?.playDrinkSip();
    showToast('ارتحت ساعة على قهوة بلدي الأصيل ☕ +28% طاقة ومزاج عالي!', 2800);
  };

  const handleOpenPhone = (app: PhoneAppId = 'home') => {
    audioRef.current?.unlock();
    audioRef.current?.playPhoneClick();
    setPhoneInitialApp(app);
    setPhoneOpen(true);
    setPushNotif(null);
    commitSave((prev) => ({
      ...prev,
      phoneMessages: prev.phoneMessages.map((m) => (m.unread ? { ...m, unread: false } : m)),
    }));
  };

  const handleAcceptContract = (contractId: string) => {
    audioRef.current?.playItemCollect();
    commitSave((prev) => ({
      ...prev,
      dailyContracts: prev.dailyContracts.map((c) =>
        c.id === contractId ? { ...c, accepted: true, declined: false } : c,
      ),
    }));
    showToast('قبلت الطلب الخاص! قدّم الساندوتشات المطلوبة للزباين عشان تاخد المكافأة 📋🔥', 3000);
  };

  const handleDeclineContract = (contractId: string) => {
    commitSave((prev) => ({
      ...prev,
      dailyContracts: declineNeighborhoodContract(prev.dailyContracts, contractId),
    }));
    showToast('رفضت الطلب الخاص', 1600);
  };

  const handleMarkChatRead = (contactId: PhoneContactId) => {
    commitSave((prev) => {
      const existing = prev.phoneChats[contactId];
      if (!existing || existing.unreadCount === 0) return prev;
      return {
        ...prev,
        phoneChats: {
          ...prev.phoneChats,
          [contactId]: {
            ...existing,
            unreadCount: 0,
            messages: existing.messages.map((m) => ({ ...m, read: true })),
          },
        },
      };
    });
  };

  const handleSendChatReply = (
    contactId: PhoneContactId,
    reply: PhoneChatQuickReply,
    npcReplyText: string,
  ) => {
    const cur = saveRef.current;
    if (!cur) return;
    const timeLabel = formatStoryTimeArabic(cur.timeOfDayHours);
    const existingThread = cur.phoneChats[contactId];
    const alreadyUsedToday = Boolean(
      existingThread?.messages.some((m) => m.id.startsWith(`p_${reply.id}`)),
    );

    commitSave((prev) => {
      const thread = prev.phoneChats[contactId];
      const nextChats = thread
        ? {
            ...prev.phoneChats,
            [contactId]: {
              ...thread,
              unreadCount: 0,
              messages: [
                ...thread.messages,
                {
                  id: `p_${reply.id}_${Date.now()}`,
                  from: 'player' as const,
                  text: reply.replyText || reply.label,
                  timeLabel,
                  read: true,
                },
                {
                  id: `n_${reply.id}_${Date.now() + 1}`,
                  from: 'npc' as const,
                  text: npcReplyText,
                  timeLabel,
                  read: true,
                },
              ].slice(-18),
            },
          }
        : prev.phoneChats;

      let nextCash = prev.cash;
      let nextEnergy = prev.energy;
      let nextButcherDisc = prev.butcherChatDiscountDay;
      let nextTx = prev.walletTransactions;

      if (!alreadyUsedToday) {
        if (reply.effect === 'butcher_discount_25') {
          nextButcherDisc = prev.day;
        } else if (reply.effect === 'uncle_morale_boost') {
          nextEnergy = clampVital(prev.energy + 15);
        } else if (reply.effect === 'salma_energy') {
          nextEnergy = clampVital(prev.energy + 20);
        } else if (reply.effect === 'karim_tip_bonus') {
          nextCash += 50;
          nextTx = appendWalletTransaction(prev.walletTransactions, {
            label: 'تحويل تشجيع من أستاذ كريم 💛',
            amount: 50,
            timeLabel,
            day: prev.day,
          });
        }
      }

      return {
        ...prev,
        cash: nextCash,
        energy: nextEnergy,
        butcherChatDiscountDay: nextButcherDisc,
        walletTransactions: nextTx,
        phoneChats: nextChats,
      };
    });

    if (!cur.phoneSilentMode) {
      audioRef.current?.playPhonePing();
    }
    if (!alreadyUsedToday) {
      if (reply.effect === 'butcher_discount_25') {
        showToast('تم تفعيل خصم -25% على قفص اللحمة في جزارة المعلم اليوم! 🥩💬', 3200);
      } else if (reply.effect === 'karim_tip_bonus') {
        showToast('وصلك تحويل +50 ج.م من أستاذ كريم! 💛💸', 2800);
      } else if (reply.effect === 'uncle_morale_boost' || reply.effect === 'salma_energy') {
        showToast('معنوياتك ارتفعت وزادت طاقتك! ⚡✨', 2200);
      }
    }
  };

  const handleSetGpsTarget = (pin: GpsTargetPin | null) => {
    commitSave((prev) => ({ ...prev, activeGpsTarget: pin }));
    if (pin) {
      showToast(`تم تحديد المسار إلى: ${pin.label} 📍 اتبع الشعاع الذهبي!`, 2800);
    } else {
      showToast('تم إلغاء مسار الـ GPS', 1600);
    }
  };

  const handleFastTravelTukTuk = (dest: PhoneFastTravelDest) => {
    const cur = saveRef.current;
    if (!cur) return;
    if (cur.cash < 15) {
      audioRef.current?.playLockedDoor();
      showToast('محتاج 15 ج.م أجرة التوكتوك 🛺');
      return;
    }
    const targetCoords =
      dest === 'central'
        ? { x: CITY_LANDMARKS.centralSquareSpawn.x, z: CITY_LANDMARKS.centralSquareSpawn.z, yaw: -Math.PI / 2, label: 'شارع السوق الشعبي' }
        : dest === 'shops'
          ? { x: -2.0, z: 0.8, yaw: Math.PI, label: 'محلات السوق الشعبي' }
          : dest === 'corniche'
            ? { x: 58.0, z: -57.8, yaw: Math.PI, label: 'الكورنيش وبيت الأحلام' }
            : cur.housingTier >= 3
              ? { x: CITY_LANDMARKS.dreamVilla.x, z: CITY_LANDMARKS.dreamVilla.z + 10, yaw: 0, label: 'فيلا بيت الأحلام' }
              : cur.housingTier === 2
                ? { x: CITY_LANDMARKS.apartmentDoor.x + 1.2, z: CITY_LANDMARKS.apartmentDoor.z, yaw: Math.PI / 2, label: 'شقتك الشعبية' }
                : cur.housingTier === 1
                  ? { x: CITY_LANDMARKS.rooftopDoor.x + 1.2, z: CITY_LANDMARKS.rooftopDoor.z, yaw: Math.PI / 2, label: 'أوضة السطوح' }
                  : { x: CITY_LANDMARKS.alleySpawn.x, z: CITY_LANDMARKS.alleySpawn.z - 1.5, yaw: -Math.PI / 2, label: 'حارة البداية' };

    commitSave((prev) => ({
      ...prev,
      cash: prev.cash - 15,
      scene: 'city',
      walletTransactions: appendWalletTransaction(prev.walletTransactions, {
        label: `مشوار توكتوك (${targetCoords.label}) 🛺`,
        amount: -15,
        timeLabel: formatStoryTimeArabic(prev.timeOfDayHours),
        day: prev.day,
      }),
    }));
    audioRef.current?.playTukTukHorn();
    setPhoneOpen(false);
    setFadeOpacity(1);
    window.setTimeout(() => {
      controllerRef.current?.teleport(targetCoords.x, targetCoords.z, targetCoords.yaw, 0);
      setFadeOpacity(0);
      showToast(`التوكتوك وصّلك إلى ${targetCoords.label} 🛺✨`, 2600);
    }, 320);
  };

  const handleEmergencyButcherDelivery = () => {
    const cur = saveRef.current;
    if (!cur) return;
    if (cur.cash < 110) {
      audioRef.current?.playLockedDoor();
      showToast('محتاج 110 ج.م لتوصيل الطوارئ 🛵');
      return;
    }
    commitSave((prev) => ({
      ...prev,
      cash: prev.cash - 110,
      meatStock: Math.min(MAX_MEAT_STOCK, prev.meatStock + 10),
      breadStock: Math.min(MAX_BREAD_STOCK, prev.breadStock + 10),
      walletTransactions: appendWalletTransaction(prev.walletTransactions, {
        label: 'توصيل خامات طوارئ 🛵',
        amount: -110,
        timeLabel: formatStoryTimeArabic(prev.timeOfDayHours),
        day: prev.day,
      }),
    }));
    audioRef.current?.playCrateThud();
    showToast('وصلت خامات الطوارئ للعربية (+10 لحمة و +10 عيش) 🛵📦', 3000);
  };

  const handleFinishIncomingCall = (call: IncomingMilestoneCall) => {
    audioRef.current?.stopPhoneRingtone();
    setIncomingCall(null);
    commitSave((prev) => {
      const done = prev.milestoneCallsDone.includes(call.id)
        ? prev.milestoneCallsDone
        : [...prev.milestoneCallsDone, call.id];
      const bonus = call.rewardCash ?? 0;
      return {
        ...prev,
        cash: prev.cash + bonus,
        milestoneCallsDone: done,
        walletTransactions:
          bonus > 0
            ? appendWalletTransaction(prev.walletTransactions, {
                label: `مكافأة مكالمة ${call.callerName}`,
                amount: bonus,
                timeLabel: formatStoryTimeArabic(prev.timeOfDayHours),
                day: prev.day,
              })
            : prev.walletTransactions,
      };
    });
    if (call.rewardCash) {
      showToast(`هدية تشجيع من ${call.callerName}: +${call.rewardCash} ج.م 💸`, 2800);
    }
  };

  const handleBuyIngredient = (id: StoryIngredientId) => {
    const cur = saveRef.current;
    if (!cur) return;
    const res = buyStoryIngredient(cur, id);
    if (!res.ok) {
      audioRef.current?.playLockedDoor();
      showToast(res.reason ?? 'لا يمكن الشراء');
      return;
    }
    audioRef.current?.playItemCollect();
    commitSave(() => res.save);
    showToast('تم فتح الصنف الجديد في المنيو بنجاح ✅');
  };

  const handleBuyEquipment = (id: EquipmentUpgradeId) => {
    const cur = saveRef.current;
    if (!cur) return;
    const res = buyStoryEquipment(cur, id);
    if (!res.ok) {
      audioRef.current?.playLockedDoor();
      showToast(res.reason ?? 'لا يمكن الترقية');
      return;
    }
    audioRef.current?.playItemCollect();
    commitSave(() => res.save);
    showToast('تمت ترقية المعدات بنجاح 🔧✅');
  };

  const handleBuyBusiness = (tier: BusinessTier) => {
    const cur = saveRef.current;
    if (!cur) return;
    const res = buyStoryBusinessTier(cur, tier);
    if (!res.ok) {
      audioRef.current?.playLockedDoor();
      showToast(res.reason ?? 'لا يمكن الشراء');
      return;
    }
    audioRef.current?.playItemCollect();
    commitSave(() => res.save);
    setOpenShop(null);
    if (tier === 1) {
      showToast('ألف مبروك! عربيتك الخاصة جاهزة في ميدان عم أحمد — روح شوفها ⭐', 4000);
    } else if (tier === 2) {
      showToast('ألف مبروك! مطعمك الصغير اتفتح في ميدان عم أحمد — روح زوره ⭐', 4000);
    } else if (tier === 3) {
      showToast('مبروك يا معلم! المطعم الكبير الحديث مفتوح في حي الكورنيش (+75% أرباح) 🏢🔥', 4500);
    }
  };

  const handleBuyHousing = (tier: HousingTier) => {
    const cur = saveRef.current;
    if (!cur) return;
    const res = buyStoryHousingTier(cur, tier);
    if (!res.ok) {
      audioRef.current?.playLockedDoor();
      showToast(res.reason ?? 'لا يمكن الشراء');
      return;
    }
    audioRef.current?.playItemCollect();
    commitSave(() => res.save);
    if (res.triggersFinale) {
      triggerChapter7Finale(res.save.playerName);
      return;
    }
    setOpenShop(null);
    showToast(`ألف مبروك بيتك الجديد! مكافأة البقشيش الدائمة بقت +${getHousingTipBonusPct(tier)}% 🏠✨`, 4000);
  };

  // Sync grill slot count if player buys Extra Grill Slots upgrade
  useEffect(() => {
    if (!save) return;
    const targetCount = save.equipment.extraGrillSlots ? 6 : 4;
    if (grillSlotsRef.current.length !== targetCount) {
      const next = createInitialGrillSlots(save.equipment.extraGrillSlots);
      for (let i = 0; i < Math.min(grillSlotsRef.current.length, next.length); i += 1) {
        next[i] = grillSlotsRef.current[i];
      }
      grillSlotsRef.current = next;
    }
  }, [save?.equipment.extraGrillSlots]);

  // Notify player once they reach 150,000 EGP + Tier 3 Restaurant
  useEffect(() => {
    if (save && isReadyForDreamVillaFinale(save) && !villaReadyToastShownRef.current) {
      villaReadyToastShownRef.current = true;
      showToast('جمعت الـ 150,000 ج.م! روح مكتب السمسار واشتري بيت الأحلام 🏡💍', 5000);
    }
  }, [save, showToast]);

  // =========================================================================
  // ONE UNIFIED LIVE 3D FIRST-PERSON OPEN-WORLD RENDERER (NO MODE SWITCHES!)
  // =========================================================================
  const activeSceneId = save?.scene ?? 'apartment';

  useEffect(() => {
    if (phase !== 'playing' || !saveRef.current) return;
    const host = canvasHostRef.current;
    if (!host) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    const isSoftwareGl = detectSoftwareWebGL(renderer);
    const perfProfile = getRendererPerformanceProfile(
      settings.graphicsQuality,
      window.devicePixelRatio || 1,
      {
        isSoftwareGl,
        disableShadows: settings.disableShadows,
        reduceStreetTraffic: settings.reduceStreetTraffic,
      },
    );

    const initW = host.clientWidth || window.innerWidth;
    const initH = Math.max(1, host.clientHeight || window.innerHeight);
    const computeResponsiveFov = (w: number, h: number) => {
      const aspect = w / Math.max(1, h);
      if (aspect < 0.9) return 74;
      if (aspect > 1.85) return 62;
      return 65;
    };

    renderer.setPixelRatio(perfProfile.pixelRatio);
    renderer.setSize(initW, initH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = perfProfile.shadowsEnabled;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    let envTarget: THREE.WebGLRenderTarget | null = null;
    if (!isSoftwareGl && settings.graphicsQuality === 'high') {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTarget = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = perfProfile.envIntensity;
      roomEnv.dispose();
      pmrem.dispose();
    }
    const camera = new THREE.PerspectiveCamera(
      computeResponsiveFov(initW, initH),
      initW / initH,
      0.08,
      perfProfile.cameraFar,
    );
    scene.add(camera);
    cameraRef.current = camera;

    // Attach First-Person Right Hand directly to camera so held bread/sandwich moves naturally with player!
    const handRig = new FirstPersonHandRig();
    camera.add(handRig.root);
    handRigRef.current = handRig;

    const controller = new FirstPersonController({
      camera,
      domElement: renderer.domElement,
      onFootstep: (sp) => audioRef.current?.playFootstep(sp, activeSceneId === 'city' ? 'outdoor' : 'indoor'),
      onInteractKey: () => onInteractActionRef.current(),
      onJoystickChange: (st) => setJoystickVisual(st),
      onTapScreen: (cx, cy) => onTapScreenRef.current(cx, cy),
    });
    const initOrientPref =
      settingsRef.current.orientationPreference ?? (settingsRef.current.landscapeMode ? 'landscape' : 'auto');
    const initStage = resolveOrientationStage(initOrientPref, window.innerWidth, window.innerHeight);
    controller.setRotated90(initStage.isRotated90);
    controllerRef.current = controller;

    let builtInterior: (StoryBuiltScene & Partial<ApartmentBuiltScene>) | null = null;
    let builtCity: BuiltEgyptianCity | null = null;
    let kitchenRig: InWorldKitchenRig | null = null;
    let morningHoseRig: MorningHoseRig | null = null;
    let customerMgr: CityCustomerManager | null = null;

    if (activeSceneId === 'apartment') {
      wardrobeOpenRef.current = false;
      fridgeOpenRef.current = false;
      exitDoorOpenRef.current = false;
      scene.background = new THREE.Color(0xf2d9af);
      scene.fog = new THREE.Fog(0xf2d9af, 16, 42);
      // Strictly 2 active lights indoors (Hemisphere + Directional) for locked 60 FPS
      const hemi = new THREE.HemisphereLight(0xfff5e0, 0xc9a57d, 1.58);
      const keyDir = new THREE.DirectionalLight(0xffe6ba, 1.55);
      keyDir.position.set(1.4, 3.8, 4.6);
      scene.add(hemi, keyDir);

      builtInterior = buildApartmentScene();
      builtInteriorRef.current = builtInterior;
      builtCityRef.current = null;
      scene.add(builtInterior.root);
      controller.setCollisionWorld(builtInterior.colliders, builtInterior.bounds);
      controller.teleport(
        builtInterior.spawn.x,
        builtInterior.spawn.z,
        builtInterior.spawn.yaw,
        builtInterior.spawn.pitch,
      );
    } else if (
      activeSceneId === 'home_rooftop' ||
      activeSceneId === 'home_apartment' ||
      activeSceneId === 'home_villa'
    ) {
      scene.background = new THREE.Color(0x2a1c12);
      const hemi = new THREE.HemisphereLight(0xffe9c2, 0x5c3e2a, 0.95);
      const dir = new THREE.DirectionalLight(0xffd699, 1.15);
      dir.position.set(2, 5, 2);
      scene.add(hemi, dir);

      builtInterior = buildHomeInteriorScene(activeSceneId);
      builtInteriorRef.current = builtInterior;
      builtCityRef.current = null;
      scene.add(builtInterior.root);
      controller.setCollisionWorld(builtInterior.colliders, builtInterior.bounds);
      controller.teleport(
        builtInterior.spawn.x,
        builtInterior.spawn.z,
        builtInterior.spawn.yaw,
        builtInterior.spawn.pitch,
      );
    } else {
      // Full 5-District Interconnected 180m Cairo City + Dynamic 3D Skybox + Live In-World Kitchen + Smart Pedestrian AI
      scene.background = new THREE.Color(0xf4d8aa);
      scene.fog = new THREE.Fog(0xecd5ae, perfProfile.fogNear, perfProfile.fogFar);

      builtCity = buildEgyptianCity({
        isSoftwareGl: isSoftwareGl || settings.graphicsQuality === 'low',
        shadowsEnabled: perfProfile.shadowsEnabled,
        shadowMapSize: perfProfile.shadowMapSize,
        maxTukTuks: perfProfile.maxTukTuks,
        maxTextureAnisotropy: perfProfile.maxTextureAnisotropy,
        onTukTukHorn: () => audioRef.current?.playTukTukHorn(),
        onFireworkBurst: () => audioRef.current?.playFireworkBurst(),
      });
      builtCityRef.current = builtCity;
      builtInteriorRef.current = null;
      scene.add(builtCity.root);

      kitchenRig = new InWorldKitchenRig();
      scene.add(kitchenRig.root);
      kitchenRigRef.current = kitchenRig;

      morningHoseRig = new MorningHoseRig();
      scene.add(morningHoseRig.root);
      morningHoseRigRef.current = morningHoseRig;

      customerMgr = new CityCustomerManager({
        maxPedestrians: perfProfile.maxPedestrians,
        onCustomerSpeak: (npcId, text, tone) => {
          playCustomerVoiceBurst(npcId, text, tone);
        },
        onCustomerAngryLeave: (_npcId, line) => {
          const nextRating = Math.max(1.5, Number((starRatingRef.current - 0.15).toFixed(2)));
          starRatingRef.current = nextRating;
          setStarRating(nextRating);
          commitSave((prev) => ({ ...prev, starRating: nextRating }));
          const curSave = saveRef.current;
          if (curSave && curSave.chapter4ChallengeActive && !curSave.chapter4ChallengeDone) {
            commitSave((prev) => ({
              ...prev,
              chapter4ChallengeFailed: true,
              chapter4ChallengeServed: 0,
            }));
            showToast('زبون مشي زعلان! حاول تاني في تحدي الحاج حنفي 😤', 3200);
          } else {
            showToast(line, 2600);
          }
        },
      });
      scene.add(customerMgr.root);
      customerMgrRef.current = customerMgr;

      controller.setCollisionWorld(builtCity.colliders, builtCity.bounds);

      const cur = saveRef.current;
      const pending = pendingCityPoseRef.current;
      if (pending) {
        controller.teleport(pending.x, pending.z, pending.yaw, pending.pitch ?? 0);
        pendingCityPoseRef.current = null;
      } else if (cur && cur.chapter === 2 && !cur.chapter2Slept) {
        controller.teleport(
          CITY_LANDMARKS.alleySpawn.x,
          CITY_LANDMARKS.alleySpawn.z,
          CITY_LANDMARKS.alleySpawn.yaw,
          0,
        );
      } else if (cur && cur.chapter3MetUncleAhmed) {
        // Spawn behind the player's active cart/counter looking straight across the steaming grill & street!
        const anchor = getVenueAnchorForTier(cur.businessTier);
        controller.teleport(anchor.cookStandX, anchor.cookStandZ, Math.PI, -0.18);
      } else {
        controller.teleport(
          CITY_LANDMARKS.centralSquareSpawn.x,
          CITY_LANDMARKS.centralSquareSpawn.z,
          -Math.PI * 0.4,
          0,
        );
      }
    }

    const handleResize = () => {
      const w = host.clientWidth || window.innerWidth;
      const h = Math.max(1, host.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.fov = computeResponsiveFov(w, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    resizeStoryStageRef.current = handleResize;
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(host);
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let hudSyncAccum = 0;
    let clockSyncAccum = 0;
    let vitalSyncAccum = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const cur = saveRef.current;
      const isUiBlocking = Boolean(
        cutsceneRef.current ||
          pausedRef.current ||
          openShopRef.current ||
          phoneOpenRef.current ||
          sleepRecapRef.current ||
          storyCompleteRef.current,
      );

      // Apply movement speed multiplier from Energy (<20% fatigue), Morning Buff, and Carrying Crate
      if (cur) {
        controller.setSpeedMultiplier(
          getMovementSpeedMultiplier({
            energy: cur.energy,
            morningBuffActive: cur.morningBuffActive,
            carryingCrate: heldItemRef.current.kind === 'stock_crate',
          }),
        );
      }

      controller.setLocked(isUiBlocking);
      controller.update(dt);

      if (tiredHintCooldownRef.current > 0) tiredHintCooldownRef.current = Math.max(0, tiredHintCooldownRef.current - dt);
      if (lowStockHintCooldownRef.current > 0) lowStockHintCooldownRef.current = Math.max(0, lowStockHintCooldownRef.current - dt);

      // Advance 7-Minute Story Day Clock, Vitals, Boost Timers & Daily Street Events during active City gameplay
      if (cur && builtCity && !isUiBlocking && cur.chapter >= 3) {
        if (drinkBoostRef.current > 0) {
          drinkBoostRef.current = Math.max(0, drinkBoostRef.current - dt);
        }
        if (viralTrendRef.current > 0) {
          viralTrendRef.current = Math.max(0, viralTrendRef.current - dt);
        }

        const activeGrillCount = grillSlotsRef.current.filter((s) => s.phase !== 'empty').length;
        const drain = computeVitalDrain(dt, {
          isMoving: controller.isMoving,
          isSprinting: controller.isSprinting,
          isWorkingGrill: isShopOpenRef.current || activeGrillCount > 0,
        });
        cur.energy = clampVital(cur.energy + drain.energyDelta);
        cur.hunger = clampVital(cur.hunger + drain.hungerDelta);

        if (cur.energy < 20 && tiredHintCooldownRef.current <= 0) {
          tiredHintCooldownRef.current = 26;
          showToast('تعبت يا معلم، كل ساندوتش أو اشرب حاجة! ⚡🥖', 3000);
        }

        vitalSyncAccum += dt;
        if (vitalSyncAccum >= 1.0) {
          vitalSyncAccum = 0;
          const syncedEnergy = Math.round(cur.energy);
          const syncedHunger = Math.round(cur.hunger);
          const syncedDrink = Math.ceil(drinkBoostRef.current);
          const syncedViral = Math.ceil(viralTrendRef.current);
          setDrinkBoostRemaining((prev) => (prev === syncedDrink ? prev : syncedDrink));
          setViralTrendRemaining((prev) => (prev === syncedViral ? prev : syncedViral));
          setSave((prev) =>
            prev && (Math.round(prev.energy) !== syncedEnergy || Math.round(prev.hunger) !== syncedHunger)
              ? { ...prev, energy: cur.energy, hunger: cur.hunger }
              : prev,
          );
        }

        clockSyncAccum += dt;
        if (clockSyncAccum >= 0.5) {
          const nextHour = advanceStoryClock(cur.timeOfDayHours, clockSyncAccum);
          clockSyncAccum = 0;
          if (nextHour !== cur.timeOfDayHours) {
            cur.timeOfDayHours = nextHour;
            setSave((prev) => (prev ? { ...prev, timeOfDayHours: nextHour } : prev));
          }
          if (nextHour >= STORY_LAST_CALL_HOUR && lastCallToastDayRef.current !== cur.day) {
            lastCallToastDayRef.current = cur.day;
            showToast('الليل ليّل يا معلم 🌙 اقفل الشغل وروح نام في مكانك', 4200);
          }
          if (shouldTriggerChapter6Outage(cur)) {
            triggerChapter6Outage();
          }
        }
      }

      // Scene updates & lighting
      const currentCutsceneSpeaker = cutsceneRef.current
        ? (cutsceneRef.current.lines[cutsceneRef.current.index]?.speakerId ?? null)
        : null;

      if (builtInterior) {
        audioRef.current?.updateAmbientSizzle(0);
        if (builtInterior.setApartmentState && cur && activeSceneId === 'apartment') {
          const landlordBurstIn =
            cutsceneRef.current?.id === 'ch1_eviction' && cutsceneRef.current.index >= 1;
          const doorKnocking =
            cutsceneRef.current?.id === 'ch1_eviction' && cutsceneRef.current.index === 0;
          builtInterior.setApartmentState({
            frontDoorOpen: landlordBurstIn || exitDoorOpenRef.current,
            landlordVisible: landlordBurstIn,
            doorKnocking,
            landlordSpeaking: landlordBurstIn && currentCutsceneSpeaker === 'landlord',
            wardrobeOpen: wardrobeOpenRef.current,
            clothesCollected: cur.chapter1.clothesCollected,
            fridgeOpen: fridgeOpenRef.current,
            foodCollected: cur.chapter1.foodCollected,
            hideMarkers: Boolean(cutsceneRef.current),
          });
        }
        builtInterior.update(dt, elapsed);
      }

      if (builtCity && cur) {
        const lighting = sampleDayLighting(cur.timeOfDayHours);
        const bgHex = blackoutRef.current ? 0x090d1a : lighting.skyHex;
        const fogHex = blackoutRef.current ? 0x090d1a : lighting.fogHex;
        if (scene.background instanceof THREE.Color) scene.background.setHex(bgHex);
        if (scene.fog instanceof THREE.Fog) scene.fog.color.setHex(fogHex);

        builtCity.applyDynamicState({
          businessTier: cur.businessTier,
          housingTier: cur.housingTier,
          showBenefactor:
            (cur.chapter === 2 && cur.timeOfDayHours <= 7.2) ||
            cutsceneRef.current?.id === 'ch2_benefactor',
          showRivalChallenge: cur.chapter4ChallengeActive || cutsceneRef.current?.id === 'ch4_landlord_plot',
          showChapter5Cast:
            cutsceneRef.current?.id === 'ch4_landlord_plot' ||
            cutsceneRef.current?.id === 'ch5_plot_twist',
          showOutageFloodlights: cur.chapter6OutageNightActive && !blackoutRef.current,
          showWeddingFinale: cutsceneRef.current?.id === 'ch7_wedding_finale' || storyCompleteRef.current,
          questTarget: getQuestTargetLandmark(cur),
          activeCutsceneSpeaker: currentCutsceneSpeaker,
        });

        builtCity.update(
          dt,
          elapsed,
          controller.position.x,
          controller.position.z,
          lighting,
          blackoutRef.current,
        );

        // Live dynamic Tuk-Tuk collision boxes + spatial Cairo street ambience!
        controller.setDynamicColliders(builtCity.dynamicColliders);
        audioRef.current?.updateStreetAmbience({
          outdoor: true,
          timeOfDayHours: cur.timeOfDayHours,
          nearestTukTukDist: builtCity.getNearestTukTukDistance(),
          paused: Boolean(pausedRef.current),
        });

        // Auto-clear custom GPS pin upon arrival within 5m
        if (cur.activeGpsTarget) {
          const gpsDist = Math.hypot(
            controller.position.x - cur.activeGpsTarget.x,
            controller.position.z - cur.activeGpsTarget.z,
          );
          if (gpsDist < 5.0) {
            const reachedLabel = cur.activeGpsTarget.label;
            cur.activeGpsTarget = null;
            commitSave((prev) => ({ ...prev, activeGpsTarget: null }));
            showToast(`وصلت إلى ${reachedLabel} 📍✅`, 2400);
          }
        }

        // Live In-World First-Person Cooking Grill + Stock Visuals + Express Delivery Runner + Counter Hygiene + Smart Pedestrian AI
        controller.setSprintDisabled(heldItemRef.current.kind === 'stock_crate');
        if (kitchenRig) {
          const anchor = kitchenRig.syncVenue(
            cur.businessTier,
            cur.unlockedIngredients,
            cur.equipment.extraGrillSlots,
            isShopOpenRef.current,
          );
          kitchenRig.syncStockVisuals(
            cur.meatStock,
            cur.breadStock,
            cur.extrasStock ?? DEFAULT_INITIAL_EXTRAS_STOCK,
          );
          kitchenRig.setCounterDirty(cur.ordersSinceClean >= COUNTER_DIRT_THRESHOLD);
          kitchenRig.setBrightLightsEnabled(Boolean(cur.equipment.brightLights));

          // Advance 10-second Express Delivery Runner down Market Street -> spawn drop box beside cart
          const activeDelivery = expressDeliveryRef.current;
          if (activeDelivery) {
            if (activeDelivery.active && !activeDelivery.boxReady && !isUiBlocking) {
              activeDelivery.remainingSec = Math.max(0, activeDelivery.remainingSec - dt);
              if (activeDelivery.remainingSec <= 0) {
                activeDelivery.boxReady = true;
                setExpressDelivery({ ...activeDelivery });
                audioRef.current?.playCrateThud();
                showToast('وصل صندوق الدليفري جنب عربيتك! اضغط عليه لتفريغ البضاعة 📦✨', 3400);
              }
            }
            const progress01 = activeDelivery.boxReady
              ? 1
              : 1 - Math.max(0, activeDelivery.remainingSec) / EXPRESS_DELIVERY_SECONDS;
            kitchenRig.syncExpressDeliveryVisual({
              active: activeDelivery.active,
              progress01,
              boxReady: activeDelivery.boxReady,
            });
          } else {
            kitchenRig.syncExpressDeliveryVisual({ active: false, progress01: 0, boxReady: false });
          }

          if (!isUiBlocking) {
            const cookSpeedMult = getCookingSpeedMultiplier({
              energy: cur.energy,
              morningBuffActive: cur.morningBuffActive,
              drinkBoostRemaining: drinkBoostRef.current,
            });
            const grillTick = advanceGrillSlots(
              grillSlotsRef.current,
              dt,
              cur.equipment.grillSpeedLevel,
              cookSpeedMult,
            );
            grillSlotsRef.current = grillTick.slots;
            if (grillTick.newlyCooked.length > 0) {
              audioRef.current?.playItemCollect();
            }
            if (grillTick.newlyWarning.length > 0) {
              showToast('الكبدة قربت تنشف! قلّبها على الصاج عشان ما تتحرقش 🔄', 2600);
            }
            if (grillTick.newlyBurnt.length > 0) {
              audioRef.current?.playLockedDoor();
              showToast('خلي بالك! فيه طاسة اتحرقت على الصاج 💨🗑️', 2200);
            }
          }
          kitchenRig.updateVisuals(grillSlotsRef.current, elapsed, camera);

          // 3D Distance-Attenuated Continuous Grill Sizzle Audio
          const distToCart = Math.hypot(controller.position.x - anchor.x, controller.position.z - anchor.z);
          const activeCookingSlots = grillSlotsRef.current.filter((s) => s.phase !== 'empty').length;
          audioRef.current?.updateAmbientSizzle(
            isUiBlocking ? 0 : computeSpatialSizzleGain(distToCart, activeCookingSlots),
          );

          // 1 Random Daily Street Event (Food Blogger 🎥 or Loyal Regular ⭐) once shop is open past 10:00
          if (
            customerMgr &&
            !isUiBlocking &&
            isShopOpenRef.current &&
            cur.chapter3MetUncleAhmed &&
            cur.timeOfDayHours >= 10.0 &&
            cur.timeOfDayHours < STORY_LAST_CALL_HOUR - 1.0 &&
            cur.dailyEventDoneDay < cur.day
          ) {
            const eventKind = Math.random() < 0.62 ? 'blogger' : 'regular';
            const spawned = customerMgr.triggerDailyStreetEvent(eventKind, anchor);
            if (spawned) {
              cur.dailyEventDoneDay = cur.day;
              commitSave((prev) => ({ ...prev, dailyEventDoneDay: prev.day }));
              showToast(
                eventKind === 'blogger'
                  ? '🎥 فود بلوجر الحارة جاي يصوّر ريفيو عندك! ظبّط له الساندوتش بسرعة 🔥'
                  : '⭐ زبونك الدائم جاي مخصوص عشان أكل إيدك!',
                3600,
              );
            }
          }

          if (tukTukSplashCooldownRef.current > 0) {
            tukTukSplashCooldownRef.current = Math.max(0, tukTukSplashCooldownRef.current - dt);
          }

          if (morningHoseRig) {
            const hoseFeatureEnabled = isMorningHoseFeatureAvailable({
              toggleEnabled: adam878443EnabledRef.current,
              scene: cur.scene,
              chapter: cur.chapter,
              chapter2Slept: cur.chapter2Slept,
            });
            morningHoseRig.syncAnchor(anchor.x, anchor.z, cur.businessTier);
            morningHoseRig.syncVisualState({
              featureEnabled: hoseFeatureEnabled,
              holdingHose: heldItemRef.current.kind === 'hose_nozzle',
              doneToday: isMorningHoseCleanedToday(cur),
              completedAtHour: cur.morningHoseCompletedAtHour ?? 0,
              timeOfDayHours: cur.timeOfDayHours,
              patchWetness: hosePatchesRef.current,
              elapsed,
            });

            const sprayingActive =
              hoseFeatureEnabled &&
              !isUiBlocking &&
              heldItemRef.current.kind === 'hose_nozzle' &&
              hoseSprayingRef.current;

            audioRef.current?.setWaterSprayActive(sprayingActive);
            handRig.setSprayActive(sprayingActive);

            const sprayRes = morningHoseRig.updateSpray(dt, elapsed, sprayingActive, camera);
            if (sprayingActive) {
              const patchRes = advanceHoseSprayPatches(
                hosePatchesRef.current,
                dt,
                sprayRes.streamHitLocalX,
                sprayRes.streamHitLocalZ,
              );
              hosePatchesRef.current = patchRes.patches;
              const nextPct = Math.round(patchRes.progress01 * 100);
              setHoseProgressPct((prev) => (prev === nextPct ? prev : nextPct));

              if (patchRes.completedNow) {
                hoseSprayingRef.current = false;
                setIsSprayingHose(false);
                audioRef.current?.setWaterSprayActive(false);
                handRig.setSprayActive(false);
                heldItemRef.current = { kind: 'none' };
                setHeldItem({ kind: 'none' });
                audioRef.current?.playMorningBlessingChime();
                commitSave((prev) => ({
                  ...prev,
                  morningHoseCleanedDay: prev.day,
                  morningHoseBuffDay: prev.day,
                  morningHoseCompletedAtHour: prev.timeOfDayHours,
                }));
                showToast('✨ بركة الصبح! رشّيت قدام المحل (+15% زباين وبقشيش طول اليوم 💧)', 4200);
              }

              // Passing pedestrian splash humor (bubbles + Deltarune voice blip + fast flee)
              customerMgr?.splashByHoseStream({
                hitWorldX: sprayRes.streamHitWorldX,
                hitWorldZ: sprayRes.streamHitWorldZ,
                rayOriginX: sprayRes.rayOriginX,
                rayOriginZ: sprayRes.rayOriginZ,
                rayDirX: sprayRes.rayDirX,
                rayDirZ: sprayRes.rayDirZ,
              });

              // Passing Tuk-Tuk splash humor (horn + funny toast on cooldown)
              if (tukTukSplashCooldownRef.current <= 0) {
                const dirLen = Math.hypot(sprayRes.rayDirX, sprayRes.rayDirZ) || 1;
                const ndx = sprayRes.rayDirX / dirLen;
                const ndz = sprayRes.rayDirZ / dirLen;
                for (const tt of builtCity.getTukTukStates()) {
                  const hitNear =
                    sprayRes.streamHitWorldX !== null &&
                    sprayRes.streamHitWorldZ !== null &&
                    Math.hypot(tt.x - sprayRes.streamHitWorldX, tt.z - sprayRes.streamHitWorldZ) <= 1.85;
                  const ox = tt.x - sprayRes.rayOriginX;
                  const oz = tt.z - sprayRes.rayOriginZ;
                  const proj = ox * ndx + oz * ndz;
                  const perp = Math.abs(ox * ndz - oz * ndx);
                  const hitCone = proj > 0.8 && proj <= 7.2 && perp <= 1.3;
                  if (hitNear || hitCone) {
                    tukTukSplashCooldownRef.current = 4.5;
                    audioRef.current?.playTukTukHorn();
                    showToast('سواق التوكتوك: حاسب يا أسطى التوكتوك لسه مغسول! 🛺💦', 2400);
                    break;
                  }
                }
              }
            }
          }

          if (customerMgr) {
            customerMgr.update(dt, {
              isShopOpen: isShopOpenRef.current && cur.timeOfDayHours < STORY_LAST_CALL_HOUR,
              anchor,
              save: cur,
              starRating: starRatingRef.current,
              playerX: controller.position.x,
              playerZ: controller.position.z,
              paused: isUiBlocking,
              viralTrendActive: viralTrendRef.current > 0,
              hoseBlessingActive: isMorningHoseBlessingActive(cur, adam878443EnabledRef.current),
            });
          }
        }
      }

      // Update First-Person Right Hand (visibly holds bread, sandwich, wooden meat crate, bread sack, hose nozzle, or cleaning rag!)
      handRig.syncHeld(heldItemRef.current);
      handRig.update(dt, elapsed, controller.isMoving && !isUiBlocking);

      // Throttle HUD updates (crosshair raycast, interactables, projected 3D customer bubbles & Mini-Map) to 5 Hz max (200ms)
      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.2 && cur) {
        hudSyncAccum = 0;

        let nextTarget:
          | { kind: 'kitchen'; meta: KitchenTargetMeta }
          | { kind: 'hose' }
          | { kind: 'customer'; npcId: number }
          | { kind: 'landmark'; point: InteractivePoint }
          | null = null;
        let nextLabel: string | null = null;
        let highlightedKitchenId: string | null = null;
        let highlightedNpcId: number | null = null;
        let highlightedHose = false;

        if (!isUiBlocking) {
          // 1. Center-Crosshair 3D Raycast against Live Kitchen Stations, Morning Hose & Waiting Customers within 4.5m
          if (builtCity && (kitchenRig || morningHoseRig || customerMgr)) {
            const raycaster = raycasterRef.current;
            raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
            raycaster.far = COOKING_INTERACT_REACH_M;

            const rayTargets: THREE.Object3D[] = [];
            if (morningHoseRig && adam878443EnabledRef.current) {
              rayTargets.push(...morningHoseRig.raycastTargets);
            }
            if (kitchenRig) rayTargets.push(...kitchenRig.raycastTargets);
            if (customerMgr) rayTargets.push(...customerMgr.raycastTargets);

            const hits = raycaster.intersectObjects(rayTargets, false);
            for (const hit of hits) {
              const hoseId = hit.object.userData.morningHoseTargetId as string | undefined;
              if (hoseId === 'morning_hose_coil' && morningHoseRig) {
                let vis = true;
                let obj: THREE.Object3D | null = hit.object;
                while (obj) {
                  if (!obj.visible) {
                    vis = false;
                    break;
                  }
                  obj = obj.parent;
                }
                if (vis) {
                  nextTarget = { kind: 'hose' };
                  nextLabel =
                    heldItemRef.current.kind === 'hose_nozzle'
                      ? 'سيب خرطوم المية ✕'
                      : 'امسك خرطوم المية 💧';
                  highlightedHose = true;
                  break;
                }
              }

              const kId = hit.object.userData.kitchenTargetId as string | undefined;
              if (kId && kitchenRig) {
                let vis = true;
                let obj: THREE.Object3D | null = hit.object;
                while (obj) {
                  if (!obj.visible) {
                    vis = false;
                    break;
                  }
                  obj = obj.parent;
                }
                if (!vis) continue;
                const meta = kitchenRig.getTargetById(kId);
                if (meta) {
                  nextTarget = { kind: 'kitchen', meta };
                  nextLabel =
                    heldItemRef.current.kind === 'stock_crate' &&
                    meta.action.type !== 'open_close_sign' &&
                    meta.action.type !== 'delivery_box'
                      ? 'فضّي البضاعة 📦'
                      : meta.getLabel(
                          heldItemRef.current,
                          grillSlotsRef.current,
                          isShopOpenRef.current,
                        );
                  highlightedKitchenId = kId;
                  break;
                }
              }

              const npcId = hit.object.userData.customerNpcId as number | undefined;
              if (typeof npcId === 'number' && customerMgr && customerMgr.isCustomerWaiting(npcId)) {
                nextTarget = { kind: 'customer', npcId };
                nextLabel = customerMgr.getCustomerInteractLabel(npcId, heldItemRef.current);
                highlightedNpcId = npcId;
                break;
              }
            }
          }

          // 1a. Proximity unload prompt when holding a stock crate near the cart
          if (!nextTarget && builtCity && heldItemRef.current.kind === 'stock_crate') {
            const anchor = getVenueAnchorForTier(cur.businessTier);
            const d = Math.hypot(controller.position.x - anchor.x, controller.position.z - anchor.z);
            if (d <= 4.2) {
              nextLabel = 'فضّي البضاعة 📦';
            }
          }

          // 1b. Forgiving front-cone customer serve target when holding a finished sandwich
          if (
            !nextTarget &&
            builtCity &&
            customerMgr &&
            heldItemRef.current.kind === 'sandwich' &&
            heldItemRef.current.meat !== null
          ) {
            const coneNpcId = customerMgr.findBestWaitingCustomerInView(
              controller.position.x,
              controller.position.z,
              controller.yaw,
              heldItemRef.current,
            );
            if (coneNpcId !== null) {
              nextTarget = { kind: 'customer', npcId: coneNpcId };
              nextLabel = customerMgr.getCustomerInteractLabel(coneNpcId, heldItemRef.current);
              highlightedNpcId = coneNpcId;
            }
          }

          // 1c. Forgiving proximity/cone highlight for coiled morning water hose
          if (
            !nextTarget &&
            builtCity &&
            morningHoseRig &&
            adam878443EnabledRef.current &&
            isMorningHoseFeatureAvailable({
              toggleEnabled: adam878443EnabledRef.current,
              scene: cur.scene,
              chapter: cur.chapter,
              chapter2Slept: cur.chapter2Slept,
            }) &&
            !isMorningHoseCleanedToday(cur) &&
            heldItemRef.current.kind === 'none'
          ) {
            const anchor = getVenueAnchorForTier(cur.businessTier);
            const hoseX = anchor.x + HOSE_LOCAL_POS.x;
            const hoseZ = anchor.z + HOSE_LOCAL_POS.z;
            const dx = hoseX - controller.position.x;
            const dz = hoseZ - controller.position.z;
            const dist = Math.hypot(dx, dz);
            const fx = -Math.sin(controller.yaw);
            const fz = -Math.cos(controller.yaw);
            if (dist <= 2.4 && (dist < 0.85 || (dx * fx + dz * fz) / Math.max(0.001, dist) >= 0.45)) {
              nextTarget = { kind: 'hose' };
              nextLabel = 'امسك خرطوم المية 💧';
              highlightedHose = true;
            }
          }

          // 2. Fallback to World Landmarks (Apartment 2-step doors/items, Bed, Uncle Ahmed, Shops, Home Doors)
          if (!nextTarget && !nextLabel) {
            let points: InteractivePoint[] = [];
            if (builtInterior) {
              points = builtInterior.interactables.map((pt) => {
                if (activeSceneId === 'apartment') {
                  if (pt.id === 'wardrobe') {
                    return {
                      ...pt,
                      label: wardrobeOpenRef.current ? 'خد الهدوم 👕' : 'افتح الدولاب 🚪',
                      completed: cur.chapter1.clothesCollected,
                    };
                  }
                  if (pt.id === 'fridge') {
                    return {
                      ...pt,
                      label: fridgeOpenRef.current ? 'خد الأكل 🥪' : 'افتح التلاجة ❄️',
                      completed: cur.chapter1.foodCollected,
                    };
                  }
                  if (pt.id === 'exit_door') {
                    return {
                      ...pt,
                      label: canExitApartment(cur.chapter1)
                        ? 'افتح الباب واخرج 🚪'
                        : 'افتح الباب (لمّ حاجاتك الأول) 🔒',
                    };
                  }
                }
                return pt;
              });
            } else if (builtCity) {
              points = builtCity.getInteractables({
                chapter: cur.chapter,
                chapter2Slept: cur.chapter2Slept,
                chapter3MetUncleAhmed: cur.chapter3MetUncleAhmed,
                businessTier: cur.businessTier,
                housingTier: cur.housingTier,
              });
            }
            const best = controller.findActiveInteractable(points);
            if (best) {
              nextTarget = { kind: 'landmark', point: best };
              nextLabel = best.label;
            }
          }
        }

        kitchenRig?.setHighlightedId(highlightedKitchenId);
        morningHoseRig?.setHighlighted(highlightedHose);
        customerMgr?.setHighlightedNpc(highlightedNpcId);
        activeTargetRef.current = nextTarget;

        setActiveInteractLabel((prev) => (prev === nextLabel ? prev : nextLabel));
        setHasInteractTarget(Boolean(nextTarget || nextLabel));

        // Sync Express Delivery countdown & Fleeing Runner status to HUD
        if (expressDeliveryRef.current) {
          const curDel = expressDeliveryRef.current;
          setExpressDelivery((prev) =>
            prev &&
            prev.boxReady === curDel.boxReady &&
            Math.ceil(prev.remainingSec) === Math.ceil(curDel.remainingSec)
              ? prev
              : { ...curDel },
          );
        }
        const activeFlee = customerMgr?.getActiveFleeingRunner() ?? null;
        setFleeingRunner((prev) => {
          if (!activeFlee && !prev) return prev;
          if (!activeFlee) return null;
          if (
            prev &&
            prev.npcId === activeFlee.npcId &&
            Math.ceil(prev.remainingSec) === Math.ceil(activeFlee.remainingSec)
          ) {
            return prev;
          }
          return activeFlee;
        });

        // Detect if player is aiming at a cooked/warning grill slot while holding bread -> show secondary Stir button!
        let nextStirrable: number | null = null;
        if (
          nextTarget?.kind === 'kitchen' &&
          nextTarget.meta.action.type === 'grill_slot' &&
          heldItemRef.current.kind === 'sandwich'
        ) {
          const sl = grillSlotsRef.current[nextTarget.meta.action.slotIndex];
          if (sl && (sl.phase === 'cooked' || sl.phase === 'warning')) {
            nextStirrable = nextTarget.meta.action.slotIndex;
          }
        }
        setStirrableSlotIdx((prev) => (prev === nextStirrable ? prev : nextStirrable));

        if (!builtCity) {
          controller.setDynamicColliders([]);
          audioRef.current?.updateStreetAmbience({
            outdoor: false,
            timeOfDayHours: cur.timeOfDayHours,
            nearestTukTukDist: 999,
            paused: Boolean(pausedRef.current),
          });
        }

        if (builtCity) {
          const anchor = getVenueAnchorForTier(cur.businessTier);
          const distToCart = Math.hypot(controller.position.x - anchor.x, controller.position.z - anchor.z);
          const isNear = distToCart < 5.4;
          setNearCart((prev) => (prev === isNear ? prev : isNear));
          const showMorningHint = shouldShowMorningHoseHint({
            toggleEnabled: adam878443EnabledRef.current,
            save: cur,
            distToCart,
            holdingHose: heldItemRef.current.kind === 'hose_nozzle',
          });
          setMorningHoseHintVisible((prev) => (prev === showMorningHint ? prev : showMorningHint));
          setMiniMapPose((prev) =>
            Math.abs(prev.x - controller.position.x) < 0.08 &&
            Math.abs(prev.z - controller.position.z) < 0.08 &&
            Math.abs(prev.yaw - controller.yaw) < 0.04
              ? prev
              : {
                  x: controller.position.x,
                  z: controller.position.z,
                  yaw: controller.yaw,
                },
          );
          // Expose silent DOM attribute for live Tuk-Tuk traffic verification (zero UI clutter!)
          const ttStates = builtCity.getTukTukStates();
          host.setAttribute(
            'data-tuktuk-pos',
            ttStates.map((s) => `${s.x.toFixed(1)},${s.z.toFixed(1)}`).join('|'),
          );
          if (customerMgr) {
            const w = host.clientWidth || window.innerWidth;
            const h = host.clientHeight || window.innerHeight;
            setCustomerBubbles(isUiBlocking ? [] : customerMgr.projectBubbles(camera, w, h));
            setActiveOrderTickets(isUiBlocking ? [] : customerMgr.getActiveWaitingTickets());
          }
        } else {
          setNearCart(false);
          setMorningHoseHintVisible(false);
          setCustomerBubbles([]);
          setActiveOrderTickets([]);
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(tick);
        }, 75);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      audioRef.current?.updateAmbientSizzle(0);
      audioRef.current?.setWaterSprayActive(false);
      resizeStoryStageRef.current = null;
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      controller.dispose();
      controllerRef.current = null;
      cameraRef.current = null;
      kitchenRig?.dispose();
      kitchenRigRef.current = null;
      morningHoseRig?.dispose();
      morningHoseRigRef.current = null;
      handRig.dispose();
      handRigRef.current = null;
      customerMgr?.dispose();
      customerMgrRef.current = null;
      builtInterior?.dispose();
      builtInteriorRef.current = null;
      builtCity?.dispose();
      builtCityRef.current = null;
      scene.environment = null;
      envTarget?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [
    activeSceneId,
    commitSave,
    phase,
    playCustomerVoiceBurst,
    settings.disableShadows,
    settings.graphicsQuality,
    settings.reduceStreetTraffic,
    showToast,
    triggerChapter6Outage,
  ]);

  // Mini-Map Blips (Work, Home, 3 Shops, Active Quest)
  const miniMapBlips = useMemo<MiniMapBlip[]>(() => {
    if (!save || save.scene !== 'city') return [];
    const blips: MiniMapBlip[] = [];
    const work = getWorkLandmark(save.businessTier);
    const home = getHomeLandmark(save.housingTier);

    blips.push({ id: 'home', x: home.x, z: home.z, kind: 'home', label: 'البيت' });
    if (save.chapter >= 3 || save.chapter2Slept) {
      blips.push(
        { id: 'work', x: work.x, z: work.z, kind: 'work', label: 'الشغل' },
        { id: 'butcher', x: CITY_LANDMARKS.butcherShop.x, z: CITY_LANDMARKS.butcherShop.z, kind: 'shop', label: 'جزارة المعلم' },
        { id: 'equipment', x: CITY_LANDMARKS.equipmentShop.x, z: CITY_LANDMARKS.equipmentShop.z, kind: 'shop', label: 'محل المعدات' },
        { id: 'broker', x: CITY_LANDMARKS.brokerShop.x, z: CITY_LANDMARKS.brokerShop.z, kind: 'broker', label: 'مكتب السمسار' },
      );
    }
    const quest = getQuestTargetLandmark(save);
    if (quest) {
      blips.push({ id: 'quest', x: quest.x, z: quest.z, kind: 'quest', label: 'المهمة' });
    }
    return blips;
  }, [save]);

  const chapter1Objectives = useMemo(
    () => (save ? getChapter1Objectives(save.chapter1) : []),
    [save],
  );

  // =========================================================================
  // RENDER: STORY ENTRY MODAL & PLAYER NAME MODAL (RESPONSIVE & SCROLLABLE)
  // =========================================================================
  if (phase === 'entry' || phase === 'name_input') {
    return (
      <div
        className="fixed inset-0 z-40 overflow-hidden select-none"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, #4a2511 0%, #241108 55%, #120804 100%)',
        }}
      >
        <div
          data-story-mode="true"
          data-story-orientation={isPortrait ? 'portrait' : 'landscape'}
          data-rotated-90={isRotated90 ? 'true' : 'false'}
          data-modal-root="true"
          dir="rtl"
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className={
            isRotated90
              ? 'flex items-center justify-center p-3 overflow-hidden'
              : 'absolute inset-0 flex items-center justify-center p-3 sm:p-4 overflow-hidden'
          }
          style={
            isRotated90
              ? {
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: `${storyStageLayout.stageWidth}px`,
                  height: `${storyStageLayout.stageHeight}px`,
                  transformOrigin: 'top left',
                  transform: `translateX(${viewportSize.width}px) rotate(90deg)`,
                  fontFamily: "'Cairo', sans-serif",
                }
              : {
                  paddingTop: 'var(--safe-top)',
                  paddingBottom: 'var(--safe-bottom)',
                  fontFamily: "'Cairo', sans-serif",
                }
          }
        >
        {phase === 'entry' ? (
          <div
            data-story-entry-modal="true"
            className={`w-full ${
              isPortrait ? 'max-w-[430px]' : 'max-w-[700px]'
            } max-h-[90%] rounded-[28px] border-[3px] border-[#e6b35a] shadow-[0_24px_60px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden`}
            style={{
              background: 'linear-gradient(180deg, rgba(48,25,13,0.98) 0%, rgba(26,13,7,0.99) 100%)',
            }}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#e6b35a]/30 px-5 py-3.5 shrink-0">
              <div className="min-w-0">
                <h1
                  className={`${
                    isPortrait ? 'text-xl' : 'text-lg sm:text-3xl'
                  } font-black text-[#ffd966] leading-snug`}
                >
                  ستوري مود — حكاية ملك الكبدة 🎬
                </h1>
                <p className="text-xs sm:text-sm font-bold text-[#e6cba5]/90 mt-0.5">
                  من أوضة إيجار وفرشة كرتون.. لحد المطعم الكبير وفيلا الأحلام 💍
                </p>
              </div>
              <button
                type="button"
                data-story-exit-btn="true"
                onClick={onExitToMainMenu}
                className="px-3.5 py-2 rounded-xl border-2 border-[#e6b35a]/60 bg-[#351b0e] text-[#ffd966] font-black text-xs sm:text-sm cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
              >
                القائمة الرئيسية
              </button>
            </div>

            <div
              className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-3.5 kebda-scroll"
              style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
            >
              <div className={`grid gap-3.5 ${isPortrait ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {existingSave && (
                  <button
                    type="button"
                    data-story-continue-btn="true"
                    onClick={handleContinueStory}
                    className="rounded-2xl border-[3px] border-[#fff3c4] p-4 text-right flex flex-col justify-between gap-2 shadow-[0_8px_22px_rgba(0,0,0,0.5)] cursor-pointer active:scale-[0.98] transition-transform"
                    style={{
                      background: 'linear-gradient(180deg, #ffe066 0%, #e59316 100%)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-black text-[#2e1205]">استكمال القصة ▶️</span>
                      <Play className="w-5 h-5 text-[#2e1205] fill-[#2e1205]" />
                    </div>
                    <div className="text-xs font-extrabold text-[#3d1a08] space-y-0.5">
                      <div>البطل: {existingSave.playerName}</div>
                      <div className="tabular-nums">
                        الفصل {existingSave.chapter} • اليوم {existingSave.day} •{' '}
                        {existingSave.cash.toLocaleString('en-US')} ج.م
                      </div>
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  data-story-new-btn="true"
                  onClick={handleStartNewStoryClick}
                  className={`rounded-2xl border-2 p-4 text-right flex flex-col justify-between gap-2 shadow-[0_8px_22px_rgba(0,0,0,0.45)] cursor-pointer active:scale-[0.98] transition-transform ${
                    existingSave
                      ? 'border-[#e6b35a]/80 bg-[#3a1d0f] text-[#fff6e5]'
                      : isPortrait
                        ? 'border-[#fff3c4] bg-gradient-to-b from-[#ffe066] to-[#e59316] text-[#2e1205]'
                        : 'col-span-2 border-[#fff3c4] bg-gradient-to-b from-[#ffe066] to-[#e59316] text-[#2e1205]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-black">
                      {confirmOverwrite ? 'تأكيد مسح الحفظ وبدء قصة جديدة ⚠️' : 'قصة جديدة ✨'}
                    </span>
                    {confirmOverwrite ? <RotateCcw className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
                  </div>
                  <p className="text-xs font-bold opacity-85">
                    {confirmOverwrite
                      ? 'اضغط مرة تانية لتأكيد مسح التقدم القديم والبدء من الفصل الأول'
                      : 'ابدأ رحلتك من الفصل الأول واختر اسمك في القصة'}
                  </p>
                </button>
              </div>

              <div className="rounded-xl border border-[#e6b35a]/40 bg-[#1b0d06] p-2.5">
                <div className="text-[11px] font-black text-[#ffd966] mb-1.5">اتجاه الشاشة 📱</div>
                <div className="grid grid-cols-3 gap-1.5" data-story-entry-orientation="true">
                  {(
                    [
                      { id: 'auto', label: 'تلقائي 🔄' },
                      { id: 'portrait', label: 'بالطول 📱' },
                      { id: 'landscape', label: 'بالعرض 📺' },
                    ] as const
                  ).map((opt) => {
                    const selected = activeOrientationPref === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-story-orientation-option={opt.id}
                        aria-pressed={selected}
                        onClick={() => handleChangeStoryOrientation(opt.id)}
                        className={`py-1.5 px-2 rounded-lg border text-[11px] font-black transition-all cursor-pointer active:scale-95 ${
                          selected
                            ? 'border-[#fff3c4] bg-gradient-to-b from-[#ffe066] to-[#e59316] text-[#2b1205]'
                            : 'border-[#e6b35a]/45 bg-[#2a150b] text-[#fde68a]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <form
            data-story-name-modal="true"
            onSubmit={handleConfirmName}
            className="w-full max-w-[540px] max-h-[90%] rounded-[28px] border-[3px] border-[#e6b35a] shadow-[0_24px_60px_rgba(0,0,0,0.82)] flex flex-col overflow-hidden"
            style={{
              background: 'linear-gradient(180deg, rgba(48,25,13,0.98) 0%, rgba(26,13,7,0.99) 100%)',
            }}
          >
            <div
              className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 flex flex-col gap-4 kebda-scroll"
              style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
            >
              <div className="text-center">
                <h2 className="text-2xl font-black text-[#ffd966]">اكتب اسمك في القصة</h2>
                <p className="text-xs font-bold text-[#e6cba5]/85 mt-1">
                  الشخصيات كلها هتندهلك باسمك في كل المشاهد (الاسم الافتراضي: {DEFAULT_STORY_PLAYER_NAME})
                </p>
              </div>

              <input
                type="text"
                data-story-name-input="true"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={20}
                autoFocus
                placeholder={`مثال: ${DEFAULT_STORY_PLAYER_NAME}`}
                className="w-full rounded-2xl border-2 border-[#e6b35a] bg-[#180b05] px-4 py-3 text-center text-lg font-black text-[#fff7e6] placeholder:text-[#a68a64] focus:outline-none focus:ring-2 focus:ring-[#ffd966]"
              />

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPhase('entry')}
                  className="px-5 py-3 rounded-2xl border-2 border-[#e6b35a]/50 bg-[#2d160b] text-[#e6cba5] font-black text-sm cursor-pointer active:scale-95"
                >
                  رجوع
                </button>
                <button
                  type="submit"
                  data-story-name-submit="true"
                  className="flex-1 py-3 rounded-2xl border-[3px] border-[#fff3c4] bg-gradient-to-b from-[#ffe066] to-[#e59316] text-[#2e1205] font-black text-base shadow-[0_6px_18px_rgba(0,0,0,0.5)] cursor-pointer active:scale-95"
                >
                  ابدأ الحكاية 🎬
                </button>
              </div>
            </div>
          </form>
        )}
        <OfflineBanner />
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: ONE UNIFIED STANDALONE LIVE FIRST-PERSON STORY WORLD
  // =========================================================================
  const heldItemLabel = formatHeldItemArabic(heldItem);
  const canEatHeldSandwich = heldItem.kind === 'sandwich' && heldItem.meat !== null;
  const unreadPhoneCount = save
    ? save.phoneMessages.filter((m) => m.unread).length +
      Object.values(save.phoneChats).reduce((acc, t) => acc + t.unreadCount, 0)
    : 0;
  const activeSideOrder = save
    ? save.dailyContracts.find((c) => c.accepted && !c.completed && !c.declined) ?? null
    : null;
  const rushStatus = save ? getRushHourStatus(save.timeOfDayHours) : null;
  const isCounterDirty = Boolean(save && save.ordersSinceClean >= COUNTER_DIRT_THRESHOLD);
  const activeQuestTarget = save ? getQuestTargetLandmark(save) : null;
  const activeQuestDistanceM =
    activeQuestTarget && save?.scene === 'city'
      ? Math.round(Math.hypot(activeQuestTarget.x - miniMapPose.x, activeQuestTarget.z - miniMapPose.z))
      : null;

  const extraQueueTickets = activeOrderTickets.slice(1);
  const readyExtraQueueCount = extraQueueTickets.filter(
    (t) => evaluateOrderChecklist(t.order, heldItem).readyToServe,
  ).length;
  const frontTicket = activeOrderTickets[0] ?? null;

  const orderQueueElement =
    !cutscene && !openShop && !phoneOpen && !paused && !sleepRecap && !storyCompleteOpen && frontTicket ? (
      <div
        dir="rtl"
        data-story-order-queue="true"
        className="pointer-events-none flex flex-col items-end gap-1"
      >
        {(() => {
          const check = evaluateOrderChecklist(frontTicket.order, heldItem);
          const isUrgent = frontTicket.patienceRatio < 0.28;
          const canDirectServe = nearCart && check.readyToServe;
          return (
            <button
              key={frontTicket.npcId}
              type="button"
              data-story-order-ticket={frontTicket.npcId}
              data-order-slot="1"
              data-order-ready={check.readyToServe ? 'true' : 'false'}
              data-story-hud-control="true"
              onClick={() => {
                if (canDirectServe) {
                  executeCustomerServe(frontTicket.npcId);
                } else if (nearCart) {
                  showToast(
                    `الزبون #1: ${BREAD_META[frontTicket.order.bread].arabic} ${MEAT_META[frontTicket.order.meat].arabic}${
                      frontTicket.order.toppings.length > 0
                        ? ` + ${frontTicket.order.toppings.map((t) => TOPPING_META[t].arabic).join(' و')}`
                        : ' سادة'
                    }`,
                    2200,
                  );
                }
              }}
              className={`pointer-events-auto text-right rounded-2xl border-2 shadow-[0_8px_20px_rgba(0,0,0,0.68)] transition-all duration-150 cursor-pointer active:scale-95 ${
                isPortrait ? 'w-[158px] px-2 py-1.5' : 'w-[174px] px-2.5 py-1.5'
              } ${
                check.exactPerfect
                  ? 'border-[#fde047] bg-[#132f18]/95 ring-2 ring-[#fde047]/55'
                  : check.readyToServe
                    ? 'border-[#facc15] bg-[#361e07]/95 ring-2 ring-[#facc15]/50'
                    : frontTicket.specialRole === 'blogger'
                      ? 'border-[#38bdf8] bg-[#0b2235]/95'
                      : isUrgent
                        ? 'border-[#ef4444] bg-[#350d0d]/95'
                        : 'border-[#facc15]/85 bg-[#241208]/92'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="px-1.5 py-0.5 rounded-md bg-[#facc15] text-[#1c0f06] text-[9.5px] font-black leading-none tabular-nums shrink-0">
                    #1
                  </span>
                  <span className="text-[11px] font-black text-[#fff7e6] truncate">
                    {(() => {
                      const cleanName =
                        frontTicket.order.customerName.replace(/\s*\([^)]*\)/g, '').trim() ||
                        frontTicket.order.customerName;
                      return frontTicket.specialRole === 'blogger'
                        ? '🎥 بلوجر'
                        : frontTicket.specialRole === 'regular'
                          ? `⭐ ${cleanName}`
                          : cleanName;
                    })()}
                  </span>
                </div>
                <span className="text-[10px] font-black tabular-nums text-[#86efac] shrink-0">
                  {frontTicket.order.basePrice} ج.م
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <span
                  className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-black border ${
                    check.breadMatched
                      ? 'border-[#4ade80] bg-[#14532d]/95 text-[#dcfce7]'
                      : 'border-[#e6b35a]/40 bg-[#361d0e]/90 text-[#fff6e5]'
                  }`}
                >
                  <OrderItemIcon kind={frontTicket.order.bread} size={12} />
                  <span>{BREAD_META[frontTicket.order.bread].arabic}</span>
                  {check.breadMatched && <span className="text-[#4ade80] text-[9px]">✓</span>}
                </span>

                <span
                  className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-black border ${
                    check.meatMatched
                      ? 'border-[#4ade80] bg-[#14532d]/95 text-[#dcfce7]'
                      : 'border-[#e6b35a]/40 bg-[#361d0e]/90 text-[#fff6e5]'
                  }`}
                >
                  <OrderItemIcon kind={frontTicket.order.meat} size={12} />
                  <span>{MEAT_META[frontTicket.order.meat].arabic}</span>
                  {check.meatMatched && <span className="text-[#4ade80] text-[9px]">✓</span>}
                </span>

                {frontTicket.order.toppings.length > 0 ? (
                  frontTicket.order.toppings.map((tp) => {
                    const hasTp = check.matchedToppings.includes(tp);
                    return (
                      <span
                        key={tp}
                        className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[9.5px] font-black border ${
                          hasTp
                            ? 'border-[#4ade80] bg-[#14532d]/95 text-[#dcfce7]'
                            : 'border-[#e6b35a]/35 bg-[#2d170a]/90 text-[#fde68a]'
                        }`}
                      >
                        <OrderItemIcon kind={tp} size={11} />
                        <span>{TOPPING_META[tp].arabic}</span>
                        {hasTp && <span className="text-[#4ade80] text-[9px]">✓</span>}
                      </span>
                    );
                  })
                ) : (
                  <span className="rounded-md border border-[#e6b35a]/25 bg-[#2d170a]/80 px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#fde68a]/85">
                    سادة
                  </span>
                )}
              </div>

              {check.readyToServe && (
                <div className="mt-1 rounded-md bg-[#facc15] text-[#1c0f06] text-center py-0.5 text-[9.5px] font-black shadow-sm">
                  سلّم دلوقتي! ✨
                </div>
              )}

              <div className="mt-1.5 h-1 w-full rounded-full bg-[#120804] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${Math.max(4, Math.round(frontTicket.patienceRatio * 100))}%`,
                    backgroundColor:
                      frontTicket.patienceRatio > 0.5
                        ? '#22c55e'
                        : frontTicket.patienceRatio > 0.28
                          ? '#f59e0b'
                          : '#ef4444',
                  }}
                />
              </div>
            </button>
          );
        })()}

        {extraQueueTickets.length > 0 && (
          <button
            type="button"
            data-story-queue-summary="true"
            data-story-hud-control="true"
            onClick={() => {
              const nextTicket = extraQueueTickets[0];
              if (nextTicket) {
                showToast(
                  `اللي بعده #2 (${nextTicket.order.customerName}): ${BREAD_META[nextTicket.order.bread].arabic} ${MEAT_META[nextTicket.order.meat].arabic}`,
                  2200,
                );
              }
            }}
            className={`pointer-events-auto rounded-xl border px-2 py-0.5 text-[10px] font-black shadow-md tabular-nums cursor-pointer active:scale-95 ${
              readyExtraQueueCount > 0
                ? 'border-[#4ade80] bg-[#102917]/95 text-[#dcfce7]'
                : 'border-[#e6b35a]/55 bg-[#1b0e07]/90 text-[#fde68a]'
            }`}
          >
            +{extraQueueTickets.length} في الطابور
            {readyExtraQueueCount > 0 ? ' · ساندوتش جاهز ✓' : ''}
          </button>
        )}
      </div>
    ) : null;

  const extrasVal = save ? (save.extrasStock ?? DEFAULT_INITIAL_EXTRAS_STOCK) : DEFAULT_INITIAL_EXTRAS_STOCK;
  const hasLowStock = Boolean(
    save &&
      (save.meatStock <= LOW_STOCK_THRESHOLD ||
        save.breadStock <= LOW_STOCK_THRESHOLD ||
        extrasVal <= LOW_STOCK_THRESHOLD),
  );

  const vitalsStripElement =
    save && save.chapter >= 3 && !openShop && !phoneOpen && !paused && !sleepRecap && !storyCompleteOpen ? (
      <div
        dir="rtl"
        className="pointer-events-none flex flex-col items-end gap-1"
      >
        {/* Slim 1-line Energy / Hunger pill tucked under Top-Right stats (tap to peek exact stock!) */}
        <button
          type="button"
          data-story-vitals="true"
          data-story-hud-control="true"
          onClick={() => setStockExpanded((v) => !v)}
          className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[#e6b35a]/60 bg-[#1e0f07]/88 px-2 py-1 shadow-sm cursor-pointer active:scale-95"
        >
          <div className="flex items-center gap-1" title="الطاقة">
            <span className="text-[10px] font-black text-[#fde047]">⚡</span>
            <div className="w-8 h-1.5 rounded-full bg-[#3b2010] overflow-hidden">
              <div
                data-vital-energy-bar="true"
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.round(save.energy)}%`,
                  backgroundColor:
                    save.energy < 20 ? '#ef4444' : save.energy < 45 ? '#f59e0b' : '#facc15',
                }}
              />
            </div>
            <span className="text-[9.5px] font-black text-[#fff5e1] tabular-nums">
              {Math.round(save.energy)}
            </span>
          </div>

          <div className="flex items-center gap-1" title="الشبع">
            <span className="text-[10px] font-black text-[#fdba74]">🥖</span>
            <div className="w-8 h-1.5 rounded-full bg-[#3b2010] overflow-hidden">
              <div
                data-vital-hunger-bar="true"
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.round(save.hunger)}%`,
                  backgroundColor:
                    save.hunger < 20 ? '#ef4444' : save.hunger < 45 ? '#f97316' : '#4ade80',
                }}
              />
            </div>
            <span className="text-[9.5px] font-black text-[#fff5e1] tabular-nums">
              {Math.round(save.hunger)}
            </span>
          </div>

          {save.scene === 'city' && nearCart && save.chapter3MetUncleAhmed && (
            <span className={`text-[9.5px] font-black ${hasLowStock ? 'text-[#f87171]' : 'text-[#e6cba5]/75'}`}>
              {hasLowStock ? '📦!' : stockExpanded ? '📦▴' : '📦▾'}
            </span>
          )}
        </button>

        {/* Show stock counters cleanly ONLY when low, dirty, or tapped */}
        {save.scene === 'city' &&
          nearCart &&
          save.chapter3MetUncleAhmed &&
          (hasLowStock || stockExpanded || isCounterDirty) && (
            <div
              data-story-stock-bar="true"
              className="flex flex-wrap items-center justify-end gap-1.5 rounded-xl border border-[#e6b35a]/65 bg-[#1e0f07]/92 px-2 py-0.5 text-[9.5px] font-black shadow-md tabular-nums"
            >
              {(stockExpanded || save.meatStock <= LOW_STOCK_THRESHOLD) && (
                <span
                  data-stock-meat={save.meatStock}
                  className={save.meatStock <= 0 ? 'text-[#f87171] animate-pulse' : save.meatStock <= LOW_STOCK_THRESHOLD ? 'text-[#fca5a5]' : 'text-[#fde68a]'}
                >
                  🥩 {save.meatStock}/{MAX_MEAT_STOCK}
                </span>
              )}
              {(stockExpanded || save.breadStock <= LOW_STOCK_THRESHOLD) && (
                <span
                  data-stock-bread={save.breadStock}
                  className={save.breadStock <= 0 ? 'text-[#f87171] animate-pulse' : save.breadStock <= LOW_STOCK_THRESHOLD ? 'text-[#fca5a5]' : 'text-[#fde68a]'}
                >
                  🥖 {save.breadStock}/{MAX_BREAD_STOCK}
                </span>
              )}
              {(stockExpanded || extrasVal <= LOW_STOCK_THRESHOLD) && (
                <span
                  data-stock-extras={extrasVal}
                  className={extrasVal <= 0 ? 'text-[#f87171] animate-pulse' : extrasVal <= LOW_STOCK_THRESHOLD ? 'text-[#fca5a5]' : 'text-[#fde68a]'}
                >
                  🌶️ {extrasVal}/{MAX_EXTRAS_STOCK}
                </span>
              )}
              {isCounterDirty && <span className="text-[#fbbf24]">🧽 امسح</span>}
            </div>
          )}

        {save.scene === 'city' && expressDelivery?.active && (
          <div
            data-story-delivery-hud-badge="true"
            className="rounded-xl border border-[#4ade80] bg-[#052e16]/95 px-2.5 py-0.5 text-[10px] font-black text-[#bbf7d0] shadow-md tabular-nums"
          >
            {expressDelivery.boxReady
              ? '📦 صندوق الدليفري وصل!'
              : `🛵 الدليفري (${Math.max(1, Math.ceil(expressDelivery.remainingSec))}ث)`}
          </div>
        )}

        {save.scene === 'city' && fleeingRunner && (
          <button
            type="button"
            data-story-catch-runner-btn="true"
            data-story-hud-control="true"
            onClick={() => handleCatchFleeingRunner(fleeingRunner.npcId)}
            className="pointer-events-auto rounded-xl border-2 border-[#fca5a5] bg-[#991b1b]/95 px-3 py-1 text-[11px] font-black text-white shadow-[0_6px_18px_rgba(220,38,38,0.65)] animate-pulse cursor-pointer active:scale-95"
          >
            الحقه بـ عزيزة! 🏏 ({Math.max(1, Math.ceil(fleeingRunner.remainingSec))}ث)
          </button>
        )}

        {save.scene === 'city' && rushStatus?.active && (
          <div
            data-story-rush-badge="true"
            className="rounded-xl border border-[#fb923c] bg-[#431407]/95 px-2 py-0.5 text-[9.5px] font-black text-[#fed7aa] shadow-md"
          >
            {rushStatus.label}
          </div>
        )}
        {viralTrendRemaining > 0 && (
          <div
            data-story-viral-badge="true"
            className="rounded-xl border border-[#38bdf8] bg-[#082f49]/95 px-2 py-0.5 text-[9.5px] font-black text-[#bae6fd] shadow-md tabular-nums"
          >
            🎥 تريند 2x ({viralTrendRemaining}ث)
          </div>
        )}
        {drinkBoostRemaining > 0 && (
          <div className="rounded-xl border border-[#4ade80] bg-[#052e16]/95 px-2 py-0.5 text-[9.5px] font-black text-[#bbf7d0] shadow-md tabular-nums">
            ⚡ نشاط ({drinkBoostRemaining}ث)
          </div>
        )}
        {save.scene === 'city' && isMorningHoseBlessingActive(save, adam878443Enabled) && (
          <div
            data-story-hose-blessing-badge="true"
            className="rounded-xl border border-[#38bdf8] bg-[#082f49]/95 px-2 py-0.5 text-[9.5px] font-black text-[#bae6fd] shadow-md"
          >
            بركة الصبح 💧 (+15% زباين وبقشيش اليوم)
          </div>
        )}
        {activeSideOrder && (
          <div
            data-story-active-order-badge="true"
            className="rounded-xl border border-[#fb923c]/90 bg-[#3a1608]/95 px-2 py-0.5 text-[9.5px] font-black text-[#ffedd5] shadow-md tabular-nums"
          >
            🛵 {activeSideOrder.title} ({activeSideOrder.progress}/{activeSideOrder.targetCount})
          </div>
        )}
      </div>
    ) : null;

  return (
    <div className="fixed inset-0 z-30 bg-[#120804] overflow-hidden select-none">
      <div
        data-story-mode="true"
        data-story-orientation={isPortrait ? 'portrait' : 'landscape'}
        data-rotated-90={isRotated90 ? 'true' : 'false'}
        data-story-chapter={save?.chapter ?? 1}
        data-story-scene={save?.scene ?? 'apartment'}
        data-story-shop-open={isShopOpen ? 'true' : 'false'}
        className={
          isRotated90
            ? 'overflow-hidden select-none'
            : 'relative w-full h-full overflow-hidden select-none'
        }
        style={
          isRotated90
            ? {
                position: 'absolute',
                left: 0,
                top: 0,
                width: `${storyStageLayout.stageWidth}px`,
                height: `${storyStageLayout.stageHeight}px`,
                transformOrigin: 'top left',
                transform: `translateX(${viewportSize.width}px) rotate(90deg)`,
                fontFamily: "'Cairo', sans-serif",
              }
            : { fontFamily: "'Cairo', sans-serif" }
        }
      >
        {/* Single Live 3D First-Person Open-World Canvas */}
        <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

        {/* CLEAN 3D HEAD POPUPS: Payout Celebrations & Happy/Angry Reactions (Never obstructs customer faces!) */}
        {!cutscene && !openShop && !phoneOpen && !paused && customerBubbles.length > 0 && (
          <div className="fixed inset-0 z-[15] pointer-events-none overflow-hidden">
            {customerBubbles
              .filter((b) => Boolean(b.payoutText) || b.state === 'SERVED_HAPPY' || b.state === 'ANGRY_LEAVE' || b.state === 'AMBIENT_GREETING')
              .map((b) => {
                const clampedLeft = Math.max(
                  64,
                  Math.min(
                    storyStageLayout.stageWidth - 64,
                    Math.round(b.screenX),
                  ),
                );
                const clampedTop = Math.max(88, Math.round(b.screenY));
                return (
                  <div
                    key={b.npcId}
                    dir="rtl"
                    data-story-customer-bubble={b.npcId}
                    className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center gap-1 transition-transform duration-75"
                    style={{
                      left: `${clampedLeft}px`,
                      top: `${clampedTop}px`,
                    }}
                  >
                    {b.payoutText && (
                      <div className="text-center font-black text-base text-[#fde047] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] tabular-nums">
                        {b.payoutText} 💸
                      </div>
                    )}

                    {b.state === 'AMBIENT_GREETING' ? (
                      <div className="rounded-xl border border-[#e6b35a]/55 bg-[#1e0f07]/85 px-2.5 py-0.5 text-[10px] font-bold text-[#fde68a] shadow-md whitespace-nowrap">
                        {b.speechText}
                      </div>
                    ) : (
                      (b.state === 'SERVED_HAPPY' || b.state === 'ANGRY_LEAVE') && (
                        <div
                          className={`rounded-xl border-2 px-2.5 py-1 shadow-[0_6px_16px_rgba(0,0,0,0.65)] max-w-[168px] text-[10px] font-extrabold leading-snug text-center ${
                            b.state === 'SERVED_HAPPY'
                              ? 'border-[#4ade80] bg-[#0f2918]/95 text-[#dcfce7]'
                              : 'border-[#f87171] bg-[#3b1111]/95 text-[#fee2e2]'
                          }`}
                        >
                          {b.speechText}
                        </div>
                      )
                    )}
                  </div>
                );
              })}
          </div>
        )}

      {/* Sleek Center Crosshair Dot (•) — glows warm gold when targeting an interactive 3D object */}
      {!cutscene && !openShop && !phoneOpen && !paused && !sleepRecap && !storyCompleteOpen && save && (
        <div
          data-story-crosshair="true"
          data-targeting={hasInteractTarget ? 'true' : 'false'}
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none flex items-center justify-center"
        >
          <div
            className={`rounded-full transition-all duration-150 ${
              hasInteractTarget
                ? 'w-3 h-3 bg-[#ffd966] ring-4 ring-[#ffd966]/40 shadow-[0_0_12px_rgba(255,217,102,0.95)]'
                : 'w-2 h-2 bg-white/85 ring-2 ring-black/45'
            }`}
          />
        </div>
      )}

      {/* =================================================================== */}
      {/* UNIFIED STORY MODE HUD (ADAPTS AUTOMATICALLY TO PORTRAIT & LANDSCAPE) */}
      {/* =================================================================== */}
      {!cutscene && save && (
        <div
          dir="ltr"
          className={`fixed inset-0 z-20 pointer-events-none flex flex-col justify-between ${
            isPortrait ? 'p-2.5' : 'p-3 sm:p-4'
          }`}
        >
          {/* TOP SECTION: Responsive Flow for Portrait (No Overlaps) or Wide Row for Landscape */}
          {isPortrait ? (
            <div className="w-full flex flex-col gap-1.5">
              {/* Row 1: Action Icons (Left) + Cash/Clock/Open Stats (Right) */}
              <div className="pointer-events-auto w-full flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    data-story-pause-btn="true"
                    data-story-hud-control="true"
                    aria-label="إيقاف مؤقت"
                    onClick={() => setPaused(true)}
                    className="w-8 h-8 rounded-xl border-2 border-[#e6b35a] bg-[#26140a]/94 text-[#ffd966] flex items-center justify-center shadow-lg cursor-pointer active:scale-95 shrink-0"
                  >
                    <Pause className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-story-hud-control="true"
                    aria-label="كتم أو تشغيل الصوت"
                    onClick={() => setMuted((m) => !m)}
                    className="w-8 h-8 rounded-xl border-2 border-[#e6b35a] bg-[#26140a]/94 text-[#ffd966] flex items-center justify-center shadow-lg cursor-pointer active:scale-95 shrink-0"
                  >
                    {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                  {save.chapter >= 2 && (
                    <button
                      type="button"
                      data-story-phone-btn="true"
                      data-story-hud-control="true"
                      aria-label="موبايلك"
                      onClick={() => handleOpenPhone('home')}
                      className="relative w-8 h-8 rounded-xl border-2 border-[#e6b35a] bg-[#26140a]/94 text-[#ffd966] flex items-center justify-center shadow-lg cursor-pointer active:scale-95 shrink-0"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      {unreadPhoneCount > 0 && (
                        <span
                          data-phone-unread-badge="true"
                          className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#dc2626] border border-[#fef2f2] text-white text-[9px] font-black flex items-center justify-center tabular-nums"
                        >
                          {unreadPhoneCount}
                        </span>
                      )}
                    </button>
                  )}
                </div>

                <div
                  dir="rtl"
                  data-story-top-stats="true"
                  className="flex flex-wrap items-center justify-end gap-x-1.5 gap-y-0.5 rounded-xl border-2 border-[#e6b35a] bg-[#26140a]/94 px-2 py-1 text-[10.5px] font-black text-[#fff6e5] shadow-[0_6px_18px_rgba(0,0,0,0.55)] tabular-nums min-w-0"
                >
                  <span className="text-[#ffd966]">💰 {save.cash.toLocaleString('en-US')} ج.م</span>
                  <span className="opacity-35">|</span>
                  <span>يوم {save.day}</span>
                  {save.chapter >= 2 && (
                    <>
                      <span className="opacity-35">|</span>
                      <span className="text-[#fde68a]">🕒 {formatStoryTimeArabic(save.timeOfDayHours)}</span>
                    </>
                  )}
                  {save.scene === 'city' && save.chapter3MetUncleAhmed && (
                    <>
                      <span className="opacity-35">|</span>
                      <span className="text-[#fcd34d]">⭐ {starRating.toFixed(1)}</span>
                      <button
                        type="button"
                        data-story-open-toggle="true"
                        data-story-hud-control="true"
                        onClick={() => executeKitchenAction({ type: 'open_close_sign' })}
                        className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-black cursor-pointer active:scale-95 transition-transform ${
                          isShopOpen
                            ? 'bg-[#14532d] text-[#86efac] border border-[#4ade80]/50'
                            : 'bg-[#450a0a] text-[#fca5a5] border border-[#f87171]/50'
                        }`}
                      >
                        {isShopOpen ? 'مفتوح 🟢' : 'مغلق 🔴'}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Row 2: Mini-Map/Mission (Left) + Vitals/Stock/Orders (Right) */}
              <div className="w-full flex items-start justify-between gap-2">
                <div className="pointer-events-auto flex flex-col items-start gap-1.5 min-w-0">
                  {save.scene === 'apartment' ? (
                    <div
                      dir="rtl"
                      data-story-ch1-checklist="true"
                      className="rounded-2xl border-2 border-[#e6b35a] bg-[#26140a]/92 px-2.5 py-2 shadow-[0_8px_22px_rgba(0,0,0,0.6)] max-w-[185px]"
                    >
                      <div className="text-[11px] font-black text-[#ffd966] mb-1 border-b border-[#e6b35a]/25 pb-1">
                        المهام:
                      </div>
                      <ul className="space-y-1">
                        {chapter1Objectives.map((obj) => (
                          <li
                            key={obj.id}
                            className={`flex items-center gap-1.5 text-[10.5px] font-extrabold ${
                              obj.completed ? 'text-[#86efac] line-through opacity-80' : 'text-[#fff5e1]'
                            }`}
                          >
                            {obj.completed ? (
                              <CheckSquare className="w-3.5 h-3.5 text-[#4ade80] shrink-0" />
                            ) : (
                              <Square className="w-3.5 h-3.5 text-[#e6b35a] shrink-0" />
                            )}
                            <span>{obj.label}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <>
                      {save.scene === 'city' ? (
                        <StoryMiniMap
                          playerX={miniMapPose.x}
                          playerZ={miniMapPose.z}
                          playerYaw={miniMapPose.yaw}
                          blips={miniMapBlips}
                          size={78}
                        />
                      ) : (
                        <div
                          dir="rtl"
                          className="rounded-xl border-2 border-[#e6b35a] bg-[#26140a]/92 px-2.5 py-1 text-[11px] font-black text-[#ffd966] shadow-lg"
                        >
                          {save.scene === 'home_rooftop'
                            ? 'أوضة السطوح 🛏️'
                            : save.scene === 'home_apartment'
                              ? 'شقتك الشعبية 🏠'
                              : 'فيلا بيت الأحلام 🏡'}
                        </div>
                      )}

                      <button
                        type="button"
                        dir="rtl"
                        data-story-mission-card="true"
                        data-story-hud-control="true"
                        onClick={() => setMissionExpanded((v) => !v)}
                        className="pointer-events-auto text-right max-w-[164px] rounded-xl border border-[#e6b35a]/75 bg-[#231209]/90 px-2.5 py-1 shadow-md cursor-pointer active:scale-95"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[10px] font-black text-[#ffd966] whitespace-nowrap">
                            ⭐ المهمة {missionExpanded ? '▴' : '▾'}
                          </span>
                          {activeQuestDistanceM !== null && (
                            <span
                              data-story-mission-distance="true"
                              className="text-[9.5px] font-black text-[#fde68a] tabular-nums whitespace-nowrap"
                            >
                              {activeQuestDistanceM} م
                            </span>
                          )}
                        </div>
                        {(missionExpanded || save.chapter < 3) && (
                          <p className="mt-1 text-[10px] font-extrabold text-[#fff6e5] leading-snug whitespace-normal break-words">
                            {getActiveStoryObjectiveLabel(save)}
                          </p>
                        )}
                      </button>

                      {save.chapter4ChallengeActive && !save.chapter4ChallengeDone && (
                        <div
                          dir="rtl"
                          className="px-2.5 py-1 rounded-xl border-2 border-[#ef4444] bg-[#450a0a]/95 text-[#fef08a] text-[10px] font-black shadow-md tabular-nums"
                        >
                          تحدي الحاج حنفي: {save.chapter4ChallengeServed}/{CHAPTER4_CHALLENGE_TARGET_ORDERS} 🔥
                        </div>
                      )}
                    </>
                  )}

                  {save.scene === 'city' &&
                    save.chapter >= 3 &&
                    save.timeOfDayHours >= STORY_NIGHT_FAST_TRAVEL_HOUR && (
                      <button
                        type="button"
                        data-story-tuktuk-home="true"
                        data-story-hud-control="true"
                        dir="rtl"
                        onClick={handleFastTravelHome}
                        className="px-2.5 py-1 rounded-xl border-2 border-[#facc15] bg-[#2d170b]/95 text-[#fef08a] text-[10.5px] font-black shadow-lg cursor-pointer active:scale-95 whitespace-nowrap"
                      >
                        ارجع للبيت بتوكتوك 🚕
                      </button>
                    )}
                </div>

                <div className="pointer-events-none flex flex-col items-end gap-1.5 shrink-0">
                  {vitalsStripElement}
                  {orderQueueElement}
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full flex items-start justify-between gap-2">
              {/* TOP-LEFT: Chapter 1 Objective Checklist OR Circular Mini-Map + Full-Text Mission Card */}
              <div className="pointer-events-auto flex flex-col items-start gap-2">
                {save.scene === 'apartment' ? (
                  <div
                    dir="rtl"
                    data-story-ch1-checklist="true"
                    className="rounded-2xl border-2 border-[#e6b35a] bg-[#26140a]/92 px-3.5 py-2.5 shadow-[0_8px_22px_rgba(0,0,0,0.6)] min-w-[205px]"
                  >
                    <div className="text-xs font-black text-[#ffd966] mb-1.5 border-b border-[#e6b35a]/25 pb-1">
                      المهام:
                    </div>
                    <ul className="space-y-1.5">
                      {chapter1Objectives.map((obj) => (
                        <li
                          key={obj.id}
                          className={`flex items-center gap-2 text-xs font-extrabold ${
                            obj.completed ? 'text-[#86efac] line-through opacity-80' : 'text-[#fff5e1]'
                          }`}
                        >
                          {obj.completed ? (
                            <CheckSquare className="w-4 h-4 text-[#4ade80] shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-[#e6b35a] shrink-0" />
                          )}
                          <span>{obj.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <>
                    {save.scene === 'city' ? (
                      <StoryMiniMap
                        playerX={miniMapPose.x}
                        playerZ={miniMapPose.z}
                        playerYaw={miniMapPose.yaw}
                        blips={miniMapBlips}
                        size={84}
                      />
                    ) : (
                      <div
                        dir="rtl"
                        className="rounded-2xl border-2 border-[#e6b35a] bg-[#26140a]/92 px-3 py-1.5 text-xs font-black text-[#ffd966] shadow-lg"
                      >
                        {save.scene === 'home_rooftop'
                          ? 'أوضة السطوح 🛏️'
                          : save.scene === 'home_apartment'
                            ? 'شقتك الشعبية 🏠'
                            : 'فيلا بيت الأحلام 🏡'}
                      </div>
                    )}

                    {/* Collapsible Sleek RTL Mission Chip (compact when cooking, full text on tap!) */}
                    <button
                      type="button"
                      dir="rtl"
                      data-story-mission-card="true"
                      data-story-hud-control="true"
                      onClick={() => setMissionExpanded((v) => !v)}
                      className={`pointer-events-auto text-right rounded-xl border border-[#e6b35a]/75 bg-[#231209]/90 px-2.5 py-1 shadow-[0_6px_16px_rgba(0,0,0,0.55)] cursor-pointer active:scale-95 transition-all ${
                        missionExpanded || save.chapter < 3 ? 'max-w-[200px]' : 'max-w-[164px]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-black text-[#ffd966] whitespace-nowrap">
                          ⭐ المهمة {missionExpanded ? '▴' : '▾'}
                        </span>
                        {activeQuestDistanceM !== null && (
                          <span
                            data-story-mission-distance="true"
                            className="text-[10px] font-black text-[#fde68a] tabular-nums whitespace-nowrap"
                          >
                            {activeQuestDistanceM} م
                          </span>
                        )}
                      </div>
                      {(missionExpanded || save.chapter < 3) && (
                        <p className="mt-1 text-[10.5px] font-extrabold text-[#fff6e5] leading-snug whitespace-normal break-words">
                          {getActiveStoryObjectiveLabel(save)}
                        </p>
                      )}
                    </button>

                    {save.chapter4ChallengeActive && !save.chapter4ChallengeDone && (
                      <div
                        dir="rtl"
                        className="px-2.5 py-1 rounded-xl border-2 border-[#ef4444] bg-[#450a0a]/95 text-[#fef08a] text-[10px] font-black shadow-md tabular-nums"
                      >
                        تحدي الحاج حنفي: {save.chapter4ChallengeServed}/{CHAPTER4_CHALLENGE_TARGET_ORDERS} 🔥
                      </div>
                    )}
                  </>
                )}

                {/* Optional Night Fast-Travel Tuk-Tuk Home Button (>= 19:00 in City) */}
                {save.scene === 'city' &&
                  save.chapter >= 3 &&
                  save.timeOfDayHours >= STORY_NIGHT_FAST_TRAVEL_HOUR && (
                    <button
                      type="button"
                      data-story-tuktuk-home="true"
                      data-story-hud-control="true"
                      dir="rtl"
                      onClick={handleFastTravelHome}
                      className="px-2.5 py-1 rounded-xl border-2 border-[#facc15] bg-[#2d170b]/95 text-[#fef08a] text-[11px] font-black shadow-lg cursor-pointer active:scale-95 whitespace-nowrap"
                    >
                      ارجع للبيت بتوكتوك 🚕
                    </button>
                  )}
              </div>

              {/* TOP-RIGHT: Cash, Day, Clock, Open/Close, Phone, Audio, Pause + Compact Vitals & #1 Ticket */}
              <div className="pointer-events-none flex flex-col items-end gap-1.5">
                <div className="pointer-events-auto flex items-center gap-1.5">
                  <div
                    dir="rtl"
                    data-story-top-stats="true"
                    className="flex items-center gap-1.5 rounded-xl border-2 border-[#e6b35a] bg-[#26140a]/92 px-2.5 py-1 text-[11px] font-black text-[#fff6e5] shadow-[0_6px_16px_rgba(0,0,0,0.5)] tabular-nums whitespace-nowrap"
                  >
                    <span className="text-[#ffd966]">💰 {save.cash.toLocaleString('en-US')} ج.م</span>
                    <span className="opacity-35">|</span>
                    <span>يوم {save.day}</span>
                    {save.chapter >= 2 && (
                      <>
                        <span className="opacity-35">|</span>
                        <span className="text-[#fde68a]">{formatStoryTimeArabic(save.timeOfDayHours)}</span>
                      </>
                    )}
                    {save.scene === 'city' && save.chapter3MetUncleAhmed && (
                      <>
                        <span className="opacity-35">|</span>
                        <span className="text-[#fcd34d]">⭐ {starRating.toFixed(1)}</span>
                        <button
                          type="button"
                          data-story-open-toggle="true"
                          data-story-hud-control="true"
                          onClick={() => executeKitchenAction({ type: 'open_close_sign' })}
                          className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-black cursor-pointer active:scale-95 transition-transform ${
                            isShopOpen
                              ? 'bg-[#14532d] text-[#86efac] border border-[#4ade80]/50'
                              : 'bg-[#450a0a] text-[#fca5a5] border border-[#f87171]/50'
                          }`}
                        >
                          {isShopOpen ? 'مفتوح 🟢' : 'مغلق 🔴'}
                        </button>
                      </>
                    )}
                  </div>

                  {/* Compact Egyptian Smartphone Button (موبايلك 📱) */}
                  {save.chapter >= 2 && (
                    <button
                      type="button"
                      data-story-phone-btn="true"
                      data-story-hud-control="true"
                      aria-label="موبايلك"
                      onClick={() => handleOpenPhone('home')}
                      className="relative w-9 h-9 rounded-xl border-2 border-[#e6b35a] bg-[#26140a]/92 text-[#ffd966] flex items-center justify-center shadow-lg cursor-pointer active:scale-95 shrink-0"
                    >
                      <Smartphone className="w-4 h-4" />
                      {unreadPhoneCount > 0 && (
                        <span
                          data-phone-unread-badge="true"
                          className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#dc2626] border border-[#fef2f2] text-white text-[9.5px] font-black flex items-center justify-center tabular-nums"
                        >
                          {unreadPhoneCount}
                        </span>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    data-story-hud-control="true"
                    aria-label="كتم أو تشغيل الصوت"
                    onClick={() => setMuted((m) => !m)}
                    className="w-9 h-9 rounded-xl border-2 border-[#e6b35a] bg-[#26140a]/92 text-[#ffd966] flex items-center justify-center shadow-lg cursor-pointer active:scale-95 shrink-0"
                  >
                    {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>

                  <button
                    type="button"
                    data-story-pause-btn="true"
                    data-story-hud-control="true"
                    aria-label="إيقاف مؤقت"
                    onClick={() => setPaused(true)}
                    className="w-9 h-9 rounded-xl border-2 border-[#e6b35a] bg-[#26140a]/92 text-[#ffd966] flex items-center justify-center shadow-lg cursor-pointer active:scale-95 shrink-0"
                  >
                    <Pause className="w-4 h-4" />
                  </button>
                </div>

                {vitalsStripElement}
                {orderQueueElement}
              </div>
            </div>
          )}

          {/* TOP-CENTER: Optional Morning Hose Hint OR Active Spray Progress Bar */}
          {!openShop && !phoneOpen && !paused && !sleepRecap && !storyCompleteOpen && (
            <>
              {adam878443Enabled &&
                heldItem.kind === 'hose_nozzle' &&
                !isMorningHoseCleanedToday(save) && (
                  <div
                    dir="rtl"
                    data-story-hose-progress-bar="true"
                    className={`${
                      isPortrait
                        ? 'self-center mt-1 w-[224px]'
                        : `fixed ${toastText ? 'top-[76px]' : 'top-14'} left-1/2 -translate-x-1/2 w-[250px]`
                    } z-20 pointer-events-none rounded-2xl border-2 border-[#38bdf8] bg-[#082f49]/92 px-3 py-1.5 shadow-[0_8px_22px_rgba(0,0,0,0.65)] transition-[top] duration-150`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-black text-[#e0f2fe] tabular-nums mb-1">
                      <span>تنظيف وترطيب الأرض 💧</span>
                      <span data-story-hose-progress-pct={hoseProgressPct}>{hoseProgressPct}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#0c4a6e] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#38bdf8] to-[#4ade80] transition-all duration-100"
                        style={{ width: `${Math.max(2, hoseProgressPct)}%` }}
                      />
                    </div>
                  </div>
                )}

              {morningHoseHintVisible && heldItem.kind !== 'hose_nozzle' && (
                <div
                  dir="rtl"
                  data-story-hose-hint="true"
                  className={`${
                    isPortrait
                      ? 'self-center mt-1 max-w-[260px]'
                      : `fixed ${toastText ? 'top-[76px]' : 'top-14'} left-1/2 -translate-x-1/2 max-w-[300px]`
                  } z-20 pointer-events-none rounded-xl border border-[#38bdf8]/80 bg-[#082f49]/90 px-3 py-1 text-center text-[11px] font-black text-[#bae6fd] shadow-[0_6px_18px_rgba(0,0,0,0.55)] transition-[top] duration-150`}
                >
                  رش مية قدام المحل بالخرطوم للبركة 💧
                </div>
              )}
            </>
          )}

          {/* BOTTOM ROW: PUBG-Style Virtual Analog Joystick (Left) + Held Item Actions + Interact / Hose Spray Button (Right) */}
          {!openShop && !phoneOpen && !paused && !sleepRecap && !storyCompleteOpen && (
            <>
              {/* Bottom-Left PUBG-Style Virtual Analog Joystick */}
              <div
                data-story-joystick-pad="true"
                className={`fixed z-20 pointer-events-auto touch-none select-none flex items-center justify-center transition-opacity duration-100 ${
                  isPortrait ? 'left-3 bottom-3 w-[104px] h-[104px]' : 'left-4 bottom-4 w-[116px] h-[116px]'
                } ${joystickVisual.active ? 'opacity-20' : 'opacity-100'}`}
              >
                {/* Top-Rim Auto-Sprint / Sprint-Lock Golden Indicator */}
                <div
                  data-story-sprint-indicator="true"
                  className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 w-7 h-7 rounded-full border border-[#e6b35a]/45 bg-[#1e0f07]/55 text-[#ffd966]/70 flex items-center justify-center text-xs shadow-md"
                >
                  🏃
                </div>
                <div className="w-full h-full rounded-full border-2 border-[#e6b35a]/55 bg-[#1e0f07]/40 shadow-[inset_0_0_18px_rgba(0,0,0,0.45)] flex items-center justify-center relative">
                  <div className="absolute top-2 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 border-t-2 border-l-2 border-[#ffd966]/45" />
                  <div
                    className={`${
                      isPortrait ? 'w-10 h-10' : 'w-12 h-12'
                    } rounded-full bg-[#ffd966]/45 border-2 border-[#fff3c4]/75 shadow-[0_4px_14px_rgba(0,0,0,0.45)]`}
                  />
                </div>
              </div>

              {/* Bottom-Center Held Item Chip + Quick Eat Sandwich / Tier 3 Coffee Actions */}
              {(heldItemLabel || (nearCart && save.unlockedIngredients.includes('coffee') && heldItem.kind !== 'stock_crate' && heldItem.kind !== 'hose_nozzle')) && (
                <div
                  dir="rtl"
                  className={`fixed left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 pointer-events-auto ${
                    isPortrait ? 'bottom-[124px] flex-wrap justify-center max-w-[92%]' : 'bottom-3'
                  }`}
                >
                  {heldItemLabel && (
                    <div
                      data-story-held-item="true"
                      className="px-3 py-1 rounded-xl border-2 border-[#facc15]/85 bg-[#1f1007]/92 text-[#fef08a] text-[11px] font-black shadow-[0_6px_16px_rgba(0,0,0,0.6)] whitespace-nowrap"
                    >
                      في إيدك: {heldItemLabel}
                    </div>
                  )}

                  {canEatHeldSandwich && (
                    <button
                      type="button"
                      data-story-eat-btn="true"
                      data-story-hud-control="true"
                      onClick={handleEatHeldSandwich}
                      className="px-2.5 py-1 rounded-xl border-2 border-[#4ade80] bg-[#14532d]/95 text-[#dcfce7] text-[11px] font-black shadow-[0_6px_16px_rgba(0,0,0,0.6)] cursor-pointer active:scale-95 whitespace-nowrap"
                    >
                      كل الساندوتش 🥖
                    </button>
                  )}

                  {nearCart && save.unlockedIngredients.includes('coffee') && heldItem.kind !== 'stock_crate' && heldItem.kind !== 'hose_nozzle' && (
                    <button
                      type="button"
                      data-story-coffee-btn="true"
                      data-story-hud-control="true"
                      onClick={handleDrinkTier3Coffee}
                      className="px-2.5 py-1 rounded-xl border-2 border-[#fbbf24] bg-[#451a03]/95 text-[#fef3c7] text-[11px] font-black shadow-[0_6px_16px_rgba(0,0,0,0.6)] cursor-pointer active:scale-95 whitespace-nowrap"
                    >
                      اشرب قهوة ☕
                    </button>
                  )}
                </div>
              )}

              {/* Bottom-Right: Dynamic Interact Label + Hold-to-Spray Controls OR Large Interact Button (✋) */}
              <div
                className={`fixed z-20 pointer-events-auto flex flex-col items-end gap-1.5 ${
                  isPortrait ? 'bottom-3.5 right-3.5' : 'bottom-4 right-5'
                }`}
              >
                {heldItem.kind === 'hose_nozzle' && adam878443Enabled ? (
                  <>
                    <button
                      type="button"
                      dir="rtl"
                      data-story-drop-hose-btn="true"
                      data-story-hud-control="true"
                      onClick={handleDropMorningHose}
                      className="px-3 py-1 rounded-xl border-2 border-[#f87171]/80 bg-[#450a0a]/92 text-[#fecaca] text-xs font-black shadow-[0_6px_16px_rgba(0,0,0,0.6)] cursor-pointer active:scale-95 whitespace-nowrap"
                    >
                      سيب الخرطوم ✕
                    </button>

                    <button
                      type="button"
                      dir="rtl"
                      data-story-spray-hose-btn="true"
                      data-story-hud-control="true"
                      aria-label="رش مية"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        audioRef.current?.unlock();
                        hoseSprayingRef.current = true;
                        setIsSprayingHose(true);
                      }}
                      onPointerUp={(e) => {
                        e.stopPropagation();
                        stopHoseSpray();
                      }}
                      onPointerCancel={() => stopHoseSpray()}
                      className={`${
                        isPortrait ? 'w-[74px] h-[74px]' : 'w-[82px] h-[82px]'
                      } touch-none select-none rounded-full border-[3px] flex flex-col items-center justify-center shadow-[0_12px_26px_rgba(0,0,0,0.75)] cursor-pointer transition-all duration-100 ${
                        isSprayingHose
                          ? 'border-[#e0f2fe] bg-gradient-to-b from-[#38bdf8] to-[#0284c7] text-[#082f49] scale-95 shadow-[0_0_28px_rgba(56,189,248,0.85)]'
                          : 'border-[#7dd3fc] bg-gradient-to-b from-[#0ea5e9] to-[#0369a1] text-white shadow-[0_0_18px_rgba(14,165,233,0.55)]'
                      }`}
                    >
                      <span className="text-xl leading-none">💦</span>
                      <span className="text-[11px] font-black mt-0.5 leading-tight">رش مية</span>
                    </button>
                  </>
                ) : (
                  <>
                    {activeInteractLabel && (
                      <div
                        dir="rtl"
                        data-story-interact-label="true"
                        className="max-w-[220px] truncate px-3 py-1 rounded-xl border-2 border-[#ffe066] bg-[#2b1509]/92 text-[#ffd966] text-xs font-black shadow-[0_6px_16px_rgba(0,0,0,0.6)] whitespace-nowrap"
                      >
                        {activeInteractLabel}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      {stirrableSlotIdx !== null && (
                        <button
                          type="button"
                          data-story-stir-btn="true"
                          data-story-hud-control="true"
                          onClick={handleStirAimedSlot}
                          className="h-11 px-3 rounded-full border-2 border-[#fde047] bg-[#7c2d12]/95 text-[#fef08a] font-black text-xs shadow-[0_8px_18px_rgba(0,0,0,0.65)] cursor-pointer active:scale-90 whitespace-nowrap"
                        >
                          قلّب 🔄
                        </button>
                      )}

                      <button
                        type="button"
                        data-story-interact-btn="true"
                        data-story-hud-control="true"
                        aria-label={activeInteractLabel ?? 'تفاعل'}
                        onClick={handleInteract}
                        className={`${
                          isPortrait ? 'w-[60px] h-[60px]' : 'w-[68px] h-[68px]'
                        } rounded-full border-[3px] flex items-center justify-center shadow-[0_12px_26px_rgba(0,0,0,0.72)] cursor-pointer active:scale-90 transition-all duration-150 ${
                          hasInteractTarget
                            ? 'border-[#fff7cc] bg-gradient-to-b from-[#ffe066] to-[#e59316] text-[#2a1205] scale-105 shadow-[0_0_24px_rgba(255,217,102,0.7)]'
                            : 'border-[#e6b35a]/80 bg-[#26140a]/92 text-[#ffd966]/85'
                        }`}
                      >
                        <Hand className={isPortrait ? 'w-6 h-6' : 'w-8 h-8'} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Active Floating PUBG-Style 136px Virtual Analog Joystick + Glowing Top Sprint Indicator */}
      {joystickVisual.active && !cutscene && (
        <div
          data-story-active-joystick="true"
          className="fixed z-30 pointer-events-none"
          style={{
            left: joystickVisual.originX - 68,
            top: joystickVisual.originY - 68,
            width: 136,
            height: 136,
          }}
        >
          {/* Glowing Golden Running Icon (🏃) above Top Rim */}
          <div
            className={`absolute -top-11 left-1/2 -translate-x-1/2 flex items-center justify-center rounded-full border-2 transition-all duration-100 ${
              joystickVisual.sprintLocked
                ? 'w-10 h-10 border-[#fff7cc] bg-[#eab308] text-[#1f0d04] scale-115 shadow-[0_0_18px_rgba(250,204,21,0.95)]'
                : joystickVisual.sprinting
                  ? 'w-9 h-9 border-[#fde047] bg-[#d97706] text-[#1f0d04] scale-110 shadow-[0_0_14px_rgba(250,204,21,0.85)]'
                  : 'w-8 h-8 border-[#e6b35a]/65 bg-[#1e0f07]/75 text-[#ffd966]/80'
            }`}
          >
            <span className="text-base leading-none">🏃</span>
          </div>

          <div
            className={`w-full h-full rounded-full border-2 flex items-center justify-center transition-colors ${
              joystickVisual.sprinting || joystickVisual.sprintLocked
                ? 'border-[#fde047] bg-[#2a150b]/55 shadow-[0_0_20px_rgba(250,204,21,0.4)]'
                : 'border-[#ffd966]/75 bg-[#2a150b]/45'
            }`}
          >
            <div
              className="w-14 h-14 rounded-full bg-[#ffd966]/90 border-2 border-white shadow-[0_6px_16px_rgba(0,0,0,0.6)]"
              style={{
                transform: `translate(${joystickVisual.knobX}px, ${joystickVisual.knobY}px)`,
              }}
            />
          </div>
        </div>
      )}

      {/* Crisp Golden Expanding Tap-Feedback Ripple Ring on Direct 3D Tap */}
      {tapRipple && (
        <div
          key={tapRipple.id}
          data-story-tap-ripple="true"
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full border-[3px] border-[#fde047] bg-[#fde047]/20 animate-ping"
          style={{
            left: tapRipple.x,
            top: tapRipple.y,
            animationDuration: '340ms',
          }}
        />
      )}

      {/* Center Toast Banner */}
      {toastText && (
        <div
          dir="rtl"
          data-story-toast="true"
          className={`fixed top-3 left-1/2 -translate-x-1/2 z-[55] px-4 py-2 rounded-2xl border-2 border-[#ffe066] bg-[#2a1409]/96 text-[#fff7e6] font-black text-xs sm:text-sm shadow-[0_10px_28px_rgba(0,0,0,0.75)] text-center ${
            isPortrait ? 'max-w-[90%]' : 'max-w-[min(420px,54vw)]'
          }`}
        >
          {toastText}
        </div>
      )}

      {/* Comic-Book Cutscene Overlay */}
      {cutscene && (
        <StoryDialogue
          lines={cutscene.lines}
          currentIndex={cutscene.index}
          cinematicLetterbox={cutscene.cinematicLetterbox}
          isPortrait={isPortrait}
          onToggleOrientation={() => handleChangeStoryOrientation(isPortrait ? 'landscape' : 'portrait')}
          onBlipChar={(speakerId, charIndex) => audioRef.current?.playVoiceBlip(speakerId, charIndex)}
          onStopBlip={() => audioRef.current?.stopVoiceBlip()}
          onAdvance={handleAdvanceCutscene}
        />
      )}

      {/* Physical Street Shop Modal */}
      {openShop && save && (
        <StoryShopModal
          shopId={openShop}
          save={save}
          carryingCrate={heldItem.kind === 'stock_crate'}
          onBuyIngredient={handleBuyIngredient}
          onBuyStockCrate={handleBuyStockCrate}
          onBuyStreetDrink={handleBuyStreetDrink}
          onBuyEquipment={handleBuyEquipment}
          onBuyBusiness={handleBuyBusiness}
          onBuyHousing={handleBuyHousing}
          onBuyMarketProduct={handleBuyMarketProduct}
          onQahwaRestHour={handleQahwaRestHour}
          onClose={() => setOpenShop(null)}
        />
      )}

      {/* Live Smartphone Push Notification Banner (Top-Right even when phone is pocketed!) */}
      {pushNotif && !phoneOpen && !cutscene && (
        <button
          type="button"
          dir="rtl"
          data-story-push-notif="true"
          data-story-hud-control="true"
          onClick={() => handleOpenPhone(pushNotif.app)}
          className="fixed top-16 right-3 z-40 w-[260px] rounded-2xl border-2 border-[#38bdf8]/80 bg-[#0f172a]/96 px-3 py-2 text-right shadow-[0_12px_28px_rgba(0,0,0,0.75)] flex items-center gap-2.5 cursor-pointer active:scale-95"
        >
          <span className="text-xl shrink-0">{pushNotif.icon}</span>
          <div className="min-w-0">
            <div className="text-[11px] font-black text-[#fde047] truncate">{pushNotif.title}</div>
            <div className="text-[10px] font-bold text-[#e2e8f0] line-clamp-2">{pushNotif.body}</div>
          </div>
        </button>
      )}

      {/* Realistic Interactive Smartphone OS (Slides up cleanly from Bottom-Right keeping 3D city visible!) */}
      {phoneOpen && save && (
        <StoryPhone
          save={save}
          timeFormatted={formatStoryTimeArabic(save.timeOfDayHours)}
          playerPos={{ x: miniMapPose.x, z: miniMapPose.z }}
          initialApp={phoneInitialApp}
          incomingCall={incomingCall}
          musicState={musicState}
          isRotated90={isRotated90}
          stageWidth={storyStageLayout.stageWidth}
          stageHeight={storyStageLayout.stageHeight}
          onPlayClick={() => audioRef.current?.playPhoneClick()}
          onPlayBlip={(speakerId, charIdx) => audioRef.current?.playVoiceBlip(speakerId, charIdx)}
          onStopBlip={() => audioRef.current?.stopVoiceBlip()}
          onAnswerIncomingCall={() => audioRef.current?.stopPhoneRingtone()}
          onDeclineIncomingCall={() => {
            audioRef.current?.stopPhoneRingtone();
            if (incomingCall) {
              commitSave((prev) => ({
                ...prev,
                milestoneCallsDone: prev.milestoneCallsDone.includes(incomingCall.id)
                  ? prev.milestoneCallsDone
                  : [...prev.milestoneCallsDone, incomingCall.id],
              }));
            }
            setIncomingCall(null);
          }}
          onFinishIncomingCall={handleFinishIncomingCall}
          onSendChatReply={handleSendChatReply}
          onMarkChatRead={handleMarkChatRead}
          onAcceptContract={handleAcceptContract}
          onDeclineContract={handleDeclineContract}
          onSetGpsTarget={handleSetGpsTarget}
          onFastTravelTukTuk={handleFastTravelTukTuk}
          onEmergencyButcherDelivery={handleEmergencyButcherDelivery}
          expressDelivery={expressDelivery}
          onOrderExpressDelivery={handleOrderExpressDelivery}
          onSelectMusicTrack={(trackId: StoryMusicTrackId) => {
            const next = audioRef.current?.playMusicTrack(trackId);
            if (next) setMusicState(next);
          }}
          onToggleMusicPlay={() => {
            const next = audioRef.current?.toggleMusicPlay();
            if (next) setMusicState(next);
          }}
          onNextMusicTrack={() => {
            const next = audioRef.current?.nextMusicTrack();
            if (next) setMusicState(next);
          }}
          onPrevMusicTrack={() => {
            const next = audioRef.current?.prevMusicTrack();
            if (next) setMusicState(next);
          }}
          onSetMusicVolume={(vol) => {
            audioRef.current?.setMusicVolume(vol);
            setMusicState((prev) => ({ ...prev, volume: vol }));
          }}
          onChangeWallpaper={(wp: PhoneWallpaperId) =>
            commitSave((prev) => ({ ...prev, phoneWallpaper: wp }))
          }
          onToggleSilentMode={() =>
            commitSave((prev) => ({ ...prev, phoneSilentMode: !prev.phoneSilentMode }))
          }
          onClose={() => {
            audioRef.current?.stopPhoneRingtone();
            audioRef.current?.stopVoiceBlip();
            setPhoneOpen(false);
          }}
        />
      )}

      {/* Daily Earnings Sleep Recap Modal */}
      {sleepRecap && (
        <div
          dir="rtl"
          data-story-sleep-recap="true"
          data-story-hud-control="true"
          data-modal-root="true"
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4"
        >
          <div className="w-full max-w-[440px] max-h-[90%] rounded-[26px] border-[3px] border-[#e6b35a] bg-[#28140a] shadow-[0_24px_60px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden">
            <div className="px-5 py-3 border-b border-[#e6b35a]/30 text-center shrink-0">
              <h2 className="text-xl sm:text-2xl font-black text-[#ffd966]">
                ملخص اليوم {sleepRecap.dayCompleted} 🌙
              </h2>
              <p className="text-xs font-bold text-[#e6cba5]/85 mt-0.5">
                {sleepRecap.sleepRecoveryLabel ??
                  `نمت كويس وصحيت بنشاط لليوم ${sleepRecap.nextDay} (08:00 ص) ☀️`}
              </p>
            </div>

            <div
              className="flex-1 overflow-y-auto overscroll-contain p-4 kebda-scroll"
              style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
            >
              <div className="grid grid-cols-2 gap-2.5 text-right">
                <div className="rounded-xl border border-[#e6b35a]/40 bg-[#1a0d06] p-3">
                  <div className="text-[11px] font-bold text-[#d4b083]">أرباح النهارده</div>
                  <div className="text-lg font-black text-[#4ade80] tabular-nums">
                    +{sleepRecap.cashEarnedToday.toLocaleString('en-US')} ج.م
                  </div>
                </div>
                <div className="rounded-xl border border-[#e6b35a]/40 bg-[#1a0d06] p-3">
                  <div className="text-[11px] font-bold text-[#d4b083]">الطلبات المقدمة</div>
                  <div className="text-lg font-black text-[#fff5e1] tabular-nums">
                    {sleepRecap.ordersServedToday}
                  </div>
                </div>
                <div className="rounded-xl border border-[#e6b35a]/40 bg-[#1a0d06] p-3">
                  <div className="text-[11px] font-bold text-[#d4b083]">إجمالي المدخرات</div>
                  <div className="text-lg font-black text-[#ffd966] tabular-nums">
                    {sleepRecap.totalCash.toLocaleString('en-US')} ج.م
                  </div>
                </div>
                <div className="rounded-xl border border-[#e6b35a]/40 bg-[#1a0d06] p-3">
                  <div className="text-[11px] font-bold text-[#d4b083]">بونص السكن</div>
                  <div className="text-lg font-black text-[#7dd3fc] tabular-nums">
                    +{sleepRecap.housingTipBonusPct}% بقشيش
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  audioRef.current?.playSunriseChord();
                  setSleepRecap(null);
                }}
                className="mt-4 w-full py-2.5 rounded-2xl border-2 border-[#fff3c4] bg-gradient-to-b from-[#ffe066] to-[#e59316] text-[#2b1205] font-black text-base cursor-pointer active:scale-95"
              >
                ابدأ اليوم {sleepRecap.nextDay} ☀️
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal (Includes Persistent Grand Goal Progress Bar after Chapter 5!) */}
      {paused && save && (
        <div
          dir="rtl"
          data-story-pause-modal="true"
          data-story-hud-control="true"
          data-modal-root="true"
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
        >
          <div className="w-full max-w-[500px] max-h-[90%] rounded-[26px] border-[3px] border-[#e6b35a] bg-[#28140a] shadow-[0_24px_60px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#e6b35a]/30 px-5 py-3 shrink-0">
              <h2 className="text-lg sm:text-xl font-black text-[#ffd966]">إيقاف مؤقت — ستوري مود</h2>
              <span className="text-xs font-extrabold text-[#e6cba5]">
                الفصل {save.chapter} • يوم {save.day}
              </span>
            </div>

            <div
              className="flex-1 overflow-y-auto overscroll-contain p-4 flex flex-col gap-3 kebda-scroll"
              style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
            >
              <div className="rounded-xl border border-[#e6b35a]/35 bg-[#1b0d06] p-3 text-xs font-bold text-[#fff5e1]">
                <div className="text-[#ffd966] font-black mb-1">⭐ الهدف الحالي:</div>
                <div>{getActiveStoryObjectiveLabel(save)}</div>
              </div>

              {/* Grand Goal Progress Bar (unlocked after Chapter 5 Cutscene!) */}
              {save.chapter5CutsceneDone && (
                <div className="rounded-xl border border-[#e6b35a]/50 bg-[#1b0d06] p-3 space-y-2.5">
                  <div className="text-xs font-black text-[#ffd966]">💍 هدف حلم الجواز وبيت الأحلام:</div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold text-[#e6cba5] mb-1">
                      <span>1. امتلاك المطعم الكبير الحديث</span>
                      <span className="tabular-nums">
                        {save.businessTier >= 3
                          ? 'مكتمل ✅'
                          : `${Math.min(save.cash, TIER3_RESTAURANT_COST).toLocaleString('en-US')} / 60,000 ج.م`}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#3a2214] overflow-hidden">
                      <div
                        className="h-full bg-[#f59e0b]"
                        style={{
                          width: `${
                            save.businessTier >= 3
                              ? 100
                              : Math.min(100, Math.round((save.cash / TIER3_RESTAURANT_COST) * 100))
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold text-[#e6cba5] mb-1">
                      <span>2. فيلا بيت الأحلام والجواز 💍</span>
                      <span className="tabular-nums">
                        {save.housingTier >= 3
                          ? 'مكتمل 💍'
                          : `${Math.min(save.cash, DREAM_VILLA_GOAL_CASH).toLocaleString('en-US')} / 150,000 ج.م`}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#3a2214] overflow-hidden">
                      <div
                        className="h-full bg-[#fde047]"
                        style={{
                          width: `${
                            save.housingTier >= 3
                              ? 100
                              : Math.min(100, Math.round((save.cash / DREAM_VILLA_GOAL_CASH) * 100))
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-[#e6b35a]/40 bg-[#1b0d06] p-2.5">
                <div className="text-[11px] font-black text-[#ffd966] mb-1.5">اتجاه الشاشة 📱</div>
                <div className="grid grid-cols-3 gap-1.5" data-story-orientation-selector="true">
                  {(
                    [
                      { id: 'auto', label: 'تلقائي 🔄' },
                      { id: 'portrait', label: 'بالطول 📱' },
                      { id: 'landscape', label: 'بالعرض 📺' },
                    ] as const
                  ).map((opt) => {
                    const selected = activeOrientationPref === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-story-orientation-option={opt.id}
                        aria-pressed={selected}
                        onClick={() => handleChangeStoryOrientation(opt.id)}
                        className={`py-1.5 px-2 rounded-lg border text-[11px] font-black transition-all cursor-pointer active:scale-95 ${
                          selected
                            ? 'border-[#fff3c4] bg-gradient-to-b from-[#ffe066] to-[#e59316] text-[#2b1205]'
                            : 'border-[#e6b35a]/45 bg-[#2a150b] text-[#fde68a]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="text-[11px] font-bold text-[#d4b083] text-center">
                التحكم: العصا الشمال للحركة • السحب يمين للكاميرا • ✋ أو Space للتفاعل • WASD للكمبيوتر
              </div>

              <button
                type="button"
                data-story-open-credits="true"
                onClick={() => setCreditsModalOpen(true)}
                className="w-full py-2 rounded-xl border border-[#e6b35a]/65 bg-[#361c0f] text-[#ffd966] font-black text-xs cursor-pointer active:scale-95"
              >
                التحية وأفكار المتابعين ✨
              </button>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setCreditsModalOpen(false);
                    setPaused(false);
                  }}
                  className="flex-1 py-2.5 rounded-xl border-2 border-[#fff3c4] bg-gradient-to-b from-[#ffe066] to-[#e59316] text-[#2b1205] font-black text-sm cursor-pointer active:scale-95"
                >
                  استكمال اللعب ▶️
                </button>
                <button
                  type="button"
                  data-story-pause-exit="true"
                  onClick={() => {
                    saveStorySave(save);
                    onExitToMainMenu();
                  }}
                  className="px-4 py-2.5 rounded-xl border-2 border-[#ef4444]/60 bg-[#450a0a] text-[#fecaca] font-black text-sm cursor-pointer active:scale-95"
                >
                  حفظ وخروج 🏠
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Community Credits Modal inside Story Mode Pause Menu (lets players toggle @adam878443 & other ideas live) */}
      {creditsModalOpen && (
        <div
          data-story-hud-control="true"
          className="fixed inset-0 z-[55]"
        >
          <CommunityCreditsModal
            toggles={settings.communityToggles}
            onToggleFeature={handleToggleCommunityFeatureInStory}
            onClose={() => setCreditsModalOpen(false)}
          />
        </div>
      )}

      {/* Chapter 7 Story Complete Golden Stats Board */}
      {storyCompleteOpen && save && (
        <div
          dir="rtl"
          data-story-complete-modal="true"
          data-story-hud-control="true"
          data-modal-root="true"
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4"
        >
          <div className="w-full max-w-[560px] max-h-[90%] rounded-[28px] border-[3px] border-[#fde047] bg-gradient-to-b from-[#3b1c0b] to-[#1e0d05] shadow-[0_24px_70px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden">
            <div
              className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 text-center kebda-scroll"
              style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
            >
              <div className="text-4xl mb-1" aria-hidden="true">
                👑💍🎉
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#ffd966]">
                ملك الكبدة: {save.playerName}
              </h2>
              <p className="text-xs sm:text-sm font-bold text-[#fde68a] mt-1">
                من فرشة كرتون جنب الزبالة.. لملك الحارة وبيت الأحلام!
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-[#e6b35a]/50 bg-[#1a0b05] p-3">
                  <div className="text-[11px] font-bold text-[#d4b083]">عدد الأيام</div>
                  <div className="text-xl font-black text-[#fff5e1] tabular-nums">{save.day}</div>
                </div>
                <div className="rounded-xl border border-[#e6b35a]/50 bg-[#1a0b05] p-3">
                  <div className="text-[11px] font-bold text-[#d4b083]">إجمالي الساندوتشات</div>
                  <div className="text-xl font-black text-[#fb923c] tabular-nums">
                    {save.totalSandwichesServed.toLocaleString('en-US')}
                  </div>
                </div>
                <div className="rounded-xl border border-[#e6b35a]/50 bg-[#1a0b05] p-3">
                  <div className="text-[11px] font-bold text-[#d4b083]">إجمالي الأرباح</div>
                  <div className="text-xl font-black text-[#4ade80] tabular-nums">
                    {save.totalCashEarned.toLocaleString('en-US')}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  data-story-sandbox-btn="true"
                  onClick={() => {
                    setStoryCompleteOpen(false);
                    showToast('أهلاً بيك في وضع اللعب الحر 🌆 فيلا الأحلام والمطعم الكبير تحت أمرك!', 4000);
                  }}
                  className="flex-1 py-3 rounded-2xl border-2 border-[#fff3c4] bg-gradient-to-b from-[#ffe066] to-[#e59316] text-[#2b1205] font-black text-sm cursor-pointer active:scale-95"
                >
                  كمّل لعب حر في المدينة 🌆
                </button>
                <button
                  type="button"
                  onClick={() => {
                    saveStorySave(save);
                    onExitToMainMenu();
                  }}
                  className="px-5 py-3 rounded-2xl border-2 border-[#e6b35a]/70 bg-[#2d160b] text-[#ffd966] font-black text-sm cursor-pointer active:scale-95"
                >
                  القائمة الرئيسية 🏠
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Smooth Cinematic Fade Overlay */}
      <div
        className="fixed inset-0 z-[60] bg-black pointer-events-none transition-opacity duration-400"
        style={{ opacity: fadeOpacity }}
      />

      <OfflineBanner />
      </div>
    </div>
  );
};
