import * as THREE from 'three';
import { MENU_CONFIG } from '../rules';
import {
  BreadType,
  CartThemeId,
  CustomerAppearance,
  CustomerType,
  MenuItemId,
  StationId,
  VenueTier,
} from '../types';
import { ProceduralTextureSet } from './textures';
import {
  AssistantRig,
  buildAssistantRig,
  buildCartRadio,
  buildChiliJarModel,
  buildCoffeeStation,
  buildCustomCartSign,
  buildDeliveryStation,
  buildDrinksCoolerStation,
  buildHawawshiStation,
  buildHeldDrinkModels,
  buildHeldHawawshiModel,
  buildHeldKnifeModel,
  buildLightSwitch,
  buildMintTeaStation,
  buildPyrosolCanModel,
  buildRaidGriddleCover,
  buildThemeDecorations,
  CartRadioRig,
  CoffeeStationRig,
  CustomCartSignRig,
  DeliveryStationRig,
  DrinksCoolerRig,
  HawawshiStationRig,
  LightSwitchRig,
  MintTeaStationRig,
  RaidCoverRig,
  ThemeDecorRig,
} from './stations';
import { createFinoBreadMesh } from './finoLoader';
import {
  buildAzizaStickModel,
  buildRatingSignboardRig,
  RatingSignboardRig,
} from './communityProps';

export const COUNTER_Y = 0.94;

export interface CounterFeatures {
  drinksCoolerUnlocked: boolean;
  hawawshiUnlocked: boolean;
  mintTeaUnlocked: boolean;
  coffeeUnlocked: boolean;
  assistantHired: boolean;
  cartName: string;
  theme: CartThemeId;
}

export const DEFAULT_COUNTER_FEATURES: CounterFeatures = {
  drinksCoolerUnlocked: false,
  hawawshiUnlocked: false,
  mintTeaUnlocked: false,
  coffeeUnlocked: false,
  assistantHired: false,
  cartName: 'كبدة المعلم',
  theme: 'classic',
};

export interface CounterLayout {
  positions: Partial<Record<StationId, THREE.Vector3>>;
  griddleItems: MenuItemId[];
  griddleCols: number;
  griddleWidth: number;
  counterWidth: number;
  hasFries: boolean;
  hasBurger: boolean;
}

export function computeCounterLayout(
  unlockedItems: MenuItemId[],
  venueTier: VenueTier,
  features: Partial<CounterFeatures> = {},
): CounterLayout {
  const f = { ...DEFAULT_COUNTER_FEATURES, ...features };
  const hasFries = unlockedItems.includes('fries');
  const hasBurger = unlockedItems.includes('burger');
  const griddleItems = unlockedItems.filter((id) => id !== 'fries');

  const griddleCols = Math.max(2, Math.ceil(griddleItems.length / 2));
  const slotW = griddleCols === 2 ? 0.275 : griddleCols === 3 ? 0.235 : 0.205;
  const griddleWidth = griddleCols * slotW + 0.04;
  const griddleHalf = griddleWidth / 2;

  // Compact, generously spaced Left / Center / Right zones — Tier 1+ bigger cart & restaurants get wider, cleaner spacing!
  const tierGap = venueTier >= 1 ? 0.045 : 0;
  const leftInnerX = griddleHalf + 0.155 + tierGap;
  const leftOuterX = leftInnerX + 0.15 + tierGap * 0.85;
  const leftFarX = leftOuterX + 0.21;

  const rightInnerX = griddleHalf + 0.17 + tierGap;
  const rightOuterX = rightInnerX + 0.20 + tierGap * 0.75;
  const rightFarX = rightOuterX + 0.20;

  const maxLeftExtent = f.drinksCoolerUnlocked ? leftFarX + 0.15 : leftOuterX + 0.13;
  const hasRightFar = f.hawawshiUnlocked && f.mintTeaUnlocked;
  const hasRightOuter =
    f.hawawshiUnlocked || f.mintTeaUnlocked || (venueTier >= 2 && hasFries);
  const maxRightExtent = hasRightFar
    ? rightFarX + 0.15
    : hasRightOuter
      ? rightOuterX + 0.15
      : rightInnerX + 0.15;

  const minWidthForTier = venueTier >= 1 ? 1.82 : 1.54;
  const counterWidth = Math.max(minWidthForTier, Math.max(maxLeftExtent, maxRightExtent) * 2 + 0.14);

  const positions: Partial<Record<StationId, THREE.Vector3>> = {};

  // CENTER ZONE: Griddle slots in 2 neat rows
  griddleItems.forEach((id, idx) => {
    const row = Math.floor(idx / griddleCols);
    const col = idx % griddleCols;
    const x = -((griddleCols - 1) * slotW) / 2 + col * slotW;
    const z = row === 0 ? -0.25 : 0.06;
    positions[id] = new THREE.Vector3(x, COUNTER_Y + 0.05, z);
  });

  if (hasBurger) {
    positions.lettuce = new THREE.Vector3(-0.17, COUNTER_Y + 0.09, -0.48);
    positions.tomato = new THREE.Vector3(0.17, COUNTER_Y + 0.09, -0.48);
  }

  // LEFT INNER ZONE: Tahina, Baladi Bread, Fino Bread
  positions.tahina = new THREE.Vector3(-leftInnerX, COUNTER_Y + 0.14, -0.37);
  positions.bread_baladi = new THREE.Vector3(-leftInnerX, COUNTER_Y + 0.055, -0.04);
  positions.bread_fino = new THREE.Vector3(-(leftInnerX - 0.015), COUNTER_Y + 0.055, 0.25);

  // LEFT OUTER ZONE: Spices, Spicy Chili Jar (+ Tier 3 Coffee Corner in spot freed by moving Radio under counter, + Kaiser Buns if Burger)
  positions.spices = new THREE.Vector3(-leftOuterX, COUNTER_Y + 0.1, -0.44);
  positions.chili_jar = new THREE.Vector3(-leftOuterX, COUNTER_Y + 0.1, -0.20);
  if (venueTier === 3 && f.coffeeUnlocked) {
    positions.coffee_station = new THREE.Vector3(-(leftOuterX - 0.01), COUNTER_Y + 0.08, 0.05);
  }
  if (hasBurger) {
    positions.bread_kaiser = new THREE.Vector3(-leftOuterX, COUNTER_Y + 0.055, 0.29);
  }

  // LEFT FAR ZONE (Unlocked at 400 EGP): Drinks Cooler + Sugarcane Juice Tap
  if (f.drinksCoolerUnlocked) {
    positions.drinks_cooler = new THREE.Vector3(-leftFarX, COUNTER_Y + 0.15, -0.30);
    positions.drink_pepsi = new THREE.Vector3(-leftFarX, COUNTER_Y + 0.23, -0.30);
    positions.drink_water = new THREE.Vector3(-leftFarX, COUNTER_Y + 0.08, -0.30);
    positions.sugarcane_tap = new THREE.Vector3(-leftFarX, COUNTER_Y + 0.14, 0.12);
  }

  // RIGHT INNER ZONE: Fries (or Trash), Pickles Tub, Plastic Pickle Bags
  if (hasFries) {
    positions.fries = new THREE.Vector3(rightInnerX, COUNTER_Y + 0.1, -0.44);
    positions.pickles_tub = new THREE.Vector3(rightInnerX, COUNTER_Y + 0.1, -0.15);
    positions.pickle_bags = new THREE.Vector3(rightInnerX, COUNTER_Y + 0.05, 0.12);
    positions.trash = new THREE.Vector3(rightInnerX, COUNTER_Y + 0.09, 0.34);
  } else {
    positions.trash = new THREE.Vector3(rightInnerX, COUNTER_Y + 0.09, -0.42);
    positions.pickles_tub = new THREE.Vector3(rightInnerX, COUNTER_Y + 0.1, -0.12);
    positions.pickle_bags = new THREE.Vector3(rightInnerX, COUNTER_Y + 0.05, 0.15);
  }

  // RIGHT OUTER & FAR ZONES: Hawawshi Press Station & Egyptian Mint Tea Station
  if (f.hawawshiUnlocked) {
    positions.hawawshi_stack = new THREE.Vector3(rightOuterX, COUNTER_Y + 0.07, -0.44);
    positions.hawawshi_press = new THREE.Vector3(rightOuterX, COUNTER_Y + 0.08, -0.14);
    positions.hawawshi_board = new THREE.Vector3(rightOuterX, COUNTER_Y + 0.07, 0.16);
  }

  if (f.mintTeaUnlocked) {
    const teaX = f.hawawshiUnlocked ? rightFarX : rightOuterX;
    positions.teapot = new THREE.Vector3(teaX, COUNTER_Y + 0.09, -0.44);
    positions.tea_cups = new THREE.Vector3(teaX, COUNTER_Y + 0.075, -0.14);
    positions.mint_bowl = new THREE.Vector3(teaX, COUNTER_Y + 0.07, 0.16);
  }

  // RESTAURANT DELIVERY STATIONS (Tier 2 & 3 ONLY)
  if (venueTier >= 2) {
    const phoneX = hasRightFar
      ? rightFarX
      : f.hawawshiUnlocked || f.mintTeaUnlocked
        ? rightOuterX
        : hasFries
          ? rightOuterX
          : rightInnerX;
    const phoneZ = !f.hawawshiUnlocked && !f.mintTeaUnlocked && hasFries ? 0.36 : 0.40;
    positions.delivery_phone = new THREE.Vector3(phoneX, COUNTER_Y + 0.075, phoneZ);
    positions.delivery_bag = new THREE.Vector3(0.22, COUNTER_Y + 0.11, 0.38);
    positions.delivery_rider = new THREE.Vector3(2.35, 1.45, -2.55);
  }

  // Raid Cover (Cart Tiers 0 & 1 ONLY)
  if (venueTier <= 1) {
    positions.raid_cover = new THREE.Vector3(0, COUNTER_Y + 0.14, -0.115);
    positions.light_switch = new THREE.Vector3(counterWidth / 2 - 0.06, COUNTER_Y + 0.62, -0.60);
  }

  // Bottom-left open under-counter bay: Permanent Egyptian Gas Cylinder (أنبوبة غاز) + Pyrosol & Aziza
  // Bottom-right under-counter shelf: Relocated 3D Retro Cart Radio (completely off the top food counter!)
  const gasX = -Math.min(0.42, counterWidth * 0.25);
  const radioX = Math.min(0.44, counterWidth * 0.27);
  positions.gas_cylinder = new THREE.Vector3(gasX, 0.38, 0.28);
  positions.pyrosol = new THREE.Vector3(gasX + 0.23, 0.345, 0.44);
  positions.aziza_stick = new THREE.Vector3(gasX + 0.41, 0.345, 0.46);
  positions.radio = new THREE.Vector3(radioX, 0.355, 0.43);
  positions.customer = new THREE.Vector3(0, 1.48, -1.58);

  return {
    positions,
    griddleItems,
    griddleCols,
    griddleWidth,
    counterWidth,
    hasFries,
    hasBurger,
  };
}

export interface GriddleVisualSlot {
  group: THREE.Group;
  servings: THREE.Group[];
  meatMat: THREE.MeshStandardMaterial;
  trayGlowMat: THREE.MeshStandardMaterial;
  stockPips: THREE.Mesh[];
  hitbox: THREE.Mesh;
}

export interface CounterRig {
  group: THREE.Group;
  layout: CounterLayout;
  slots: Partial<Record<MenuItemId, GriddleVisualSlot>>;
  hitboxes: THREE.Mesh[];
  tahinaCounterBottle: THREE.Group;
  spicesCounterJar: THREE.Group;
  chiliCounterJar: THREE.Group;
  pyrosolCounterCan: THREE.Group;
  pyrosolGlowMat: THREE.MeshStandardMaterial;
  azizaStickGroup: THREE.Group;
  azizaGlowMat: THREE.MeshStandardMaterial;
  ratingSignRig: RatingSignboardRig;
  radioRig: CartRadioRig;
  lightSwitchRig: LightSwitchRig | null;
  drinksCoolerRig: DrinksCoolerRig | null;
  hawawshiRig: HawawshiStationRig | null;
  mintTeaRig: MintTeaStationRig | null;
  coffeeRig: CoffeeStationRig | null;
  deliveryRig: DeliveryStationRig | null;
  raidCoverRig: RaidCoverRig | null;
  assistantRig: AssistantRig | null;
  themeDecorRig: ThemeDecorRig;
  customSignRig: CustomCartSignRig | null;
  canopyBulbMats: THREE.MeshStandardMaterial[];
  trashLid: THREE.Group;
  picklesSpoon: THREE.Group;
  counterOpenBag: THREE.Group;
  counterBagPickles: THREE.Group;
  counterBagTop: THREE.Mesh;
  griddleEmberMat: THREE.MeshStandardMaterial;
  gasCylinderGroup: THREE.Group;
  gasCylinderMat: THREE.MeshStandardMaterial;
  gasOutlineMesh: THREE.Mesh;
  gasCylinderHitbox: THREE.Mesh;
}

export interface BreadHandModel {
  group: THREE.Group;
  topCap?: THREE.Mesh;
}

export interface FirstPersonHandsRig {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  breadModels: Record<BreadType, BreadHandModel>;
  fillingsRoot: THREE.Group;
  tahinaRoot: THREE.Group;
  fillings: Record<MenuItemId, { scoop1: THREE.Group; scoop2: THREE.Group }>;
  lettuceInHand: THREE.Group;
  tomatoInHand: THREE.Group;
  chiliFlakesInHand: THREE.Group;
  tahinaSegments: THREE.Mesh[];
  tongsGroup: THREE.Group;
  tongsLeftJaw: THREE.Mesh;
  tongsRightJaw: THREE.Mesh;
  tongsPayload: THREE.Mesh;
  heldTahinaBottle: THREE.Group;
  heldSpicesJar: THREE.Group;
  heldChiliJar: THREE.Group;
  heldPyrosolCan: THREE.Group;
  heldPickleBag: THREE.Group;
  heldHawawshi: THREE.Group;
  heldKnife: THREE.Group;
  heldPepsiBottle: THREE.Group;
  pepsiCapMesh: THREE.Mesh;
  heldWaterBottle: THREE.Group;
  heldSugarcaneCup: THREE.Group;
  heldMintTeaCup: THREE.Group;
  heldCoffeeCup: THREE.Group;
}

