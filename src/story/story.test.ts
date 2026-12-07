import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceTukTukDeadlockState,
  CART_BACK_WORKSPACE_M,
  CITY_LANDMARKS,
  CLEAR_ROAD_RECTS,
  computeTukTukSeparationFactor,
  doesBoxOverlapClearRoad,
  isPointInClearRoad,
  MARKET_NORTH_FACADE_Z,
  MARKET_SOUTH_FACADE_Z,
  OLD_ALLEY_START_APT_EAST_X,
  SHOP_AWNING_TOP_Y,
  SHOP_BALCONY_MIN_Y,
  SHOP_SIGN_BOTTOM_Y,
  SHOP_SIGN_TOP_Y,
  SHOP_SIGN_Z,
  TUKTUK_DEADLOCK_TIMEOUT_SEC,
  TUKTUK_MIN_SEPARATION_M,
  TUKTUK_ROAD_LOOPS,
  TUKTUK_ROUTE_SPECS,
} from './CityBuilder';
import {
  compactSingleFileQueue,
  CUSTOMER_SPEECH_DURATION_SEC,
  MAX_QUEUE_SLOTS,
  QUEUE_SLOT_OFFSETS_Z,
  QUEUE_SLOT_SPACING_Z,
} from './CityCustomerManager';
import {
  evaluateAnalogJoystickMotion,
  FPS_EYE_HEIGHT,
  PUBG_JOYSTICK_RADIUS,
} from './FirstPersonController';
import {
  BALADI_COLLIDER_BOUNDS,
  BALADI_STACK_POS,
  COOKING_INTERACT_REACH_M,
  FINO_COLLIDER_BOUNDS,
  FINO_STACK_POS,
  getVenueAnchorForTier,
} from './InWorldKitchenRig';
import {
  advanceGrillSlots,
  applyToppingToHeld,
  BATCH_PORTIONS,
  calculateOrderPrice,
  computeAttractionChance,
  createInitialGrillSlots,
  DINE_AND_DASH_CHANCE,
  discardHeldItem,
  dropMeatOnGrill,
  evaluateOrderChecklist,
  evaluateSandwichDelivery,
  formatHeldItemArabic,
  FRESHNESS_DURATION_SEC,
  generateCustomerOrder,
  HeldItemState,
  pickUpBread,
  scoopMeatFromGrill,
  shouldTriggerDineAndDash,
  stirGrillSlot,
  STORY_SANDWICH_MAX_PRICE,
  STORY_SANDWICH_MIN_PRICE,
  WARNING_DURATION_SEC,
} from './liveCookingLogic';
import {
  advanceHoseSprayPatches,
  computeWetPatchVisibility,
  createInitialHosePatches,
  HOSE_BLESSING_ATTRACTION_BONUS,
  HOSE_BLESSING_PAYOUT_MULTIPLIER,
  HOSE_LOCAL_POS,
  HOSE_PATCH_SPECS,
  HOSE_SPRAY_COMPLETE_SECONDS,
  isMorningHoseBlessingActive,
  isMorningHoseCleanedToday,
  pickHoseSplashPedestrianLine,
  shouldShowMorningHoseHint,
} from './morningHoseLogic';
import {
  advanceStoryClock,
  formatStoryTimeArabic,
  sampleDayLighting,
  STORY_DAY_DURATION_SECONDS,
  STORY_DAY_END_HOUR,
  STORY_DAY_START_HOUR,
} from './storyDayCycle';
import {
  clampPitch,
  computeHeadBob,
  findBestInteractivePoint,
  FPS_MAX_PITCH_RAD,
  FPS_PLAYER_RADIUS,
  resolveAABBCollision,
} from './storyPhysics';
import {
  advanceContractProgress,
  appendWalletTransaction,
  applyMarketShopPurchase,
  applyQahwaRestHour,
  buildMorningPhoneMessages,
  computeSpatialSizzleGain,
  computeVitalDrain,
  createInitialPhoneChats,
  declineNeighborhoodContract,
  EXPRESS_DELIVERY_FEE,
  EXPRESS_DELIVERY_SECONDS,
  EXTRAS_CRATE_AMOUNT,
  EXTRAS_CRATE_PRICE,
  generateDailyContracts,
  generateReviewForDelivery,
  getCookingSpeedMultiplier,
  getExpressDeliveryCost,
  getLowStockWarning,
  getMarketProductsForShop,
  getMeatCratePrice,
  getMovementSpeedMultiplier,
  getRestockCrateAmount,
  getRestockCrateBasePrice,
  getRushHourStatus,
  getSleepRecoveryForHousing,
  getStockCratesForShop,
  MAX_BREAD_STOCK,
  MAX_DAILY_SPICE_BONUS_PCT,
  MAX_EXTRAS_STOCK,
  MAX_MEAT_STOCK,
  shouldAutoRefillUncleAhmedStock,
} from './storyLifeSim';
import {
  buyStoryBusinessTier,
  buyStoryEquipment,
  buyStoryHousingTier,
  buyStoryIngredient,
  canExitApartment,
  createNewStorySave,
  DEFAULT_STORY_PLAYER_NAME,
  DREAM_VILLA_GOAL_CASH,
  getChapter1EvictionCutscene,
  getChapter7WeddingFinaleCutscene,
  getStorySalePayout,
  getUnlockableItemsForShop,
  injectPlayerName,
  isReadyForDreamVillaFinale,
  sanitizeStoryPlayerName,
  shouldTriggerChapter6Outage,
  storySaveToPlayerProgress,
} from './storySave';
import { computeStoryPhoneLayout } from './storyPhoneLayout';

test('Story player name sanitization, default fallback, and dynamic dialogue injection', () => {
  assert.equal(sanitizeStoryPlayerName(''), DEFAULT_STORY_PLAYER_NAME);
  assert.equal(sanitizeStoryPlayerName('   '), DEFAULT_STORY_PLAYER_NAME);
  assert.equal(sanitizeStoryPlayerName('  أحمد   سعد  '), 'أحمد سعد');
  assert.equal(injectPlayerName('أهلاً يا {playerName}!', 'كريم'), 'أهلاً يا كريم!');

  const ch1Lines = getChapter1EvictionCutscene('يوسف');
  assert.equal(ch1Lines.length, 4);
  assert.ok(ch1Lines[1].text.includes('يوسف'), 'Landlord line must inject custom player name');

  const ch7Lines = getChapter7WeddingFinaleCutscene('يوسف', [0, 1, 0]);
  assert.equal(ch7Lines.length, 3);
  assert.ok(ch7Lines[0].text.includes('يوسف'));
  assert.ok(ch7Lines[1].text.includes('يوسف'));
});

test('Chapter 1 exit door lock requires both clothes and food collected', () => {
  const fresh = createNewStorySave('مالك');
  assert.equal(canExitApartment(fresh.chapter1), false);
  assert.equal(canExitApartment({ ...fresh.chapter1, clothesCollected: true }), false);
  assert.equal(canExitApartment({ ...fresh.chapter1, foodCollected: true }), false);
  assert.equal(
    canExitApartment({ ...fresh.chapter1, clothesCollected: true, foodCollected: true }),
    true,
  );
});

