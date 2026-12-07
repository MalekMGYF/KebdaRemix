import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acceptDeliveryOrder,
  advanceChiliShake,
  advanceRaidCover,
  advanceSeasoningShake,
  advanceTahinaDraw,
  applyCommunityTestScenario,
  applyDayCompletionToProgress,
  ASSISTANT_COST,
  ASSISTANT_GAS_DELAY,
  BLOGGER_HYPE_DURATION,
  brewEgyptianCoffee,
  BURN_WARNING_SECONDS,
  cancelToppingHold,
  CART_THEMES,
  COFFEE_COST,
  COFFEE_PRICE,
  computeDayStars,
  createEmptySandwich,
  createGameState,
  cycleRadioStation,
  DEFAULT_SHIFT_SECONDS,
  DRINKS_COOLER_COST,
  feedStrayDogs,
  FEVER_DURATION,
  FEVER_STREAK_REQUIRED,
  finishEndlessShift,
  flickNightLightSwitch,
  flickPepsiCap,
  flipHawawshi,
  GAS_TAPS_REQUIRED,
  generateCustomer,
  getBurnDuration,
  getClassicDayDurationSeconds,
  getCookDuration,
  getCustomerTotalOrderPrice,
  getDailyTarget,
  getDayTrafficConfig,
  getDrinkPrice,
  getMenuItemRequiredVenueTier,
  getOrderPrice,
  getRadioStationLabel,
  getSpecialUpgradeRequiredVenueTier,
  getTaxFeeForDay,
  getTotalEarnedStars,
  getTrafficSpeedMultiplier,
  getVenueUnlockRequirementLabel,
  grabBread,
  grabCoolerDrink,
  handoffDeliveryOrder,
  hasAnySizzlingSlot,
  HAWAWSHI_COST,
  HAWAWSHI_PRICE,
  HAWAWSHI_SIDE_SECONDS,
  isSlotBurnWarning,
  isStationAllowedDuringTutorial,
  MAX_CLASSIC_DAY_DURATION_SECONDS,
  MAX_REPUTATION_HEARTS,
  MAX_TOTAL_STARS,
  MENU_CONFIG,
  MINT_TEA_COST,
  packDeliveryItem,
  payTaxCollector,
  PICKLES_PRICE,
  POUR_GREEN_MIN,
  POWER_OUTAGE_DURATION,
  purchaseMenuItem,
  purchaseOrEquipTheme,
  purchaseSpecialUpgrade,
  purchaseVenueUpgrade,
  RAID_FINE,
  releaseDrinkPour,
  RUSH_HOUR_TRIGGER_SECONDS,
  RUSHED_SPEED_TIP,
  sealDeliveryBag,
  serveCustomer,
  setGameWeather,
  SILENT_HUSTLER_COST,
  skipTutorial,
  sliceHawawshi,
  SPICE_TIP,
  startDrinkPour,
  startSeasoningShake,
  stepDrinkPour,
  stepGameSimulation,
  stirGriddleSlot,
  WEATHER_CYCLE_SECONDS,
  swatFly,
  swipeCoolerDoor,
  tapChiliJar,
  tapGasCylinder,
  tapGriddleSlot,
  tapHawawshiStack,
  tapMintBowl,
  tapPickleBags,
  tapPicklesTub,
  tapSpices,
  tapSugarcaneTap,
  tapTahinaBottle,
  tapTeaCups,
  tapTrash,
  tapVeggie,
  tiePickleBag,
  toggleRivalDiscount,
  treatTaxCollector,
  useAzizaStick,
  usePyrosolSpray,
  VENUE_UPGRADES,
} from './rules';
import {
  claimAchievementReward,
  getEgyptianStreetRank,
  getUnclaimedAchievements,
} from './achievements';
import {
  COMMUNITY_CONTRIBUTORS,
  CREATOR_INSTAGRAM_HANDLE,
  DEFAULT_COMMUNITY_TOGGLES,
  getInstagramUrl,
} from './community';
import {
  EGYPTIAN_DIALOGUE_BANK,
  getCustomerVoicePitch,
  pickNonRepeatingDialogue,
  TOTAL_DIALOGUE_LINE_COUNT,
} from './dialogue';
import fs from 'node:fs';
import path from 'node:path';
import { OFFLINE_ASSETS, OFFLINE_ASSET_BY_ID, OFFLINE_CACHE_NAME } from '../config/assets';
import { createDefaultProgress, MAX_DAYS } from './storage';
import { FINO_CAVITY_FILLING_OFFSET, FINO_GLB_URL, FINO_TARGET_LENGTH } from './scene/finoLoader';
import { trimPngTrailingPadding, uint8ArrayToDataUrl } from './scene/glbLoaderUtils';
import {
  STREET_PEDESTRIAN_GROUND_Y,
  TUKTUK_LANE1_GROUND_Y,
  TUKTUK_LANE2_GROUND_Y,
  TUKTUK_PARKED_GROUND_Y,
} from './scene/tuktukLoader';
import { MAX_STREET_PEDESTRIANS } from './scene/venues';
import {
  DEFAULT_SETTINGS,
  getRendererPerformanceProfile,
  loadSettings,
  parseCommunityToggles,
  parseOrientationPreference,
  resolveEffectiveLandscape,
  resolveOrientationStage,
  resolveStoryIsPortrait,
} from './settings';
import type { PlayerProgress } from './types';
import {
  computeCameraRigSolution,
  mapClientToStageNdc,
  mapScreenDeltaToStageDelta,
} from './viewport';

function makeSeededRng(seed = 7): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

test('realistic Egyptian prices match specification across bread types, items, and +5 EGP pickles', () => {
  assert.equal(getOrderPrice('kebda', 'fino'), 10);
  assert.equal(getOrderPrice('kebda', 'baladi'), 15);
  assert.equal(getOrderPrice('kebda', 'baladi', true), 15 + PICKLES_PRICE);
  assert.equal(getOrderPrice('sogoq', 'fino'), 10);
  assert.equal(getOrderPrice('kofta', 'baladi'), 15);
  assert.equal(getOrderPrice('fries', 'fino'), 10);
  assert.equal(getOrderPrice('fries', 'baladi'), 10);
  assert.equal(getOrderPrice('smoked_sogoq', 'fino'), 15);
  assert.equal(getOrderPrice('smoked_sogoq', 'baladi'), 20);
  assert.equal(getOrderPrice('kebda_radda', 'fino'), 15);
  assert.equal(getOrderPrice('kebda_radda', 'baladi'), 20);
  assert.equal(getOrderPrice('kebd_qawanes', 'baladi'), 20);
  assert.equal(getOrderPrice('burger', 'kaiser'), 20);
  assert.equal(getOrderPrice('burger', 'kaiser', true), 25);
});

test('2-scoop filling + interactive tahina drawing + visible customer queue advance', () => {
  const rng = makeSeededRng(42);
  const progress = { ...createDefaultProgress(), tutorialCompleted: true, refillHintCompleted: true };
  // Day 9+ has a full 4-customer busy queue immediately
  const state = createGameState('playing', progress, 9, 90, rng);

  assert.equal(state.queue.length, 4);
  state.queue[0].status = 'waiting';
  state.queue[0].order = { item: 'kebda', bread: 'baladi', wantsTahina: true, wantsPickles: false };

  grabBread(state, 'baladi');
  const s1 = tapGriddleSlot(state, 'kebda');
  assert.equal(s1[0].type, 'scoop_meat');
  assert.equal(state.sandwich.scoops, 1);

  const earlyServe = serveCustomer(state, rng);
  assert.equal(earlyServe[0].type, 'hint');

  const s2 = tapGriddleSlot(state, 'kebda');
  assert.equal(s2[0].type, 'scoop_complete');
  assert.equal(state.sandwich.scoops, 2);

  const tStart = tapTahinaBottle(state);
  assert.equal(tStart[0].type, 'tahina_mode_start');
  assert.equal(state.sandwich.tahinaDrawing, true);

  advanceTahinaDraw(state, 0.55);
  assert.equal(state.sandwich.hasTahina, false);
  const tDone = advanceTahinaDraw(state, 0.55);
  assert.equal(tDone[0].type, 'tahina_complete');
  assert.equal(state.sandwich.hasTahina, true);

  const prevFrontId = state.queue[0].id;
  const served = serveCustomer(state, rng);
  assert.equal(served[0].type, 'serve_perfect');
  assert.ok((served[0].amount ?? 0) >= 15);
  assert.equal(state.queue.length, 3);
  assert.notEqual(state.queue[0].id, prevFrontId);
  assert.ok(state.customerSpawnTimer > 0);
});

test('pickles bagging workflow (open bag -> scoop pickles -> tie -> deliver) awards +5 EGP', () => {
  const rng = makeSeededRng(99);
  const progress = createDefaultProgress();
  const state = createGameState('playing', progress, 1, 90, rng);
  state.queue[0].status = 'waiting';
  state.queue[0].order = { item: 'sogoq', bread: 'fino', wantsTahina: false, wantsPickles: true };
  const frontId = state.queue[0].id;

  // Deliver matching sandwich first -> customer stays waiting for pickles with sandwichDelivered = true
  grabBread(state, 'fino');
  tapGriddleSlot(state, 'sogoq');
  tapGriddleSlot(state, 'sogoq');
  const partEv = serveCustomer(state, rng);
  assert.equal(partEv[0].type, 'deliver_part');
  assert.equal(partEv[0].part, 'sandwich');
  assert.equal(state.queue[0].id, frontId);
  assert.equal(state.queue[0].sandwichDelivered, true);
  assert.equal(state.queue[0].picklesDelivered, false);

  // Bagging sequence: Open Bag -> Scoop Tub -> Tie Bag
  assert.equal(tapPicklesTub(state)[0].type, 'hint'); // must open bag first
  assert.equal(tapPickleBags(state)[0].type, 'pickle_bag_open');
  assert.equal(state.pickleBag, 'open');

  assert.equal(tapPicklesTub(state)[0].type, 'pickle_scoop');
  assert.equal(state.pickleBag, 'filled');

  assert.equal(tiePickleBag(state)[0].type, 'pickle_tie');
  assert.equal(state.pickleBag, 'tied');

  // Hand over tied pickles bag -> completes order with Fino Sogoq (10) + Pickles (5) + speedTip (2) = 17 EGP!
  const doneEv = serveCustomer(state, rng);
  assert.equal(doneEv[0].type, 'serve_perfect');
  assert.ok((doneEv[0].amount ?? 0) >= 15);
  assert.equal(state.pickleBag, 'none');
  // On Day 1, serving the single customer clears the counter and schedules the next arrival after a calm pause
  assert.equal(state.queue.length, 0);
  assert.ok(state.customerSpawnTimer > 0);
});

test('burger assembly requires Kaiser bun, 1 patty scoop, lettuce, and tomato', () => {
  const rng = makeSeededRng(11);
  const progress = {
    ...createDefaultProgress(),
    unlockedItems: ['kebda', 'sogoq', 'kofta', 'kalawi', 'burger'] as ReturnType<typeof createDefaultProgress>['unlockedItems'],
  };
  const state = createGameState('playing', progress, 5, 90, rng);
  state.queue[0].status = 'waiting';
  state.queue[0].order = { item: 'burger', bread: 'kaiser', wantsTahina: false, wantsPickles: false };

  grabBread(state, 'kaiser');
  const scoop = tapGriddleSlot(state, 'burger');
  assert.equal(scoop[0].type, 'scoop_complete');
  assert.equal(serveCustomer(state, rng)[0].type, 'hint');

  tapVeggie(state, 'lettuce');
  assert.equal(serveCustomer(state, rng)[0].type, 'hint');

  tapVeggie(state, 'tomato');
  const served = serveCustomer(state, rng);
  assert.equal(served[0].type, 'serve_perfect');
  assert.ok((served[0].amount ?? 0) >= 20);
});

test('100-day targets, star thresholds, shop purchases, faster cooking, and Tier 3 waiter tips', () => {
  assert.equal(getDailyTarget(1), 200);
  assert.ok(getDailyTarget(60) > getDailyTarget(30));
  assert.ok(getDailyTarget(100) > getDailyTarget(60));

  assert.equal(computeDayStars(320, 200), 3); // 160%+ -> 3 stars
  assert.equal(computeDayStars(260, 200), 2); // 130%+ -> 2 stars
  assert.equal(computeDayStars(200, 200), 1); // 100%+ -> 1 star
  assert.equal(computeDayStars(199, 200), 0); // <100% -> 0 stars (failed)

  let prog = createDefaultProgress();
  prog.totalMoney = 40000;
  prog = purchaseVenueUpgrade(prog, 1).progress;
  prog = purchaseVenueUpgrade(prog, 2).progress;
  prog = purchaseVenueUpgrade(prog, 3).progress;
  assert.equal(prog.venueTier, 3);
  assert.ok(getCookDuration(3) < getCookDuration(0));

  const buyBurger = purchaseMenuItem(prog, 'burger');
  assert.equal(buyBurger.ok, true);
  prog = buyBurger.progress;

  const state = createGameState('playing', prog, 10, 90, makeSeededRng(5));
  let tipEarned = false;
  for (let i = 0; i < 300; i += 1) {
    const evs = stepGameSimulation(state, 0.05, makeSeededRng(5 + i));
    if (evs.some((e) => e.type === 'waiter_tip')) tipEarned = true;
  }
  assert.equal(tipEarned, true);

  const nextProg = applyDayCompletionToProgress(prog, {
    day: 1,
    dayEarnings: 220,
    targetEarnings: 200,
    stars: 3,
    passed: true,
    servedCount: 15,
    perfectCount: 15,
    wrongCount: 0,
    missedCount: 0,
    bestCombo: 5,
    waiterTips: 20,
  });
  assert.equal(nextProg.dayStars[1], 3);
  assert.equal(nextProg.currentDay, 2);
});