export interface CustomerRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  hitbox: THREE.Mesh;
  customerType: CustomerType;
  skinMat: THREE.MeshStandardMaterial;
  baseSkinColor: number;
  earSteamL: THREE.Mesh;
  earSteamR: THREE.Mesh;
  phoneRecMat?: THREE.MeshStandardMaterial;
  sweatDrop?: THREE.Mesh;
}

function makeHitbox(
  station: StationId,
  w: number,
  h: number,
  d: number,
  pos: THREE.Vector3,
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  mesh.position.copy(pos);
  mesh.userData.station = station;
  return mesh;
}

function createKalawiSliceGeometry(scale = 1): THREE.BufferGeometry {
  const s = 0.025 * scale;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, s * 1.15, -Math.PI * 0.15, Math.PI * 1.15, false);
  shape.absarc(-s * 0.72, -s * 0.34, s * 0.34, Math.PI * 0.85, Math.PI * 1.95, false);
  shape.absarc(0, -s * 0.08, s * 0.48, Math.PI * 1.05, -Math.PI * 0.05, true);
  shape.absarc(s * 0.72, -s * 0.34, s * 0.34, Math.PI * 1.05, Math.PI * 2.15, false);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.011 * scale,
    bevelEnabled: true,
    bevelThickness: 0.0028 * scale,
    bevelSize: 0.0026 * scale,
    bevelSegments: 1,
    curveSegments: 6,
  });
  geom.center();
  return geom;
}

function buildSogoqLink(
  meatMat: THREE.MeshStandardMaterial,
  charMat: THREE.MeshStandardMaterial,
  cutMat: THREE.MeshStandardMaterial,
  scale = 1,
  sliced = false,
): THREE.Group {
  const g = new THREE.Group();
  const r = 0.0145 * scale;
  const len = (sliced ? 0.036 : 0.054) * scale;

  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.02, len, 7), meatMat);
  body.castShadow = true;
  g.add(body);

  const knotGeom = new THREE.ConeGeometry(r * 0.78, 0.013 * scale, 6);
  const knotBot = new THREE.Mesh(knotGeom, charMat);
  knotBot.position.y = -len / 2 - 0.005 * scale;
  knotBot.rotation.x = Math.PI;
  g.add(knotBot);

  if (sliced) {
    const cutDisc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.98, r * 0.98, 0.003, 8), cutMat);
    cutDisc.position.y = len / 2 + 0.001;
    cutDisc.rotation.z = 0.26;
    g.add(cutDisc);
  } else {
    const knotTop = new THREE.Mesh(knotGeom, charMat);
    knotTop.position.y = len / 2 + 0.005 * scale;
    g.add(knotTop);
  }
  return g;
}

function buildKoftaFinger(
  koftaMat: THREE.MeshStandardMaterial,
  holeMat: THREE.MeshStandardMaterial,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  const r = 0.0145 * scale;
  const len = 0.084 * scale;

  const finger = new THREE.Mesh(new THREE.CapsuleGeometry(r, len - r * 1.6, 3, 7), koftaMat);
  finger.castShadow = true;
  g.add(finger);

  const holeGeom = new THREE.CylinderGeometry(r * 0.34, r * 0.34, 0.006, 6);
  const holeTop = new THREE.Mesh(holeGeom, holeMat);
  holeTop.position.y = len / 2 - 0.001;
  const holeBot = holeTop.clone();
  holeBot.position.y = -len / 2 + 0.001;
  g.add(holeTop, holeBot);
  return g;
}

function buildBaladiLoafMesh(
  textures: ProceduralTextureSet,
  openPocket: boolean,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  const crustMat = new THREE.MeshStandardMaterial({
    map: textures.baladiCrust,
    color: 0xffffff,
    roughness: 0.88,
    flatShading: true,
  });
  const innerPocketMat = new THREE.MeshStandardMaterial({
    color: 0xa67444,
    roughness: 0.92,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const cavityDarkMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a1e,
    roughness: 0.95,
    flatShading: true,
  });

  const rad = 0.088 * scale;
  const bottomHalf = new THREE.Mesh(
    new THREE.SphereGeometry(rad, 11, 5, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48),
    crustMat,
  );
  bottomHalf.scale.set(1.04, 0.25, 0.98);
  bottomHalf.position.y = 0.008 * scale;
  bottomHalf.castShadow = true;
  g.add(bottomHalf);

  const innerFloor = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.88, 10), innerPocketMat);
  innerFloor.rotation.x = -Math.PI / 2;
  innerFloor.position.set(0, 0.009 * scale, 0.004 * scale);
  g.add(innerFloor);

  const cavity = new THREE.Mesh(new THREE.BoxGeometry(rad * 1.15, 0.012 * scale, rad * 0.4), cavityDarkMat);
  cavity.position.set(0, 0.014 * scale, rad * 0.28);
  g.add(cavity);

  const topPivot = new THREE.Group();
  topPivot.position.set(0, 0.012 * scale, -rad * 0.72);
  const topDome = new THREE.Mesh(
    new THREE.SphereGeometry(rad, 11, 6, 0, Math.PI * 2, 0, Math.PI * 0.52),
    crustMat,
  );
  topDome.scale.set(1.05, 0.36, 0.98);
  topDome.position.set(0, 0, rad * 0.72);
  topDome.castShadow = true;
  topPivot.add(topDome);

  topPivot.rotation.x = openPocket ? -0.26 : -0.09;
  g.add(topPivot);
  return g;
}

function buildFinoRollMesh(openSlit: boolean, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const crustMat = new THREE.MeshStandardMaterial({
    color: 0xe69f3a,
    roughness: 0.7,
    flatShading: true,
  });
  const crumbMat = new THREE.MeshStandardMaterial({
    color: 0xfce6bd,
    roughness: 0.9,
    flatShading: true,
  });

  const cheekGeom = new THREE.SphereGeometry(0.035 * scale, 9, 6);
  const leftCheek = new THREE.Mesh(cheekGeom, crustMat);
  leftCheek.scale.set(0.68, 0.74, 2.55);
  leftCheek.position.set(openSlit ? -0.023 * scale : -0.014 * scale, 0.02 * scale, 0);
  leftCheek.rotation.z = openSlit ? 0.24 : 0.1;
  leftCheek.castShadow = true;

  const rightCheek = new THREE.Mesh(cheekGeom, crustMat);
  rightCheek.scale.set(0.68, 0.74, 2.55);
  rightCheek.position.set(openSlit ? 0.023 * scale : 0.014 * scale, 0.02 * scale, 0);
  rightCheek.rotation.z = openSlit ? -0.24 : -0.1;
  rightCheek.castShadow = true;

  const heel = new THREE.Mesh(cheekGeom, crustMat);
  heel.scale.set(openSlit ? 1.05 : 0.85, 0.42, 2.45);
  heel.position.set(0, 0.008 * scale, 0);

  const crumb = new THREE.Mesh(
    new THREE.BoxGeometry((openSlit ? 0.044 : 0.022) * scale, 0.014 * scale, 0.135 * scale),
    crumbMat,
  );
  crumb.position.set(0, 0.02 * scale, 0);

  g.add(heel, leftCheek, rightCheek, crumb);
  return g;
}

function buildKaiserBunMesh(scale = 1): BreadHandModel {
  const g = new THREE.Group();
  const bunMat = new THREE.MeshStandardMaterial({
    color: 0xde8e2c,
    roughness: 0.66,
    flatShading: true,
  });
  const crumbMat = new THREE.MeshStandardMaterial({
    color: 0xfbe5bd,
    roughness: 0.9,
    flatShading: true,
  });
  const sesameMat = new THREE.MeshStandardMaterial({
    color: 0xfff7dd,
    roughness: 0.75,
    flatShading: true,
  });

  const rad = 0.072 * scale;
  const heel = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.98, rad * 0.88, 0.024 * scale, 11), bunMat);
  heel.position.y = 0.012 * scale;
  heel.castShadow = true;
  const heelCrumb = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.94, 11), crumbMat);
  heelCrumb.rotation.x = -Math.PI / 2;
  heelCrumb.position.y = 0.025 * scale;
  g.add(heel, heelCrumb);

  const topCap = new THREE.Mesh(
    new THREE.SphereGeometry(rad, 11, 7, 0, Math.PI * 2, 0, Math.PI * 0.54),
    bunMat,
  );
  topCap.scale.set(1, 0.72, 1);
  topCap.position.y = 0.028 * scale;
  topCap.castShadow = true;

  const seedGeom = new THREE.CapsuleGeometry(0.0024 * scale, 0.0042 * scale, 2, 4);
  for (let i = 0; i < 18; i += 1) {
    const ring = i < 6 ? 0.34 : 0.65;
    const ang = (i / (i < 6 ? 6 : 12)) * Math.PI * 2 + (i % 2) * 0.25;
    const rPos = rad * ring;
    const yPos = Math.sqrt(Math.max(0.0001, rad * rad - rPos * rPos)) + 0.002 * scale;
    const seed = new THREE.Mesh(seedGeom, sesameMat);
    seed.position.set(Math.cos(ang) * rPos, yPos, Math.sin(ang) * rPos);
    seed.rotation.set(Math.PI / 2 + Math.sin(ang) * 0.35, ang, Math.cos(ang) * 0.35);
    topCap.add(seed);
  }

  g.add(topCap);
  return { group: g, topCap };
}

/**
 * Colorful mixed Egyptian pickles cluster (pink turnips, yellow lemon wedges,
 * green peppers/olives, orange carrots, cream cauliflower).
 */
function buildColorfulPicklesCluster(count: number, radius: number, height: number): THREE.Group {
  const g = new THREE.Group();
  const colors = [
    0xf472b6, // pink pickled turnip (لفت)
    0xfacc15, // bright yellow pickled lemon (ليمون)
    0x4ade80, // green pickled chili/olive (فلفل وزيتون)
    0xfb923c, // orange pickled carrot (جزر)
    0xfef3c7, // cream garlic/cauliflower
  ];
  const mats = colors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.36, flatShading: true }),
  );
  const cubeGeom = new THREE.BoxGeometry(0.024, 0.02, 0.022);
  const discGeom = new THREE.CylinderGeometry(0.015, 0.015, 0.01, 7);

  for (let i = 0; i < count; i += 1) {
    const layer = Math.floor(i / 6);
    const ang = (i * 2.39996) % (Math.PI * 2);
    const r = radius * (0.25 + ((i * 37) % 100) / 140);
    const isLemon = i % 5 === 1;
    const piece = new THREE.Mesh(isLemon ? discGeom : cubeGeom, mats[i % mats.length]);
    piece.position.set(
      Math.cos(ang) * r,
      0.014 + Math.min(height, layer * 0.022 + ((i % 3) * 0.004)),
      Math.sin(ang) * r,
    );
    piece.rotation.set(i * 0.7, i * 1.1, i * 0.45);
    g.add(piece);
  }
  return g;
}

/**
 * Transparent knotted plastic bag filled with colorful mixed Egyptian pickles
 * held by the player's right hand (matching the reference image!).
 */
function buildHeldTiedPickleBag(): THREE.Group {
  const bag = new THREE.Group();
  const plasticMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.18,
    metalness: 0.06,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
    flatShading: true,
  });

  // Pinched knotted top ears right under the fingers (y = 0)
  const earGeom = new THREE.ConeGeometry(0.018, 0.036, 5);
  const earL = new THREE.Mesh(earGeom, plasticMat);
  earL.position.set(-0.012, 0.018, 0);
  earL.rotation.z = 0.45;
  const earR = new THREE.Mesh(earGeom, plasticMat);
  earR.position.set(0.012, 0.018, 0);
  earR.rotation.z = -0.45;

  // Tightly twisted neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.028, 0.035, 7), plasticMat);
  neck.position.y = -0.018;

  // Flared translucent pouch hanging below fingers
  const pouch = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.068, 0.115, 8), plasticMat);
  pouch.position.y = -0.092;
  pouch.scale.set(1.08, 1, 0.72);

  // Colorful mixed pickles sitting inside the bottom of the bag
  const pickles = buildColorfulPicklesCluster(16, 0.042, 0.055);
  pickles.position.y = -0.145;
  pickles.scale.set(1.0, 0.92, 0.72);

  bag.add(pickles, pouch, neck, earL, earR);
  return bag;
}