test('FPS physics: 1.75m eye height, 0.32m radius, pitch clamping, sliding AABB collision, and PUBG analog joystick', () => {
  assert.equal(FPS_EYE_HEIGHT, 1.75);
  assert.equal(FPS_PLAYER_RADIUS, 0.32);
  assert.equal(clampPitch(3.0), FPS_MAX_PITCH_RAD);
  assert.equal(clampPitch(-3.0), -FPS_MAX_PITCH_RAD);

  const wall = { minX: 2, maxX: 4, minZ: -5, maxZ: 5 };
  const res = resolveAABBCollision(1.5, 0, 2.5, 1.2, [wall]);
  assert.equal(res.collidedX, true);
  assert.ok(res.x <= 2 - 0.31, 'Player must stop cleanly outside wall X');
  assert.equal(res.z, 1.2, 'Player must slide smoothly along Z axis');

  // PUBG-style Virtual Analog Joystick: deadzone, smooth walk, >85% upward auto-sprint, sprint lock
  const idleJoy = evaluateAnalogJoystickMotion(0, 0.08, false);
  assert.equal(idleJoy.speedFactor, 0);
  assert.equal(idleJoy.autoSprint, false);

  const gentleWalk = evaluateAnalogJoystickMotion(0, -0.5, false);
  assert.ok(gentleWalk.speedFactor > 0.3 && gentleWalk.speedFactor < 0.85);
  assert.equal(gentleWalk.autoSprint, false);

  const autoSprint = evaluateAnalogJoystickMotion(0, -0.92, false);
  assert.equal(autoSprint.autoSprint, true);
  assert.ok(autoSprint.moveForward > 0.85);

  const lockedSprint = evaluateAnalogJoystickMotion(0, 0, true);
  assert.equal(lockedSprint.autoSprint, true);
  assert.equal(lockedSprint.moveForward, 1);
  assert.equal(PUBG_JOYSTICK_RADIUS, 56);

  const points = [
    { id: 'wardrobe', label: 'الدولاب', position: { x: 0, y: 1, z: -2.0 }, enabled: true },
    { id: 'far', label: 'بعيد', position: { x: 0, y: 1, z: -6.0 }, enabled: true },
  ];
  // Looking straight along -Z should target wardrobe within 2.6m
  const hit = findBestInteractivePoint({ x: 0, y: 1.75, z: 0 }, 0, -1, points);
  assert.equal(hit?.id, 'wardrobe');

  // Looking away (+Z) should not target wardrobe behind player
  const miss = findBestInteractivePoint({ x: 0, y: 1.75, z: 0 }, 0, 1, points);
  assert.equal(miss, null);

  const bob = computeHeadBob(Math.PI / 4, 1);
  assert.ok(Math.abs(bob.yOffset) > 0);
});

test('7-minute Day/Night cycle advances 08:00 ص -> 11:00 م smoothly and formats Arabic clock', () => {
  assert.equal(formatStoryTimeArabic(8.0), '08:00 ص');
  assert.equal(formatStoryTimeArabic(12.5), '12:30 م');
  assert.equal(formatStoryTimeArabic(23.0), '11:00 م');

  const afterFullDay = advanceStoryClock(STORY_DAY_START_HOUR, STORY_DAY_DURATION_SECONDS);
  assert.equal(afterFullDay, STORY_DAY_END_HOUR);

  const noon = sampleDayLighting(13.0);
  const night = sampleDayLighting(21.0);
  assert.equal(noon.phase, 'noon');
  assert.equal(noon.isNight, false);
  assert.equal(night.phase, 'night');
  assert.equal(night.isNight, true);
  assert.ok(night.lampEmissiveIntensity > 1.0, 'Streetlamps must light up at night');
});

test('Story economy, shops, Chapter 6 outage trigger, Tier 3 & Chapter 7 finale gating', () => {
  let save = createNewStorySave('عمر');

  // Uncle Ahmed's 60% split
  assert.equal(getStorySalePayout(100, 0, 0).netAmount, 60);
  // Own cart 100% + Rooftop +10% tip bonus
  assert.equal(getStorySalePayout(100, 1, 1).netAmount, 110);
  // Small Shop +35% + Chapter 6 2x outage night
  assert.equal(getStorySalePayout(100, 2, 0, true).netAmount, 270);
  // Tier 3 Modern Restaurant +75%
  assert.equal(getStorySalePayout(100, 3, 0).netAmount, 175);

  // Give cash and verify Butcher + Equipment + Broker upgrades
  save.cash = 100000;
  const sogoqRes = buyStoryIngredient(save, 'sogoq');
  assert.equal(sogoqRes.ok, true);
  save = sogoqRes.save;
  assert.ok(save.unlockedIngredients.includes('sogoq'));

  // Tier 2 item (hawawshi) must stay locked while businessTier < 2
  const lockedHawawshi = buyStoryIngredient(save, 'hawawshi');
  assert.equal(lockedHawawshi.ok, false);

  const eqRes = buyStoryEquipment(save, 'grill_speed');
  assert.equal(eqRes.ok, true);
  save = eqRes.save;
  assert.equal(save.equipment.grillSpeedLevel, 1);

  // Buy Tier 1 -> Tier 2 business
  save = buyStoryBusinessTier(save, 1).save;
  assert.equal(save.businessTier, 1);
  save = buyStoryBusinessTier(save, 2).save;
  assert.equal(save.businessTier, 2);

  // Chapter 6 Outage triggers at 18:30 with Tier 2 & >= 40,000 EGP
  save.timeOfDayHours = 18.6;
  assert.equal(shouldTriggerChapter6Outage(save), true);

  // Buy Tier 3 Modern Restaurant & check coffee unlock + Dream Villa finale trigger
  save.cash = 220000;
  save = buyStoryBusinessTier(save, 3).save;
  assert.equal(save.businessTier, 3);
  assert.equal(isReadyForDreamVillaFinale(save), true);

  const coffeeRes = buyStoryIngredient(save, 'coffee');
  assert.equal(coffeeRes.ok, true);
  save = coffeeRes.save;

  const progress = storySaveToPlayerProgress(save);
  assert.equal(progress.coffeeUnlocked, true);
  assert.equal(progress.venueTier, 3);

  save.cash = DREAM_VILLA_GOAL_CASH;
  const villaRes = buyStoryHousingTier(save, 3);
  assert.equal(villaRes.ok, true);
  assert.equal(villaRes.triggersFinale, true);
  assert.equal(villaRes.save.housingTier, 3);
});

