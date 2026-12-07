export type StoryChapter = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type HousingTier = 0 | 1 | 2 | 3; // 0: Cardboard/Alley, 1: Rooftop Room, 2: Popular Apartment, 3: Dream Villa
export type BusinessTier = 0 | 1 | 2 | 3; // 0: Uncle Ahmed's Cart (60%), 1: Own Small Cart (100%), 2: Small Shop (+35%), 3: Modern Restaurant (+75%)

export type StorySceneId = 'apartment' | 'city' | 'home_rooftop' | 'home_apartment' | 'home_villa';

export type StorySpeakerId = 'player' | 'landlord' | 'benefactor' | 'uncle_ahmed' | 'salma' | 'abu_anas';

export type StoryEmotion = 'angry' | 'determined' | 'smiling' | 'warm' | 'worried' | 'shy' | 'smug';

export type StoryShopId =
  | 'butcher'
  | 'equipment'
  | 'broker'
  | 'bakery'
  | 'spices'
  | 'supermarket'
  | 'qahwa';

export type StoryIngredientId =
  | 'kebda'
  | 'sogoq'
  | 'kalawi'
  | 'kofta'
  | 'condiments'
  | 'hawawshi'
  | 'fries'
  | 'drinks'
  | 'coffee';

export interface StoryEquipmentState {
  grillSpeedLevel: 0 | 1 | 2 | 3;
  extraGrillSlots: boolean;
  fastPrep: boolean;
  azizaStick: boolean;
  muteCaller: boolean;
  deliveryPhone: boolean;
  drinksFridge: boolean;
  brightLights?: boolean;
}

export interface DialogueLine {
  id: string;
  speakerId: StorySpeakerId;
  /** Raw display name; supports `{playerName}` placeholder */
  speakerName: string;
  emotion: StoryEmotion;
  /** Arabic dialogue line; supports `{playerName}` placeholder */
  text: string;
  /** Optional world-space look target for smooth cinematic camera focus */
  cameraLookAt?: [number, number, number];
}

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label?: string;
}

export interface InteractivePoint {
  id: string;
  label: string;
  position: Vec3Tuple;
  /** Max interaction distance in meters (defaults to 2.6m) */
  radius?: number;
  /** Optional minimum dot product between camera forward & direction to point */
  minFacingDot?: number;
  enabled: boolean;
  completed?: boolean;
}

export interface StoryObjective {
  id: string;
  label: string;
  completed: boolean;
}

export interface StoryChapter1Progress {
  clothesCollected: boolean;
  foodCollected: boolean;
  evictionCutsceneDone: boolean;
}

export type StockCrateKind = 'meat_crate' | 'bread_sack' | 'extras_crate';

export type PhoneSenderId =
  | 'uncle_ahmed'
  | 'benefactor'
  | 'landlord'
  | 'salma'
  | 'butcher'
  | 'blogger';

export type PhoneContactId =
  | 'uncle_ahmed'
  | 'benefactor'
  | 'landlord'
  | 'butcher'
  | 'salma';

export type PhoneWallpaperId =
  | 'cairo_night'
  | 'sunset_nile'
  | 'obsidian_gold'
  | 'emerald_glass';

export type PhoneAppId =
  | 'home'
  | 'whatsapp'
  | 'calls'
  | 'orders'
  | 'gps'
  | 'music'
  | 'wallet';

export interface PhoneChatQuickReply {
  id: string;
  label: string;
  replyText: string;
  npcResponse: string;
  effect?: 'butcher_discount_25' | 'uncle_morale_boost' | 'karim_tip_bonus' | 'landlord_spark' | 'salma_energy';
}

export interface PhoneChatMessage {
  id: string;
  from: 'npc' | 'player';
  text: string;
  timeLabel: string;
  read?: boolean;
}