function buildFoodClustersForSlot(
  item: MenuItemId,
  meatMat: THREE.MeshStandardMaterial,
  chiliMat: THREE.MeshStandardMaterial,
  onionMat: THREE.MeshStandardMaterial,
  textures: ProceduralTextureSet,
  scaleFactor = 1,
): THREE.Group[] {
  const servings: THREE.Group[] = [];
  const ox = 0.056 * scaleFactor;
  const oz = 0.052 * scaleFactor;
  const offsets: [number, number][] = [
    [-ox, -oz],
    [ox, -oz],
    [-ox, oz],
    [ox, oz],
  ];

  const kebdaCubeGeom = new THREE.BoxGeometry(0.02 * scaleFactor, 0.015 * scaleFactor, 0.018 * scaleFactor);
  const chiliRingGeom = new THREE.TorusGeometry(0.0095 * scaleFactor, 0.0034 * scaleFactor, 4, 6);
  const kalawiGeom = createKalawiSliceGeometry(scaleFactor);
  const fryGeom = new THREE.BoxGeometry(0.011, 0.068, 0.011);
  const cutletGeom = new THREE.BoxGeometry(0.056 * scaleFactor, 0.016, 0.044 * scaleFactor);
  const pattyGeom = new THREE.CylinderGeometry(0.044 * scaleFactor, 0.046 * scaleFactor, 0.022, 10);

  const charMat = new THREE.MeshStandardMaterial({ color: 0x4d170c, roughness: 0.72, flatShading: true });
  const sogoqCutMat = new THREE.MeshStandardMaterial({ map: textures.sogoqCut, roughness: 0.55 });
  const koftaHoleMat = new THREE.MeshStandardMaterial({ color: 0x261209, roughness: 0.9 });
  const searMat = new THREE.MeshStandardMaterial({ color: 0x1e0e08, roughness: 0.9 });
  const lemonMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.55, flatShading: true });

  if (item === 'kofta') {
    meatMat.map = textures.koftaGrill;
    meatMat.needsUpdate = true;
  }

  for (let s = 0; s < 4; s += 1) {
    const cluster = new THREE.Group();
    cluster.position.set(offsets[s][0], 0, offsets[s][1]);

    if (item === 'kebda' || item === 'kebd_qawanes') {
      for (let i = 0; i < 6; i += 1) {
        const cube = new THREE.Mesh(kebdaCubeGeom, meatMat);
        const ang = (i / 6) * Math.PI * 2 + s * 0.6;
        const rad = i < 4 ? 0.021 * scaleFactor : 0.008 * scaleFactor;
        cube.position.set(
          Math.cos(ang) * rad,
          0.012 + (i >= 4 ? 0.014 : 0),
          Math.sin(ang) * rad,
        );
        cube.rotation.set(0.35 * (i % 3), i * 1.05 + s, 0.25 * (i % 2));
        cube.castShadow = true;
        cluster.add(cube);
      }
      for (let c = 0; c < 2; c += 1) {
        const ring = new THREE.Mesh(chiliRingGeom, item === 'kebd_qawanes' && c === 1 ? onionMat : chiliMat);
        ring.position.set((c === 0 ? -0.012 : 0.015) * scaleFactor, 0.028 + c * 0.004, (c === 0 ? 0.01 : -0.012) * scaleFactor);
        ring.rotation.set(Math.PI / 2 + 0.35 * (c === 0 ? 1 : -1), 0.3, c * 1.1);
        cluster.add(ring);
      }
    } else if (item === 'sogoq' || item === 'smoked_sogoq') {
      for (let i = 0; i < 3; i += 1) {
        const isSliced = i === 2;
        const link = buildSogoqLink(meatMat, charMat, sogoqCutMat, scaleFactor, isSliced);
        link.position.set(
          (i - 1) * 0.022 * scaleFactor,
          0.015 + (i === 1 ? 0.012 : 0),
          (i === 2 ? 0.018 : -0.006) * scaleFactor,
        );
        link.rotation.set(Math.PI / 2 + (isSliced ? -0.35 : 0.1), 0.25 * i, 0.55 + i * 0.52);
        cluster.add(link);
      }
    } else if (item === 'kofta') {
      for (let i = 0; i < 2; i += 1) {
        const finger = buildKoftaFinger(meatMat, koftaHoleMat, scaleFactor);
        finger.position.set(
          (i === 0 ? -0.014 : 0.016) * scaleFactor,
          0.015 + i * 0.013,
          (i === 0 ? 0.004 : -0.006) * scaleFactor,
        );
        finger.rotation.set(Math.PI / 2, 0.12 * i, 0.35 + i * 0.45);
        cluster.add(finger);
      }
    } else if (item === 'kalawi') {
      for (let i = 0; i < 3; i += 1) {
        const slice = new THREE.Mesh(kalawiGeom, meatMat);
        slice.position.set(
          (i - 1) * 0.019 * scaleFactor,
          0.013 + (i === 1 ? 0.012 : 0),
          (i % 2 === 0 ? -0.01 : 0.012) * scaleFactor,
        );
        slice.rotation.set(Math.PI / 2 - 0.28, 0.2 * i, i * 1.65 + s * 0.7);
        slice.castShadow = true;
        cluster.add(slice);
      }
    } else if (item === 'kebda_radda') {
      const cut = new THREE.Mesh(cutletGeom, meatMat);
      cut.position.y = 0.012;
      cut.rotation.y = s * 0.45;
      cut.castShadow = true;
      cluster.add(cut);
      if (s === 0) {
        const lemon = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 6), lemonMat);
        lemon.position.set(0.02, 0.024, 0.01);
        cluster.add(lemon);
      }
    } else if (item === 'burger') {
      const patty = new THREE.Mesh(pattyGeom, meatMat);
      patty.position.y = 0.014;
      patty.castShadow = true;
      const grill1 = new THREE.Mesh(new THREE.BoxGeometry(0.062 * scaleFactor, 0.004, 0.006), searMat);
      grill1.position.y = 0.026;
      const grill2 = grill1.clone();
      grill2.rotation.y = Math.PI / 2;
      cluster.add(patty, grill1, grill2);
    } else if (item === 'fries') {
      cluster.position.set(s % 2 === 0 ? -0.022 : 0.022, 0.02, s < 2 ? -0.022 : 0.022);
      for (let i = 0; i < 6; i += 1) {
        const stick = new THREE.Mesh(fryGeom, meatMat);
        stick.position.set((i - 2.5) * 0.008, 0.028, (i % 2) * 0.012 - 0.006);
        stick.rotation.set((i % 3 - 1) * 0.22, i * 0.5, (i % 2 === 0 ? 1 : -1) * 0.25);
        cluster.add(stick);
      }
    }

    servings.push(cluster);
  }

  return servings;
}

function buildStockPips(slotWidth: number, frontZ: number): THREE.Mesh[] {
  const pips: THREE.Mesh[] = [];
  const geom = new THREE.SphereGeometry(0.011, 7, 5);
  const spacing = Math.min(0.036, (slotWidth * 0.58) / 3);
  for (let i = 0; i < 4; i += 1) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffd54f,
      emissive: 0xffb300,
      emissiveIntensity: 1.15,
      roughness: 0.2,
    });
    const pip = new THREE.Mesh(geom, mat);
    pip.position.set((i - 1.5) * spacing, 0.016, frontZ);
    pips.push(pip);
  }
  return pips;
}

function buildTahinaBottleModel(): THREE.Group {
  const bottle = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.3, flatShading: true });
  const labelMat = new THREE.MeshStandardMaterial({ color: 0xc93b2b, roughness: 0.52, flatShading: true });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xe3a830, roughness: 0.32, metalness: 0.15, flatShading: true });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.039, 0.145, 10), bodyMat);
  body.position.y = 0.072;
  body.castShadow = true;
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.038, 0.052, 10), labelMat);
  label.position.y = 0.072;
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.035, 0.025, 10), bodyMat);
  shoulder.position.y = 0.156;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.021, 0.018, 10), capMat);
  cap.position.y = 0.176;
  const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.042, 8), capMat);
  nozzle.position.y = 0.204;

  bottle.add(body, label, shoulder, cap, nozzle);
  return bottle;
}

function buildSpicesJarModel(): THREE.Group {
  const jar = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xffe4b5, roughness: 0.22, transparent: true, opacity: 0.82, flatShading: true });
  const cuminMat = new THREE.MeshStandardMaterial({ color: 0xb87624, roughness: 0.85, flatShading: true });
  const chiliMat = new THREE.MeshStandardMaterial({ color: 0xc22b1e, roughness: 0.82, flatShading: true });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a136, roughness: 0.26, metalness: 0.85, flatShading: true });

  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.11, 8), glassMat);
  shell.position.y = 0.055;
  const cuminFill = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.033, 0.05, 8), cuminMat);
  cuminFill.position.y = 0.028;
  const chiliFill = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.038, 8), chiliMat);
  chiliFill.position.y = 0.072;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.038, 0.026, 8), brassMat);
  lid.position.y = 0.12;
  jar.add(shell, cuminFill, chiliFill, lid);
  return jar;
}

