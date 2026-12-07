import * as THREE from 'three';
import {
  createTukTukRig,
  loadNormalizedTukTukGLB,
  setTukTukHeadlights,
  TukTukVisualRig,
} from '../game/scene/tuktukLoader';
import { DayLightingSample } from './storyDayCycle';
import {
  animateCharacterRig,
  createArabicSignTexture,
  createLowPolyCharacter,
  disposeObject3D,
} from './storyScenes';
import { acquireStoryTextureLibrary, StoryTextureLibrary } from './storyTextures';
import { AABB, BusinessTier, HousingTier, InteractivePoint, StorySpeakerId } from './storyTypes';

/**
 * Exact landmark anchors across the spacious ~180m × 180m interconnected 5-District Egyptian City.
 * Every single landmark sits 100% OFF asphalt roads on continuous 3m raised tiled sidewalks or car-free plazas.
 */
export const OLD_ALLEY_START_APT_EAST_X = -56.19;
export const MARKET_NORTH_FACADE_Z = -4.9;
export const MARKET_SOUTH_FACADE_Z = 4.9;
export const CART_BACK_WORKSPACE_M = 1.45;

// Storefront Awning & Signboard Clearance Constants (guarantees ZERO awning/subtitle clipping!)
export const SHOP_AWNING_Y = 3.02;
export const SHOP_AWNING_Z = 0.6;
export const SHOP_AWNING_DEPTH = 1.28;
export const SHOP_AWNING_PITCH_RAD = 0.15;
export const SHOP_AWNING_TOP_Y =
  SHOP_AWNING_Y + 0.07 + (SHOP_AWNING_DEPTH / 2) * Math.sin(SHOP_AWNING_PITCH_RAD); // ~3.186m
export const SHOP_SIGN_Y = 3.94;
export const SHOP_SIGN_HEIGHT = 0.84;
export const SHOP_SIGN_Z = 0.44;
export const SHOP_SIGN_BOTTOM_Y = SHOP_SIGN_Y - SHOP_SIGN_HEIGHT / 2; // 3.52m (>0.33m clear above awning!)
export const SHOP_SIGN_TOP_Y = SHOP_SIGN_Y + SHOP_SIGN_HEIGHT / 2 + 0.08; // 4.44m including top wood frame & bulbs
export const SHOP_BALCONY_MIN_Y = 5.05; // 1st upper balcony slab bottom ~4.98m (>0.50m clear above sign top!)

export const CITY_LANDMARKS = {
  // 1. Old Alley (South-West — West sidewalk of West Ring Ave x = -47, sidewalk x ∈ [-56.5, -52.5])
  alleySpawn: { x: -54.1, z: 26.5, yaw: -Math.PI / 2 },
  cardboardBed: { x: -53.85, z: 22.8 },
  benefactorSpot: { x: -53.2, z: 20.6 },
  alleyDumpster: { x: -54.95, z: 30.2 },

  // 2. Main Market Street ("شارع السوق الشعبي" — tight 9.8m dense Cairo corridor z ∈ [-4.9, +4.9])
  centralSquareSpawn: { x: -13.5, z: 0.4 },
  // Cart counter back edge = z - 0.69 = -3.45 -> EXACT 1.45m workspace to North facade z = -4.90!
  uncleAhmedCart: { x: -7.5, z: -2.76 },
  uncleAhmedNpc: { x: -10.1, z: -2.15 },
  playerBusinessPlot: { x: 7.5, z: -2.76 },

  // 3. Built-In Recessed Ground-Floor Interactive Shops right along Market Street!
  butcherShop: { x: -8.5, z: 4.95 },
  equipmentShop: { x: 9.6, z: 4.95 },
  brokerShop: { x: -29.3, z: -4.95 },
  bakeryShop: { x: -14.5, z: -4.95 },
  spiceShop: { x: -2.3, z: 4.95 },
  supermarketShop: { x: -14.7, z: 4.95 },
  qahwaShop: { x: -29.3, z: 4.95 },

  // 4. Residential Quarter (North-West — West sidewalk of West Ring Ave)
  rooftopDoor: { x: -53.8, z: -16.0 },
  apartmentDoor: { x: -53.8, z: -32.0 },

  // 5. Upscale Corniche Boulevard (North-East along z = -52 & East terrace)
  tier3Restaurant: { x: 24.0, z: -34.0 },
  dreamVilla: { x: 66.0, z: -66.0 },
  villaFinaleCamera: { x: 66.0, z: -48.5 },
} as const;

export interface CityDynamicState {
  businessTier: BusinessTier;
  housingTier: HousingTier;
  showBenefactor: boolean;
  showRivalChallenge: boolean;
  showChapter5Cast: boolean;
  showOutageFloodlights: boolean;
  showWeddingFinale: boolean;
  questTarget: { x: number; z: number } | null;
  activeCutsceneSpeaker?: StorySpeakerId | null;
}

export interface BuiltEgyptianCity {
  root: THREE.Group;
  colliders: AABB[];
  dynamicColliders: AABB[];
  bounds: AABB;
  tapTargets: THREE.Object3D[];
  getNearestTukTukDistance: () => number;
  getTukTukStates: () => readonly { x: number; z: number; speed: number }[];
  applyDynamicState: (st: CityDynamicState) => void;
  getInteractables: (st: {
    chapter: number;
    chapter2Slept: boolean;
    chapter3MetUncleAhmed: boolean;
    businessTier: BusinessTier;
    housingTier: HousingTier;
  }) => InteractivePoint[];
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    lighting: DayLightingSample,
    blackoutActive: boolean,
  ) => void;
  dispose: () => void;
}

export interface BuildCityOptions {
  isSoftwareGl?: boolean;
  shadowsEnabled?: boolean;
  shadowMapSize?: number;
  maxTukTuks?: number;
  maxTextureAnisotropy?: number;
  onTukTukHorn?: () => void;
  onFireworkBurst?: () => void;
}

/**
 * Exact 11m-wide perimeter asphalt avenues (`halfWidth = 5.5m`) wrapping cleanly around the dense
 * car-free Cairo Market Street & inner neighborhood blocks (`x ∈ [-41.5, 41.5], z ∈ [-46.5, 39.5]`).
 * Tuk-Tuks cruise strictly on these wide perimeter avenues — NEVER inside the tight pedestrian Market Street!
 */
export const CLEAR_ROAD_RECTS: readonly { minX: number; maxX: number; minZ: number; maxZ: number }[] = [
  // Outer Feeder Avenues leading to perimeter roadblocks at ±80
  { minX: -84, maxX: -41.5, minZ: -5.0, maxZ: 5.0 },
  { minX: 41.5, maxX: 84, minZ: -5.0, maxZ: 5.0 },
  { minX: -5.0, maxX: 5.0, minZ: -84, maxZ: -46.5 },
  { minX: -5.0, maxX: 5.0, minZ: 39.5, maxZ: 84 },
  // 11m-wide Outer Perimeter Ring Avenues (connecting all districts & hosting deadlock-free Tuk-Tuks!)
  { minX: -52.5, maxX: -41.5, minZ: -57.5, maxZ: 50.5 }, // West Ring Ave (Old Alley + Residential)
  { minX: 41.5, maxX: 52.5, minZ: -57.5, maxZ: 50.5 }, // East Ring Ave
  { minX: -52.5, maxX: 84, minZ: -57.5, maxZ: -46.5 }, // North Ring Ave (Corniche + Villa Ave)
  { minX: -52.5, maxX: 52.5, minZ: 39.5, maxZ: 50.5 }, // South Ring Ave
];

export function isPointInClearRoad(x: number, z: number, margin = 0): boolean {
  for (let i = 0; i < CLEAR_ROAD_RECTS.length; i += 1) {
    const r = CLEAR_ROAD_RECTS[i];
    if (x >= r.minX - margin && x <= r.maxX + margin && z >= r.minZ - margin && z <= r.maxZ + margin) {
      return true;
    }
  }
  return false;
}

export function doesBoxOverlapClearRoad(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  margin = 0,
): boolean {
  for (let i = 0; i < CLEAR_ROAD_RECTS.length; i += 1) {
    const r = CLEAR_ROAD_RECTS[i];
    if (
      maxX > r.minX - margin &&
      minX < r.maxX + margin &&
      maxZ > r.minZ - margin &&
      minZ < r.maxZ + margin
    ) {
      return true;
    }
  }
  return false;
}

/**
 * 5 strictly separated, ONE-WAY CLOCKWISE outer & inner Tuk-Tuk perimeter loops.
 * Both rings run clockwise along the 11m perimeter avenues with 5.0m lateral lane separation
 * and strictly staggered starting segments so two Tuk-Tuks NEVER deadlock or enter the Market Street!
 */
export interface TukTukRouteSpec {
  laneId: number;
  waypoints: readonly [number, number][];
  initialSegIdx: number;
  initialT: number;
  speed: number;
}

const OUTER_CW_LOOP: readonly [number, number][] = [
  [-49.5, 47.5],
  [-49.5, -54.5],
  [49.5, -54.5],
  [49.5, 47.5],
];

const INNER_CW_LOOP: readonly [number, number][] = [
  [-44.5, 42.5],
  [-44.5, -49.5],
  [44.5, -49.5],
  [44.5, 42.5],
];

export const TUKTUK_ROUTE_SPECS: readonly TukTukRouteSpec[] = [
  // Outer one-way clockwise lane (3 evenly staggered vehicles)
  { laneId: 0, waypoints: OUTER_CW_LOOP, initialSegIdx: 0, initialT: 0.16, speed: 5.4 },
  { laneId: 0, waypoints: OUTER_CW_LOOP, initialSegIdx: 1, initialT: 0.45, speed: 5.2 },
  { laneId: 0, waypoints: OUTER_CW_LOOP, initialSegIdx: 3, initialT: 0.28, speed: 5.5 },
  // Inner one-way clockwise lane (2 opposite-side vehicles cruising smoothly past West/East Market arches!)
  { laneId: 1, waypoints: INNER_CW_LOOP, initialSegIdx: 0, initialT: 0.55, speed: 5.0 },
  { laneId: 1, waypoints: INNER_CW_LOOP, initialSegIdx: 2, initialT: 0.48, speed: 5.1 },
];

export const TUKTUK_ROAD_LOOPS: readonly (readonly [number, number][])[] = TUKTUK_ROUTE_SPECS.map(
  (s) => s.waypoints,
);

export const TUKTUK_MIN_SEPARATION_M = 6.5;
export const TUKTUK_FORWARD_DOT_THRESHOLD = 0.7;
export const TUKTUK_DEADLOCK_TIMEOUT_SEC = 2.5;
export const TUKTUK_DEADLOCK_ESCAPE_SEC = 2.0;

export interface TukTukTrafficNeighbor {
  x: number;
  z: number;
  fwdX?: number;
  fwdZ?: number;
  laneId?: number;
}

/**
 * Pure deadlock-free same-lane spacing helper:
 * Only slows/stops for another Tuk-Tuk on the SAME lane strictly ahead (forward dot > 0.7)
 * within 6.5m, ignoring parallel-lane vehicles so traffic can NEVER deadlock!
 */
export function computeTukTukSeparationFactor(
  myX: number,
  myZ: number,
  fwdX: number,
  fwdZ: number,
  others: readonly TukTukTrafficNeighbor[],
  minDist = TUKTUK_MIN_SEPARATION_M,
  myLaneId?: number,
): number {
  let factor = 1;
  for (let i = 0; i < others.length; i += 1) {
    const other = others[i];
    if (myLaneId !== undefined && other.laneId !== undefined && other.laneId !== myLaneId) {
      continue;
    }
    if (other.fwdX !== undefined && other.fwdZ !== undefined) {
      const headingAlign = fwdX * other.fwdX + fwdZ * other.fwdZ;
      if (headingAlign < TUKTUK_FORWARD_DOT_THRESHOLD) continue;
    }
    const dx = other.x - myX;
    const dz = other.z - myZ;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.001 || dist >= minDist * 1.4) continue;
    const aheadDot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
    if (aheadDot > TUKTUK_FORWARD_DOT_THRESHOLD) {
      if (dist <= minDist) return 0;
      const slow = (dist - minDist) / (minDist * 0.4);
      factor = Math.min(factor, Math.max(0.2, slow));
    }
  }
  return factor;
}

/**
 * Pure 2.5-second anti-deadlock failsafe: if a Tuk-Tuk stays stopped >= 2.5s without the player
 * standing in front of it, triggers a 2.0s smooth escape cruise so traffic NEVER freezes!
 */
export function advanceTukTukDeadlockState(
  curSpeed: number,
  playerAhead: boolean,
  stoppedTime: number,
  escapeTimer: number,
  dt: number,
): { stoppedTime: number; escapeTimer: number; forceMove: boolean } {
  let nextEscape = Math.max(0, escapeTimer - dt);
  if (playerAhead) {
    return { stoppedTime: 0, escapeTimer: 0, forceMove: false };
  }
  if (nextEscape > 0) {
    return { stoppedTime: 0, escapeTimer: nextEscape, forceMove: true };
  }
  if (curSpeed < 0.15) {
    const nextStopped = stoppedTime + dt;
    if (nextStopped >= TUKTUK_DEADLOCK_TIMEOUT_SEC) {
      return {
        stoppedTime: 0,
        escapeTimer: TUKTUK_DEADLOCK_ESCAPE_SEC,
        forceMove: true,
      };
    }
    return { stoppedTime: nextStopped, escapeTimer: 0, forceMove: false };
  }
  return { stoppedTime: 0, escapeTimer: 0, forceMove: false };
}

/**
 * Adds an exact tight world-space AABB collider calculated directly from a visual Object3D's Box3!
 */
function addBox3Collider(colliders: AABB[], obj: THREE.Object3D, label: string, shrink = 0.02): AABB {
  obj.updateWorldMatrix(true, true);
  const b = new THREE.Box3().setFromObject(obj);
  const aabb: AABB = {
    minX: b.min.x + shrink,
    maxX: b.max.x - shrink,
    minZ: b.min.z + shrink,
    maxZ: b.max.z - shrink,
    label,
  };
  colliders.push(aabb);
  return aabb;
}

/**
 * Dynamic 100% Offline 3D Skybox Dome + Glowing Sun, Night Moon, Twinkling Stars & Drifting Clouds.
 */
interface DynamicSkyboxRig {
  group: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    lighting: DayLightingSample,
    blackout: boolean,
  ) => void;
}

function createDynamicSkybox(isSoftwareGl: boolean): DynamicSkyboxRig {
  const group = new THREE.Group();
  group.name = 'story_skybox_dome';

  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x3a82d6) },
    uMidColor: { value: new THREE.Color(0x8bc3f5) },
    uHorizonColor: { value: new THREE.Color(0xffe1b0) },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.24, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(155, 24, 16), skyMat);
  dome.renderOrder = -10;
  group.add(dome);

  // Glowing 3D Sun Disc + Soft Halo
  const sunGroup = new THREE.Group();
  const sunCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff6c2, fog: false });
  const sunCore = new THREE.Mesh(new THREE.SphereGeometry(6.8, 16, 12), sunCoreMat);
  const sunHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffc864,
    transparent: true,
    opacity: 0.32,
    fog: false,
    depthWrite: false,
  });
  const sunHalo = new THREE.Mesh(new THREE.SphereGeometry(12.2, 16, 12), sunHaloMat);
  sunGroup.add(sunCore, sunHalo);
  group.add(sunGroup);

  // Night Moon Disc
  const moonGroup = new THREE.Group();
  const moonMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, fog: false });
  const moonCore = new THREE.Mesh(new THREE.SphereGeometry(4.6, 14, 10), moonMat);
  const moonHaloMat = new THREE.MeshBasicMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.22,
    fog: false,
    depthWrite: false,
  });
  const moonHalo = new THREE.Mesh(new THREE.SphereGeometry(8.5, 14, 10), moonHaloMat);
  moonGroup.add(moonCore, moonHalo);
  moonGroup.position.set(-72, 82, -88);
  group.add(moonGroup);

  // Starfield dome (visible at dusk & night)
  const starCount = isSoftwareGl ? 160 : 320;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const theta = ((i * 137.508) % 360) * (Math.PI / 180);
    const phi = Math.acos(0.18 + ((i * 29) % 100) / 122);
    const r = 142;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xfff8dc,
    size: 1.5,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // Soft Drifting Low-Poly Cairo Clouds
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xfffaf0,
    transparent: true,
    opacity: 0.85,
    fog: false,
    depthWrite: false,
  });
  const puffGeo = new THREE.IcosahedronGeometry(1, 1);
  const cloudDefs: { baseAngle: number; dist: number; y: number; scale: number; speed: number }[] = [];
  const cloudCount = isSoftwareGl ? 10 : 16;
  const cloudMeshes: THREE.Group[] = [];

  for (let i = 0; i < cloudCount; i += 1) {
    const cg = new THREE.Group();
    const sc = 4.2 + (i % 4) * 1.4;
    const p1 = new THREE.Mesh(puffGeo, cloudMat);
    p1.scale.set(sc * 1.35, sc * 0.52, sc * 0.85);
    const p2 = new THREE.Mesh(puffGeo, cloudMat);
    p2.scale.set(sc * 0.95, sc * 0.48, sc * 0.72);
    p2.position.set(sc * 0.9, -sc * 0.08, sc * 0.12);
    const p3 = new THREE.Mesh(puffGeo, cloudMat);
    p3.scale.set(sc * 0.85, sc * 0.44, sc * 0.68);
    p3.position.set(-sc * 0.85, -sc * 0.1, -sc * 0.1);
    cg.add(p1, p2, p3);
    cloudsGroup.add(cg);
    cloudMeshes.push(cg);
    cloudDefs.push({
      baseAngle: (i / cloudCount) * Math.PI * 2 + (i % 3) * 0.2,
      dist: 94 + (i % 3) * 16,
      y: 44 + (i % 4) * 9,
      scale: sc,
      speed: 0.008 + (i % 3) * 0.003,
    });
  }
  group.add(cloudsGroup);

  const tmpTop = new THREE.Color();
  const tmpMid = new THREE.Color();
  const tmpHorizon = new THREE.Color();

  return {
    group,
    update: (_dt, elapsed, playerX, playerZ, lighting, blackout) => {
      // Keep sky dome centered on player horizontally so horizon stays infinitely crisp
      group.position.set(playerX, 0, playerZ);

      if (blackout) {
        tmpTop.setHex(0x050814);
        tmpMid.setHex(0x0a1124);
        tmpHorizon.setHex(0x111a33);
      } else if (lighting.phase === 'morning') {
        tmpTop.setHex(0x3674c4);
        tmpMid.setHex(0x89c2f0);
        tmpHorizon.setHex(0xffdfa6);
      } else if (lighting.phase === 'noon') {
        tmpTop.setHex(0x1f6fd4);
        tmpMid.setHex(0x70b7f4);
        tmpHorizon.setHex(0xffe7bd);
      } else if (lighting.phase === 'sunset') {
        tmpTop.setHex(0x35256b);
        tmpMid.setHex(0xc85d46);
        tmpHorizon.setHex(0xffae52);
      } else {
        tmpTop.setHex(0x060b1c);
        tmpMid.setHex(0x0e1938);
        tmpHorizon.setHex(0x1c294f);
      }

      skyUniforms.uTopColor.value.copy(tmpTop);
      skyUniforms.uMidColor.value.copy(tmpMid);
      skyUniforms.uHorizonColor.value.copy(tmpHorizon);

      // Sun arc across sky during daytime/sunset
      const sunVisible = !blackout && lighting.phase !== 'night';
      sunGroup.visible = sunVisible;
      if (sunVisible) {
        const elev =
          lighting.phase === 'morning' ? 0.42 : lighting.phase === 'noon' ? 0.92 : 0.16;
        const az =
          lighting.phase === 'morning' ? 0.65 : lighting.phase === 'noon' ? 0.0 : -0.95;
        sunGroup.position.set(
          Math.sin(az) * 125,
          Math.max(10, Math.sin(elev) * 112),
          -Math.cos(az) * 118,
        );
        sunCoreMat.color.setHex(lighting.phase === 'sunset' ? 0xff9a44 : 0xfff7c8);
        sunHaloMat.color.setHex(lighting.phase === 'sunset' ? 0xff6229 : 0xffcb66);
      }

      const nightStrength = blackout ? 1.0 : lighting.isNight ? 0.95 : lighting.phase === 'sunset' ? 0.35 : 0;
      moonGroup.visible = nightStrength > 0.25;
      starMat.opacity = nightStrength * (0.85 + Math.sin(elapsed * 2.1) * 0.12);
      stars.visible = nightStrength > 0.1;

      cloudMat.color.setHex(
        lighting.isNight || blackout
          ? 0x2a3759
          : lighting.phase === 'sunset'
            ? 0xffcba4
            : 0xfffcf5,
      );
      cloudMat.opacity = lighting.isNight || blackout ? 0.32 : 0.84;

      for (let i = 0; i < cloudMeshes.length; i += 1) {
        const def = cloudDefs[i];
        const a = def.baseAngle + elapsed * def.speed;
        const cm = cloudMeshes[i];
        cm.position.set(Math.cos(a) * def.dist, def.y, Math.sin(a) * def.dist);
        cm.lookAt(playerX, def.y, playerZ);
      }
    },
  };
}