test('Live in-world first-person cooking: grill phases, sandwich assembly, delivery payout, and pedestrian attraction', () => {
  let slots = createInitialGrillSlots(false);
  assert.equal(slots.length, 4);

  // Drop kebda onto slot 0
  const drop = dropMeatOnGrill(slots, 'kebda');
  assert.equal(drop.ok, true);
  assert.equal(drop.slotIndex, 0);
  slots = drop.slots;
  assert.equal(slots[0].phase, 'cooking');

  // Cannot scoop while still raw/cooking
  let held: HeldItemState = { kind: 'none' };
  const breadRes = pickUpBread(held, 'fino');
  assert.equal(breadRes.ok, true);
  held = breadRes.held;
  assert.equal(formatHeldItemArabic(held), 'رغيف فينو فاضي 🥖');

  const earlyScoop = scoopMeatFromGrill(slots, held, 0);
  assert.equal(earlyScoop.ok, false);

  // Advance until cooked (level 0 takes 5.4s) -> 4-portion batch ready!
  assert.equal(BATCH_PORTIONS, 4);
  assert.equal(FRESHNESS_DURATION_SEC, 60);
  assert.equal(WARNING_DURATION_SEC, 20);
  const cookedStep = advanceGrillSlots(slots, 5.5, 0);
  assert.deepEqual(cookedStep.newlyCooked, [0]);
  slots = cookedStep.slots;
  assert.equal(slots[0].phase, 'cooked');
  assert.equal(slots[0].portionsRemaining, 4);

  // Scoop 1st sandwich from 4-portion batch (4 -> 3)
  const scoop1 = scoopMeatFromGrill(slots, held, 0);
  assert.equal(scoop1.ok, true);
  assert.equal(scoop1.portionsLeft, 3);
  slots = scoop1.slots;
  held = scoop1.held;
  assert.equal(slots[0].phase, 'cooked');
  assert.equal(slots[0].portionsRemaining, 3);

  // Add tahina & pickles to held sandwich
  const t1 = applyToppingToHeld(held, 'tahina');
  assert.equal(t1.ok, true);
  held = t1.held;
  const t2 = applyToppingToHeld(held, 'pickles');
  assert.equal(t2.ok, true);
  held = t2.held;
  assert.equal(formatHeldItemArabic(held), 'فينو كبدة + طحينة ومخلل');

  // Scoop remaining 3 portions (3 -> 2 -> 1 -> empty)
  for (let expectedLeft = 2; expectedLeft >= 0; expectedLeft -= 1) {
    const freshBread = pickUpBread({ kind: 'none' }, 'baladi').held;
    const nextScoop = scoopMeatFromGrill(slots, freshBread, 0);
    assert.equal(nextScoop.ok, true);
    assert.equal(nextScoop.portionsLeft, expectedLeft);
    slots = nextScoop.slots;
  }
  assert.equal(slots[0].phase, 'empty');
  assert.equal(slots[0].portionsRemaining, 0);

  // Evaluate delivery: rejects wrong bread/meat, pays 60% at Uncle Ahmed's (Tier 0) vs 100% at Tier 1
  const saveTier0 = createNewStorySave('يوسف');
  const wrongOrder = {
    bread: 'baladi' as const,
    meat: 'kebda' as const,
    toppings: ['tahina' as const],
    basePrice: 17,
    requestLine: 'بلدي كبدة',
    customerName: 'أبو حميد',
  };
  assert.equal(evaluateSandwichDelivery(held, wrongOrder, 0.8, saveTier0).ok, false);

  const exactOrder = {
    bread: 'fino' as const,
    meat: 'kebda' as const,
    toppings: ['tahina' as const, 'pickles' as const],
    basePrice: 19,
    requestLine: 'فينو كبدة بالطحينة والمخلل',
    customerName: 'أبو حميد',
  };
  const paidTier0 = evaluateSandwichDelivery(held, exactOrder, 0.8, saveTier0);
  assert.equal(paidTier0.ok, true);
  assert.equal(paidTier0.exactExtras, true);
  // gross = 19 + 3 (speed) + 2 (exact) = 24 -> 60% = Math.round(14.4) = 14
  assert.equal(paidTier0.payout, 14);

  const saveTier1 = { ...saveTier0, businessTier: 1 as const };
  const paidTier1 = evaluateSandwichDelivery(held, exactOrder, 0.8, saveTier1);
  assert.equal(paidTier1.payout, 24);

  // Realistic 60s freshness + 20s warning + interactive stirring reset + 80s burn & trash discard
  slots = dropMeatOnGrill(slots, 'sogoq').slots;
  slots = advanceGrillSlots(slots, 6.0, 0).slots;
  assert.equal(slots[0].phase, 'cooked');

  // After 30s untouched: STILL fresh & cooked (zero instant burning!)
  slots = advanceGrillSlots(slots, 30.0, 0).slots;
  assert.equal(slots[0].phase, 'cooked');

  // After another 31s (total 61s): enters 'warning' phase ("تحتاج تقليب 🔄")
  const warnStep = advanceGrillSlots(slots, 31.0, 0);
  assert.deepEqual(warnStep.newlyWarning, [0]);
  slots = warnStep.slots;
  assert.equal(slots[0].phase, 'warning');

  // Stirring resets freshness timer back to 0 and returns phase to 'cooked'!
  const stirred = stirGrillSlot(slots, 0);
  assert.equal(stirred.ok, true);
  slots = stirred.slots;
  assert.equal(slots[0].phase, 'cooked');
  assert.equal(slots[0].freshnessElapsed, 0);

  // Leaving completely untouched for 81s (60s fresh + 20s warning) burns the batch
  const after60 = advanceGrillSlots(slots, 61.0, 0);
  assert.equal(after60.slots[0].phase, 'warning');
  const burnStep = advanceGrillSlots(after60.slots, 20.5, 0);
  assert.deepEqual(burnStep.newlyBurnt, [0]);
  slots = burnStep.slots;
  assert.equal(slots[0].phase, 'burnt');
  const burntPick = scoopMeatFromGrill(slots, { kind: 'none' }, 0);
  assert.equal(burntPick.ok, true);
  assert.equal(burntPick.held.kind, 'burnt_meat');
  assert.equal(discardHeldItem(burntPick.held).held.kind, 'none');

  // Pedestrian attraction probability
  assert.equal(
    computeAttractionChance({
      isShopOpen: false,
      starRating: 5,
      timeOfDayHours: 9.5,
      muteCallerUnlocked: true,
      openQueueSlots: 4,
    }),
    0,
  );
  const morningChance = computeAttractionChance({
    isShopOpen: true,
    starRating: 4.5,
    timeOfDayHours: 9.5,
    muteCallerUnlocked: true,
    openQueueSlots: 3,
  });
  const afternoonChance = computeAttractionChance({
    isShopOpen: true,
    starRating: 3.0,
    timeOfDayHours: 14.0,
    muteCallerUnlocked: false,
    openQueueSlots: 3,
  });
  assert.ok(morningChance > afternoonChance, 'Morning blessing + high stars + mute caller must attract more pedestrians');

  const generated = generateCustomerOrder(['kebda', 'sogoq'], () => 0.2);
  assert.equal(generated.meat, 'kebda');
  assert.equal(generated.bread, 'fino');
});

