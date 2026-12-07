export type MenuItemId =
  | 'kebda'
  | 'sogoq'
  | 'kofta'
  | 'kalawi'
  | 'fries'
  | 'smoked_sogoq'
  | 'kebda_radda'
  | 'kebd_qawanes'
  | 'burger';

export type BreadType = 'fino' | 'baladi' | 'kaiser';

export type DrinkType =
  | 'pepsi'
  | 'water'
  | 'sugarcane'
  | 'mint_tea'
  | 'coffee_sada'
  | 'coffee_mazboot'
  | 'coffee_ziyada';

export type CartThemeId = 'classic' | 'ramadan' | 'neon';

export type RadioStation =
  | 'off'
  | 'shaabi'
  | 'om_kolthom'
  | 'george_wasoof'
  | 'el_hob'
  | 'chill';

export type WeatherType = 'sunny' | 'dusty' | 'rainy';

export type CommunityContributorId =
  | 'farida'
  | 'adam'
  | 'yassin'
  | 'soska'
  | 'yahia'
  | 'adam3omar'
  | 'jana'
  | 'adam878443';

export type CommunityFeatureToggles = Record<CommunityContributorId, boolean>;

export interface CustomerReview {
  id: string;
  stars: 1 | 2 | 3 | 4 | 5;
  text: string;
  author: string;
  day: number;
}

export interface RivalCartState {
  active: boolean;
  discountActive: boolean;
  beaten: boolean;
  triggeredToday: boolean;
  commentCooldown: number;
}

export interface TaxCollectorState {
  active: boolean;
  fee: number;
  resolvedToday: boolean;
  treated: boolean;
  arrivalProgress: number; // 0..1
  leaving: boolean;
}

export interface StrayDogState {
  id: number;
  x: number;
  z: number;
  facing: number;
  friendly: boolean;
  barkTimer: number;
  lifeTimer: number;
}

export interface DineAndDashRunnerState {
  active: boolean;
  orderValue: number;
  progress: number; // 0..1 along street escape path
  caught: boolean;
  escaped: boolean;
  slowedByDog: boolean;
  appearance: CustomerAppearance;
}

export type VenueTier = 0 | 1 | 2 | 3;

export type GamePhase = 'title' | 'playing' | 'paused' | 'day_end';

export type GriddlePhase = 'ready' | 'empty' | 'raw' | 'cooking' | 'burnt';

export type PickleBagPhase = 'none' | 'open' | 'filled' | 'tied';

export type HawawshiPhase =
  | 'none'
  | 'cooking_side1'
  | 'ready_flip'
  | 'cooking_side2'
  | 'ready_slice'
  | 'sliced';

export type CustomerType = 'normal' | 'rushed' | 'blogger' | 'picky';

export type StreetEventKind = 'gas_out' | 'power_outage' | 'municipality_raid' | 'delivery_call';

export interface ScheduledStreetEvent {
  kind: StreetEventKind;
  triggerAtRemaining: number; // triggers when timeRemaining <= triggerAtRemaining
  triggered: boolean;
}

export type TutorialStep =
  | 'none'
  | 'grab_baladi'
  | 'scoop_kebda'
  | 'tap_tahina'
  | 'draw_tahina'
  | 'serve_sandwich'
  | 'tap_pickle_bags'
  | 'tap_pickles_tub'
  | 'serve_pickles';

export interface MenuItemConfig {
  id: MenuItemId;
  arabicName: string;
  englishName: string;
  shopCost: number; // 0 for starter items
  requiredVenueTier: VenueTier;
  finoPrice: number;
  baladiPrice: number;
  kaiserPrice?: number;
  allowedBreads: BreadType[];
  requiredScoops: 1 | 2;
  requiresVeggies: boolean;
  isFryer?: boolean;
  cookedColor: number;
  rawColor: number;
  accentColor: string;
  description: string;
}

export interface VenueConfig {
  tier: VenueTier;
  arabicName: string;
  cost: number;
  cookSpeedMultiplier: number;
  hasWaiter: boolean;
  description: string;
}

export interface GriddleSlotState {
  item: MenuItemId;
  stock: number;
  maxStock: number;
  phase: GriddlePhase;
  cookProgress: number; // 0..1
  burnTimer: number; // seconds remaining before burning (0 when disabled)
  burnDuration: number; // total burn duration for current day (0 on Day 1)
  burnWarned: boolean;
}