export function buildDynamicCounter(
  unlockedItems: MenuItemId[],
  venueTier: VenueTier,
  textures: ProceduralTextureSet,
  features: Partial<CounterFeatures> = {},
): CounterRig {
  const f = { ...DEFAULT_COUNTER_FEATURES, ...features };
  const group = new THREE.Group();
  const layout = computeCounterLayout(unlockedItems, venueTier, f);
  const hitboxes: THREE.Mesh[] = [];
  const slots: Partial<Record<MenuItemId, GriddleVisualSlot>> = {};
  const canopyBulbMats: THREE.MeshStandardMaterial[] = [];

  const isLuxury = venueTier === 3;
  const isNeonTheme = f.theme === 'neon';
  const topMat = isNeonTheme
    ? new THREE.MeshStandardMaterial({
        map: textures.metalAlbedo,
        color: 0x334155,
        roughness: 0.24,
        metalness: 0.85,
        flatShading: true,
      })
    : isLuxury
      ? new THREE.MeshStandardMaterial({
          map: textures.marbleAlbedo,
          color: 0xffffff,
          roughness: 0.24,
          metalness: 0.12,
        })
      : new THREE.MeshStandardMaterial({
          map: textures.metalAlbedo,
          bumpMap: textures.metalBump,
          bumpScale: 0.004,
          color: 0xffffff,
          roughness: venueTier >= 1 ? 0.25 : 0.36,
          metalness: venueTier >= 1 ? 0.82 : 0.7,
          flatShading: true,
        });

  const bodyMat = new THREE.MeshStandardMaterial({
    color: isNeonTheme
      ? 0x0f172a
      : venueTier === 3
        ? 0x1e1a18
        : venueTier === 2
          ? 0x7c4824
          : venueTier === 1
            ? 0x185b5c
            : 0xb02721,
    roughness: isNeonTheme ? 0.32 : venueTier === 3 ? 0.45 : 0.5,
    metalness: isNeonTheme ? 0.6 : venueTier === 1 ? 0.35 : 0.15,
    flatShading: true,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6ad38,
    roughness: 0.25,
    metalness: 0.85,
    flatShading: true,
  });

  const darkIronMat = new THREE.MeshStandardMaterial({
    map: textures.griddleAlbedo,
    color: 0xffffff,
    roughness: 0.46,
    metalness: 0.55,
    flatShading: true,
  });

  const rimIronMat = new THREE.MeshStandardMaterial({
    color: 0x35312f,
    roughness: 0.4,
    metalness: 0.78,
    flatShading: true,
  });

  // 1. Counter Chassis, Open Left Gas Bay, Right Metal Drawer & Raised Metallic Side Rails (matching reference!)
  const cw = layout.counterWidth;
  const underBayMat = new THREE.MeshStandardMaterial({
    color: venueTier === 3 ? 0x1a1614 : venueTier === 2 ? 0x5c361c : 0x5a5652,
    roughness: 0.62,
    metalness: venueTier <= 1 ? 0.55 : 0.15,
    flatShading: true,
  });
  const drawerFaceMat = new THREE.MeshStandardMaterial({
    color: venueTier === 3 ? 0x2b2522 : venueTier === 2 ? 0x7c4824 : 0x8d8780,
    roughness: 0.42,
    metalness: venueTier <= 1 ? 0.68 : 0.18,
    flatShading: true,
  });
  const woodPoleMat = new THREE.MeshStandardMaterial({
    color: 0x6b3f1d,
    roughness: 0.78,
    flatShading: true,
  });

  // Back customer-facing cart apron + floor shelf + right side wall + center divider (leaving front-left bay OPEN!)
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.06, 0.78, 0.58), bodyMat);
  backPanel.position.set(0, 0.52, -0.35);
  backPanel.receiveShadow = true;
  group.add(backPanel);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.04, 0.075, 0.6), brassMat);
  stripe.position.set(0, 0.64, -0.35);
  group.add(stripe);

  const lowerShelf = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.08, 0.045, 0.64), underBayMat);
  lowerShelf.position.set(0, 0.32, 0.22);
  lowerShelf.receiveShadow = true;
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.64, 0.62), underBayMat);
  rightWall.position.set(cw / 2 - 0.05, 0.6, 0.18);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.64, 0.44), underBayMat);
  leftWall.position.set(-cw / 2 + 0.05, 0.6, 0.06);
  const centerDivider = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.58, 0.58), underBayMat);
  centerDivider.position.set(0.08, 0.61, 0.18);
  group.add(lowerShelf, rightWall, leftWall, centerDivider);

  // Front-right metallic under-counter drawer with pull knob (matching reference!)
  const drawerW = cw / 2 - 0.16;
  const drawerCenterX = 0.1 + drawerW / 2;
  const drawerBox = new THREE.Mesh(new THREE.BoxGeometry(drawerW, 0.24, 0.52), drawerFaceMat);
  drawerBox.position.set(drawerCenterX, 0.73, 0.28);
  const drawerRim = new THREE.Mesh(new THREE.BoxGeometry(drawerW + 0.02, 0.028, 0.04), rimIronMat);
  drawerRim.position.set(drawerCenterX, 0.85, 0.53);
  const drawerKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.05, 8), rimIronMat);
  drawerKnob.rotation.x = Math.PI / 2;
  drawerKnob.position.set(drawerCenterX, 0.73, 0.555);
  group.add(drawerBox, drawerRim, drawerKnob);

  // Brushed Stainless-Steel Counter Surface
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.062, 1.18), topMat);
  counterTop.position.set(0, COUNTER_Y - 0.031, -0.08);
  counterTop.receiveShadow = true;
  group.add(counterTop);

  // Raised metallic guard walls around back, left, and right edges of counter
  const guardMat = isLuxury || venueTier === 1 ? brassMat : topMat;
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.11, 0.042), guardMat);
  frontLip.position.set(0, COUNTER_Y + 0.045, -0.65);
  const leftGuard = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.105, 1.12), guardMat);
  leftGuard.position.set(-cw / 2 + 0.019, COUNTER_Y + 0.042, -0.09);
  const rightGuard = leftGuard.clone();
  rightGuard.position.x = cw / 2 - 0.019;
  group.add(frontLip, leftGuard, rightGuard);

  // Tier 1+ Bigger Cart & Restaurants: Tidy recessed stainless/brass zone divider strips + front trim rail
  if (venueTier >= 1) {
    const divMat = isLuxury ? brassMat : rimIronMat;
    const divHalfX = layout.griddleWidth / 2 + 0.055;
    [-divHalfX, divHalfX].forEach((dx) => {
      const zoneBar = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.018, 0.88), divMat);
      zoneBar.position.set(dx, COUNTER_Y + 0.008, -0.14);
      group.add(zoneBar);
    });
    const frontAccentStrip = new THREE.Mesh(
      new THREE.BoxGeometry(cw - 0.02, 0.024, 0.022),
      brassMat,
    );
    frontAccentStrip.position.set(0, COUNTER_Y + 0.105, -0.65);
    group.add(frontAccentStrip);

    // Tier 1 Bigger Cart: Festive Khayamiya decorative front skirt band + brass corner studs
    if (venueTier === 1) {
      const skirtMat = new THREE.MeshStandardMaterial({
        map: textures.khayamiyaBanner,
        color: 0xffffff,
        roughness: 0.72,
        flatShading: true,
      });
      const frontSkirt = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.06, 0.16, 0.025), skirtMat);
      frontSkirt.position.set(0, COUNTER_Y - 0.02, -0.658);
      group.add(frontSkirt);

      // Clean brushed-brass front corner caps
      [-cw / 2 + 0.03, cw / 2 - 0.03].forEach((cx) => {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.13, 8), brassMat);
        cap.position.set(cx, COUNTER_Y + 0.05, -0.65);
        group.add(cap);
      });
    }

    // Tier 3 Modern Restaurant: Warm LED under-lip counter glow strip
    if (venueTier === 3) {
      const ledStripMat = new THREE.MeshStandardMaterial({
        color: 0xffe6a3,
        emissive: 0xffb733,
        emissiveIntensity: 1.5,
      });
      const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.08, 0.018, 0.02), ledStripMat);
      ledStrip.position.set(0, COUNTER_Y - 0.07, -0.648);
      group.add(ledStrip);
    }
  }

  // Brass gas manifold fitting tucked under the center front overhang (hose plugs in here!)
  const manifoldBlock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.085, 0.06), brassMat);
  manifoldBlock.position.set(-0.02, 0.855, 0.455);
  const manifoldNut = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 7), rimIronMat);
  manifoldNut.position.set(-0.02, 0.805, 0.46);
  group.add(manifoldBlock, manifoldNut);

  if (venueTier <= 1) {
    const halfX = cw / 2 - 0.04;
    const poleHeight = venueTier === 1 ? 1.38 : 1.72;
    const poleGeom = new THREE.CylinderGeometry(
      venueTier === 1 ? 0.028 : 0.024,
      venueTier === 1 ? 0.032 : 0.028,
      poleHeight,
      8,
    );
    [
      [-halfX, -0.64],
      [halfX, -0.64],
      [-halfX, 0.44],
      [halfX, 0.44],
    ].forEach(([px, pz]) => {
      const pole = new THREE.Mesh(poleGeom, venueTier === 1 ? brassMat : woodPoleMat);
      pole.position.set(px, COUNTER_Y + poleHeight / 2, pz);
      group.add(pole);

      if (venueTier === 1) {
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.05, 8), brassMat);
        collar.position.set(px, COUNTER_Y + 0.14, pz);
        group.add(collar);
      }
    });

    const roofMat = new THREE.MeshStandardMaterial({
      map: textures.khayamiyaBanner,
      color: 0xffffff,
      roughness: 0.78,
      side: THREE.DoubleSide,
      flatShading: true,
    });
    const canopyY = venueTier === 1 ? COUNTER_Y + 1.34 : COUNTER_Y + 1.69;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.18, 0.07, 1.34), roofMat);
    canopy.position.set(0, canopyY, -0.08);
    group.add(canopy);

    if (venueTier === 1) {
      // Decorative Khayamiya front valance + gold trim clearly visible at top of FPV view!
      const valanceY = COUNTER_Y + 1.15;
      const valance = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.16, 0.13, 0.03), roofMat);
      valance.position.set(0, valanceY, -0.645);
      const goldValanceTrim = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.18, 0.022, 0.036), brassMat);
      goldValanceTrim.position.set(0, valanceY - 0.072, -0.645);
      group.add(valance, goldValanceTrim);

      // FPV-Visible Festive Bunting Garland (زينة ملونة) + Warm Glowing Fairy Bulbs arching cleanly above customer
      const garlandColors = [0xdc2626, 0xfacc15, 0x0d9488, 0xf97316, 0xfef3c7, 0x2563eb];
      const garlandWireMat = new THREE.MeshBasicMaterial({ color: 0x3b2314 });
      const garlandCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-halfX, COUNTER_Y + 0.94, -0.625),
        new THREE.Vector3(0, COUNTER_Y + 1.11, -0.625),
        new THREE.Vector3(halfX, COUNTER_Y + 0.94, -0.625),
      );
      const garlandCord = new THREE.Mesh(
        new THREE.TubeGeometry(garlandCurve, 16, 0.006, 4, false),
        garlandWireMat,
      );
      group.add(garlandCord);

      const flagGeom = new THREE.ConeGeometry(0.056, 0.115, 3);
      const bulbGeom = new THREE.SphereGeometry(0.025, 7, 6);
      const flagCount = 13;
      for (let i = 0; i < flagCount; i += 1) {
        const t = (i + 0.5) / flagCount;
        const pt = garlandCurve.getPoint(t);
        const flag = new THREE.Mesh(
          flagGeom,
          new THREE.MeshStandardMaterial({
            color: garlandColors[i % garlandColors.length],
            roughness: 0.62,
            flatShading: true,
          }),
        );
        flag.position.set(pt.x, pt.y - 0.055, pt.z);
        flag.rotation.x = Math.PI;
        group.add(flag);

        const bMat = new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0xffe066 : 0xffa94d,
          emissive: i % 2 === 0 ? 0xffcc33 : 0xff922b,
          emissiveIntensity: 1.85,
        });
        canopyBulbMats.push(bMat);
        const bulb = new THREE.Mesh(bulbGeom, bMat);
        bulb.position.set(pt.x, pt.y + 0.008, pt.z + 0.014);
        group.add(bulb);
      }

      // Two Ornate Multi-Part Hanging Brass Mini-Fanoos Lanterns on Left & Right Front Poles (clearly visible in FPV!)
      const lanternGlassMat = new THREE.MeshStandardMaterial({
        color: 0xffdf80,
        emissive: 0xffa822,
        emissiveIntensity: 2.1,
        roughness: 0.2,
      });
      canopyBulbMats.push(lanternGlassMat);

      [-1, 1].forEach((side) => {
        const lx = side * (halfX - 0.19);
        const ly = COUNTER_Y + 0.78;
        const lz = -0.61;
        const fanoosGroup = new THREE.Group();
        fanoosGroup.position.set(lx, ly, lz);

        // Curved bracket arm back to front brass pole
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.016, 0.016), brassMat);
        bracket.position.set(side * 0.095, 0.145, -0.02);
        const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.11, 5), brassMat);
        chain.position.set(0, 0.09, 0);
        const topCap = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.068, 6), brassMat);
        topCap.position.set(0, 0.035, 0);
        const glassCore = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.095, 6), lanternGlassMat);
        glassCore.position.set(0, -0.042, 0);
        const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.034, 0.032, 6), brassMat);
        baseRing.position.set(0, -0.102, 0);
        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.034, 5), brassMat);
        finial.rotation.x = Math.PI;
        finial.position.set(0, -0.132, 0);

        fanoosGroup.add(bracket, chain, topCap, glassCore, baseRing, finial);
        group.add(fanoosGroup);
      });
    } else {
      const bulbGeom = new THREE.SphereGeometry(0.026, 7, 6);
      const bulbCount = 7;
      for (let i = 0; i < bulbCount; i += 1) {
        const bMat = new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0xffd86b : 0xff9f43,
          emissive: i % 2 === 0 ? 0xffc83d : 0xff8c24,
          emissiveIntensity: 1.4,
        });
        canopyBulbMats.push(bMat);
        const bulb = new THREE.Mesh(bulbGeom, bMat);
        bulb.position.set(-halfX + (i / (bulbCount - 1)) * (halfX * 2), COUNTER_Y + 1.54, -0.64);
        group.add(bulb);
      }
    }
  }

  // 2. Dynamic Center Griddle
  const gw = layout.griddleWidth;
  const gd = 0.64;
  const griddleBase = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.045, gd), darkIronMat);
  griddleBase.position.set(0, COUNTER_Y + 0.022, -0.115);
  griddleBase.receiveShadow = true;
  group.add(griddleBase);

  const rimH = 0.055;
  const northRim = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.02, rimH, 0.02), rimIronMat);
  northRim.position.set(0, COUNTER_Y + 0.03, -0.435);
  const southRim = northRim.clone();
  southRim.position.z = 0.205;
  const westRim = new THREE.Mesh(new THREE.BoxGeometry(0.02, rimH, gd + 0.02), rimIronMat);
  westRim.position.set(-gw / 2, COUNTER_Y + 0.03, -0.115);
  const eastRim = westRim.clone();
  eastRim.position.x = gw / 2;
  const midRowDiv = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.046, 0.016), rimIronMat);
  midRowDiv.position.set(0, COUNTER_Y + 0.032, -0.115);
  group.add(northRim, southRim, westRim, eastRim, midRowDiv);

  const slotW = (gw - 0.05) / layout.griddleCols;
  for (let c = 1; c < layout.griddleCols; c += 1) {
    const dx = -((layout.griddleCols - 1) * slotW) / 2 + (c - 0.5) * slotW;
    const divZ = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.046, gd), rimIronMat);
    divZ.position.set(dx, COUNTER_Y + 0.032, -0.115);
    group.add(divZ);
  }

  const griddleEmberMat = new THREE.MeshStandardMaterial({
    color: 0xff5722,
    emissive: 0xff4500,
    emissiveIntensity: 1.5,
  });
  const ember = new THREE.Mesh(new THREE.BoxGeometry(gw - 0.08, 0.014, 0.014), griddleEmberMat);
  ember.position.set(0, COUNTER_Y + 0.008, 0.215);
  group.add(ember);

  const chiliMat = new THREE.MeshStandardMaterial({ color: 0x36c234, roughness: 0.42, flatShading: true });
  const onionMat = new THREE.MeshStandardMaterial({ color: 0xf7ecd5, roughness: 0.5, flatShading: true });
  const scaleFactor = layout.griddleCols === 2 ? 1.0 : layout.griddleCols === 3 ? 0.85 : 0.74;

  for (const id of layout.griddleItems) {
    const pos = layout.positions[id]!;
    const cfg = MENU_CONFIG[id];
    const slotGroup = new THREE.Group();
    slotGroup.position.set(pos.x, COUNTER_Y + 0.045, pos.z);

    const trayGlowMat = new THREE.MeshStandardMaterial({
      color: 0x26211e,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.55,
      metalness: 0.4,
    });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(slotW - 0.022, 0.006, 0.275), trayGlowMat);
    plate.position.y = 0.002;
    slotGroup.add(plate);

    const meatMat = new THREE.MeshStandardMaterial({
      color: id === 'kofta' ? 0xdcc2b0 : cfg.cookedColor,
      roughness: 0.5,
      metalness: 0.06,
      flatShading: true,
    });
    const servings = buildFoodClustersForSlot(id, meatMat, chiliMat, onionMat, textures, scaleFactor);
    servings.forEach((sv) => slotGroup.add(sv));

    const stockPips = buildStockPips(slotW, 0.135);
    stockPips.forEach((pip) => slotGroup.add(pip));

    group.add(slotGroup);

    const hitbox = makeHitbox(id, slotW - 0.004, 0.145, 0.30, new THREE.Vector3(pos.x, COUNTER_Y + 0.07, pos.z));
    group.add(hitbox);
    hitboxes.push(hitbox);

    slots[id] = { group: slotGroup, servings, meatMat, trayGlowMat, stockPips, hitbox };
  }

  // 3. Optional Side Mini Fryer Basket (بطاطس - Fries)
  if (layout.hasFries && layout.positions.fries) {
    const fPos = layout.positions.fries;
    const fryerGroup = new THREE.Group();
    fryerGroup.position.set(fPos.x, COUNTER_Y, fPos.z);

    const fryerShell = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.105, 0.18), topMat);
    fryerShell.position.y = 0.052;
    fryerGroup.add(fryerShell);

    const trayGlowMat = new THREE.MeshStandardMaterial({
      color: 0xc28a1d,
      emissive: 0x6b4508,
      emissiveIntensity: 0.2,
      roughness: 0.25,
    });
    const oilSurface = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.01, 0.15), trayGlowMat);
    oilSurface.position.y = 0.104;
    fryerGroup.add(oilSurface);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.1), rimIronMat);
    handle.position.set(0, 0.135, 0.1);
    handle.rotation.x = -0.3;
    fryerGroup.add(handle);

    const friesMat = new THREE.MeshStandardMaterial({ color: MENU_CONFIG.fries.cookedColor, roughness: 0.6, flatShading: true });
    const servings = buildFoodClustersForSlot('fries', friesMat, chiliMat, onionMat, textures, 0.86);
    servings.forEach((sv) => {
      sv.position.y = 0.1;
      fryerGroup.add(sv);
    });

    const stockPips = buildStockPips(0.15, 0.095);
    stockPips.forEach((p) => {
      p.position.y = 0.11;
      fryerGroup.add(p);
    });
    group.add(fryerGroup);

    const hitbox = makeHitbox('fries', 0.19, 0.15, 0.19, new THREE.Vector3(fPos.x, COUNTER_Y + 0.075, fPos.z));
    group.add(hitbox);
    hitboxes.push(hitbox);

    slots.fries = { group: fryerGroup, servings, meatMat: friesMat, trayGlowMat, stockPips, hitbox };
  }

  // 4. Left-Side Bread Baskets (Generous spacing + exact non-overlapping colliders)
  const wickerMat = new THREE.MeshStandardMaterial({ color: 0xb07535, roughness: 0.85, flatShading: true });
  const clothMat = new THREE.MeshStandardMaterial({ color: 0xfef4e4, roughness: 0.92, flatShading: true });

  if (layout.positions.bread_baladi) {
    const bp = layout.positions.bread_baladi;
    const bGroup = new THREE.Group();
    bGroup.position.set(bp.x, COUNTER_Y, bp.z);

    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.088, 0.028, 9), wickerMat);
    tray.position.y = 0.014;
    const liner = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.085, 0.008, 9), clothMat);
    liner.position.y = 0.028;
    bGroup.add(tray, liner);

    for (let i = 0; i < 3; i += 1) {
      const pita = buildBaladiLoafMesh(textures, false, 0.92);
      pita.position.set((i % 2 - 0.5) * 0.01, 0.034 + i * 0.021, (i - 1) * 0.006);
      pita.rotation.y = 0.35 + i * 0.5;
      bGroup.add(pita);
    }
    group.add(bGroup);

    const hb = makeHitbox('bread_baladi', 0.20, 0.12, 0.19, new THREE.Vector3(bp.x, COUNTER_Y + 0.055, bp.z));
    group.add(hb);
    hitboxes.push(hb);
  }

  if (layout.positions.bread_fino) {
    const fp = layout.positions.bread_fino;
    const fGroup = new THREE.Group();
    fGroup.position.set(fp.x, COUNTER_Y, fp.z);

    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.032, 0.17), wickerMat);
    basket.position.y = 0.016;
    fGroup.add(basket);

    for (let i = 0; i < 2; i += 1) {
      const roll = createFinoBreadMesh(() => buildFinoRollMesh(false, 1.0), 0.86);
      roll.rotation.set(0.14, Math.PI / 2 + (i === 0 ? -0.05 : 0.06), 0);
      roll.position.set(0, 0.032, (i === 0 ? -0.046 : 0.046));
      fGroup.add(roll);
    }
    group.add(fGroup);

    const hb = makeHitbox('bread_fino', 0.20, 0.115, 0.18, new THREE.Vector3(fp.x, COUNTER_Y + 0.055, fp.z));
    group.add(hb);
    hitboxes.push(hb);
  }

  if (layout.hasBurger && layout.positions.bread_kaiser) {
    const kp = layout.positions.bread_kaiser;
    const kGroup = new THREE.Group();
    kGroup.position.set(kp.x, COUNTER_Y, kp.z);

    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.08, 0.026, 9), wickerMat);
    plate.position.y = 0.013;
    kGroup.add(plate);

    for (let i = 0; i < 2; i += 1) {
      const bun = buildKaiserBunMesh(0.76);
      bun.group.position.set(i === 0 ? -0.024 : 0.024, 0.026 + i * 0.022, i === 0 ? -0.01 : 0.01);
      kGroup.add(bun.group);
    }
    group.add(kGroup);

    const hb = makeHitbox('bread_kaiser', 0.19, 0.115, 0.18, new THREE.Vector3(kp.x, COUNTER_Y + 0.055, kp.z));
    group.add(hb);
    hitboxes.push(hb);
  }

  // 5. Burger Veggie Bowls
  if (layout.hasBurger && layout.positions.lettuce && layout.positions.tomato) {
    const bowlMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.6, flatShading: true });

    const lp = layout.positions.lettuce;
    const lGroup = new THREE.Group();
    lGroup.position.set(lp.x, COUNTER_Y, lp.z);
    const lBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.065, 0.055, 8), bowlMat);
    lBowl.position.y = 0.028;
    lGroup.add(lBowl);
    const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x3ec74b, roughness: 0.68, flatShading: true });
    for (let i = 0; i < 5; i += 1) {
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.032, 0), lettuceMat);
      leaf.position.set(Math.cos(i * 1.3) * 0.03, 0.062 + (i % 2) * 0.012, Math.sin(i * 1.3) * 0.03);
      leaf.scale.set(1.2, 0.55, 1.1);
      lGroup.add(leaf);
    }
    group.add(lGroup);
    const lHb = makeHitbox('lettuce', 0.2, 0.14, 0.18, new THREE.Vector3(lp.x, COUNTER_Y + 0.07, lp.z));
    group.add(lHb);
    hitboxes.push(lHb);

    const tp = layout.positions.tomato;
    const tGroup = new THREE.Group();
    tGroup.position.set(tp.x, COUNTER_Y, tp.z);
    const tBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.065, 0.055, 8), bowlMat);
    tBowl.position.y = 0.028;
    tGroup.add(tBowl);
    const tomMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.35, flatShading: true });
    for (let i = 0; i < 4; i += 1) {
      const slice = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 8), tomMat);
      slice.position.set((i % 2 - 0.5) * 0.04, 0.062 + Math.floor(i / 2) * 0.014, i < 2 ? -0.02 : 0.02);
      slice.rotation.x = 0.22;
      tGroup.add(slice);
    }
    group.add(tGroup);
    const tHb = makeHitbox('tomato', 0.2, 0.14, 0.18, new THREE.Vector3(tp.x, COUNTER_Y + 0.07, tp.z));
    group.add(tHb);
    hitboxes.push(tHb);
  }

  // 6. Spices Jar, Tahina Squeeze Bottle, Spicy Chili Jar & Retro Cart Radio
  const sp = layout.positions.spices!;
  const spicesCounterJar = buildSpicesJarModel();
  spicesCounterJar.position.set(sp.x, COUNTER_Y, sp.z);
  group.add(spicesCounterJar);
  const spicesHb = makeHitbox('spices', 0.18, 0.19, 0.15, new THREE.Vector3(sp.x, COUNTER_Y + 0.095, sp.z));
  group.add(spicesHb);
  hitboxes.push(spicesHb);

  const thp = layout.positions.tahina!;
  const tahinaCounterBottle = buildTahinaBottleModel();
  tahinaCounterBottle.position.set(thp.x, COUNTER_Y, thp.z);
  group.add(tahinaCounterBottle);
  const tahinaHb = makeHitbox('tahina', 0.19, 0.25, 0.15, new THREE.Vector3(thp.x, COUNTER_Y + 0.12, thp.z));
  group.add(tahinaHb);
  hitboxes.push(tahinaHb);

  const chiliPos = layout.positions.chili_jar!;
  const chiliCounterJar = buildChiliJarModel();
  chiliCounterJar.position.set(chiliPos.x, COUNTER_Y, chiliPos.z);
  group.add(chiliCounterJar);
  const chiliHb = makeHitbox('chili_jar', 0.18, 0.18, 0.15, new THREE.Vector3(chiliPos.x, COUNTER_Y + 0.09, chiliPos.z));
  group.add(chiliHb);
  hitboxes.push(chiliHb);

  // Relocated 3D Retro Cart Radio sitting neatly on a dedicated lower under-counter shelf (clear of top food counter!)
  const radioPos = layout.positions.radio!;
  const radioShelfMat = new THREE.MeshStandardMaterial({
    color: venueTier >= 2 ? 0x3b2618 : 0x475569,
    roughness: 0.52,
    metalness: venueTier >= 2 ? 0.18 : 0.48,
    flatShading: true,
  });
  const radioShelf = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.2), radioShelfMat);
  radioShelf.position.set(radioPos.x, radioPos.y - 0.011, radioPos.z);
  radioShelf.receiveShadow = true;
  group.add(radioShelf);

  const radioRig = buildCartRadio(new THREE.Vector3(radioPos.x, radioPos.y, radioPos.z));
  radioRig.group.rotation.y = -0.18;
  group.add(radioRig.group, radioRig.hitbox);
  hitboxes.push(radioRig.hitbox);

  // 7. NEW PICKLES STATION (مخلل مشكل) ON RIGHT SIDE OF COUNTER!
  const pTubPos = layout.positions.pickles_tub!;
  const tubGroup = new THREE.Group();
  tubGroup.position.set(pTubPos.x, COUNTER_Y, pTubPos.z);

  const tubPlasticMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const tubRimMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.3,
    transparent: true,
    opacity: 0.72,
  });

  // Colorful mixed pickles packed inside the clear plastic tub
  const tubPickles = buildColorfulPicklesCluster(26, 0.078, 0.105);
  tubPickles.position.y = 0.008;
  tubGroup.add(tubPickles);

  // Clear glossy tub wall & rim
  const tubWall = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.082, 0.145, 12, 1, true), tubPlasticMat);
  tubWall.position.y = 0.073;
  const tubBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.008, 12), tubRimMat);
  tubBottom.position.y = 0.004;
  const tubRim = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.006, 6, 14), tubRimMat);
  tubRim.rotation.x = Math.PI / 2;
  tubRim.position.y = 0.146;
  tubGroup.add(tubBottom, tubWall, tubRim);

  // Metal ladle / scoop resting inside the pickles tub (animated during scooping!)
  const ladleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.88, flatShading: true });
  const picklesSpoon = new THREE.Group();
  picklesSpoon.position.set(0.02, 0.135, -0.01);
  picklesSpoon.rotation.set(0.25, 0.3, -0.55);
  const ladleHandle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.005), ladleMat);
  ladleHandle.position.y = 0.04;
  const ladleBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 8, 6, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
    ladleMat,
  );
  ladleBowl.position.set(0, -0.042, 0.012);
  picklesSpoon.add(ladleHandle, ladleBowl);
  tubGroup.add(picklesSpoon);

  group.add(tubGroup);
  const picklesTubHb = makeHitbox('pickles_tub', 0.20, 0.19, 0.19, new THREE.Vector3(pTubPos.x, COUNTER_Y + 0.095, pTubPos.z));
  group.add(picklesTubHb);
  hitboxes.push(picklesTubHb);

  // 8. PLASTIC BAG STACK (أكياس مخلل) + ANIMATED OPEN BAG ON COUNTER!
  const pBagsPos = layout.positions.pickle_bags!;
  const bagsGroup = new THREE.Group();
  bagsGroup.position.set(pBagsPos.x, COUNTER_Y, pBagsPos.z);

  const bagStackMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.4,
    transparent: true,
    opacity: 0.72,
    flatShading: true,
  });
  for (let i = 0; i < 4; i += 1) {
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.006, 0.13), bagStackMat);
    sheet.position.set((i % 2 - 0.5) * 0.008, 0.005 + i * 0.0065, (i % 3 - 1) * 0.005);
    sheet.rotation.y = (i - 1.5) * 0.04;
    bagsGroup.add(sheet);
  }

  // Animated Open Transparent Bag that pops upright on Step 1 & fills with pickles on Step 2!
  const counterOpenBag = new THREE.Group();
  counterOpenBag.position.set(0, 0.032, 0);
  counterOpenBag.visible = false;

  const openBagMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.2,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  const bagPouch = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.095, 8, 1, true), openBagMat);
  bagPouch.position.y = 0.048;
  const counterBagTop = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.055, 0.038, 8, 1, true), openBagMat);
  counterBagTop.position.y = 0.112;
  const counterBagPickles = buildColorfulPicklesCluster(14, 0.04, 0.052);
  counterBagPickles.position.y = 0.005;
  counterBagPickles.visible = false;

  counterOpenBag.add(counterBagPickles, bagPouch, counterBagTop);
  bagsGroup.add(counterOpenBag);
  group.add(bagsGroup);

  const pickleBagsHb = makeHitbox('pickle_bags', 0.20, 0.14, 0.18, new THREE.Vector3(pBagsPos.x, COUNTER_Y + 0.068, pBagsPos.z));
  group.add(pickleBagsHb);
  hitboxes.push(pickleBagsHb);

  // 9. Trash / Discard Bin
  const trp = layout.positions.trash!;
  const trashGroup = new THREE.Group();
  trashGroup.position.set(trp.x, COUNTER_Y, trp.z);
  const binMat = new THREE.MeshStandardMaterial({ color: 0x3b424a, roughness: 0.48, metalness: 0.55, flatShading: true });
  const binRed = new THREE.MeshStandardMaterial({ color: 0xc93b2b, roughness: 0.48, flatShading: true });
  const binBody = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.06, 0.13, 8), binMat);
  binBody.position.y = 0.065;
  const binBand = new THREE.Mesh(new THREE.CylinderGeometry(0.073, 0.07, 0.02, 8), binRed);
  binBand.position.y = 0.106;
  const trashLid = new THREE.Group();
  trashLid.position.set(0, 0.13, -0.064);
  const lidDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.014, 8), binMat);
  lidDisc.position.set(0, 0.007, 0.064);
  const lidHandle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.012), binRed);
  lidHandle.position.set(0, 0.018, 0.064);
  trashLid.add(lidDisc, lidHandle);
  trashGroup.add(binBody, binBand, trashLid);
  group.add(trashGroup);

  const trashHb = makeHitbox('trash', 0.19, 0.19, 0.16, new THREE.Vector3(trp.x, COUNTER_Y + 0.095, trp.z));
  group.add(trashHb);
  hitboxes.push(trashHb);

  // 9b. Iconic Red-and-Yellow Pyrosol (بيروسول) Bug Spray Can tucked on the lower shelf right beside the gas cylinder!
  const pyrPos = layout.positions.pyrosol!;
  const pyrosolBuilt = buildPyrosolCanModel();
  pyrosolBuilt.group.position.set(pyrPos.x, pyrPos.y, pyrPos.z);
  pyrosolBuilt.group.scale.setScalar(1.25);
  group.add(pyrosolBuilt.group);
  const pyrosolHb = makeHitbox(
    'pyrosol',
    0.2,
    0.28,
    0.2,
    new THREE.Vector3(pyrPos.x, pyrPos.y + 0.14, pyrPos.z),
  );
  group.add(pyrosolHb);
  hitboxes.push(pyrosolHb);

  // 9c. Yassin's Wooden Stick "عزيزة" standing right beside Pyrosol & the gas cylinder on the lower shelf
  const azPos = layout.positions.aziza_stick!;
  const azizaBuilt = buildAzizaStickModel();
  azizaBuilt.group.position.set(azPos.x, azPos.y, azPos.z);
  azizaBuilt.group.scale.setScalar(1.15);
  group.add(azizaBuilt.group);
  const azizaHb = makeHitbox(
    'aziza_stick',
    0.20,
    0.34,
    0.20,
    new THREE.Vector3(azPos.x, azPos.y + 0.16, azPos.z),
  );
  group.add(azizaHb);
  hitboxes.push(azizaHb);

  // 9d. Farida's Live Rating Signboard mounted on upper-right side frame
  const signPos = new THREE.Vector3(
    Math.min(layout.counterWidth / 2 - 0.14, 0.72),
    COUNTER_Y + (venueTier <= 1 ? 0.86 : 0.62),
    -0.56,
  );
  const ratingSignRig = buildRatingSignboardRig(4.8, signPos);
  group.add(ratingSignRig.group, ratingSignRig.hitbox);
  hitboxes.push(ratingSignRig.hitbox);

  // 10. Permanent Egyptian Blue-Grey Metal Gas Cylinder (أنبوبة غاز) tucked visibly in front-left under-counter bay + curved black rubber hose!
  const gp = layout.positions.gas_cylinder!;
  const gasCylinderGroup = new THREE.Group();
  gasCylinderGroup.position.set(gp.x, gp.y, gp.z);
  gasCylinderGroup.visible = true;

  const gasCylinderMat = new THREE.MeshStandardMaterial({
    color: 0x627a92,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.42,
    metalness: 0.48,
    flatShading: true,
  });
  const gasSeamMat = new THREE.MeshStandardMaterial({
    color: 0x4b6075,
    roughness: 0.48,
    metalness: 0.52,
    flatShading: true,
  });
  const valveWheelMat = new THREE.MeshStandardMaterial({
    color: 0xd0d7de,
    roughness: 0.35,
    metalness: 0.72,
    flatShading: true,
  });

  // Base foot ring + main cylinder body + welded center seam + rounded dome shoulder + protective carry collar
  const tankFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.118, 0.045, 12), gasSeamMat);
  tankFoot.position.y = 0.022;
  const tankBody = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.28, 12), gasCylinderMat);
  tankBody.position.y = 0.18;
  tankBody.castShadow = true;
  const weldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.136, 0.136, 0.022, 12), gasSeamMat);
  weldBand.position.y = 0.19;
  const tankDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.132, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.5),
    gasCylinderMat,
  );
  tankDome.position.y = 0.32;
  tankDome.scale.set(1, 0.72, 1);

  // Protective top carry collar (iconic Egyptian butane cylinder ring)
  const collarWall = new THREE.Mesh(
    new THREE.CylinderGeometry(0.092, 0.102, 0.075, 10, 1, true),
    gasCylinderMat,
  );
  collarWall.position.y = 0.435;
  const collarRim = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.011, 6, 12), gasSeamMat);
  collarRim.rotation.x = Math.PI / 2;
  collarRim.position.y = 0.472;

  // Brass valve neck + side regulator fitting + top valve handwheel
  const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.075, 8), brassMat);
  valveStem.position.y = 0.435;
  const valveElbow = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.055, 7), brassMat);
  valveElbow.rotation.z = Math.PI / 2;
  valveElbow.position.set(0.032, 0.445, 0.01);
  const handWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.014, 6), valveWheelMat);
  handWheel.position.y = 0.482;

  // Pulsing BackSide red/orange outline shell (hidden normally, illuminates clearly during Empty Gas event!)
  const gasOutlineMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 0.52, 12),
    new THREE.MeshBasicMaterial({
      color: 0xff5a1f,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.75,
    }),
  );
  gasOutlineMesh.position.y = 0.26;
  gasOutlineMesh.visible = false;

  gasCylinderGroup.add(
    tankFoot,
    tankBody,
    weldBand,
    tankDome,
    collarWall,
    collarRim,
    valveStem,
    valveElbow,
    handWheel,
    gasOutlineMesh,
  );
  group.add(gasCylinderGroup);

  // Permanent Curved Black Rubber Gas Hose connecting cylinder regulator to center under-counter griddle manifold!
  const hoseStart = new THREE.Vector3(gp.x + 0.055, gp.y + 0.445, gp.z + 0.015);
  const hoseMid1 = new THREE.Vector3(gp.x + 0.16, gp.y + 0.2, gp.z + 0.09);
  const hoseMid2 = new THREE.Vector3(-0.08, gp.y + 0.24, gp.z + 0.06);
  const hoseEnd = new THREE.Vector3(-0.02, 0.81, 0.46);
  const hoseCurve = new THREE.CatmullRomCurve3([hoseStart, hoseMid1, hoseMid2, hoseEnd]);
  const rubberHoseMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e23,
    roughness: 0.78,
    metalness: 0.08,
    flatShading: true,
  });
  const rubberHose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 18, 0.016, 7, false), rubberHoseMat);
  group.add(rubberHose);

  // Generous invisible tap hitbox directly over the permanent gas cylinder
  const gasCylinderHitbox = makeHitbox(
    'gas_cylinder',
    0.34,
    0.58,
    0.34,
    new THREE.Vector3(gp.x, gp.y + 0.28, gp.z),
  );
  gasCylinderHitbox.visible = false;
  group.add(gasCylinderHitbox);

  // 11. Unlockable Stations, Custom Sign, Theme Decorations, Assistant, Raid Cover & Night Switch
  let drinksCoolerRig: DrinksCoolerRig | null = null;
  if (f.drinksCoolerUnlocked && layout.positions.drinks_cooler && layout.positions.sugarcane_tap) {
    drinksCoolerRig = buildDrinksCoolerStation(
      layout.positions.drinks_cooler,
      layout.positions.sugarcane_tap,
      COUNTER_Y,
    );
    group.add(drinksCoolerRig.group);
    drinksCoolerRig.hitboxes.forEach((h) => {
      group.add(h);
      // Note: pepsi/water/cooler hitboxes are dynamically filtered in controller based on coolerDoorOpen
      hitboxes.push(h);
    });
  }

  let hawawshiRig: HawawshiStationRig | null = null;
  if (
    f.hawawshiUnlocked &&
    layout.positions.hawawshi_stack &&
    layout.positions.hawawshi_press &&
    layout.positions.hawawshi_board
  ) {
    hawawshiRig = buildHawawshiStation(
      layout.positions.hawawshi_stack,
      layout.positions.hawawshi_press,
      layout.positions.hawawshi_board,
      COUNTER_Y,
      textures,
    );
    group.add(hawawshiRig.group);
    hawawshiRig.hitboxes.forEach((h) => {
      group.add(h);
      hitboxes.push(h);
    });
  }

  let mintTeaRig: MintTeaStationRig | null = null;
  if (
    f.mintTeaUnlocked &&
    layout.positions.teapot &&
    layout.positions.tea_cups &&
    layout.positions.mint_bowl
  ) {
    mintTeaRig = buildMintTeaStation(
      layout.positions.teapot,
      layout.positions.tea_cups,
      layout.positions.mint_bowl,
      COUNTER_Y,
    );
    group.add(mintTeaRig.group);
    mintTeaRig.hitboxes.forEach((h) => {
      group.add(h);
      hitboxes.push(h);
    });
  }

  let coffeeRig: CoffeeStationRig | null = null;
  if (venueTier === 3 && f.coffeeUnlocked && layout.positions.coffee_station) {
    coffeeRig = buildCoffeeStation(layout.positions.coffee_station, COUNTER_Y);
    group.add(coffeeRig.group);
    coffeeRig.hitboxes.forEach((h) => {
      group.add(h);
      hitboxes.push(h);
    });
  }

  let deliveryRig: DeliveryStationRig | null = null;
  if (venueTier >= 2 && layout.positions.delivery_phone && layout.positions.delivery_bag) {
    deliveryRig = buildDeliveryStation(
      layout.positions.delivery_phone,
      layout.positions.delivery_bag,
      COUNTER_Y,
    );
    group.add(deliveryRig.group);
    deliveryRig.hitboxes.forEach((h) => {
      group.add(h);
      hitboxes.push(h);
    });
  }

  let raidCoverRig: RaidCoverRig | null = null;
  let lightSwitchRig: LightSwitchRig | null = null;
  let customSignRig: CustomCartSignRig | null = null;
  if (venueTier <= 1) {
    raidCoverRig = buildRaidGriddleCover(layout.griddleWidth, COUNTER_Y);
    group.add(raidCoverRig.group, raidCoverRig.hitbox);
    if (layout.positions.light_switch) {
      lightSwitchRig = buildLightSwitch(layout.positions.light_switch);
      group.add(lightSwitchRig.group, lightSwitchRig.hitbox);
    }
    customSignRig = buildCustomCartSign(f.cartName, f.theme, layout.counterWidth, COUNTER_Y);
    group.add(customSignRig.group);
  }

  const themeDecorRig = buildThemeDecorations(f.theme, layout.counterWidth, COUNTER_Y, textures);
  group.add(themeDecorRig.group);

  let assistantRig: AssistantRig | null = null;
  if (f.assistantHired) {
    assistantRig = buildAssistantRig();
    assistantRig.root.position.set(layout.counterWidth / 2 + 0.34, 0, -0.32);
    assistantRig.root.rotation.y = -0.58;
    group.add(assistantRig.root);
  }

  return {
    group,
    layout,
    slots,
    hitboxes,
    tahinaCounterBottle,
    spicesCounterJar,
    chiliCounterJar,
    pyrosolCounterCan: pyrosolBuilt.group,
    pyrosolGlowMat: pyrosolBuilt.glowMat,
    azizaStickGroup: azizaBuilt.group,
    azizaGlowMat: azizaBuilt.glowMat,
    ratingSignRig,
    radioRig,
    lightSwitchRig,
    drinksCoolerRig,
    hawawshiRig,
    mintTeaRig,
    coffeeRig,
    deliveryRig,
    raidCoverRig,
    assistantRig,
    themeDecorRig,
    customSignRig,
    canopyBulbMats,
    trashLid,
    picklesSpoon,
    counterOpenBag,
    counterBagPickles,
    counterBagTop,
    griddleEmberMat,
    gasCylinderGroup,
    gasCylinderMat,
    gasOutlineMesh,
    gasCylinderHitbox,
  };
}