test('City road grid integrity: 180m grid, zero road overlap for props/shops/homes, and Tuk-Tuk anti-stacking separation', () => {
  // Old Alley dumpster, cardboard bed, benefactor, and spawn must sit 100% OFF asphalt road lanes
  assert.equal(
    doesBoxOverlapClearRoad(
      CITY_LANDMARKS.alleyDumpster.x - 0.8,
      CITY_LANDMARKS.alleyDumpster.x + 0.8,
      CITY_LANDMARKS.alleyDumpster.z - 1.1,
      CITY_LANDMARKS.alleyDumpster.z + 1.1,
    ),
    false,
    'Blue dumpster must stay off asphalt',
  );
  assert.equal(
    doesBoxOverlapClearRoad(
      CITY_LANDMARKS.cardboardBed.x - 0.59,
      CITY_LANDMARKS.cardboardBed.x + 0.59,
      CITY_LANDMARKS.cardboardBed.z - 0.96,
      CITY_LANDMARKS.cardboardBed.z + 0.96,
    ),
    false,
    'Cardboard bed must stay on West sidewalk off asphalt',
  );
  assert.equal(
    isPointInClearRoad(CITY_LANDMARKS.alleySpawn.x, CITY_LANDMARKS.alleySpawn.z),
    false,
    'Alley spawn must be on sidewalk',
  );
  assert.equal(
    isPointInClearRoad(CITY_LANDMARKS.benefactorSpot.x, CITY_LANDMARKS.benefactorSpot.z),
    false,
    'Benefactor must stand on sidewalk',
  );

  // Commercial street shops & residential doors must sit on sidewalks, off asphalt lanes
  for (const key of ['butcherShop', 'equipmentShop', 'brokerShop', 'rooftopDoor', 'apartmentDoor'] as const) {
    const lm = CITY_LANDMARKS[key];
    assert.equal(isPointInClearRoad(lm.x, lm.z), false, `Landmark ${key} must be off asphalt road`);
  }

  // Central Square plaza center must be 100% car-free (no CLEAR_ROAD_RECTS running through Uncle Ahmed's cart!)
  assert.equal(
    isPointInClearRoad(CITY_LANDMARKS.uncleAhmedCart.x, CITY_LANDMARKS.uncleAhmedCart.z),
    false,
    'Uncle Ahmed cart plaza must be car-free',
  );
  assert.equal(
    isPointInClearRoad(CITY_LANDMARKS.playerBusinessPlot.x, CITY_LANDMARKS.playerBusinessPlot.z),
    false,
    'Player business plot must be car-free',
  );

  // Every Tuk-Tuk waypoint and segment midpoint must stay strictly inside CLEAR_ROAD_RECTS
  // and NEVER enter the pedestrian Market Street corridor (x ∈ [-40, 40], z ∈ [-5, 5])
  assert.ok(CLEAR_ROAD_RECTS.length >= 8);
  assert.equal(TUKTUK_ROAD_LOOPS.length, 5);
  for (const loop of TUKTUK_ROAD_LOOPS) {
    for (let i = 0; i < loop.length; i += 1) {
      const a = loop[i];
      const b = loop[(i + 1) % loop.length];
      assert.equal(isPointInClearRoad(a[0], a[1]), true, `Tuk-Tuk waypoint (${a[0]}, ${a[1]}) must be on road`);
      assert.equal(
        Math.abs(a[0]) < 40 && Math.abs(a[1]) < 6,
        false,
        `Tuk-Tuk waypoint (${a[0]}, ${a[1]}) must stay outside pedestrian Market Street`,
      );
      const midX = (a[0] + b[0]) / 2;
      const midZ = (a[1] + b[1]) / 2;
      assert.equal(isPointInClearRoad(midX, midZ), true, `Tuk-Tuk segment midpoint (${midX}, ${midZ}) must be on road`);
    }
  }

  // Deadlock-free one-way Tuk-Tuk traffic: same-lane forward check (dot > 0.7, 6.5m) + 2.5s failsafe!
  assert.equal(TUKTUK_MIN_SEPARATION_M, 6.5);
  assert.equal(TUKTUK_DEADLOCK_TIMEOUT_SEC, 2.5);
  assert.equal(TUKTUK_ROUTE_SPECS.length, 5);

  const blockedSameLane = computeTukTukSeparationFactor(
    0,
    0,
    0,
    1,
    [{ x: 0, z: 5.4, fwdX: 0, fwdZ: 1, laneId: 0 }],
    TUKTUK_MIN_SEPARATION_M,
    0,
  );
  assert.equal(blockedSameLane, 0, 'Tuk-Tuk must stop when same-lane Tuk-Tuk is < 6.5m directly ahead');

  const adjacentLaneClear = computeTukTukSeparationFactor(
    0,
    0,
    0,
    1,
    [{ x: 4.0, z: 3.0, fwdX: 0, fwdZ: 1, laneId: 1 }],
    TUKTUK_MIN_SEPARATION_M,
    0,
  );
  assert.equal(adjacentLaneClear, 1, 'Tuk-Tuk must ignore parallel-lane vehicles to prevent deadlocks');

  const clearAhead = computeTukTukSeparationFactor(
    0,
    0,
    0,
    1,
    [{ x: 0, z: 14.0, fwdX: 0, fwdZ: 1, laneId: 0 }, { x: 0, z: -3.0, fwdX: 0, fwdZ: 1, laneId: 0 }],
    TUKTUK_MIN_SEPARATION_M,
    0,
  );
  assert.equal(clearAhead, 1, 'Tuk-Tuk drives at full speed when vehicle is behind or far ahead');

  // 2.5-second anti-deadlock failsafe kicks in if stuck without player blocking
  let dl = advanceTukTukDeadlockState(0, false, 0, 0, 1.5);
  assert.equal(dl.forceMove, false);
  dl = advanceTukTukDeadlockState(0, false, dl.stoppedTime, dl.escapeTimer, 1.1);
  assert.equal(dl.forceMove, true, '2.5s anti-deadlock failsafe must break any traffic stall');
  const blockedByPlayer = advanceTukTukDeadlockState(0, true, 2.4, 0, 0.5);
  assert.equal(blockedByPlayer.forceMove, false, 'Tuk-Tuk must stay stopped when player stands ahead');

  // Dynamic moving Tuk-Tuk collider prevents player from walking through Tuk-Tuk body
  const tukTukBox = { minX: -0.95, maxX: 0.95, minZ: -1.45, maxZ: 1.45 };
  const bodyHit = resolveAABBCollision(0, 2.2, 0, 0.5, [tukTukBox]);
  assert.equal(bodyHit.collidedZ, true);
  assert.ok(bodyHit.z >= 1.45 + 0.31, 'Player must collide cleanly with Tuk-Tuk dynamic AABB');

  // Customer Order UI pure recipe checklist matcher
  const sampleOrder = {
    id: 'ord_test_1',
    customerName: 'كريم',
    bread: 'fino' as const,
    meat: 'kebda' as const,
    toppings: ['tahina' as const, 'pickles' as const],
    basePrice: 38,
    requestLine: 'واحد كبدة فينو بالطحينة والمخلل',
  };
  const breadOnly = evaluateOrderChecklist(sampleOrder, {
    kind: 'sandwich',
    bread: 'fino',
    meat: null,
    toppings: [],
  });
  assert.equal(breadOnly.breadMatched, true);
  assert.equal(breadOnly.meatMatched, false);
  assert.equal(breadOnly.readyToServe, false);

  const exactMatch = evaluateOrderChecklist(sampleOrder, {
    kind: 'sandwich',
    bread: 'fino',
    meat: 'kebda',
    toppings: ['tahina', 'pickles'],
  });
  assert.equal(exactMatch.readyToServe, true);
  assert.equal(exactMatch.exactPerfect, true);
  assert.equal(exactMatch.matchedToppings.length, 2);

  // Cardboard bed must sit >= 1.2m clear of Old Alley apartment east facade (ZERO wall clipping!)
  const bedLeftEdge = CITY_LANDMARKS.cardboardBed.x - 0.58;
  assert.ok(
    bedLeftEdge - OLD_ALLEY_START_APT_EAST_X >= 1.2,
    `Cardboard bed left edge (${bedLeftEdge}) must be >= 1.2m clear of building facade (${OLD_ALLEY_START_APT_EAST_X})`,
  );

  // Generous 4.5m effortless cooking reach, 1.45m wall-backed workspace & Market Street queue clearance
  assert.equal(COOKING_INTERACT_REACH_M, 4.5);
  assert.equal(CART_BACK_WORKSPACE_M, 1.45);
  assert.equal(MARKET_NORTH_FACADE_Z, -4.9);
  assert.equal(MARKET_SOUTH_FACADE_Z, 4.9);
  const tier0Anchor = getVenueAnchorForTier(0);
  const tier1Anchor = getVenueAnchorForTier(1);
  const tier2Anchor = getVenueAnchorForTier(2);
  assert.ok(Math.abs(tier0Anchor.queueZ - tier0Anchor.z - 1.25) < 1e-9);
  assert.ok(tier0Anchor.z - tier0Anchor.cookStandZ <= 1.15, 'Cook stand must be flush behind counter');
  for (const anchor of [tier0Anchor, tier1Anchor, tier2Anchor]) {
    const cartBackEdgeZ = anchor.z - 0.69;
    const workspaceM = cartBackEdgeZ - MARKET_NORTH_FACADE_Z;
    assert.ok(
      Math.abs(workspaceM - CART_BACK_WORKSPACE_M) < 0.03,
      `Cart workspace behind counter (${workspaceM.toFixed(2)}m) must match 1.45m`,
    );
    assert.ok(
      anchor.cookStandZ > MARKET_NORTH_FACADE_Z + 0.8 && anchor.cookStandZ < cartBackEdgeZ - 0.25,
      `Cook stand Z (${anchor.cookStandZ}) must sit cleanly inside the 1.45m wall-backed workspace`,
    );
    const furthestQueueZ = anchor.queueZ + QUEUE_SLOT_OFFSETS_Z[QUEUE_SLOT_OFFSETS_Z.length - 1];
    assert.ok(
      MARKET_SOUTH_FACADE_Z - furthestQueueZ >= 2.0,
      `Last queue customer Z (${furthestQueueZ}) must stay >= 2.0m clear of South Market facade (${MARKET_SOUTH_FACADE_Z})`,
    );
  }
  for (const shopKey of ['butcherShop', 'equipmentShop', 'brokerShop'] as const) {
    assert.ok(
      Math.abs(CITY_LANDMARKS[shopKey].z) <= 5.2,
      `Built-in shop ${shopKey} must sit directly along Market Street`,
    );
  }

  // 4-Slot Single-File Customer Queue & dynamic forward stepping
  assert.equal(MAX_QUEUE_SLOTS, 4);
  assert.equal(QUEUE_SLOT_SPACING_Z, 1.35);
  assert.deepEqual([...QUEUE_SLOT_OFFSETS_Z], [0, 1.35, 2.7, 4.05]);
  assert.equal(CUSTOMER_SPEECH_DURATION_SEC, 3.0);

  const compacted = compactSingleFileQueue([null, 10, 11, 12]);
  assert.deepEqual(compacted.nextSlots, [10, 11, 12, null]);
  assert.deepEqual(compacted.moved, [
    { npcId: 10, fromSlot: 1, toSlot: 0 },
    { npcId: 11, fromSlot: 2, toSlot: 1 },
    { npcId: 12, fromSlot: 3, toSlot: 2 },
  ]);
});