test('refill cooking flow works with empty -> raw -> spices -> ready', () => {
  const state = createGameState('playing', createDefaultProgress(), 1, 90, makeSeededRng(1));
  state.griddle.kebda.stock = 0;
  state.griddle.kebda.phase = 'empty';

  assert.equal(tapGriddleSlot(state, 'kebda')[0].type, 'drop_raw');
  assert.equal(state.griddle.kebda.phase, 'raw');
  assert.equal(tapSpices(state)[0].type, 'sprinkle_spices');
  assert.equal(state.griddle.kebda.phase, 'cooking');

  for (let i = 0; i < 80; i += 1) {
    stepGameSimulation(state, 0.05, makeSeededRng(1));
  }
  assert.equal(state.griddle.kebda.phase, 'ready');
  assert.equal(state.griddle.kebda.stock, 4);
  assert.equal(state.refillHintCompleted, true);
  assert.equal(state.refillHintItem, null);
});

test('Day 1 tutorial scripts Baladi Kebda + Tahina + Pickles, freezes timer & patience, gates taps, and completes cleanly', () => {
  const rng = makeSeededRng(77);
  const fresh = createDefaultProgress();
  assert.equal(fresh.tutorialCompleted, false);

  const state = createGameState('playing', fresh, 1, 90, rng);
  assert.equal(state.tutorialStep, 'grab_baladi');
  assert.deepEqual(state.queue[0].order, {
    item: 'kebda',
    bread: 'baladi',
    wantsTahina: true,
    wantsPickles: true,
  });

  // Timer & patience MUST stay frozen while tutorial is active
  stepGameSimulation(state, 0.05, rng);
  stepGameSimulation(state, 0.05, rng);
  assert.equal(state.timeRemaining, 90);
  assert.equal(state.queue[0].patience, 1);

  // Accidental taps on unrelated items are blocked during tutorial
  assert.equal(isStationAllowedDuringTutorial(state, 'bread_fino'), false);
  assert.equal(isStationAllowedDuringTutorial(state, 'sogoq'), false);
  assert.equal(isStationAllowedDuringTutorial(state, 'bread_baladi'), true);

  // Step 1: Grab Baladi bread
  grabBread(state, 'baladi');
  assert.equal(state.tutorialStep, 'scoop_kebda');
  assert.equal(isStationAllowedDuringTutorial(state, 'kebda'), true);
  assert.equal(isStationAllowedDuringTutorial(state, 'sogoq'), false);

  // Step 2: 2 scoops of Kebda
  tapGriddleSlot(state, 'kebda');
  assert.equal(state.tutorialStep, 'scoop_kebda');
  tapGriddleSlot(state, 'kebda');
  assert.equal(state.tutorialStep, 'tap_tahina');

  // Step 3: Tap Tahina bottle -> Draw Tahina
  tapTahinaBottle(state);
  assert.equal(state.tutorialStep, 'draw_tahina');
  advanceTahinaDraw(state, 0.55);
  assert.equal(state.tutorialStep, 'draw_tahina');
  advanceTahinaDraw(state, 0.55);
  assert.equal(state.tutorialStep, 'serve_sandwich');

  // Step 4: Serve Sandwich to customer -> transitions to pickles bagging
  const partEv = serveCustomer(state, rng);
  assert.equal(partEv[0].type, 'deliver_part');
  assert.equal(state.queue[0].sandwichDelivered, true);
  assert.equal(state.tutorialStep, 'tap_pickle_bags');

  // Step 5: Pickles bags -> Pickles tub -> Tie -> Serve Pickles -> Tutorial Complete!
  tapPickleBags(state);
  assert.equal(state.tutorialStep, 'tap_pickles_tub');
  tapPicklesTub(state);
  tiePickleBag(state);
  assert.equal(state.tutorialStep, 'serve_pickles');

  const doneEv = serveCustomer(state, rng);
  assert.equal(doneEv.some((e) => e.type === 'serve_perfect'), true);
  assert.equal(doneEv.some((e) => e.type === 'tutorial_complete'), true);
  assert.equal(state.tutorialStep, 'none');

  // Timer now ticks normally!
  stepGameSimulation(state, 0.05, rng);
  assert.ok(state.timeRemaining < 90);
});

test('skipTutorial ends tutorial immediately and completed flag prevents repeat on future runs', () => {
  const rng = makeSeededRng(19);
  const state = createGameState('playing', createDefaultProgress(), 1, 90, rng);
  assert.equal(state.tutorialStep, 'grab_baladi');

  const evs = skipTutorial(state);
  assert.equal(evs[0].type, 'tutorial_complete');
  assert.equal(state.tutorialStep, 'none');
  stepGameSimulation(state, 0.05, rng);
  assert.ok(state.timeRemaining < 90);

  // Returning player with tutorialCompleted = true skips tutorial automatically
  const returning = { ...createDefaultProgress(), tutorialCompleted: true };
  const state2 = createGameState('playing', returning, 1, 90, rng);
  assert.equal(state2.tutorialStep, 'none');
});

test('first-time empty griddle slot triggers non-blocking refill hint once and clears permanently after spices', () => {
  const rng = makeSeededRng(33);
  const progress = { ...createDefaultProgress(), tutorialCompleted: true, refillHintCompleted: false };
  const state = createGameState('playing', progress, 1, 90, rng);
  state.queue[0].status = 'waiting';
  state.griddle.kebda.stock = 1;

  // Taking the last serving empties kebda & activates refillHintItem
  grabBread(state, 'baladi');
  tapGriddleSlot(state, 'kebda');
  assert.equal(state.griddle.kebda.phase, 'empty');
  assert.equal(state.refillHintItem, 'kebda');
  assert.equal(state.refillHintCompleted, false);

  // Customer patience pauses gently while first-time refill hint is shown
  const beforePatience = state.queue[0].patience;
  stepGameSimulation(state, 0.05, rng);
  assert.equal(state.queue[0].patience, beforePatience);

  // Tap empty slot (raw) -> tap spices -> hint clears permanently!
  tapGriddleSlot(state, 'kebda');
  assert.equal(state.griddle.kebda.phase, 'raw');
  tapSpices(state);
  assert.equal(state.refillHintItem, null);
  assert.equal(state.refillHintCompleted, true);

  // Second empty slot later does NOT re-trigger the first-time hint
  state.griddle.sogoq.stock = 1;
  state.sandwich = { ...createEmptySandwich(), bread: 'fino' };
  tapGriddleSlot(state, 'sogoq');
  assert.equal(state.griddle.sogoq.phase, 'empty');
  assert.equal(state.refillHintItem, null);
});

test('replaying earlier days keeps highestUnlockedDay, saves best stars, awards money, and skips tutorial', () => {
  const rng = makeSeededRng(55);
  let progress: PlayerProgress = {
    ...createDefaultProgress(),
    totalMoney: 300,
    currentDay: 5,
    highestUnlockedDay: 5,
    dayStars: { 1: 3, 2: 1, 3: 2, 4: 1 },
    tutorialCompleted: true,
    refillHintCompleted: true,
  };

  assert.equal(getTotalEarnedStars(progress), 7);

  // Replaying Day 1 must NOT re-trigger tutorial
  const replayDay1State = createGameState('playing', progress, 1, 90, rng);
  assert.equal(replayDay1State.day, 1);
  assert.equal(replayDay1State.tutorialStep, 'none');

  // Finish replayed Day 1 with lower stars (1 star vs old 3 stars) -> keeps 3 stars, keeps highestUnlockedDay = 5, adds money!
  progress = applyDayCompletionToProgress(progress, {
    day: 1,
    dayEarnings: 210,
    targetEarnings: 200,
    stars: 1,
    passed: true,
    servedCount: 10,
    perfectCount: 10,
    wrongCount: 0,
    missedCount: 0,
    bestCombo: 5,
    waiterTips: 0,
  });
  assert.equal(progress.highestUnlockedDay, 5);
  assert.equal(progress.currentDay, 5);
  assert.equal(progress.dayStars[1], 3);
  assert.equal(progress.totalMoney, 510);

  // Replay Day 2 and improve from 1 star -> 3 stars -> upgrades saved star rating to 3!
  progress = applyDayCompletionToProgress(progress, {
    day: 2,
    dayEarnings: 420,
    targetEarnings: 240,
    stars: 3,
    passed: true,
    servedCount: 16,
    perfectCount: 16,
    wrongCount: 0,
    missedCount: 0,
    bestCombo: 9,
    waiterTips: 0,
  });
  assert.equal(progress.highestUnlockedDay, 5);
  assert.equal(progress.currentDay, 5);
  assert.equal(progress.dayStars[2], 3);
  assert.equal(progress.totalMoney, 930);
  assert.equal(getTotalEarnedStars(progress), 9);
});

test('Reputation System: 3 hearts drop on customer timeouts and trigger instant fail at 0/3', () => {
  const rng = makeSeededRng(101);
  const progress = { ...createDefaultProgress(), tutorialCompleted: true, refillHintCompleted: true };
  // Day 6 starts with a 3-customer queue ready to test 3 consecutive timeouts
  const state = createGameState('playing', progress, 6, 90, rng);

  assert.equal(state.hearts, MAX_REPUTATION_HEARTS);
  assert.equal(state.maxHearts, 3);

  // Trigger 3 consecutive customer timeouts regardless of remaining time
  for (let lost = 1; lost <= 3; lost += 1) {
    state.queue[0].status = 'waiting';
    state.queue[0].patience = 0.001;
    const evs = stepGameSimulation(state, 0.05, rng);
    assert.equal(evs.some((e) => e.type === 'customer_timeout'), true);
    assert.equal(evs.some((e) => e.type === 'heart_lost'), true);
    assert.equal(state.hearts, 3 - lost);
    if (lost < 3) {
      assert.equal(state.phase, 'playing');
    } else {
      assert.equal(evs.some((e) => e.type === 'reputation_fail'), true);
      assert.equal(state.phase, 'day_end');
      assert.ok(state.summary);
      assert.equal(state.summary.failedByReputation, true);
      assert.equal(state.summary.passed, false);
      assert.equal(state.summary.stars, 0);
      assert.ok(state.timeRemaining > 80);
    }
  }
});

test('Griddle Burning & Stirring: disabled Day 1, tightens Day 2->100 (60s->24s), warns at <=5s, stirs to reset, burns at 0 and discards', () => {
  assert.equal(getBurnDuration(1), 0);
  assert.equal(getBurnDuration(2), 60);
  assert.ok(getBurnDuration(60) < getBurnDuration(2));
  assert.equal(getBurnDuration(100), 24);

  const rng = makeSeededRng(202);
  const progress = { ...createDefaultProgress(), tutorialCompleted: true, refillHintCompleted: true };

  // Day 1 never burns
  const day1 = createGameState('playing', progress, 1, 90, rng);
  assert.equal(day1.griddle.kebda.burnDuration, 0);
  assert.equal(isSlotBurnWarning(day1.griddle.kebda), false);

  // Day 2 activates 60s burn timer
  const state = createGameState('playing', progress, 2, 90, rng);
  assert.equal(state.griddle.kebda.burnDuration, 60);

  // Move kebda close to warning threshold (5s)
  state.griddle.kebda.burnTimer = BURN_WARNING_SECONDS + 0.02;
  const warnEvs = stepGameSimulation(state, 0.05, rng);
  assert.equal(warnEvs.some((e) => e.type === 'slot_burn_warning' && e.item === 'kebda'), true);
  assert.equal(isSlotBurnWarning(state.griddle.kebda), true);

  // Tapping slot with empty hands stirs meat and resets burn timer
  const stirEvs = tapGriddleSlot(state, 'kebda');
  assert.equal(stirEvs[0].type, 'stir_meat');
  assert.equal(state.griddle.kebda.burnTimer, 60);
  assert.equal(isSlotBurnWarning(state.griddle.kebda), false);

  // Explicit stirGriddleSlot also resets
  state.griddle.sogoq.burnTimer = 2.0;
  state.griddle.sogoq.burnWarned = true;
  assert.equal(stirGriddleSlot(state, 'sogoq')[0].type, 'stir_meat');
  assert.equal(state.griddle.sogoq.burnTimer, 60);

  // Letting timer reach 0 chars meat -> burnt state cannot be served, tapping discards to empty
  state.griddle.kebda.burnTimer = 0.02;
  const burnEvs = stepGameSimulation(state, 0.05, rng);
  assert.equal(burnEvs.some((e) => e.type === 'slot_burnt' && e.item === 'kebda'), true);
  assert.equal(state.griddle.kebda.phase, 'burnt');

  // Even holding bread, tapping burnt slot discards it instead of scooping
  grabBread(state, 'baladi');
  const discardEvs = tapGriddleSlot(state, 'kebda');
  assert.equal(discardEvs[0].type, 'discard_burnt');
  assert.equal(state.griddle.kebda.phase, 'empty');
  assert.equal(state.griddle.kebda.stock, 0);
  assert.equal(state.sandwich.item, null);
});

test('Multi-Sandwich Orders (Day 4+): tracks per-item checkmarks and pays combined total when all items delivered', () => {
  const rng = makeSeededRng(303);
  const progress = { ...createDefaultProgress(), tutorialCompleted: true, refillHintCompleted: true };
  const state = createGameState('playing', progress, 6, 90, rng);
  const front = state.queue[0];
  front.status = 'waiting';
  front.customerType = 'normal';
  front.order = {
    item: 'kebda',
    bread: 'baladi',
    wantsTahina: true,
    wantsPickles: true,
    sandwiches: [
      { id: 's1', item: 'kebda', bread: 'baladi', wantsTahina: true, delivered: false },
      { id: 's2', item: 'sogoq', bread: 'fino', wantsTahina: false, delivered: false },
    ],
  };
  const frontId = front.id;
  // Total base price: Baladi Kebda (15) + Fino Sogoq (10) + Pickles (5) = 30 EGP
  assert.equal(getCustomerTotalOrderPrice(front.order), 30);

  // Deliver second sandwich FIRST (out-of-order delivery should match cleanly!)
  grabBread(state, 'fino');
  tapGriddleSlot(state, 'sogoq');
  tapGriddleSlot(state, 'sogoq');
  const ev1 = serveCustomer(state, rng);
  assert.equal(ev1[0].type, 'deliver_part');
  assert.equal(state.queue[0].id, frontId);
  assert.equal(front.order.sandwiches?.[0].delivered, false);
  assert.equal(front.order.sandwiches?.[1].delivered, true);

  // Deliver first sandwich (Baladi Kebda + Tahina)
  grabBread(state, 'baladi');
  tapGriddleSlot(state, 'kebda');
  tapGriddleSlot(state, 'kebda');
  tapTahinaBottle(state);
  advanceTahinaDraw(state, 1.0);
  const ev2 = serveCustomer(state, rng);
  assert.equal(ev2[0].type, 'deliver_part');
  assert.equal(state.queue[0].id, frontId);
  assert.equal(front.order.sandwiches?.[0].delivered, true);
  assert.equal(front.sandwichDelivered, true);

  // Deliver Pickles to complete full multi-item order
  tapPickleBags(state);
  tapPicklesTub(state);
  tiePickleBag(state);
  const ev3 = serveCustomer(state, rng);
  assert.equal(ev3[0].type, 'serve_perfect');
  assert.ok((ev3[0].amount ?? 0) >= 30);
  assert.notEqual(state.queue[0].id, frontId);
});