/**
 * Sleek, well-proportioned low-poly hand builder with rolled-up dark shirt sleeve,
 * angled sculpted palm, and articulated 2-segment fingers (matching the reference image!).
 */
function buildSculptedHandMesh(side: 'left' | 'right'): THREE.Group {
  const arm = new THREE.Group();
  const s = side === 'left' ? -1 : 1;

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6ac7c, roughness: 0.62, flatShading: true });
  const skinShadeMat = new THREE.MeshStandardMaterial({ color: 0xd49664, roughness: 0.66, flatShading: true });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0xf4ede1, roughness: 0.78, flatShading: true });
  const cuffRollMat = new THREE.MeshStandardMaterial({ color: 0xe7dfd0, roughness: 0.74, flatShading: true });

  // Crisp warm-white rolled-up shirt sleeve + folded cuff band (matching the reference image!)
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 0.24, 7), sleeveMat);
  sleeve.rotation.x = Math.PI / 2;
  sleeve.position.set(s * 0.016, -0.022, 0.165);
  const cuffRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.049, 0.046, 7), cuffRollMat);
  cuffRoll.rotation.x = Math.PI / 2;
  cuffRoll.position.set(s * 0.012, -0.016, 0.068);

  // Slender sculpted wrist connecting cuff to palm
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.037, 0.06, 7), skinShadeMat);
  wrist.rotation.x = Math.PI / 2;
  wrist.position.set(s * 0.006, -0.008, 0.03);

  // Clean angled trapezoidal palm (not a chunky cube/ball)
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.028, 0.078), skinMat);
  palm.position.set(0, 0, -0.018);
  const knuckleRidge = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.024, 0.022), skinMat);
  knuckleRidge.position.set(0, 0.004, -0.054);
  knuckleRidge.rotation.x = 0.25;

  arm.add(sleeve, cuffRoll, wrist, palm, knuckleRidge);

  // 4 Articulated 2-segment fingers curled gracefully
  const fingerLengths = [0.042, 0.048, 0.045, 0.036];
  for (let i = 0; i < 4; i += 1) {
    const fRoot = new THREE.Group();
    const xOff = (-0.028 + i * 0.019) * (side === 'left' ? 1 : -1);
    fRoot.position.set(xOff, side === 'left' ? 0.006 : 0.004, -0.056);
    fRoot.rotation.x = side === 'left' ? 0.28 : -0.32;

    const seg1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0082, 0.0092, fingerLengths[i] * 0.58, 6),
      skinMat,
    );
    seg1.rotation.x = Math.PI / 2;
    seg1.position.z = -fingerLengths[i] * 0.29;
    fRoot.add(seg1);

    const tipGroup = new THREE.Group();
    tipGroup.position.z = -fingerLengths[i] * 0.56;
    tipGroup.rotation.x = side === 'left' ? 0.44 : -0.52;
    const seg2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0065, 0.008, fingerLengths[i] * 0.48, 6),
      skinShadeMat,
    );
    seg2.rotation.x = Math.PI / 2;
    seg2.position.z = -fingerLengths[i] * 0.22;
    tipGroup.add(seg2);

    fRoot.add(tipGroup);
    arm.add(fRoot);
  }

  // Articulated opposable thumb angled naturally inward
  const thumbRoot = new THREE.Group();
  thumbRoot.position.set(-s * 0.042, 0.008, -0.015);
  thumbRoot.rotation.set(0.28, s * 0.45, s * 0.48);
  const tSeg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.011, 0.032, 6), skinMat);
  tSeg1.rotation.x = Math.PI / 2;
  tSeg1.position.z = -0.016;
  const tSeg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0078, 0.0092, 0.024, 6), skinShadeMat);
  tSeg2.rotation.x = Math.PI / 2 + 0.35;
  tSeg2.position.set(0, 0.005, -0.038);
  thumbRoot.add(tSeg1, tSeg2);
  arm.add(thumbRoot);

  return arm;
}