test('Egyptian Life-Sim: stock rules, flash sale crate pricing, vitals, sleep tiers, rush hours, spatial sizzle & smartphone contracts', () => {
  // 1. Stock management & Uncle Ahmed Day 1 auto-refill
  assert.equal(shouldAutoRefillUncleAhmedStock(0, 1), true);
  assert.equal(shouldAutoRefillUncleAhmedStock(0, 2), false);
  assert.equal(shouldAutoRefillUncleAhmedStock(1, 1), false);
  assert.equal(getMeatCratePrice(false, false), 60);
  assert.equal(getMeatCratePrice(true, false), 42);
  assert.equal(getMeatCratePrice(false, true), 45);
  assert.equal(getMeatCratePrice(true, true), 42);
  assert.equal(getLowStockWarning(10, 10, 10), null);
  assert.ok(getLowStockWarning(4, 10, 10)?.includes('المخزون قليل'));
  assert.ok(getLowStockWarning(0, 10, 10)?.includes('نفذ المخزن'));
  assert.ok(getLowStockWarning(10, 0, 10)?.includes('نفذ المخزن'));
  assert.ok(getLowStockWarning(10, 10, 0)?.includes('نفذ المخزن'));

  // 2. Survival Vitals, fatigue slowdown, drink/morning buffs, housing sleep quality
  const idleDrain = computeVitalDrain(10, { isMoving: false, isSprinting: false, isWorkingGrill: false });
  const sprintGrillDrain = computeVitalDrain(10, { isMoving: true, isSprinting: true, isWorkingGrill: true });
  assert.ok(sprintGrillDrain.energyDelta < idleDrain.energyDelta);
  assert.ok(sprintGrillDrain.hungerDelta < idleDrain.hungerDelta);

  assert.equal(
    getMovementSpeedMultiplier({ energy: 15, morningBuffActive: false, carryingCrate: false }),
    0.78,
  );
  assert.ok(
    getMovementSpeedMultiplier({ energy: 90, morningBuffActive: true, carryingCrate: false }) > 1.1,
  );
  assert.ok(
    getCookingSpeedMultiplier({ energy: 80, morningBuffActive: false, drinkBoostRemaining: 45 }) > 1.3,
  );

  const sleepCardboard = getSleepRecoveryForHousing(0);
  const sleepRooftop = getSleepRecoveryForHousing(1);
  const sleepApartment = getSleepRecoveryForHousing(2);
  assert.equal(sleepCardboard.energy, 70);
  assert.equal(sleepCardboard.morningBuff, false);
  assert.equal(sleepRooftop.energy, 90);
  assert.equal(sleepRooftop.morningBuff, false);
  assert.equal(sleepApartment.energy, 100);
  assert.equal(sleepApartment.morningBuff, true);

  // 3. Rush Hours & 3D Spatial Grill Sizzle Attenuation
  assert.equal(getRushHourStatus(13.5).active, true);
  assert.equal(getRushHourStatus(13.5).kind, 'lunch');
  assert.equal(getRushHourStatus(20.5).active, true);
  assert.equal(getRushHourStatus(20.5).kind, 'dinner');
  assert.equal(getRushHourStatus(16.5).kind, 'calm');

  assert.equal(computeSpatialSizzleGain(1.0, 0), 0);
  assert.ok(computeSpatialSizzleGain(1.2, 2) > computeSpatialSizzleGain(8.0, 2));
  assert.equal(computeSpatialSizzleGain(15.0, 3), 0);

  // 4. Smartphone OS: Morning Messages, Two-Way Chats, Contracts (accept/decline), Wallet Log & Reviews
  const msgs = buildMorningPhoneMessages({
    day: 2,
    chapter: 3,
    cash: 4000,
    playerName: 'زياد',
    butcherFlashSale: true,
  });
  assert.ok(msgs.some((m) => m.senderId === 'butcher' && m.flashSaleDiscountPct === 30));
  assert.ok(msgs.every((m) => m.text.includes('زياد')));

  const chats = createInitialPhoneChats('زياد');
  assert.equal(Object.keys(chats).length, 5);
  assert.ok(chats.butcher.quickReplies.some((r) => r.effect === 'butcher_discount_25'));

  const txLog = appendWalletTransaction([], {
    label: 'مبيعات ساندوتشات',
    amount: 120,
    timeLabel: '01:00 م',
    day: 2,
  });
  assert.equal(txLog.length, 1);
  assert.equal(txLog[0].amount, 120);

  const contracts = generateDailyContracts(2, ['kebda', 'sogoq'], () => 0.1);
  assert.equal(contracts.length, 2);
  const afterDecline = declineNeighborhoodContract(contracts, contracts[1].id);
  assert.equal(afterDecline[1].declined, true);

  const accepted = afterDecline.map((c, idx) => (idx === 0 ? { ...c, accepted: true } : c));
  let curContracts = accepted;
  let completed = null;
  for (let i = 0; i < accepted[0].targetCount; i += 1) {
    const step = advanceContractProgress(curContracts, accepted[0].meat);
    curContracts = step.contracts;
    completed = step.completedContract;
  }
  assert.ok(completed !== null, 'Delivering targetCount matching sandwiches must complete accepted contract');
  assert.equal(completed?.completed, true);

  const bloggerRev = generateReviewForDelivery({
    playerName: 'زياد',
    customerName: 'تيكتوكر الحارة',
    exactExtras: true,
    isBlogger: true,
    isRegular: false,
    timeLabel: '01:30 م',
  });
  assert.equal(bloggerRev.rating, 5);
  assert.ok(bloggerRev.text.includes('زياد'));
});