test('Special Customers: Rushed (+10 speed tip & 2x drain), Food Blogger (15s x2 hype or -1 heart), Picky (strict rejection -1 heart)', () => {
  const rng = makeSeededRng(404);
  const progress = { ...createDefaultProgress(), tutorialCompleted: true, refillHintCompleted: true };
  const state = createGameState('playing', progress, 8, 90, rng);

  // 1) Rushed customer: drains 2x faster, grants +10 EGP speed tip if patience >= 0.5
  const rushed = generateCustomer(10, 0, 8, progress.unlockedItems, rng, undefined, undefined, 'rushed');
  rushed.status = 'waiting';
  rushed.order = { item: 'kebda', bread: 'baladi', wantsTahina: false, wantsPickles: false };
  state.queue[0] = rushed;

  const pBefore = rushed.patience;
  stepGameSimulation(state, 0.05, rng);
  const rushedDelta = pBefore - rushed.patience;
  assert.ok(Math.abs(rushedDelta - (0.05 * 2) / rushed.patienceDuration) < 1e-6);

  grabBread(state, 'baladi');
  tapGriddleSlot(state, 'kebda');
  tapGriddleSlot(state, 'kebda');
  const rushedServe = serveCustomer(state, rng);
  assert.equal(rushedServe[0].type, 'serve_perfect');
  assert.equal(rushedServe[0].speedBonus, RUSHED_SPEED_TIP);
  assert.equal(rushedServe[0].amount, 15 + RUSHED_SPEED_TIP);

  // 2) Food Blogger: success activates 15s x2 hype buff and doubles next customer's payout!
  const blogger = generateCustomer(11, 0, 8, progress.unlockedItems, rng, undefined, undefined, 'blogger');
  blogger.status = 'waiting';
  blogger.order = { item: 'sogoq', bread: 'fino', wantsTahina: false, wantsPickles: false };
  state.queue[0] = blogger;

  grabBread(state, 'fino');
  tapGriddleSlot(state, 'sogoq');
  tapGriddleSlot(state, 'sogoq');
  const blogServe = serveCustomer(state, rng);
  assert.equal(blogServe.some((e) => e.type === 'blogger_hype'), true);
  assert.equal(state.hypeTimer, BLOGGER_HYPE_DURATION);

  // Next normal customer receives x2 payout while hypeTimer > 0
  state.queue[0].status = 'waiting';
  state.queue[0].customerType = 'normal';
  state.queue[0].patience = 0.2; // stays below 0.6 even after +0.25 delivery boost; combo = 3 -> +2 comboTip -> (10 + 2) * 2 = 24
  state.queue[0].order = { item: 'sogoq', bread: 'fino', wantsTahina: false, wantsPickles: false };
  grabBread(state, 'fino');
  tapGriddleSlot(state, 'sogoq');
  tapGriddleSlot(state, 'sogoq');
  const hypedServe = serveCustomer(state, rng);
  assert.equal(hypedServe[0].hypeMultiplied, true);
  assert.equal(hypedServe[0].amount, (10 + 2) * 2);

  // 3) Picky Customer: always generates >=2 sandwiches; handing 1 wrong item rejects order & costs 1 heart
  const picky = generateCustomer(12, 0, 8, progress.unlockedItems, rng, undefined, undefined, 'picky');
  assert.ok((picky.order.sandwiches?.length ?? 1) >= 2);
  picky.status = 'waiting';
  picky.order = {
    item: 'kebda',
    bread: 'baladi',
    wantsTahina: true,
    wantsPickles: false,
    sandwiches: [
      { id: 's1', item: 'kebda', bread: 'baladi', wantsTahina: true, delivered: false },
      { id: 's2', item: 'kofta', bread: 'fino', wantsTahina: false, delivered: false },
    ],
  };
  state.queue[0] = picky;
  const heartsBefore = state.hearts;

  // Hand wrong sandwich (missing tahina) -> instant rejection + 0 pay + -1 heart
  grabBread(state, 'baladi');
  tapGriddleSlot(state, 'kebda');
  tapGriddleSlot(state, 'kebda');
  const pickyWrong = serveCustomer(state, rng);
  assert.equal(pickyWrong[0].type, 'serve_wrong');
  assert.equal(pickyWrong[0].amount, 0);
  assert.equal(pickyWrong.some((e) => e.type === 'heart_lost'), true);
  assert.equal(state.hearts, heartsBefore - 1);

  // Blogger wrong order also costs 1 heart
  const blogger2 = generateCustomer(13, 0, 8, progress.unlockedItems, rng, undefined, undefined, 'blogger');
  blogger2.status = 'waiting';
  blogger2.order = { item: 'kofta', bread: 'baladi', wantsTahina: true, wantsPickles: false };
  state.queue[0] = blogger2;
  grabBread(state, 'fino');
  tapGriddleSlot(state, 'sogoq');
  tapGriddleSlot(state, 'sogoq');
  const blogWrong = serveCustomer(state, rng);
  assert.equal(blogWrong.some((e) => e.type === 'heart_lost'), true);
  assert.equal(state.hearts, heartsBefore - 2);
});

test('Random Street Events: Gas Cylinder Outage (3 taps to swap), Rush Hour (final 25s), and Power Outage (10s)', () => {
  const rng = makeSeededRng(505);
  const progress = { ...createDefaultProgress(), tutorialCompleted: true, refillHintCompleted: true };
  const state = createGameState('playing', progress, 8, 90, rng);

  // Schedule deterministic events for verification
  state.scheduledEvents = [
    { kind: 'gas_out', triggerAtRemaining: 80, triggered: false },
    { kind: 'power_outage', triggerAtRemaining: 50, triggered: false },
  ];

  // 1) Trigger Gas Cylinder Outage at remaining <= 80s
  state.timeRemaining = 80.02;
  state.griddle.kebda.phase = 'cooking';
  state.griddle.kebda.cookProgress = 0.4;
  state.griddle.sogoq.burnTimer = 10;

  const gasTriggerEvs = stepGameSimulation(state, 0.05, rng);
  assert.equal(gasTriggerEvs.some((e) => e.type === 'gas_out'), true);
  assert.equal(state.gasOut, true);
  assert.equal(state.gasTapsRemaining, GAS_TAPS_REQUIRED);
  assert.equal(hasAnySizzlingSlot(state), false);

  // Cooking and burning MUST pause while gas is out
  stepGameSimulation(state, 0.05, rng);
  assert.equal(state.griddle.kebda.cookProgress, 0.4);
  assert.equal(state.griddle.sogoq.burnTimer, 10);

  // 3 rapid taps swap the gas cylinder and reignite the griddle
  assert.equal(tapGasCylinder(state)[0].type, 'gas_tap');
  assert.equal(state.gasTapsRemaining, 2);
  assert.equal(tapGasCylinder(state)[0].type, 'gas_tap');
  assert.equal(state.gasTapsRemaining, 1);
  assert.equal(tapGasCylinder(state)[0].type, 'gas_fixed');
  assert.equal(state.gasOut, false);
  assert.equal(hasAnySizzlingSlot(state), true);

  // 2) Trigger Power Outage at remaining <= 50s -> lasts 10s then emits power_outage_end
  state.timeRemaining = 50.02;
  const powerEvs = stepGameSimulation(state, 0.05, rng);
  assert.equal(powerEvs.some((e) => e.type === 'power_outage_start'), true);
  assert.equal(state.powerOutageTimer, POWER_OUTAGE_DURATION);

  state.powerOutageTimer = 0.02;
  const powerEndEvs = stepGameSimulation(state, 0.05, rng);
  assert.equal(powerEndEvs.some((e) => e.type === 'power_outage_end'), true);
  assert.equal(state.powerOutageTimer, 0);

  // 3) Rush Hour triggers automatically in final 25 seconds on Day 3+ and boosts patience drain by 1.25x
  state.timeRemaining = RUSH_HOUR_TRIGGER_SECONDS + 0.02;
  const rushEvs = stepGameSimulation(state, 0.05, rng);
  assert.equal(rushEvs.some((e) => e.type === 'rush_hour_start'), true);
  assert.equal(state.rushHourActive, true);

  state.queue[0].status = 'waiting';
  state.queue[0].customerType = 'normal';
  const pBeforeRush = state.queue[0].patience;
  stepGameSimulation(state, 0.05, rng);
  const rushDrain = pBeforeRush - state.queue[0].patience;
  assert.ok(Math.abs(rushDrain - (0.05 * 1.25) / state.queue[0].patienceDuration) < 1e-6);
});

test('Drinks Cooler (sliding door, Pepsi cap flick, live Sugarcane pour green-zone & overflow) + Egyptian Mint Tea', () => {
  const rng = makeSeededRng(601);
  let prog = createDefaultProgress();
  prog.venueTier = 3; // Modern Restaurant unlocks both Tier 2 drinks cooler & Tier 3 mint tea
  prog.totalMoney = 10000;
  prog = purchaseSpecialUpgrade(prog, 'drinks_cooler').progress;
  prog = purchaseSpecialUpgrade(prog, 'mint_tea').progress;
  assert.equal(prog.drinksCoolerUnlocked, true);
  assert.equal(prog.mintTeaUnlocked, true);

  const state = createGameState('playing', { ...prog, tutorialCompleted: true }, 3, 90, rng);

  // Must swipe cooler door open before grabbing Pepsi
  assert.equal(grabCoolerDrink(state, 'pepsi')[0].type, 'hint');
  assert.equal(swipeCoolerDoor(state)[0].type, 'cooler_open');
  assert.ok(state.coolerDoorTimer > 0);

  // Grab Pepsi -> not ready until cap is flicked upward
  assert.equal(grabCoolerDrink(state, 'pepsi')[0].type, 'grab_drink');
  assert.equal(state.drinkPrep.readyToServe, false);
  assert.equal(flickPepsiCap(state)[0].type, 'pepsi_uncap');
  assert.equal(state.drinkPrep.pepsiUncapped, true);
  assert.equal(state.drinkPrep.readyToServe, true);

  // Clear drink & test Sugarcane Juice pouring: underfill -> perfect green zone -> overflow
  state.drinkPrep.activeDrink = null;
  state.drinkPrep.readyToServe = false;
  assert.equal(tapSugarcaneTap(state)[0].type, 'grab_drink');
  assert.equal(startDrinkPour(state)[0].type, 'pour_start');
  stepDrinkPour(state, 0.5); // underfilled (< 0.65)
  assert.equal(releaseDrinkPour(state)[0].type, 'hint');
  assert.equal(state.drinkPrep.readyToServe, false);

  startDrinkPour(state);
  stepDrinkPour(state, 0.9); // reaches green zone (0.65..0.90)
  const perfectPour = releaseDrinkPour(state);
  assert.equal(perfectPour[0].type, 'pour_complete');
  assert.equal(perfectPour[0].perfectSugarcane, true);
  assert.equal(state.drinkPrep.readyToServe, true);

  // Test overflow reset
  state.drinkPrep.activeDrink = null;
  state.drinkPrep.cupPlaced = false;
  state.drinkPrep.readyToServe = false;
  tapSugarcaneTap(state);
  startDrinkPour(state);
  const overflowEvs = stepDrinkPour(state, 2.5);
  assert.equal(overflowEvs[0].type, 'pour_overflow');
  assert.equal(state.drinkPrep.activeDrink, null);

  // Test Egyptian Mint Tea: tap cup -> pour -> tap mint bowl -> ready
  assert.equal(tapTeaCups(state)[0].type, 'grab_drink');
  startDrinkPour(state);
  stepDrinkPour(state, 1.3);
  assert.ok(state.drinkPrep.pourProgress >= POUR_GREEN_MIN);
  const teaPoured = releaseDrinkPour(state);
  assert.equal(teaPoured[0].type, 'pour_complete');
  assert.equal(state.drinkPrep.readyToServe, false);
  const mintEv = tapMintBowl(state);
  assert.equal(mintEv[0].type, 'mint_added');
  assert.equal(state.drinkPrep.teaHasMint, true);
  assert.equal(state.drinkPrep.readyToServe, true);
});