export interface SandwichState {
  bread: BreadType | null;
  item: MenuItemId | null;
  scoops: number; // 0, 1, or 2 (burger uses 1)
  hasLettuce: boolean;
  hasTomato: boolean;
  hasTahina: boolean;
  tahinaDrawing: boolean;
  tahinaProgress: number; // 0..1 while manually drawing tahina
  hasChili: boolean;
  chiliShaking: boolean;
  chiliProgress: number; // 0..1 while shaking chili jar over sandwich
  isHawawshi: boolean;
}

export interface DrinkPrepState {
  activeDrink: DrinkType | null;
  pepsiUncapped: boolean;
  cupPlaced: boolean; // sugarcane or mint_tea cup placed under tap/pot
  pouring: boolean;
  pourProgress: number; // 0..1.15 (>1 overflows!)
  teaHasMint: boolean;
  readyToServe: boolean;
  perfectPour: boolean;
}

export interface HawawshiState {
  phase: HawawshiPhase;
  cookProgress: number; // 0..1 per side (3s per side)
  sliceProgress: number; // 0..1 vertical swipe down
}

export interface FlyState {
  id: number;
  target: 'bread' | 'griddle';
  phase: number;
}

export interface MunicipalityRaidState {
  active: boolean;
  timer: number; // seconds until municipal truck inspects
  duration: number;
  coverProgress: number; // 0..1 (4 rapid taps or swipe across cart)
  covered: boolean;
}

export interface DeliveryOrderState {
  phase: 'none' | 'ringing' | 'packing' | 'sealed';
  items: SandwichOrderItem[];
  wantsPickles: boolean;
  picklesPacked: boolean;
  payout: number;
  timer: number;
  maxTimer: number;
}

export type CustomerStatus = 'entering' | 'waiting' | 'leaving_happy' | 'leaving_annoyed';

export interface CustomerAppearance {
  skinTone: number;
  shirtColor: number;
  pantsColor: number;
  accentColor: number;
  outfitStyle: 'jacket' | 'galabeya' | 'shirt';
  headwear: 'none' | 'cap' | 'hijab' | 'taqiya';
  hairStyle: 'short_dark' | 'gray_temple' | 'bald_sides';
  facialHair: 'none' | 'mustache' | 'white_beard' | 'dark_beard';
  hasKeffiyeh: boolean;
  hasGlasses: boolean;
}

export interface SandwichOrderItem {
  id: string;
  item: MenuItemId;
  bread: BreadType;
  wantsTahina: boolean;
  wantsChili?: boolean;
  isHawawshi?: boolean;
  delivered: boolean;
}

export interface CustomerOrder {
  item: MenuItemId;
  bread: BreadType;
  wantsTahina: boolean;
  wantsChili?: boolean;
  isHawawshi?: boolean;
  wantsPickles: boolean;
  drink?: DrinkType | null;
  sandwiches?: SandwichOrderItem[];
}

export interface CustomerState {
  id: number;
  customerType: CustomerType;
  order: CustomerOrder;
  sandwichDelivered: boolean;
  picklesDelivered: boolean;
  drinkDelivered: boolean;
  orderingQuoted?: boolean;
  midPatienceQuoted?: boolean;
  lowPatienceQuoted?: boolean;
  status: CustomerStatus;
  transitionProgress: number; // 0..1 for entering/leaving
  queueIndex: number; // 0 = front at counter, 1..3 = waiting in line
  patience: number; // 0..1 (drains while at index 0 waiting)
  patienceDuration: number;
  appearance: CustomerAppearance;
}

export type StationId =
  | MenuItemId
  | 'bread_fino'
  | 'bread_baladi'
  | 'bread_kaiser'
  | 'lettuce'
  | 'tomato'
  | 'tahina'
  | 'spices'
  | 'chili_jar'
  | 'pickles_tub'
  | 'pickle_bags'
  | 'trash'
  | 'gas_cylinder'
  | 'drinks_cooler'
  | 'drink_pepsi'
  | 'drink_water'
  | 'sugarcane_tap'
  | 'hawawshi_stack'
  | 'hawawshi_press'
  | 'hawawshi_board'
  | 'tea_cups'
  | 'teapot'
  | 'mint_bowl'
  | 'coffee_station'
  | 'coffee_sada'
  | 'coffee_mazboot'
  | 'coffee_ziyada'
  | 'radio'
  | 'pyrosol'
  | 'light_switch'
  | 'raid_cover'
  | 'delivery_phone'
  | 'delivery_bag'
  | 'delivery_rider'
  | 'aziza_stick'
  | 'stray_dog'
  | 'rating_board'
  | 'tax_adam'
  | 'customer';