test('Market Street storefronts: zero awning-sign clipping, Bakery/Spices/Supermarket/Qahwa purchases, Qahwa rest & spice tip bonus', () => {
  // 1. Storefront signboard sits cleanly above awning top edge and proud of facade (ZERO subtitle clipping!)
  assert.ok(
    SHOP_SIGN_BOTTOM_Y - SHOP_AWNING_TOP_Y >= 0.28,
    `Signboard bottom (${SHOP_SIGN_BOTTOM_Y.toFixed(2)}m) must sit >= 0.28m above awning top (${SHOP_AWNING_TOP_Y.toFixed(2)}m)`,
  );
  assert.ok(SHOP_SIGN_Z >= 0.4, `Signboard forward Z offset (${SHOP_SIGN_Z}m) must stand clear of awning overhang`);
  assert.ok(
    SHOP_BALCONY_MIN_Y - 0.07 - SHOP_SIGN_TOP_Y >= 0.45,
    `First balcony slab bottom (${(SHOP_BALCONY_MIN_Y - 0.07).toFixed(2)}m) must sit >= 0.45m above signboard top (${SHOP_SIGN_TOP_Y.toFixed(2)}m)`,
  );
  for (const key of ['bakeryShop', 'spiceShop', 'supermarketShop', 'qahwaShop'] as const) {
    assert.ok(Math.abs(CITY_LANDMARKS[key].z) <= 5.2, `${key} must sit right along Market Street`);
  }

  // 2. Bakery bread purchase adds warm bread directly to cart stock
  const baseMarketState = {
    cash: 500,
    day: 2,
    breadStock: 10,
    energy: 50,
    hunger: 40,
    spiceBonusPct: 0,
    spiceBonusDay: 0,
    coldDrinksStock: 0,
  };
  const afterBakery = applyMarketShopPurchase(baseMarketState, 'bakery_crate_combo');
  assert.equal(afterBakery.ok, true);
  assert.equal(afterBakery.next.breadStock, MAX_BREAD_STOCK);
  assert.equal(afterBakery.next.cash, 435);

  // 3. Spice Shop stacks daily tip bonus up to MAX_DAILY_SPICE_BONUS_PCT (+40%) and boosts sandwich delivery tip!
  const afterSpice1 = applyMarketShopPurchase(afterBakery.next, 'spices_daqa_garlic');
  assert.equal(afterSpice1.ok, true);
  assert.equal(afterSpice1.next.spiceBonusPct, 25);
  assert.equal(afterSpice1.next.spiceBonusDay, 2);
  const afterSpice2 = applyMarketShopPurchase(afterSpice1.next, 'spices_tahina_gold');
  assert.equal(afterSpice2.ok, true);
  assert.equal(afterSpice2.next.spiceBonusPct, MAX_DAILY_SPICE_BONUS_PCT);
  const blockedSpice = applyMarketShopPurchase(afterSpice2.next, 'spices_khalta');
  assert.equal(blockedSpice.ok, false, 'Spice bonus should cap cleanly at +40% per day');

  const savePlain = createNewStorySave('زياد');
  savePlain.day = 2;
  savePlain.businessTier = 1;
  const saveSpiced = { ...savePlain, spiceBonusPct: 25, spiceBonusDay: 2 };
  const sampleHeld = { kind: 'sandwich' as const, bread: 'fino' as const, meat: 'kebda' as const, toppings: ['tahina' as const] };
  const sampleOrder = {
    id: 'spice_test_1',
    customerName: 'كريم',
    bread: 'fino' as const,
    meat: 'kebda' as const,
    toppings: ['tahina' as const],
    basePrice: 17,
    requestLine: 'كبدة فينو بالطحينة',
  };
  const plainDelivery = evaluateSandwichDelivery(sampleHeld, sampleOrder, 0.8, savePlain, () => 0);
  const spicedDelivery = evaluateSandwichDelivery(sampleHeld, sampleOrder, 0.8, saveSpiced, () => 0);
  assert.ok(spicedDelivery.payout > plainDelivery.payout, 'Active daily spice blend must increase customer payout');

  // 4. Supermarket cold drinks case & Qahwa energy drink + rest hour
  const afterSoda = applyMarketShopPurchase(afterSpice2.next, 'super_soda_case');
  assert.equal(afterSoda.ok, true);
  assert.equal(afterSoda.next.coldDrinksStock, 15);

  const afterCoffee = applyMarketShopPurchase(afterSoda.next, 'qahwa_mazboot');
  assert.equal(afterCoffee.ok, true);
  assert.equal(afterCoffee.next.energy, 100);
  assert.equal(afterCoffee.drinkBoostSec, 75);

  const restOk = applyQahwaRestHour({ timeOfDayHours: 14.0, energy: 50 });
  assert.equal(restOk.ok, true);
  assert.equal(restOk.timeOfDayHours, 15.0);
  assert.equal(restOk.energy, 78);
  const restLate = applyQahwaRestHour({ timeOfDayHours: 22.2, energy: 40 });
  assert.equal(restLate.ok, false, 'Qahwa rest hour must refuse after 10 PM so player sleeps at home');
});

test('15-20 EGP sandwich pricing, severed non-overlapping bread hitboxes, full restock & Express Delivery loop, and Aziza 10% toggle', () => {
  // 1. Standardized 15-20 EGP sandwich pricing across all meats & topping combos
  assert.equal(STORY_SANDWICH_MIN_PRICE, 15);
  assert.equal(STORY_SANDWICH_MAX_PRICE, 20);
  assert.equal(calculateOrderPrice('kebda', []), 15);
  assert.equal(calculateOrderPrice('kebda', ['tahina']), 17);
  assert.equal(calculateOrderPrice('kebda', ['tahina', 'shatta']), 19);
  assert.equal(calculateOrderPrice('kebda', ['tahina', 'shatta', 'pickles']), 20);
  assert.equal(calculateOrderPrice('kofta', ['tahina', 'shatta', 'pickles']), 20);
  for (const meat of ['kebda', 'sogoq', 'kalawi', 'kofta'] as const) {
    for (const toppings of [
      [],
      ['tahina'],
      ['tahina', 'shatta'],
      ['tahina', 'shatta', 'pickles'],
    ] as const) {
      const p = calculateOrderPrice(meat, [...toppings]);
      assert.ok(
        p >= 15 && p <= 20,
        `Order price for ${meat} + ${toppings.length} toppings (${p}) must stay strictly in [15, 20]`,
      );
    }
  }
  for (let i = 0; i < 30; i += 1) {
    const seed = (i * 0.137) % 1;
    const ord = generateCustomerOrder(['kebda', 'sogoq', 'kalawi', 'kofta'], () => seed);
    assert.ok(
      ord.basePrice >= 15 && ord.basePrice <= 20,
      `Generated order basePrice (${ord.basePrice}) must be strictly in [15, 20]`,
    );
  }

  // 2. Severed Bread Hitboxes: >= 34cm physical separation & ZERO collider overlap
  const breadGap = Math.hypot(
    FINO_STACK_POS.x - BALADI_STACK_POS.x,
    FINO_STACK_POS.z - BALADI_STACK_POS.z,
  );
  assert.ok(breadGap >= 0.34, `Fino & Baladi pedestal center gap (${breadGap.toFixed(3)}m) must be >= 0.34m`);
  const xOverlap =
    FINO_COLLIDER_BOUNDS.minX < BALADI_COLLIDER_BOUNDS.maxX &&
    FINO_COLLIDER_BOUNDS.maxX > BALADI_COLLIDER_BOUNDS.minX;
  const zOverlap =
    FINO_COLLIDER_BOUNDS.minZ < BALADI_COLLIDER_BOUNDS.maxZ &&
    FINO_COLLIDER_BOUNDS.maxZ > BALADI_COLLIDER_BOUNDS.minZ;
  assert.equal(
    xOverlap && zOverlap,
    false,
    'Fino and Baladi collider AABBs must NEVER overlap in XZ space',
  );
  assert.ok(
    BALADI_COLLIDER_BOUNDS.minZ - FINO_COLLIDER_BOUNDS.maxZ >= 0.12,
    'Pure Z air gap between Fino and Baladi colliders must be >= 12cm',
  );

  // 3. Restock capacities (25/35/30), crate prices (60/30/45), and Express Delivery (+20 EGP, 10s)
  assert.equal(MAX_MEAT_STOCK, 25);
  assert.equal(MAX_BREAD_STOCK, 35);
  assert.equal(MAX_EXTRAS_STOCK, 30);
  assert.equal(EXPRESS_DELIVERY_FEE, 20);
  assert.equal(EXPRESS_DELIVERY_SECONDS, 10);
  assert.equal(EXTRAS_CRATE_AMOUNT, 25);
  assert.equal(EXTRAS_CRATE_PRICE, 45);
  assert.equal(getRestockCrateBasePrice('meat_crate'), 60);
  assert.equal(getRestockCrateBasePrice('bread_sack'), 30);
  assert.equal(getRestockCrateBasePrice('extras_crate'), 45);
  assert.equal(getRestockCrateAmount('meat_crate'), 20);
  assert.equal(getRestockCrateAmount('bread_sack'), 30);
  assert.equal(getRestockCrateAmount('extras_crate'), 25);
  assert.equal(getExpressDeliveryCost('meat_crate'), 80);
  assert.equal(getExpressDeliveryCost('bread_sack'), 50);
  assert.equal(getExpressDeliveryCost('extras_crate'), 65);

  const freshSave = createNewStorySave('كريم');
  assert.equal(freshSave.meatStock, 25);
  assert.equal(freshSave.breadStock, 35);
  assert.equal(freshSave.extrasStock, 30);

  // 4. Aziza Dine-and-Dash toggle: strictly 0% when OFF, exact 10% (< 0.10) when ON
  assert.equal(DINE_AND_DASH_CHANCE, 0.1);
  assert.equal(shouldTriggerDineAndDash(false, () => 0.0), false);
  assert.equal(shouldTriggerDineAndDash(false, () => 0.05), false);
  assert.equal(shouldTriggerDineAndDash(true, () => 0.0), true);
  assert.equal(shouldTriggerDineAndDash(true, () => 0.099), true);
  assert.equal(shouldTriggerDineAndDash(true, () => 0.1), false);
  assert.equal(shouldTriggerDineAndDash(true, () => 0.5), false);
});