test('Extra Spicy Chili (+5 tip & reaction), Shake-to-Season, Hawawshi 3-step & Fever Mode', () => {
  const rng = makeSeededRng(702);
  let prog = createDefaultProgress();
  prog.venueTier = 2; // Small Shop unlocks Hawawshi
  prog.totalMoney = 6000;
  prog = purchaseSpecialUpgrade(prog, 'hawawshi').progress;
  const state = createGameState('playing', { ...prog, tutorialCompleted: true }, 4, 90, rng);
  state.queue[0].status = 'waiting';
  state.queue[0].customerType = 'normal';
  state.queue[0].order = {
    item: 'kebda',
    bread: 'baladi',
    wantsTahina: false,
    wantsChili: true,
    wantsPickles: false,
  };

  // Assemble sandwich + Chili shake
  grabBread(state, 'baladi');
  tapGriddleSlot(state, 'kebda');
  tapGriddleSlot(state, 'kebda');

  assert.equal(tapChiliJar(state)[0].type, 'chili_start');
  advanceChiliShake(state, 0.5);
  const chiDone = advanceChiliShake(state, 0.6);
  assert.equal(chiDone[0].type, 'chili_complete');
  assert.equal(state.sandwich.hasChili, true);

  const served = serveCustomer(state, rng);
  assert.equal(served.some((e) => e.type === 'serve_perfect'), true);
  assert.equal(served.some((e) => e.type === 'spicy_reaction'), true);
  assert.equal(served[0].spiceTip, SPICE_TIP);
  assert.ok(state.spicyReactionTimer > 0);

  // Shake-to-Season on raw slot
  state.griddle.sogoq.phase = 'raw';
  assert.equal(startSeasoningShake(state)[0].type, 'seasoning_start');
  advanceSeasoningShake(state, 0.5);
  const seasonDone = advanceSeasoningShake(state, 0.6);
  assert.equal(seasonDone[0].type, 'sprinkle_spices');
  assert.equal(state.griddle.sogoq.phase, 'cooking');

  // Hawawshi 3-step: place -> 3s side 1 -> flip -> 3s side 2 -> slice -> serve (25 EGP)
  state.queue[0].status = 'waiting';
  state.queue[0].order = {
    item: 'kebda',
    bread: 'baladi',
    wantsTahina: false,
    isHawawshi: true,
    wantsPickles: false,
  };
  assert.equal(tapHawawshiStack(state)[0].type, 'hawawshi_place');
  for (let i = 0; i < 65; i += 1) {
    stepGameSimulation(state, HAWAWSHI_SIDE_SECONDS / 60, rng);
  }
  assert.equal(state.hawawshi.phase, 'ready_flip');
  assert.equal(flipHawawshi(state)[0].type, 'hawawshi_flip');
  for (let i = 0; i < 65; i += 1) {
    stepGameSimulation(state, HAWAWSHI_SIDE_SECONDS / 60, rng);
  }
  assert.equal(state.hawawshi.phase, 'ready_slice');
  assert.equal(sliceHawawshi(state)[0].type, 'hawawshi_slice');
  assert.equal(state.sandwich.isHawawshi, true);

  // Trigger Fever Mode on 5th consecutive perfect serve
  state.feverStreak = FEVER_STREAK_REQUIRED - 1;
  const hwServed = serveCustomer(state, rng);
  assert.equal(hwServed.some((e) => e.type === 'fever_start'), true);
  assert.equal(state.feverTimer, FEVER_DURATION);
  assert.ok((hwServed[0].amount ?? 0) >= HAWAWSHI_PRICE);

  // Radio starts on shaabi (Yahia's Kebda Track) and cycles through Jana's 3 classic stations when jana toggle is ON
  assert.equal(state.radioStation, 'shaabi');
  cycleRadioStation(state);
  assert.equal(state.radioStation, 'om_kolthom');
  cycleRadioStation(state);
  assert.equal(state.radioStation, 'george_wasoof');
  cycleRadioStation(state);
  assert.equal(state.radioStation, 'el_hob');
  cycleRadioStation(state);
  assert.equal(state.radioStation, 'chill');
  cycleRadioStation(state);
  assert.equal(state.radioStation, 'off');
  cycleRadioStation(state);
  assert.equal(state.radioStation, 'shaabi');

  // With Jana toggle OFF, radio cycles shaabi -> chill -> off -> shaabi
  state.communityToggles.jana = false;
  cycleRadioStation(state);
  assert.equal(state.radioStation, 'chill');
  cycleRadioStation(state);
  assert.equal(state.radioStation, 'off');
  cycleRadioStation(state);
  assert.equal(state.radioStation, 'shaabi');
});

test('Night Shift (every 5th day), Flies (+30% patience drain & swat), Municipality Raid (Tier 0-1 vs Tier 2-3 immune), Delivery & Hireable Assistant', () => {
  const rng = makeSeededRng(803);
  // Night Shift triggers on every 5th day (Day 5, 10, ...) and freezes shift until light switch is toggled
  const baseProg = { ...createDefaultProgress(), tutorialCompleted: true, refillHintCompleted: true };
  assert.equal(createGameState('playing', baseProg, 4, 90, rng).isNightShift, false);
  assert.equal(createGameState('playing', baseProg, 10, 90, rng).isNightShift, true);
  const nightState = createGameState('playing', baseProg, 5, 90, rng);
  assert.equal(nightState.isNightShift, true);
  assert.equal(nightState.nightLightsOn, false);
  stepGameSimulation(nightState, 0.5, rng);
  assert.equal(nightState.timeRemaining, 90);
  assert.equal(flickNightLightSwitch(nightState)[0].type, 'night_lights_on');
  assert.equal(nightState.nightLightsOn, true);

  // Flies drain patience 30% faster and swatting removes them
  nightState.queue[0].status = 'waiting';
  nightState.queue[0].customerType = 'normal';
  nightState.flies = [{ id: 1, target: 'bread', phase: 0 }];
  const pBeforeFly = nightState.queue[0].patience;
  stepGameSimulation(nightState, 0.05, rng);
  const flyDrain = pBeforeFly - nightState.queue[0].patience;
  assert.ok(Math.abs(flyDrain - (0.05 * 1.3) / nightState.queue[0].patienceDuration) < 1e-6);
  assert.equal(swatFly(nightState, 1)[0].type, 'fly_swat');
  assert.equal(nightState.flies.length, 0);

  // Municipality Raid on Tier 0: fail gives -50 EGP fine, covering passes safely
  nightState.dayEarnings = 120;
  nightState.raid = { active: true, timer: 0.02, duration: 8, coverProgress: 0, covered: false };
  const raidFailEvs = stepGameSimulation(nightState, 0.05, rng);
  assert.equal(raidFailEvs.some((e) => e.type === 'raid_fine'), true);
  assert.equal(nightState.dayEarnings, 120 - RAID_FINE);

  nightState.raid = { active: true, timer: 4, duration: 8, coverProgress: 0, covered: false };
  advanceRaidCover(nightState, 1.0);
  assert.equal(nightState.raid.covered, true);
  nightState.raid.timer = 0.02;
  const raidPassEvs = stepGameSimulation(nightState, 0.05, rng);
  assert.equal(raidPassEvs.some((e) => e.type === 'raid_pass'), true);

  // Tier 2 Restaurant: immune to Municipality Raid + gets Delivery Order (2x payout); Tier 3 unlocks Hireable Assistant
  let restProg = { ...baseProg, totalMoney: 45000 };
  restProg = purchaseVenueUpgrade(restProg, 1).progress;
  const tier2Res = purchaseVenueUpgrade(restProg, 2);
  assert.ok(tier2Res.celebration?.includes('مرخص'));
  const tier3Res = purchaseVenueUpgrade(tier2Res.progress, 3);
  assert.equal(tier3Res.ok, true);
  restProg = purchaseSpecialUpgrade(tier3Res.progress, 'assistant').progress;
  assert.equal(restProg.assistantHired, true);

  const restState = createGameState('playing', restProg, 6, 90, rng);
  assert.equal(restState.scheduledEvents.some((e) => e.kind === 'municipality_raid'), false);

  // Delivery Order full flow: ring -> accept -> pack -> seal -> handoff
  restState.delivery.phase = 'ringing';
  assert.equal(acceptDeliveryOrder(restState, rng)[0].type, 'delivery_accept');
  assert.equal(restState.delivery.phase, 'packing');
  for (const item of restState.delivery.items) {
    item.delivered = true;
  }
  restState.delivery.wantsPickles = true;
  restState.delivery.picklesPacked = false;
  restState.pickleBag = 'tied';
  assert.equal(packDeliveryItem(restState)[0].type, 'delivery_pack');
  assert.equal(restState.delivery.picklesPacked, true);
  assert.equal(sealDeliveryBag(restState)[0].type, 'delivery_seal');
  const earningsBeforeDel = restState.dayEarnings;
  assert.equal(handoffDeliveryOrder(restState)[0].type, 'delivery_complete');
  assert.ok(restState.dayEarnings > earningsBeforeDel);

  // Hireable Assistant auto-stirs burn warnings and auto-swaps empty gas cylinder after 1.5s
  restState.griddle.kebda.burnTimer = BURN_WARNING_SECONDS + 0.02;
  const assistStir = stepGameSimulation(restState, 0.05, rng);
  assert.equal(assistStir.some((e) => e.type === 'assistant_stir'), true);
  assert.equal(restState.griddle.kebda.burnTimer, restState.griddle.kebda.burnDuration);

  restState.gasOut = true;
  restState.gasTapsRemaining = GAS_TAPS_REQUIRED;
  let gasFixedByAssist = false;
  for (let i = 0; i < 40; i += 1) {
    const evs = stepGameSimulation(restState, ASSISTANT_GAS_DELAY / 30, rng);
    if (evs.some((e) => e.type === 'assistant_gas')) gasFixedByAssist = true;
  }
  assert.equal(gasFixedByAssist, true);
  assert.equal(restState.gasOut, false);
});

test('Endless Mode, Egyptian Street Ranks, Cart Themes & Achievements claim flow', () => {
  const rng = makeSeededRng(904);
  let prog = { ...createDefaultProgress(), totalMoney: 5000, tutorialCompleted: true };

  // Cart Themes shop purchase & equip
  const buyRamadan = purchaseOrEquipTheme(prog, 'ramadan');
  assert.equal(buyRamadan.ok, true);
  assert.equal(buyRamadan.progress.equippedTheme, 'ramadan');
  assert.equal(buyRamadan.progress.unlockedThemes.includes('ramadan'), true);
  prog = buyRamadan.progress;

  // Endless mode does not end at 0 timer; ends only on 0 hearts and updates high score
  const endless = createGameState('playing', prog, 1, 90, rng, { endlessMode: true });
  assert.equal(endless.endlessMode, true);
  endless.sandwichesServed = 28;
  endless.dayEarnings = 450;
  endless.hearts = 1;
  endless.queue[0].status = 'waiting';
  endless.queue[0].patience = 0.001;
  stepGameSimulation(endless, 0.05, rng);
  assert.equal(endless.phase, 'day_end');
  assert.equal(endless.summary?.isEndless, true);
  assert.equal(getEgyptianStreetRank(28).title, 'معلم الشارع');
  assert.equal(getEgyptianStreetRank(55).title, 'أسطورة الكبدة 👑');

  prog = applyDayCompletionToProgress(prog, endless.summary!);
  assert.equal(prog.endlessHighScore, 28);

  // Achievements unlock & reward claim
  prog.stats.totalSandwichesServed = 12;
  const unclaimed = getUnclaimedAchievements(prog);
  assert.equal(unclaimed.some((a) => a.id === 'first_customer'), true);
  const moneyBefore = prog.totalMoney;
  const claimed = claimAchievementReward(prog, 'first_customer');
  assert.equal(claimed.ok, true);
  assert.equal(claimed.progress.totalMoney, moneyBefore + 100);
});

test('Lemon is completely removed, pedestrians capped at 3, Tuk-Tuk road Y offsets elevated, and custom Fino GLB configured', () => {
  const rng = makeSeededRng(2026);
  const prog = createDefaultProgress();
  // Verify 100 generated customers across Days 1..100 never contain any lemon order fields
  for (let i = 1; i <= 100; i += 1) {
    const day = ((i - 1) % MAX_DAYS) + 1;
    const cust = generateCustomer(i, 0, day, prog.unlockedItems, rng);
    assert.equal('wantsLemon' in cust.order, false);
    for (const sw of cust.order.sandwiches ?? []) {
      assert.equal('wantsLemon' in sw, false);
    }
  }
  const emptySw = createEmptySandwich();
  assert.equal('hasLemon' in emptySw, false);
  assert.equal('lemonHolding' in emptySw, false);

  // Performance cap: max 3 instanced pedestrians
  assert.equal(MAX_STREET_PEDESTRIANS, 3);

  // Tuk-Tuk & pedestrian road contact Y-offsets elevated flush with Egyptian street GLB asphalt
  assert.ok(TUKTUK_PARKED_GROUND_Y >= 0.24);
  assert.ok(TUKTUK_LANE1_GROUND_Y >= 0.26);
  assert.ok(TUKTUK_LANE2_GROUND_Y >= 0.45);
  assert.ok(STREET_PEDESTRIAN_GROUND_Y >= 0.25);

  // Custom 3D open Fino bread GLB URL, scale, and cavity filling alignment
  assert.equal(
    FINO_GLB_URL,
    'https://sqongwsfdsebqtxgoign.supabase.co/storage/v1/object/public/tuktuk/10a39c75-f148-4bef-b451-02914d541091.glb',
  );
  assert.ok(FINO_TARGET_LENGTH >= 0.16 && FINO_TARGET_LENGTH <= 0.22);
  assert.ok(FINO_CAVITY_FILLING_OFFSET.position.y > 0);
  assert.ok(FINO_CAVITY_FILLING_OFFSET.tahinaPosition.y > 0);
});