export interface PhoneChatThread {
  contactId: PhoneContactId;
  name: string;
  roleLabel: string;
  avatarEmoji: string;
  accentHex: string;
  unlocked: boolean;
  unreadCount: number;
  messages: PhoneChatMessage[];
  quickReplies: PhoneChatQuickReply[];
}

export interface WalletTransaction {
  id: string;
  label: string;
  amount: number; // positive = income, negative = expense
  timeLabel: string;
  day: number;
}

export interface GpsTargetPin {
  id: string;
  label: string;
  x: number;
  z: number;
}

export interface PhoneMessage {
  id: string;
  senderId: PhoneSenderId;
  senderName: string;
  avatarEmoji: string;
  text: string;
  timeLabel: string;
  unread: boolean;
  flashSaleDiscountPct?: number;
}

export interface NeighborhoodContract {
  id: string;
  clientName: string;
  title: string;
  meat: 'kebda' | 'sogoq' | 'kalawi' | 'kofta';
  targetCount: number;
  progress: number;
  rewardCash: number;
  accepted: boolean;
  declined?: boolean;
  completed: boolean;
  expiresHour?: number;
}

export interface StreetReview {
  id: string;
  author: string;
  rating: number;
  text: string;
  timeLabel: string;
}

export interface StorySaveData {
  version: 1;
  playerName: string;
  chapter: StoryChapter;
  day: number;
  cash: number;
  totalCashEarned: number;
  totalSandwichesServed: number;
  housingTier: HousingTier;
  businessTier: BusinessTier;
  scene: StorySceneId;
  /** In-game hour from 6.5 (sunrise Ch2) or 8.0 (08:00 ص) up to 23.0 (11:00 م) */
  timeOfDayHours: number;
  chapter1: StoryChapter1Progress;
  chapter2Slept: boolean;
  chapter3MetUncleAhmed: boolean;
  chapter4CutsceneDone: boolean;
  chapter4ChallengeActive: boolean;
  chapter4ChallengeServed: number;
  chapter4ChallengeFailed: boolean;
  chapter4ChallengeDone: boolean;
  chapter5CutsceneDone: boolean;
  chapter5CompletedDay: number;
  chapter6OutageDone: boolean;
  chapter6OutageNightActive: boolean;
  chapter7FinaleDone: boolean;
  sandboxUnlocked: boolean;
  unlockedIngredients: StoryIngredientId[];
  equipment: StoryEquipmentState;
  todayEarnings: number;
  todayOrders: number;
  // Egyptian Life-Sim persistent state
  meatStock: number;
  breadStock: number;
  extrasStock: number;
  energy: number;
  hunger: number;
  morningBuffActive: boolean;
  starRating: number;
  ordersSinceClean: number;
  phoneMessages: PhoneMessage[];
  phoneChats: Record<PhoneContactId, PhoneChatThread>;
  walletTransactions: WalletTransaction[];
  phoneWallpaper: PhoneWallpaperId;
  phoneSilentMode: boolean;
  butcherChatDiscountDay: number;
  milestoneCallsDone: string[];
  activeGpsTarget: GpsTargetPin | null;
  dailyContracts: NeighborhoodContract[];
  reviews: StreetReview[];
  butcherFlashSaleDay: number;
  dailyEventDoneDay: number;
  spiceBonusPct?: number;
  spiceBonusDay?: number;
  coldDrinksStock?: number;
  morningHoseCleanedDay?: number;
  morningHoseBuffDay?: number;
  morningHoseCompletedAtHour?: number;
  updatedAt: number;
}

export interface MiniMapBlip {
  id: string;
  x: number;
  z: number;
  kind: 'work' | 'home' | 'shop' | 'broker' | 'quest';
  label: string;
}

export interface SleepRecapData {
  dayCompleted: number;
  cashEarnedToday: number;
  ordersServedToday: number;
  housingTipBonusPct: number;
  totalCash: number;
  nextDay: number;
  sleepRecoveryLabel?: string;
}