export type GameEventType =
  | 'grab_bread'
  | 'scoop_meat'
  | 'scoop_complete'
  | 'add_veggie'
  | 'tahina_mode_start'
  | 'tahina_draw_tick'
  | 'tahina_complete'
  | 'chili_start'
  | 'chili_tick'
  | 'chili_complete'
  | 'seasoning_start'
  | 'seasoning_tick'
  | 'pickle_bag_open'
  | 'pickle_scoop'
  | 'pickle_tie'
  | 'cooler_open'
  | 'grab_drink'
  | 'pepsi_uncap'
  | 'pour_start'
  | 'pour_overflow'
  | 'pour_complete'
  | 'mint_added'
  | 'hawawshi_place'
  | 'hawawshi_ready_flip'
  | 'hawawshi_flip'
  | 'hawawshi_ready_slice'
  | 'hawawshi_slice'
  | 'deliver_part'
  | 'drop_raw'
  | 'sprinkle_spices'
  | 'batch_ready'
  | 'stir_meat'
  | 'assistant_stir'
  | 'assistant_gas'
  | 'slot_burn_warning'
  | 'slot_burnt'
  | 'discard_burnt'
  | 'discard'
  | 'serve_perfect'
  | 'serve_wrong'
  | 'spicy_reaction'
  | 'customer_quote'
  | 'customer_timeout'
  | 'heart_lost'
  | 'reputation_fail'
  | 'blogger_hype'
  | 'fever_start'
  | 'fever_end'
  | 'gas_out'
  | 'gas_tap'
  | 'gas_fixed'
  | 'rush_hour_start'
  | 'power_outage_start'
  | 'power_outage_end'
  | 'night_lights_on'
  | 'fly_spawn'
  | 'fly_swat'
  | 'pyrosol_spray'
  | 'raid_start'
  | 'raid_cover_tick'
  | 'raid_pass'
  | 'raid_fine'
  | 'delivery_ring'
  | 'delivery_accept'
  | 'delivery_pack'
  | 'delivery_seal'
  | 'delivery_complete'
  | 'delivery_expired'
  | 'radio_switch'
  | 'weather_change'
  | 'waiter_tip'
  | 'rival_start'
  | 'rival_beat'
  | 'discount_toggle'
  | 'review_added'
  | 'adam_arrive'
  | 'adam_pay'
  | 'adam_treat'
  | 'dog_spawn'
  | 'dog_feed'
  | 'dog_bark_runner'
  | 'runner_bolt'
  | 'aziza_throw'
  | 'aziza_hit'
  | 'runner_escaped'
  | 'day_end'
  | 'tutorial_complete'
  | 'hint';

export interface GameEvent {
  type: GameEventType;
  item?: MenuItemId;
  items?: MenuItemId[];
  bread?: BreadType;
  drink?: DrinkType;
  veggie?: 'lettuce' | 'tomato';
  part?: 'sandwich' | 'pickles' | 'drink';
  scoops?: number;
  amount?: number;
  combo?: number;
  speedBonus?: number;
  spiceTip?: number;
  hypeMultiplied?: boolean;
  feverMultiplied?: boolean;
  quoteTone?: 'ordering' | 'happy' | 'slow' | 'angry' | 'spicy';
  customerId?: number;
  radioStation?: RadioStation;
  weather?: WeatherType;
  message?: string;
  station?: StationId;
  servedItems?: MenuItemId[];
  wasBlogger?: boolean;
  perfectSugarcane?: boolean;
}

export interface DaySummary {
  day: number;
  dayEarnings: number;
  targetEarnings: number;
  stars: 0 | 1 | 2 | 3;
  passed: boolean;
  failedByReputation?: boolean;
  isEndless?: boolean;
  isNightShift?: boolean;
  burntCount?: number;
  sandwichesServed?: number;
  servedCount: number;
  perfectCount: number;
  wrongCount: number;
  missedCount: number;
  bestCombo: number;
  waiterTips: number;
  tipsEarned?: number;
  cartRating?: number;
  recentReviews?: CustomerReview[];
}