test('Weather system cycles sunny -> dusty (Khamsin) -> rainy -> sunny and scales cooking speed & customer patience', () => {
  const rng = makeSeededRng(2027);
  const prog = {
    ...createDefaultProgress(),
    tutorialCompleted: true,
    refillHintCompleted: true,
    hawawshiUnlocked: true,
  };

  // 1. Automatic cycling every WEATHER_CYCLE_SECONDS during active gameplay
  const cycleState = createGameState('playing', prog, 2, 180, rng);
  assert.equal(cycleState.weather, 'sunny');
  assert.equal(cycleState.weatherTimer, WEATHER_CYCLE_SECONDS);

  const stepSeconds = (st: typeof cycleState, secs: number) => {
    const collected = [];
    const steps = Math.round(secs / 0.05);
    for (let i = 0; i < steps; i += 1) {
      // Keep customer patient and prevent burning/timeouts while testing pure weather cycling
      if (st.queue[0]) st.queue[0].patience = 1;
      for (const id of st.unlockedItems) {
        st.griddle[id].burnTimer = st.griddle[id].burnDuration;
      }
      collected.push(...stepGameSimulation(st, 0.05, rng));
    }
    return collected;
  };

  const toDustyEvs = stepSeconds(cycleState, WEATHER_CYCLE_SECONDS + 0.05);
  assert.equal(cycleState.weather, 'dusty');
  assert.equal(toDustyEvs.some((e) => e.type === 'weather_change' && e.weather === 'dusty'), true);

  const toRainyEvs = stepSeconds(cycleState, WEATHER_CYCLE_SECONDS + 0.05);
  assert.equal(cycleState.weather, 'rainy');
  assert.equal(toRainyEvs.some((e) => e.type === 'weather_change' && e.weather === 'rainy'), true);

  const backToSunnyEvs = stepSeconds(cycleState, WEATHER_CYCLE_SECONDS + 0.05);
  assert.equal(cycleState.weather, 'sunny');
  assert.equal(backToSunnyEvs.some((e) => e.type === 'weather_change' && e.weather === 'sunny'), true);

  // 2. Weather timer stays paused during Day 1 Tutorial & Night Shift lights-off wait
  const tutState = createGameState('playing', createDefaultProgress(), 1, 90, rng);
  assert.notEqual(tutState.tutorialStep, 'none');
  stepGameSimulation(tutState, 0.05, rng);
  assert.equal(tutState.weatherTimer, WEATHER_CYCLE_SECONDS);

  const nightWaitState = createGameState('playing', prog, 5, 90, rng);
  assert.equal(nightWaitState.nightLightsOn, false);
  stepGameSimulation(nightWaitState, 0.05, rng);
  assert.equal(nightWaitState.weatherTimer, WEATHER_CYCLE_SECONDS);

  // 3. Compare exact cooking speed & customer patience drain across sunny, dusty (Khamsin), and rainy
  const measureWeatherEffects = (weather: 'sunny' | 'dusty' | 'rainy') => {
    const st = createGameState('playing', prog, 2, 90, makeSeededRng(42), {
      initialWeather: weather,
    });
    st.queue[0].status = 'waiting';
    st.queue[0].customerType = 'normal';
    st.queue[0].patience = 1.0;
    st.griddle.kebda.phase = 'cooking';
    st.griddle.kebda.cookProgress = 0;
    st.hawawshi.phase = 'cooking_side1';
    st.hawawshi.cookProgress = 0;

    stepGameSimulation(st, 0.05, makeSeededRng(42));
    return {
      griddleDelta: st.griddle.kebda.cookProgress,
      hawawshiDelta: st.hawawshi.cookProgress,
      patienceDrain: 1.0 - st.queue[0].patience,
    };
  };

  const sunny = measureWeatherEffects('sunny');
  const dusty = measureWeatherEffects('dusty');
  const rainy = measureWeatherEffects('rainy');

  // Khamsin (dusty): 1.2x cooking speed, 1.25x customer patience drain
  assert.ok(Math.abs(dusty.griddleDelta / sunny.griddleDelta - 1.2) < 1e-6);
  assert.ok(Math.abs(dusty.hawawshiDelta / sunny.hawawshiDelta - 1.2) < 1e-6);
  assert.ok(Math.abs(dusty.patienceDrain / sunny.patienceDrain - 1.25) < 1e-6);

  // Rainy: 0.8x cooking speed, 0.85x customer patience drain
  assert.ok(Math.abs(rainy.griddleDelta / sunny.griddleDelta - 0.8) < 1e-6);
  assert.ok(Math.abs(rainy.hawawshiDelta / sunny.hawawshiDelta - 0.8) < 1e-6);
  assert.ok(Math.abs(rainy.patienceDrain / sunny.patienceDrain - 0.85) < 1e-6);

  // setGameWeather helper cleanly updates weather & emits weather_change event
  const manualEvs = setGameWeather(cycleState, 'rainy');
  assert.equal(cycleState.weather, 'rainy');
  assert.equal(cycleState.weatherTimer, WEATHER_CYCLE_SECONDS);
  assert.equal(manualEvs[0]?.type, 'weather_change');
  assert.equal(manualEvs[0]?.weather, 'rainy');
});

test('Pyrosol bug spray clears all active buzzing flies, resets fly spawn timer, and handles empty state cleanly', () => {
  const rng = makeSeededRng(2028);
  const prog = { ...createDefaultProgress(), tutorialCompleted: true, refillHintCompleted: true };
  const state = createGameState('playing', prog, 2, 90, rng);

  // Spawn multiple flies buzzing over the cart
  state.flies = [
    { id: 1, target: 'bread', phase: 0.2 },
    { id: 2, target: 'griddle', phase: 1.7 },
  ];
  state.flySpawnTimer = 2;

  const sprayEvs = usePyrosolSpray(state, rng);
  assert.equal(sprayEvs[0]?.type, 'pyrosol_spray');
  assert.equal(sprayEvs[0]?.station, 'pyrosol');
  assert.equal(state.flies.length, 0);
  assert.ok(state.flySpawnTimer >= 26 && state.flySpawnTimer <= 40);

  // Spraying when there are no flies still plays cleanly without crashing
  const idleEvs = usePyrosolSpray(state, rng);
  assert.equal(idleEvs[0]?.type, 'pyrosol_spray');
  assert.equal(state.flies.length, 0);
});

test('Community Features: Farida Rival Cart & Rating, Adam Tax & Dogs, Yassin Aziza, Soska Silent Hustler, Yahia Radio & toggles', () => {
  const rng = makeSeededRng(2030);
  let prog: ReturnType<typeof createDefaultProgress> = {
    ...createDefaultProgress(),
    venueTier: 2, // Small Shop unlocks Silent Hustler
    totalMoney: 5000,
    tutorialCompleted: true,
    refillHintCompleted: true,
  };

  // 1. Soska: Silent Hustler upgrade costs 2400 and boosts traffic speed by +25%
  assert.equal(SILENT_HUSTLER_COST, 2400);
  const hustlerRes = purchaseSpecialUpgrade(prog, 'silent_hustler');
  assert.equal(hustlerRes.ok, true);
  assert.equal(hustlerRes.progress.silentHustlerUnlocked, true);
  assert.equal(hustlerRes.progress.totalMoney, 5000 - SILENT_HUSTLER_COST);
  prog = hustlerRes.progress;

  const baseState = createGameState('playing', { ...prog, silentHustlerUnlocked: false }, 10, 90, rng);
  const boostedState = createGameState('playing', prog, 10, 90, rng);
  // Yahia default: playing starts with 'shaabi' (Kebda track) when yahia toggle is ON
  assert.equal(boostedState.radioStation, 'shaabi');
  const ratio = getTrafficSpeedMultiplier(boostedState) / getTrafficSpeedMultiplier(baseState);
  assert.ok(Math.abs(ratio - 1.25) < 1e-6, `expected +25% traffic boost, got ${ratio}`);

  // 2. Farida: Rival Cart, -20% discount toggle, live rating & reviews
  const testEvs = applyCommunityTestScenario(boostedState, 'all', rng);
  assert.equal(boostedState.rivalCart.active, true);
  assert.equal(testEvs.some((e) => e.type === 'rival_start'), true);

  const discOn = toggleRivalDiscount(boostedState);
  assert.equal(boostedState.rivalCart.discountActive, true);
  assert.equal(discOn[0]?.type, 'discount_toggle');

  // Higher rating speeds up traffic vs low rating
  boostedState.cartRating = 4.9;
  const highRateSpeed = getTrafficSpeedMultiplier(boostedState);
  boostedState.cartRating = 2.6;
  const lowRateSpeed = getTrafficSpeedMultiplier(boostedState);
  assert.ok(highRateSpeed > lowRateSpeed, 'high rating must attract customers faster than low rating');

  // 3. Adam Ayman: Tax Collector (pay vs treat) & Stray Dogs (feed -> friendly + patience calm)
  assert.ok(getTaxFeeForDay(5) >= 50 && getTaxFeeForDay(5) <= 80);
  assert.equal(boostedState.taxCollector.active, true);
  boostedState.dayEarnings = 200;
  const fee = boostedState.taxCollector.fee;
  const payEvs = payTaxCollector(boostedState);
  assert.equal(payEvs.some((e) => e.type === 'adam_pay'), true);
  assert.equal(boostedState.dayEarnings, 200 - fee);
  assert.equal(boostedState.taxCollector.leaving, true);

  // Treat Adam on a fresh scenario waives fee and boosts rating
  const adamState = createGameState('playing', prog, 5, 90, rng);
  adamState.nightLightsOn = true;
  applyCommunityTestScenario(adamState, 'adam', rng);
  adamState.dayEarnings = 150;
  const treatEvs = treatTaxCollector(adamState);
  assert.equal(treatEvs.some((e) => e.type === 'adam_treat'), true);
  assert.equal(adamState.dayEarnings, 150);
  assert.equal(adamState.taxCollector.leaving, true);

  // Stray dogs feeding turns them friendly and boosts waiting customer patience
  assert.ok(boostedState.strayDogs.length >= 1);
  if (boostedState.queue[0]) {
    boostedState.queue[0].status = 'waiting';
    boostedState.queue[0].patience = 0.5;
  }
  const feedEvs = feedStrayDogs(boostedState);
  assert.equal(feedEvs.some((e) => e.type === 'dog_feed'), true);
  assert.equal(boostedState.strayDogs.every((d) => d.friendly), true);
  if (boostedState.queue[0]) assert.ok(boostedState.queue[0].patience > 0.5);

  // 4. Yassin: Dine-and-Dash Runner + Aziza stick bonk recovers 1.5x–2.0x owed payment
  assert.ok(boostedState.runner && boostedState.runner.active);
  const owed = boostedState.runner.orderValue;
  const earningsBeforeBonk = boostedState.dayEarnings;
  const bonkEvs = useAzizaStick(boostedState, () => 0.5); // 1.75x multiplier
  assert.equal(bonkEvs.some((e) => e.type === 'aziza_hit'), true);
  assert.equal(boostedState.runner, null);
  const recovered = boostedState.dayEarnings - earningsBeforeBonk;
  assert.ok(recovered >= Math.round(owed * 1.5) && recovered <= Math.round(owed * 2.0));

  // 5. Community Toggles cleanly disable each feature when turned OFF
  const disabledState = createGameState('playing', prog, 10, 90, rng, {
    communityToggles: {
      farida: false,
      adam: false,
      yassin: false,
      soska: false,
      yahia: false,
      adam3omar: false,
      jana: false,
      adam878443: false,
    },
  });
  assert.equal(disabledState.radioStation, 'off');
  assert.equal(disabledState.rivalCart.active, false);
  assert.equal(disabledState.taxCollector.active, false);
  assert.equal(disabledState.strayDogs.length, 0);
  // With soska disabled, silent hustler bonus is inactive
  assert.equal(getTrafficSpeedMultiplier(disabledState), 1);
});

test('Progressive day customer pacing (calm 1-by-1 Day 1 -> busy queues Day 2+) & Farida/Adam handles', () => {
  // 1. Verify Farida & Adam Ayman handles in Community Credits
  const farida = COMMUNITY_CONTRIBUTORS.find((c) => c.id === 'farida');
  const adam = COMMUNITY_CONTRIBUTORS.find((c) => c.id === 'adam');
  assert.equal(farida?.handle, '@itss_faridaaa');
  assert.equal(adam?.handle, '@adam_ayman_khairy');

  // 2. Progressive queue config scales monotonically across days
  const d1 = getDayTrafficConfig(1);
  const d2 = getDayTrafficConfig(2);
  const d3 = getDayTrafficConfig(3);
  const d6 = getDayTrafficConfig(6);
  const d10 = getDayTrafficConfig(10);
  const endlessCfg = getDayTrafficConfig(1, true);

  assert.equal(d1.initialQueueCount, 1);
  assert.equal(d1.maxQueueSize, 1);
  assert.ok(d1.spawnIntervalMin >= 3.0);

  assert.equal(d2.maxQueueSize, 2);
  assert.equal(d3.maxQueueSize, 3);
  assert.equal(d6.maxQueueSize, 4);
  assert.equal(d10.initialQueueCount, 4);
  assert.equal(endlessCfg.initialQueueCount, 4);
  assert.ok(d1.spawnIntervalMin > d2.spawnIntervalMin);
  assert.ok(d2.spawnIntervalMin > d3.spawnIntervalMin);
  assert.ok(d3.spawnIntervalMin > d6.spawnIntervalMin);
  assert.ok(d6.spawnIntervalMin > d10.spawnIntervalMin);

  // 3. Day 1 gameplay simulation: 1 customer only -> serve -> empty counter -> wait seconds -> Customer #2 arrives
  const rng = makeSeededRng(777);
  const prog = { ...createDefaultProgress(), tutorialCompleted: true, refillHintCompleted: true };
  const state = createGameState('playing', prog, 1, 90, rng);
  assert.equal(state.queue.length, 1);

  state.queue[0].status = 'waiting';
  state.queue[0].order = { item: 'kebda', bread: 'fino', wantsTahina: false, wantsPickles: false };
  const firstId = state.queue[0].id;

  grabBread(state, 'fino');
  tapGriddleSlot(state, 'kebda');
  tapGriddleSlot(state, 'kebda');
  const served = serveCustomer(state, rng);
  assert.equal(served[0]?.type, 'serve_perfect');

  // Counter is immediately clear — no instant back-to-back customer!
  assert.equal(state.queue.length, 0);
  assert.ok(state.customerSpawnTimer >= d1.spawnIntervalMin && state.customerSpawnTimer <= d1.spawnIntervalMax);

  // After 1.0s (20 x 0.05s), still waiting calmly (no customer yet)
  for (let i = 0; i < 20; i += 1) {
    stepGameSimulation(state, 0.05, rng);
  }
  assert.equal(state.queue.length, 0);

  // Advance simulation past the max wait window (110 x 0.05s = 5.5s) -> Customer #2 arrives cleanly!
  for (let i = 0; i < 110; i += 1) {
    stepGameSimulation(state, 0.05, rng);
  }
  assert.equal(state.queue.length, 1);
  assert.notEqual(state.queue[0].id, firstId);

  // Stepping even longer on Day 1 never builds a crowd > 1
  for (let i = 0; i < 80; i += 1) {
    if (state.queue[0]) state.queue[0].patience = 1;
    stepGameSimulation(state, 0.05, rng);
  }
  assert.equal(state.queue.length, 1);

  // 4. Day 3 builds a visible multi-customer queue up to 3!
  const day3 = createGameState('playing', prog, 3, 90, rng);
  assert.equal(day3.queue.length, 2);
  for (let i = 0; i < 65; i += 1) {
    if (day3.queue[0]) day3.queue[0].patience = 1;
    stepGameSimulation(day3, 0.05, rng);
  }
  assert.equal(day3.queue.length, 3);
});