test('Strict shop-to-item filtering assigns every item strictly to its genuine shop across all 7 Story shops', () => {
  // 1. Butcher Shop MUST ONLY contain meat unlocks + meat_crate (ZERO fries, drinks, coffee, condiments, or bread)
  const butcherItems = getUnlockableItemsForShop('butcher');
  assert.deepEqual(
    butcherItems.map((i) => i.id),
    ['kebda', 'sogoq', 'kalawi', 'kofta', 'hawawshi'],
  );
  assert.deepEqual(getStockCratesForShop('butcher'), ['meat_crate']);
  assert.deepEqual(getMarketProductsForShop('butcher'), []);
  for (const item of butcherItems) {
    assert.equal(item.shopId, 'butcher');
    assert.ok(!item.name.includes('بطاطس') && !item.name.includes('قصب') && !item.name.includes('قهوة'));
  }

  // 2. Spice Shop MUST ONLY contain condiments + spice blends + extras_crate
  assert.deepEqual(getUnlockableItemsForShop('spices').map((i) => i.id), ['condiments']);
  assert.deepEqual(getStockCratesForShop('spices'), ['extras_crate']);
  const spiceProducts = getMarketProductsForShop('spices');
  assert.ok(spiceProducts.length >= 4 && spiceProducts.every((p) => p.shop === 'spices'));

  // 3. Bakery MUST ONLY contain bread bundles + bread_sack (no meat/spice/equipment)
  assert.deepEqual(getUnlockableItemsForShop('bakery'), []);
  assert.deepEqual(getStockCratesForShop('bakery'), ['bread_sack']);
  const bakeryProducts = getMarketProductsForShop('bakery');
  assert.ok(bakeryProducts.length >= 4 && bakeryProducts.every((p) => p.shop === 'bakery'));

  // 4. Supermarket MUST ONLY contain packaged groceries, cold drinks, snacks & Tier 2 restaurant drinks/fries (NO raw meat/bread/spice crates)
  assert.deepEqual(getUnlockableItemsForShop('supermarket').map((i) => i.id), ['fries', 'drinks']);
  assert.deepEqual(getStockCratesForShop('supermarket'), []);
  const superProducts = getMarketProductsForShop('supermarket');
  assert.ok(superProducts.length >= 5 && superProducts.every((p) => p.shop === 'supermarket'));

  // 5. Qahwa MUST ONLY contain hot tea/coffee/sahlab drinks & Tier 3 Coffee Corner unlock
  assert.deepEqual(getUnlockableItemsForShop('qahwa').map((i) => i.id), ['coffee']);
  assert.deepEqual(getStockCratesForShop('qahwa'), []);
  const qahwaProducts = getMarketProductsForShop('qahwa');
  assert.ok(qahwaProducts.length >= 3 && qahwaProducts.every((p) => p.shop === 'qahwa'));

  // 6. Broker & Equipment stay strictly isolated from food/market items
  assert.deepEqual(getUnlockableItemsForShop('broker'), []);
  assert.deepEqual(getStockCratesForShop('broker'), []);
  assert.deepEqual(getMarketProductsForShop('broker'), []);
  assert.deepEqual(getUnlockableItemsForShop('equipment'), []);
  assert.deepEqual(getStockCratesForShop('equipment'), []);
  assert.deepEqual(getMarketProductsForShop('equipment'), []);

  // 7. Existing Tier 2 / Tier 3 progression locks remain intact on relocated items
  let save = createNewStorySave('عمر');
  save.cash = 50000;
  assert.equal(buyStoryIngredient(save, 'fries').ok, false, 'Fries must remain locked until Tier 2');
  assert.equal(buyStoryIngredient(save, 'drinks').ok, false, 'Drinks must remain locked until Tier 2');
  assert.equal(buyStoryIngredient(save, 'coffee').ok, false, 'Coffee Corner must remain locked until Tier 3');
  save.businessTier = 2;
  assert.equal(buyStoryIngredient(save, 'fries').ok, true, 'Fries unlocks cleanly at Tier 2');
  assert.equal(buyStoryIngredient(save, 'drinks').ok, true, 'Drinks unlocks cleanly at Tier 2');
  assert.equal(buyStoryIngredient(save, 'coffee').ok, false, 'Coffee Corner still waits for Tier 3');
  save.businessTier = 3;
  assert.equal(buyStoryIngredient(save, 'coffee').ok, true, 'Coffee Corner unlocks cleanly at Tier 3');
});