/**
 * Reuses Classic Mode's exact Kebda Cart design (striped red-and-white awning, spoked wheels,
 * warm brushed steel counter at natural Y = 0.98m height for 1.75m adult eye height, cast-iron
 * griddle, warm hanging brass bulb & Arabic marquee sign).
 * Returns BOTH root and `chassisMesh` so we can compute an exact tight Box3 collider for the
 * lower cabinet ONLY (never the wider canopy roof/poles!).
 */
function createClassicStyleKebdaCart(
  title: string,
  subtitle: string,
  lib: StoryTextureLibrary,
): { root: THREE.Group; chassisColliderTarget: THREE.Object3D } {
  const g = new THREE.Group();

  const redPaint = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.55,
    metalness: 0.12,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: lib.woodGrain,
    color: 0xc9925c,
    roughness: 0.72,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    map: lib.classic.metalAlbedo,
    bumpMap: lib.classic.metalBump,
    bumpScale: 0.004,
    roughness: 0.3,
    metalness: 0.78,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.45,
    metalness: 0.72,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6ad38,
    roughness: 0.32,
    metalness: 0.82,
  });

  // Lower Chassis + Counter (Counter top sits cleanly at Y = 0.98m!)
  const chassisGroup = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.72, 1.24), redPaint);
  body.position.y = 0.58;
  chassisGroup.add(body);

  const frontWoodPanel = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.54, 0.06), woodMat);
  frontWoodPanel.position.set(0, 0.58, 0.62);
  chassisGroup.add(frontWoodPanel);

  // Brass corner trim rails
  for (const cx of [-1.29, 1.29]) {
    const corner = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 1.28), brassMat);
    corner.position.set(cx, 0.58, 0);
    chassisGroup.add(corner);
  }

  // Brushed stainless-steel tabletop counter (top surface at Y = 0.98m)
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.08, 1.38), metalMat);
  counter.position.y = 0.94;
  chassisGroup.add(counter);

  // Seasoned Cast-Iron Griddle recessed right on top of the counter (top at Y = 1.04m)
  const griddle = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 0.08, 0.86),
    new THREE.MeshStandardMaterial({
      map: lib.classic.griddleAlbedo,
      roughness: 0.44,
      metalness: 0.58,
    }),
  );
  griddle.position.set(-0.07, 1.0, 0);
  chassisGroup.add(griddle);

  // Spoked rubber cart wheels + axle
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.1, 14);
  const rimGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.12, 10);
  for (const wx of [-0.95, 0.95]) {
    for (const wz of [-0.52, 0.52]) {
      const wheel = new THREE.Mesh(wheelGeo, darkMetal);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.24, wz);
      const rim = new THREE.Mesh(rimGeo, brassMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(wx, 0.24, wz);
      chassisGroup.add(wheel, rim);
    }
  }
  g.add(chassisGroup);

  // 4 Tall Metal Canopy Poles (x = ±1.24, z = ±0.6, reaching Y = 2.42m — well above 1.75m eyes!)
  const poleGeo = new THREE.CylinderGeometry(0.032, 0.036, 1.46, 8);
  for (const px of [-1.24, 1.24]) {
    for (const pz of [-0.6, 0.6]) {
      const pole = new THREE.Mesh(poleGeo, darkMetal);
      pole.position.set(px, 1.7, pz);
      g.add(pole);
    }
  }

  // Striped Red-and-White Egyptian Street Awning Roof
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(2.96, 0.12, 1.66),
    new THREE.MeshStandardMaterial({
      map: lib.stripedAwningRed,
      roughness: 0.84,
      flatShading: true,
    }),
  );
  roof.position.y = 2.44;
  g.add(roof);

  // Hanging Front Valance Fringe
  const valance = new THREE.Mesh(
    new THREE.BoxGeometry(2.96, 0.14, 0.06),
    new THREE.MeshStandardMaterial({
      map: lib.stripedAwningRed,
      roughness: 0.86,
    }),
  );
  valance.position.set(0, 2.34, 0.82);
  g.add(valance);

  // Hanging Warm Brass Lightbulb under canopy
  const bulbCord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6), darkMetal);
  bulbCord.position.set(0, 2.31, 0);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe49e }),
  );
  bulb.position.set(0, 2.2, 0);
  g.add(bulbCord, bulb);

  // Authentic Glowing Arabic Marquee Signboard on roof front
  const signTex = createArabicSignTexture(title, subtitle, '#6b1414', '#ffd966');
  const signMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.42, 0.56, 0.08),
    new THREE.MeshBasicMaterial({ map: signTex }),
  );
  signMesh.position.set(0, 2.74, 0.72);
  g.add(signMesh);

  return { root: g, chassisColliderTarget: chassisGroup };
}

/** Builds a realistic Egyptian multi-story Cairo facade building with balconies, AC units & rooftop parapet. */
function createDetailedEgyptianBuilding(
  w: number,
  h: number,
  d: number,
  facadeMat: THREE.MeshStandardMaterial,
  balconyMat: THREE.MeshStandardMaterial,
  trimMat: THREE.MeshStandardMaterial,
  acMat: THREE.MeshStandardMaterial,
  isSoftwareGl: boolean,
): THREE.Group {
  const g = new THREE.Group();

  const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMat);
  main.position.y = h / 2;
  g.add(main);

  // Rooftop cornice parapet ledge
  const roofRim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.34, d + 0.24), trimMat);
  roofRim.position.y = h + 0.15;
  g.add(roofRim);

  // Ground-floor stone plinth band
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.55, d + 0.12), trimMat);
  plinth.position.y = 0.28;
  g.add(plinth);

  if (!isSoftwareGl && h >= 7.5) {
    const floors = Math.min(3, Math.floor((h - 2.6) / 3.1));
    for (let fl = 0; fl < floors; fl += 1) {
      const fy = 3.2 + fl * 3.1;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w * 0.54, 3.2), 0.14, 0.72), trimMat);
      slab.position.set(0, fy, d / 2 + 0.34);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w * 0.54, 3.2), 0.78, 0.08), balconyMat);
      rail.position.set(0, fy + 0.44, d / 2 + 0.66);
      g.add(slab, rail);

      if (fl === 0 && w >= 6) {
        const ac = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.46, 0.34), acMat);
        ac.position.set(w * 0.28, fy + 0.3, d / 2 + 0.17);
        g.add(ac);
      }
    }
  }

  return g;
}

/** Builds a realistic Egyptian Date Palm Tree with curved segmented trunk and lush arched fronds. */
function createDetailedDatePalm(
  trunkMat: THREE.MeshStandardMaterial,
  frondMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  const segCount = 5;
  for (let i = 0; i < segCount; i += 1) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 - i * 0.015, 0.22 - i * 0.015, 1.15, 7),
      trunkMat,
    );
    seg.position.set(Math.sin(i * 0.24) * 0.14, 0.56 + i * 1.04, 0);
    seg.rotation.z = -Math.sin(i * 0.2) * 0.06;
    g.add(seg);
  }
  const topY = 5.4;
  const crown = new THREE.Group();
  crown.position.set(0.12, topY, 0);
  for (let f = 0; f < 8; f += 1) {
    const a = (f / 8) * Math.PI * 2;
    const frond = new THREE.Group();
    frond.rotation.y = a;
    const blade1 = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.75, 4), frondMat);
    blade1.rotation.x = Math.PI * 0.36;
    blade1.position.set(0, 0.15, 0.85);
    const blade2 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.1, 4), frondMat);
    blade2.rotation.x = Math.PI * 0.56;
    blade2.position.set(0, -0.25, 1.75);
    frond.add(blade1, blade2);
    crown.add(frond);
  }
  g.add(crown);
  return g;
}

/** Builds a realistic Egyptian Blue Municipal Dumpster tucked neatly on the Old Alley sidewalk. */
function createDetailedDumpster(lib: StoryTextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const blueMetal = new THREE.MeshStandardMaterial({
    map: lib.classic.metalAlbedo,
    color: 0x2563eb,
    roughness: 0.62,
    metalness: 0.35,
  });
  const darkLid = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.02, 1.74), blueMetal);
  body.position.y = 0.6;
  g.add(body);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.1, 1.82), blueMetal);
  rim.position.y = 1.12;
  g.add(rim);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 1.76), darkLid);
  lid.position.set(-0.08, 1.24, 0);
  lid.rotation.z = 0.24;
  g.add(lid);
  const wheelGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.07, 8);
  for (const wx of [-0.46, 0.46]) {
    for (const wz of [-0.66, 0.66]) {
      const w = new THREE.Mesh(wheelGeo, darkLid);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.11, wz);
      g.add(w);
    }
  }
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45, flatShading: true });
  const bag1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), bagMat);
  bag1.scale.set(1, 0.85, 1.1);
  bag1.position.set(0.32, 0.2, 1.02);
  g.add(bag1);
  return g;
}

/** Builds a realistic Egyptian Cafe Table & Wooden Chairs set. */
function createCafeTableSet(lib: StoryTextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: lib.woodGrain,
    color: 0xb9824f,
    roughness: 0.78,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    map: lib.stripedAwningRed,
    roughness: 0.85,
  });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.07, 12), clothMat);
  top.position.y = 0.76;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.74, 8), woodMat);
  stem.position.y = 0.37;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.06, 10), woodMat);
  foot.position.y = 0.03;
  g.add(top, stem, foot);

  for (const side of [-0.85, 0.85]) {
    const chair = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.4), woodMat);
    seat.position.y = 0.44;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.4), woodMat);
    back.position.set(side > 0 ? 0.18 : -0.18, 0.66, 0);
    chair.add(seat, back);
    for (const lx of [-0.16, 0.16]) {
      for (const lz of [-0.16, 0.16]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.44, 5), woodMat);
        leg.position.set(lx, 0.22, lz);
        chair.add(leg);
      }
    }
    chair.position.set(side, 0, 0);
    g.add(chair);
  }
  return g;
}

/**
 * Builds the spacious ~180m × 180m Interconnected 5-District Egyptian City:
 * - Zero dark/broken GLB tunnels (pure sunlit textured Cairo architecture)
 * - Dynamic 3D Skybox Dome (Day / Sunset / Starry Night + Sun + Moon + Drifting Clouds)
 * - REAL Tuk-Tuk `.glb` models via `createTukTukRig` with headlights & 6.5m anti-stacking separation
 * - Exact tight `Box3` colliders generated directly from visual meshes (cart uses lower chassis only!)
 * - Direct-tap raycast hitboxes on all city landmarks (Uncle Ahmed, cardboard bed, 3 shops, home doors)
 */