test('Venue-based shop unlock limits, item carryover across upgrades, and 100%/130%/160% star ratings', () => {
  // 1. Verify required tiers and Arabic unlock badges
  assert.equal(getMenuItemRequiredVenueTier('kebda'), 0);
  assert.equal(getMenuItemRequiredVenueTier('fries'), 2);
  assert.equal(getMenuItemRequiredVenueTier('burger'), 3);
  assert.equal(getSpecialUpgradeRequiredVenueTier('drinks_cooler'), 2);
  assert.equal(getSpecialUpgradeRequiredVenueTier('hawawshi'), 2);
  assert.equal(getSpecialUpgradeRequiredVenueTier('silent_hustler'), 2);
  assert.equal(getSpecialUpgradeRequiredVenueTier('mint_tea'), 3);
  assert.equal(getSpecialUpgradeRequiredVenueTier('assistant'), 3);
  assert.equal(getVenueUnlockRequirementLabel(2), 'يُفتح بعد شراء: المطعم الصغير');
  assert.equal(getVenueUnlockRequirementLabel(3), 'يُفتح بعد شراء: المطعم الحديث');

  // 2. Small Cart (Tier 0) cannot buy Tier 2 or Tier 3 items even with abundant cash
  let prog = { ...createDefaultProgress(), totalMoney: 80000 };
  const lockedFries = purchaseMenuItem(prog, 'fries');
  assert.equal(lockedFries.ok, false);
  assert.equal(lockedFries.reason, 'يُفتح بعد شراء: المطعم الصغير');

  const lockedCooler = purchaseSpecialUpgrade(prog, 'drinks_cooler');
  assert.equal(lockedCooler.ok, false);
  assert.equal(lockedCooler.reason, 'يُفتح بعد شراء: المطعم الصغير');

  const lockedBurger = purchaseMenuItem(prog, 'burger');
  assert.equal(lockedBurger.ok, false);
  assert.equal(lockedBurger.reason, 'يُفتح بعد شراء: المطعم الحديث');

  const lockedTea = purchaseSpecialUpgrade(prog, 'mint_tea');
  assert.equal(lockedTea.ok, false);
  assert.equal(lockedTea.reason, 'يُفتح بعد شراء: المطعم الحديث');

  // 3. Upgrade to Tier 2 (المطعم الصغير): unlocks Tier 2 items while Tier 3 stays locked
  prog = purchaseVenueUpgrade(prog, 1).progress;
  prog = purchaseVenueUpgrade(prog, 2).progress;
  assert.equal(prog.venueTier, 2);

  const buyFries = purchaseMenuItem(prog, 'fries');
  assert.equal(buyFries.ok, true);
  prog = buyFries.progress;

  const buyCooler = purchaseSpecialUpgrade(prog, 'drinks_cooler');
  assert.equal(buyCooler.ok, true);
  prog = buyCooler.progress;

  const buyHawawshi = purchaseSpecialUpgrade(prog, 'hawawshi');
  assert.equal(buyHawawshi.ok, true);
  prog = buyHawawshi.progress;

  // Tier 3 items are still locked on Tier 2
  assert.equal(purchaseMenuItem(prog, 'burger').ok, false);
  assert.equal(purchaseSpecialUpgrade(prog, 'assistant').ok, false);

  // 4. Upgrade to Tier 3 (المطعم الحديث): ALWAYS carries over all Tier 1 & Tier 2 owned items + unlocks Tier 3!
  prog = purchaseVenueUpgrade(prog, 3).progress;
  assert.equal(prog.venueTier, 3);
  assert.equal(prog.unlockedItems.includes('kebda'), true);
  assert.equal(prog.unlockedItems.includes('fries'), true);
  assert.equal(prog.drinksCoolerUnlocked, true);
  assert.equal(prog.hawawshiUnlocked, true);

  const buyBurgerNow = purchaseMenuItem(prog, 'burger');
  assert.equal(buyBurgerNow.ok, true);
  prog = buyBurgerNow.progress;

  const buyTeaNow = purchaseSpecialUpgrade(prog, 'mint_tea');
  assert.equal(buyTeaNow.ok, true);
  prog = buyTeaNow.progress;

  const buyAssistantNow = purchaseSpecialUpgrade(prog, 'assistant');
  assert.equal(buyAssistantNow.ok, true);
  prog = buyAssistantNow.progress;

  assert.equal(prog.unlockedItems.includes('burger'), true);
  assert.equal(prog.mintTeaUnlocked, true);
  assert.equal(prog.assistantHired, true);

  // 5. Star thresholds: 1 star = 100%, 2 stars = 130%, 3 stars = 160%
  assert.equal(computeDayStars(199, 200), 0);
  assert.equal(computeDayStars(200, 200), 1);
  assert.equal(computeDayStars(259, 200), 1);
  assert.equal(computeDayStars(260, 200), 2);
  assert.equal(computeDayStars(319, 200), 2);
  assert.equal(computeDayStars(320, 200), 3);
});

test('Instagram profile links (creator & credits) and voluntary Endless Shift finish', () => {
  // 1. Creator Instagram link (@k.a.juniors)
  assert.equal(CREATOR_INSTAGRAM_HANDLE, '@k.a.juniors');
  assert.equal(
    getInstagramUrl(CREATOR_INSTAGRAM_HANDLE),
    'https://www.instagram.com/k.a.juniors/',
  );
  assert.equal(getInstagramUrl('k.a.juniors'), 'https://www.instagram.com/k.a.juniors/');

  // 2. All community contributors resolve to valid Instagram profile URLs, including Malek (@malekqotb)
  for (const c of COMMUNITY_CONTRIBUTORS) {
    assert.ok(c.handle && c.handle.startsWith('@'), `expected handle for ${c.id}`);
    const url = getInstagramUrl(c.handle!);
    assert.ok(
      url.startsWith('https://www.instagram.com/') && url.endsWith('/'),
      `invalid Instagram URL for ${c.id}: ${url}`,
    );
  }
  const malek = COMMUNITY_CONTRIBUTORS.find((c) => c.id === 'malek');
  assert.ok(malek);
  assert.equal(malek.name, 'Malek');
  assert.equal(malek.handle, '@malekqotb');
  assert.equal(malek.comingSoon, false);
  assert.ok(malek.featureSummary.includes('اليوم 50'));
  assert.equal(getInstagramUrl(malek.handle!), 'https://www.instagram.com/malekqotb/');

  // 3. Voluntary finishEndlessShift transitions paused/playing Endless shift to day_end and saves earnings/high score
  const rng = makeSeededRng(4242);
  const prog = createDefaultProgress();
  const endless = createGameState('playing', prog, 1, 90, rng, { endlessMode: true });
  endless.dayEarnings = 420;
  endless.sandwichesServed = 19;
  endless.servedCount = 15;
  endless.phase = 'paused';

  const evs = finishEndlessShift(endless);
  assert.equal(evs.some((e) => e.type === 'day_end'), true);
  assert.equal(endless.phase, 'day_end');
  assert.ok(endless.summary);
  assert.equal(endless.summary?.isEndless, true);
  assert.equal(endless.summary?.dayEarnings, 420);
  assert.equal(endless.summary?.sandwichesServed, 19);

  const updated = applyDayCompletionToProgress(prog, endless.summary!);
  assert.equal(updated.totalMoney, prog.totalMoney + 420);
  assert.equal(updated.endlessHighScore, 19);

  // Calling finishEndlessShift on non-endless mode is a no-op
  const normal = createGameState('playing', prog, 1, 90, rng, { endlessMode: false });
  assert.equal(finishEndlessShift(normal).length, 0);
  assert.equal(normal.phase, 'playing');
});

test('Cancel held/partial tahina or chili and undo accidental finished tahina or chili without trashing sandwich', () => {
  const rng = makeSeededRng(777);
  const prog = { ...createDefaultProgress(), tutorialCompleted: true, refillHintCompleted: true };
  const state = createGameState('playing', prog, 2, 90, rng);

  // Build a Baladi Kebda sandwich (2 scoops)
  grabBread(state, 'baladi');
  tapGriddleSlot(state, 'kebda');
  tapGriddleSlot(state, 'kebda');
  assert.equal(state.sandwich.bread, 'baladi');
  assert.equal(state.sandwich.item, 'kebda');
  assert.equal(state.sandwich.scoops, 2);

  // 1. Grab tahina by mistake & partially spray -> cancelToppingHold wipes progress and keeps sandwich intact
  tapTahinaBottle(state);
  assert.equal(state.sandwich.tahinaDrawing, true);
  advanceTahinaDraw(state, 0.55);
  assert.ok(state.sandwich.tahinaProgress > 0.5);

  cancelToppingHold(state);
  assert.equal(state.sandwich.tahinaDrawing, false);
  assert.equal(state.sandwich.tahinaProgress, 0);
  assert.equal(state.sandwich.hasTahina, false);
  assert.equal(state.sandwich.bread, 'baladi');
  assert.equal(state.sandwich.scoops, 2);

  // 2. Grab tahina again -> tap tahina bottle again puts it down cleanly
  tapTahinaBottle(state);
  assert.equal(state.sandwich.tahinaDrawing, true);
  tapTahinaBottle(state);
  assert.equal(state.sandwich.tahinaDrawing, false);
  assert.equal(state.sandwich.tahinaProgress, 0);

  // 3. Finish spraying tahina by mistake -> tap tahina bottle wipes accidental tahina without trashing sandwich
  tapTahinaBottle(state);
  advanceTahinaDraw(state, 1.0);
  assert.equal(state.sandwich.hasTahina, true);
  tapTahinaBottle(state);
  assert.equal(state.sandwich.hasTahina, false);
  assert.equal(state.sandwich.tahinaProgress, 0);
  assert.equal(state.sandwich.bread, 'baladi');
  assert.equal(state.sandwich.scoops, 2);

  // 4. Grab chili by mistake & partially shake -> cancelToppingHold puts it down and wipes progress
  tapChiliJar(state);
  assert.equal(state.sandwich.chiliShaking, true);
  advanceChiliShake(state, 0.6);
  assert.ok(state.sandwich.chiliProgress > 0.5);

  cancelToppingHold(state);
  assert.equal(state.sandwich.chiliShaking, false);
  assert.equal(state.sandwich.chiliProgress, 0);
  assert.equal(state.sandwich.hasChili, false);
  assert.equal(state.sandwich.bread, 'baladi');

  // 5. Finish chili by mistake -> tap chili jar wipes accidental chili without trashing sandwich
  tapChiliJar(state);
  advanceChiliShake(state, 1.0);
  assert.equal(state.sandwich.hasChili, true);
  tapChiliJar(state);
  assert.equal(state.sandwich.hasChili, false);
  assert.equal(state.sandwich.chiliProgress, 0);
  assert.equal(state.sandwich.bread, 'baladi');
  assert.equal(state.sandwich.scoops, 2);

  // 6. Tutorial safety: draw_tahina step cannot be accidentally cancelled
  const tutState = createGameState('playing', createDefaultProgress(), 1, 90, rng);
  grabBread(tutState, 'baladi');
  tapGriddleSlot(tutState, 'kebda');
  tapGriddleSlot(tutState, 'kebda');
  tapTahinaBottle(tutState);
  assert.equal(tutState.tutorialStep, 'draw_tahina');
  assert.equal(cancelToppingHold(tutState).length, 0);
  assert.equal(tutState.sandwich.tahinaDrawing, true);
});

test('Spicy reaction stays bound strictly to served customer ID and never leaks to the next customer in queue', () => {
  const rng = makeSeededRng(2026);
  const prog = { ...createDefaultProgress(), tutorialCompleted: true, refillHintCompleted: true };
  const state = createGameState('playing', prog, 2, 90, rng);

  // Put two customers in queue: first wants spicy chili kebda, second is normal
  const firstCustomer = state.queue[0];
  firstCustomer.status = 'waiting';
  firstCustomer.order = {
    bread: 'baladi',
    item: 'kebda',
    wantsTahina: false,
    wantsChili: true,
    wantsPickles: false,
    drink: null,
    sandwiches: [
      {
        id: 'sw-spicy',
        bread: 'baladi',
        item: 'kebda',
        wantsTahina: false,
        wantsChili: true,
        delivered: false,
      },
    ],
  };
  const secondCustomer = {
    ...firstCustomer,
    id: firstCustomer.id + 1,
    status: 'waiting' as const,
    order: {
      bread: 'fino' as const,
      item: 'kebda' as const,
      wantsTahina: false,
      wantsChili: false,
      wantsPickles: false,
      drink: null,
      sandwiches: [
        {
          id: 'sw-mild',
          bread: 'fino' as const,
          item: 'kebda' as const,
          wantsTahina: false,
          wantsChili: false,
          delivered: false,
        },
      ],
    },
  };
  state.queue = [firstCustomer, secondCustomer];

  // Prepare and serve spicy baladi kebda to firstCustomer
  grabBread(state, 'baladi');
  tapGriddleSlot(state, 'kebda');
  tapGriddleSlot(state, 'kebda');
  tapChiliJar(state);
  advanceChiliShake(state, 1.0);
  assert.equal(state.sandwich.hasChili, true);

  serveCustomer(state, rng);

  // Spicy timer is active AND locked to firstCustomer.id (now departing), NOT secondCustomer.id (now queue[0])!
  assert.ok(state.spicyReactionTimer > 0);
  assert.equal(state.spicyReactionCustomerId, firstCustomer.id);
  assert.equal(state.queue[0]?.id, secondCustomer.id);
  assert.notEqual(state.spicyReactionCustomerId, state.queue[0]?.id);

  // After timer ticks down to 0 (stepGameSimulation clamps dt to 0.05s per tick), spicyReactionCustomerId clears back to null
  for (let i = 0; i < 60; i += 1) {
    stepGameSimulation(state, 0.05, rng);
  }
  assert.equal(state.spicyReactionTimer, 0);
  assert.equal(state.spicyReactionCustomerId, null);
});