export interface PlayerStats {
  totalSandwichesServed: number;
  totalKebdaServed: number;
  feverTriggers: number;
  perfectSugarcanePours: number;
  bloggersSatisfied: number;
  zeroBurnDaysCompleted: number;
  nightShiftsCompleted: number;
}

export interface PlayerProgress {
  totalMoney: number;
  currentDay: number; // 1..100
  highestUnlockedDay: number; // 1..100
  dayStars: Record<number, 1 | 2 | 3>;
  venueTier: VenueTier;
  unlockedItems: MenuItemId[];
  tutorialCompleted: boolean;
  refillHintCompleted: boolean;
  cartName: string;
  drinksCoolerUnlocked: boolean;
  hawawshiUnlocked: boolean;
  mintTeaUnlocked: boolean;
  coffeeUnlocked: boolean;
  assistantHired: boolean;
  silentHustlerUnlocked: boolean;
  cartRating: number;
  recentReviews: CustomerReview[];
  unlockedThemes: CartThemeId[];
  equippedTheme: CartThemeId;
  endlessHighScore: number;
  endlessBestEarnings: number;
  stats: PlayerStats;
  claimedAchievements: string[];
}

export interface GameState {
  phase: GamePhase;
  day: number;
  endlessMode: boolean;
  elapsedShiftSeconds: number;
  isNightShift: boolean;
  nightLightsOn: boolean;
  dayEarnings: number;
  targetEarnings: number;
  timeRemaining: number;
  shiftDuration: number;
  hearts: number;
  maxHearts: number;
  hypeTimer: number; // >0 while Food Blogger x2 money buff is active
  feverStreak: number; // consecutive fast/perfect serves (5 triggers Fever Mode!)
  feverTimer: number; // >0 while "الشغل نار" 12s Fever Mode is active
  rushHourActive: boolean;
  gasOut: boolean;
  gasTapsRemaining: number;
  powerOutageTimer: number; // >0 while street power outage is active
  scheduledEvents: ScheduledStreetEvent[];
  combo: number;
  bestCombo: number;
  servedCount: number;
  sandwichesServed: number;
  perfectCount: number;
  wrongCount: number;
  missedCount: number;
  burntCountToday: number;
  tipsEarned: number;
  waiterTips: number;
  waiterTipTimer: number;
  venueTier: VenueTier;
  unlockedItems: MenuItemId[];
  drinksCoolerUnlocked: boolean;
  hawawshiUnlocked: boolean;
  mintTeaUnlocked: boolean;
  coffeeUnlocked: boolean;
  assistantHired: boolean;
  silentHustlerUnlocked: boolean;
  communityToggles: CommunityFeatureToggles;
  rivalCart: RivalCartState;
  cartRating: number;
  reviews: CustomerReview[];
  taxCollector: TaxCollectorState;
  strayDogs: StrayDogState[];
  nextDogId: number;
  dogSpawnTimer: number;
  runner: DineAndDashRunnerState | null;
  assistantBusyTimer: number;
  assistantGasTimer: number;
  coolerDoorTimer: number; // >0 while sliding glass cooler door is open
  seasoningActive: boolean;
  seasoningProgress: number; // 0..1 shake-to-season progress
  nextCustomerId: number;
  griddle: Record<MenuItemId, GriddleSlotState>;
  sandwich: SandwichState;
  pickleBag: PickleBagPhase;
  drinkPrep: DrinkPrepState;
  hawawshi: HawawshiState;
  flies: FlyState[];
  nextFlyId: number;
  flySpawnTimer: number;
  raid: MunicipalityRaidState;
  delivery: DeliveryOrderState;
  radioStation: RadioStation;
  weather: WeatherType;
  weatherTimer: number;
  spicyReactionTimer: number;
  spicyReactionCustomerId: number | null;
  tutorialStep: TutorialStep;
  refillHintItem: MenuItemId | null;
  refillHintCompleted: boolean;
  customerSpawnTimer: number;
  queue: CustomerState[];
  departingCustomer: CustomerState | null;
  summary: DaySummary | null;
}

export interface ScreenAnchor {
  x: number;
  y: number;
  visible: boolean;
}

export type StationAnchors = Partial<Record<StationId, ScreenAnchor>>;