export function buildFirstPersonHands(textures: ProceduralTextureSet): FirstPersonHandsRig {
  const root = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3e3a38, roughness: 0.34, metalness: 0.76, flatShading: true });

  // Sleek Sculpted Left Arm & Hand
  const leftArm = buildSculptedHandMesh('left');
  leftArm.position.set(-0.135, -0.245, -0.48);

  // Sandwich Holder Anchor inside Left Hand
  const sandwichRoot = new THREE.Group();
  sandwichRoot.position.set(0.008, 0.036, -0.032);
  leftArm.add(sandwichRoot);

  const finoGroup = createFinoBreadMesh(() => buildFinoRollMesh(true, 1.0), 1.04);
  finoGroup.visible = false;
  sandwichRoot.add(finoGroup);

  const baladiGroup = buildBaladiLoafMesh(textures, true, 1.0);
  baladiGroup.visible = false;
  sandwichRoot.add(baladiGroup);

  const kaiserBuilt = buildKaiserBunMesh(0.88);
  kaiserBuilt.group.visible = false;
  if (kaiserBuilt.topCap) {
    kaiserBuilt.topCap.position.set(0, 0.055, -0.065);
    kaiserBuilt.topCap.rotation.x = -0.82;
  }
  sandwichRoot.add(kaiserBuilt.group);

  const breadModels: Record<BreadType, BreadHandModel> = {
    fino: { group: finoGroup },
    baladi: { group: baladiGroup },
    kaiser: kaiserBuilt,
  };

  const fillingsRoot = new THREE.Group();
  sandwichRoot.add(fillingsRoot);

  const fillings = {} as Record<MenuItemId, { scoop1: THREE.Group; scoop2: THREE.Group }>;
  const chiliMat = new THREE.MeshStandardMaterial({ color: 0x36c234, roughness: 0.42, flatShading: true });
  const charMat = new THREE.MeshStandardMaterial({ color: 0x4d170c, roughness: 0.72, flatShading: true });
  const sogoqCutMat = new THREE.MeshStandardMaterial({ map: textures.sogoqCut, roughness: 0.55 });
  const koftaHoleMat = new THREE.MeshStandardMaterial({ color: 0x261209, roughness: 0.9 });
  const kalawiHandGeom = createKalawiSliceGeometry(0.78);
  const kebdaHandCube = new THREE.BoxGeometry(0.018, 0.014, 0.017);
  const chiliRingHand = new THREE.TorusGeometry(0.0085, 0.0028, 4, 6);

  (Object.keys(MENU_CONFIG) as MenuItemId[]).forEach((id) => {
    const cfg = MENU_CONFIG[id];
    const mat = new THREE.MeshStandardMaterial({
      map: id === 'kofta' ? textures.koftaGrill : null,
      color: id === 'kofta' ? 0xdcc2b0 : cfg.cookedColor,
      roughness: 0.48,
      flatShading: true,
    });
    const scoop1 = new THREE.Group();
    const scoop2 = new THREE.Group();
    scoop1.visible = false;
    scoop2.visible = false;

    if (id === 'burger') {
      const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.06, 0.02, 10), mat);
      patty.position.y = 0.028;
      scoop1.add(patty);
    } else if (id === 'fries') {
      const g = new THREE.BoxGeometry(0.009, 0.056, 0.009);
      for (let i = 0; i < 8; i += 1) {
        const stick = new THREE.Mesh(g, mat);
        stick.position.set((i % 3 - 1) * 0.012, 0.032, -0.036 + i * 0.01);
        stick.rotation.set(0.28, i * 0.45, (i % 2 === 0 ? 1 : -1) * 0.22);
        (i < 4 ? scoop1 : scoop2).add(stick);
      }
    } else if (id === 'kebda' || id === 'kebd_qawanes') {
      for (let i = 0; i < 10; i += 1) {
        const cube = new THREE.Mesh(kebdaHandCube, mat);
        const target = i < 5 ? scoop1 : scoop2;
        const idx = i < 5 ? i : i - 5;
        const zOff = i < 5 ? -0.044 + idx * 0.016 : 0.006 + idx * 0.014;
        cube.position.set(idx % 2 === 0 ? -0.01 : 0.01, 0.025 + (idx % 3 === 1 ? 0.008 : 0), zOff);
        cube.rotation.set(idx * 0.5, idx * 1.1, 0.3);
        target.add(cube);
      }
      const c1 = new THREE.Mesh(chiliRingHand, chiliMat);
      c1.position.set(-0.004, 0.037, -0.018);
      c1.rotation.x = Math.PI / 2 + 0.25;
      scoop1.add(c1);
      const c2 = c1.clone();
      c2.position.set(0.008, 0.039, 0.026);
      c2.rotation.z = 0.4;
      scoop2.add(c2);
    } else if (id === 'sogoq' || id === 'smoked_sogoq') {
      for (let i = 0; i < 4; i += 1) {
        const link = buildSogoqLink(mat, charMat, sogoqCutMat, 0.8, i % 2 === 1);
        const target = i < 2 ? scoop1 : scoop2;
        link.position.set(i % 2 === 0 ? -0.008 : 0.009, 0.028 + (i % 2) * 0.005, -0.038 + i * 0.026);
        link.rotation.set(Math.PI / 2, 0.15, (i % 2 === 0 ? 1 : -1) * 0.25);
        target.add(link);
      }
    } else if (id === 'kofta') {
      for (let i = 0; i < 2; i += 1) {
        const finger = buildKoftaFinger(mat, koftaHoleMat, 0.84);
        const target = i === 0 ? scoop1 : scoop2;
        finger.position.set(i === 0 ? -0.009 : 0.01, 0.028 + i * 0.004, i === 0 ? -0.014 : 0.016);
        finger.rotation.set(Math.PI / 2, 0, i === 0 ? 0.12 : -0.14);
        target.add(finger);
      }
    } else if (id === 'kalawi') {
      for (let i = 0; i < 6; i += 1) {
        const slice = new THREE.Mesh(kalawiHandGeom, mat);
        const target = i < 3 ? scoop1 : scoop2;
        slice.position.set(i % 2 === 0 ? -0.009 : 0.01, 0.026 + (i % 3 === 1 ? 0.007 : 0), -0.04 + i * 0.017);
        slice.rotation.set(Math.PI / 2 - 0.25, 0.2, i * 1.4);
        target.add(slice);
      }
    } else {
      const cutGeom = new THREE.BoxGeometry(0.036, 0.012, 0.03);
      for (let i = 0; i < 4; i += 1) {
        const cut = new THREE.Mesh(cutGeom, mat);
        const target = i < 2 ? scoop1 : scoop2;
        cut.position.set(i % 2 === 0 ? -0.006 : 0.008, 0.026 + (i % 2) * 0.005, -0.034 + i * 0.024);
        cut.rotation.y = i * 0.4;
        target.add(cut);
      }
    }

    fillingsRoot.add(scoop1, scoop2);
    fillings[id] = { scoop1, scoop2 };
  });

  const lettuceInHand = new THREE.Group();
  lettuceInHand.visible = false;
  const letMat = new THREE.MeshStandardMaterial({ color: 0x42cf4e, roughness: 0.65, flatShading: true });
  for (let i = 0; i < 5; i += 1) {
    const lf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.022, 0), letMat);
    const a = (i / 5) * Math.PI * 2;
    lf.position.set(Math.cos(a) * 0.036, 0.042, Math.sin(a) * 0.036);
    lf.scale.set(1.2, 0.36, 1.2);
    lettuceInHand.add(lf);
  }
  fillingsRoot.add(lettuceInHand);

  const tomatoInHand = new THREE.Group();
  tomatoInHand.visible = false;
  const tomMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.32, flatShading: true });
  [-0.018, 0.018].forEach((tx, idx) => {
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.009, 8), tomMat);
    sl.position.set(tx, 0.052 + idx * 0.003, idx === 0 ? -0.01 : 0.01);
    tomatoInHand.add(sl);
  });
  fillingsRoot.add(tomatoInHand);

  const chiliFlakesInHand = new THREE.Group();
  chiliFlakesInHand.visible = false;
  const chiliFlakeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0x991b1b,
    emissiveIntensity: 0.25,
    roughness: 0.65,
    flatShading: true,
  });
  const flakeGeom = new THREE.BoxGeometry(0.008, 0.004, 0.008);
  for (let i = 0; i < 10; i += 1) {
    const fl = new THREE.Mesh(flakeGeom, chiliFlakeMat);
    fl.position.set((i % 3 - 1) * 0.015, 0.046 + (i % 2) * 0.003, -0.04 + i * 0.009);
    fl.rotation.y = i * 0.8;
    chiliFlakesInHand.add(fl);
  }
  fillingsRoot.add(chiliFlakesInHand);

  const tahinaRoot = new THREE.Group();
  sandwichRoot.add(tahinaRoot);
  const tahinaSegments: THREE.Mesh[] = [];
  const tahinaMat = new THREE.MeshStandardMaterial({ color: 0xfff8e7, roughness: 0.22, metalness: 0.02 });
  const segGeom = new THREE.CapsuleGeometry(0.0062, 0.015, 4, 6);
  for (let i = 0; i < 12; i += 1) {
    const t = i / 11;
    const seg = new THREE.Mesh(segGeom, tahinaMat);
    seg.position.set(Math.sin(t * Math.PI * 4) * 0.018, 0.044, -0.048 + t * 0.096);
    seg.rotation.set(Math.PI / 2, 0, Math.cos(t * Math.PI * 4) * 0.65);
    seg.visible = false;
    tahinaRoot.add(seg);
    tahinaSegments.push(seg);
  }

  // Held Crispy Sliced Hawawshi in left hand
  const heldHawawshi = buildHeldHawawshiModel(textures);
  heldHawawshi.visible = false;
  sandwichRoot.add(heldHawawshi);

  root.add(leftArm);

  // Sleek Sculpted Right Arm & Hand
  const rightArm = buildSculptedHandMesh('right');
  rightArm.position.set(0.145, -0.23, -0.47);

  const tongsGroup = new THREE.Group();
  tongsGroup.position.set(-0.014, -0.018, -0.088);
  tongsGroup.rotation.y = 0.08;
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.026, 6), metalMat);
  hinge.rotation.x = Math.PI / 2;
  const jawGeom = new THREE.BoxGeometry(0.011, 0.017, 0.2);
  const tongsLeftJaw = new THREE.Mesh(jawGeom, metalMat);
  tongsLeftJaw.position.set(-0.022, 0, -0.095);
  tongsLeftJaw.rotation.y = 0.08;
  const tongsRightJaw = new THREE.Mesh(jawGeom, metalMat);
  tongsRightJaw.position.set(0.022, 0, -0.095);
  tongsRightJaw.rotation.y = -0.08;

  const tongsPayload = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.025, 0),
    new THREE.MeshStandardMaterial({ color: 0x5c301c, roughness: 0.5, flatShading: true }),
  );
  tongsPayload.position.set(0, 0, -0.185);
  tongsPayload.visible = false;

  tongsGroup.add(hinge, tongsLeftJaw, tongsRightJaw, tongsPayload);
  rightArm.add(tongsGroup);

  const heldTahinaBottle = buildTahinaBottleModel();
  heldTahinaBottle.scale.setScalar(0.86);
  heldTahinaBottle.position.set(-0.075, 0.025, -0.085);
  heldTahinaBottle.rotation.set(-Math.PI * 0.72, 0.12, 0.62);
  heldTahinaBottle.visible = false;
  rightArm.add(heldTahinaBottle);

  const heldSpicesJar = buildSpicesJarModel();
  heldSpicesJar.scale.setScalar(0.86);
  heldSpicesJar.position.set(-0.02, 0.04, -0.06);
  heldSpicesJar.rotation.set(-Math.PI * 0.65, 0, 0.25);
  heldSpicesJar.visible = false;
  rightArm.add(heldSpicesJar);

  const heldChiliJar = buildChiliJarModel();
  heldChiliJar.scale.setScalar(0.88);
  heldChiliJar.position.set(-0.04, 0.045, -0.07);
  heldChiliJar.rotation.set(-Math.PI * 0.68, 0.1, 0.35);
  heldChiliJar.visible = false;
  rightArm.add(heldChiliJar);

  const heldPyrosolCan = buildPyrosolCanModel().group;
  heldPyrosolCan.scale.setScalar(0.92);
  heldPyrosolCan.position.set(-0.028, -0.015, -0.068);
  heldPyrosolCan.rotation.set(-0.18, 0.12, 0.08);
  heldPyrosolCan.visible = false;
  rightArm.add(heldPyrosolCan);

  const heldKnife = buildHeldKnifeModel();
  heldKnife.position.set(-0.015, 0.005, -0.055);
  heldKnife.visible = false;
  rightArm.add(heldKnife);

  // Transparent Tied Pickles Bag pinched by right fingertips (matching reference image!)
  const heldPickleBag = buildHeldTiedPickleBag();
  heldPickleBag.scale.setScalar(1.32);
  heldPickleBag.position.set(-0.048, -0.014, -0.052);
  heldPickleBag.visible = false;
  rightArm.add(heldPickleBag);

  // Held Drinks (Pepsi Bottle + Flickable Cap, Water Bottle, Sugarcane Juice, Mint Tea, Egyptian Coffee)
  const drinks = buildHeldDrinkModels();
  drinks.pepsiGroup.position.set(-0.025, 0.015, -0.055);
  drinks.pepsiGroup.visible = false;
  drinks.waterGroup.position.set(-0.025, 0.015, -0.055);
  drinks.waterGroup.visible = false;
  drinks.sugarcaneCup.position.set(-0.025, 0.015, -0.055);
  drinks.sugarcaneCup.visible = false;
  drinks.mintTeaCup.position.set(-0.025, 0.015, -0.055);
  drinks.mintTeaCup.visible = false;
  drinks.coffeeCup.position.set(-0.025, 0.015, -0.055);
  drinks.coffeeCup.visible = false;
  rightArm.add(
    drinks.pepsiGroup,
    drinks.waterGroup,
    drinks.sugarcaneCup,
    drinks.mintTeaCup,
    drinks.coffeeCup,
  );

  root.add(rightArm);

  return {
    root,
    leftArm,
    rightArm,
    breadModels,
    fillingsRoot,
    tahinaRoot,
    fillings,
    lettuceInHand,
    tomatoInHand,
    chiliFlakesInHand,
    tahinaSegments,
    tongsGroup,
    tongsLeftJaw,
    tongsRightJaw,
    tongsPayload,
    heldTahinaBottle,
    heldSpicesJar,
    heldChiliJar,
    heldPyrosolCan,
    heldPickleBag,
    heldHawawshi,
    heldKnife,
    heldPepsiBottle: drinks.pepsiGroup,
    pepsiCapMesh: drinks.pepsiCap,
    heldWaterBottle: drinks.waterGroup,
    heldSugarcaneCup: drinks.sugarcaneCup,
    heldMintTeaCup: drinks.mintTeaCup,
    heldCoffeeCup: drinks.coffeeCup,
  };
}