test('100-day campaign expansion, escalating difficulty through Day 100, and raised shop prices for multi-day progression', () => {
  // 1. Campaign spans 100 days and 300 total stars
  assert.equal(MAX_DAYS, 100);
  assert.equal(MAX_TOTAL_STARS, 300);

  // Completing Day 99 unlocks Day 100; completing Day 100 caps at 100
  let p99 = { ...createDefaultProgress(), currentDay: 99, highestUnlockedDay: 99 };
  p99 = applyDayCompletionToProgress(p99, {
    day: 99,
    dayEarnings: getDailyTarget(99),
    targetEarnings: getDailyTarget(99),
    stars: 1,
    passed: true,
    servedCount: 25,
    perfectCount: 25,
    wrongCount: 0,
    missedCount: 0,
    bestCombo: 8,
    waiterTips: 30,
  });
  assert.equal(p99.highestUnlockedDay, 100);
  assert.equal(p99.currentDay, 100);

  const p100 = applyDayCompletionToProgress(p99, {
    day: 100,
    dayEarnings: getDailyTarget(100) * 2,
    targetEarnings: getDailyTarget(100),
    stars: 3,
    passed: true,
    servedCount: 30,
    perfectCount: 30,
    wrongCount: 0,
    missedCount: 0,
    bestCombo: 12,
    waiterTips: 40,
  });
  assert.equal(p100.highestUnlockedDay, 100);
  assert.equal(p100.dayStars[100], 3);

  // 2. Daily earnings targets escalate steeply all the way to Day 100
  assert.equal(getDailyTarget(1), 200);
  assert.ok(getDailyTarget(10) > getDailyTarget(1));
  assert.ok(getDailyTarget(30) >= 650);
  assert.ok(getDailyTarget(60) >= 1200);
  assert.ok(getDailyTarget(100) >= 2100);
  for (let d = 1; d < MAX_DAYS; d += 1) {
    assert.ok(getDailyTarget(d + 1) >= getDailyTarget(d), `Day ${d + 1} target must not drop`);
  }

  // 3. Burn timer, traffic intervals, patience, and taxes all grow harder across Days 1 -> 30 -> 60 -> 100
  assert.equal(getBurnDuration(1), 0);
  assert.ok(getBurnDuration(2) > getBurnDuration(30));
  assert.ok(getBurnDuration(30) > getBurnDuration(60));
  assert.ok(getBurnDuration(60) > getBurnDuration(100));
  assert.equal(getBurnDuration(100), 24);

  const t10 = getDayTrafficConfig(10);
  const t30 = getDayTrafficConfig(30);
  const t80 = getDayTrafficConfig(80);
  assert.ok(t10.spawnIntervalMin > t30.spawnIntervalMin);
  assert.ok(t30.spawnIntervalMin > t80.spawnIntervalMin);

  const rng = makeSeededRng(100);
  const c1 = generateCustomer(1, 0, 1, ['kebda'], rng, undefined, undefined, 'normal');
  const c100 = generateCustomer(1, 0, 100, ['kebda'], rng, undefined, undefined, 'normal');
  assert.ok(c100.patienceDuration < c1.patienceDuration, 'Day 100 customers must be less patient than Day 1');
  assert.ok(getTaxFeeForDay(100) > getTaxFeeForDay(20));

  // 4. Shop prices are significantly higher so progression spans many days
  assert.equal(VENUE_UPGRADES[1].cost, 1800);
  assert.equal(VENUE_UPGRADES[2].cost, 6500);
  assert.equal(VENUE_UPGRADES[3].cost, 18000);
  assert.equal(MENU_CONFIG.fries.shopCost, 1400);
  assert.equal(MENU_CONFIG.burger.shopCost, 7500);
  assert.equal(DRINKS_COOLER_COST, 2000);
  assert.equal(HAWAWSHI_COST, 4200);
  assert.equal(MINT_TEA_COST, 3600);
  assert.equal(ASSISTANT_COST, 9500);
  assert.equal(SILENT_HUSTLER_COST, 2400);
  assert.equal(CART_THEMES.find((t) => t.id === 'ramadan')?.cost, 2500);
  assert.equal(CART_THEMES.find((t) => t.id === 'neon')?.cost, 4500);

  // Old cheap cash (e.g. 600 EGP) can no longer buy Tier 1 cart upgrade (1800 EGP)
  const poorProg = { ...createDefaultProgress(), totalMoney: 600 };
  assert.equal(purchaseVenueUpgrade(poorProg, 1).ok, false);

  // Soska's credits description reflects the updated Silent Hustler price
  const soska = COMMUNITY_CONTRIBUTORS.find((c) => c.id === 'soska');
  assert.ok(soska?.featureSummary.includes('2,400'));
});

test('Pyrosol spray and Trash always clear interactive topping/seasoning/pour modes so players never get softlocked', () => {
  const rng = makeSeededRng(909);
  const prog = { ...createDefaultProgress(), tutorialCompleted: true, refillHintCompleted: true };
  const state = createGameState('playing', prog, 2, 90, rng);

  // 1. Trigger seasoningActive + buzzing flies -> spraying Pyrosol clears flies AND exits seasoningActive
  state.griddle.kebda.phase = 'raw';
  state.griddle.kebda.stock = 0;
  startSeasoningShake(state);
  assert.equal(state.seasoningActive, true);
  state.flies = [{ id: 1, target: 'griddle', phase: 0 }];

  const sprayEvs = usePyrosolSpray(state, rng);
  assert.equal(sprayEvs[0]?.type, 'pyrosol_spray');
  assert.equal(state.flies.length, 0);
  assert.equal(state.seasoningActive, false);

  // 2. Immediately after Pyrosol, player can grab bread, scoop meat, and trash freely with zero softlock
  state.griddle.kebda.phase = 'ready';
  state.griddle.kebda.stock = 4;
  const breadEvs = grabBread(state, 'baladi');
  assert.equal(breadEvs[0]?.type, 'grab_bread');
  assert.equal(state.sandwich.bread, 'baladi');

  const scoop1 = tapGriddleSlot(state, 'kebda');
  const scoop2 = tapGriddleSlot(state, 'kebda');
  assert.equal(scoop1[0]?.type, 'scoop_meat');
  assert.equal(scoop2[0]?.type, 'scoop_complete');
  assert.equal(state.sandwich.scoops, 2);

  // 3. Spraying Pyrosol while holding tahina/chili exits those modes without destroying the sandwich
  tapTahinaBottle(state);
  assert.equal(state.sandwich.tahinaDrawing, true);
  usePyrosolSpray(state, rng);
  assert.equal(state.sandwich.tahinaDrawing, false);
  assert.equal(state.sandwich.bread, 'baladi');
  assert.equal(state.sandwich.scoops, 2);

  // 4. Trash discards sandwich cleanly after Pyrosol
  const trashEvs = tapTrash(state);
  assert.equal(trashEvs[0]?.type, 'discard');
  assert.equal(state.sandwich.bread, null);

  // 5. cancelToppingHold and tapTrash both cleanly cancel seasoningActive even with empty hands
  state.griddle.kebda.phase = 'raw';
  startSeasoningShake(state);
  assert.equal(state.seasoningActive, true);
  const cancelSpiceEvs = cancelToppingHold(state);
  assert.equal(cancelSpiceEvs.length, 1);
  assert.equal(state.seasoningActive, false);

  startSeasoningShake(state);
  assert.equal(state.seasoningActive, true);
  const trashSpiceEvs = tapTrash(state);
  assert.equal(trashSpiceEvs.length, 1);
  assert.equal(state.seasoningActive, false);
});

test('Landscape mode setting defaults cleanly, rotated 90deg pointer math is exact, and landscape camera frames wide perspective', () => {
  // 1. Default setting starts in 'auto' orientation preference (never forces rotation; landscapeMode = false)
  assert.equal(DEFAULT_SETTINGS.orientationPreference, 'auto');
  assert.equal(DEFAULT_SETTINGS.landscapeMode, false);
  assert.equal(loadSettings().orientationPreference, 'auto');
  assert.equal(loadSettings().landscapeMode, false);
  assert.equal(parseOrientationPreference(undefined, false), 'auto');
  assert.equal(parseOrientationPreference(undefined, true), 'landscape');
  assert.equal(parseOrientationPreference('portrait', true), 'portrait');
  assert.equal(parseOrientationPreference('landscape', false), 'landscape');

  // 2. Unrotated NDC mapping
  const normalRect = { left: 100, top: 50, width: 800, height: 450 };
  const centerNormal = mapClientToStageNdc(500, 275, normalRect, false);
  assert.ok(Math.abs(centerNormal.x) < 1e-6);
  assert.ok(Math.abs(centerNormal.y) < 1e-6);

  // 3. Rotated 90deg clockwise NDC mapping (portrait mobile viewport 400x800 rotated to 800x400 stage)
  // Top-right of portrait screen (clientX=400, clientY=0) is stage top-left (u=0, v=0 -> ndcX=-1, ndcY=+1)
  const rotRect = { left: 0, top: 0, width: 400, height: 800 };
  const stageTopLeft = mapClientToStageNdc(400, 0, rotRect, true);
  assert.ok(Math.abs(stageTopLeft.x - -1) < 1e-6);
  assert.ok(Math.abs(stageTopLeft.y - 1) < 1e-6);

  // Bottom-left of portrait screen (clientX=0, clientY=800) is stage bottom-right (u=1, v=1 -> ndcX=+1, ndcY=-1)
  const stageBottomRight = mapClientToStageNdc(0, 800, rotRect, true);
  assert.ok(Math.abs(stageBottomRight.x - 1) < 1e-6);
  assert.ok(Math.abs(stageBottomRight.y - -1) < 1e-6);

  // Drag delta mapping when rotated 90deg clockwise:
  // Swiping right on portrait screen (+dx) equals swiping UP in rotated landscape stage (-dy)!
  const upFlick = mapScreenDeltaToStageDelta(40, 0, true);
  assert.equal(upFlick.dx, 0);
  assert.equal(upFlick.dy, -40);
  // Swiping down on portrait screen (+dy) equals swiping RIGHT in rotated landscape stage (+dx)!
  const rightSwipe = mapScreenDeltaToStageDelta(0, 35, true);
  assert.equal(rightSwipe.dx, 35);
  assert.equal(rightSwipe.dy, 0);

  // 4. Camera rig returns distinct calibrated perspective for portrait vs landscape
  const portraitCam = computeCameraRigSolution(9 / 16, 1.54, -0.75, 0.75, 0.88);
  const landscapeCam = computeCameraRigSolution(16 / 9, 1.54, -0.75, 0.75, 0.88);
  assert.equal(portraitCam.isLandscape, false);
  assert.equal(landscapeCam.isLandscape, true);
  assert.ok(landscapeCam.fov >= 61 && landscapeCam.fov <= 69);
  assert.ok(landscapeCam.posZ > portraitCam.posZ);
});

test('Final Release: Adam 3omar dialogue bank, Jana classic radio & Tier 3 Coffee Corner, 19-asset offline manifest & ignoreFpsWarning', () => {
  // 1. Community Credits include Adam 3omar (@adam.gemawe) & Jana (@janaehab.00) with toggles enabled by default
  const adam3omar = COMMUNITY_CONTRIBUTORS.find((c) => c.id === 'adam3omar');
  const jana = COMMUNITY_CONTRIBUTORS.find((c) => c.id === 'jana');
  assert.ok(adam3omar);
  assert.equal(adam3omar.handle, '@adam.gemawe');
  assert.equal(DEFAULT_COMMUNITY_TOGGLES.adam3omar, true);
  assert.ok(jana);
  assert.equal(jana.handle, '@janaehab.00');
  assert.equal(DEFAULT_COMMUNITY_TOGGLES.jana, true);

  // 2. Massive Egyptian Street Dialogue Bank (40+ lines, never repeats back-to-back, pitch in [0.85, 1.25])
  assert.ok(
    TOTAL_DIALOGUE_LINE_COUNT >= 40,
    `expected 40+ dialogue lines, got ${TOTAL_DIALOGUE_LINE_COUNT}`,
  );
  assert.ok(EGYPTIAN_DIALOGUE_BANK.ordering.length >= 8);
  assert.ok(EGYPTIAN_DIALOGUE_BANK.waiting.length >= 8);
  assert.ok(EGYPTIAN_DIALOGUE_BANK.angry.length >= 10);
  assert.ok(EGYPTIAN_DIALOGUE_BANK.happy.length >= 8);

  const rng = makeSeededRng(3030);
  let prevLine: string | null = null;
  for (let i = 0; i < 40; i += 1) {
    const nextLine = pickNonRepeatingDialogue('angry', prevLine, rng);
    assert.notEqual(nextLine, prevLine, 'dialogue must never repeat back-to-back');
    prevLine = nextLine;
  }
  for (let id = 1; id <= 50; id += 1) {
    const pitch = getCustomerVoicePitch(id);
    assert.ok(pitch >= 0.85 && pitch <= 1.25, `pitch ${pitch} out of [0.85, 1.25]`);
  }

  // 3. Jana: Radio station Arabic labels + Tier 3 exclusive Coffee Corner lock/unlock & brewing
  assert.equal(getRadioStationLabel('om_kolthom'), '📻 شغال الآن: أم كلثوم 🎶');
  assert.equal(getRadioStationLabel('george_wasoof'), '📻 شغال الآن: جورج وسوف 🎶');
  assert.equal(getRadioStationLabel('el_hob'), '📻 شغال الآن: الحب مالي بيتنا 🎶');

  assert.equal(getSpecialUpgradeRequiredVenueTier('coffee'), 3);
  assert.equal(COFFEE_COST, 4800);
  assert.equal(COFFEE_PRICE, 20);
  assert.equal(getDrinkPrice('coffee_sada'), 20);
  assert.equal(getDrinkPrice('coffee_mazboot'), 20);
  assert.equal(getDrinkPrice('coffee_ziyada'), 20);

  let prog: PlayerProgress = {
    ...createDefaultProgress(),
    totalMoney: 50000,
    venueTier: 2,
    tutorialCompleted: true,
  };
  const lockedCoffee = purchaseSpecialUpgrade(prog, 'coffee');
  assert.equal(lockedCoffee.ok, false);
  assert.equal(lockedCoffee.reason, 'يُفتح بعد شراء: المطعم الحديث');

  prog = { ...prog, venueTier: 3 };
  const buyCoffee = purchaseSpecialUpgrade(prog, 'coffee');
  assert.equal(buyCoffee.ok, true);
  assert.equal(buyCoffee.progress.coffeeUnlocked, true);

  const state = createGameState('playing', buyCoffee.progress, 12, 90, rng);
  const brewEvs = brewEgyptianCoffee(state, 'coffee_mazboot');
  assert.equal(brewEvs[0]?.type, 'pour_complete');
  assert.equal(brewEvs[0]?.station, 'coffee_station');
  assert.equal(state.drinkPrep.activeDrink, 'coffee_mazboot');
  assert.equal(state.drinkPrep.readyToServe, true);

  // 4. Unified Offline Asset Manifest contains all 20 assets (3 GLBs + 10 SFX + 2 blips + 4 radio tracks + 1 menu groove)
  assert.equal(OFFLINE_ASSETS.length, 20);
  for (const asset of OFFLINE_ASSETS) {
    assert.ok(asset.local.startsWith('./assets/'), `local must be relative: ${asset.local}`);
    assert.ok(asset.remote.startsWith('https://'), `remote must be https: ${asset.remote}`);
  }
  assert.equal(OFFLINE_ASSET_BY_ID.menu_groove.local, './assets/audio/Market-Menu-Groove.mp3');
  assert.equal(
    OFFLINE_ASSET_BY_ID.menu_groove.remote,
    'https://sqongwsfdsebqtxgoign.supabase.co/storage/v1/object/public/tuktuk/Market%20Menu%20Groove.mp3',
  );
  assert.ok(
    fs.existsSync(path.resolve(process.cwd(), 'public/assets/audio/Market-Menu-Groove.mp3')),
    'Market-Menu-Groove.mp3 must be bundled locally under public/assets/audio/ for offline play',
  );

  // 5. Low-FPS warning ignore flag defaults cleanly to false
  assert.equal(DEFAULT_SETTINGS.ignoreFpsWarning, false);
  assert.equal(loadSettings().ignoreFpsWarning, false);
});