export function buildEgyptianCity(options: BuildCityOptions = {}): BuiltEgyptianCity {
  const isSoftwareGl = Boolean(options.isSoftwareGl);
  const shadowsEnabled = Boolean(options.shadowsEnabled) && !isSoftwareGl;
  const shadowMapSize = options.shadowMapSize ?? 512;
  const maxTukTuks = Math.max(2, Math.min(TUKTUK_ROUTE_SPECS.length, options.maxTukTuks ?? 4));
  const lib = acquireStoryTextureLibrary(options.maxTextureAnisotropy ?? (isSoftwareGl ? 1 : 2));
  const root = new THREE.Group();
  const colliders: AABB[] = [];
  const tapTargets: THREE.Object3D[] = [];

  // Eagerly kick off the real Tuk-Tuk GLB asset load so active driving Tuk-Tuks upgrade cleanly
  void loadNormalizedTukTukGLB();

  const addTapHitbox = (id: string, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.set(x, y, z);
    hit.userData.landmarkPointId = id;
    root.add(hit);
    tapTargets.push(hit);
    return hit;
  };

  // =========================================================================
  // 0. DYNAMIC 3D SKYBOX DOME + LIGHTING (Strictly 2 dynamic lights: Hemi + Sun!)
  // =========================================================================
  const skybox = createDynamicSkybox(isSoftwareGl);
  root.add(skybox.group);

  const hemiLight = new THREE.HemisphereLight(0xfff3d8, 0xa88a68, 1.24);
  const sunLight = new THREE.DirectionalLight(0xffe1b0, 1.38);
  sunLight.position.set(42, 68, 28);
  if (shadowsEnabled) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 140;
    sunLight.shadow.camera.left = -52;
    sunLight.shadow.camera.right = 52;
    sunLight.shadow.camera.top = 52;
    sunLight.shadow.camera.bottom = -52;
    sunLight.shadow.bias = -0.0008;
  } else {
    sunLight.castShadow = false;
  }
  root.add(hemiLight, sunLight);

  // =========================================================================
  // 1. SHARED TEXTURED MATERIALS
  // =========================================================================
  const facadeMats = lib.facades.map(
    (tex) =>
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.88,
        metalness: 0.02,
      }),
  );
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe6d3b3, roughness: 0.88 });
  const balconyRailMat = new THREE.MeshStandardMaterial({
    color: 0x3b2f2a,
    roughness: 0.6,
    metalness: 0.45,
  });
  const acUnitMat = new THREE.MeshStandardMaterial({ color: 0xdbe2e8, roughness: 0.65 });
  const woodDarkMat = new THREE.MeshStandardMaterial({
    map: lib.woodGrain,
    color: 0x8c5a35,
    roughness: 0.78,
  });
  const woodWarmMat = new THREE.MeshStandardMaterial({
    map: lib.woodGrain,
    color: 0xc28a56,
    roughness: 0.74,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x262c36,
    roughness: 0.5,
    metalness: 0.65,
  });
  const roadAsphaltMat = new THREE.MeshStandardMaterial({
    map: lib.asphaltRoad,
    roughness: 0.9,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: lib.sidewalkTiles,
    roughness: 0.85,
  });
  const curbStoneMat = new THREE.MeshStandardMaterial({
    color: 0xcab89d,
    roughness: 0.86,
  });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: new THREE.Color(0xffb84d),
    emissiveIntensity: 0.15,
    roughness: 0.3,
  });
  const palmTrunkMat = new THREE.MeshStandardMaterial({
    color: 0x8c5f3b,
    roughness: 0.92,
    flatShading: true,
  });
  const palmFrondMat = new THREE.MeshStandardMaterial({
    color: 0x3a7d34,
    roughness: 0.82,
    flatShading: true,
  });
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf4e4be });
  const stripeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf5ebd6 });

  // Base sunlit Cairo ground plane (240m × 240m)
  const baseGround = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({ color: 0xd6bd96, roughness: 0.95 }),
  );
  baseGround.rotation.x = -Math.PI / 2;
  baseGround.position.y = -0.02;
  baseGround.receiveShadow = true;
  root.add(baseGround);

  // =========================================================================
  // 2. CLEAN 9m ASPHALT AVENUES + LANE DASHES + CROSSWALKS + 3m RAISED SIDEWALKS
  // =========================================================================
  const addRoadRect = (minX: number, maxX: number, minZ: number, maxZ: number, horizontal: boolean) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), roadAsphaltMat);
    mesh.position.set(cx, 0.03, cz);
    mesh.receiveShadow = true;
    root.add(mesh);

    // Crisp center lane dashes
    const len = horizontal ? w : d;
    const dashCount = Math.floor(len / 5.5);
    for (let i = 1; i < dashCount; i += 1) {
      const offset = -len / 2 + i * 5.5;
      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(horizontal ? 2.4 : 0.2, 0.015, horizontal ? 0.2 : 2.4),
        dashMat,
      );
      dash.position.set(horizontal ? cx + offset : cx, 0.068, horizontal ? cz : cz + offset);
      root.add(dash);
    }
  };

  CLEAR_ROAD_RECTS.forEach((r) => {
    const horiz = r.maxX - r.minX >= r.maxZ - r.minZ;
    addRoadRect(r.minX, r.maxX, r.minZ, r.maxZ, horiz);
  });

  // Crisp Pedestrian Crosswalks at Central Plaza & Major Avenue Entries
  const addCrosswalk = (x: number, z: number, acrossX: boolean) => {
    for (let i = -3; i <= 3; i += 1) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(acrossX ? 0.55 : 2.2, 0.016, acrossX ? 2.2 : 0.55),
        stripeWhiteMat,
      );
      stripe.position.set(acrossX ? x + i * 1.15 : x, 0.07, acrossX ? z : z + i * 1.15);
      root.add(stripe);
    }
  };
  addCrosswalk(-41.5, 0, false);
  addCrosswalk(41.5, 0, false);
  addCrosswalk(-21.0, -46.5, true);
  addCrosswalk(21.0, -46.5, true);
  addCrosswalk(-21.0, 39.5, true);
  addCrosswalk(21.0, 39.5, true);
  addCrosswalk(-47.0, 26.0, true);

  // Helper for raised tiled sidewalks (y = 0.14) with stone curb rim
  const addSidewalk = (minX: number, maxX: number, minZ: number, maxZ: number) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    if (w <= 0.2 || d <= 0.2) return;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const curb = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.12, d + 0.16), curbStoneMat);
    curb.position.set(cx, 0.06, cz);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), sidewalkMat);
    slab.position.set(cx, 0.07, cz);
    slab.receiveShadow = true;
    root.add(curb, slab);
  };

  // Continuous Raised Sidewalks bordering the 11m Perimeter Ring Avenues
  // West Ring Ave (road -52.5..-41.5)
  addSidewalk(-56.5, -52.5, -46.5, 39.5); // West sidewalk (Old Alley & Residential)
  addSidewalk(-41.5, -38.0, 5.0, 39.5); // Inner West sidewalk south
  addSidewalk(-41.5, -38.0, -46.5, -5.0); // Inner West sidewalk north
  // East Ring Ave (road 41.5..52.5)
  addSidewalk(38.0, 41.5, 5.0, 39.5); // Inner East sidewalk south
  addSidewalk(38.0, 41.5, -46.5, -5.0); // Inner East sidewalk north
  addSidewalk(52.5, 56.5, -46.5, 39.5); // Outer East sidewalk
  // North Ring Corniche (road -57.5..-46.5)
  addSidewalk(-52.5, 82, -61.5, -57.5); // North Corniche promenade (Villa side)
  addSidewalk(-41.5, 41.5, -46.5, -43.5); // South Corniche promenade
  // South Ring Boulevard (road 39.5..50.5)
  addSidewalk(-52.5, 52.5, 50.5, 54.0);
  addSidewalk(-41.5, 41.5, 36.2, 39.5);

  // =========================================================================
  // 3. DISTRICT 1: حارة البداية (OLD ALLEY — SOUTH-WEST, SUNLIT & OPEN!)
  // =========================================================================
  const alleyGroup = new THREE.Group();
  root.add(alleyGroup);

  // Player's Starting Apartment Building (West side of West Ring Ave, shifted cleanly West so East facade sits at x = -56.19, leaving 3.69m open sidewalk!)
  const startApt = createDetailedEgyptianBuilding(
    8.5,
    11.5,
    12.5,
    facadeMats[0],
    balconyRailMat,
    trimMat,
    acUnitMat,
    isSoftwareGl,
  );
  startApt.position.set(-62.5, 0, 26.0);
  startApt.rotation.y = Math.PI / 2;
  alleyGroup.add(startApt);
  addBox3Collider(colliders, startApt, 'alley_start_apt');

  // Doorway frame facing East onto the open sidewalk
  const aptDoor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.35, 1.3), woodDarkMat);
  aptDoor.position.set(-56.2, 1.18, 26.5);
  alleyGroup.add(aptDoor);
  const aptSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.56, 2.65),
    new THREE.MeshBasicMaterial({
      map: createArabicSignTexture('حارة البداية', 'عمارة الحاج حنفي', '#4a2310', '#ffd966'),
    }),
  );
  aptSign.position.set(-56.08, 2.95, 26.5);
  alleyGroup.add(aptSign);

  // Blue Municipal Dumpster tucked neatly against the sidewalk edge beside the cardboard bed
  const dumpster = createDetailedDumpster(lib);
  dumpster.position.set(CITY_LANDMARKS.alleyDumpster.x, 0.14, CITY_LANDMARKS.alleyDumpster.z);
  alleyGroup.add(dumpster);
  addBox3Collider(colliders, dumpster, 'alley_dumpster');

  // Cardboard Bed + Folded Blanket cleanly on open sidewalk (1.76m clear of building facade, ZERO clipping!)
  const cardboardGroup = new THREE.Group();
  const cardboard = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 0.06, 1.88),
    new THREE.MeshStandardMaterial({ color: 0xb68652, roughness: 0.94 }),
  );
  cardboard.position.y = 0.03;
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(1.06, 0.08, 1.32),
    new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.92 }),
  );
  blanket.position.set(0, 0.085, 0.14);
  const pillow = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.115, 0.46, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0xe6dbc8, roughness: 0.88 }),
  );
  pillow.rotation.z = Math.PI / 2;
  pillow.position.set(0, 0.135, -0.62);
  cardboardGroup.add(cardboard, blanket, pillow);
  cardboardGroup.position.set(CITY_LANDMARKS.cardboardBed.x, 0.16, CITY_LANDMARKS.cardboardBed.z);
  alleyGroup.add(cardboardGroup);
  addTapHitbox(
    'cardboard_bed',
    1.5,
    0.85,
    2.1,
    CITY_LANDMARKS.cardboardBed.x,
    0.52,
    CITY_LANDMARKS.cardboardBed.z,
  );

  // Benefactor (الأستاذ كريم) — visible during Chapter 2 sunrise cutscene
  const benefactorNpc = createLowPolyCharacter({ role: 'benefactor', textures: lib });
  benefactorNpc.position.set(CITY_LANDMARKS.benefactorSpot.x, 0.14, CITY_LANDMARKS.benefactorSpot.z);
  benefactorNpc.rotation.y = Math.PI * 0.15;
  benefactorNpc.visible = false;
  alleyGroup.add(benefactorNpc);

  // =========================================================================
  // 4. DENSE CAIRO MARKET STREET ("شارع السوق الشعبي") + BUILT-IN GROUND-FLOOR SHOPS!
  //    • ZERO giant barren central plaza & ZERO freestanding wooden stalls!
  //    • Tight 9.8m walkable Egyptian Market Street (z ∈ [-4.9, +4.9]) flanked tightly
  //      on BOTH North & South sides by 3-5 story Cairo apartment buildings with
  //      REAL recessed ground-floor shop rooms (Butcher, Equipment, Broker, Supermarket,
  //      Spices, Bakery, Clothes, Qahwa) + realistic closed shutters!
  //    • Walkable 6.4m interconnected side alleys cutting cleanly between city blocks!
  //    • Wall-backed Kebda Carts with EXACT 1.45m workspace to the building wall behind!
  //    • Wall-to-wall catenary bunting & warm Edison lights anchored building-to-building!
  // =========================================================================
  const centralGroup = new THREE.Group();
  root.add(centralGroup);

  const marketWalkwayMat = new THREE.MeshStandardMaterial({
    map: lib.sidewalkTiles,
    color: 0xd4be9b,
    roughness: 0.9,
  });
  const marketSidewalkMat = new THREE.MeshStandardMaterial({
    map: lib.sidewalkTiles,
    color: 0xe6d4b5,
    roughness: 0.84,
  });
  const marketWoodMat = new THREE.MeshStandardMaterial({
    map: lib.woodGrain,
    color: 0xa67042,
    roughness: 0.82,
    flatShading: true,
  });
  const marketCableMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.7 });
  const marketBrassMat = new THREE.MeshStandardMaterial({
    color: 0xe6ad38,
    roughness: 0.34,
    metalness: 0.78,
  });
  const marketLanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe07d });
  const burlapMat = new THREE.MeshStandardMaterial({ color: 0xb89668, roughness: 0.94, flatShading: true });
  const whiteTileMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42 });
  const plasterInteriorMat = new THREE.MeshStandardMaterial({ color: 0xead8bc, roughness: 0.86 });
  const shutterRibMat = new THREE.MeshStandardMaterial({
    map: lib.classic.metalAlbedo,
    color: 0x3b4452,
    roughness: 0.62,
    metalness: 0.48,
  });
  const glassShowcaseMat = new THREE.MeshStandardMaterial({
    color: 0xbfe7ff,
    roughness: 0.14,
    metalness: 0.25,
    transparent: true,
    opacity: 0.52,
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    map: lib.classic.metalAlbedo,
    color: 0xdbe3ec,
    roughness: 0.28,
    metalness: 0.82,
  });
  const awningAltMats = [
    new THREE.MeshStandardMaterial({ map: lib.stripedAwningRed, roughness: 0.84 }),
    new THREE.MeshStandardMaterial({ map: lib.stripedAwningTeal, roughness: 0.84 }),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.84 }),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.84 }),
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.84 }),
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.84 }),
  ];

  // World-proportional repeating Cairo Cobblestone & Sidewalk Tile textures (ZERO stretched plank UV!)
  const makeTiledPaverMat = (
    repeatX: number,
    repeatY: number,
    tintHex: number,
    roughness: number,
  ): THREE.MeshStandardMaterial => {
    const tex = lib.sidewalkTiles.clone();
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: tex, color: tintHex, roughness });
  };

  // Classic Egyptian alternating white & charcoal curb stone texture
  const curbCanvas = document.createElement('canvas');
  curbCanvas.width = 128;
  curbCanvas.height = 32;
  const curbCtx = curbCanvas.getContext('2d');
  if (curbCtx) {
    curbCtx.fillStyle = '#f1eadc';
    curbCtx.fillRect(0, 0, 64, 32);
    curbCtx.fillStyle = '#2d3138';
    curbCtx.fillRect(64, 0, 64, 32);
    curbCtx.fillStyle = 'rgba(0,0,0,0.12)';
    curbCtx.fillRect(0, 26, 128, 6);
  }
  const curbTex = new THREE.CanvasTexture(curbCanvas);
  curbTex.colorSpace = THREE.SRGBColorSpace;
  curbTex.wrapS = THREE.RepeatWrapping;
  curbTex.wrapT = THREE.RepeatWrapping;
  curbTex.repeat.set(42, 1);
  const cairoCurbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.85 });

  // Clean architectural Cairo travertine/stucco ground-floor shopfront pier materials (no squished apartment windows!)
  const groundPierMats = [
    new THREE.MeshStandardMaterial({ color: 0xd9c2a3, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0xc9a986, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0xd5b393, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0xc7baa2, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0xd8c7ae, roughness: 0.88 }),
  ];

  // Continuous Paved Main Market Street (x ∈ [-41.5, +41.5], z ∈ [-4.9, +4.9]):
  // 5.6m square-tiled pedestrian cobble alley in center + 2.1m raised sidewalks + Cairo curb stones!
  const marketCenterMat = makeTiledPaverMat(34, 2.4, 0xc7ae8b, 0.9);
  const marketStripWalkMat = makeTiledPaverMat(34, 1.0, 0xead8bc, 0.84);
  const marketCenterPave = new THREE.Mesh(new THREE.BoxGeometry(83.0, 0.12, 5.6), marketCenterMat);
  marketCenterPave.position.set(0, 0.06, 0);
  marketCenterPave.receiveShadow = true;
  const marketNorthWalk = new THREE.Mesh(new THREE.BoxGeometry(83.0, 0.16, 2.1), marketStripWalkMat);
  marketNorthWalk.position.set(0, 0.08, -3.85);
  marketNorthWalk.receiveShadow = true;
  const marketSouthWalk = new THREE.Mesh(new THREE.BoxGeometry(83.0, 0.16, 2.1), marketStripWalkMat);
  marketSouthWalk.position.set(0, 0.08, 3.85);
  marketSouthWalk.receiveShadow = true;
  // Crisp Cairo painted curb strips along sidewalk edges (leaving side-alley intersections clean)
  const curbN = new THREE.Mesh(new THREE.BoxGeometry(83.0, 0.17, 0.16), cairoCurbMat);
  curbN.position.set(0, 0.085, -2.82);
  const curbS = new THREE.Mesh(new THREE.BoxGeometry(83.0, 0.17, 0.16), cairoCurbMat);
  curbS.position.set(0, 0.085, 2.82);
  centralGroup.add(marketCenterPave, marketNorthWalk, marketSouthWalk, curbN, curbS);

  // Interconnected 6.4m-wide Walkable Side Alleys ("حواري متفرعة") with proportional cobble UVs!
  const addAlleyPave = (minX: number, maxX: number, minZ: number, maxZ: number) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const mat = makeTiledPaverMat(Math.max(2, Math.round(w / 2.4)), Math.max(2, Math.round(d / 2.4)), 0xc2aa88, 0.9);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), mat);
    slab.position.set((minX + maxX) / 2, 0.06, (minZ + maxZ) / 2);
    slab.receiveShadow = true;
    centralGroup.add(slab);
  };
  // North-South Side Alleys (x ∈ [-24.2, -17.8] & x ∈ [17.8, 24.2])
  addAlleyPave(-24.2, -17.8, -46.5, 39.5);
  addAlleyPave(17.8, 24.2, -46.5, 39.5);
  // East-West Cross Alleys (z ∈ [-25.0, -18.5] & z ∈ [18.5, 25.0])
  addAlleyPave(-41.5, 41.5, 18.5, 25.0);
  addAlleyPave(-41.5, 17.8, -25.0, -18.5);

  // Helper: Egyptian Hanging Lantern (فانوس)
  const createHangingFanous = (): THREE.Group => {
    const fg = new THREE.Group();
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 5), darkMetalMat);
    chain.position.y = 0.26;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.1, 6), marketBrassMat);
    cap.position.y = 0.14;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.19, 6), marketLanternGlowMat);
    core.position.y = 0.01;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.05, 6), marketBrassMat);
    base.position.y = -0.1;
    fg.add(chain, cap, core, base);
    return fg;
  };

  // InstancedMesh collectors for wall-to-wall bunting pennants & warm Edison bulbs (2 draw calls total!)
  const edisonBulbPositions: [number, number, number][] = [];
  const buntingPennantTransforms: { pos: THREE.Vector3; yaw: number; color: number }[] = [];

  // Reusable helper: Wall-to-Wall Overhead Catenary Bunting & Glowing Warm Edison Bulbs (ZERO floating strings!)
  const addWallToWallBuntingSpan = (
    parent: THREE.Group,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    height = 5.05,
    sag = 0.56,
  ) => {
    // Physical iron anchor brackets bolted cleanly into the opposing building walls
    const bracketGeo = new THREE.BoxGeometry(0.14, 0.18, 0.24);
    for (const [bx, bz] of [
      [x1, z1],
      [x2, z2],
    ] as [number, number][]) {
      const br = new THREE.Mesh(bracketGeo, darkMetalMat);
      br.position.set(bx, height, bz);
      parent.add(br);
    }

    const ctrlPts: THREE.Vector3[] = [];
    const segs = 10;
    for (let i = 0; i <= segs; i += 1) {
      const t = i / segs;
      ctrlPts.push(
        new THREE.Vector3(
          x1 + (x2 - x1) * t,
          height - Math.sin(t * Math.PI) * sag,
          z1 + (z2 - z1) * t,
        ),
      );
    }
    const curve = new THREE.CatmullRomCurve3(ctrlPts);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.022, 5, false), marketCableMat);
    parent.add(cable);

    const spanLen = Math.hypot(x2 - x1, z2 - z1);
    const count = Math.max(8, Math.min(18, Math.floor(spanLen / 0.85)));
    const flagPalette = [0xdc2626, 0xfacc15, 0x16a34a, 0x2563eb, 0xf97316, 0xfef3c7];
    const spanYaw = Math.atan2(x2 - x1, z2 - z1);

    for (let i = 1; i < count; i += 1) {
      const t = i / count;
      const pt = curve.getPoint(t);
      buntingPennantTransforms.push({
        pos: new THREE.Vector3(pt.x, pt.y - 0.14, pt.z),
        yaw: spanYaw,
        color: flagPalette[i % flagPalette.length],
      });
      if (i % 2 === 1) {
        edisonBulbPositions.push([pt.x, pt.y - 0.08, pt.z]);
      }
    }
  };

  // =========================================================================
  // REAL BUILT-IN GROUND-FLOOR SHOP BUILDER (CARVED INSIDE CAIRO APARTMENTS!)
  // =========================================================================
  type BuiltInShopKind =
    | 'closed'
    | 'butcher'
    | 'equipment'
    | 'broker'
    | 'supermarket'
    | 'spices'
    | 'bakery'
    | 'clothes'
    | 'qahwa'
    | 'tier2_slot';

  interface RecessedShopSpec {
    xCenter: number;
    width: number;
    height: number;
    depth?: number;
    facadeZ: number;
    /** +1 if shop opens South (+Z, North side of Market Street); -1 if shop opens North (-Z, South side) */
    facingSign: 1 | -1;
    matIdx: number;
    kind: BuiltInShopKind;
    interactiveId?: string;
    title?: string;
    subtitle?: string;
    signBg?: string;
    awningIdx?: number;
    keeperShirt?: number;
  }

  let tier2ShutterVisual: THREE.Object3D | null = null;
  let tier2OpenShopVisual: THREE.Group | null = null;
  let tier2ShutterCollider: AABB | null = null;
  let tier2ShutterColliderAdded = false;

  const buildCairoBuildingWithGroundShop = (spec: RecessedShopSpec) => {
    const depth = spec.depth ?? 8.8;
    const groundH = 3.25;
    const upperH = Math.max(6.2, spec.height - groundH);
    const fDir = spec.facingSign; // +1 faces +Z, -1 faces -Z
    const facadeMat = facadeMats[spec.matIdx % facadeMats.length];

    const g = new THREE.Group();
    // Place group origin directly on the outer street facade center at ground level (y = 0)
    // Local +Z always points OUT into the street; local -Z points DEEP into the building!
    g.position.set(spec.xCenter, 0, spec.facadeZ);
    g.rotation.y = fDir === 1 ? 0 : Math.PI;

    // Helper converting a local AABB (lx1..lx2, lz1..lz2) to world-space AABB
    const pushLocalCollider = (lx1: number, lx2: number, lz1: number, lz2: number, label: string) => {
      const wx1 = fDir === 1 ? spec.xCenter + lx1 : spec.xCenter - lx2;
      const wx2 = fDir === 1 ? spec.xCenter + lx2 : spec.xCenter - lx1;
      const wz1 = fDir === 1 ? spec.facadeZ + lz1 : spec.facadeZ - lz2;
      const wz2 = fDir === 1 ? spec.facadeZ + lz2 : spec.facadeZ - lz1;
      colliders.push({
        minX: Math.min(wx1, wx2),
        maxX: Math.max(wx1, wx2),
        minZ: Math.min(wz1, wz2),
        maxZ: Math.max(wz1, wz2),
        label,
      });
    };

    // 1. Upper Multi-Story Cairo Apartment Block (y = 3.25m .. spec.height)
    const upperBody = new THREE.Mesh(new THREE.BoxGeometry(spec.width, upperH, depth), facadeMat);
    upperBody.position.set(0, groundH + upperH / 2, -depth / 2);
    g.add(upperBody);

    // Rooftop parapet cornice ledge
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(spec.width + 0.22, 0.34, depth + 0.22), trimMat);
    cornice.position.set(0, spec.height + 0.15, -depth / 2);
    g.add(cornice);

    // Authentic Street-Facing Cairo Balconies & AC Units on upper stories (always cleanly above ground signboard!)
    const upperFloors = Math.min(3, Math.max(1, Math.floor((spec.height - SHOP_BALCONY_MIN_Y) / 3.0) + 1));
    for (let fl = 0; fl < upperFloors; fl += 1) {
      const fy = SHOP_BALCONY_MIN_Y + fl * 3.05;
      if (fy + 0.9 > spec.height) break;
      const balW = Math.min(spec.width * 0.56, 3.3);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(balW, 0.14, 0.72), trimMat);
      slab.position.set(0, fy, 0.36);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(balW, 0.76, 0.08), balconyRailMat);
      rail.position.set(0, fy + 0.42, 0.68);
      g.add(slab, rail);
      if (fl === 0 && spec.width >= 5.6) {
        const ac = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.34), acUnitMat);
        ac.position.set(spec.width * 0.34, fy + 0.3, 0.17);
        g.add(ac);
      }
    }

    // 2. Ground Floor Architecture (y = 0 .. 3.25m) with clean stone/plaster shopfront piers & cornice belt!
    const groundPierMat = groundPierMats[spec.matIdx % groundPierMats.length];
    const beltMolding = new THREE.Mesh(new THREE.BoxGeometry(spec.width + 0.14, 0.16, 0.2), trimMat);
    beltMolding.position.set(0, groundH, 0.04);
    g.add(beltMolding);

    if (spec.kind === 'closed') {
      // Solid ground floor stone/stucco + realistic closed ribbed metal rolling shutter + warm brass wall sconce
      const gfSolid = new THREE.Mesh(new THREE.BoxGeometry(spec.width, groundH, depth), groundPierMat);
      gfSolid.position.set(0, groundH / 2, -depth / 2);
      g.add(gfSolid);

      const shutterW = Math.min(spec.width - 1.2, 4.4);
      const shutter = new THREE.Mesh(new THREE.BoxGeometry(shutterW, 2.65, 0.12), shutterRibMat);
      shutter.position.set(0, 1.46, 0.02);
      const shutterBox = new THREE.Mesh(new THREE.BoxGeometry(shutterW + 0.18, 0.34, 0.24), darkMetalMat);
      shutterBox.position.set(0, 2.92, 0.08);
      // Warm brass Cairo wall sconce (especially atmospheric directly behind Uncle Ahmed's Cart!)
      const sconceBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.14), marketBrassMat);
      sconceBack.position.set(spec.width * 0.36, 2.48, 0.08);
      const sconceBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), lampGlowMat);
      sconceBulb.position.set(spec.width * 0.36, 2.46, 0.2);
      g.add(shutter, shutterBox, sconceBack, sconceBulb);

      pushLocalCollider(-spec.width / 2, spec.width / 2, -depth, 0.0, `market_closed_bldg_${spec.xCenter}`);
      centralGroup.add(g);
      return;
    }

    // OPEN RECESSED GROUND-FLOOR SHOP ROOM (~4.4m wide × 3.2m deep × 3.25m tall) carved directly into building!
    const roomW = Math.min(spec.width - 1.0, spec.kind === 'tier2_slot' ? 5.8 : 4.5);
    const roomD = 3.25;
    const pierW = (spec.width - roomW) / 2;

    // Clean Structural Left & Right Stone Masonry Piers + Solid Rear Building Core (ZERO squished windows!)
    const pierL = new THREE.Mesh(new THREE.BoxGeometry(pierW, groundH, depth), groundPierMat);
    pierL.position.set(-roomW / 2 - pierW / 2, groundH / 2, -depth / 2);
    const pierR = new THREE.Mesh(new THREE.BoxGeometry(pierW, groundH, depth), groundPierMat);
    pierR.position.set(roomW / 2 + pierW / 2, groundH / 2, -depth / 2);
    // Stone plinth bases at bottom of shopfront columns for architectural grounding
    const plinthL = new THREE.Mesh(new THREE.BoxGeometry(pierW + 0.08, 0.36, 0.24), trimMat);
    plinthL.position.set(-roomW / 2 - pierW / 2, 0.24, 0.04);
    const plinthR = new THREE.Mesh(new THREE.BoxGeometry(pierW + 0.08, 0.36, 0.24), trimMat);
    plinthR.position.set(roomW / 2 + pierW / 2, 0.24, 0.04);
    const rearCoreD = Math.max(1.5, depth - roomD);
    const rearCore = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.04, groundH, rearCoreD), groundPierMat);
    rearCore.position.set(0, groundH / 2, -roomD - rearCoreD / 2);
    g.add(pierL, pierR, plinthL, plinthR, rearCore);

    // Exact Structural Pier & Back-Wall Colliders (leaving the recessed room cleanly walkable up to the counter!)
    pushLocalCollider(-spec.width / 2, -roomW / 2, -depth, 0.0, `shop_pier_l_${spec.kind}_${spec.xCenter}`);
    pushLocalCollider(roomW / 2, spec.width / 2, -depth, 0.0, `shop_pier_r_${spec.kind}_${spec.xCenter}`);
    pushLocalCollider(-roomW / 2, roomW / 2, -depth, -roomD, `shop_rear_${spec.kind}_${spec.xCenter}`);

    // Recessed Interior Floor, Walls, Ceiling & Glowing Interior Shop Light
    const wallIntMat =
      spec.kind === 'butcher' || spec.kind === 'equipment' || spec.kind === 'tier2_slot'
        ? whiteTileMat
        : plasterInteriorMat;
    const intFloor = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.14, roomD), marketSidewalkMat);
    intFloor.position.set(0, 0.07, -roomD / 2);
    const intCeil = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.1, roomD), whiteTileMat);
    intCeil.position.set(0, groundH - 0.05, -roomD / 2);
    const intBack = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.04, groundH - 0.14, 0.08), wallIntMat);
    intBack.position.set(0, groundH / 2, -roomD + 0.05);
    const intSideL = new THREE.Mesh(new THREE.BoxGeometry(0.08, groundH - 0.14, roomD), wallIntMat);
    intSideL.position.set(-roomW / 2 + 0.05, groundH / 2, -roomD / 2);
    const intSideR = new THREE.Mesh(new THREE.BoxGeometry(0.08, groundH - 0.14, roomD), wallIntMat);
    intSideR.position.set(roomW / 2 - 0.05, groundH / 2, -roomD / 2);
    const intLightBar = new THREE.Mesh(new THREE.BoxGeometry(roomW * 0.52, 0.08, 0.24), marketLanternGlowMat);
    intLightBar.position.set(0, groundH - 0.14, -roomD * 0.45);
    g.add(intFloor, intCeil, intBack, intSideL, intSideR, intLightBar);

    // Rolled-up Metal Shutter Drum Box above the open entrance
    const shutterDrum = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.16, 0.34, 0.28), darkMetalMat);
    shutterDrum.position.set(0, groundH - 0.18, 0.1);
    g.add(shutterDrum);

    // Special dynamic case: Player's Tier 2 Built-In Restaurant Slot (closed shutter at Tier 0-1, opens at Tier 2!)
    if (spec.kind === 'tier2_slot') {
      const closedShutterGroup = new THREE.Group();
      const closedShutter = new THREE.Mesh(new THREE.BoxGeometry(roomW, 2.95, 0.12), shutterRibMat);
      closedShutter.position.set(0, 1.56, 0.02);
      const forRentSign = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.72, 0.08),
        new THREE.MeshBasicMaterial({
          map: createArabicSignTexture('محل للإيجار 🔑', 'موقع مشروعك القادم • مكتب السمسار', '#1e293b', '#fde047'),
        }),
      );
      forRentSign.position.set(0, 1.85, 0.12);
      closedShutterGroup.add(closedShutter, forRentSign);
      g.add(closedShutterGroup);
      tier2ShutterVisual = closedShutterGroup;

      const t2Open = new THREE.Group();
      const t2Awning = new THREE.Mesh(
        new THREE.BoxGeometry(roomW + 0.44, 0.14, SHOP_AWNING_DEPTH + 0.12),
        new THREE.MeshStandardMaterial({ map: lib.stripedAwningTeal, roughness: 0.82 }),
      );
      t2Awning.position.set(0, SHOP_AWNING_Y + 0.04, SHOP_AWNING_Z + 0.04);
      t2Awning.rotation.x = SHOP_AWNING_PITCH_RAD;
      const t2SignFrame = new THREE.Mesh(
        new THREE.BoxGeometry(roomW - 0.04, SHOP_SIGN_HEIGHT + 0.18, 0.16),
        woodDarkMat,
      );
      t2SignFrame.position.set(0, SHOP_SIGN_Y + 0.04, SHOP_SIGN_Z - 0.03);
      const t2Sign = new THREE.Mesh(
        new THREE.BoxGeometry(roomW - 0.22, SHOP_SIGN_HEIGHT + 0.04, 0.12),
        new THREE.MeshBasicMaterial({
          map: createArabicSignTexture('مطعم ملك الكبدة', 'كبدة • سجق • حواوشي', '#14532d', '#fde047'),
        }),
      );
      t2Sign.position.set(0, SHOP_SIGN_Y + 0.04, SHOP_SIGN_Z + 0.04);
      // Recessed stainless kitchen back counter & glowing menu board inside Tier 2 Shop
      const backPrep = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.4, 0.92, 0.72), stainlessMat);
      backPrep.position.set(0, 0.6, -roomD + 0.48);
      const backMenu = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.9, 0.08),
        new THREE.MeshBasicMaterial({
          map: createArabicSignTexture('منيو المعلم 🔥', 'كبدة إسكندراني • سجق بلدي', '#451a03', '#ffd966'),
        }),
      );
      backMenu.position.set(0, 2.25, -roomD + 0.14);
      t2Open.add(t2Awning, t2SignFrame, t2Sign, backPrep, backMenu);
      t2Open.visible = false;
      g.add(t2Open);
      tier2OpenShopVisual = t2Open;

      tier2ShutterCollider = {
        minX: spec.xCenter - roomW / 2,
        maxX: spec.xCenter + roomW / 2,
        minZ: spec.facadeZ - 0.28,
        maxZ: spec.facadeZ,
        label: 'tier2_closed_shutter',
      };
      colliders.push(tier2ShutterCollider);
      tier2ShutterColliderAdded = true;
      centralGroup.add(g);
      return;
    }

    // Warm Low-Poly Wooden Storefront Frame (left/right jamb posts + header lintel) framing wide unobstructed doorway!
    const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.16, groundH - 0.1, 0.24), marketWoodMat);
    jambL.position.set(-roomW / 2 + 0.04, (groundH - 0.1) / 2, 0.06);
    const jambR = jambL.clone();
    jambR.position.x = roomW / 2 - 0.04;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.22, 0.18, 0.28), marketWoodMat);
    lintel.position.set(0, groundH - 0.06, 0.08);
    g.add(jambL, jambR, lintel);

    // Angled Striped Fabric Awning cleanly below the raised signboard + slim iron support arms (ZERO clipping!)
    const awningW = roomW + 0.28;
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(awningW, 0.13, SHOP_AWNING_DEPTH),
      awningAltMats[(spec.awningIdx ?? 0) % awningAltMats.length],
    );
    awning.position.set(0, SHOP_AWNING_Y, SHOP_AWNING_Z);
    awning.rotation.x = SHOP_AWNING_PITCH_RAD;
    // Front awning valance lip for authentic Egyptian fabric silhouette
    const awningLip = new THREE.Mesh(
      new THREE.BoxGeometry(awningW, 0.16, 0.04),
      awningAltMats[(spec.awningIdx ?? 0) % awningAltMats.length],
    );
    awningLip.position.set(
      0,
      SHOP_AWNING_Y - (SHOP_AWNING_DEPTH / 2) * Math.sin(SHOP_AWNING_PITCH_RAD) - 0.09,
      SHOP_AWNING_Z + (SHOP_AWNING_DEPTH / 2) * Math.cos(SHOP_AWNING_PITCH_RAD),
    );
    // Diagonal metal support brackets anchored cleanly to piers
    for (const sx of [-roomW / 2 + 0.08, roomW / 2 - 0.08]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.96), darkMetalMat);
      arm.position.set(sx, SHOP_AWNING_Y - 0.24, 0.44);
      arm.rotation.x = -0.34;
      g.add(arm);
    }
    g.add(awning, awningLip);

    // Raised & Forward-Mounted Arabic Signboard with Warm Wooden Trim + Instanced Glowing Warm Border Bulbs!
    if (spec.title) {
      const signW = Math.min(roomW + 0.12, 4.35);
      // Mounting brackets connecting sign cleanly to the facade wall behind
      for (const bx of [-signW * 0.36, signW * 0.36]) {
        const mountBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, SHOP_SIGN_Z), darkMetalMat);
        mountBar.position.set(bx, SHOP_SIGN_Y, SHOP_SIGN_Z / 2);
        g.add(mountBar);
      }
      // Warm carved low-poly wooden frame backing
      const signWoodFrame = new THREE.Mesh(
        new THREE.BoxGeometry(signW + 0.18, SHOP_SIGN_HEIGHT + 0.16, 0.14),
        woodDarkMat,
      );
      signWoodFrame.position.set(0, SHOP_SIGN_Y, SHOP_SIGN_Z - 0.04);
      const signGoldTrimTop = new THREE.Mesh(
        new THREE.BoxGeometry(signW + 0.22, 0.06, 0.17),
        marketBrassMat,
      );
      signGoldTrimTop.position.set(0, SHOP_SIGN_Y + SHOP_SIGN_HEIGHT / 2 + 0.08, SHOP_SIGN_Z - 0.02);
      const signGoldTrimBot = signGoldTrimTop.clone();
      signGoldTrimBot.position.y = SHOP_SIGN_Y - SHOP_SIGN_HEIGHT / 2 - 0.08;

      const signMesh = new THREE.Mesh(
        new THREE.BoxGeometry(signW, SHOP_SIGN_HEIGHT, 0.1),
        new THREE.MeshBasicMaterial({
          map: createArabicSignTexture(spec.title, spec.subtitle ?? '', spec.signBg ?? '#5c1912', '#ffd966'),
        }),
      );
      signMesh.position.set(0, SHOP_SIGN_Y, SHOP_SIGN_Z + 0.03);
      g.add(signWoodFrame, signGoldTrimTop, signGoldTrimBot, signMesh);

      // Add glowing warm Edison bulb spheres along top signboard border (batched into single InstancedMesh!)
      const bulbCount = 5;
      for (let b = 0; b < bulbCount; b += 1) {
        const lx = -signW * 0.44 + (b / (bulbCount - 1)) * (signW * 0.88);
        const lz = SHOP_SIGN_Z + 0.1;
        const wx = fDir === 1 ? spec.xCenter + lx : spec.xCenter - lx;
        const wz = fDir === 1 ? spec.facadeZ + lz : spec.facadeZ - lz;
        edisonBulbPositions.push([wx, SHOP_SIGN_Y + SHOP_SIGN_HEIGHT / 2 + 0.07, wz]);
      }
    }

    // Shared flat-shaded low-poly materials for rich multi-part shop interiors (high FPS!)
    const meatRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.52, flatShading: true });
    const sogoqMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.48, flatShading: true });
    const fatCreamMat = new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.72, flatShading: true });
    const chopWoodMat = new THREE.MeshStandardMaterial({ color: 0xc2935e, roughness: 0.84, flatShading: true });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.34, metalness: 0.72, flatShading: true });
    const ovenBrickMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.9, flatShading: true });
    const pitaGoldMat = new THREE.MeshStandardMaterial({ color: 0xe6c387, roughness: 0.86, flatShading: true });
    const finoCrustMat = new THREE.MeshStandardMaterial({ color: 0xd9923b, roughness: 0.78, flatShading: true });
    const flourSackMat = new THREE.MeshStandardMaterial({ color: 0xf5ebd6, roughness: 0.92, flatShading: true });
    const fridgeBodyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.36, metalness: 0.25, flatShading: true });
    const fridgeCoolGlowMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const shishaGlassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity: 0.72,
      flatShading: true,
    });
    const ceramicRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55, flatShading: true });
    const plantGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82, flatShading: true });

    // Rich Recessed Multi-Part Low-Poly Shop Interior Props + Counter + Shopkeeper per Shop Category!
    if (spec.kind === 'butcher') {
      // Red-accent lower tile wainscoting strip along back wall
      const tileBand = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.16, 0.95, 0.04), ceramicRedMat);
      tileBand.position.set(0, 0.62, -roomD + 0.1);
      // Stainless & Glass Chilled Meat Showcase Counter set deep enough for smooth walk-in foyer
      const counterBase = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.72, 0.9, 0.84), stainlessMat);
      counterBase.position.set(-0.22, 0.59, -1.72);
      const glassTop = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.78, 0.54, 0.74), glassShowcaseMat);
      glassTop.position.set(-0.22, 1.3, -1.72);
      const caseLight = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.9, 0.05, 0.08), fridgeCoolGlowMat);
      caseLight.position.set(-0.22, 1.54, -1.72);
      g.add(tileBand, counterBase, glassTop, caseLight);

      // 4 Stainless Meat Platters with sculpted red kebda/steak cuts & marbling inside glass case
      for (let m = 0; m < 4; m += 1) {
        const mx = -1.42 + m * 0.8;
        const tray = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.48), stainlessMat);
        tray.position.set(mx, 1.08, -1.72);
        const cut = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), m === 1 ? sogoqMat : meatRedMat);
        cut.scale.set(1.25, 0.58, 0.92);
        cut.position.set(mx, 1.21, -1.72);
        const fatBit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.12), fatCreamMat);
        fatBit.position.set(mx + 0.06, 1.29, -1.7);
        g.add(tray, cut, fatBit);
      }

      // Authentic Wooden Butcher Chopping Block (قرمة جزارة) with Steel Cleaver stuck into top!
      const blockGroup = new THREE.Group();
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.72, 8), chopWoodMat);
      stump.position.y = 0.36;
      const topRing = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.06, 8), marketWoodMat);
      topRing.position.y = 0.69;
      const cleaverBlade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.22), stainlessMat);
      cleaverBlade.position.set(0.02, 0.79, 0.02);
      cleaverBlade.rotation.z = -0.18;
      const cleaverHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.16, 6), woodDarkMat);
      cleaverHandle.rotation.x = Math.PI / 2;
      cleaverHandle.position.set(0.03, 0.85, 0.18);
      blockGroup.add(stump, topRing, cleaverBlade, cleaverHandle);
      blockGroup.position.set(roomW / 2 - 0.56, 0.14, -1.68);
      g.add(blockGroup);

      // Overhead Steel Meat-Hook Rail with Hanging Marbled Cuts & Coiled Baladi Sogoq Links!
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, roomW - 0.5, 8), darkMetalMat);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0, 2.54, -2.72);
      g.add(rail);
      for (const [idx, hx] of [-1.25, -0.42, 0.42, 1.25].entries()) {
        const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 6), stainlessMat);
        hook.position.set(hx, 2.4, -2.72);
        if (idx % 2 === 1) {
          // Hanging Sogoq sausage garland (links)
          for (let s = 0; s < 4; s += 1) {
            const link = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.11, 4, 6), sogoqMat);
            link.position.set(hx + (s % 2 === 0 ? -0.05 : 0.05), 2.18 - s * 0.15, -2.72);
            link.rotation.z = s % 2 === 0 ? 0.26 : -0.26;
            g.add(link);
          }
        } else {
          const hangMeat = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.34, 4, 7), meatRedMat);
          hangMeat.position.set(hx, 2.04, -2.72);
          const marbling = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.08, 0.21), fatCreamMat);
          marbling.position.set(hx, 2.18, -2.72);
          g.add(hangMeat, marbling);
        }
        g.add(hook);
      }

      // Stacked wooden supply crate tucked against left wall
      const supplyCrate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.46), marketWoodMat);
      supplyCrate.position.set(-roomW / 2 + 0.42, 0.35, -0.78);
      g.add(supplyCrate);

      const butcher = createLowPolyCharacter({
        role: 'shopkeeper',
        shirtColor: spec.keeperShirt ?? 0x991b1b,
        textures: lib,
      });
      butcher.position.set(-0.2, 0.14, -2.46);
      g.add(butcher);
      pushLocalCollider(-(roomW - 0.5) / 2, (roomW - 0.5) / 2, -2.18, -1.24, 'shop_counter_butcher');
    } else if (spec.kind === 'equipment') {
      // Polished Stainless & Dark-Wood Equipment Showroom Counter
      const desk = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.72, 0.94, 0.82), woodDarkMat);
      desk.position.set(0, 0.61, -1.62);
      const deskTop = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.62, 0.08, 0.9), stainlessMat);
      deskTop.position.set(0, 1.1, -1.62);
      // Display mini kebda griddle + stacked copper/brass cooking pots on showcase counter
      const demoGrill = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.54), darkMetalMat);
      demoGrill.position.set(-0.88, 1.21, -1.62);
      const demoRim = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.05, 0.58), stainlessMat);
      demoRim.position.set(-0.88, 1.28, -1.62);
      const demoPot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.32, 8), marketBrassMat);
      demoPot.position.set(0.92, 1.3, -1.62);
      const demoPotLid = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.1, 8), copperMat);
      demoPotLid.position.set(0.92, 1.5, -1.62);

      // Twin Egyptian Cooking Gas Cylinders (أنابيب بوتاجاز — blue + red with brass valves!) tucked by left wall
      const gasBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42, metalness: 0.35, flatShading: true });
      for (const [gx, gz, gMat] of [
        [-roomW / 2 + 0.44, -0.82, gasBlueMat],
        [-roomW / 2 + 0.94, -0.82, ceramicRedMat],
      ] as [number, number, THREE.Material][]) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.66, 8), gMat);
        cyl.position.set(gx, 0.47, gz);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), gMat);
        dome.position.set(gx, 0.8, gz);
        const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.11, 6), marketBrassMat);
        valve.position.set(gx, 0.98, gz);
        g.add(cyl, dome, valve);
      }

      // Back shelving unit + pegboard loaded with stainless trays, copper cookware & hanging spatulas
      const backRack = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.4, 2.38, 0.46), marketWoodMat);
      backRack.position.set(0, 1.33, -2.86);
      g.add(desk, deskTop, demoGrill, demoRim, demoPot, demoPotLid, backRack);
      for (let row = 0; row < 2; row += 1) {
        const sy = 1.24 + row * 0.8;
        for (let col = 0; col < 3; col += 1) {
          const sx = -1.12 + col * 1.12;
          const item =
            (row + col) % 2 === 0
              ? new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.22, 0.42), stainlessMat)
              : new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.3, 8), row === 0 ? marketBrassMat : copperMat);
          item.position.set(sx, sy, -2.55);
          g.add(item);
        }
      }
      const equipKeeper = createLowPolyCharacter({
        role: 'shopkeeper',
        shirtColor: spec.keeperShirt ?? 0x1d4ed8,
        textures: lib,
      });
      equipKeeper.position.set(0, 0.14, -2.36);
      g.add(equipKeeper);
      pushLocalCollider(-(roomW - 0.55) / 2, (roomW - 0.55) / 2, -2.08, -1.16, 'shop_counter_equipment');
    } else if (spec.kind === 'broker') {
      // Real Estate Broker Office: framed glass sidelights (wide open center doorway!), executive desk, lamp, guest chair & potted palm
      const glassPaneL = new THREE.Mesh(new THREE.BoxGeometry(0.78, 2.68, 0.07), glassShowcaseMat);
      glassPaneL.position.set(-roomW / 2 + 0.48, 1.48, -0.14);
      const glassPaneR = glassPaneL.clone();
      glassPaneR.position.x = roomW / 2 - 0.48;
      const desk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.82, 0.9), woodDarkMat);
      desk.position.set(0, 0.55, -1.86);
      const deskInlay = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.06, 0.94), marketWoodMat);
      deskInlay.position.set(0, 0.98, -1.86);
      // Open laptop + glowing screen + warm brass desk lamp + stacked property folders
      const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.3), darkMetalMat);
      laptopBase.position.set(0.48, 1.03, -1.82);
      const laptopScreen = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.28, 0.03), fridgeCoolGlowMat);
      laptopScreen.position.set(0.48, 1.16, -1.96);
      laptopScreen.rotation.x = -0.2;
      const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.06, 0.34, 6), marketBrassMat);
      lampStem.position.set(-0.78, 1.17, -1.9);
      const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.14, 7), marketLanternGlowMat);
      lampShade.position.set(-0.78, 1.36, -1.9);
      const folderStack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.24), ceramicRedMat);
      folderStack.position.set(-0.22, 1.07, -1.78);
      // Potted low-poly indoor plant in right corner
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.34, 7), ovenBrickMat);
      pot.position.set(roomW / 2 - 0.54, 0.31, -2.55);
      for (let lf = 0; lf < 4; lf += 1) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.52, 5), plantGreenMat);
        const a = (lf / 4) * Math.PI * 2 + 0.4;
        frond.position.set(roomW / 2 - 0.54 + Math.cos(a) * 0.14, 0.68, -2.55 + Math.sin(a) * 0.14);
        frond.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
        g.add(frond);
      }
      // 3 Framed property listing boards on recessed back wall
      for (const [bx, colHex, label] of [
        [-1.12, '#1e3a8a', 'شقة شعبية 🏠'],
        [0, '#14532d', 'محل كبدة 🏪'],
        [1.12, '#581c87', 'فيلا الأحلام 🏡'],
      ] as [number, string, string][]) {
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(0.96, 0.74, 0.06),
          new THREE.MeshBasicMaterial({
            map: createArabicSignTexture(label, 'للبيع • كاش وتقسيط', colHex, '#fde047'),
          }),
        );
        board.position.set(bx, 2.08, -roomD + 0.14);
        g.add(board);
      }
      const brokerKeeper = createLowPolyCharacter({
        role: 'shopkeeper',
        shirtColor: spec.keeperShirt ?? 0x6d28d9,
        textures: lib,
      });
      brokerKeeper.position.set(0, 0.14, -2.58);
      g.add(glassPaneL, glassPaneR, desk, deskInlay, laptopBase, laptopScreen, lampStem, lampShade, folderStack, pot, brokerKeeper);
      pushLocalCollider(-1.35, 1.35, -2.34, -1.36, 'shop_counter_broker');
    } else if (spec.kind === 'supermarket') {
      // Built-In Supermarket / Baqala: illuminated chilled drinks fridge + stocked colorful grocery shelves + checkout counter + register!
      const shelfColors = [0xdc2626, 0x2563eb, 0xfacc15, 0x16a34a, 0xf97316, 0x9333ea];
      const shelfMats = shelfColors.map(
        (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.68, flatShading: true }),
      );
      const backShelf = new THREE.Mesh(new THREE.BoxGeometry(roomW - 1.45, 2.38, 0.44), marketWoodMat);
      backShelf.position.set(-0.46, 1.33, -roomD + 0.34);
      const frontCounter = new THREE.Mesh(new THREE.BoxGeometry(roomW - 1.35, 0.88, 0.74), woodWarmMat);
      frontCounter.position.set(-0.36, 0.58, -1.62);
      // Miniature cash register + glass candy jar on front checkout counter
      const regBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.28), darkMetalMat);
      regBase.position.set(0.45, 1.13, -1.62);
      const regScreen = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.04), fridgeCoolGlowMat);
      regScreen.position.set(0.45, 1.28, -1.55);
      const candyJar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 8), glassShowcaseMat);
      candyJar.position.set(-0.78, 1.14, -1.52);
      const candyLid = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 8), ceramicRedMat);
      candyLid.position.set(-0.78, 1.27, -1.52);
      g.add(backShelf, frontCounter, regBase, regScreen, candyJar, candyLid);

      // Glowing Glass-Front Chilled Drinks Refrigerator (ثلاجة مشروبات ساقعة) on right wall!
      const fridgeX = roomW / 2 - 0.54;
      const fridgeBody = new THREE.Mesh(new THREE.BoxGeometry(0.82, 2.15, 0.74), fridgeBodyMat);
      fridgeBody.position.set(fridgeX, 1.21, -2.28);
      const fridgeGlowBack = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.72, 0.04), fridgeCoolGlowMat);
      fridgeGlowBack.position.set(fridgeX, 1.3, -2.56);
      const fridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.78, 0.06), glassShowcaseMat);
      fridgeGlass.position.set(fridgeX, 1.3, -1.9);
      const fridgeHeader = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.78), ceramicRedMat);
      fridgeHeader.position.set(fridgeX, 2.34, -2.28);
      g.add(fridgeBody, fridgeGlowBack, fridgeGlass, fridgeHeader);
      // Rows of colorful cold soda cans & water bottles visible inside glass fridge
      for (let fr = 0; fr < 3; fr += 1) {
        for (let fc = 0; fc < 3; fc += 1) {
          const can = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.055, 0.18, 6),
            shelfMats[(fr + fc) % shelfMats.length],
          );
          can.position.set(fridgeX - 0.18 + fc * 0.18, 0.86 + fr * 0.44, -2.22);
          g.add(can);
        }
      }

      // Stocked colorful grocery boxes & tall cooking-oil bottles along back shelves
      for (let row = 0; row < 3; row += 1) {
        for (let i = 0; i < 5; i += 1) {
          const gx = -1.62 + i * 0.56;
          const itemMesh =
            row === 2
              ? new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.34, 7), shelfMats[(row + i) % shelfMats.length])
              : new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.32, 0.28), shelfMats[(row * 2 + i) % shelfMats.length]);
          itemMesh.position.set(gx, 0.88 + row * 0.64, -roomD + 0.58);
          g.add(itemMesh);
        }
      }
      const grocer = createLowPolyCharacter({
        role: 'shopkeeper',
        shirtColor: spec.keeperShirt ?? 0x0f766e,
        textures: lib,
      });
      grocer.position.set(-0.35, 0.14, -2.38);
      g.add(grocer);
      pushLocalCollider(-(roomW - 0.7) / 2, (roomW - 0.7) / 2, -2.06, -1.2, `shop_counter_super_${spec.xCenter}`);
    } else if (spec.kind === 'spices') {
      // Built-In Egyptian Attara (عطارة أبو الخير / عطارة الحاج): terraced burlap sacks + vibrant conical spice pyramids + brass balance scale + wall jars!
      const spiceColors = [0xfacc15, 0xdc2626, 0x15803d, 0xea580c, 0x92400e, 0xd97706];
      const spiceMats = spiceColors.map(
        (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true }),
      );
      const stepDeck = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.55, 0.78, 0.94), marketWoodMat);
      stepDeck.position.set(0, 0.53, -1.55);
      g.add(stepDeck);
      for (let i = 0; i < 6; i += 1) {
        const sx = -1.52 + i * 0.61;
        const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.38, 7), burlapMat);
        sack.position.set(sx, 1.11, -1.52);
        const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.032, 5, 8), burlapMat);
        cuff.rotation.x = Math.PI / 2;
        cuff.position.set(sx, 1.29, -1.52);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.32, 7), spiceMats[i]);
        cone.position.set(sx, 1.44, -1.52);
        g.add(sack, cuff, cone);
      }

      // Traditional Brass Hanging Balance Scale (ميزان نحاس) perched on counter corner
      const scalePost = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.05, 0.48, 7), marketBrassMat);
      scalePost.position.set(roomW / 2 - 0.62, 1.16, -1.32);
      const scaleBeam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.028, 0.028), marketBrassMat);
      scaleBeam.position.set(roomW / 2 - 0.62, 1.38, -1.32);
      for (const panDx of [-0.18, 0.18]) {
        const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.05, 0.04, 7), marketBrassMat);
        pan.position.set(roomW / 2 - 0.62 + panDx, 1.18, -1.32);
        g.add(pan);
      }
      g.add(scalePost, scaleBeam);

      // Back Wall Apothecary Spice Shelf with Glowing Glass Herb Jars & Brass Caps
      const spiceWallShelf = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.5, 2.2, 0.38), woodDarkMat);
      spiceWallShelf.position.set(0, 1.24, -roomD + 0.28);
      g.add(spiceWallShelf);
      for (let sr = 0; sr < 2; sr += 1) {
        for (let sj = 0; sj < 6; sj += 1) {
          const jx = -1.45 + sj * 0.58;
          const jy = 1.36 + sr * 0.62;
          const jarFill = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.11, 0.26, 7),
            spiceMats[(sr * 3 + sj) % spiceMats.length],
          );
          jarFill.position.set(jx, jy, -roomD + 0.52);
          const jarCap = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 7), marketBrassMat);
          jarCap.position.set(jx, jy + 0.15, -roomD + 0.52);
          g.add(jarFill, jarCap);
        }
      }

      // Hanging brass fanous lanterns inside entrance + friendly Attar shopkeeper
      const fanL = createHangingFanous();
      fanL.position.set(-1.35, 2.72, -0.45);
      const fanR = createHangingFanous();
      fanR.position.set(1.35, 2.72, -0.45);
      const attar = createLowPolyCharacter({
        role: 'shopkeeper',
        shirtColor: spec.keeperShirt ?? 0xb45309,
        textures: lib,
      });
      attar.position.set(0, 0.14, -2.38);
      g.add(fanL, fanR, attar);
      pushLocalCollider(-(roomW - 0.45) / 2, (roomW - 0.45) / 2, -2.06, -1.06, `shop_counter_spices_${spec.xCenter}`);
    } else if (spec.kind === 'bakery') {
      // Built-In Traditional Baladi Bakery (فرن ومخبز بلدي): domed brick oven with glowing fire + chimney + baker's peel (مطرحة) + bread racks + flour sacks!
      const ovenBase = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.15, 0.78), ovenBrickMat);
      ovenBase.position.set(0, 0.71, -roomD + 0.46);
      const ovenDome = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 1.18, 0.92, 8), ovenBrickMat);
      ovenDome.position.set(0, 1.72, -roomD + 0.46);
      const ovenChimney = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.85, 0.54), ovenBrickMat);
      ovenChimney.position.set(0, 2.55, -roomD + 0.42);
      const ovenFire = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 0.64, 0.14),
        new THREE.MeshBasicMaterial({ color: 0xffa726 }),
      );
      ovenFire.position.set(0, 1.16, -roomD + 0.84);
      const ovenEmber = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.24, 0.16),
        new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      );
      ovenEmber.position.set(0, 0.96, -roomD + 0.86);

      // Long Wooden Baker's Peel (مطرحة العيش) leaning beside the oven
      const peelStick = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.75, 6), marketWoodMat);
      peelStick.position.set(1.38, 1.04, -roomD + 0.78);
      peelStick.rotation.z = 0.12;
      const peelPaddle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 8), chopWoodMat);
      peelPaddle.rotation.x = Math.PI / 2;
      peelPaddle.position.set(1.28, 1.92, -roomD + 0.82);

      // Plump Flour Sacks (شوالات دقيق) stacked in left corner
      for (const [fx, fz, fy] of [
        [-roomW / 2 + 0.48, -0.82, 0.42],
        [-roomW / 2 + 0.92, -0.9, 0.38],
      ] as [number, number, number][]) {
        const fSack = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.56, 7), flourSackMat);
        fSack.position.set(fx, fy, fz);
        g.add(fSack);
      }

      // Front Wooden Bread Display Counter loaded with Golden Baladi Pita Stacks & Crusty Fino Loaves!
      const breadCounter = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.75, 0.88, 0.84), marketWoodMat);
      breadCounter.position.set(0, 0.58, -1.58);
      g.add(ovenBase, ovenDome, ovenChimney, ovenFire, ovenEmber, peelStick, peelPaddle, breadCounter);
      for (let b = 0; b < 4; b += 1) {
        const bx = -1.2 + b * 0.8;
        if (b % 2 === 0) {
          for (let k = 0; k < 4; k += 1) {
            const pita = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.055, 8), pitaGoldMat);
            pita.position.set(bx, 1.06 + k * 0.06, -1.56);
            g.add(pita);
          }
        } else {
          // Stacked crusty Egyptian Fino loaves in wooden wicker tray
          for (let f = 0; f < 3; f += 1) {
            const fino = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.34, 4, 6), finoCrustMat);
            fino.rotation.x = Math.PI / 2;
            fino.position.set(bx + (f - 1) * 0.14, 1.11, -1.56);
            g.add(fino);
          }
        }
      }
      const baker = createLowPolyCharacter({
        role: 'shopkeeper',
        shirtColor: spec.keeperShirt ?? 0xf8fafc,
        textures: lib,
      });
      baker.position.set(0, 0.14, -2.28);
      g.add(baker);
      pushLocalCollider(-(roomW - 0.65) / 2, (roomW - 0.65) / 2, -2.04, -1.14, `shop_counter_bakery_${spec.xCenter}`);
    } else if (spec.kind === 'clothes') {
      // Built-In Clothing & Galabiya Shop: sculpted low-poly hanging garments (shoulders + sleeves + torso), folded stacks & upright fabric rolls!
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, roomW - 0.65, 8), stainlessMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0, 2.2, -1.78);
      g.add(rod);
      const garmentColors = [0x1d4ed8, 0xb91c1c, 0x15803d, 0xf59e0b, 0x7c3aed, 0x0f766e];
      for (let c = 0; c < 5; c += 1) {
        const gMat = new THREE.MeshStandardMaterial({ color: garmentColors[c], roughness: 0.86, flatShading: true });
        const gx = -1.28 + c * 0.64;
        const hanger = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.08, 4), marketWoodMat);
        hanger.position.set(gx, 2.1, -1.78);
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 0.96, 6), gMat);
        torso.scale.set(1.15, 1, 0.55);
        torso.position.set(gx, 1.56, -1.78);
        const sleeveL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.12), gMat);
        sleeveL.position.set(gx - 0.22, 1.84, -1.78);
        sleeveL.rotation.z = 0.24;
        const sleeveR = sleeveL.clone();
        sleeveR.position.x = gx + 0.22;
        sleeveR.rotation.z = -0.24;
        g.add(hanger, torso, sleeveL, sleeveR);
      }
      // Folded fabric table + upright rolled colorful textile bolts in corner
      const shelfTable = new THREE.Mesh(new THREE.BoxGeometry(roomW - 1.2, 0.74, 0.72), woodWarmMat);
      shelfTable.position.set(-0.2, 0.51, -2.62);
      g.add(shelfTable);
      for (let r = 0; r < 3; r += 1) {
        const bolt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.86, 7),
          new THREE.MeshStandardMaterial({ color: garmentColors[(r + 2) % garmentColors.length], roughness: 0.84, flatShading: true }),
        );
        bolt.position.set(roomW / 2 - 0.45 - r * 0.22, 0.57, -2.55);
        bolt.rotation.z = (r - 1) * 0.08;
        g.add(bolt);
      }
      pushLocalCollider(-(roomW - 0.8) / 2, (roomW - 0.8) / 2, -2.08, -1.5, `shop_rack_clothes_${spec.xCenter}`);
    } else if (spec.kind === 'qahwa') {
      // Built-In Qahwa Baladi (قهوة بلدي الأصيل): recessed tea station (نصبة الشاي) with brass samovar, copper kettle, tea tray, wall lanterns, Qahwagi NPC + authentic sidewalk tables with shisha & backgammon!
      const teaBar = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.78, 0.94, 0.8), woodDarkMat);
      teaBar.position.set(0, 0.61, -2.05);
      const barTrim = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.7, 0.07, 0.86), marketBrassMat);
      barTrim.position.set(0, 1.1, -2.05);
      // Ornate Brass Samovar / Tea Urn (قدر الشاي النحاس)
      const samovarBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.56, 8), marketBrassMat);
      samovarBase.position.set(-0.74, 1.42, -2.05);
      const samovarCrown = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6), copperMat);
      samovarCrown.position.set(-0.74, 1.72, -2.05);
      const samovarSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 6), marketBrassMat);
      samovarSpout.rotation.x = Math.PI / 2;
      samovarSpout.position.set(-0.74, 1.38, -1.84);
      // Brass Tea Tray with tiny glass tea cups (كوبايات شاي كشري) + copper kettle
      const teaTray = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.03, 10), marketBrassMat);
      teaTray.position.set(0.56, 1.15, -1.96);
      for (const [cx, cz] of [
        [0.48, -1.94],
        [0.64, -1.94],
        [0.56, -2.04],
      ] as [number, number][]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.09, 6), copperMat);
        cup.position.set(cx, 1.21, cz);
        g.add(cup);
      }
      // Framed Cairo vintage poster/menu on back wall + hanging glowing brass fanous
      const qahwaBoard = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.72, 0.06),
        new THREE.MeshBasicMaterial({
          map: createArabicSignTexture('شاي كشري • قهوة مظبوط', 'سحلب • نعناع طازة ☕', '#3b1506', '#ffd966'),
        }),
      );
      qahwaBoard.position.set(0, 2.2, -roomD + 0.14);
      const qahwaLanternL = createHangingFanous();
      qahwaLanternL.position.set(-1.15, 2.72, -0.45);
      const qahwaLanternR = createHangingFanous();
      qahwaLanternR.position.set(1.15, 2.72, -0.45);
      const qahwagi = createLowPolyCharacter({
        role: 'shopkeeper',
        shirtColor: spec.keeperShirt ?? 0x78350f,
        textures: lib,
      });
      qahwagi.position.set(0, 0.14, -2.68);
      g.add(
        teaBar,
        barTrim,
        samovarBase,
        samovarCrown,
        samovarSpout,
        teaTray,
        qahwaBoard,
        qahwaLanternL,
        qahwaLanternR,
        qahwagi,
      );
      pushLocalCollider(-(roomW - 0.7) / 2, (roomW - 0.7) / 2, -2.52, -1.62, `shop_counter_qahwa_${spec.xCenter}`);

      // 2 Authentic Egyptian Café Tables on the Qahwa's sidewalk with Backgammon board, tea cups & classic low-poly Shisha!
      for (const [tIdx, tx] of [-1.42, 1.42].entries()) {
        const tbl = createCafeTableSet(lib);
        tbl.scale.setScalar(0.74);
        tbl.position.set(tx, 0.14, 1.06);
        if (tIdx === 0) {
          // Backgammon board (طاولة) + 2 tea glasses on left table
          const tawla = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.34), marketWoodMat);
          tawla.position.set(0, 0.81, 0);
          tbl.add(tawla);
        } else {
          // Multi-part low-poly Shisha (شيشة بلدي) standing neatly beside right cafe table
          const vase = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 7), shishaGlassMat);
          vase.position.set(0.32, 0.14, 0.24);
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.42, 6), marketBrassMat);
          stem.position.set(0.32, 0.44, 0.24);
          const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 0.09, 6), ovenBrickMat);
          bowl.position.set(0.32, 0.68, 0.24);
          const coal = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.035, 0.045), new THREE.MeshBasicMaterial({ color: 0xff6b2b }));
          coal.position.set(0.32, 0.74, 0.24);
          tbl.add(vase, stem, bowl, coal);
        }
        g.add(tbl);
        pushLocalCollider(tx - 0.42, tx + 0.42, 0.65, 1.46, `qahwa_tbl_${spec.xCenter}_${tx}`);
      }
    }

    centralGroup.add(g);

    // Direct-tap raycast hitbox covering the recessed interactive shop doorway & counter
    if (spec.interactiveId) {
      addTapHitbox(
        spec.interactiveId,
        roomW - 0.2,
        2.7,
        2.8,
        spec.xCenter,
        1.45,
        spec.facadeZ - fDir * 1.1,
      );
    }
  };

  // =========================================================================
  // POPULATE BOTH SIDES OF MARKET STREET ("شارع السوق الشعبي") WITH REAL
  // 3-TO-5-STORY CAIRO APARTMENT BUILDINGS + BUILT-IN GROUND-FLOOR SHOPS!
  // =========================================================================
  const marketBuildings: RecessedShopSpec[] = [
    // --- NORTH SIDE OF MARKET STREET (facade at z = -4.90, opening South +Z) ---
    // West Market Block (x ∈ [-37.6, -24.2])
    {
      xCenter: -34.9,
      width: 5.4,
      height: 12.2,
      facadeZ: MARKET_NORTH_FACADE_Z,
      facingSign: 1,
      matIdx: 0,
      kind: 'supermarket',
      interactiveId: 'shop_supermarket_west',
      title: 'بقالة الحارة',
      subtitle: 'سلع غذائية • مشروبات',
      signBg: '#14532d',
      awningIdx: 2,
    },
    {
      xCenter: -29.3,
      width: 5.8,
      height: 14.0,
      facadeZ: MARKET_NORTH_FACADE_Z,
      facingSign: 1,
      matIdx: 4,
      kind: 'broker',
      interactiveId: 'shop_broker',
      title: 'مكتب السمسار',
      subtitle: 'عقارات • عربيات • مطاعم',
      signBg: '#4c1d95',
      awningIdx: 1,
      keeperShirt: 0x6d28d9,
    },
    // (Walkable West Side Alley x ∈ [-24.2, -17.8])
    // Central Market Block North (x ∈ [-17.8, +17.8])
    {
      xCenter: -14.5,
      width: 6.6,
      height: 11.4,
      facadeZ: MARKET_NORTH_FACADE_Z,
      facingSign: 1,
      matIdx: 1,
      kind: 'bakery',
      interactiveId: 'shop_bakery_north',
      title: 'فرن ومخبز بلدي',
      subtitle: 'عيش سخن • فينو طازج',
      signBg: '#7c2d12',
      awningIdx: 3,
    },
    // Building N2 directly behind UNCLE AHMED'S CART (-7.5, -2.76) -> clean wall + closed shutter + brass lamp!
    {
      xCenter: -7.5,
      width: 7.4,
      height: 14.6,
      facadeZ: MARKET_NORTH_FACADE_Z,
      facingSign: 1,
      matIdx: 0,
      kind: 'closed',
    },
    {
      xCenter: -0.1,
      width: 7.4,
      height: 11.8,
      facadeZ: MARKET_NORTH_FACADE_Z,
      facingSign: 1,
      matIdx: 2,
      kind: 'spices',
      interactiveId: 'shop_spices_north',
      title: 'عطارة الحاج',
      subtitle: 'كركم • كمون • توابل مصرية',
      signBg: '#78350f',
      awningIdx: 0,
    },
    // Building N4 directly behind PLAYER BUSINESS PLOT (+7.5, -2.76) -> shutter opens at Tier 2 into built-in shop!
    {
      xCenter: 7.5,
      width: 7.8,
      height: 15.2,
      facadeZ: MARKET_NORTH_FACADE_Z,
      facingSign: 1,
      matIdx: 3,
      kind: 'tier2_slot',
    },
    {
      xCenter: 14.6,
      width: 6.4,
      height: 10.6,
      facadeZ: MARKET_NORTH_FACADE_Z,
      facingSign: 1,
      matIdx: 4,
      kind: 'clothes',
      title: 'محل ملابس الحارة',
      subtitle: 'جلاليب • قمصان • أقمشة',
      signBg: '#1e3a8a',
      awningIdx: 4,
    },
    // (Walkable East Side Alley x ∈ [17.8, 24.2] leading North to Tier 3 Modern Restaurant!)
    // East Market Block North (x ∈ [24.2, 37.6])
    {
      xCenter: 27.6,
      width: 6.8,
      height: 13.4,
      facadeZ: MARKET_NORTH_FACADE_Z,
      facingSign: 1,
      matIdx: 1,
      kind: 'clothes',
      title: 'أزياء السوق الشعبي',
      subtitle: 'ملابس قطن مصري',
      signBg: '#1e40af',
      awningIdx: 1,
    },
    {
      xCenter: 34.3,
      width: 6.6,
      height: 11.6,
      facadeZ: MARKET_NORTH_FACADE_Z,
      facingSign: 1,
      matIdx: 2,
      kind: 'closed',
    },

    // --- SOUTH SIDE OF MARKET STREET (facade at z = +4.90, opening North -Z, DIRECTLY IN FRONT OF COOK!) ---
    // West Market Block South (x ∈ [-37.6, -24.2])
    {
      xCenter: -34.9,
      width: 5.4,
      height: 11.2,
      facadeZ: MARKET_SOUTH_FACADE_Z,
      facingSign: -1,
      matIdx: 2,
      kind: 'closed',
    },
    {
      xCenter: -29.3,
      width: 5.8,
      height: 14.4,
      facadeZ: MARKET_SOUTH_FACADE_Z,
      facingSign: -1,
      matIdx: 3,
      kind: 'qahwa',
      interactiveId: 'shop_qahwa_west',
      title: 'قهوة بلدي الأصيل',
      subtitle: 'شاي كشري • قهوة مظبوط',
      signBg: '#451a03',
      awningIdx: 5,
    },
    // Central Market Block South (x ∈ [-17.8, +17.8])
    {
      xCenter: -14.7,
      width: 6.2,
      height: 12.6,
      facadeZ: MARKET_SOUTH_FACADE_Z,
      facingSign: -1,
      matIdx: 4,
      kind: 'supermarket',
      interactiveId: 'shop_supermarket_south',
      title: 'سوبر ماركت البركة',
      subtitle: 'بقالة • عصاير • منتجات طازجة',
      signBg: '#166534',
      awningIdx: 2,
    },
    // Directly across from UNCLE AHMED'S CART -> جزارة المعلم (Interactive Butcher Shop)!
    {
      xCenter: -8.5,
      width: 6.2,
      height: 15.0,
      facadeZ: MARKET_SOUTH_FACADE_Z,
      facingSign: -1,
      matIdx: 1,
      kind: 'butcher',
      interactiveId: 'shop_butcher',
      title: 'جزارة المعلم',
      subtitle: 'خامات طازة • كبدة • سجق',
      signBg: '#7f1d1d',
      awningIdx: 0,
      keeperShirt: 0x991b1b,
    },
    {
      xCenter: -2.3,
      width: 6.2,
      height: 10.8,
      facadeZ: MARKET_SOUTH_FACADE_Z,
      facingSign: -1,
      matIdx: 0,
      kind: 'spices',
      interactiveId: 'shop_spices_south',
      title: 'عطارة أبو الخير',
      subtitle: 'توابل • أعشاب • مكسرات',
      signBg: '#713f12',
      awningIdx: 3,
    },
    {
      xCenter: 3.7,
      width: 5.8,
      height: 13.6,
      facadeZ: MARKET_SOUTH_FACADE_Z,
      facingSign: -1,
      matIdx: 2,
      kind: 'bakery',
      interactiveId: 'shop_bakery_south',
      title: 'فرن ومخبز السيدة',
      subtitle: 'عيش بلدي سخن • فطير',
      signBg: '#9a3412',
      awningIdx: 0,
    },
    // Directly across from PLAYER BUSINESS PLOT -> محل المعدات والتطويرات (Interactive Equipment Shop)!
    {
      xCenter: 9.6,
      width: 6.0,
      height: 14.8,
      facadeZ: MARKET_SOUTH_FACADE_Z,
      facingSign: -1,
      matIdx: 3,
      kind: 'equipment',
      interactiveId: 'shop_equipment',
      title: 'محل المعدات والتطويرات',
      subtitle: 'صاج • ترقيات • أجهزة مطبخ',
      signBg: '#1e3a8a',
      awningIdx: 1,
      keeperShirt: 0x1d4ed8,
    },
    {
      xCenter: 15.2,
      width: 5.2,
      height: 11.0,
      facadeZ: MARKET_SOUTH_FACADE_Z,
      facingSign: -1,
      matIdx: 1,
      kind: 'qahwa',
      interactiveId: 'shop_qahwa_east',
      title: 'قهوة المعلم البلدي',
      subtitle: 'قعدة حارة • شاي بالنعناع',
      signBg: '#451a03',
      awningIdx: 5,
    },
    // East Market Block South (x ∈ [24.2, 37.6])
    {
      xCenter: 27.6,
      width: 6.8,
      height: 12.8,
      facadeZ: MARKET_SOUTH_FACADE_Z,
      facingSign: -1,
      matIdx: 0,
      kind: 'supermarket',
      interactiveId: 'shop_supermarket_east',
      title: 'بقالة الخير',
      subtitle: 'كل احتياجات البيت',
      signBg: '#14532d',
      awningIdx: 2,
    },
    {
      xCenter: 34.3,
      width: 6.6,
      height: 11.4,
      facadeZ: MARKET_SOUTH_FACADE_Z,
      facingSign: -1,
      matIdx: 4,
      kind: 'bakery',
      interactiveId: 'shop_bakery_east',
      title: 'مخبوزات وفطير الحارة',
      subtitle: 'فطير مشلتت • عيش فينو',
      signBg: '#7c2d12',
      awningIdx: 3,
    },
  ];

  for (const spec of marketBuildings) {
    buildCairoBuildingWithGroundShop(spec);
  }

  // =========================================================================
  // WALL-BACKED KEBDA CARTS (EXACT 1.45m WORKSPACE TO NORTH BUILDING WALL!)
  // =========================================================================
  // Uncle Ahmed's Cart at (-7.5, -2.76): counter back edge = -3.45 -> 1.45m clear workspace to facade (-4.90)!
  const uncleCartBuilt = createClassicStyleKebdaCart('عربية عم أحمد', 'أصل الكبدة الإسكندراني', lib);
  const uncleCart = uncleCartBuilt.root;
  uncleCart.position.set(CITY_LANDMARKS.uncleAhmedCart.x, 0, CITY_LANDMARKS.uncleAhmedCart.z);
  centralGroup.add(uncleCart);
  colliders.push({
    minX: CITY_LANDMARKS.uncleAhmedCart.x - 1.32,
    maxX: CITY_LANDMARKS.uncleAhmedCart.x + 1.32,
    minZ: CITY_LANDMARKS.uncleAhmedCart.z - 0.62,
    maxZ: CITY_LANDMARKS.uncleAhmedCart.z + 0.66,
    label: 'uncle_ahmed_cart',
  });

  // Uncle Ahmed NPC standing cheerfully beside his cart on the North market sidewalk
  const uncleNpc = createLowPolyCharacter({ role: 'uncle_ahmed', textures: lib });
  uncleNpc.position.set(CITY_LANDMARKS.uncleAhmedNpc.x, 0.14, CITY_LANDMARKS.uncleAhmedNpc.z);
  uncleNpc.rotation.y = 0.55;
  centralGroup.add(uncleNpc);
  addTapHitbox(
    'talk_uncle_ahmed',
    1.4,
    2.1,
    1.4,
    CITY_LANDMARKS.uncleAhmedNpc.x,
    1.14,
    CITY_LANDMARKS.uncleAhmedNpc.z,
  );

  // Subtle reserved spot indicator hidden by default (Building N4 shutter already shows "محل للإيجار 🔑")
  const reservedPlotMarker = new THREE.Group();
  reservedPlotMarker.position.set(
    CITY_LANDMARKS.playerBusinessPlot.x,
    0.16,
    CITY_LANDMARKS.playerBusinessPlot.z,
  );
  centralGroup.add(reservedPlotMarker);

  // Tier 1: Player's Own Small Kebda Cart (backed against Building N4 at x = 7.5, z = -2.76)
  const playerTier1Built = createClassicStyleKebdaCart('عربية المعلم', 'أحلى ساندوتش في مصر', lib);
  const playerTier1Cart = playerTier1Built.root;
  playerTier1Cart.position.set(
    CITY_LANDMARKS.playerBusinessPlot.x,
    0,
    CITY_LANDMARKS.playerBusinessPlot.z,
  );
  playerTier1Cart.visible = false;
  centralGroup.add(playerTier1Cart);

  // Tier 2: Front Stainless Service Counter for the Built-In Ground-Floor Restaurant ("مطعم ملك الكبدة")
  const playerTier2Shop = new THREE.Group();
  const t2CounterBase = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.88, 1.24), woodDarkMat);
  t2CounterBase.position.set(0, 0.52, 0);
  const t2CounterTop = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.08, 1.38), stainlessMat);
  t2CounterTop.position.set(0, 0.94, 0);
  const t2FrontTrim = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.42, 0.08), marketBrassMat);
  t2FrontTrim.position.set(0, 0.56, 0.62);
  playerTier2Shop.add(t2CounterBase, t2CounterTop, t2FrontTrim);
  playerTier2Shop.position.set(
    CITY_LANDMARKS.playerBusinessPlot.x,
    0,
    CITY_LANDMARKS.playerBusinessPlot.z,
  );
  playerTier2Shop.visible = false;
  centralGroup.add(playerTier2Shop);

  // Rival Abu Anas + Hagg Hanafy + Salma (positioned cleanly inside the 9.8m Market Street!)
  const rivalGroup = new THREE.Group();
  const abuAnasNpc = createLowPolyCharacter({ role: 'abu_anas', pointing: true, textures: lib });
  abuAnasNpc.position.set(CITY_LANDMARKS.playerBusinessPlot.x + 2.2, 0.12, 1.8);
  abuAnasNpc.rotation.y = Math.PI;
  const hanafyNpc = createLowPolyCharacter({ role: 'landlord', pointing: true, textures: lib });
  hanafyNpc.position.set(CITY_LANDMARKS.playerBusinessPlot.x - 1.4, 0.12, 1.4);
  hanafyNpc.rotation.y = Math.PI;
  rivalGroup.add(abuAnasNpc, hanafyNpc);
  rivalGroup.visible = false;
  centralGroup.add(rivalGroup);

  const salmaNpc = createLowPolyCharacter({ role: 'salma', textures: lib });
  salmaNpc.position.set(CITY_LANDMARKS.playerBusinessPlot.x - 0.6, 0.12, 1.6);
  salmaNpc.rotation.y = Math.PI;
  salmaNpc.visible = false;
  centralGroup.add(salmaNpc);

  // Chapter 6 Neighborhood Floodlights & Generator (cleanly inside Market Street!)
  const floodlightGroup = new THREE.Group();
  for (const fx of [
    CITY_LANDMARKS.playerBusinessPlot.x - 3.2,
    CITY_LANDMARKS.playerBusinessPlot.x + 3.2,
  ]) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 3.1, 6), darkMetalMat);
    stand.position.set(fx, 1.55, 1.6);
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.42, 0.24),
      new THREE.MeshBasicMaterial({ color: 0xfff5c2 }),
    );
    head.position.set(fx, 3.15, 1.6);
    floodlightGroup.add(stand, head);
  }
  // Glowing emissive warm ground light pool (zero extra PointLight cost!)
  const floodGlowPool = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 16),
    new THREE.MeshBasicMaterial({
      color: 0xffdf8e,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  floodGlowPool.rotation.x = -Math.PI / 2;
  floodGlowPool.position.set(CITY_LANDMARKS.playerBusinessPlot.x, 0.14, 0.2);
  floodlightGroup.add(floodGlowPool);
  floodlightGroup.visible = false;
  centralGroup.add(floodlightGroup);

  // Ornate Egyptian Market Street Entrance Archways framing the West & East entries off Perimeter Avenues!
  const buildMarketEntranceArch = (x: number, z: number, rotY: number, title: string, subtitle: string) => {
    const arch = new THREE.Group();
    arch.position.set(x, 0.12, z);
    arch.rotation.y = rotY;
    const pillarGeo = new THREE.BoxGeometry(0.64, 5.3, 0.64);
    const pillarL = new THREE.Mesh(pillarGeo, facadeMats[0]);
    pillarL.position.set(-4.35, 2.65, 0);
    const pillarR = new THREE.Mesh(pillarGeo, facadeMats[0]);
    pillarR.position.set(4.35, 2.65, 0);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.68, 0.72), marketWoodMat);
    beam.position.set(0, 5.2, 0);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 1.06, 0.18),
      new THREE.MeshBasicMaterial({
        map: createArabicSignTexture(title, subtitle, '#5c1912', '#fde047', '#f59e0b'),
      }),
    );
    signBoard.position.set(0, 5.2, 0.42);
    const signBack = signBoard.clone();
    signBack.rotation.y = Math.PI;
    signBack.position.z = -0.42;
    const fanL = createHangingFanous();
    fanL.position.set(-2.6, 4.5, 0);
    const fanM = createHangingFanous();
    fanM.position.set(0, 4.5, 0);
    const fanR = createHangingFanous();
    fanR.position.set(2.6, 4.5, 0);
    arch.add(pillarL, pillarR, beam, signBoard, signBack, fanL, fanM, fanR);
    centralGroup.add(arch);
    addBox3Collider(colliders, pillarL, 'market_arch_pillar_l', 0.04);
    addBox3Collider(colliders, pillarR, 'market_arch_pillar_r', 0.04);
  };

  buildMarketEntranceArch(-38.6, 0.0, Math.PI / 2, 'شارع السوق الشعبي', 'كبدة عم أحمد • جزارة • عطارة');
  buildMarketEntranceArch(38.6, 0.0, -Math.PI / 2, 'سوق الحارة الكبير', 'أهلاً بك في قلب القاهرة');

  // 12 Wall-to-Wall Overhead Catenary Bunting & Glowing Warm Edison Bulb Spans
  // Physically anchored from North Cairo apartment walls (z = -4.85) straight across to South walls (z = +4.85)!
  const buntingXs = [-35.2, -29.3, -15.2, -10.8, -6.2, -1.6, 3.0, 7.6, 12.2, 16.0, 27.6, 33.8];
  buntingXs.forEach((bx, idx) => {
    const h = idx % 2 === 0 ? 4.85 : 5.3;
    const xEnd = idx % 3 === 1 && bx < 14 ? bx + 2.2 : bx;
    addWallToWallBuntingSpan(centralGroup, bx, MARKET_NORTH_FACADE_Z + 0.05, xEnd, MARKET_SOUTH_FACADE_Z - 0.05, h, 0.56);
  });

  // Batch-render ALL wall-to-wall bunting pennants & glowing Edison bulbs with InstancedMesh (2 draw calls total!)
  const instDummy = new THREE.Object3D();
  const instColor = new THREE.Color();

  if (buntingPennantTransforms.length > 0) {
    const pennantGeo = new THREE.ConeGeometry(0.15, 0.28, 3);
    pennantGeo.rotateX(Math.PI);
    const pennantMesh = new THREE.InstancedMesh(
      pennantGeo,
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
      buntingPennantTransforms.length,
    );
    buntingPennantTransforms.forEach((p, idx) => {
      instDummy.position.copy(p.pos);
      instDummy.rotation.set(0, p.yaw, 0);
      instDummy.scale.set(1, 1, 0.25);
      instDummy.updateMatrix();
      pennantMesh.setMatrixAt(idx, instDummy.matrix);
      instColor.setHex(p.color);
      pennantMesh.setColorAt(idx, instColor);
    });
    pennantMesh.instanceMatrix.needsUpdate = true;
    if (pennantMesh.instanceColor) pennantMesh.instanceColor.needsUpdate = true;
    pennantMesh.frustumCulled = false;
    centralGroup.add(pennantMesh);
  }

  if (edisonBulbPositions.length > 0) {
    const bulbMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.08, 7, 5),
      marketLanternGlowMat,
      edisonBulbPositions.length,
    );
    edisonBulbPositions.forEach(([bx, by, bz], idx) => {
      instDummy.position.set(bx, by, bz);
      instDummy.rotation.set(0, 0, 0);
      instDummy.scale.set(1, 1.25, 1);
      instDummy.updateMatrix();
      bulbMesh.setMatrixAt(idx, instDummy.matrix);
    });
    bulbMesh.instanceMatrix.needsUpdate = true;
    bulbMesh.frustumCulled = false;
    centralGroup.add(bulbMesh);
  }

  // =========================================================================
  // 6. DISTRICT 4: حي السطوح والشقق (RESIDENTIAL QUARTER — NORTH-WEST)
  // =========================================================================
  const residentialGroup = new THREE.Group();
  root.add(residentialGroup);

  const buildHomeFacade = (
    id: string,
    x: number,
    z: number,
    h: number,
    facadeIdx: number,
    title: string,
    subtitle: string,
    bgHex: string,
  ) => {
    const bldg = createDetailedEgyptianBuilding(
      8.4,
      h,
      9.4,
      facadeMats[facadeIdx % facadeMats.length],
      balconyRailMat,
      trimMat,
      acUnitMat,
      isSoftwareGl,
    );
    bldg.position.set(x - 5.2, 0, z);
    bldg.rotation.y = Math.PI / 2;
    residentialGroup.add(bldg);
    addBox3Collider(colliders, bldg, `res_${id}`, 0.04);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.38, 1.35), woodDarkMat);
    door.position.set(x - 0.5, 1.32, z);
    residentialGroup.add(door);

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.78, 4.2),
      new THREE.MeshBasicMaterial({
        map: createArabicSignTexture(title, subtitle, bgHex, '#ffd966'),
      }),
    );
    sign.position.set(x - 0.34, 3.24, z);
    residentialGroup.add(sign);

    addTapHitbox(id, 1.4, 2.6, 2.0, x - 0.3, 1.35, z);
  };

  buildHomeFacade(
    'enter_home_rooftop',
    CITY_LANDMARKS.rooftopDoor.x,
    CITY_LANDMARKS.rooftopDoor.z,
    10.5,
    2,
    'أوضة السطوح',
    'بونص بقشيش +10%',
    '#3b2314',
  );
  buildHomeFacade(
    'enter_home_apartment',
    CITY_LANDMARKS.apartmentDoor.x,
    CITY_LANDMARKS.apartmentDoor.z,
    12.5,
    0,
    'شقة شعبية مريحة',
    'بونص بقشيش +20%',
    '#14532d',
  );

  // =========================================================================
  // 7. DISTRICT 5: حي الكورنيش والأحلام (NORTH-EAST BOULEVARD + TIER 3 + VILLA)
  // =========================================================================
  const upscaleGroup = new THREE.Group();
  root.add(upscaleGroup);

  // Paved Terrace Plaza for Tier 3 Modern Restaurant (x ∈ [14, 34], z ∈ [-42, -24])
  addSidewalk(14, 34, -42, -24);

  // Tier 3 Modern Glass & Marble Restaurant
  const tier3RestaurantGroup = new THREE.Group();
  const r3Base = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 5.4, 7.6),
    new THREE.MeshStandardMaterial({ map: lib.classic.marbleAlbedo, roughness: 0.3 }),
  );
  r3Base.position.y = 2.7;
  const r3Glass = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 3.4, 0.16),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      metalness: 0.65,
    }),
  );
  r3Glass.position.set(0, 2.35, 3.85);
  const r3Sign = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 1.32, 0.2),
    new THREE.MeshBasicMaterial({
      map: createArabicSignTexture('مطعم ملك الكبدة الحديث', 'كبدة • حواوشي • قهوة بلدي ☕', '#0f172a', '#fde047'),
    }),
  );
  r3Sign.position.set(0, 4.86, 4.02);
  tier3RestaurantGroup.add(r3Base, r3Glass, r3Sign);
  tier3RestaurantGroup.position.set(CITY_LANDMARKS.tier3Restaurant.x, 0.14, CITY_LANDMARKS.tier3Restaurant.z - 2.2);
  upscaleGroup.add(tier3RestaurantGroup);
  addBox3Collider(colliders, r3Base, 'tier3_restaurant', 0.06);

  // Dream House Luxury Villa (North of Corniche Boulevard at (66, -66), facing South!)
  const dreamVillaGroup = new THREE.Group();
  const villaWallMat = new THREE.MeshStandardMaterial({ color: 0xf7ecd7, roughness: 0.72 });
  const villaRoofMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 });
  const villaGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.32,
    metalness: 0.72,
  });

  const vBase = new THREE.Mesh(new THREE.BoxGeometry(13.2, 6.2, 10.0), villaWallMat);
  vBase.position.y = 3.1;
  const vUpper = new THREE.Mesh(new THREE.BoxGeometry(9.4, 3.8, 7.6), villaWallMat);
  vUpper.position.set(0, 7.8, -0.4);
  const vRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.3, 4), villaRoofMat);
  vRoof.rotation.y = Math.PI / 4;
  vRoof.position.set(0, 10.7, -0.4);
  const vPorch = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.35, 2.4), villaWallMat);
  vPorch.position.set(0, 3.65, 5.9);
  for (const px of [-2.0, 2.0]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.6, 10), villaWallMat);
    col.position.set(px, 1.8, 6.7);
    dreamVillaGroup.add(col);
  }
  const vDoor = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.0, 0.24), woodDarkMat);
  vDoor.position.set(0, 1.5, 5.05);
  const vSign = new THREE.Mesh(
    new THREE.BoxGeometry(7.0, 1.08, 0.16),
    new THREE.MeshBasicMaterial({
      map: createArabicSignTexture('فيلا بيت الأحلام 🏡', 'قصر ملك الكبدة', '#451a03', '#fde047'),
    }),
  );
  vSign.position.set(0, 5.05, 5.22);
  const vLawn = new THREE.Mesh(
    new THREE.PlaneGeometry(21, 16),
    new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.92 }),
  );
  vLawn.rotation.x = -Math.PI / 2;
  vLawn.position.set(0, 0.05, 1.2);
  dreamVillaGroup.add(vLawn, vBase, vUpper, vRoof, vPorch, vDoor, vSign);

  // Decorative Villa Gate Pillars & Lanterns
  for (const gx of [-3.4, 3.4]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.7, 0.65), villaWallMat);
    post.position.set(gx, 1.35, 8.6);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), villaGoldMat);
    cap.position.set(gx, 2.86, 8.6);
    dreamVillaGroup.add(post, cap);
  }

  // Chapter 7 Wedding Finale Cast & Fireworks Group
  const weddingFinaleGroup = new THREE.Group();
  const finaleSalma = createLowPolyCharacter({ role: 'salma', clapping: true, textures: lib });
  finaleSalma.position.set(1.1, 0, 7.6);
  const finaleUncle = createLowPolyCharacter({ role: 'uncle_ahmed', clapping: true, textures: lib });
  finaleUncle.position.set(-1.3, 0, 7.8);
  const finaleKarim = createLowPolyCharacter({ role: 'benefactor', clapping: true, textures: lib });
  finaleKarim.position.set(2.8, 0, 8.2);
  const weddingCrowdNpcs: THREE.Group[] = [finaleSalma, finaleUncle, finaleKarim];
  weddingFinaleGroup.add(finaleSalma, finaleUncle, finaleKarim);
  for (let i = 0; i < 6; i += 1) {
    const guest = createLowPolyCharacter({
      role: 'pedestrian',
      variantIndex: i + 1,
      clapping: true,
      textures: lib,
    });
    guest.position.set(-5.0 + i * 2.0, 0, 9.6 + (i % 2) * 0.7);
    weddingFinaleGroup.add(guest);
    weddingCrowdNpcs.push(guest);
  }

  interface FireworkBurst {
    group: THREE.Group;
    particles: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[];
    age: number;
    life: number;
  }
  const fireworkBursts: FireworkBurst[] = [];
  const fwColors = [0xfde047, 0xf97316, 0x38bdf8, 0xf43f5e, 0x4ade80];
  const fwGeo = new THREE.OctahedronGeometry(0.18, 0);
  for (let b = 0; b < 3; b += 1) {
    const bg = new THREE.Group();
    const parts: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
    const mat = new THREE.MeshBasicMaterial({ color: fwColors[b % fwColors.length] });
    for (let p = 0; p < 16; p += 1) {
      const m = new THREE.Mesh(fwGeo, mat);
      const a = (p / 16) * Math.PI * 2;
      const el = ((p % 4) - 1.5) * 0.45;
      parts.push({
        mesh: m,
        vx: Math.cos(a) * Math.cos(el) * 6.0,
        vy: Math.sin(el) * 6.0 + 1.4,
        vz: Math.sin(a) * Math.cos(el) * 6.0,
      });
      bg.add(m);
    }
    bg.position.set((b - 1) * 6.5, 14.5 + b * 1.4, -1.5);
    weddingFinaleGroup.add(bg);
    fireworkBursts.push({ group: bg, particles: parts, age: b * 0.7, life: 2.2 });
  }
  weddingFinaleGroup.visible = false;
  dreamVillaGroup.add(weddingFinaleGroup);

  dreamVillaGroup.position.set(CITY_LANDMARKS.dreamVilla.x, 0, CITY_LANDMARKS.dreamVilla.z);
  upscaleGroup.add(dreamVillaGroup);
  addBox3Collider(colliders, vBase, 'dream_villa', 0.08);
  addTapHitbox(
    'enter_home_villa',
    3.2,
    3.4,
    2.4,
    CITY_LANDMARKS.dreamVilla.x,
    1.7,
    CITY_LANDMARKS.dreamVilla.z + 5.6,
  );

  // =========================================================================
  // 8. CITY BLOCK ARCHITECTURE + PERIMETER SKYLINE (ZERO OVERLAP WITH ROADS!)
  // =========================================================================
  const skylineGroup = new THREE.Group();
  root.add(skylineGroup);

  interface BldgSpec {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    matIdx: number;
    rotY?: number;
  }

  const cityBlocks: BldgSpec[] = [
    // Dense Inner Cairo Neighborhood Blocks (framed cleanly by the 6.4m walkable alleys!)
    // South-West Inner Block (z ∈ [25.2, 36.0], x ∈ [-37.6, -24.4])
    { x: -31.0, z: 30.6, w: 12.6, h: 12.2, d: 10.6, matIdx: 0 },
    // South-Central Inner Blocks (z ∈ [25.2, 36.0], x ∈ [-17.6, +17.6])
    { x: -12.0, z: 30.6, w: 10.8, h: 11.5, d: 10.6, matIdx: 1 },
    { x: 0.0, z: 30.6, w: 11.2, h: 14.0, d: 10.6, matIdx: 2 },
    { x: 12.0, z: 30.6, w: 10.8, h: 11.8, d: 10.6, matIdx: 4 },
    // South-East Inner Block (z ∈ [25.2, 36.0], x ∈ [24.4, 37.6])
    { x: 31.0, z: 30.6, w: 12.6, h: 12.6, d: 10.6, matIdx: 3 },
    // North-West Inner Blocks (z ∈ [-43.0, -25.4], x ∈ [-37.6, -24.4])
    { x: -31.0, z: -34.2, w: 12.6, h: 13.0, d: 15.6, matIdx: 2 },
    // North-Central Inner Blocks (z ∈ [-43.0, -25.4], x ∈ [-17.6, +12.4], clear of Tier 3 terrace!)
    { x: -11.4, z: -34.2, w: 11.6, h: 12.4, d: 15.6, matIdx: 3 },
    { x: 3.4, z: -34.2, w: 12.0, h: 14.2, d: 15.6, matIdx: 0 },
    // North-East Infill beside Tier 3 Modern Restaurant (x ∈ [32.4, 38.0] clear of Tier 3 & East Ring!)
    { x: 35.2, z: -33.5, w: 5.6, h: 11.2, d: 13.0, matIdx: 1 },
    // Outer West Skyline (beyond West Ring Ave x = -52.5)
    { x: -62, z: 4, w: 10, h: 12.0, d: 12, matIdx: 3, rotY: Math.PI / 2 },
    { x: -62, z: -48, w: 11, h: 13.5, d: 12, matIdx: 4, rotY: Math.PI / 2 },
    { x: -62, z: 46, w: 11, h: 11.0, d: 12, matIdx: 1, rotY: Math.PI / 2 },
    // Outer East Skyline (beyond East Ring Ave x = +52.5)
    { x: 64, z: 18, w: 11, h: 12.0, d: 14, matIdx: 1, rotY: -Math.PI / 2 },
    { x: 64, z: -16, w: 11, h: 13.2, d: 14, matIdx: 2, rotY: -Math.PI / 2 },
    { x: 64, z: -34, w: 11, h: 12.5, d: 12, matIdx: 0, rotY: -Math.PI / 2 },
    { x: 64, z: 42, w: 11, h: 10.5, d: 12, matIdx: 4, rotY: -Math.PI / 2 },
    // Outer North Skyline (along Corniche North side, clear of Villa at 66,-66)
    { x: -32, z: -67, w: 14, h: 13.0, d: 11, matIdx: 1 },
    { x: -14, z: -67, w: 12, h: 14.5, d: 11, matIdx: 2 },
    { x: 18, z: -67, w: 14, h: 14.0, d: 11, matIdx: 0 },
    { x: 38, z: -67, w: 13, h: 12.5, d: 11, matIdx: 3 },
    // Outer South Skyline (South of South Ring z = 50.5)
    { x: -34, z: 61, w: 14, h: 12.0, d: 11, matIdx: 0 },
    { x: -16, z: 61, w: 12, h: 11.5, d: 11, matIdx: 4 },
    { x: 18, z: 61, w: 14, h: 12.5, d: 11, matIdx: 2 },
    { x: 36, z: 61, w: 12, h: 11.0, d: 11, matIdx: 1 },
  ];

  for (let i = 0; i < cityBlocks.length; i += 1) {
    const b = cityBlocks[i];
    if (doesBoxOverlapClearRoad(b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2, 1.0)) {
      continue;
    }
    const bldg = createDetailedEgyptianBuilding(
      b.w,
      b.h,
      b.d,
      facadeMats[b.matIdx % facadeMats.length],
      balconyRailMat,
      trimMat,
      acUnitMat,
      isSoftwareGl,
    );
    bldg.position.set(b.x, 0, b.z);
    if (b.rotY) bldg.rotation.y = b.rotY;
    skylineGroup.add(bldg);
    addBox3Collider(colliders, bldg, `city_block_${i}`, 0.05);
  }

  // =========================================================================
  // 8B. FULLY ENCLOSED OUTER PERIMETER WALLS, BACKDROP APARTMENTS & ROADBLOCKS
  // =========================================================================
  const perimeterWallMat = new THREE.MeshStandardMaterial({
    map: lib.facades[0],
    color: 0xd4b58f,
    roughness: 0.9,
  });
  const wallCopingMat = new THREE.MeshStandardMaterial({ color: 0xe6d3b3, roughness: 0.85 });

  // Solid brick perimeter walls enclosing all 4 sides at ±82.5m (ZERO open void!)
  const perimeterWallSpecs: [number, number, number, number][] = [
    [0, -82.5, 168, 1.4], // North boundary wall
    [0, 82.5, 168, 1.4], // South boundary wall
    [-82.5, 0, 1.4, 168], // West boundary wall
    [82.5, 0, 1.4, 168], // East boundary wall
  ];
  for (let wIdx = 0; wIdx < perimeterWallSpecs.length; wIdx += 1) {
    const [wx, wz, ww, wd] = perimeterWallSpecs[wIdx];
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ww, 3.8, wd), perimeterWallMat);
    wall.position.set(wx, 1.9, wz);
    const coping = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.2, 0.24, wd + 0.2), wallCopingMat);
    coping.position.set(wx, 3.92, wz);
    skylineGroup.add(wall, coping);
  }

  // Outer skyline backdrop apartments wrapping beyond the boundary walls so horizon always feels like Cairo
  const outerBackdropSpecs: [number, number, number, number, number, number][] = [
    [-90, -56, 12, 16, 22, 0],
    [-90, -24, 12, 14, 20, 2],
    [-90, 14, 12, 15, 20, 1],
    [-90, 52, 12, 13, 22, 3],
    [90, -56, 12, 15, 22, 4],
    [90, -18, 12, 16, 20, 1],
    [90, 22, 12, 14, 22, 0],
    [90, 58, 12, 13, 20, 2],
    [-58, -90, 22, 15, 12, 3],
    [-18, -90, 22, 17, 12, 0],
    [22, -90, 22, 15, 12, 2],
    [60, -90, 22, 14, 12, 4],
    [-58, 90, 22, 14, 12, 1],
    [-18, 90, 22, 15, 12, 3],
    [22, 90, 22, 16, 12, 0],
    [60, 90, 22, 14, 12, 2],
  ];
  for (const [bx, bz, bw, bh, bd, mIdx] of outerBackdropSpecs) {
    const bgBldg = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      facadeMats[mIdx % facadeMats.length],
    );
    bgBldg.position.set(bx, bh / 2, bz);
    skylineGroup.add(bgBldg);
  }

  // Yellow-and-black striped roadblocks (`حواجز مرور`) closing every dead-end avenue cleanly!
  const hazardCanvas = document.createElement('canvas');
  hazardCanvas.width = 256;
  hazardCanvas.height = 64;
  const hCtx = hazardCanvas.getContext('2d');
  if (hCtx) {
    hCtx.fillStyle = '#facc15';
    hCtx.fillRect(0, 0, 256, 64);
    hCtx.fillStyle = '#111827';
    for (let sx = -64; sx < 320; sx += 44) {
      hCtx.beginPath();
      hCtx.moveTo(sx, 0);
      hCtx.lineTo(sx + 22, 0);
      hCtx.lineTo(sx - 2, 64);
      hCtx.lineTo(sx - 24, 64);
      hCtx.closePath();
      hCtx.fill();
    }
  }
  const hazardTex = new THREE.CanvasTexture(hazardCanvas);
  hazardTex.colorSpace = THREE.SRGBColorSpace;
  const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.65 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
  const beaconRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const addRoadblock = (x: number, z: number, spanAlongZ: boolean) => {
    const rb = new THREE.Group();
    const barW = spanAlongZ ? 0.24 : 8.6;
    const barD = spanAlongZ ? 8.6 : 0.24;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(barW, 0.34, barD), hazardMat);
    topBar.position.y = 1.02;
    const lowBar = new THREE.Mesh(new THREE.BoxGeometry(barW, 0.26, barD), hazardMat);
    lowBar.position.y = 0.54;
    rb.add(topBar, lowBar);

    for (const off of [-3.4, 0, 3.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.35, 6), darkMetalMat);
      post.position.set(spanAlongZ ? 0 : off, 0.68, spanAlongZ ? off : 0);
      const redLight = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), beaconRedMat);
      redLight.position.set(spanAlongZ ? 0 : off, 1.42, spanAlongZ ? off : 0);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.58, 8), coneMat);
      cone.position.set(
        spanAlongZ ? (x > 0 ? -0.7 : 0.7) : off * 0.72,
        0.32,
        spanAlongZ ? off * 0.72 : (z > 0 ? -0.7 : 0.7),
      );
      rb.add(post, redLight, cone);
    }

    rb.position.set(x, 0.06, z);
    skylineGroup.add(rb);
    addBox3Collider(colliders, rb, `roadblock_${x}_${z}`, 0.02);
  };

  addRoadblock(-80.2, 0, true);
  addRoadblock(80.2, 0, true);
  addRoadblock(0, -80.2, false);
  addRoadblock(0, 80.2, false);
  addRoadblock(80.2, -52, true);

  // =========================================================================
  // 9. INSTANCED STREETLAMPS + DATE PALM TREES (60 FPS OPTIMIZED)
  // =========================================================================
  const lampCoords: [number, number][] = [
    // Market Street & Alley corner streetlamps (tucked neatly on sidewalk corners!)
    [-24.0, -4.4],
    [-18.0, 4.4],
    [18.0, -4.4],
    [24.0, 4.4],
    [-24.0, 19.2],
    [24.0, 19.2],
    // West Ring Ave (Old Alley + Residential)
    [-53.2, 34],
    [-53.2, 14],
    [-53.2, -8],
    [-53.2, -26],
    [-53.2, -42],
    // East Ring Ave
    [40.4, 30],
    [40.4, 12],
    [40.4, -12],
    [53.4, 30],
    [53.4, 8],
    [53.4, -28],
    // Corniche Boulevard & Villa Approach
    [-26, -58.2],
    [14, -58.2],
    [42, -58.2],
    [58, -58.2],
    [74, -58.2],
    // South Ring Boulevard
    [-24, 51.4],
    [24, 51.4],
  ];

  const poleGeo = new THREE.CylinderGeometry(0.08, 0.11, 5.2, 7);
  const bulbGeo = new THREE.SphereGeometry(0.26, 8, 6);
  const poleInst = new THREE.InstancedMesh(poleGeo, darkMetalMat, lampCoords.length);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, lampGlowMat, lampCoords.length);
  const dummy = new THREE.Object3D();

  lampCoords.forEach(([lx, lz], idx) => {
    dummy.position.set(lx, 2.6, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lx, 5.3, lz);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(idx, dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  root.add(poleInst, bulbInst);

  // Lush Date Palm Trees lining Corniche Boulevard, Perimeter Corners & Dream Villa (ZERO palms inside tight Market walls!)
  const palmCoords: [number, number][] = [
    [-39.6, -7.2],
    [-39.6, 7.2],
    [39.6, -7.2],
    [39.6, 7.2],
    [12, -45.2],
    [22, -45.2],
    [32, -45.2],
    [40, -45.2],
    [56, -59],
    [76, -59],
    [56, -68],
    [76, -68],
    [-34, -45.2],
    [-20, -45.2],
  ];
  for (const [px, pz] of palmCoords) {
    const palm = createDetailedDatePalm(palmTrunkMat, palmFrondMat);
    palm.position.set(px, 0.12, pz);
    palm.rotation.y = (px * 0.7 + pz * 0.4) % (Math.PI * 2);
    root.add(palm);
  }

  // =========================================================================
  // 10. DEADLOCK-FREE ONE-WAY GLB TUK-TUKS + LIVE DYNAMIC COLLIDERS + HEADLIGHTS!
  // =========================================================================
  interface DrivingTukTuk {
    wrapper: THREE.Group;
    rig: TukTukVisualRig;
    laneId: number;
    loop: readonly [number, number][];
    segIdx: number;
    t: number;
    targetSpeed: number;
    curSpeed: number;
    stoppedTime: number;
    escapeTimer: number;
    hornCooldown: number;
    wheelSpin: number;
  }

  const tukTuks: DrivingTukTuk[] = [];
  const dynamicColliders: AABB[] = [];
  let nearestTukTukDist = 999;

  const tukTukShadowGeo = new THREE.CircleGeometry(1.18, 14);
  const tukTukShadowMat = new THREE.MeshBasicMaterial({
    color: 0x090503,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  TUKTUK_ROUTE_SPECS.slice(0, maxTukTuks).forEach((spec, idx) => {
    // Wrap real Classic Mode Tuk-Tuk rig (nose along +X) rotated -PI/2 so wrapper nose faces +Z!
    const wrapper = new THREE.Group();
    const rig = createTukTukRig(1.06);
    rig.root.rotation.y = -Math.PI / 2;
    wrapper.add(rig.root);

    // Ultra-cheap flat contact shadow disc under each Tuk-Tuk (zero shadow-map pass cost!)
    const contactDisc = new THREE.Mesh(tukTukShadowGeo, tukTukShadowMat);
    contactDisc.rotation.x = -Math.PI / 2;
    contactDisc.scale.set(0.88, 1.24, 1);
    contactDisc.position.set(0, -0.02, 0);
    wrapper.add(contactDisc);

    const a = spec.waypoints[spec.initialSegIdx];
    const b = spec.waypoints[(spec.initialSegIdx + 1) % spec.waypoints.length];
    const startX = a[0] + (b[0] - a[0]) * spec.initialT;
    const startZ = a[1] + (b[1] - a[1]) * spec.initialT;
    const startHeading = Math.atan2(b[0] - a[0], b[1] - a[1]);
    wrapper.position.set(startX, 0.06, startZ);
    wrapper.rotation.y = startHeading;
    root.add(wrapper);

    const alongX = Math.abs(Math.sin(startHeading)) > 0.5;
    const halfX = alongX ? 1.48 : 0.92;
    const halfZ = alongX ? 0.92 : 1.48;
    const box: AABB = {
      minX: startX - halfX,
      maxX: startX + halfX,
      minZ: startZ - halfZ,
      maxZ: startZ + halfZ,
      label: `tuktuk_${idx}`,
    };
    dynamicColliders.push(box);

    tukTuks.push({
      wrapper,
      rig,
      laneId: spec.laneId,
      loop: spec.waypoints,
      segIdx: spec.initialSegIdx,
      t: spec.initialT,
      targetSpeed: spec.speed,
      curSpeed: spec.speed,
      stoppedTime: 0,
      escapeTimer: 0,
      hornCooldown: 0,
      wheelSpin: 0,
    });
  });

  // =========================================================================
  // 11. GLOWING GOLDEN QUEST BEACON COLUMN
  // =========================================================================
  const beaconGroup = new THREE.Group();
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xffd966,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beaconBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.78, 16, 12, 1, true), beaconMat);
  beaconBeam.position.y = 8.0;
  const beaconRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.38, 22),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    }),
  );
  beaconRing.rotation.x = -Math.PI / 2;
  beaconRing.position.y = 0.2;
  beaconGroup.add(beaconBeam, beaconRing);
  beaconGroup.visible = false;
  root.add(beaconGroup);
  let activeQuestTarget: { x: number; z: number } | null = null;

  // Dynamic Tier 1 / Tier 2 Plot Colliders (managed cleanly inside colliders array)
  const playerPlotCollider: AABB = {
    minX: CITY_LANDMARKS.playerBusinessPlot.x - 1.32,
    maxX: CITY_LANDMARKS.playerBusinessPlot.x + 1.32,
    minZ: CITY_LANDMARKS.playerBusinessPlot.z - 0.68,
    maxZ: CITY_LANDMARKS.playerBusinessPlot.z + 0.68,
    label: 'player_plot_dynamic',
  };
  let playerPlotColliderAdded = false;

  let activeCutsceneSpeaker: StorySpeakerId | null = null;

  const applyDynamicState = (st: CityDynamicState) => {
    benefactorNpc.visible = st.showBenefactor;
    reservedPlotMarker.visible = st.businessTier === 0;
    playerTier1Cart.visible = st.businessTier === 1;
    playerTier2Shop.visible = st.businessTier === 2;
    if (tier2ShutterVisual) tier2ShutterVisual.visible = st.businessTier !== 2;
    if (tier2OpenShopVisual) tier2OpenShopVisual.visible = st.businessTier === 2;
    if (tier2ShutterCollider) {
      if (st.businessTier === 2 && tier2ShutterColliderAdded) {
        const sIdx = colliders.indexOf(tier2ShutterCollider);
        if (sIdx >= 0) colliders.splice(sIdx, 1);
        tier2ShutterColliderAdded = false;
      } else if (st.businessTier !== 2 && !tier2ShutterColliderAdded) {
        colliders.push(tier2ShutterCollider);
        tier2ShutterColliderAdded = true;
      }
    }
    rivalGroup.visible = st.showRivalChallenge;
    salmaNpc.visible = st.showChapter5Cast;
    floodlightGroup.visible = st.showOutageFloodlights;
    weddingFinaleGroup.visible = st.showWeddingFinale;
    activeCutsceneSpeaker = st.activeCutsceneSpeaker ?? null;

    if (st.businessTier === 1) {
      playerPlotCollider.minX = CITY_LANDMARKS.playerBusinessPlot.x - 1.32;
      playerPlotCollider.maxX = CITY_LANDMARKS.playerBusinessPlot.x + 1.32;
      playerPlotCollider.minZ = CITY_LANDMARKS.playerBusinessPlot.z - 0.62;
      playerPlotCollider.maxZ = CITY_LANDMARKS.playerBusinessPlot.z + 0.66;
      if (!playerPlotColliderAdded) {
        colliders.push(playerPlotCollider);
        playerPlotColliderAdded = true;
      }
    } else if (st.businessTier === 2) {
      // Built-In Ground-Floor Restaurant front service counter collider (leaving recessed kitchen behind 100% walkable!)
      playerPlotCollider.minX = CITY_LANDMARKS.playerBusinessPlot.x - 1.96;
      playerPlotCollider.maxX = CITY_LANDMARKS.playerBusinessPlot.x + 1.96;
      playerPlotCollider.minZ = CITY_LANDMARKS.playerBusinessPlot.z - 0.62;
      playerPlotCollider.maxZ = CITY_LANDMARKS.playerBusinessPlot.z + 0.66;
      if (!playerPlotColliderAdded) {
        colliders.push(playerPlotCollider);
        playerPlotColliderAdded = true;
      }
    } else if (playerPlotColliderAdded) {
      const idx = colliders.indexOf(playerPlotCollider);
      if (idx >= 0) colliders.splice(idx, 1);
      playerPlotColliderAdded = false;
    }

    activeQuestTarget = st.questTarget;
    if (st.questTarget) {
      beaconGroup.position.set(st.questTarget.x, 0, st.questTarget.z);
    } else {
      beaconGroup.visible = false;
    }
  };

  const getInteractables = (st: {
    chapter: number;
    chapter2Slept: boolean;
    chapter3MetUncleAhmed: boolean;
    businessTier: BusinessTier;
    housingTier: HousingTier;
  }): InteractivePoint[] => {
    const pts: InteractivePoint[] = [];

    if (st.housingTier === 0) {
      pts.push({
        id: 'cardboard_bed',
        label: st.chapter === 2 && !st.chapter2Slept ? 'نام على الكرتونة 🛏️' : 'نام لحد الصبح 🛏️',
        position: { x: CITY_LANDMARKS.cardboardBed.x, y: 0.4, z: CITY_LANDMARKS.cardboardBed.z },
        radius: 3.1,
        enabled: true,
      });
    }

    if (st.chapter >= 3 && !st.chapter3MetUncleAhmed) {
      pts.push({
        id: 'talk_uncle_ahmed',
        label: 'كلّم عم أحمد 👋',
        position: { x: CITY_LANDMARKS.uncleAhmedNpc.x, y: 1.4, z: CITY_LANDMARKS.uncleAhmedNpc.z },
        radius: 3.4,
        enabled: true,
      });
    }

    if (st.chapter >= 3 || st.chapter2Slept) {
      pts.push(
        {
          id: 'shop_butcher',
          label: 'ادخل جزارة المعلم 🥩',
          position: { x: CITY_LANDMARKS.butcherShop.x, y: 1.3, z: CITY_LANDMARKS.butcherShop.z },
          radius: 3.6,
          enabled: true,
        },
        {
          id: 'shop_equipment',
          label: 'ادخل محل المعدات 🔧',
          position: { x: CITY_LANDMARKS.equipmentShop.x, y: 1.3, z: CITY_LANDMARKS.equipmentShop.z },
          radius: 3.6,
          enabled: true,
        },
        {
          id: 'shop_broker',
          label: 'ادخل مكتب السمسار 🏠',
          position: { x: CITY_LANDMARKS.brokerShop.x, y: 1.3, z: CITY_LANDMARKS.brokerShop.z },
          radius: 3.6,
          enabled: true,
        },
        // All interactive Market Street neighborhood shops (Bakery, Spices, Supermarket, Qahwa)!
        {
          id: 'shop_bakery_north',
          label: 'ادخل فرن ومخبز بلدي 🥖',
          position: { x: -14.5, y: 1.3, z: MARKET_NORTH_FACADE_Z - 0.5 },
          radius: 3.6,
          enabled: true,
        },
        {
          id: 'shop_bakery_south',
          label: 'ادخل فرن ومخبز السيدة 🥖',
          position: { x: 3.7, y: 1.3, z: MARKET_SOUTH_FACADE_Z + 0.5 },
          radius: 3.6,
          enabled: true,
        },
        {
          id: 'shop_bakery_east',
          label: 'ادخل مخبوزات وفطير الحارة 🥖',
          position: { x: 34.3, y: 1.3, z: MARKET_SOUTH_FACADE_Z + 0.5 },
          radius: 3.6,
          enabled: true,
        },
        {
          id: 'shop_spices_north',
          label: 'ادخل عطارة الحاج 🌶️',
          position: { x: -0.1, y: 1.3, z: MARKET_NORTH_FACADE_Z - 0.5 },
          radius: 3.6,
          enabled: true,
        },
        {
          id: 'shop_spices_south',
          label: 'ادخل عطارة أبو الخير 🌶️',
          position: { x: -2.3, y: 1.3, z: MARKET_SOUTH_FACADE_Z + 0.5 },
          radius: 3.6,
          enabled: true,
        },
        {
          id: 'shop_supermarket_west',
          label: 'ادخل بقالة الحارة 🛒',
          position: { x: -34.9, y: 1.3, z: MARKET_NORTH_FACADE_Z - 0.5 },
          radius: 3.6,
          enabled: true,
        },
        {
          id: 'shop_supermarket_south',
          label: 'ادخل سوبر ماركت البركة 🛒',
          position: { x: -14.7, y: 1.3, z: MARKET_SOUTH_FACADE_Z + 0.5 },
          radius: 3.6,
          enabled: true,
        },
        {
          id: 'shop_supermarket_east',
          label: 'ادخل بقالة الخير 🛒',
          position: { x: 27.6, y: 1.3, z: MARKET_SOUTH_FACADE_Z + 0.5 },
          radius: 3.6,
          enabled: true,
        },
        {
          id: 'shop_qahwa_west',
          label: 'اقعد على قهوة بلدي الأصيل ☕',
          position: { x: -29.3, y: 1.3, z: MARKET_SOUTH_FACADE_Z + 0.4 },
          radius: 3.8,
          enabled: true,
        },
        {
          id: 'shop_qahwa_east',
          label: 'اقعد على قهوة المعلم البلدي ☕',
          position: { x: 15.2, y: 1.3, z: MARKET_SOUTH_FACADE_Z + 0.4 },
          radius: 3.8,
          enabled: true,
        },
      );
    }

    if (st.housingTier >= 1) {
      pts.push({
        id: 'enter_home_rooftop',
        label: 'ادخل أوضة السطوح 🛏️',
        position: { x: CITY_LANDMARKS.rooftopDoor.x, y: 1.3, z: CITY_LANDMARKS.rooftopDoor.z },
        radius: 3.2,
        enabled: true,
      });
    }
    if (st.housingTier >= 2) {
      pts.push({
        id: 'enter_home_apartment',
        label: 'ادخل شقتك الشعبية 🏠',
        position: { x: CITY_LANDMARKS.apartmentDoor.x, y: 1.3, z: CITY_LANDMARKS.apartmentDoor.z },
        radius: 3.2,
        enabled: true,
      });
    }
    if (st.housingTier >= 3) {
      pts.push({
        id: 'enter_home_villa',
        label: 'ادخل فيلا بيت الأحلام 🏡',
        position: {
          x: CITY_LANDMARKS.dreamVilla.x,
          y: 1.4,
          z: CITY_LANDMARKS.dreamVilla.z + 5.6,
        },
        radius: 4.0,
        enabled: true,
      });
    }

    return pts;
  };

  const bounds: AABB = { minX: -79.5, maxX: 79.5, minZ: -79.5, maxZ: 79.5 };

  const update = (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    lighting: DayLightingSample,
    blackoutActive: boolean,
  ) => {
    // 1. Dynamic Skybox Dome + Sun/Moon/Stars/Clouds + Directional/Hemisphere Lights
    skybox.update(dt, elapsed, playerX, playerZ, lighting, blackoutActive);

    if (blackoutActive) {
      sunLight.intensity = 0.08;
      hemiLight.intensity = 0.14;
      lampGlowMat.emissiveIntensity = 0.0;
    } else {
      sunLight.color.setHex(lighting.sunHex);
      sunLight.intensity = lighting.sunIntensity;
      hemiLight.color.setHex(lighting.hemiSkyHex);
      hemiLight.groundColor.setHex(lighting.hemiGroundHex);
      hemiLight.intensity = lighting.hemiIntensity;
      lampGlowMat.emissiveIntensity = lighting.lampEmissiveIntensity;
    }

    const headlightIntensity = blackoutActive ? 0 : lighting.isNight ? 1.0 : lighting.phase === 'sunset' ? 0.55 : 0;

    // 2. Drive Real GLB Tuk-Tuks smoothly on strictly separated one-way clockwise lanes
    //    with same-lane 6.5m spacing (dot > 0.7), 2.5s anti-deadlock failsafe & live dynamic AABBs!
    const trafficStates: TukTukTrafficNeighbor[] = tukTuks.map((tt) => {
      const a0 = tt.loop[tt.segIdx];
      const b0 = tt.loop[(tt.segIdx + 1) % tt.loop.length];
      const dLen = Math.max(0.01, Math.hypot(b0[0] - a0[0], b0[1] - a0[1]));
      return {
        x: tt.wrapper.position.x,
        z: tt.wrapper.position.z,
        fwdX: (b0[0] - a0[0]) / dLen,
        fwdZ: (b0[1] - a0[1]) / dLen,
        laneId: tt.laneId,
      };
    });
    let closestDist = 999;

    for (let i = 0; i < tukTuks.length; i += 1) {
      const tt = tukTuks[i];
      if (tt.hornCooldown > 0) tt.hornCooldown = Math.max(0, tt.hornCooldown - dt);

      const a = tt.loop[tt.segIdx];
      const b = tt.loop[(tt.segIdx + 1) % tt.loop.length];
      const segDx = b[0] - a[0];
      const segDz = b[1] - a[1];
      const segLen = Math.max(0.01, Math.hypot(segDx, segDz));
      const fwdX = segDx / segLen;
      const fwdZ = segDz / segLen;

      // Check player proximity in front of Tuk-Tuk (4.4m stop distance + horn!)
      const pDx = playerX - tt.wrapper.position.x;
      const pDz = playerZ - tt.wrapper.position.z;
      const pDist = Math.hypot(pDx, pDz);
      if (pDist < closestDist) closestDist = pDist;
      const playerAhead = pDist < 4.4 && pDist > 0.01 && (pDx / pDist) * fwdX + (pDz / pDist) * fwdZ > 0.45;

      // Anti-deadlock 2.5s failsafe ensures Tuk-Tuks can NEVER freeze permanently!
      const dl = advanceTukTukDeadlockState(tt.curSpeed, playerAhead, tt.stoppedTime, tt.escapeTimer, dt);
      tt.stoppedTime = dl.stoppedTime;
      tt.escapeTimer = dl.escapeTimer;

      // Check ONLY same-lane Tuk-Tuks strictly ahead (dot > 0.7, dist < 6.5m)
      const others = trafficStates.filter((_pos, idx) => idx !== i);
      const sepFactor = dl.forceMove
        ? 0.8
        : computeTukTukSeparationFactor(
            tt.wrapper.position.x,
            tt.wrapper.position.z,
            fwdX,
            fwdZ,
            others,
            TUKTUK_MIN_SEPARATION_M,
            tt.laneId,
          );

      let desiredSpeed = tt.targetSpeed * sepFactor;
      if (playerAhead) {
        desiredSpeed = 0;
        if (tt.hornCooldown <= 0) {
          tt.hornCooldown = 2.6;
          options.onTukTukHorn?.();
        }
      }

      // Smooth acceleration / braking ramp
      const accelRate = desiredSpeed < tt.curSpeed ? 14.0 : 5.2;
      tt.curSpeed += (desiredSpeed - tt.curSpeed) * Math.min(1, accelRate * dt);
      if (tt.curSpeed < 0.04) tt.curSpeed = 0;

      if (tt.curSpeed > 0.02) {
        tt.t += (tt.curSpeed * dt) / segLen;
        if (tt.t >= 1) {
          tt.t -= 1;
          tt.segIdx = (tt.segIdx + 1) % tt.loop.length;
        }
        tt.wheelSpin += tt.curSpeed * dt * 2.8;
      }

      const curA = tt.loop[tt.segIdx];
      const curB = tt.loop[(tt.segIdx + 1) % tt.loop.length];
      const nx = curA[0] + (curB[0] - curA[0]) * tt.t;
      const nz = curA[1] + (curB[1] - curA[1]) * tt.t;
      const heading = Math.atan2(curB[0] - curA[0], curB[1] - curA[1]);
      const engineVib = tt.curSpeed > 0.1 ? Math.sin(elapsed * 20 + i) * 0.014 : Math.sin(elapsed * 28 + i) * 0.004;

      tt.wrapper.position.set(nx, 0.06 + engineVib, nz);
      tt.wrapper.rotation.y = heading;
      trafficStates[i].x = nx;
      trafficStates[i].z = nz;

      // Update live oriented dynamic collider box so player physically collides & slides around Tuk-Tuk!
      const alongX = Math.abs(Math.sin(heading)) > 0.5;
      const halfX = alongX ? 1.48 : 0.92;
      const halfZ = alongX ? 0.92 : 1.48;
      const box = dynamicColliders[i];
      box.minX = nx - halfX;
      box.maxX = nx + halfX;
      box.minZ = nz - halfZ;
      box.maxZ = nz + halfZ;

      setTukTukHeadlights(tt.rig, headlightIntensity);
    }
    nearestTukTukDist = closestDist;

    // 3. Expressive Story NPC Cutscene Animations + Quest Beacon pulse (auto-hides within 6.5m!)
    animateCharacterRig(
      uncleNpc,
      activeCutsceneSpeaker === 'uncle_ahmed' ? 'warm_talk' : 'idle',
      elapsed,
      0.3,
      0.12,
    );
    if (benefactorNpc.visible) {
      animateCharacterRig(
        benefactorNpc,
        activeCutsceneSpeaker === 'benefactor' ? 'warm_talk' : 'idle',
        elapsed,
        1.1,
        0.14,
      );
    }
    if (rivalGroup.visible) {
      animateCharacterRig(
        abuAnasNpc,
        activeCutsceneSpeaker === 'abu_anas' ? 'angry_rant' : 'idle',
        elapsed,
        0.6,
        0.12,
      );
      animateCharacterRig(
        hanafyNpc,
        activeCutsceneSpeaker === 'landlord' ? 'angry_rant' : 'idle',
        elapsed,
        1.9,
        0.12,
      );
    }
    if (salmaNpc.visible) {
      animateCharacterRig(
        salmaNpc,
        activeCutsceneSpeaker === 'salma' ? 'warm_talk' : 'idle',
        elapsed,
        2.4,
        0.12,
      );
    }

    if (activeQuestTarget) {
      const distToQuest = Math.hypot(playerX - activeQuestTarget.x, playerZ - activeQuestTarget.z);
      if (distToQuest < 6.5) {
        beaconGroup.visible = false;
      } else {
        beaconGroup.visible = true;
        const fade = Math.min(1, (distToQuest - 6.5) / 4.5);
        const pulse = 1 + Math.sin(elapsed * 4.0) * 0.14;
        beaconRing.scale.set(pulse, pulse, 1);
        beaconMat.opacity = (0.25 + Math.sin(elapsed * 3.0) * 0.1) * fade;
      }
    } else {
      beaconGroup.visible = false;
    }

    // 4. Chapter 7 Wedding Fireworks + Celebratory Clapping Crowd Animation
    if (weddingFinaleGroup.visible) {
      for (let i = 0; i < weddingCrowdNpcs.length; i += 1) {
        animateCharacterRig(weddingCrowdNpcs[i], 'clapping_cheer', elapsed, i * 0.45, 0);
      }
      for (let i = 0; i < fireworkBursts.length; i += 1) {
        const fw = fireworkBursts[i];
        fw.age += dt;
        if (fw.age >= fw.life) {
          fw.age = 0;
          options.onFireworkBurst?.();
        }
        const pNorm = fw.age / fw.life;
        for (let k = 0; k < fw.particles.length; k += 1) {
          const part = fw.particles[k];
          part.mesh.position.set(
            part.vx * pNorm,
            part.vy * pNorm - 2.6 * pNorm * pNorm,
            part.vz * pNorm,
          );
          const sc = Math.max(0.05, 1.15 - pNorm);
          part.mesh.scale.setScalar(sc);
        }
      }
    }
  };

  return {
    root,
    colliders,
    dynamicColliders,
    bounds,
    tapTargets,
    getNearestTukTukDistance: () => nearestTukTukDist,
    getTukTukStates: () =>
      tukTuks.map((tt) => ({
        x: tt.wrapper.position.x,
        z: tt.wrapper.position.z,
        speed: tt.curSpeed,
      })),
    applyDynamicState,
    getInteractables,
    update,
    dispose: () => {
      disposeObject3D(root);
      lib.dispose();
    },
  };
}