test('Story Mode Morning Hose Spraying Ritual ("رش المية الصبح 💧"): non-overlapping layout, 6s spray, drying by 13:00, +15% buff & toggle control', () => {
  // 1. Non-overlapping spatial separation vs cooking counter (z <= 0.45) and queue mat ([-0.60, 0.60] x [0.87, 2.43])
  assert.ok(HOSE_LOCAL_POS.x >= 1.5 && HOSE_LOCAL_POS.z >= 0.7);
  for (const patch of HOSE_PATCH_SPECS) {
    assert.ok(patch.z > 0.6, `Patch (${patch.x}, ${patch.z}) must stay clear of counter front`);
    const insideQueueMat =
      patch.x >= -0.6 && patch.x <= 0.6 && patch.z >= 0.87 && patch.z <= 2.43;
    assert.equal(
      insideQueueMat,
      false,
      `Patch (${patch.x}, ${patch.z}) must not overlap customer waiting mat`,
    );
    const distToHose = Math.hypot(patch.x - HOSE_LOCAL_POS.x, patch.z - HOSE_LOCAL_POS.z);
    assert.ok(distToHose >= 0.45, `Patch (${patch.x}, ${patch.z}) must stay clear of coiled hose`);
  }

  // 2. Morning hint window (08:00..11:30), proximity (<= 8.5m), held-hose & toggle OFF checks
  const save = createNewStorySave('آدم');
  save.scene = 'city';
  save.chapter = 3;
  save.chapter2Slept = true;
  save.timeOfDayHours = 8.5;
  assert.equal(isMorningHoseCleanedToday(save), false);
  assert.equal(
    shouldShowMorningHoseHint({ toggleEnabled: true, save, distToCart: 3.0, holdingHose: false }),
    true,
  );
  assert.equal(
    shouldShowMorningHoseHint({ toggleEnabled: false, save, distToCart: 3.0, holdingHose: false }),
    false,
  );
  assert.equal(
    shouldShowMorningHoseHint({ toggleEnabled: true, save, distToCart: 3.0, holdingHose: true }),
    false,
  );
  assert.equal(
    shouldShowMorningHoseHint({ toggleEnabled: true, save, distToCart: 12.0, holdingHose: false }),
    false,
  );
  save.timeOfDayHours = 12.0;
  assert.equal(
    shouldShowMorningHoseHint({ toggleEnabled: true, save, distToCart: 3.0, holdingHose: false }),
    false,
  );
  save.timeOfDayHours = 8.5;

  // 3. Holding hose blocks bread pickup and formats Arabic held-item badge cleanly
  const holdingHose: HeldItemState = { kind: 'hose_nozzle' };
  const breadBlock = pickUpBread(holdingHose, 'baladi');
  assert.equal(breadBlock.ok, false);
  assert.equal(breadBlock.reason, 'سيب الخرطوم الأول 💧');
  assert.ok(formatHeldItemArabic(holdingHose)?.includes('خرطوم المية'));

  // 4. Spraying ground patches completes smoothly in ~6.0 seconds and ignores sprays off the front pavement
  let patches = createInitialHosePatches(false);
  const offZone = advanceHoseSprayPatches(patches, 2.0, 10.0, 10.0);
  assert.equal(offZone.progress01, 0);
  assert.equal(offZone.completedNow, false);

  let completed = false;
  for (let step = 0; step < 120; step += 1) {
    const spec = HOSE_PATCH_SPECS[step % HOSE_PATCH_SPECS.length];
    const res = advanceHoseSprayPatches(
      patches,
      HOSE_SPRAY_COMPLETE_SECONDS / 120,
      spec.x,
      spec.z,
    );
    patches = res.patches;
    if (res.completedNow) {
      completed = true;
      assert.equal(res.progress01, 1);
      break;
    }
  }
  assert.equal(completed, true, 'Spraying ground patches for ~6s must reach 100%');

  // 5. Wet ground patches fade smoothly and dry completely by 13:00 (1:00 PM)
  assert.deepEqual(
    computeWetPatchVisibility({
      toggleEnabled: true,
      doneToday: true,
      completedAtHour: 8.5,
      timeOfDayHours: 10.5,
    }),
    { visible: true, opacity: 1 },
  );
  const midFade = computeWetPatchVisibility({
    toggleEnabled: true,
    doneToday: true,
    completedAtHour: 8.5,
    timeOfDayHours: 12.375,
  });
  assert.equal(midFade.visible, true);
  assert.ok(midFade.opacity > 0.4 && midFade.opacity < 0.6);
  assert.deepEqual(
    computeWetPatchVisibility({
      toggleEnabled: true,
      doneToday: true,
      completedAtHour: 8.5,
      timeOfDayHours: 13.0,
    }),
    { visible: false, opacity: 0 },
  );
  assert.deepEqual(
    computeWetPatchVisibility({
      toggleEnabled: false,
      doneToday: false,
      completedAtHour: 0,
      timeOfDayHours: 8.5,
    }),
    { visible: false, opacity: 0 },
  );

  // 6. Morning Blessing buff (+15% attraction & +15% payout/tip) lasts until 19:00 and respects @adam878443 toggle
  save.morningHoseCleanedDay = save.day;
  save.morningHoseBuffDay = save.day;
  save.morningHoseCompletedAtHour = 8.5;
  assert.equal(isMorningHoseCleanedToday(save), true);
  assert.equal(isMorningHoseBlessingActive(save, true), true);
  assert.equal(isMorningHoseBlessingActive(save, false), false);

  const baseChance = computeAttractionChance({
    isShopOpen: true,
    starRating: 4.5,
    timeOfDayHours: 8.5,
    muteCallerUnlocked: false,
    openQueueSlots: 2,
    hoseBlessingActive: false,
  });
  const blessedChance = computeAttractionChance({
    isShopOpen: true,
    starRating: 4.5,
    timeOfDayHours: 8.5,
    muteCallerUnlocked: false,
    openQueueSlots: 2,
    hoseBlessingActive: true,
  });
  assert.ok(
    Math.abs(blessedChance - baseChance - HOSE_BLESSING_ATTRACTION_BONUS) < 1e-6,
    'Morning blessing must add +15% attraction chance',
  );

  const order = {
    bread: 'baladi' as const,
    meat: 'kebda' as const,
    toppings: [],
    customerName: 'عم محمد',
    requestLine: 'رغيف بلدي كبدة',
    basePrice: 15,
  };
  const heldSandwich: HeldItemState = {
    kind: 'sandwich',
    bread: 'baladi',
    meat: 'kebda',
    toppings: [],
  };
  const baseEval = evaluateSandwichDelivery(heldSandwich, order, 0.8, save, () => 0.5, false);
  const blessedEval = evaluateSandwichDelivery(heldSandwich, order, 0.8, save, () => 0.5, true);
  assert.equal(
    blessedEval.payout,
    Math.round(baseEval.payout * HOSE_BLESSING_PAYOUT_MULTIPLIER),
    'Morning blessing must apply +15% payout/tip bonus',
  );

  save.timeOfDayHours = 19.0;
  assert.equal(isMorningHoseBlessingActive(save, true), false);
  assert.ok(pickHoseSplashPedestrianLine(() => 0).includes('غرقتني'));
});

test('StoryPhone bounded layout matches screen orientation and prevents clipping across landscape, portrait, and rotated-90 stages', () => {
  // 1. Mobile Landscape (844x390): strict <= 270px width and <= 84% height (~327px), never clips top HUD
  const mobileLand = computeStoryPhoneLayout({ viewportWidth: 844, viewportHeight: 390 });
  assert.equal(mobileLand.isLandscape, true);
  assert.equal(mobileLand.widthPx, 270);
  assert.equal(mobileLand.heightPx, 319);
  assert.equal(mobileLand.maxHeightPx, 327);
  assert.equal(mobileLand.compact, true);
  assert.ok(mobileLand.heightPx + mobileLand.bottomOffsetPx <= 390 - 50);

  // 2. Narrow Mobile Landscape (667x375): scales smoothly to <= 34% width and fits inside height
  const narrowLand = computeStoryPhoneLayout({ viewportWidth: 667, viewportHeight: 375 });
  assert.equal(narrowLand.isLandscape, true);
  assert.equal(narrowLand.widthPx, 226);
  assert.equal(narrowLand.heightPx, 307);
  assert.ok(narrowLand.heightPx + narrowLand.bottomOffsetPx <= 375 - 50);

  // 3. Desktop Landscape (1280x720): full crisp 270x440 upright shell
  const desktopLand = computeStoryPhoneLayout({ viewportWidth: 1280, viewportHeight: 720 });
  assert.equal(desktopLand.isLandscape, true);
  assert.equal(desktopLand.widthPx, 270);
  assert.equal(desktopLand.heightPx, 440);
  assert.equal(desktopLand.compact, false);

  // 4. Portrait (390x844): upright portrait shell <= 292x440
  const portrait = computeStoryPhoneLayout({ viewportWidth: 390, viewportHeight: 844 });
  assert.equal(portrait.isLandscape, false);
  assert.equal(portrait.widthPx, 292);
  assert.equal(portrait.heightPx, 440);
  assert.equal(portrait.compact, false);

  // 5. Rotated-90 Landscape on Portrait Device (390x844 viewport, 844x390 stage): resolves using rotated stage dims!
  const rotatedLand = computeStoryPhoneLayout({
    viewportWidth: 390,
    viewportHeight: 844,
    isRotated90: true,
    stageWidth: 844,
    stageHeight: 390,
  });
  assert.equal(rotatedLand.isLandscape, true);
  assert.equal(rotatedLand.widthPx, 270);
  assert.equal(rotatedLand.heightPx, 319);
  assert.equal(rotatedLand.maxHeightPx, 327);
  assert.ok(rotatedLand.heightPx + rotatedLand.bottomOffsetPx <= 390 - 50);
});