test('Dynamic Classic Day Timer Scaling: Days 1-9 strictly 150s (02:30), Day 10+ scales up to 300s (05:00) cap', () => {
  assert.equal(DEFAULT_SHIFT_SECONDS, 150);
  assert.equal(MAX_CLASSIC_DAY_DURATION_SECONDS, 300);

  // Days 1..9 MUST stay strictly 150s (02:30)
  for (let d = 1; d <= 9; d += 1) {
    assert.equal(
      getClassicDayDurationSeconds(d, getDailyTarget(d)),
      150,
      `Day ${d} must be strictly 150s`,
    );
  }

  // Day 10+ scales smoothly upward with level and cash target, capped at 300s (05:00)
  const day10 = getClassicDayDurationSeconds(10, getDailyTarget(10));
  const day12 = getClassicDayDurationSeconds(12, getDailyTarget(12));
  const day15 = getClassicDayDurationSeconds(15, getDailyTarget(15));
  const day20 = getClassicDayDurationSeconds(20, getDailyTarget(20));
  const day25 = getClassicDayDurationSeconds(25, getDailyTarget(25));
  const day100 = getClassicDayDurationSeconds(100, getDailyTarget(100));

  assert.equal(day10, 160);
  assert.equal(day12, 180);
  assert.equal(day15, 210);
  assert.equal(day20, 260);
  assert.equal(day25, 300);
  assert.equal(day100, 300);
  assert.ok(day10 < day12 && day12 < day15 && day15 < day20 && day20 < day25);

  // Also scales up for high cash targets even at Day 10
  assert.ok(getClassicDayDurationSeconds(10, 1600) > day10);
  assert.ok(getClassicDayDurationSeconds(10, 5000) <= MAX_CLASSIC_DAY_DURATION_SECONDS);

  // createGameState uses dynamic day duration when shiftDuration is omitted
  const prog = { ...createDefaultProgress(), tutorialCompleted: true };
  const sDay1 = createGameState('playing', prog, 1);
  assert.equal(sDay1.shiftDuration, 150);
  assert.equal(sDay1.timeRemaining, 150);

  const sDay15 = createGameState('playing', prog, 15);
  assert.equal(sDay15.shiftDuration, 210);
  assert.equal(sDay15.timeRemaining, 210);

  const sDay40 = createGameState('playing', prog, 40);
  assert.equal(sDay40.shiftDuration, 300);
  assert.equal(sDay40.timeRemaining, 300);
});

test('60 FPS Renderer Performance Profiles enforce strict DPR, shadow, frustum, and Story entity budgets', () => {
  const low = getRendererPerformanceProfile('low', 3);
  assert.equal(low.pixelRatio, 0.85);
  assert.equal(low.antialias, false);
  assert.equal(low.shadowsEnabled, false);
  assert.equal(low.cameraFar, 95);
  assert.equal(low.maxPedestrians, 6);
  assert.equal(low.maxTukTuks, 3);

  const med = getRendererPerformanceProfile('medium', 3);
  assert.equal(med.pixelRatio, 1.15);
  assert.equal(med.antialias, true);
  assert.equal(med.shadowsEnabled, false);
  assert.equal(med.cameraFar, 95);
  assert.equal(med.maxPedestrians, 9);
  assert.equal(med.maxTukTuks, 3);

  const high = getRendererPerformanceProfile('high', 3);
  assert.equal(high.pixelRatio, 1.5);
  assert.equal(high.antialias, true);
  assert.equal(high.shadowsEnabled, true);
  assert.equal(high.shadowMapSize, 512);
  assert.equal(high.cameraFar, 130);
  assert.equal(high.maxPedestrians, 12);
  assert.equal(high.maxTukTuks, 4);

  const highNoShadows = getRendererPerformanceProfile('high', 3, { disableShadows: true });
  assert.equal(highNoShadows.shadowsEnabled, false);
});

test('User-controlled orientation helpers obey auto/portrait/landscape choices and rotate 90deg on locked portrait phones', () => {
  // Classic / App layout resolution
  assert.equal(resolveEffectiveLandscape('portrait', 1280, 720), false);
  assert.equal(resolveEffectiveLandscape('portrait', 390, 844), false);
  assert.equal(resolveEffectiveLandscape('landscape', 1280, 720), true);
  assert.equal(resolveEffectiveLandscape('landscape', 390, 844), true);
  assert.equal(resolveEffectiveLandscape('auto', 1280, 720), true);
  assert.equal(resolveEffectiveLandscape('auto', 390, 844), false);

  // Stage geometry + 90-degree fallback rotation when Landscape is chosen on a portrait phone
  assert.deepEqual(resolveOrientationStage('landscape', 390, 844), {
    isLandscapeLayout: true,
    isRotated90: true,
    stageWidth: 844,
    stageHeight: 390,
  });
  assert.deepEqual(resolveOrientationStage('landscape', 844, 390), {
    isLandscapeLayout: true,
    isRotated90: false,
    stageWidth: 844,
    stageHeight: 390,
  });
  assert.deepEqual(resolveOrientationStage('portrait', 390, 844), {
    isLandscapeLayout: false,
    isRotated90: false,
    stageWidth: 390,
    stageHeight: 844,
  });
  assert.deepEqual(resolveOrientationStage('auto', 390, 844), {
    isLandscapeLayout: false,
    isRotated90: false,
    stageWidth: 390,
    stageHeight: 844,
  });

  // Story Mode layout resolution (uses full rotated landscape stage when landscape is chosen on portrait phone)
  assert.equal(resolveStoryIsPortrait('portrait', 1280, 720), true);
  assert.equal(resolveStoryIsPortrait('portrait', 844, 390), true);
  assert.equal(resolveStoryIsPortrait('portrait', 390, 844), true);
  assert.equal(resolveStoryIsPortrait('landscape', 1280, 720), false);
  assert.equal(resolveStoryIsPortrait('landscape', 844, 390), false);
  assert.equal(resolveStoryIsPortrait('landscape', 390, 844), false);
  assert.equal(resolveStoryIsPortrait('auto', 1280, 720), false);
  assert.equal(resolveStoryIsPortrait('auto', 844, 390), false);
  assert.equal(resolveStoryIsPortrait('auto', 390, 844), true);
});

test('PWA Offline Packaging: manifest, SW cache name, self-hosted Cairo fonts & offline assets', () => {
  assert.equal(OFFLINE_CACHE_NAME, 'kebda-master-offline-v3');

  const root = process.cwd();
  const manifestRaw = fs.readFileSync(path.join(root, 'public', 'manifest.webmanifest'), 'utf8');
  const manifest = JSON.parse(manifestRaw) as {
    short_name: string;
    display: string;
    orientation: string;
    start_url: string;
    scope: string;
    icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
  };

  assert.ok(manifest.short_name.length <= 12);
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.orientation, 'any');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');

  const anyIcons = manifest.icons.filter((i) => i.purpose === 'any');
  const maskableIcons = manifest.icons.filter((i) => i.purpose === 'maskable');
  assert.ok(anyIcons.length >= 2);
  assert.ok(maskableIcons.length >= 1);
  for (const icon of manifest.icons) {
    assert.notEqual(icon.purpose, 'any maskable');
    assert.equal(icon.type, 'image/png');
    const rel = icon.src.replace(/^\.\//, '');
    assert.equal(fs.existsSync(path.join(root, 'public', rel)), true, `missing icon ${rel}`);
  }
  assert.equal(fs.existsSync(path.join(root, 'public', 'apple-touch-icon.png')), true);

  const swText = fs.readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');
  assert.ok(swText.includes(OFFLINE_CACHE_NAME));
  assert.ok(swText.includes('offline-precache.json'));

  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('manifest.webmanifest'));
  assert.ok(indexHtml.includes('apple-touch-icon.png'));
  assert.equal(indexHtml.includes('fonts.googleapis.com'), false);
  assert.equal(indexHtml.includes('fonts.gstatic.com'), false);
});

test('Community Credits includes Adam (@adam878443) with toggle support while keeping all prior contributors', () => {
  assert.equal(DEFAULT_COMMUNITY_TOGGLES.adam878443, true);
  const adam = COMMUNITY_CONTRIBUTORS.find((c) => c.id === 'adam878443');
  assert.ok(adam, 'Adam (@adam878443) contributor entry must exist');
  assert.equal(adam.name, 'آدم');
  assert.equal(adam.handle, '@adam878443');
  assert.equal(adam.toggleId, 'adam878443');
  assert.ok(adam.featureTitle.includes('رش المية بالخرطوم قدام المحل كل يوم الصبح'));

  // Preserve previous contributors
  assert.ok(COMMUNITY_CONTRIBUTORS.some((c) => c.id === 'adam3omar'));
  assert.ok(COMMUNITY_CONTRIBUTORS.some((c) => c.id === 'yassin'));
  assert.ok(COMMUNITY_CONTRIBUTORS.some((c) => c.id === 'farida'));

  const parsedOff = parseCommunityToggles({ adam878443: false });
  assert.equal(parsedOff.adam878443, false);
  const parsedDefault = parseCommunityToggles({});
  assert.equal(parsedDefault.adam878443, true);
});

test('GLB safe texture helpers trim trailing GLB alignment padding and avoid blob URLs', () => {
  // Synthetic minimal PNG ending with IEND + 3 trailing GLB alignment padding bytes
  const cleanPng = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // PNG header
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, // IHDR len + tag
    0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0, // 13-byte IHDR data
    0x90, 0x77, 0x53, 0xde, // CRC
    0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82, // IEND
  ]);
  const paddedPng = new Uint8Array([...cleanPng, 0x00, 0x00, 0x00]);
  const trimmed = trimPngTrailingPadding(paddedPng);
  assert.equal(trimmed.byteLength, cleanPng.byteLength);
  assert.deepEqual(trimmed, cleanPng);
  assert.equal(trimPngTrailingPadding(cleanPng).byteLength, cleanPng.byteLength);

  // Non-PNG bytes (JPEG header) must pass through unmodified
  const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(trimPngTrailingPadding(jpegBytes), jpegBytes);

  // Data URL base64 encoding round-trips cleanly without blob URLs
  const dataUrl = uint8ArrayToDataUrl(cleanPng, 'image/png');
  assert.ok(dataUrl.startsWith('data:image/png;base64,'));
  const decoded = Buffer.from(dataUrl.replace('data:image/png;base64,', ''), 'base64');
  assert.deepEqual(new Uint8Array(decoded), cleanPng);

  // Verify real bundled GLB assets trim cleanly to PNG IEND
  const root = process.cwd();
  for (const modelName of ['fino.glb', 'tuktuk.glb', 'street.glb']) {
    const buf = fs.readFileSync(path.join(root, 'public', 'assets', 'models', modelName));
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const jsonLen = dv.getUint32(12, true);
    const jsonChunk = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) as {
      images?: Array<{ bufferView?: number; mimeType?: string }>;
      bufferViews?: Array<{ byteOffset?: number; byteLength: number }>;
    };
    const binStart = 20 + jsonLen + 8;
    const embeddedImages = (jsonChunk.images || []).filter((img) => img.bufferView !== undefined);
    assert.ok(embeddedImages.length > 0, `${modelName} should contain embedded image bufferViews`);
    for (const img of embeddedImages) {
      const bv = jsonChunk.bufferViews?.[img.bufferView!];
      assert.ok(bv);
      const start = binStart + (bv.byteOffset || 0);
      const rawImgBytes = new Uint8Array(buf.subarray(start, start + bv.byteLength));
      const cleanImgBytes = trimPngTrailingPadding(rawImgBytes);
      const tailHex = Buffer.from(cleanImgBytes.subarray(cleanImgBytes.length - 8)).toString('hex');
      assert.equal(tailHex, '49454e44ae426082', `${modelName} trimmed image must end on PNG IEND`);
    }
  }

  // Ensure none of the 3D scene model loaders rely on resolveBlobUrl
  for (const loaderFile of ['finoLoader.ts', 'tuktukLoader.ts', 'streetLoader.ts']) {
    const srcText = fs.readFileSync(path.join(root, 'src', 'game', 'scene', loaderFile), 'utf8');
    assert.equal(srcText.includes('resolveBlobUrl'), false, `${loaderFile} must not use resolveBlobUrl`);
    assert.ok(srcText.includes('parseGlbBufferWithSafeTextures'));
  }
});