/**
 * Diverse, expressive Egyptian street-style low-poly customer builder:
 * Jackets, traditional Galabeyas, checkered Keffiyeh scarves, caps, taqiyahs,
 * round glasses, mustaches, white beards, gray temples, and generous tap hitbox.
 */
export function buildCustomerMesh(
  appearance: CustomerAppearance,
  textures: ProceduralTextureSet,
  customerType: CustomerType = 'normal',
): CustomerRig {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: appearance.skinTone, roughness: 0.68, flatShading: true });
  const shirtMat = new THREE.MeshStandardMaterial({ color: appearance.shirtColor, roughness: 0.8, flatShading: true });
  const pantsMat = new THREE.MeshStandardMaterial({ color: appearance.pantsColor, roughness: 0.85, flatShading: true });
  const accentMat = new THREE.MeshStandardMaterial({ color: appearance.accentColor, roughness: 0.65, flatShading: true });
  const darkHairMat = new THREE.MeshStandardMaterial({ color: 0x221d1a, roughness: 0.72, flatShading: true });
  const grayHairMat = new THREE.MeshStandardMaterial({ color: 0x8d8882, roughness: 0.74, flatShading: true });
  const whiteHairMat = new THREE.MeshStandardMaterial({ color: 0xebe6de, roughness: 0.78, flatShading: true });
  const innerShirtMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.85, flatShading: true });

  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(0.78, 0.78),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, depthWrite: false, opacity: 0.5 }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.085;
  root.add(shadowDisc);

  const body = new THREE.Group();
  body.position.y = 0.08;
  root.add(body);

  // Legs
  const legGeom = new THREE.BoxGeometry(0.14, 0.66, 0.15);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.11, 0.66, 0);
  const lLegMesh = new THREE.Mesh(legGeom, pantsMat);
  lLegMesh.position.y = -0.33;
  lLegMesh.castShadow = true;
  leftLeg.add(lLegMesh);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.11, 0.66, 0);
  const rLegMesh = new THREE.Mesh(legGeom, pantsMat);
  rLegMesh.position.y = -0.33;
  rLegMesh.castShadow = true;
  rightLeg.add(rLegMesh);
  body.add(leftLeg, rightLeg);

  // Outfit Variations: Traditional Galabeya vs Casual Open Jacket vs Collared Shirt
  if (appearance.outfitStyle === 'galabeya') {
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.27, 1.12, 8), shirtMat);
    robe.position.y = 0.7;
    robe.scale.set(1.06, 1, 0.72);
    robe.castShadow = true;
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.28, 0.03), accentMat);
    placket.position.set(0, 1.08, 0.165);
    body.add(robe, placket);
  } else if (appearance.outfitStyle === 'jacket') {
    // Inner shirt + layered open casual jacket flaps (like the front man in the reference!)
    const innerTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.22, 0.58, 8), innerShirtMat);
    innerTorso.position.y = 0.96;
    innerTorso.scale.set(1.04, 1, 0.66);
    const jacketBack = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.66, 8), shirtMat);
    jacketBack.position.set(0, 0.92, -0.025);
    jacketBack.scale.set(1.08, 1, 0.64);
    jacketBack.castShadow = true;
    const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.64, 0.09), shirtMat);
    flapL.position.set(-0.125, 0.91, 0.12);
    flapL.rotation.y = 0.12;
    const flapR = flapL.clone();
    flapR.position.x = 0.125;
    flapR.rotation.y = -0.12;
    body.add(innerTorso, jacketBack, flapL, flapR);
  } else {
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.58, 8), shirtMat);
    torso.position.y = 0.96;
    torso.scale.set(1.08, 1, 0.68);
    torso.castShadow = true;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.09, 8), accentMat);
    collar.position.y = 1.24;
    body.add(torso, collar);
  }

  // Patterned Egyptian Keffiyeh Scarf wrapped around the neck with hanging front tail!
  if (appearance.hasKeffiyeh) {
    const kefMat = new THREE.MeshStandardMaterial({
      map: textures.keffiyehPattern,
      color: 0xffffff,
      roughness: 0.85,
      flatShading: true,
    });
    const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.056, 6, 12), kefMat);
    scarfRing.rotation.x = Math.PI / 2 + 0.12;
    scarfRing.position.set(0, 1.26, 0.02);
    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.25, 0.032), kefMat);
    scarfTail.position.set(0.095, 1.11, 0.17);
    scarfTail.rotation.z = -0.06;
    body.add(scarfRing, scarfTail);
  }

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.074, 0.1, 8), skinMat);
  neck.position.y = 1.31;
  body.add(neck);

  // Arms with sculpted hands
  const armGeom = new THREE.CapsuleGeometry(0.058, 0.34, 4, 7);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.27, 1.18, 0);
  const lArmMesh = new THREE.Mesh(armGeom, shirtMat);
  lArmMesh.position.y = -0.18;
  const lHand = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052, 0), skinMat);
  lHand.position.y = -0.42;
  leftArm.add(lArmMesh, lHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.27, 1.18, 0);
  const rArmMesh = new THREE.Mesh(armGeom, shirtMat);
  rArmMesh.position.y = -0.18;
  const rHand = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052, 0), skinMat);
  rHand.position.y = -0.42;
  rightArm.add(rArmMesh, rHand);
  body.add(leftArm, rightArm);

  // Smoother, expressive sculpted low-poly head
  const head = new THREE.Group();
  head.position.y = 1.5;
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.172, 2), skinMat);
  skull.scale.set(0.92, 1.07, 0.94);
  skull.castShadow = true;
  head.add(skull);

  // Ears
  const earGeom = new THREE.SphereGeometry(0.032, 6, 5);
  const earL = new THREE.Mesh(earGeom, skinMat);
  earL.position.set(-0.158, 0.0, -0.01);
  earL.scale.set(0.55, 1.0, 0.75);
  const earR = earL.clone();
  earR.position.x = 0.158;
  head.add(earL, earR);

  // Expressive eyes (sclera + dark iris) + arched eyebrows
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xfdfbf7, roughness: 0.3 });
  const scleraGeom = new THREE.SphereGeometry(0.025, 6, 5);
  const pupilGeom = new THREE.SphereGeometry(0.016, 6, 5);
  [-0.058, 0.058].forEach((ex) => {
    const sMesh = new THREE.Mesh(scleraGeom, scleraMat);
    sMesh.position.set(ex, 0.025, 0.145);
    sMesh.scale.set(1.1, 0.85, 0.6);
    const pMesh = new THREE.Mesh(pupilGeom, darkHairMat);
    pMesh.position.set(ex, 0.025, 0.158);
    head.add(sMesh, pMesh);
  });

  const browMat =
    appearance.facialHair === 'white_beard'
      ? whiteHairMat
      : appearance.hairStyle === 'gray_temple'
        ? grayHairMat
        : darkHairMat;
  const browGeom = new THREE.BoxGeometry(0.054, 0.015, 0.02);
  const leftBrow = new THREE.Mesh(browGeom, browMat);
  leftBrow.position.set(-0.058, 0.066, 0.152);
  leftBrow.rotation.z = customerType === 'picky' ? -0.26 : 0.08;
  const rightBrow = new THREE.Mesh(browGeom, browMat);
  rightBrow.position.set(0.058, 0.066, 0.152);
  rightBrow.rotation.z = customerType === 'picky' ? 0.26 : -0.08;
  head.add(leftBrow, rightBrow);

  // Round glasses (gold rim for Picky critic, dark rim for others)
  if (appearance.hasGlasses) {
    const rimMat = new THREE.MeshStandardMaterial({
      color: customerType === 'picky' ? 0xd4af37 : 0x18181b,
      roughness: 0.25,
      metalness: 0.78,
    });
    const gL = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.0065, 6, 12), rimMat);
    gL.position.set(-0.058, 0.025, 0.168);
    const gR = gL.clone();
    gR.position.x = 0.058;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.007, 0.007), rimMat);
    bridge.position.set(0, 0.028, 0.168);
    head.add(gL, gR, bridge);
  }

  // Sculpted nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.052, 6), skinMat);
  nose.rotation.x = Math.PI / 2 - 0.1;
  nose.position.set(0, -0.012, 0.166);
  head.add(nose);

  // Facial Hair: Mustache / Full White Beard / Trimmed Dark Beard / Clean Smile
  if (appearance.facialHair === 'white_beard' || appearance.facialHair === 'dark_beard') {
    const bMat = appearance.facialHair === 'white_beard' ? whiteHairMat : darkHairMat;
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.135, 9, 6, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), bMat);
    beard.position.set(0, -0.032, 0.052);
    beard.scale.set(0.95, 1.15, 0.92);
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.026, 0.03), bMat);
    stache.position.set(0, -0.048, 0.156);
    head.add(beard, stache);
  } else if (appearance.facialHair === 'mustache') {
    const stacheMat = appearance.hairStyle === 'gray_temple' ? grayHairMat : darkHairMat;
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.025, 0.028), stacheMat);
    stache.position.set(0, -0.05, 0.156);
    const smile = new THREE.Mesh(
      new THREE.BoxGeometry(0.056, 0.011, 0.016),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.6 }),
    );
    smile.position.set(0, -0.075, 0.15);
    head.add(stache, smile);
  } else {
    const smile = new THREE.Mesh(
      new THREE.BoxGeometry(0.064, 0.013, 0.018),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.6 }),
    );
    smile.position.set(0, -0.064, 0.152);
    head.add(smile);
  }

  // Headwear & Hairstyles
  if (appearance.headwear === 'cap') {
    const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.174, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52), accentMat);
    capTop.position.y = 0.048;
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.022, 0.15), accentMat);
    capBrim.position.set(0, 0.072, 0.155);
    capBrim.rotation.x = 0.08;
    head.add(capTop, capBrim);
  } else if (appearance.headwear === 'hijab') {
    const wrap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.192, 1), accentMat);
    wrap.position.set(0, 0.025, -0.048);
    const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.215, 0.21, 8), accentMat);
    drape.position.set(0, -0.17, -0.042);
    head.add(wrap, drape);
  } else if (appearance.headwear === 'taqiya') {
    const taqiya = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.158, 0.105, 10),
      new THREE.MeshStandardMaterial({ color: 0xb8a382, roughness: 0.88, flatShading: true }),
    );
    taqiya.position.y = 0.145;
    head.add(taqiya);
  } else {
    const hMat = appearance.hairStyle === 'gray_temple' ? grayHairMat : darkHairMat;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.46), hMat);
    hair.position.set(0, 0.072, -0.022);
    head.add(hair);
  }

  // Special Customer 3D Props!
  let sweatDrop: THREE.Mesh | undefined;
  if (customerType === 'rushed') {
    const dropMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.65,
      roughness: 0.2,
    });
    sweatDrop = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.082, 6), dropMat);
    sweatDrop.position.set(0.19, 0.09, 0.11);
    sweatDrop.rotation.z = -0.2;
    head.add(sweatDrop);
  }

  let phoneRecMat: THREE.MeshStandardMaterial | undefined;
  if (customerType === 'blogger') {
    // Glowing 3D Smartphone held in raised right hand aimed at the cart recording a video!
    const phoneGroup = new THREE.Group();
    phoneGroup.position.set(0, -0.44, 0.08);
    phoneGroup.rotation.x = Math.PI * 0.48;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.3,
      metalness: 0.7,
    });
    const screenMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.6,
      roughness: 0.15,
    });
    phoneRecMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xff1e1e,
      emissiveIntensity: 2.2,
    });
    const ringLightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfef3c7,
      emissiveIntensity: 1.8,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.165, 0.016), bodyMat);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.145), screenMat);
    screen.position.z = -0.009;
    screen.rotation.y = Math.PI;
    const cameraLens = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 8), ringLightMat);
    cameraLens.rotation.x = Math.PI / 2;
    cameraLens.position.set(0.02, 0.045, 0.01);
    const recDot = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), phoneRecMat);
    recDot.position.set(-0.022, 0.052, 0.012);

    phoneGroup.add(chassis, screen, cameraLens, recDot);
    rightArm.add(phoneGroup);
  }

  // Cartoon ear steam puffs for Extra Spicy Chili reaction ("نار يا معلم! 🔥🌶️")
  const steamPuffMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf8fafc,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.86,
    roughness: 0.6,
    flatShading: true,
  });
  const earSteamGeom = new THREE.ConeGeometry(0.06, 0.24, 6);
  const earSteamL = new THREE.Mesh(earSteamGeom, steamPuffMat);
  earSteamL.position.set(-0.26, 0.02, 0);
  earSteamL.rotation.z = Math.PI / 2;
  earSteamL.visible = false;
  const earSteamR = new THREE.Mesh(earSteamGeom, steamPuffMat);
  earSteamR.position.set(0.26, 0.02, 0);
  earSteamR.rotation.z = -Math.PI / 2;
  earSteamR.visible = false;
  head.add(earSteamL, earSteamR);

  body.add(head);

  // Generous direct-tap invisible 3D hitbox covering torso & head so tapping the customer directly ALWAYS delivers!
  const hitbox = makeHitbox('customer', 1.05, 1.55, 0.85, new THREE.Vector3(0, 1.25, 0));
  root.add(hitbox);

  return {
    root,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    hitbox,
    customerType,
    skinMat,
    baseSkinColor: appearance.skinTone,
    earSteamL,
    earSteamR,
    phoneRecMat,
    sweatDrop,
  };
}
