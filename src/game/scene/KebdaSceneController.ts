import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from '../audio';
import { assetPreloader, AssetPreloadProgress } from '../assetPreloader';
import { DEFAULT_COMMUNITY_TOGGLES } from '../community';
import {
  acceptDeliveryOrder,
  advanceChiliShake,
  advanceRaidCover,
  advanceSeasoningShake,
  advanceTahinaDraw,
  applyCommunityTestScenario,
  brewEgyptianCoffee,
  cancelToppingHold,
  CommunityTestScenario,
  createDaySummary,
  createGameState,
  cycleRadioStation,
  feedStrayDogs,
  finishEndlessShift,
  flickNightLightSwitch,
  flickPepsiCap,
  flipHawawshi,
  grabBread,
  grabCoolerDrink,
  handoffDeliveryOrder,
  hasAnySizzlingSlot,
  isCoffeeDrink,
  isSandwichReadyToServe,
  isSlotBurnWarning,
  isStationAllowedDuringTutorial,
  MENU_CONFIG,
  packDeliveryItem,
  payTaxCollector,
  pickUpSlicedHawawshi,
  POUR_GREEN_MIN,
  releaseDrinkPour,
  sealDeliveryBag,
  serveCustomer,
  skipTutorial,
  sliceHawawshi,
  startDrinkPour,
  startSeasoningShake,
  stepDrinkPour,
  stepGameSimulation,
  stirGriddleSlot,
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
  TUTORIAL_STEP_META,
  useAzizaStick,
  usePyrosolSpray,
} from '../rules';
import {
  BreadType,
  CommunityFeatureToggles,
  GameEvent,
  GameState,
  MenuItemId,
  PlayerProgress,
  RadioStation,
  StationAnchors,
  StationId,
  VenueTier,
  WeatherType,
} from '../types';
import { setGameWeather, WEATHER_CONFIG } from '../weather';
import {
  buildCustomerMesh,
  buildDynamicCounter,
  buildFirstPersonHands,
  COUNTER_Y,
  CounterFeatures,
  CounterRig,
  CustomerRig,
  FirstPersonHandsRig,
} from './meshes';
import {
  buildRivalCartRig,
  buildSilentHustlerRig,
  buildStrayDogRig,
  buildTaxCollectorAdamRig,
  buildThrownAzizaMesh,
  RivalCartRig,
  SilentHustlerRig,
  StrayDogRig,
  TaxCollectorAdamRig,
} from './communityProps';
import { buildBuzzingFlyRig, BuzzingFlyRig } from './stations';
import { ParticlePool } from './particles';
import { getRendererPerformanceProfile, GraphicsQuality } from '../settings';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { FINO_CAVITY_FILLING_OFFSET, loadNormalizedFinoGLB } from './finoLoader';
import { loadNormalizedEgyptianStreetGLB } from './streetLoader';
import { loadNormalizedTukTukGLB } from './tuktukLoader';
import { buildVenueEnvironment, VenueEnvironmentRig } from './venues';
import { WeatherEffectsRig } from './weatherEffects';
import {
  computeCameraRigSolution,
  mapClientToStageNdc,
  mapScreenDeltaToStageDelta,
} from '../viewport';

export interface SceneCallbacks {
  onStateChange: (snapshot: GameState) => void;
  onEvents: (events: GameEvent[]) => void;
  onAnchorsUpdate: (anchors: StationAnchors) => void;
  onDangerFlashChange?: (opacity: number) => void;
  onOpenReviews?: () => void;
  onLowFpsDetected?: () => void;
}

interface HandAction {
  kind:
    | 'idle'
    | 'grab_bread'
    | 'scoop'
    | 'stir'
    | 'veggie'
    | 'drop_raw'
    | 'spices'
    | 'pickle_open'
    | 'pickle_scoop'
    | 'pickle_tie'
    | 'serve'
    | 'serve_pickles'
    | 'discard'
    | 'knife_slice'
    | 'swat_fly'
    | 'spray_pyrosol'
    | 'cap_flick';
  timer: number;
  duration: number;
  targetPos?: THREE.Vector3;
  item?: MenuItemId;
  colorHex?: number;
}

const QUEUE_SLOTS: Array<{ x: number; z: number }> = [
  { x: 0.0, z: -1.58 },
  { x: -0.34, z: -2.44 },
  { x: 0.26, z: -3.34 },
  { x: -0.24, z: -4.24 },
];

const _projVec = new THREE.Vector3();
const _rawColor = new THREE.Color();
const _cookedColor = new THREE.Color();
const _outageNightColor = new THREE.Color(0x060610);
const _cairoNightColor = new THREE.Color(0x0c1630);
const _spicyFlushColor = new THREE.Color(0xef4444);
const _baseSkinTemp = new THREE.Color();
const _tempBgColor = new THREE.Color();
const _tempSunColor = new THREE.Color();
const _tempHemiSkyColor = new THREE.Color();
const _tempHemiGroundColor = new THREE.Color();
const _dustSkyColor = new THREE.Color(WEATHER_CONFIG.dusty.atmosphere.skyHex);
const _rainSkyColor = new THREE.Color(WEATHER_CONFIG.rainy.atmosphere.skyHex);
const _dustSunColor = new THREE.Color(WEATHER_CONFIG.dusty.atmosphere.sunHex);
const _rainSunColor = new THREE.Color(WEATHER_CONFIG.rainy.atmosphere.sunHex);
const _dustHemiSky = new THREE.Color(WEATHER_CONFIG.dusty.atmosphere.hemiSkyHex);
const _rainHemiSky = new THREE.Color(WEATHER_CONFIG.rainy.atmosphere.hemiSkyHex);
const _dustHemiGround = new THREE.Color(WEATHER_CONFIG.dusty.atmosphere.hemiGroundHex);
const _rainHemiGround = new THREE.Color(WEATHER_CONFIG.rainy.atmosphere.hemiGroundHex);

function detectSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const info = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|Software|ANGLE.*SwiftShader/i.test(info)) return true;
    }
    const vendor = String(gl.getParameter(gl.RENDERER) || '');
    if (/SwiftShader|llvmpipe|Software/i.test(vendor)) return true;
  } catch {
    // ignore
  }
  return false;
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj.userData?.sharedAsset) return;
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (m && typeof m.dispose === 'function') m.dispose();
      });
    }
  });
}

function extractCounterFeatures(p: PlayerProgress): CounterFeatures {
  return {
    drinksCoolerUnlocked: Boolean(p.drinksCoolerUnlocked),
    hawawshiUnlocked: Boolean(p.hawawshiUnlocked),
    mintTeaUnlocked: Boolean(p.mintTeaUnlocked),
    coffeeUnlocked: Boolean(p.coffeeUnlocked),
    assistantHired: Boolean(p.assistantHired),
    cartName: p.cartName || 'كبدة المعلم',
    theme: p.equippedTheme || 'classic',
  };
}

export class KebdaSceneController {
  private readonly container: HTMLElement;
  private readonly callbacks: SceneCallbacks;
  private readonly sound: SoundEngine;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly textures: ProceduralTextureSet;
  private readonly particles: ParticlePool;
  private readonly weatherEffects: WeatherEffectsRig;
  private readonly hands: FirstPersonHandsRig;

  private readonly ambientLight: THREE.AmbientLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly cartLight: THREE.PointLight;
  private readonly outageSpotLight: THREE.SpotLight;
  private readonly outageSpotTarget: THREE.Object3D;
  private readonly envMap: THREE.Texture;
  private cartLightBaseIntensity = 0.48;
  private baseAmbientIntensity = 0.45;
  private baseHemiIntensity = 0.95;
  private baseSunIntensity = 1.35;
  private baseFillIntensity = 0.32;
  private baseRimIntensity = 0.35;
  private baseHorizonColor = new THREE.Color(0x87ceeb);
  private baseSunColor = new THREE.Color(0xfff4d6);
  private baseHemiSkyColor = new THREE.Color(0xdbeeff);
  private baseHemiGroundColor = new THREE.Color(0xd8b88a);
  private baseFogDensity = 0.016;
  private outageBlend = 0;
  private nightBlend = 0;
  private dustBlend = 0;
  private rainBlend = 0;
  private gasRecoil = 0;
  private gasSwapAnim = 0;
  private gasHissTimer = 0;
  private graphicsQuality: GraphicsQuality = 'high';
  private disableShadowsSetting = false;
  private landscapeMode = false;
  private rotated90 = false;

  // Smart Rolling Low-FPS Monitor (< 28 FPS for 5 consecutive seconds during active gameplay)
  private fpsSampleFrames = 0;
  private fpsSampleTime = 0;
  private consecutiveLowFpsSec = 0;
  private lowFpsWarningEmitted = false;

  private venue: VenueEnvironmentRig;
  private counter: CounterRig;
  private readonly tutorialRing: THREE.Mesh;
  private readonly tutorialRingMat: THREE.MeshBasicMaterial;

  private readonly customerRigs = new Map<number, CustomerRig>();
  private departingRig: { id: number; rig: CustomerRig } | null = null;
  private readonly flyRigs = new Map<number, { rig: BuzzingFlyRig; hitbox: THREE.Mesh }>();

  // Community 3D rigs (pooled / lightweight for 60 FPS mobile)
  private readonly rivalCartRig: RivalCartRig;
  private readonly taxCollectorAdamRig: TaxCollectorAdamRig;
  private readonly strayDogRigs: StrayDogRig[];
  private readonly silentHustlerRig: SilentHustlerRig;
  private readonly thrownAzizaMesh: THREE.Group;
  private runnerRig: CustomerRig | null = null;
  private azizaFlyTimer = 0;
  private azizaFlyTarget = new THREE.Vector3(0.4, 1.4, -2.5);
  private communityToggles: CommunityFeatureToggles = { ...DEFAULT_COMMUNITY_TOGGLES };

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly isSoftwareGl: boolean;

  private progress: PlayerProgress;
  private state: GameState;
  private handAction: HandAction = { kind: 'idle', timer: 0, duration: 0.3 };

  private baseCamPos = new THREE.Vector3(0, 1.84, 1.42);
  private baseCamLook = new THREE.Vector3(0, 0.94, -0.42);

  private isDrawingTahina = false;
  private isShakingChili = false;
  private isShakingSpices = false;
  private isHoldingPour = false;
  private pointerDownActive = false;
  private dragStartStation: StationId | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragHandled = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private tahinaCursorX = 0;
  private tahinaCursorY = 0;
  private pepsiCapFlyTimer = 0;
  private pourSoundAccum = 0;
  private assistantWaveTimer = 0;

  private rafId = 0;
  private timerId = 0;
  private disposed = false;
  private transitionFrozen = false;
  private elapsed = 0;
  private lastTime = 0;
  private steamTimer = 0;
  private stateEmitAccum = 0;
  private anchorEmitAccum = 0;
  private ambientAccumDt = 0;
  private ambientFrameCounter = 0;
  private particleAccumDt = 0;
  private particleFrameCounter = 0;
  private shakeStrength = 0;
  private trashLidAngle = 0;
  private waiterPhase = 0;
  private dangerFlashOpacity = 0;
  private lastEmittedDangerOpacity = -1;

  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialProgress: PlayerProgress,
    callbacks: SceneCallbacks,
    sound: SoundEngine,
  ) {
    this.container = container;
    this.progress = initialProgress;
    this.callbacks = callbacks;
    this.sound = sound;

    this.scene = new THREE.Scene();

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.isSoftwareGl = detectSoftwareGl(this.renderer);
    const initProfile = getRendererPerformanceProfile(
      this.graphicsQuality,
      window.devicePixelRatio || 1,
      { isSoftwareGl: this.isSoftwareGl, disableShadows: this.disableShadowsSetting },
    );
    this.textures = createProceduralTextures(initProfile.maxTextureAnisotropy);
    this.renderer.setPixelRatio(initProfile.pixelRatio);
    this.renderer.shadowMap.enabled = initProfile.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    // Procedural studio environment map for crisp metallic cart, tongs & glass reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMap;
    this.scene.environmentIntensity = initProfile.envIntensity;
    pmrem.dispose();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 480);
    this.camera = new THREE.PerspectiveCamera(68, width / height, 0.08, 70);

    // Performance-capped Cairo Daylight Rig (strictly 2 primary active lights: Hemisphere + Sun; extra fill/rim/point lights disabled!)
    this.ambientLight = new THREE.AmbientLight(0xfff8eb, 0);
    this.ambientLight.visible = false;

    this.hemiLight = new THREE.HemisphereLight(0xdbeeff, 0xd8b88a, 1.38);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 1.52);
    this.sunLight.position.set(5.5, 9.5, 5.0);
    this.sunLight.castShadow = initProfile.shadowsEnabled;
    // Strictly capped 512x512 PCF shadow map (enabled on High quality only)
    this.sunLight.shadow.mapSize.set(initProfile.shadowMapSize, initProfile.shadowMapSize);
    this.sunLight.shadow.camera.near = 1.5;
    this.sunLight.shadow.camera.far = 20;
    this.sunLight.shadow.camera.left = -4.5;
    this.sunLight.shadow.camera.right = 4.5;
    this.sunLight.shadow.camera.top = 4.5;
    this.sunLight.shadow.camera.bottom = -4.5;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    // Kept unmounted to guarantee active dynamic lights <= 3 on mobile GPUs
    this.fillLight = new THREE.DirectionalLight(0xdbeeff, 0);
    this.fillLight.visible = false;
    this.rimLight = new THREE.DirectionalLight(0xfff0cc, 0);
    this.rimLight.visible = false;
    this.cartLight = new THREE.PointLight(0xffbe6b, 0, 6.2, 1.6);
    this.cartLight.visible = false;

    // Overhead focused lantern spotlight for Power Outage street event (castShadow=false for locked 60 FPS)
    this.outageSpotTarget = new THREE.Object3D();
    this.outageSpotTarget.position.set(0, COUNTER_Y, -0.45);
    this.scene.add(this.outageSpotTarget);
    this.outageSpotLight = new THREE.SpotLight(0xffcb74, 0, 8.5, 0.62, 0.58, 1.35);
    this.outageSpotLight.position.set(0, 3.05, 0.15);
    this.outageSpotLight.target = this.outageSpotTarget;
    this.outageSpotLight.castShadow = false;
    this.scene.add(this.outageSpotLight);

    // Build initial venue + dynamic counter
    this.venue = buildVenueEnvironment(
      initialProgress.venueTier,
      this.textures,
      initialProgress.cartName || 'كبدة المعلم',
    );
    this.scene.add(this.venue.group);

    this.counter = buildDynamicCounter(
      initialProgress.unlockedItems,
      initialProgress.venueTier,
      this.textures,
      extractCounterFeatures(initialProgress),
    );
    this.scene.add(this.counter.group);

    this.particles = new ParticlePool(this.scene);
    this.weatherEffects = new WeatherEffectsRig();
    this.scene.add(this.weatherEffects.group);

    // Community 3D props & characters (pooled once for zero runtime allocations)
    this.rivalCartRig = buildRivalCartRig();
    this.taxCollectorAdamRig = buildTaxCollectorAdamRig();
    this.strayDogRigs = [buildStrayDogRig(), buildStrayDogRig()];
    this.silentHustlerRig = buildSilentHustlerRig();
    this.thrownAzizaMesh = buildThrownAzizaMesh();
    this.scene.add(
      this.rivalCartRig.root,
      this.taxCollectorAdamRig.root,
      this.strayDogRigs[0].root,
      this.strayDogRigs[1].root,
      this.silentHustlerRig.root,
      this.thrownAzizaMesh,
    );

    // Soft glowing 3D highlight ring for Day 1 Tutorial & First-Time Refill Hint
    this.tutorialRingMat = new THREE.MeshBasicMaterial({
      color: 0xffd54f,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.tutorialRing = new THREE.Mesh(new THREE.RingGeometry(0.105, 0.142, 28), this.tutorialRingMat);
    this.tutorialRing.rotation.x = -Math.PI / 2;
    this.tutorialRing.visible = false;
    this.scene.add(this.tutorialRing);

    // Attach first-person hands to camera
    this.hands = buildFirstPersonHands(this.textures);
    this.camera.add(this.hands.root);
    this.scene.add(this.camera);

    // Apply venue mood + adaptive camera framing
    this.applyVenueLighting(initialProgress.venueTier);
    this.updateCameraRig(width, height);

    // Initial state on Title Screen
    this.state = createGameState('title', initialProgress);
    this.syncHandVisuals();
    this.syncGriddleVisuals(0);

    // Input listeners
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    window.addEventListener('orientationchange', this.handleResize);
    this.handleResize();

    this.callbacks.onStateChange(this.cloneState());
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private applyVenueLighting(tier: VenueTier): void {
    this.baseHorizonColor.setHex(this.venue.horizonColor);
    this.baseFogDensity = this.venue.fogDensity;
    this.scene.background = this.baseHorizonColor.clone();
    this.scene.fog = new THREE.FogExp2(this.venue.horizonColor, this.baseFogDensity);

    if (tier === 3) {
      this.ambientLight.color.setHex(0xfff6e8);
      this.baseAmbientIntensity = 0.46;
      this.hemiLight.color.setHex(0xe8f3ff);
      this.hemiLight.groundColor.setHex(0x8a6d56);
      this.baseHemiIntensity = 1.38;
      this.sunLight.color.setHex(0xfff4db);
      this.baseSunIntensity = 1.65;
      this.baseFillIntensity = 0.42;
      this.baseRimIntensity = 0.4;
      this.cartLight.color.setHex(0xffcc7a);
      this.cartLightBaseIntensity = 1.35;
    } else if (tier === 2) {
      this.ambientLight.color.setHex(0xfff7e8);
      this.baseAmbientIntensity = 0.46;
      this.hemiLight.color.setHex(0xe8f3ff);
      this.hemiLight.groundColor.setHex(0x9e7a58);
      this.baseHemiIntensity = 1.38;
      this.sunLight.color.setHex(0xfff4d8);
      this.baseSunIntensity = 1.68;
      this.baseFillIntensity = 0.44;
      this.baseRimIntensity = 0.4;
      this.cartLight.color.setHex(0xffc268);
      this.cartLightBaseIntensity = 1.25;
    } else {
      // Bright, sunny Cairo daylight balanced strictly for 2 active primary lights (Hemisphere + Sun)
      this.ambientLight.color.setHex(0xfff8eb);
      this.baseAmbientIntensity = 0.45;
      this.hemiLight.color.setHex(0xe6f4ff);
      this.hemiLight.groundColor.setHex(0xdec094);
      this.baseHemiIntensity = 1.38;
      this.sunLight.color.setHex(0xfff4d6);
      this.baseSunIntensity = 1.62;
      this.baseFillIntensity = 0.46;
      this.baseRimIntensity = 0.35;
      this.cartLight.color.setHex(0xffbe6b);
      this.cartLightBaseIntensity = tier === 1 ? 0.58 : 0.48;
    }

    this.baseSunColor.copy(this.sunLight.color);
    this.baseHemiSkyColor.copy(this.hemiLight.color);
    this.baseHemiGroundColor.copy(this.hemiLight.groundColor);

    this.ambientLight.intensity = this.baseAmbientIntensity;
    this.hemiLight.intensity = this.baseHemiIntensity;
    this.sunLight.intensity = this.baseSunIntensity;
    this.fillLight.intensity = this.baseFillIntensity;
    this.rimLight.intensity = this.baseRimIntensity;
    this.cartLight.intensity = this.cartLightBaseIntensity;
    this.outageBlend = 0;
    this.outageSpotLight.intensity = 0;
    this.scene.environmentIntensity = this.graphicsQuality === 'high' ? 0.34 : 0.24;
  }

  public setGraphicsQuality(quality: GraphicsQuality, disableShadows = false): void {
    this.graphicsQuality = quality;
    this.disableShadowsSetting = disableShadows;
    const profile = getRendererPerformanceProfile(quality, window.devicePixelRatio || 1, {
      isSoftwareGl: this.isSoftwareGl,
      disableShadows,
    });
    this.renderer.shadowMap.enabled = profile.shadowsEnabled;
    this.sunLight.castShadow = profile.shadowsEnabled;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.setPixelRatio(profile.pixelRatio);
    this.scene.environmentIntensity = profile.envIntensity;
    this.venue.setGraphicsQuality(quality);
    this.handleResize();
  }

  public setDisplayLayout(landscapeMode: boolean, rotated90: boolean): void {
    const changed = this.landscapeMode !== landscapeMode || this.rotated90 !== rotated90;
    this.landscapeMode = landscapeMode;
    this.rotated90 = rotated90;
    if (changed) {
      this.resetPointerInteractionFlags();
      this.handleResize();
    }
  }

  private resetPointerInteractionFlags(): void {
    this.isDrawingTahina = false;
    this.isShakingChili = false;
    this.isShakingSpices = false;
    this.isHoldingPour = false;
    this.pointerDownActive = false;
    this.dragStartStation = null;
    this.dragHandled = false;
  }

  private updateCameraRig(width: number, height: number): void {
    const aspect = width / Math.max(height, 1);
    const cw = this.counter.layout.counterWidth;

    let minX = -0.5;
    let maxX = 0.5;
    Object.entries(this.counter.layout.positions).forEach(([k, v]) => {
      if (!v || k === 'customer' || k === 'gas_cylinder' || k === 'light_switch' || k === 'delivery_rider') return;
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
    });

    const rig = computeCameraRigSolution(aspect, cw, minX, maxX, COUNTER_Y);
    this.baseCamPos.set(rig.posX, rig.posY, rig.posZ);
    this.baseCamLook.set(rig.lookX, rig.lookY, rig.lookZ);
    this.camera.fov = rig.fov;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseCamLook);
    this.camera.updateMatrixWorld(true);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 240);
    this.renderer.setSize(width, height, false);
    this.updateCameraRig(width, height);
    this.emitProjectedAnchors();
  }

  public applyProgress(nextProgress: PlayerProgress): void {
    const venueChanged = nextProgress.venueTier !== this.progress.venueTier;
    const itemsChanged =
      nextProgress.unlockedItems.length !== this.progress.unlockedItems.length ||
      nextProgress.unlockedItems.some((id, idx) => this.progress.unlockedItems[idx] !== id);
    const stationsChanged =
      nextProgress.drinksCoolerUnlocked !== this.progress.drinksCoolerUnlocked ||
      nextProgress.hawawshiUnlocked !== this.progress.hawawshiUnlocked ||
      nextProgress.mintTeaUnlocked !== this.progress.mintTeaUnlocked ||
      nextProgress.coffeeUnlocked !== this.progress.coffeeUnlocked ||
      nextProgress.assistantHired !== this.progress.assistantHired ||
      nextProgress.equippedTheme !== this.progress.equippedTheme;
    const nameChanged = nextProgress.cartName !== this.progress.cartName;

    this.progress = {
      ...nextProgress,
      unlockedItems: [...nextProgress.unlockedItems],
      dayStars: { ...nextProgress.dayStars },
      unlockedThemes: [...(nextProgress.unlockedThemes ?? ['classic'])],
      claimedAchievements: [...(nextProgress.claimedAchievements ?? [])],
      stats: { ...nextProgress.stats },
    };

    if (venueChanged) {
      this.scene.remove(this.venue.group);
      disposeObjectTree(this.venue.group);
      this.venue = buildVenueEnvironment(
        this.progress.venueTier,
        this.textures,
        this.progress.cartName || 'كبدة المعلم',
      );
      this.venue.setGraphicsQuality(this.graphicsQuality);
      this.scene.add(this.venue.group);
      this.applyVenueLighting(this.progress.venueTier);
    } else if (nameChanged) {
      this.venue.updateCustomSignName(this.progress.cartName || 'كبدة المعلم');
    }

    if (venueChanged || itemsChanged || stationsChanged) {
      this.scene.remove(this.counter.group);
      this.counter.ratingSignRig.dispose();
      disposeObjectTree(this.counter.group);
      this.counter = buildDynamicCounter(
        this.progress.unlockedItems,
        this.progress.venueTier,
        this.textures,
        extractCounterFeatures(this.progress),
      );
      this.scene.add(this.counter.group);
      this.handleResize();
    } else if (nameChanged && this.counter.customSignRig) {
      this.counter.customSignRig.updateName(
        this.progress.cartName || 'كبدة المعلم',
        this.progress.equippedTheme || 'classic',
      );
    }

    this.state.silentHustlerUnlocked = Boolean(this.progress.silentHustlerUnlocked);
    this.counter.ratingSignRig.updateRating(this.progress.cartRating ?? 4.8);

    if (this.state.phase === 'title') {
      this.state = createGameState('title', this.progress, undefined, undefined, Math.random, {
        communityToggles: this.communityToggles,
      });
      this.syncGriddleVisuals(0);
      this.syncCommunityRigs(0);
      this.callbacks.onStateChange(this.cloneState());
    }
  }

  public setCommunityToggles(toggles: CommunityFeatureToggles): void {
    this.communityToggles = { ...DEFAULT_COMMUNITY_TOGGLES, ...toggles };
    this.state.communityToggles = { ...this.communityToggles };
    this.sound.setKebdaTrackEnabled(this.communityToggles.yahia);
    if (!this.communityToggles.farida && this.state.rivalCart.active) {
      this.state.rivalCart.active = false;
      this.state.rivalCart.discountActive = false;
    }
    if (!this.communityToggles.adam) {
      this.state.taxCollector.active = false;
      this.state.strayDogs = [];
    }
    if (!this.communityToggles.yassin && this.state.runner) {
      this.state.runner = null;
      this.clearRunnerRig();
    }
    this.syncCommunityRigs(0);
    this.callbacks.onStateChange(this.cloneState());
  }

  public preloadAssets(onProgress?: (p: AssetPreloadProgress) => void): Promise<void> {
    return assetPreloader
      .preloadStartupAssets(onProgress)
      .then(() =>
        Promise.allSettled([
          loadNormalizedFinoGLB(),
          loadNormalizedTukTukGLB(),
          loadNormalizedEgyptianStreetGLB(),
        ]),
      )
      .then(() => {
        if (!this.disposed) {
          try {
            // Pre-compile WebGL shaders once on startup for zero mid-shift stutter
            this.renderer.compile(this.scene, this.camera);
          } catch {
            // ignore compile errors on restricted contexts
          }
        }
      });
  }

  public playVoiceBlip(playbackRate: number, blipIndex: 0 | 1 = 0): void {
    this.sound.playVoiceBlip(playbackRate, blipIndex);
  }

  public stopVoiceBlip(): void {
    this.sound.stopVoiceBlip();
  }

  public setTransitionFrozen(frozen: boolean): void {
    this.transitionFrozen = frozen;
    if (frozen) {
      this.resetGestureFlags();
    }
  }

  public startDay(
    dayOverride?: number,
    progressOverride?: PlayerProgress,
    endlessMode = false,
    initialWeather: WeatherType = 'sunny',
    spawnTestFlies = false,
    communityTestScenario?: CommunityTestScenario | null,
  ): void {
    if (progressOverride) {
      this.applyProgress(progressOverride);
    }
    this.sound.setMenuMusicActive(false);
    this.sound.unlock();
    this.sound.setKebdaTrackEnabled(this.communityToggles.yahia);
    this.preloadAssets();
    this.clearAllCustomerRigs();
    this.clearAllFlyRigs();
    this.clearRunnerRig();
    this.azizaFlyTimer = 0;
    this.thrownAzizaMesh.visible = false;
    this.particles.reset();
    this.ambientAccumDt = 0;
    this.ambientFrameCounter = 0;
    this.particleAccumDt = 0;
    this.particleFrameCounter = 0;
    this.state = createGameState(
      'playing',
      this.progress,
      dayOverride ?? this.progress.currentDay,
      undefined,
      Math.random,
      {
        endlessMode,
        initialWeather,
        communityToggles: this.communityToggles,
      },
    );
    if (spawnTestFlies) {
      this.state.tutorialStep = 'none';
      this.state.flies = [
        { id: 1, target: 'bread', phase: 0.4 },
        { id: 2, target: 'griddle', phase: 2.3 },
      ];
    }
    if (communityTestScenario) {
      this.state.tutorialStep = 'none';
      const testEvs = applyCommunityTestScenario(this.state, communityTestScenario);
      if (testEvs.length > 0) {
        this.callbacks.onEvents(testEvs);
      }
    }
    this.handAction = { kind: 'idle', timer: 0, duration: 0.3 };
    this.resetGestureFlags();
    this.setDangerFlash(0, true);
    this.syncQueueRigs(0, true);
    this.syncHandVisuals();
    this.syncGriddleVisuals(0);
    this.syncExtraStationsVisuals(0.016);
    this.syncCommunityRigs(0);
    this.applyVenueLighting(this.progress.venueTier);
    this.nightBlend = this.state.isNightShift ? 1 : 0;
    this.outageBlend = 0;
    this.dustBlend = initialWeather === 'dusty' ? 1 : 0;
    this.rainBlend = initialWeather === 'rainy' ? 1 : 0;
    this.updateNightAndOutageLighting(0.016);
    this.weatherEffects.update(0.016, this.dustBlend, this.rainBlend, this.graphicsQuality);
    this.sound.stopIngredientSfx();
    this.sound.setSizzleLoop(false);
    this.sound.setFlyBuzz(this.state.flies.length > 0);
    this.sound.setAmbienceActive(true);
    // Avoid clashing with custom user music if already playing
    const customPlaying = this.sound.getCustomMusicSnapshot().isPlaying;
    if (customPlaying) {
      this.state.radioStation = 'off';
      this.sound.setRadioStation('off', false);
    } else {
      this.sound.setRadioStation(this.state.radioStation, false);
    }

    // Snap camera cleanly from title orbit back to FPV before projecting HUD anchors
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseCamLook);
    this.camera.updateMatrixWorld(true);
    this.emitProjectedAnchors();
    this.callbacks.onStateChange(this.cloneState());
  }

  public triggerTestDayEnd(mode: 'pass' | 'fail'): void {
    const target = Math.max(200, this.state.targetEarnings || 200);
    this.state.dayEarnings = mode === 'pass' ? Math.round(target * 1.65) : Math.round(target * 0.65);
    this.state.servedCount = mode === 'pass' ? 14 : 6;
    this.state.perfectCount = mode === 'pass' ? 13 : 5;
    this.state.bestCombo = mode === 'pass' ? 6 : 2;
    this.state.tipsEarned = mode === 'pass' ? 38 : 8;
    this.state.timeRemaining = 0;
    this.state.phase = 'day_end';
    this.state.summary = createDaySummary(this.state, false);
    this.sound.stopIngredientSfx();
    this.sound.setSizzleLoop(false);
    this.sound.setFlyBuzz(false);
    this.sound.setAmbienceActive(false);
    this.callbacks.onStateChange(this.cloneState());
  }

  public finishEndlessShift(): void {
    const events = finishEndlessShift(this.state);
    if (events.length === 0) return;
    this.resetGestureFlags();
    this.setDangerFlash(0, true);
    this.sound.stopIngredientSfx();
    this.sound.setSizzleLoop(false);
    this.sound.setFlyBuzz(false);
    this.sound.setAmbienceActive(false);
    this.sound.setRadioStation('off', false);
    this.sound.playFanfare();
    this.callbacks.onStateChange(this.cloneState());
  }

  public setPaused(paused: boolean): void {
    if (this.state.phase !== 'playing' && this.state.phase !== 'paused') return;
    this.state.phase = paused ? 'paused' : 'playing';
    this.resetGestureFlags();
    if (paused) {
      this.setDangerFlash(0, true);
      this.sound.stopIngredientSfx();
    }
    this.sound.setSizzleLoop(!paused && hasAnySizzlingSlot(this.state));
    this.sound.setFlyBuzz(!paused && this.state.flies.length > 0);
    this.sound.setAmbienceActive(!paused);
    this.sound.setRadioStation(paused ? 'off' : this.state.radioStation, false);
    this.callbacks.onStateChange(this.cloneState());
  }

  public returnToTitle(progressOverride?: PlayerProgress): void {
    if (progressOverride) {
      this.applyProgress(progressOverride);
    }
    this.clearAllCustomerRigs();
    this.clearAllFlyRigs();
    this.clearRunnerRig();
    this.azizaFlyTimer = 0;
    this.thrownAzizaMesh.visible = false;
    this.particles.reset();
    this.ambientAccumDt = 0;
    this.ambientFrameCounter = 0;
    this.particleAccumDt = 0;
    this.particleFrameCounter = 0;
    this.transitionFrozen = false;
    this.state = createGameState('title', this.progress, undefined, undefined, Math.random, {
      communityToggles: this.communityToggles,
    });
    this.resetGestureFlags();
    this.setDangerFlash(0, true);
    this.applyVenueLighting(this.progress.venueTier);
    this.nightBlend = 0;
    this.outageBlend = 0;
    this.dustBlend = 0;
    this.rainBlend = 0;
    this.updateNightAndOutageLighting(0.016);
    this.weatherEffects.update(0.016, 0, 0, this.graphicsQuality);
    this.sound.stopIngredientSfx();
    this.sound.setSizzleLoop(false);
    this.sound.setFlyBuzz(false);
    this.sound.setAmbienceActive(false);
    this.sound.setRadioStation('off', false);
    this.sound.setMenuMusicActive(true);
    this.syncHandVisuals();
    this.syncGriddleVisuals(0);
    this.syncCommunityRigs(0);
    this.callbacks.onStateChange(this.cloneState());
  }

  public toggleRivalDiscount(): void {
    if (this.state.phase !== 'playing') return;
    this.sound.unlock();
    const events = toggleRivalDiscount(this.state);
    if (events.length > 0) {
      this.processGameEvents(events);
      this.callbacks.onStateChange(this.cloneState());
    }
  }

  public payTaxCollector(): void {
    if (this.state.phase !== 'playing') return;
    this.sound.unlock();
    const events = payTaxCollector(this.state);
    if (events.length > 0) {
      this.processGameEvents(events);
      this.callbacks.onStateChange(this.cloneState());
    }
  }

  public treatTaxCollector(): void {
    if (this.state.phase !== 'playing') return;
    this.sound.unlock();
    const events = treatTaxCollector(this.state);
    if (events.length > 0) {
      this.processGameEvents(events);
      this.syncHandVisuals();
      this.syncGriddleVisuals(0);
      this.callbacks.onStateChange(this.cloneState());
    }
  }

  public feedStrayDogs(): void {
    if (this.state.phase !== 'playing') return;
    this.sound.unlock();
    const events = feedStrayDogs(this.state);
    if (events.length > 0) {
      this.processGameEvents(events);
      this.callbacks.onStateChange(this.cloneState());
    }
  }

  public useAzizaStick(): void {
    if (this.state.phase !== 'playing') return;
    this.sound.unlock();
    if (this.runnerRig && this.state.runner?.active) {
      this.azizaFlyTarget.set(
        this.runnerRig.root.position.x,
        1.42,
        this.runnerRig.root.position.z,
      );
    } else {
      this.azizaFlyTarget.set(0.35, 1.35, -2.4);
    }
    const events = useAzizaStick(this.state);
    if (events.length > 0) {
      this.processGameEvents(events);
      this.syncCommunityRigs(0);
      this.callbacks.onStateChange(this.cloneState());
    }
  }

  public setRadioStation(station: RadioStation, withStatic = true): void {
    this.state.radioStation = station;
    if (this.state.phase === 'playing') {
      this.sound.setRadioStation(station, withStatic);
    }
    this.callbacks.onStateChange(this.cloneState());
  }

  public setWeather(weather: WeatherType, emitEvent = true): void {
    const evs = setGameWeather(this.state, weather);
    if (emitEvent && evs.length > 0) {
      this.processGameEvents(evs);
    }
    this.callbacks.onStateChange(this.cloneState());
  }

  public getState(): GameState {
    return this.cloneState();
  }

  public skipTutorial(): void {
    if (this.state.phase !== 'playing') return;
    const events = skipTutorial(this.state);
    if (events.length > 0) {
      this.processGameEvents(events);
      this.callbacks.onStateChange(this.cloneState());
    }
  }

  public stirSlot(item: MenuItemId): void {
    if (this.state.phase !== 'playing') return;
    this.sound.unlock();
    const events = stirGriddleSlot(this.state, item);
    if (events.length > 0) {
      this.processGameEvents(events);
      this.syncHandVisuals();
      this.syncGriddleVisuals(0);
      this.callbacks.onStateChange(this.cloneState());
    }
  }

  private resetGestureFlags(): void {
    this.isDrawingTahina = false;
    this.isShakingChili = false;
    this.isShakingSpices = false;
    this.isHoldingPour = false;
    this.pointerDownActive = false;
    this.dragStartStation = null;
    this.dragHandled = false;
  }

  public interactStation(station: StationId): void {
    if (this.state.phase !== 'playing' || this.transitionFrozen) return;
    this.sound.unlock();

    // Night shift light switch always works first on cart tiers
    if (station === 'light_switch') {
      const evs = flickNightLightSwitch(this.state);
      if (evs.length > 0) {
        this.processGameEvents(evs);
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    if (station === 'radio') {
      const evs = cycleRadioStation(this.state);
      if (evs.length > 0) {
        this.processGameEvents(evs);
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    if (station === 'raid_cover') {
      const evs = advanceRaidCover(this.state, 0.28);
      if (evs.length > 0) {
        this.processGameEvents(evs);
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    // Pyrosol bug spray can is always accessible right away whenever tapped!
    if (station === 'pyrosol') {
      this.resetPointerInteractionFlags();
      const evs = usePyrosolSpray(this.state);
      if (evs.length > 0) {
        this.processGameEvents(evs);
        this.syncHandVisuals();
        this.syncExtraStationsVisuals(0.016);
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    // During Day 1 Tutorial, softly ignore accidental taps on unrelated items until current step completes
    if (!isStationAllowedDuringTutorial(this.state, station)) {
      return;
    }

    let events: GameEvent[] = [];
    if (station === 'bread_fino') {
      events = grabBread(this.state, 'fino');
    } else if (station === 'bread_baladi') {
      events = grabBread(this.state, 'baladi');
    } else if (station === 'bread_kaiser') {
      events = grabBread(this.state, 'kaiser');
    } else if (station === 'lettuce') {
      events = tapVeggie(this.state, 'lettuce');
    } else if (station === 'tomato') {
      events = tapVeggie(this.state, 'tomato');
    } else if (station === 'tahina') {
      events = tapTahinaBottle(this.state);
    } else if (station === 'chili_jar') {
      events = tapChiliJar(this.state);
    } else if (station === 'spices') {
      // If already in tactile shake mode, tapping again completes seasoning for accessibility;
      // otherwise enter tactile Shake-to-Season mode when raw meat exists!
      if (this.state.seasoningActive) {
        events = tapSpices(this.state);
      } else {
        const startEvs = startSeasoningShake(this.state);
        if (startEvs.length > 0) {
          events = startEvs;
        } else {
          events = tapSpices(this.state);
        }
      }
    } else if (station === 'drinks_cooler') {
      events = swipeCoolerDoor(this.state);
    } else if (station === 'drink_pepsi') {
      events = grabCoolerDrink(this.state, 'pepsi');
    } else if (station === 'drink_water') {
      events = grabCoolerDrink(this.state, 'water');
    } else if (station === 'sugarcane_tap') {
      events = tapSugarcaneTap(this.state);
    } else if (station === 'tea_cups') {
      events = tapTeaCups(this.state);
    } else if (station === 'teapot') {
      events = startDrinkPour(this.state);
    } else if (station === 'mint_bowl') {
      events = tapMintBowl(this.state);
    } else if (station === 'coffee_station') {
      events = brewEgyptianCoffee(this.state);
    } else if (station === 'coffee_sada') {
      events = brewEgyptianCoffee(this.state, 'coffee_sada');
    } else if (station === 'coffee_mazboot') {
      events = brewEgyptianCoffee(this.state, 'coffee_mazboot');
    } else if (station === 'coffee_ziyada') {
      events = brewEgyptianCoffee(this.state, 'coffee_ziyada');
    } else if (station === 'hawawshi_stack') {
      events = tapHawawshiStack(this.state);
    } else if (station === 'hawawshi_press') {
      if (this.state.hawawshi.phase === 'ready_flip') {
        events = flipHawawshi(this.state);
      } else if (this.state.hawawshi.phase === 'none') {
        events = tapHawawshiStack(this.state);
      }
    } else if (station === 'hawawshi_board') {
      if (this.state.hawawshi.phase === 'ready_slice') {
        events = sliceHawawshi(this.state, 1);
      } else if (this.state.hawawshi.phase === 'sliced') {
        events = pickUpSlicedHawawshi(this.state);
      }
    } else if (station === 'delivery_phone') {
      events = acceptDeliveryOrder(this.state);
    } else if (station === 'delivery_bag') {
      if (this.state.delivery.phase === 'packing') {
        const allPacked =
          this.state.delivery.items.every((i) => i.delivered) &&
          (!this.state.delivery.wantsPickles || this.state.delivery.picklesPacked);
        events = allPacked ? sealDeliveryBag(this.state) : packDeliveryItem(this.state);
      }
    } else if (station === 'delivery_rider') {
      events = handoffDeliveryOrder(this.state);
    } else if (station === 'pickle_bags') {
      events = tapPickleBags(this.state);
    } else if (station === 'pickles_tub') {
      events = tapPicklesTub(this.state);
    } else if (station === 'trash') {
      this.resetPointerInteractionFlags();
      events = tapTrash(this.state);
    } else if (station === 'gas_cylinder') {
      events = tapGasCylinder(this.state);
    } else if (station === 'aziza_stick') {
      this.useAzizaStick();
      return;
    } else if (station === 'stray_dog') {
      this.feedStrayDogs();
      return;
    } else if (station === 'rating_board') {
      if (this.state.communityToggles.farida) {
        this.callbacks.onOpenReviews?.();
      }
      return;
    } else if (station === 'tax_adam') {
      if (this.state.taxCollector.active && !this.state.taxCollector.leaving) {
        this.callbacks.onEvents([
          {
            type: 'hint',
            message: 'اختار: ادفع الضريبة أو اعزم آدم على ساندوتش كبدة! 📋',
            station: 'tax_adam',
          },
        ]);
      }
      return;
    } else if (station === 'customer') {
      events = serveCustomer(this.state);
    } else {
      events = tapGriddleSlot(this.state, station as MenuItemId);
    }

    if (events.length > 0) {
      this.processGameEvents(events);
      this.syncHandVisuals();
      this.syncGriddleVisuals(0);
      this.syncQueueRigs(0, false);
      this.callbacks.onStateChange(this.cloneState());
    }
  }

  public cancelToppingHold(): void {
    this.resetPointerInteractionFlags();
    const events = cancelToppingHold(this.state);
    if (events.length === 0) return;
    this.sound.playBagRustle();
    this.processGameEvents(events);
    this.syncHandVisuals();
    this.callbacks.onStateChange(this.cloneState());
  }

  public triggerTahinaDrawStep(deltaProgress = 0.4): void {
    if (this.state.phase !== 'playing') return;
    if (!this.state.sandwich.tahinaDrawing) {
      this.interactStation('tahina');
      return;
    }
    const events = advanceTahinaDraw(this.state, deltaProgress);
    if (events.length > 0) {
      this.processGameEvents(events);
      this.syncHandVisuals();
      this.callbacks.onStateChange(this.cloneState());
    }
  }

  private getRaycastTargets(): THREE.Object3D[] {
    const targets: THREE.Object3D[] = [];
    // Active raid cover takes priority over griddle when Municipality Raid is active
    if (this.state.raid.active && !this.state.raid.covered && this.counter.raidCoverRig) {
      targets.push(this.counter.raidCoverRig.hitbox);
    }
    // Night shift light switch when waiting to turn lights on
    if (this.state.isNightShift && !this.state.nightLightsOn && this.counter.lightSwitchRig) {
      targets.push(this.counter.lightSwitchRig.hitbox);
    }
    // Buzzing flies hitboxes (highest priority for swiping)
    this.flyRigs.forEach((f) => targets.push(f.hitbox));

    // Counter hitboxes (filter cooler door vs bottles based on coolerDoorTimer)
    const coolerOpen = this.state.coolerDoorTimer > 0;
    for (const hb of this.counter.hitboxes) {
      const st = hb.userData.station as StationId;
      if (st === 'drinks_cooler' && coolerOpen) continue;
      if ((st === 'drink_pepsi' || st === 'drink_water') && !coolerOpen) continue;
      if (st === 'delivery_bag' && this.state.delivery.phase !== 'packing') continue;
      if (st === 'aziza_stick' && !this.state.communityToggles.yassin) continue;
      if (st === 'rating_board' && !this.state.communityToggles.farida) continue;
      targets.push(hb);
    }

    if (this.state.taxCollector.active && !this.state.taxCollector.leaving) {
      targets.push(this.taxCollectorAdamRig.hitbox);
    }
    if (this.state.communityToggles.adam && this.state.strayDogs.length > 0) {
      for (let i = 0; i < Math.min(this.state.strayDogs.length, this.strayDogRigs.length); i += 1) {
        targets.push(this.strayDogRigs[i].hitbox);
      }
    }

    if (this.state.gasOut) {
      targets.push(this.counter.gasCylinderHitbox);
    }
    if (this.venue.deliveryRider && this.state.delivery.phase === 'sealed') {
      targets.push(this.venue.deliveryRider.hitbox);
    }
    const front = this.state.queue[0];
    if (front) {
      const frontRig = this.customerRigs.get(front.id);
      if (frontRig) targets.push(frontRig.hitbox);
    }
    return targets;
  }

  private raycastAt(clientX: number, clientY: number): THREE.Intersection | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const ndc = mapClientToStageNdc(clientX, clientY, rect, this.rotated90);
    this.pointerNdc.set(ndc.x, ndc.y);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.getRaycastTargets(), false);
    return hits.length > 0 ? hits[0] : null;
  }

  private handlePointerDown = (ev: PointerEvent): void => {
    if (this.state.phase !== 'playing' || this.transitionFrozen) return;
    this.sound.unlock();

    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    this.pointerDownActive = true;
    this.dragStartX = ev.clientX;
    this.dragStartY = ev.clientY;
    this.lastPointerX = ev.clientX;
    this.lastPointerY = ev.clientY;
    this.dragHandled = false;
    this.dragStartStation = null;

    const ndc = mapClientToStageNdc(ev.clientX, ev.clientY, rect, this.rotated90);
    this.pointerNdc.set(ndc.x, ndc.y);

    // 1. Active Manual Tahina Drawing Mode
    if (this.state.sandwich.tahinaDrawing) {
      const hit = this.raycastAt(ev.clientX, ev.clientY);
      const hitStation = hit?.object.userData.station as StationId | undefined;
      if (this.state.tutorialStep === 'none' && hitStation === 'trash') {
        this.interactStation('trash');
        return;
      }
      if (this.state.tutorialStep === 'none' && hitStation === 'tahina') {
        this.cancelToppingHold();
        return;
      }
      if (hitStation === 'pyrosol' || hitStation === 'aziza_stick') {
        this.interactStation(hitStation);
        return;
      }
      this.isDrawingTahina = true;
      this.tahinaCursorX = this.pointerNdc.x;
      this.tahinaCursorY = this.pointerNdc.y;
      const initEv = advanceTahinaDraw(this.state, 0.08);
      if (initEv.length > 0) {
        this.processGameEvents(initEv);
        this.syncHandVisuals();
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    // 2. Active Chili Shake Left-Right Mode
    if (this.state.sandwich.chiliShaking) {
      const hit = this.raycastAt(ev.clientX, ev.clientY);
      const hitStation = hit?.object.userData.station as StationId | undefined;
      if (hitStation === 'trash') {
        this.interactStation('trash');
        return;
      }
      if (hitStation === 'chili_jar') {
        this.cancelToppingHold();
        return;
      }
      if (hitStation === 'pyrosol' || hitStation === 'aziza_stick') {
        this.interactStation(hitStation);
        return;
      }
      this.isShakingChili = true;
      const initEv = advanceChiliShake(this.state, 0.14);
      if (initEv.length > 0) {
        this.processGameEvents(initEv);
        this.syncHandVisuals();
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    // 4. Active Spices Shake-to-Season Mode
    if (this.state.seasoningActive) {
      const hit = this.raycastAt(ev.clientX, ev.clientY);
      const hitStation = hit?.object.userData.station as StationId | undefined;
      if (hitStation === 'trash') {
        this.interactStation('trash');
        return;
      }
      if (hitStation === 'spices') {
        this.cancelToppingHold();
        return;
      }
      if (hitStation === 'pyrosol' || hitStation === 'aziza_stick') {
        this.interactStation(hitStation);
        return;
      }
      this.isShakingSpices = true;
      const initEv = advanceSeasoningShake(this.state, 0.16);
      if (initEv.length > 0) {
        this.processGameEvents(initEv);
        this.syncHandVisuals();
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    // 5. Pepsi Bottle Cap Flick Mode (wait for upward swipe in pointermove)
    if (this.state.drinkPrep.activeDrink === 'pepsi' && !this.state.drinkPrep.pepsiUncapped) {
      const hit = this.raycastAt(ev.clientX, ev.clientY);
      const hitStation = hit?.object.userData.station as StationId | undefined;
      if (hitStation === 'trash' || hitStation === 'pyrosol' || hitStation === 'aziza_stick') {
        this.interactStation(hitStation);
        return;
      }
      this.dragStartStation = 'drink_pepsi';
      return;
    }

    // 6. Standard Station / Fly Raycast
    const hit = this.raycastAt(ev.clientX, ev.clientY);
    if (!hit) return;

    if (hit.object.userData.flyId !== undefined) {
      const flyId = hit.object.userData.flyId as number;
      const evs = swatFly(this.state, flyId);
      if (evs.length > 0) {
        this.processGameEvents(evs);
        this.callbacks.onStateChange(this.cloneState());
      }
      this.dragHandled = true;
      return;
    }

    const station = hit.object.userData.station as StationId | undefined;
    if (!station) return;
    this.dragStartStation = station;

    // Press-and-Hold Pouring for Sugarcane Tap or Brass Teapot when cup is placed
    if (
      (station === 'sugarcane_tap' &&
        this.state.drinkPrep.activeDrink === 'sugarcane' &&
        this.state.drinkPrep.cupPlaced &&
        !this.state.drinkPrep.readyToServe) ||
      (station === 'teapot' &&
        this.state.drinkPrep.activeDrink === 'mint_tea' &&
        this.state.drinkPrep.cupPlaced &&
        !this.state.drinkPrep.readyToServe &&
        this.state.drinkPrep.pourProgress < POUR_GREEN_MIN)
    ) {
      const evs = startDrinkPour(this.state);
      if (evs.length > 0) {
        this.isHoldingPour = true;
        this.dragHandled = true;
        this.processGameEvents(evs);
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    // Tactile swipe-first stations defer single-tap fallback to pointerup unless swiped
    if (
      station === 'drinks_cooler' ||
      (station === 'hawawshi_press' && this.state.hawawshi.phase === 'ready_flip') ||
      (station === 'hawawshi_board' && this.state.hawawshi.phase === 'ready_slice') ||
      (station === 'raid_cover' && this.state.raid.active && !this.state.raid.covered)
    ) {
      return;
    }

    this.dragHandled = true;
    this.interactStation(station);
  };

  private handlePointerMove = (ev: PointerEvent): void => {
    if (this.state.phase !== 'playing') return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const rawDx = ev.clientX - this.lastPointerX;
    const rawDy = ev.clientY - this.lastPointerY;
    this.lastPointerX = ev.clientX;
    this.lastPointerY = ev.clientY;
    const { dx, dy } = mapScreenDeltaToStageDelta(rawDx, rawDy, this.rotated90);
    const { dx: totalDx, dy: totalDy } = mapScreenDeltaToStageDelta(
      ev.clientX - this.dragStartX,
      ev.clientY - this.dragStartY,
      this.rotated90,
    );
    const stepDist = Math.hypot(dx, dy);
    const cursorNdc = mapClientToStageNdc(ev.clientX, ev.clientY, rect, this.rotated90);

    // 1. Manual Tahina Drawing
    if (this.state.sandwich.tahinaDrawing && this.isDrawingTahina) {
      this.tahinaCursorX = cursorNdc.x;
      this.tahinaCursorY = cursorNdc.y;
      if (stepDist < 1.5) return;
      const events = advanceTahinaDraw(this.state, stepDist / 175);
      if (events.length > 0) {
        this.processGameEvents(events);
        this.syncHandVisuals();
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    // 2. Shake-to-Season (Spices)
    if (this.state.seasoningActive && this.isShakingSpices) {
      if (Math.abs(dx) < 2) return;
      this.tahinaCursorX = cursorNdc.x;
      const evs = advanceSeasoningShake(this.state, Math.abs(dx) / 145);
      if (evs.length > 0) {
        this.processGameEvents(evs);
        this.syncHandVisuals();
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    // 3. Shake Spicy Chili Jar over Sandwich
    if (this.state.sandwich.chiliShaking && this.isShakingChili) {
      if (Math.abs(dx) < 2) return;
      this.tahinaCursorX = cursorNdc.x;
      const evs = advanceChiliShake(this.state, Math.abs(dx) / 135);
      if (evs.length > 0) {
        this.processGameEvents(evs);
        this.syncHandVisuals();
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    if (!this.pointerDownActive) return;

    // 4. Swipe across Buzzing Flies anywhere on screen to swat!
    if (this.state.flies.length > 0 && stepDist > 6) {
      const flyHit = this.raycastAt(ev.clientX, ev.clientY);
      if (flyHit?.object.userData.flyId !== undefined) {
        const evs = swatFly(this.state, flyHit.object.userData.flyId as number);
        if (evs.length > 0) {
          this.processGameEvents(evs);
          this.callbacks.onStateChange(this.cloneState());
        }
        return;
      }
    }

    // 5. Pepsi Bottle Cap Upward Flick
    if (
      this.state.drinkPrep.activeDrink === 'pepsi' &&
      !this.state.drinkPrep.pepsiUncapped &&
      totalDy < -28 &&
      !this.dragHandled
    ) {
      this.dragHandled = true;
      const evs = flickPepsiCap(this.state);
      if (evs.length > 0) {
        this.processGameEvents(evs);
        this.syncHandVisuals();
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    // 6. Sliding Cooler Door Swipe (up or sideways)
    if (
      this.dragStartStation === 'drinks_cooler' &&
      !this.dragHandled &&
      Math.hypot(totalDx, totalDy) > 24
    ) {
      this.dragHandled = true;
      const evs = swipeCoolerDoor(this.state);
      if (evs.length > 0) {
        this.processGameEvents(evs);
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    // 7. Hawawshi Sideways Swipe to Flip
    if (
      this.dragStartStation === 'hawawshi_press' &&
      this.state.hawawshi.phase === 'ready_flip' &&
      !this.dragHandled &&
      Math.abs(totalDx) > 26
    ) {
      this.dragHandled = true;
      const evs = flipHawawshi(this.state);
      if (evs.length > 0) {
        this.processGameEvents(evs);
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    // 8. Hawawshi Straight-Down Swipe to Slice with 3D Knife
    if (
      this.dragStartStation === 'hawawshi_board' &&
      this.state.hawawshi.phase === 'ready_slice' &&
      !this.dragHandled &&
      totalDy > 26
    ) {
      this.dragHandled = true;
      const evs = sliceHawawshi(this.state, 1);
      if (evs.length > 0) {
        this.processGameEvents(evs);
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    // 9. Municipality Raid Swipe Across Cart to Pull Cover
    if (
      this.state.raid.active &&
      !this.state.raid.covered &&
      (this.dragStartStation === 'raid_cover' || Math.abs(totalDx) > 35) &&
      stepDist > 4
    ) {
      this.dragHandled = true;
      const evs = advanceRaidCover(this.state, stepDist / 160);
      if (evs.length > 0) {
        this.processGameEvents(evs);
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    // 10. Delivery Bag Swipe-Down to Seal
    if (
      this.dragStartStation === 'delivery_bag' &&
      this.state.delivery.phase === 'packing' &&
      totalDy > 26 &&
      !this.dragHandled
    ) {
      const evs = sealDeliveryBag(this.state);
      if (evs.length > 0) {
        this.dragHandled = true;
        this.processGameEvents(evs);
        this.callbacks.onStateChange(this.cloneState());
      }
      return;
    }

    // 11. Swipe across a Burn-Warning Griddle Slot to Stir!
    if (stepDist > 10 && this.dragStartStation && this.state.griddle[this.dragStartStation as MenuItemId]) {
      const id = this.dragStartStation as MenuItemId;
      if (isSlotBurnWarning(this.state.griddle[id])) {
        this.stirSlot(id);
      }
    }
  };

  private handlePointerUp = (): void => {
    // Release active press-and-hold drink pour
    if (this.isHoldingPour && this.state.drinkPrep.pouring) {
      this.isHoldingPour = false;
      const evs = releaseDrinkPour(this.state);
      if (evs.length > 0) {
        this.processGameEvents(evs);
        this.syncHandVisuals();
        this.callbacks.onStateChange(this.cloneState());
      }
    }

    // Single-tap fallback on deferred swipe stations so mobile players never get stuck
    if (this.pointerDownActive && !this.dragHandled && this.dragStartStation) {
      const st = this.dragStartStation;
      if (st === 'drinks_cooler' || st === 'raid_cover' || st === 'hawawshi_press' || st === 'hawawshi_board') {
        this.interactStation(st);
      }
    }

    this.isDrawingTahina = false;
    this.isShakingChili = false;
    this.isShakingSpices = false;
    this.isHoldingPour = false;
    this.pointerDownActive = false;
    this.dragStartStation = null;
    this.dragHandled = false;
  };

  private processGameEvents(events: GameEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'grab_bread': {
          this.sound.playBreadPop();
          this.handAction = { kind: 'grab_bread', timer: 0, duration: 0.24 };
          break;
        }
        case 'scoop_meat':
        case 'scoop_complete': {
          this.sound.playScoopMeat(ev.type === 'scoop_complete');
          const pos = ev.item ? this.counter.layout.positions[ev.item] : undefined;
          const cfg = ev.item ? MENU_CONFIG[ev.item] : undefined;
          this.handAction = {
            kind: 'scoop',
            timer: 0,
            duration: 0.36,
            targetPos: pos?.clone(),
            item: ev.item,
            colorHex: cfg?.cookedColor ?? 0x5c301c,
          };
          if (pos) {
            this.particles.emitSteam(pos.x, pos.y + 0.04, pos.z, false);
          }
          break;
        }
        case 'add_veggie': {
          this.sound.playVeggieCrunch();
          const st = ev.veggie === 'lettuce' ? 'lettuce' : 'tomato';
          const pos = this.counter.layout.positions[st];
          this.handAction = {
            kind: 'veggie',
            timer: 0,
            duration: 0.26,
            targetPos: pos?.clone(),
            colorHex: ev.veggie === 'lettuce' ? 0x42cf4e : 0xe63946,
          };
          break;
        }
        case 'tahina_mode_start': {
          this.sound.playBreadPop();
          break;
        }
        case 'tahina_draw_tick': {
          this.sound.playTahinaSquish(true);
          break;
        }
        case 'tahina_complete': {
          this.sound.playTahinaSquish(false);
          this.sound.playCookDoneBell();
          this.isDrawingTahina = false;
          break;
        }
        case 'drop_raw': {
          this.sound.playRawSizzleBurst();
          if (ev.item) {
            const p = this.counter.layout.positions[ev.item];
            if (p) this.particles.emitSizzleBurst(p.x, p.y, p.z);
            this.handAction = { kind: 'drop_raw', timer: 0, duration: 0.26, targetPos: p?.clone() };
          }
          break;
        }
        case 'sprinkle_spices': {
          this.sound.playSpiceShake();
          const targets = ev.items && ev.items.length > 0 ? ev.items : ev.item ? [ev.item] : [];
          for (const id of targets) {
            const p = this.counter.layout.positions[id];
            if (p) {
              this.particles.emitSpices(p.x, p.y, p.z);
              this.particles.emitSizzleBurst(p.x, p.y, p.z);
            }
          }
          const firstP = targets[0] ? this.counter.layout.positions[targets[0]] : undefined;
          this.handAction = { kind: 'spices', timer: 0, duration: 0.44, targetPos: firstP?.clone() };
          break;
        }
        case 'batch_ready': {
          this.sound.playCookDoneBell();
          if (ev.item) {
            const p = this.counter.layout.positions[ev.item];
            if (p) this.particles.emitSteam(p.x, p.y + 0.04, p.z, true);
          }
          break;
        }
        case 'pickle_bag_open': {
          this.sound.playBagRustle();
          this.handAction = { kind: 'pickle_open', timer: 0, duration: 0.2 };
          break;
        }
        case 'pickle_scoop': {
          this.sound.playPickleScoop();
          this.handAction = { kind: 'pickle_scoop', timer: 0, duration: 0.36 };
          break;
        }
        case 'pickle_tie': {
          this.sound.playBagRustle();
          this.sound.playCookDoneBell();
          break;
        }
        case 'deliver_part': {
          this.sound.stopIngredientSfx();
          this.sound.playChaChing(1);
          this.particles.emitCelebrate(0, 1.56, -1.48);
          this.handAction = {
            kind: ev.part === 'pickles' ? 'serve_pickles' : 'serve',
            timer: 0,
            duration: 0.34,
          };
          break;
        }
        case 'stir_meat': {
          this.sound.playStirClack();
          const pos = ev.item ? this.counter.layout.positions[ev.item] : undefined;
          this.handAction = {
            kind: 'stir',
            timer: 0,
            duration: 0.34,
            targetPos: pos?.clone(),
            item: ev.item,
          };
          if (pos) {
            this.particles.emitSteam(pos.x, pos.y + 0.04, pos.z, true);
          }
          break;
        }
        case 'slot_burn_warning': {
          this.sound.playBurnAlarm();
          break;
        }
        case 'slot_burnt': {
          this.sound.playWrongBuzz();
          this.shakeStrength = Math.max(this.shakeStrength, 0.012);
          if (ev.item) {
            const p = this.counter.layout.positions[ev.item];
            if (p) this.particles.emitSmoke(p.x, p.y + 0.04, p.z, true);
          }
          break;
        }
        case 'discard_burnt': {
          this.sound.stopIngredientSfx();
          this.sound.playDiscardThud();
          this.trashLidAngle = 1.3;
          this.handAction = { kind: 'discard', timer: 0, duration: 0.28 };
          break;
        }
        case 'heart_lost': {
          this.sound.playWrongBuzz();
          this.shakeStrength = 0.025;
          break;
        }
        case 'blogger_hype': {
          this.sound.playHypeFanfare();
          this.particles.emitGoldHype(0, 1.62, -1.48);
          break;
        }
        case 'gas_out': {
          this.sound.playBurnAlarm();
          this.shakeStrength = 0.015;
          break;
        }
        case 'gas_tap': {
          this.sound.playGasClang();
          this.gasRecoil = 1.0;
          break;
        }
        case 'gas_fixed': {
          this.sound.playGasIgnite();
          this.sound.playCookDoneBell();
          this.gasSwapAnim = 1.0;
          this.particles.emitSizzleBurst(0, COUNTER_Y + 0.05, -0.05);
          break;
        }
        case 'rush_hour_start': {
          this.sound.playBurnAlarm();
          break;
        }
        case 'power_outage_start': {
          this.sound.playPowerDown();
          break;
        }
        case 'power_outage_end': {
          this.sound.playPowerUp();
          break;
        }
        case 'discard': {
          this.sound.stopIngredientSfx();
          this.sound.playDiscardThud();
          this.trashLidAngle = 1.25;
          this.handAction = { kind: 'discard', timer: 0, duration: 0.28 };
          break;
        }
        case 'serve_perfect': {
          this.sound.stopIngredientSfx();
          this.sound.playChaChing(ev.combo ?? 1);
          this.handAction = { kind: 'serve', timer: 0, duration: 0.34 };
          if (ev.hypeMultiplied) {
            this.particles.emitGoldHype(0, 1.56, -1.48);
          } else {
            this.particles.emitCelebrate(0, 1.56, -1.48);
          }
          if (!this.state.raid.active) {
            this.setDangerFlash(0);
          }
          break;
        }
        case 'serve_wrong': {
          this.sound.stopIngredientSfx();
          this.sound.playWrongBuzz();
          this.shakeStrength = 0.018;
          this.handAction = { kind: 'serve', timer: 0, duration: 0.34 };
          break;
        }
        case 'customer_timeout': {
          this.sound.stopIngredientSfx();
          this.sound.playWrongBuzz();
          this.shakeStrength = 0.014;
          break;
        }
        case 'heart_lost': {
          this.setDangerFlash(0.32);
          break;
        }
        case 'stir_meat': {
          this.setDangerFlash(0);
          break;
        }
        case 'waiter_tip': {
          this.sound.playChaChing(2);
          if (this.venue.waiter) {
            const wp = this.venue.waiter.root.position;
            this.particles.emitCelebrate(wp.x, wp.y + 1.5, wp.z);
          }
          break;
        }
        case 'tutorial_complete': {
          this.sound.playFanfare();
          this.particles.emitCelebrate(0, 1.56, -1.48);
          break;
        }
        case 'night_lights_on': {
          this.sound.playLightSwitchClick();
          this.sound.playPowerUp();
          break;
        }
        case 'radio_switch': {
          this.sound.setRadioStation(this.state.radioStation, true);
          break;
        }
        case 'fever_start': {
          this.sound.playHypeFanfare();
          this.particles.emitGoldHype(0, COUNTER_Y + 0.16, -0.1);
          break;
        }
        case 'seasoning_start': {
          this.sound.playBreadPop();
          break;
        }
        case 'chili_start': {
          this.sound.playBreadPop();
          break;
        }
        case 'chili_complete': {
          this.sound.playSpiceShake();
          this.sound.playCookDoneBell();
          this.isShakingChili = false;
          this.particles.emitChiliFlakes(0, COUNTER_Y + 0.18, 0.35);
          break;
        }
        case 'spicy_reaction': {
          this.sound.playSpicyWhoosh();
          this.particles.emitGoldHype(0, 1.65, -1.52);
          break;
        }
        case 'cooler_open': {
          this.sound.playCoolerSlide();
          break;
        }
        case 'grab_drink': {
          this.sound.playBreadPop();
          break;
        }
        case 'pepsi_uncap': {
          this.sound.playSodaPopFizz();
          this.pepsiCapFlyTimer = 0.55;
          this.handAction = { kind: 'cap_flick', timer: 0, duration: 0.25 };
          break;
        }
        case 'pour_start': {
          this.sound.playBreadPop();
          break;
        }
        case 'pour_complete': {
          if (ev.perfectSugarcane) {
            this.sound.playCookDoneBell();
          } else {
            this.sound.playBreadPop();
          }
          break;
        }
        case 'pour_overflow': {
          this.sound.playSpillSplash();
          this.shakeStrength = Math.max(this.shakeStrength, 0.012);
          break;
        }
        case 'mint_added': {
          this.sound.playVeggieCrunch();
          this.sound.playCookDoneBell();
          break;
        }
        case 'hawawshi_place': {
          this.sound.playRawSizzleBurst();
          break;
        }
        case 'hawawshi_flip': {
          this.sound.playStirClack();
          this.sound.playRawSizzleBurst();
          break;
        }
        case 'hawawshi_ready_slice': {
          this.sound.playCookDoneBell();
          break;
        }
        case 'hawawshi_slice': {
          this.sound.playKnifeSlice();
          this.handAction = { kind: 'knife_slice', timer: 0, duration: 0.28 };
          break;
        }
        case 'fly_spawn': {
          this.sound.setFlyBuzz(true);
          break;
        }
        case 'fly_swat': {
          this.sound.playFlySwat();
          this.handAction = { kind: 'swat_fly', timer: 0, duration: 0.24 };
          this.sound.setFlyBuzz(this.state.flies.length > 0);
          break;
        }
        case 'pyrosol_spray': {
          this.sound.playPyrosolSpray();
          this.handAction = { kind: 'spray_pyrosol', timer: 0, duration: 0.46 };
          this.particles.emitPyrosolMist(0.2, COUNTER_Y + 0.22, 0.04);
          this.particles.emitPyrosolMist(-0.22, COUNTER_Y + 0.23, -0.06);
          this.sound.setFlyBuzz(this.state.flies.length > 0);
          break;
        }
        case 'raid_start': {
          this.sound.playRaidSiren();
          this.shakeStrength = 0.014;
          break;
        }
        case 'raid_cover_tick': {
          this.sound.playBagRustle();
          if (this.state.raid.covered) {
            this.sound.playGasClang();
            this.sound.playCookDoneBell();
            this.setDangerFlash(0);
          }
          break;
        }
        case 'raid_pass': {
          this.sound.playChaChing(2);
          this.setDangerFlash(0, true);
          break;
        }
        case 'raid_fine': {
          this.sound.playWrongBuzz();
          this.shakeStrength = 0.025;
          this.setDangerFlash(0.32);
          break;
        }
        case 'delivery_ring': {
          this.sound.playPhoneRing();
          break;
        }
        case 'delivery_accept':
        case 'delivery_pack':
        case 'delivery_seal': {
          this.sound.playBagRustle();
          this.sound.playCookDoneBell();
          break;
        }
        case 'delivery_complete': {
          this.sound.stopIngredientSfx();
          this.sound.playChaChing(3);
          this.particles.emitGoldHype(2.1, 1.45, -2.4);
          break;
        }
        case 'delivery_expired': {
          this.sound.playWrongBuzz();
          break;
        }
        case 'assistant_stir': {
          this.sound.playStirClack();
          this.assistantWaveTimer = 0.7;
          this.setDangerFlash(0);
          break;
        }
        case 'assistant_gas': {
          this.sound.playGasIgnite();
          this.gasSwapAnim = 1.0;
          this.assistantWaveTimer = 0.9;
          break;
        }
        case 'rival_start': {
          this.sound.playDistantTukTukHorn();
          this.shakeStrength = 0.01;
          break;
        }
        case 'rival_beat': {
          this.sound.playFanfare();
          this.particles.emitGoldHype(0, 1.4, -1.6);
          break;
        }
        case 'discount_toggle': {
          this.sound.playCookDoneBell();
          break;
        }
        case 'review_added': {
          this.counter.ratingSignRig.updateRating(this.state.cartRating);
          break;
        }
        case 'adam_arrive': {
          this.sound.playTaxCollectorStamp();
          break;
        }
        case 'adam_pay': {
          this.sound.playTaxCollectorStamp();
          this.sound.playChaChing(1);
          break;
        }
        case 'adam_treat': {
          this.sound.playCookDoneBell();
          this.particles.emitCelebrate(-1.16, 1.5, -1.52);
          break;
        }
        case 'dog_spawn': {
          this.sound.playDogBark(false);
          break;
        }
        case 'dog_feed': {
          this.sound.playDogBark(true);
          this.particles.emitCelebrate(-0.9, 0.7, -2.25);
          break;
        }
        case 'dog_bark_runner': {
          this.sound.playDogBark(true);
          break;
        }
        case 'runner_bolt': {
          this.sound.playWrongBuzz();
          this.shakeStrength = 0.012;
          break;
        }
        case 'aziza_throw': {
          this.sound.playAzizaWhooshBonk(false);
          break;
        }
        case 'aziza_hit': {
          this.sound.playAzizaWhooshBonk(true);
          this.sound.playChaChing(3);
          this.azizaFlyTimer = 0.42;
          this.thrownAzizaMesh.visible = true;
          this.shakeStrength = 0.02;
          this.particles.emitBonkStars(
            this.azizaFlyTarget.x,
            this.azizaFlyTarget.y,
            this.azizaFlyTarget.z,
          );
          break;
        }
        case 'runner_escaped': {
          this.sound.playWrongBuzz();
          break;
        }
        case 'day_end': {
          this.setDangerFlash(0, true);
          this.sound.stopIngredientSfx();
          this.sound.setSizzleLoop(false);
          this.sound.setFlyBuzz(false);
          this.sound.setRadioStation('off', false);
          if (this.state.summary?.passed) {
            this.sound.playFanfare();
          } else {
            this.sound.playWrongBuzz();
          }
          break;
        }
        default:
          break;
      }
    }

    this.sound.setSizzleLoop(this.state.phase === 'playing' && hasAnySizzlingSlot(this.state));
    this.sound.setFlyBuzz(this.state.phase === 'playing' && this.state.flies.length > 0);
    this.callbacks.onEvents(events);
  }

  private syncHandVisuals(): void {
    const sw = this.state.sandwich;

    // 1. Bread models (fino / baladi / kaiser)
    (['fino', 'baladi', 'kaiser'] as BreadType[]).forEach((b) => {
      this.hands.breadModels[b].group.visible = sw.bread === b;
    });

    // Close Kaiser bun top cap cleanly when burger has patty + lettuce + tomato and is NOT actively drawing tahina
    const kaiserCap = this.hands.breadModels.kaiser.topCap;
    if (kaiserCap) {
      const closed = sw.bread === 'kaiser' && isSandwichReadyToServe(sw) && !sw.tahinaDrawing;
      kaiserCap.position.set(0, closed ? 0.056 : 0.055, closed ? 0 : -0.065);
      kaiserCap.rotation.x = closed ? 0 : -0.82;
    }

    // Fit fillings & tahina neatly INSIDE the active bread opening (no floating or wild clipping!)
    if (sw.bread === 'baladi') {
      this.hands.fillingsRoot.position.set(0, -0.006, 0.022);
      this.hands.fillingsRoot.scale.set(0.95, 0.76, 0.76);
      this.hands.tahinaRoot.position.set(0, -0.005, 0.022);
      this.hands.tahinaRoot.scale.set(0.92, 0.85, 0.78);
    } else if (sw.bread === 'kaiser') {
      this.hands.fillingsRoot.position.set(0, 0.002, 0);
      this.hands.fillingsRoot.scale.set(0.92, 0.92, 0.92);
      this.hands.tahinaRoot.position.set(0, 0.015, 0);
      this.hands.tahinaRoot.scale.set(0.82, 0.9, 0.72);
    } else {
      // Custom 3D open Fino bread: align fillings & Tahina snugly inside the center groove (+Y)
      this.hands.fillingsRoot.position.set(
        FINO_CAVITY_FILLING_OFFSET.position.x,
        FINO_CAVITY_FILLING_OFFSET.position.y,
        FINO_CAVITY_FILLING_OFFSET.position.z,
      );
      this.hands.fillingsRoot.scale.set(
        FINO_CAVITY_FILLING_OFFSET.scale.x,
        FINO_CAVITY_FILLING_OFFSET.scale.y,
        FINO_CAVITY_FILLING_OFFSET.scale.z,
      );
      this.hands.tahinaRoot.position.set(
        FINO_CAVITY_FILLING_OFFSET.tahinaPosition.x,
        FINO_CAVITY_FILLING_OFFSET.tahinaPosition.y,
        FINO_CAVITY_FILLING_OFFSET.tahinaPosition.z,
      );
      this.hands.tahinaRoot.scale.set(
        FINO_CAVITY_FILLING_OFFSET.tahinaScale.x,
        FINO_CAVITY_FILLING_OFFSET.tahinaScale.y,
        FINO_CAVITY_FILLING_OFFSET.tahinaScale.z,
      );
    }

    // 2. 2-Scoop fillings inside bread
    (Object.keys(this.hands.fillings) as MenuItemId[]).forEach((id) => {
      const f = this.hands.fillings[id];
      const active = sw.item === id;
      f.scoop1.visible = active && sw.scoops >= 1;
      f.scoop2.visible = active && sw.scoops >= 2;
    });

    // 3. Burger veggies & spicy red chili flakes on sandwich
    this.hands.lettuceInHand.visible = sw.hasLettuce && !sw.isHawawshi;
    this.hands.tomatoInHand.visible = sw.hasTomato && !sw.isHawawshi;
    this.hands.chiliFlakesInHand.visible = sw.hasChili && !sw.isHawawshi;

    // Crispy sliced Hawawshi in left hand
    this.hands.heldHawawshi.visible = sw.isHawawshi;
    if (sw.isHawawshi) {
      (['fino', 'baladi', 'kaiser'] as BreadType[]).forEach((b) => {
        this.hands.breadModels[b].group.visible = false;
      });
    }

    // 4. Live creamy-white Tahina drizzle segments (12 segments)
    const litSegments = sw.hasTahina ? 12 : Math.round(sw.tahinaProgress * 12);
    for (let i = 0; i < this.hands.tahinaSegments.length; i += 1) {
      this.hands.tahinaSegments[i].visible = !sw.isHawawshi && i < litSegments;
    }

    // 5. Right-hand equipped tool (Tahina / Chili / Spices / Knife / Held Drink / Tied Pickles Bag / Tongs)
    const dp = this.state.drinkPrep;
    const holdingTahina = sw.tahinaDrawing;
    const holdingChili = !holdingTahina && sw.chiliShaking;
    const holdingSpices =
      !holdingTahina && !holdingChili && (this.state.seasoningActive || this.handAction.kind === 'spices');
    const holdingKnife = !holdingTahina && this.handAction.kind === 'knife_slice';
    const holdingPyrosol = !holdingTahina && this.handAction.kind === 'spray_pyrosol';
    const holdingPepsi =
      !holdingTahina && !holdingChili && !holdingSpices && !holdingKnife && !holdingPyrosol &&
      dp.activeDrink === 'pepsi';
    const holdingWater =
      !holdingTahina && !holdingChili && !holdingSpices && !holdingKnife && !holdingPyrosol &&
      dp.activeDrink === 'water' && dp.readyToServe;
    const holdingSugarcane =
      !holdingTahina && !holdingChili && !holdingSpices && !holdingKnife && !holdingPyrosol &&
      dp.activeDrink === 'sugarcane' && dp.readyToServe;
    const holdingMintTea =
      !holdingTahina && !holdingChili && !holdingSpices && !holdingKnife && !holdingPyrosol &&
      dp.activeDrink === 'mint_tea' && dp.readyToServe;
    const holdingCoffee =
      !holdingTahina && !holdingChili && !holdingSpices && !holdingKnife && !holdingPyrosol &&
      isCoffeeDrink(dp.activeDrink) && dp.readyToServe;
    const holdingAnyDrink =
      holdingPepsi || holdingWater || holdingSugarcane || holdingMintTea || holdingCoffee;

    const usingTongsTemporarily =
      this.handAction.kind === 'scoop' ||
      this.handAction.kind === 'stir' ||
      this.handAction.kind === 'veggie' ||
      this.handAction.kind === 'drop_raw';
    const holdingPickleBag =
      !holdingTahina &&
      !holdingChili &&
      !holdingSpices &&
      !holdingKnife &&
      !holdingPyrosol &&
      !holdingAnyDrink &&
      !usingTongsTemporarily &&
      this.state.pickleBag === 'tied';

    this.hands.heldTahinaBottle.visible = holdingTahina;
    this.hands.heldChiliJar.visible = holdingChili;
    this.hands.heldSpicesJar.visible = holdingSpices;
    this.hands.heldPyrosolCan.visible = holdingPyrosol;
    this.hands.heldKnife.visible = holdingKnife;
    this.hands.heldPepsiBottle.visible = holdingPepsi;
    this.hands.heldWaterBottle.visible = holdingWater;
    this.hands.heldSugarcaneCup.visible = holdingSugarcane;
    this.hands.heldMintTeaCup.visible = holdingMintTea;
    this.hands.heldCoffeeCup.visible = holdingCoffee;
    this.hands.heldPickleBag.visible = holdingPickleBag;
    this.hands.tongsGroup.visible =
      !holdingTahina &&
      !holdingChili &&
      !holdingSpices &&
      !holdingKnife &&
      !holdingPyrosol &&
      !holdingAnyDrink &&
      !holdingPickleBag;

    if (holdingPepsi && this.pepsiCapFlyTimer <= 0) {
      this.hands.pepsiCapMesh.visible = !dp.pepsiUncapped;
      this.hands.pepsiCapMesh.position.set(0, 0.136, 0);
      this.hands.pepsiCapMesh.rotation.set(0, 0, 0);
    }

    this.counter.tahinaCounterBottle.visible = !holdingTahina;
    this.counter.spicesCounterJar.visible = !holdingSpices;
    this.counter.chiliCounterJar.visible = !holdingChili;
    this.counter.pyrosolCounterCan.visible = !holdingPyrosol;

    // 6. Pickles Counter Open Bag state (open on counter -> filled with pickles -> lifted when tied)
    const showCounterBag =
      this.state.pickleBag === 'open' || this.state.pickleBag === 'filled';
    this.counter.counterOpenBag.visible = showCounterBag;
    if (this.state.pickleBag === 'open') {
      this.counter.counterOpenBag.position.set(0, 0.032, 0);
      this.counter.counterOpenBag.scale.set(1, 1, 1);
      this.counter.counterBagTop.scale.set(1, 1, 1);
      this.counter.counterBagTop.rotation.y = 0;
      this.counter.counterBagPickles.visible = false;
    } else if (this.state.pickleBag === 'filled') {
      const pouredIn =
        this.handAction.kind !== 'pickle_scoop' ||
        this.handAction.timer >= this.handAction.duration * 0.58;
      this.counter.counterBagPickles.visible = pouredIn;
    }
  }

  private syncGriddleVisuals(dt: number): void {
    const t = this.elapsed;

    // Griddle ember flame extinguishes when gas runs out, turns electric blue-gold in Fever Mode!
    if (this.state.gasOut) {
      this.counter.griddleEmberMat.color.setHex(0x27272a);
      this.counter.griddleEmberMat.emissive.setHex(0x000000);
      this.counter.griddleEmberMat.emissiveIntensity = 0;
    } else if (this.state.feverTimer > 0) {
      const pulse = 2.0 + Math.sin(t * 22) * 0.65;
      this.counter.griddleEmberMat.color.setHex(0x38bdf8);
      this.counter.griddleEmberMat.emissive.setHex(0xf59e0b);
      this.counter.griddleEmberMat.emissiveIntensity = pulse;
    } else {
      const flicker = 1.35 + Math.sin(t * 14) * 0.25;
      this.counter.griddleEmberMat.color.setHex(0xff5722);
      this.counter.griddleEmberMat.emissive.setHex(0xff4500);
      this.counter.griddleEmberMat.emissiveIntensity = flicker;
    }

    // Permanent 3D Egyptian Gas Cylinder tucked under front-left cart bay (ALWAYS visible — never spawns from thin air!)
    const gp = this.counter.layout.positions.gas_cylinder!;
    this.counter.gasCylinderGroup.visible = true;
    if (this.gasRecoil > 0) {
      this.gasRecoil = Math.max(0, this.gasRecoil - Math.max(dt, 0.016) * 6.0);
    }
    if (this.gasSwapAnim > 0) {
      this.gasSwapAnim = Math.max(0, this.gasSwapAnim - Math.max(dt, 0.016) * 3.4);
    }

    if (this.state.gasOut) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 10);
      const shakeX = Math.sin(t * 42) * 0.011;
      const shakeZ = Math.cos(t * 36) * 0.008;
      const scale = 1.0 + pulse * 0.035 - this.gasRecoil * 0.1;
      this.counter.gasCylinderGroup.scale.set(scale, 1 - this.gasRecoil * 0.08, scale);
      this.counter.gasCylinderGroup.position.set(
        gp.x + shakeX,
        gp.y + this.gasRecoil * 0.025,
        gp.z + shakeZ,
      );
      this.counter.gasCylinderGroup.rotation.z = Math.sin(t * 28) * 0.045;
      this.counter.gasCylinderMat.emissive.setHex(0xea580c);
      this.counter.gasCylinderMat.emissiveIntensity = 0.1 + pulse * 0.32;
      this.counter.gasOutlineMesh.visible = true;
      (this.counter.gasOutlineMesh.material as THREE.MeshBasicMaterial).opacity = 0.35 + pulse * 0.45;

      // Subtle hissing gas puff from the valve while empty
      if (dt > 0) {
        this.gasHissTimer += dt;
        if (this.gasHissTimer >= 0.28) {
          this.gasHissTimer = 0;
          this.particles.emitSteam(gp.x + 0.01, gp.y + 0.48, gp.z + 0.02, false);
        }
      }
    } else {
      // Smooth quick drop-in animation right after swapping cylinder, then rests naturally under cart
      const swapDrop = this.gasSwapAnim > 0 ? Math.sin(this.gasSwapAnim * Math.PI) * 0.08 : 0;
      const swapRot = this.gasSwapAnim > 0 ? this.gasSwapAnim * Math.PI * 0.5 : 0;
      this.counter.gasCylinderGroup.scale.setScalar(1);
      this.counter.gasCylinderGroup.position.set(gp.x, gp.y + swapDrop, gp.z);
      this.counter.gasCylinderGroup.rotation.set(0, swapRot, 0);
      this.counter.gasCylinderMat.emissive.setHex(0x000000);
      this.counter.gasCylinderMat.emissiveIntensity = 0;
      this.counter.gasOutlineMesh.visible = false;
    }

    for (const id of this.state.unlockedItems) {
      const slot = this.state.griddle[id];
      const visual = this.counter.slots[id];
      if (!slot || !visual) continue;

      const cfg = MENU_CONFIG[id];
      const burningWarn = isSlotBurnWarning(slot);

      // Update serving piles
      for (let i = 0; i < visual.servings.length; i += 1) {
        const pile = visual.servings[i];
        if (slot.phase === 'ready' || slot.phase === 'burnt') {
          pile.visible = i < Math.max(1, slot.stock);
          pile.position.y = cfg.isFryer ? 0.105 : 0;
        } else if (slot.phase === 'empty') {
          pile.visible = false;
        } else {
          pile.visible = true;
          const jiggle =
            slot.phase === 'cooking' && !this.state.gasOut
              ? Math.abs(Math.sin(t * 28 + i * 1.7)) * 0.008
              : 0;
          pile.position.y = (cfg.isFryer ? 0.105 : 0) + jiggle;
        }
      }

      // Raw -> Cooked -> Warning -> Charred Black color
      _rawColor.setHex(cfg.rawColor);
      _cookedColor.setHex(id === 'kofta' ? 0xdcc2b0 : cfg.cookedColor);
      if (slot.phase === 'burnt') {
        visual.meatMat.color.setHex(0x171412);
      } else if (slot.phase === 'raw') {
        visual.meatMat.color.copy(_rawColor);
      } else if (slot.phase === 'cooking') {
        visual.meatMat.color.copy(_rawColor).lerp(_cookedColor, slot.cookProgress);
      } else if (burningWarn) {
        const burnPct = 1 - slot.burnTimer / 5;
        visual.meatMat.color.copy(_cookedColor).lerp(_outageNightColor, burnPct * 0.55);
      } else {
        visual.meatMat.color.copy(_cookedColor);
      }

      // Subtle tray highlight when empty, raw, warning, or burnt
      if (slot.phase === 'burnt') {
        const pulse = 0.5 + 0.5 * Math.sin(t * 10);
        visual.trayGlowMat.emissive.setHex(0x7f1d1d);
        visual.trayGlowMat.emissiveIntensity = 0.25 + pulse * 0.3;
      } else if (burningWarn) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 14);
        visual.trayGlowMat.emissive.setHex(0xef4444);
        visual.trayGlowMat.emissiveIntensity = 0.35 + pulse * 0.45;
      } else if (slot.phase === 'empty') {
        const pulse = 0.5 + 0.5 * Math.sin(t * 6);
        visual.trayGlowMat.emissive.setHex(0xb91c1c);
        visual.trayGlowMat.emissiveIntensity = 0.2 + pulse * 0.25;
      } else if (slot.phase === 'raw') {
        const pulse = 0.5 + 0.5 * Math.sin(t * 8);
        visual.trayGlowMat.emissive.setHex(0xd97706);
        visual.trayGlowMat.emissiveIntensity = 0.28 + pulse * 0.35;
      } else if (slot.phase === 'cooking') {
        visual.trayGlowMat.emissive.setHex(this.state.gasOut ? 0x1e293b : 0xea580c);
        visual.trayGlowMat.emissiveIntensity = this.state.gasOut ? 0.1 : 0.22;
      } else {
        visual.trayGlowMat.emissive.setHex(cfg.isFryer ? 0x6b4508 : 0x000000);
        visual.trayGlowMat.emissiveIntensity = cfg.isFryer ? 0.2 : 0;
      }

      // Update 4 tiny glowing 3D stock dots on front rim of each slot
      for (let p = 0; p < visual.stockPips.length; p += 1) {
        const pipMat = visual.stockPips[p].material as THREE.MeshStandardMaterial;
        if (slot.phase === 'burnt') {
          const pulse = 0.5 + 0.5 * Math.sin(t * 12);
          pipMat.color.setHex(0x18181b);
          pipMat.emissive.setHex(0x991b1b);
          pipMat.emissiveIntensity = 0.3 + pulse * 0.8;
        } else if (slot.phase === 'ready') {
          const lit = p < slot.stock;
          if (burningWarn && lit) {
            const pulse = 0.5 + 0.5 * Math.sin(t * 14);
            pipMat.color.setHex(0xf97316);
            pipMat.emissive.setHex(0xef4444);
            pipMat.emissiveIntensity = 0.6 + pulse * 1.1;
          } else {
            pipMat.color.setHex(lit ? 0xffd54f : 0x35302c);
            pipMat.emissive.setHex(lit ? 0xffb300 : 0x000000);
            pipMat.emissiveIntensity = lit ? 1.3 : 0;
          }
        } else if (slot.phase === 'cooking') {
          const lit = p < Math.ceil(slot.cookProgress * 4);
          pipMat.color.setHex(lit ? 0xfb923c : 0x35302c);
          pipMat.emissive.setHex(lit ? 0xf97316 : 0x000000);
          pipMat.emissiveIntensity = lit ? 1.25 : 0;
        } else if (slot.phase === 'raw') {
          const pulse = 0.5 + 0.5 * Math.sin(t * 9 + p);
          pipMat.color.setHex(0xfbbf24);
          pipMat.emissive.setHex(0xd97706);
          pipMat.emissiveIntensity = 0.4 + pulse * 0.9;
        } else {
          // empty
          const pulse = 0.5 + 0.5 * Math.sin(t * 7);
          pipMat.color.setHex(0xef4444);
          pipMat.emissive.setHex(0xdc2626);
          pipMat.emissiveIntensity = 0.25 + pulse * 0.75;
        }
      }
    }

    // Ambient griddle steam & dark burning/charred smoke particles
    if (dt > 0) {
      this.steamTimer += dt;
      if (this.steamTimer >= 0.22) {
        this.steamTimer = 0;
        for (const id of this.state.unlockedItems) {
          const slot = this.state.griddle[id];
          const pos = this.counter.layout.positions[id];
          if (!slot || !pos) continue;
          if (slot.phase === 'burnt') {
            this.particles.emitSmoke(pos.x, pos.y + 0.04, pos.z, true);
          } else if (isSlotBurnWarning(slot)) {
            this.particles.emitSmoke(pos.x, pos.y + 0.04, pos.z, false);
          } else if (slot.phase === 'cooking' && !this.state.gasOut) {
            this.particles.emitSteam(pos.x, pos.y + 0.04, pos.z, true);
          } else if (slot.phase === 'ready' && slot.stock > 0 && !this.state.gasOut && Math.random() < 0.25) {
            this.particles.emitSteam(pos.x, pos.y + 0.03, pos.z, false);
          }
        }
      }
    }
  }

  private clearAllCustomerRigs(): void {
    this.customerRigs.forEach((rig) => {
      this.scene.remove(rig.root);
      disposeObjectTree(rig.root);
    });
    this.customerRigs.clear();
    if (this.departingRig) {
      this.scene.remove(this.departingRig.rig.root);
      disposeObjectTree(this.departingRig.rig.root);
      this.departingRig = null;
    }
  }

  private clearRunnerRig(): void {
    if (this.runnerRig) {
      this.scene.remove(this.runnerRig.root);
      disposeObjectTree(this.runnerRig.root);
      this.runnerRig = null;
    }
  }

  private syncCommunityRigs(dt: number): void {
    const t = this.elapsed;
    const isPlaying = this.state.phase === 'playing';

    // 1) Farida — Rating Signboard visibility & live score + Rival Cart across the street
    const showFarida = this.state.communityToggles.farida;
    this.counter.ratingSignRig.group.visible = showFarida;
    if (showFarida) {
      this.counter.ratingSignRig.updateRating(this.state.cartRating);
    }
    const showRival = isPlaying && showFarida && this.state.rivalCart.active;
    this.rivalCartRig.root.visible = showRival;
    if (showRival) {
      this.rivalCartRig.beaconMat.emissiveIntensity = 0.6 + Math.abs(Math.sin(t * 6.5)) * 1.6;
    }

    // 2) Adam Ayman — Tax Collector Adam beside the cart
    const tc = this.state.taxCollector;
    const showAdam = isPlaying && this.state.communityToggles.adam && tc.active;
    this.taxCollectorAdamRig.root.visible = showAdam;
    if (showAdam) {
      const p = tc.arrivalProgress;
      const x = THREE.MathUtils.lerp(-2.8, -1.14, p);
      this.taxCollectorAdamRig.root.position.set(x, 0, -1.52);
      this.taxCollectorAdamRig.root.rotation.y = tc.leaving ? -Math.PI * 0.5 : 0.42;
      const walking = p < 0.98;
      const stride = walking ? Math.sin(t * 14) : 0;
      this.taxCollectorAdamRig.leftLeg.rotation.x = stride * 0.45;
      this.taxCollectorAdamRig.rightLeg.rotation.x = -stride * 0.45;
      this.taxCollectorAdamRig.body.position.y = 0.08 + Math.abs(stride) * 0.03 + Math.sin(t * 3.2) * 0.01;
      this.taxCollectorAdamRig.head.rotation.y = Math.sin(t * 2.1) * 0.12;
      this.taxCollectorAdamRig.clipboardArm.rotation.x = -0.92 + Math.sin(t * 4.5) * 0.07;
    }

    // 3) Adam Ayman — Stray Dogs wandering near the cart
    const dogs = isPlaying && this.state.communityToggles.adam ? this.state.strayDogs : [];
    for (let i = 0; i < this.strayDogRigs.length; i += 1) {
      const rig = this.strayDogRigs[i];
      const dog = dogs[i];
      if (!dog) {
        rig.root.visible = false;
        continue;
      }
      rig.root.visible = true;
      const wanderX = dog.x + Math.sin(t * (dog.friendly ? 1.5 : 0.85) + i * 2.1) * 0.22;
      rig.root.position.set(wanderX, 0, dog.z);
      rig.root.rotation.y = dog.facing + Math.sin(t * 1.1 + i) * 0.28;
      rig.collar.visible = dog.friendly;
      const wagSpeed = dog.friendly ? 18 : 5;
      rig.tail.rotation.z = Math.sin(t * wagSpeed + i) * (dog.friendly ? 0.65 : 0.22);
      const hop = dog.friendly ? Math.abs(Math.sin(t * 7.5 + i)) * 0.045 : Math.abs(Math.sin(t * 4 + i)) * 0.018;
      rig.body.position.y = hop;
      rig.head.rotation.x = dog.friendly ? -0.18 : Math.sin(t * 8 + i) * 0.1;
    }

    // 4) Yassin — Aziza wooden stick + Fleeing Dine-and-Dash Runner + Thrown Aziza projectile
    const showAziza = this.state.communityToggles.yassin;
    this.counter.azizaStickGroup.visible = showAziza && this.azizaFlyTimer <= 0;
    if (showAziza) {
      const urgent = Boolean(this.state.runner?.active);
      const azBaseY = this.counter.layout.positions.aziza_stick?.y ?? 0.345;
      this.counter.azizaGlowMat.emissiveIntensity = urgent
        ? 0.9 + Math.abs(Math.sin(t * 11)) * 1.6
        : 0.2;
      this.counter.azizaStickGroup.position.y =
        azBaseY + (urgent ? Math.abs(Math.sin(t * 10)) * 0.032 : 0);
    }

    const runner = isPlaying && showAziza ? this.state.runner : null;
    if (runner && runner.active) {
      if (!this.runnerRig) {
        this.runnerRig = buildCustomerMesh(runner.appearance, this.textures, 'rushed');
        this.scene.add(this.runnerRig.root);
      }
      const p = runner.progress;
      const rx = THREE.MathUtils.lerp(0.15, 2.95, p);
      const rz = THREE.MathUtils.lerp(-1.68, -4.4, p);
      this.runnerRig.root.position.set(rx, 0, rz);
      this.runnerRig.root.rotation.y = Math.PI * 0.62;
      const sprint = Math.sin(t * (runner.slowedByDog ? 14 : 24));
      this.runnerRig.leftLeg.rotation.x = sprint * 0.78;
      this.runnerRig.rightLeg.rotation.x = -sprint * 0.78;
      this.runnerRig.leftArm.rotation.x = -sprint * 0.72;
      this.runnerRig.rightArm.rotation.x = sprint * 0.72;
      this.runnerRig.body.position.y = 0.08 + Math.abs(sprint) * 0.09;
    } else if (this.runnerRig) {
      this.clearRunnerRig();
    }

    if (this.azizaFlyTimer > 0) {
      this.azizaFlyTimer = Math.max(0, this.azizaFlyTimer - Math.max(dt, 0.001));
      const flyP = 1 - this.azizaFlyTimer / 0.42;
      const startPos = this.counter.layout.positions.aziza_stick;
      const sx = startPos ? startPos.x : -0.35;
      const sy = COUNTER_Y + 0.18;
      const sz = startPos ? startPos.z : 0.36;
      const arcY = Math.sin(flyP * Math.PI) * 0.55;
      this.thrownAzizaMesh.visible = this.azizaFlyTimer > 0.01;
      this.thrownAzizaMesh.position.set(
        THREE.MathUtils.lerp(sx, this.azizaFlyTarget.x, flyP),
        THREE.MathUtils.lerp(sy, this.azizaFlyTarget.y, flyP) + arcY,
        THREE.MathUtils.lerp(sz, this.azizaFlyTarget.z, flyP),
      );
      this.thrownAzizaMesh.rotation.set(flyP * 14, flyP * 18, flyP * 10);
    } else {
      this.thrownAzizaMesh.visible = false;
    }

    // 5) Soska — Silent Street Hustler (المنادي الأخرس / مجنون الحارة) — pure wild waving & jumping, zero text!
    const showHustler =
      this.state.communityToggles.soska &&
      (this.state.silentHustlerUnlocked || this.progress.silentHustlerUnlocked);
    this.silentHustlerRig.root.visible = showHustler;
    if (showHustler) {
      const jump = Math.abs(Math.sin(t * 7.2));
      const wave = Math.sin(t * 11.5);
      this.silentHustlerRig.body.position.y = 0.08 + jump * 0.22;
      this.silentHustlerRig.root.rotation.y = -0.58 + Math.sin(t * 2.4) * 0.35;
      this.silentHustlerRig.leftArm.rotation.x = -2.4 + wave * 0.55;
      this.silentHustlerRig.leftArm.rotation.z = -0.35 + Math.cos(t * 10) * 0.25;
      this.silentHustlerRig.rightArm.rotation.x = -2.4 - wave * 0.55;
      this.silentHustlerRig.rightArm.rotation.z = 0.35 - Math.cos(t * 10) * 0.25;
      this.silentHustlerRig.leftLeg.rotation.x = jump * 0.32;
      this.silentHustlerRig.rightLeg.rotation.x = -jump * 0.32;
      this.silentHustlerRig.head.rotation.z = Math.sin(t * 9.5) * 0.18;
    }
  }

  private syncQueueRigs(dt: number, snapPositions: boolean): void {
    const activeIds = new Set<number>();

    // Handle departing customer rig transfer
    if (this.state.departingCustomer) {
      const dep = this.state.departingCustomer;
      if (!this.departingRig || this.departingRig.id !== dep.id) {
        if (this.departingRig) {
          this.scene.remove(this.departingRig.rig.root);
          disposeObjectTree(this.departingRig.rig.root);
          this.departingRig = null;
        }
        const existing = this.customerRigs.get(dep.id);
        if (existing) {
          this.customerRigs.delete(dep.id);
          this.departingRig = { id: dep.id, rig: existing };
        }
      }

      if (this.departingRig) {
        const rig = this.departingRig.rig;
        const p = Math.min(1, dep.transitionProgress);
        const targetX = p * 3.1;
        rig.root.position.set(targetX, 0, -1.58 - p * 0.4);
        rig.root.rotation.y = Math.PI * 0.45;
        const happy = dep.status === 'leaving_happy';
        rig.body.position.y = 0.08 + (happy ? Math.abs(Math.sin(p * Math.PI * 3)) * 0.16 : 0);
        rig.leftLeg.rotation.x = Math.sin(this.elapsed * 16) * 0.55;
        rig.rightLeg.rotation.x = -Math.sin(this.elapsed * 16) * 0.55;
        rig.leftArm.rotation.x = happy ? -2.2 : 0.25;
        rig.rightArm.rotation.x = happy ? -2.2 : -0.25;
        rig.head.rotation.z = happy ? 0 : Math.sin(this.elapsed * 22) * 0.16;
      }
    } else if (this.departingRig) {
      this.scene.remove(this.departingRig.rig.root);
      disposeObjectTree(this.departingRig.rig.root);
      this.departingRig = null;
    }

    // Sync visible 3D queue (up to 4 customers standing in line!)
    const damp = snapPositions ? 1 : 1 - Math.exp(-7.5 * Math.max(dt, 0.001));
    for (let idx = 0; idx < this.state.queue.length; idx += 1) {
      const cust = this.state.queue[idx];
      activeIds.add(cust.id);
      let rig = this.customerRigs.get(cust.id);
      const slot = QUEUE_SLOTS[Math.min(idx, QUEUE_SLOTS.length - 1)];

      if (!rig) {
        rig = buildCustomerMesh(cust.appearance, this.textures, cust.customerType);
        if (snapPositions) {
          rig.root.position.set(slot.x, 0, slot.z);
        } else {
          // Enter smoothly from the back of the line
          rig.root.position.set(slot.x, 0, slot.z - 1.35);
        }
        this.scene.add(rig.root);
        this.customerRigs.set(cust.id, rig);
      }

      const dx = slot.x - rig.root.position.x;
      const dz = slot.z - rig.root.position.z;
      const dist = Math.hypot(dx, dz);

      rig.root.position.x += dx * damp;
      rig.root.position.z += dz * damp;

      // Face smoothly toward the cart counter
      const targetRotY = idx === 0 ? 0 : Math.atan2(-rig.root.position.x * 0.35, 2.2);
      rig.root.rotation.y += (targetRotY - rig.root.rotation.y) * damp;

      if (dist > 0.04) {
        // Walking forward in the queue
        const walkSpeed = this.state.rushHourActive ? 17 : 13;
        const walk = Math.sin(this.elapsed * walkSpeed + idx * 1.3);
        rig.leftLeg.rotation.x = walk * 0.45;
        rig.rightLeg.rotation.x = -walk * 0.45;
        rig.leftArm.rotation.x = -walk * 0.3;
        rig.rightArm.rotation.x = cust.customerType === 'blogger' ? -1.35 : walk * 0.3;
        rig.body.position.y = 0.08 + Math.abs(walk) * 0.04;
        rig.head.rotation.set(0, 0, 0);
      } else {
        // Waiting gently in place (with distinct special customer idle animations!)
        rig.leftLeg.rotation.x *= 0.85;
        rig.rightLeg.rotation.x *= 0.85;
        const idleFreq = cust.customerType === 'rushed' ? 6.8 : 2.8;
        const idleBob = Math.sin(this.elapsed * idleFreq + idx * 1.9);
        rig.body.position.y = 0.08 + idleBob * (cust.customerType === 'rushed' ? 0.024 : 0.014);

        if (cust.customerType === 'blogger') {
          // Blogger raises right arm holding glowing smartphone aimed directly at cart!
          rig.rightArm.rotation.x = -1.42 + Math.sin(this.elapsed * 2.2) * 0.05;
          rig.rightArm.rotation.z = -0.18 + Math.sin(this.elapsed * 1.7) * 0.06;
          rig.leftArm.rotation.x = -0.15 + idleBob * 0.06;
          rig.head.rotation.set(0, Math.sin(this.elapsed * 1.8) * 0.15, 0);
          if (rig.phoneRecMat) {
            const blink = Math.sin(this.elapsed * 9) > 0 ? 2.6 : 0.3;
            rig.phoneRecMat.emissiveIntensity = blink;
          }
        } else if (idx === 0 && cust.patience < 0.32) {
          // Impatient tapping & head shake at counter!
          rig.head.rotation.z = Math.sin(this.elapsed * 11) * 0.1;
          rig.leftArm.rotation.x = -0.35 + Math.sin(this.elapsed * 9) * 0.12;
          rig.rightArm.rotation.x = -0.35 - Math.sin(this.elapsed * 9) * 0.12;
        } else if (cust.customerType === 'rushed') {
          rig.head.rotation.set(0, Math.sin(this.elapsed * 4.5) * 0.16, Math.sin(this.elapsed * 6) * 0.04);
          rig.leftArm.rotation.x = -0.22 + Math.sin(this.elapsed * 8) * 0.1;
          rig.rightArm.rotation.x = -0.22 - Math.sin(this.elapsed * 8) * 0.1;
          if (rig.sweatDrop) {
            rig.sweatDrop.position.y = 0.085 - ((this.elapsed * 0.22) % 0.055);
          }
        } else {
          rig.head.rotation.set(0, Math.sin(this.elapsed * 1.4 + idx) * 0.12, 0);
          rig.leftArm.rotation.x = -0.08 + idleBob * 0.05;
          rig.rightArm.rotation.x = -0.08 - idleBob * 0.05;
        }
      }
    }

    // Remove any orphaned rigs
    this.customerRigs.forEach((rig, id) => {
      if (!activeIds.has(id)) {
        this.scene.remove(rig.root);
        disposeObjectTree(rig.root);
        this.customerRigs.delete(id);
      }
    });
  }

  private updateHandsAnimation(dt: number): void {
    const t = this.elapsed;
    const sw = this.state.sandwich;
    const holdingBread = sw.bread !== null;
    const landscapeSpread = this.landscapeMode ? 0.036 : 0;

    // Base rest poses in camera-local space
    let lx = (holdingBread ? -0.115 : -0.19) - landscapeSpread;
    let ly = holdingBread ? -0.255 : -0.325;
    let lz = holdingBread ? -0.49 : -0.5;
    let lRotX = holdingBread ? (sw.bread === 'baladi' ? 0.32 : 0.2) : 0.05;
    let lRotZ = holdingBread ? -0.06 : 0.04;

    const holdingPicklesInHand = this.hands.heldPickleBag.visible;
    let rx = (holdingPicklesInHand ? 0.118 : 0.165) + landscapeSpread;
    let ry = holdingPicklesInHand ? -0.195 : -0.265;
    let rz = holdingPicklesInHand ? -0.45 : -0.47;
    let rRotX = holdingPicklesInHand ? 0.12 : 0.08;
    let rRotY = holdingPicklesInHand ? -0.06 : 0.1;
    let rRotZ = holdingPicklesInHand ? 0.18 : 0;

    // Subtle idle breathing
    ly += Math.sin(t * 2.4) * 0.004;
    ry += Math.cos(t * 2.1) * 0.004;

    let jawOpen = 0.12;
    let showPayload = false;

    const dp = this.state.drinkPrep;

    // Always advance active handAction timer even if an overlay pose is active so actions like spray_pyrosol never freeze!
    const hasInteractiveOverlayPose =
      sw.tahinaDrawing ||
      sw.chiliShaking ||
      this.state.seasoningActive ||
      (dp.activeDrink === 'pepsi' && !dp.pepsiUncapped);
    if (hasInteractiveOverlayPose && this.handAction.kind !== 'idle') {
      this.handAction.timer += dt;
      if (this.handAction.timer >= this.handAction.duration) {
        this.handAction.kind = 'idle';
        this.syncHandVisuals();
      }
    }

    // Interactive Manual Tahina Drawing Pose!
    if (sw.tahinaDrawing) {
      // Tilt the open sandwich cleanly into center-lower view so both bread & bottle are clearly visible
      lx = -0.025;
      ly = -0.175;
      lz = -0.45;
      lRotX = 0.3;
      lRotZ = -0.04;

      // Keep right arm on the right side while angling the Tahina bottle nozzle right above the meat
      const clampedX = Math.max(-0.55, Math.min(0.55, this.tahinaCursorX));
      const clampedY = Math.max(-0.55, Math.min(0.55, this.tahinaCursorY));
      rx = 0.135 + clampedX * 0.065;
      ry = -0.055 + clampedY * 0.032 + (this.isDrawingTahina ? -0.012 : 0.008);
      rz = -0.455;
      rRotX = -0.18;
      rRotY = 0.25;
      rRotZ = 0.48 + clampedX * 0.22;
    } else if (sw.chiliShaking) {
      // Hold sandwich center-left while shaking red chili jar left-right above the meat
      lx = -0.03;
      ly = -0.185;
      lz = -0.45;
      lRotX = 0.28;

      const shakeX = Math.max(-0.55, Math.min(0.55, this.tahinaCursorX));
      rx = 0.08 + shakeX * 0.08 + (this.isShakingChili ? Math.sin(t * 28) * 0.018 : 0);
      ry = -0.055 + (this.isShakingChili ? Math.cos(t * 26) * 0.014 : 0);
      rz = -0.455;
      rRotX = -0.22;
      rRotZ = 0.42 + shakeX * 0.32;
    } else if (this.state.seasoningActive) {
      // Hold spice jar over the sizzling griddle & shake left-right
      const shakeX = Math.max(-0.6, Math.min(0.6, this.tahinaCursorX));
      rx = 0.04 + shakeX * 0.1 + (this.isShakingSpices ? Math.sin(t * 28) * 0.02 : 0);
      ry = -0.11 + (this.isShakingSpices ? Math.cos(t * 24) * 0.014 : 0);
      rz = -0.56;
      rRotX = -0.24;
      rRotZ = 0.35 + shakeX * 0.35;
    } else if (dp.activeDrink === 'pepsi' && !dp.pepsiUncapped) {
      // Raise Pepsi bottle prominently into foreground so player can swipe UP to flick the cap off!
      rx = 0.055;
      ry = -0.115;
      rz = -0.42;
      rRotX = 0.04;
      rRotY = -0.12;
      rRotZ = 0.08;
    } else if (this.handAction.kind !== 'idle') {
      this.handAction.timer += dt;
      const p = Math.min(1, this.handAction.timer / this.handAction.duration);

      if (this.handAction.kind === 'grab_bread') {
        const arc = Math.sin(p * Math.PI);
        lx -= (1 - p) * 0.16;
        ly += arc * 0.05;
      } else if (this.handAction.kind === 'scoop') {
        // Tactile 2-phase scoop: dip tongs into tray -> pinch payload -> swing over bread & drop!
        const mat = this.hands.tongsPayload.material as THREE.MeshStandardMaterial;
        if (this.handAction.colorHex !== undefined) {
          mat.color.setHex(this.handAction.colorHex);
        }

        if (p < 0.45) {
          const u = p / 0.45;
          const dip = Math.sin(u * Math.PI * 0.5);
          const targetX = this.handAction.targetPos
            ? Math.max(-0.22, Math.min(0.22, this.handAction.targetPos.x * 0.38))
            : 0.02;
          rx = THREE.MathUtils.lerp(0.145, targetX, dip);
          ry = THREE.MathUtils.lerp(-0.225, -0.285, dip);
          rz = THREE.MathUtils.lerp(-0.47, -0.66, dip);
          rRotX = -0.35 * dip;
          jawOpen = u < 0.65 ? 0.28 : 0.03;
          showPayload = u >= 0.65;
        } else {
          const u = (p - 0.45) / 0.55;
          const arc = Math.sin(u * Math.PI);
          const targetX = this.handAction.targetPos
            ? Math.max(-0.22, Math.min(0.22, this.handAction.targetPos.x * 0.38))
            : 0.02;
          rx = THREE.MathUtils.lerp(targetX, -0.025, Math.min(1, u * 1.35));
          ry = -0.175 + arc * 0.075;
          rz = THREE.MathUtils.lerp(-0.66, -0.45, Math.min(1, u * 1.3));
          rRotX = -0.25 * (1 - u);
          rRotY = 0.25 * Math.sin(u * Math.PI);
          showPayload = u < 0.72;
          jawOpen = u < 0.72 ? 0.03 : 0.24;
          // Left hand catches the scooped meat with a juicy pop bounce!
          if (u > 0.68) {
            const catchBounce = Math.sin(((u - 0.68) / 0.32) * Math.PI);
            ly -= catchBounce * 0.018;
          }
        }
      } else if (this.handAction.kind === 'stir') {
        // Brisk two-flick tongs stir over the sizzling griddle tray!
        const dip = Math.sin(p * Math.PI);
        const sweep = Math.sin(p * Math.PI * 4) * 0.065;
        const targetX = this.handAction.targetPos
          ? Math.max(-0.22, Math.min(0.22, this.handAction.targetPos.x * 0.38))
          : 0.02;
        rx = THREE.MathUtils.lerp(0.145, targetX, dip) + sweep;
        ry = THREE.MathUtils.lerp(-0.225, -0.275, dip);
        rz = THREE.MathUtils.lerp(-0.47, -0.64, dip);
        rRotX = -0.32 * dip;
        rRotZ = sweep * 4.5;
        jawOpen = 0.18 + Math.abs(Math.sin(p * Math.PI * 4)) * 0.1;
      } else if (this.handAction.kind === 'veggie') {
        const arc = Math.sin(p * Math.PI);
        rx = THREE.MathUtils.lerp(0.12, -0.04, arc);
        ry = -0.18 + arc * 0.09;
        rz = -0.46 - arc * 0.06;
        jawOpen = 0.05;
      } else if (this.handAction.kind === 'drop_raw') {
        const arc = Math.sin(p * Math.PI);
        rx -= arc * 0.14;
        ry += arc * 0.05;
        rz -= arc * 0.18;
        rRotX -= arc * 0.4;
      } else if (this.handAction.kind === 'spices') {
        const arc = Math.sin(p * Math.PI);
        rx = THREE.MathUtils.lerp(0.14, -0.02, arc);
        ry = -0.11 + Math.sin(p * Math.PI * 6) * 0.032;
        rz = -0.58;
        rRotZ = Math.sin(p * Math.PI * 6) * 0.28;
      } else if (this.handAction.kind === 'pickle_open') {
        const arc = Math.sin(p * Math.PI);
        rx = THREE.MathUtils.lerp(0.145, 0.23, arc);
        ry = -0.22 - arc * 0.03;
        rz = -0.47 - arc * 0.08;
        rRotX = -0.25 * arc;
        const popScale = 0.4 + Math.min(1, p * 1.35) * 0.6;
        this.counter.counterOpenBag.scale.set(popScale, popScale, popScale);
      } else if (this.handAction.kind === 'pickle_scoop') {
        // Smooth 3D scooping animation: metal ladle dips into pickles tub -> lifts -> pours into open plastic bag!
        const pTub = this.counter.layout.positions.pickles_tub;
        const pBags = this.counter.layout.positions.pickle_bags;
        const dzBag = pTub && pBags ? pBags.z - pTub.z : 0.31;
        const spoon = this.counter.picklesSpoon;

        if (p < 0.36) {
          const u = p / 0.36;
          spoon.position.set(0.02 * (1 - u), THREE.MathUtils.lerp(0.135, 0.08, u), -0.01 * (1 - u));
          spoon.rotation.set(0.25 - u * 0.35, 0.3, -0.55 + u * 0.3);
        } else if (p < 0.84) {
          const u = (p - 0.36) / 0.48;
          const arcY = Math.sin(u * Math.PI) * 0.14;
          const pour = u > 0.55 ? (u - 0.55) / 0.45 : 0;
          spoon.position.set(0, 0.14 + arcY, THREE.MathUtils.lerp(0, dzBag, Math.min(1, u * 1.15)));
          spoon.rotation.set(0.15 + pour * 1.15, 0.2 * (1 - u), -0.25 - pour * 0.45);
          if (u >= 0.45) {
            this.counter.counterBagPickles.visible = true;
            const bounce = 1 + Math.sin(Math.min(1, (u - 0.45) / 0.55) * Math.PI) * 0.12;
            this.counter.counterOpenBag.scale.set(bounce, 2 - bounce, bounce);
          }
        } else {
          const u = (p - 0.84) / 0.16;
          spoon.position.set(
            THREE.MathUtils.lerp(0, 0.02, u),
            THREE.MathUtils.lerp(0.18, 0.135, u),
            THREE.MathUtils.lerp(dzBag, -0.01, u),
          );
          spoon.rotation.set(
            THREE.MathUtils.lerp(1.2, 0.25, u),
            THREE.MathUtils.lerp(0, 0.3, u),
            THREE.MathUtils.lerp(-0.6, -0.55, u),
          );
          this.counter.counterOpenBag.scale.set(1, 1, 1);
        }

        // Right hand gently guides the ladle from the right side
        const guide = Math.sin(p * Math.PI);
        rx = 0.18 + guide * 0.06;
        ry = -0.19 + guide * 0.04;
        rz = -0.49 - guide * 0.1;
        rRotX = -0.22 * guide;
      } else if (this.handAction.kind === 'pickle_tie') {
        // Quick twist-and-tie animation: pinches top of transparent bag shut & lifts into right hand!
        const pinch = Math.max(0.16, 1 - p * 0.84);
        this.counter.counterBagTop.scale.set(pinch, 1 + p * 0.28, pinch);
        this.counter.counterBagTop.rotation.y = p * Math.PI * 1.5;
        this.counter.counterOpenBag.position.y = 0.032 + p * 0.055;

        const arc = Math.sin(p * Math.PI);
        rx = THREE.MathUtils.lerp(0.22, 0.125, p);
        ry = -0.22 + arc * 0.05;
        rz = -0.52 + p * 0.06;
        rRotZ = 0.18 + Math.sin(p * Math.PI * 3) * 0.22;
      } else if (this.handAction.kind === 'serve') {
        const arc = Math.sin(p * Math.PI);
        lx = THREE.MathUtils.lerp(-0.085, 0.0, arc);
        ly += arc * 0.09;
        lz -= arc * 0.26;
        lRotX -= arc * 0.26;
      } else if (this.handAction.kind === 'serve_pickles') {
        const arc = Math.sin(p * Math.PI);
        rx = THREE.MathUtils.lerp(0.12, 0.02, arc);
        ry += arc * 0.1;
        rz -= arc * 0.26;
        rRotX -= arc * 0.28;
      } else if (this.handAction.kind === 'discard') {
        const arc = Math.sin(p * Math.PI);
        lx += arc * 0.22;
        ly -= arc * 0.04;
        lRotZ -= arc * 0.55;
      } else if (this.handAction.kind === 'knife_slice') {
        // Clean vertical downward chef's knife slice over the Hawawshi board
        const slash = Math.sin(p * Math.PI);
        rx = 0.16;
        ry = THREE.MathUtils.lerp(-0.06, -0.27, p);
        rz = -0.5 - slash * 0.08;
        rRotX = -0.15 - p * 0.68;
        rRotZ = -0.12;
      } else if (this.handAction.kind === 'swat_fly') {
        // Fast horizontal hand-wave shooing away buzzing flies!
        const wave = Math.sin(p * Math.PI * 3);
        rx = 0.06 + wave * 0.17;
        ry = -0.09 + Math.sin(p * Math.PI) * 0.06;
        rz = -0.52;
        rRotZ = wave * 0.55;
      } else if (this.handAction.kind === 'spray_pyrosol') {
        // Lift red-yellow Pyrosol spray can and sweep smoothly across the cart misting away flies!
        const sweep = Math.sin(p * Math.PI);
        const pan = Math.sin(p * Math.PI * 2);
        rx = THREE.MathUtils.lerp(0.18, -0.04, sweep) + pan * 0.05;
        ry = -0.14 + sweep * 0.06;
        rz = -0.45 - sweep * 0.05;
        rRotX = -0.14 * sweep;
        rRotY = 0.22 * sweep + pan * 0.22;
        rRotZ = 0.12 - pan * 0.12;
      } else if (this.handAction.kind === 'cap_flick') {
        // Crisp upward thumb/hand flick popping off Pepsi cap
        const flick = Math.sin(p * Math.PI);
        rx = 0.055;
        ry = -0.115 + flick * 0.055;
        rz = -0.42;
        rRotX = 0.04 + flick * 0.28;
        rRotZ = 0.08 - flick * 0.22;
      }

      if (p >= 1) {
        const finishedKind = this.handAction.kind;
        this.handAction.kind = 'idle';

        if (finishedKind === 'pickle_scoop' && this.state.pickleBag === 'filled') {
          // Auto-trigger quick twist-and-tie animation seamlessly right after scooping!
          this.handAction = { kind: 'pickle_tie', timer: 0, duration: 0.24 };
        } else if (finishedKind === 'pickle_tie' && this.state.pickleBag === 'filled') {
          const tieEvents = tiePickleBag(this.state);
          if (tieEvents.length > 0) {
            this.processGameEvents(tieEvents);
            this.callbacks.onStateChange(this.cloneState());
          }
        }
        this.syncHandVisuals();
      }
    }

    // Smoothly return pickles ladle to resting pose inside tub when not scooping
    if (this.handAction.kind !== 'pickle_scoop') {
      const spDamp = 1 - Math.exp(-12 * Math.max(dt, 0.001));
      const sp = this.counter.picklesSpoon;
      sp.position.x += (0.02 - sp.position.x) * spDamp;
      sp.position.y += (0.135 - sp.position.y) * spDamp;
      sp.position.z += (-0.01 - sp.position.z) * spDamp;
      sp.rotation.x += (0.25 - sp.rotation.x) * spDamp;
      sp.rotation.y += (0.3 - sp.rotation.y) * spDamp;
      sp.rotation.z += (-0.55 - sp.rotation.z) * spDamp;
    }

    const damp = 1 - Math.exp(-16 * Math.max(dt, 0.001));
    this.hands.leftArm.position.x += (lx - this.hands.leftArm.position.x) * damp;
    this.hands.leftArm.position.y += (ly - this.hands.leftArm.position.y) * damp;
    this.hands.leftArm.position.z += (lz - this.hands.leftArm.position.z) * damp;
    this.hands.leftArm.rotation.x += (lRotX - this.hands.leftArm.rotation.x) * damp;
    this.hands.leftArm.rotation.z += (lRotZ - this.hands.leftArm.rotation.z) * damp;

    this.hands.rightArm.position.x += (rx - this.hands.rightArm.position.x) * damp;
    this.hands.rightArm.position.y += (ry - this.hands.rightArm.position.y) * damp;
    this.hands.rightArm.position.z += (rz - this.hands.rightArm.position.z) * damp;
    this.hands.rightArm.rotation.x += (rRotX - this.hands.rightArm.rotation.x) * damp;
    this.hands.rightArm.rotation.y += (rRotY - this.hands.rightArm.rotation.y) * damp;
    this.hands.rightArm.rotation.z += (rRotZ - this.hands.rightArm.rotation.z) * damp;

    this.hands.tongsLeftJaw.rotation.y = jawOpen;
    this.hands.tongsRightJaw.rotation.y = -jawOpen;
    this.hands.tongsPayload.visible = showPayload;

    // Trash lid spring decay
    if (this.trashLidAngle > 0.001) {
      this.trashLidAngle = Math.max(0, this.trashLidAngle - dt * 3.8);
      this.counter.trashLid.rotation.x = -this.trashLidAngle;
    }
  }

  private clearAllFlyRigs(): void {
    this.flyRigs.forEach((f) => {
      this.scene.remove(f.rig.root);
      this.scene.remove(f.hitbox);
      disposeObjectTree(f.rig.root);
      f.hitbox.geometry.dispose();
      (f.hitbox.material as THREE.Material).dispose();
    });
    this.flyRigs.clear();
  }

  private syncExtraStationsVisuals(dt: number): void {
    const t = this.elapsed;
    const damp = 1 - Math.exp(-12 * Math.max(dt, 0.001));

    // 1. Cart Radio dial glow
    const radioOn = this.state.radioStation !== 'off';
    this.counter.radioRig.dialMat.emissive.setHex(
      this.state.radioStation === 'shaabi' ? 0xf59e0b : this.state.radioStation === 'chill' ? 0x38bdf8 : 0x000000,
    );
    this.counter.radioRig.dialMat.emissiveIntensity = radioOn ? 1.2 + Math.sin(t * 8) * 0.25 : 0;

    // 2. Night Shift Light Switch lever + blinking cue
    if (this.counter.lightSwitchRig) {
      const needSwitch = this.state.isNightShift && !this.state.nightLightsOn;
      this.counter.lightSwitchRig.toggleLever.rotation.x = this.state.nightLightsOn ? -0.45 : 0.45;
      this.counter.lightSwitchRig.glowMat.emissiveIntensity = needSwitch
        ? 0.6 + Math.sin(t * 10) * 0.55
        : this.state.nightLightsOn
          ? 0.25
          : 0.05;
    }

    // 3. Drinks Cooler Sliding Door + Live Sugarcane Juice Pouring
    if (this.counter.drinksCoolerRig) {
      const cr = this.counter.drinksCoolerRig;
      const dp = this.state.drinkPrep;
      const targetDoorY = this.state.coolerDoorTimer > 0 ? 0.34 : 0.155;
      cr.slidingDoor.position.y += (targetDoorY - cr.slidingDoor.position.y) * damp;

      const showCaneCup = dp.activeDrink === 'sugarcane' && dp.cupPlaced && !dp.readyToServe;
      cr.sugarcaneCupGroup.visible = showCaneCup;
      const pouringCane = showCaneCup && dp.pouring;
      cr.sugarcaneStream.visible = pouringCane;
      cr.sugarcaneTapHandle.rotation.x = pouringCane ? -0.65 : 0;
      if (showCaneCup) {
        const fill = Math.max(0.06, Math.min(1.12, dp.pourProgress));
        cr.sugarcaneLiquid.scale.y = fill;
        cr.sugarcaneLiquid.position.y = 0.004 + fill * 0.036;
      }
    }

    // 4. Egyptian Mint Tea Station (Teapot tilt + amber stream + rising tea + mint leaf)
    if (this.counter.mintTeaRig) {
      const mt = this.counter.mintTeaRig;
      const dp = this.state.drinkPrep;
      const showTeaCup = dp.activeDrink === 'mint_tea' && dp.cupPlaced && !dp.readyToServe;
      mt.teaCupGroup.visible = showTeaCup;
      const pouringTea = showTeaCup && dp.pouring;
      mt.teaStream.visible = pouringTea;
      const targetRotX = pouringTea ? 0.58 : 0;
      mt.teapotGroup.rotation.x += (targetRotX - mt.teapotGroup.rotation.x) * damp;
      if (showTeaCup) {
        const fill = Math.max(0.06, Math.min(1.12, dp.pourProgress));
        mt.teaLiquid.scale.y = fill;
        mt.teaLiquid.position.y = 0.004 + fill * 0.031;
        mt.teaMintLeaf.visible = dp.teaHasMint;
      }
    }

    // 5. Hawawshi Station (Press lid, sizzling golden loaf, cutting board halves)
    if (this.counter.hawawshiRig) {
      const hr = this.counter.hawawshiRig;
      const hw = this.state.hawawshi;
      const onPress =
        hw.phase === 'cooking_side1' || hw.phase === 'ready_flip' || hw.phase === 'cooking_side2';
      hr.pressLoaf.visible = onPress;
      const lidClosed = hw.phase === 'cooking_side1' || hw.phase === 'cooking_side2';
      const targetLidRot = lidClosed ? -0.05 : -0.95;
      hr.pressLid.rotation.x += (targetLidRot - hr.pressLid.rotation.x) * damp;
      if (onPress) {
        const cookT =
          hw.phase === 'cooking_side1'
            ? hw.cookProgress * 0.5
            : hw.phase === 'ready_flip'
              ? 0.5
              : 0.5 + hw.cookProgress * 0.5;
        hr.pressLoafMat.color.setHex(0xf4dec0).lerp(_cookedColor.setHex(0xd4832c), cookT);
      }

      const onBoard = hw.phase === 'ready_slice' || hw.phase === 'sliced';
      hr.boardLoafWhole.visible = onBoard;
      if (onBoard) {
        const split = hw.phase === 'sliced' ? 0.024 : 0;
        hr.boardHalfL.position.x += (-split - hr.boardHalfL.position.x) * damp;
        hr.boardHalfR.position.x += (split - hr.boardHalfR.position.x) * damp;
      }
    }

    // 6. Municipality Raid Metal Griddle Cover
    if (this.counter.raidCoverRig) {
      const rc = this.counter.raidCoverRig;
      rc.group.visible = this.state.raid.active;
      if (this.state.raid.active) {
        const cov = this.state.raid.coverProgress;
        rc.coverSheet.position.x = THREE.MathUtils.lerp(-0.45, 0, cov);
        rc.coverSheet.position.y = THREE.MathUtils.lerp(0.18, 0.01, cov);
      }
    }

    // 7. Restaurant Delivery Phone & Brown Paper Bag
    if (this.counter.deliveryRig) {
      const dr = this.counter.deliveryRig;
      const del = this.state.delivery;
      if (del.phase === 'ringing') {
        dr.phoneHandset.position.y = 0.072 + Math.abs(Math.sin(t * 28)) * 0.022;
        dr.phoneHandset.rotation.y = Math.sin(t * 36) * 0.14;
      } else {
        dr.phoneHandset.position.y = 0.072;
        dr.phoneHandset.rotation.y = 0;
      }
      dr.bagGroup.visible = del.phase === 'packing' || del.phase === 'sealed';
      dr.bagFlap.rotation.x = del.phase === 'sealed' ? 0.72 : 0;
    }

    // 8. Theme Decorations (Ramadan swaying Fanous + Neon pulse)
    if (this.counter.themeDecorRig.fanousPivot) {
      this.counter.themeDecorRig.fanousPivot.rotation.z = Math.sin(t * 1.9) * 0.085;
    }
    this.counter.themeDecorRig.neonMats.forEach((m, idx) => {
      m.emissiveIntensity = 1.9 + Math.sin(t * 4.5 + idx * 1.6) * 0.4;
    });

    // 9. Hireable Assistant idle & active wave/stir animation
    if (this.counter.assistantRig) {
      const ar = this.counter.assistantRig;
      if (this.assistantWaveTimer > 0) {
        this.assistantWaveTimer = Math.max(0, this.assistantWaveTimer - dt);
        ar.rightArm.rotation.x = -1.1 + Math.sin(t * 18) * 0.35;
      } else {
        ar.rightArm.rotation.x = -0.25 + Math.sin(t * 2.5) * 0.08;
      }
      ar.head.rotation.y = Math.sin(t * 1.4) * 0.16;
    }

    // 10. Buzzing 3D Flies synced with state.flies
    const activeFlyIds = new Set<number>();
    for (const fly of this.state.flies) {
      activeFlyIds.add(fly.id);
      let entry = this.flyRigs.get(fly.id);
      if (!entry) {
        const rig = buildBuzzingFlyRig();
        const hitbox = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 7, 6),
          new THREE.MeshBasicMaterial({ visible: false }),
        );
        hitbox.userData.flyId = fly.id;
        this.scene.add(rig.root, hitbox);
        entry = { rig, hitbox };
        this.flyRigs.set(fly.id, entry);
      }
      const centerX = fly.target === 'bread' ? -0.52 : 0;
      const centerZ = fly.target === 'bread' ? 0.05 : -0.12;
      const fx = centerX + Math.sin(t * 5.2 + fly.phase) * 0.24;
      const fy = COUNTER_Y + 0.26 + Math.sin(t * 8.4 + fly.phase * 1.7) * 0.07;
      const fz = centerZ + Math.cos(t * 4.6 + fly.phase) * 0.18;
      entry.rig.root.position.set(fx, fy, fz);
      entry.rig.root.rotation.y = Math.atan2(
        Math.cos(t * 5.2 + fly.phase),
        -Math.sin(t * 4.6 + fly.phase),
      );
      const wingFlap = Math.sin(t * 58 + fly.id) * 0.65;
      entry.rig.wingL.rotation.z = wingFlap;
      entry.rig.wingR.rotation.z = -wingFlap;
      entry.hitbox.position.set(fx, fy, fz);
    }
    this.flyRigs.forEach((entry, id) => {
      if (!activeFlyIds.has(id)) {
        this.scene.remove(entry.rig.root, entry.hitbox);
        disposeObjectTree(entry.rig.root);
        entry.hitbox.geometry.dispose();
        (entry.hitbox.material as THREE.Material).dispose();
        this.flyRigs.delete(id);
      }
    });

    // 10b. Pulse Pyrosol spray can glow ring whenever buzzing flies are active
    const hasFlies = this.state.flies.length > 0;
    this.counter.pyrosolGlowMat.emissiveIntensity = hasFlies
      ? 0.9 + Math.sin(t * 10) * 0.65
      : 0;
    this.counter.pyrosolGlowMat.opacity = hasFlies ? 0.95 : 0.0;

    // 11. Spicy customer red face flush + cartoon ear steam puffs (strictly bound to served customer ID!)
    const spicyId = this.state.spicyReactionTimer > 0 ? this.state.spicyReactionCustomerId : null;
    const flush = spicyId !== null ? Math.min(1, this.state.spicyReactionTimer / 0.8) : 0;
    const puffScale = spicyId !== null ? 0.8 + Math.abs(Math.sin(t * 16)) * 0.55 : 1;
    this.customerRigs.forEach((rig, id) => {
      if (spicyId !== null && id === spicyId) {
        _baseSkinTemp.setHex(rig.baseSkinColor).lerp(_spicyFlushColor, flush * 0.78);
        rig.skinMat.color.copy(_baseSkinTemp);
        rig.earSteamL.visible = true;
        rig.earSteamR.visible = true;
        rig.earSteamL.scale.setScalar(puffScale);
        rig.earSteamR.scale.setScalar(puffScale);
      } else {
        rig.skinMat.color.setHex(rig.baseSkinColor);
        if (rig.earSteamL.visible) rig.earSteamL.visible = false;
        if (rig.earSteamR.visible) rig.earSteamR.visible = false;
      }
    });
  }

  private updateAmbientWorld(dt: number): void {
    const t = this.elapsed;

    // 1. Parked GLB Tuk-Tuk idling gently flush on the Egyptian street asphalt surface
    if (this.venue.parkedTukTuk) {
      this.venue.parkedTukTuk.root.position.y =
        this.venue.parkedTukTukBaseY + Math.abs(Math.sin(t * 20)) * 0.004;
    }

    // 2. Driving GLB Tuk-Tuks moving smoothly in opposite lanes strictly above the asphalt road
    for (const agent of this.venue.drivingTukTuks) {
      if (agent.waitTimer > 0) {
        agent.waitTimer -= dt;
        agent.rig.root.visible = false;
        continue;
      }
      agent.rig.root.visible = true;
      agent.rig.root.position.x += agent.dir * agent.speed * dt;
      agent.rig.root.position.y = agent.baseY + Math.abs(Math.sin(t * 22 + agent.phase)) * 0.012;
      if (
        !agent.honkedThisPass &&
        this.state.phase === 'playing' &&
        Math.abs(agent.rig.root.position.x) < 1.8
      ) {
        agent.honkedThisPass = true;
        if (Math.random() < 0.35) {
          this.sound.playDistantTukTukHorn();
        }
      }
      if ((agent.dir > 0 && agent.rig.root.position.x > 11.8) || (agent.dir < 0 && agent.rig.root.position.x < -11.8)) {
        agent.rig.root.position.x = agent.dir > 0 ? -11.8 : 11.8;
        agent.waitTimer = 4 + Math.random() * 5;
        agent.honkedThisPass = false;
      }
    }

    // 3. Instanced low-poly street pedestrians (strictly capped at 3 max for mobile 60 FPS)
    this.venue.pedestrianCrowd?.update(dt);

    // 4. Swaying Bunting Flags, Utility Cables, Flickering Shop Windows & Golden Dust Motes
    const windMult = 1 + this.dustBlend * 1.85 + this.rainBlend * 0.65;
    const windSpeed = 1 + this.dustBlend * 0.95 + this.rainBlend * 0.35;
    this.venue.hangingPennants.forEach((row, idx) => {
      row.rotation.x = Math.sin(t * 1.5 * windSpeed + idx * 1.1) * 0.055 * windMult;
    });
    this.venue.utilityCables.forEach((cable, idx) => {
      cable.rotation.x = Math.sin(t * 1.2 * windSpeed + idx * 0.9) * 0.022 * windMult;
    });
    this.venue.flickerMats.forEach((mat, idx) => {
      const f = Math.sin(t * 6.5 + idx * 2.7) * Math.sin(t * 13.1 + idx);
      mat.emissiveIntensity = 0.85 + Math.max(0, f) * 0.65 + this.nightBlend * 0.8;
    });
    if (this.venue.dustMotes && this.venue.dustMotes.visible) {
      const posAttr = this.venue.dustMotes.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i += 1) {
        let y = posAttr.getY(i) + dt * (0.08 + (i % 4) * 0.025);
        if (y > 4.8) y = 0.7;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }

    // 5. Municipality Pickup Truck passing slowly during Raid (Tier 0 & 1)
    if (this.venue.municipalityTruck) {
      const mt = this.venue.municipalityTruck;
      mt.root.visible = this.state.raid.active;
      if (this.state.raid.active) {
        const prog = 1 - Math.max(0, Math.min(1, this.state.raid.timer / 8.5));
        mt.root.position.x = THREE.MathUtils.lerp(-10.5, 9.5, prog);
        const flash = Math.sin(t * 24) > 0;
        mt.redBeacon.emissiveIntensity = flash ? 3.2 : 0.3;
        mt.blueBeacon.emissiveIntensity = flash ? 0.3 : 3.2;
      }
    }

    // 6. Restaurant Delivery Rider on Scooter (Tier 2 & 3)
    if (this.venue.deliveryRider) {
      const dr = this.venue.deliveryRider;
      const showRider =
        this.state.delivery.phase === 'packing' || this.state.delivery.phase === 'sealed';
      dr.root.visible = showRider;
      if (showRider) {
        dr.root.position.y = 0.08 + Math.abs(Math.sin(t * 14)) * 0.01;
      }
    }

    // 7. Luxury Restaurant Animated 3D Waiter (Venue Tier 3)
    if (this.venue.waiter) {
      this.waiterPhase += dt * 0.65;
      const w = this.venue.waiter;
      const nextX = Math.sin(this.waiterPhase) * 2.25;
      const nextZ = -4.65 + Math.sin(this.waiterPhase * 2) * 1.15;
      const vx = nextX - w.root.position.x;
      const vz = nextZ - w.root.position.z;
      w.root.position.set(nextX, 0.08, nextZ);
      if (Math.hypot(vx, vz) > 0.0005) {
        w.root.rotation.y = Math.atan2(vx, vz);
      }
      const stride = Math.sin(t * 8.5);
      w.leftLeg.rotation.x = stride * 0.42;
      w.rightLeg.rotation.x = -stride * 0.42;
      w.trayArm.position.y = 1.12 + Math.abs(stride) * 0.025;
    }
  }

  private applyActiveCameraPose(dt: number, t: number): void {
    this.hands.root.visible = true;
    if (this.state.phase === 'title') {
      const sway = Math.sin(t * 0.48) * 0.14;
      this.camera.position.set(
        this.baseCamPos.x + sway,
        this.baseCamPos.y + Math.sin(t * 0.8) * 0.02,
        this.baseCamPos.z + 0.06,
      );
      this.camera.lookAt(this.baseCamLook.x, this.baseCamLook.y + 0.06, this.baseCamLook.z - 0.18);
    } else {
      let sx = 0;
      let sy = 0;
      if (this.shakeStrength > 0.0005) {
        sx = (Math.random() - 0.5) * this.shakeStrength;
        sy = (Math.random() - 0.5) * this.shakeStrength;
        this.shakeStrength = Math.max(0, this.shakeStrength - dt * 0.08);
      }
      this.camera.position.set(this.baseCamPos.x + sx, this.baseCamPos.y + sy, this.baseCamPos.z);
      this.camera.lookAt(this.baseCamLook);
    }
  }

  private setDangerFlash(val: number, forceEmit = false): void {
    const clamped = Math.max(0, Math.min(0.35, val));
    this.dangerFlashOpacity = clamped;
    if (
      forceEmit ||
      (clamped === 0 && this.lastEmittedDangerOpacity !== 0) ||
      Math.abs(clamped - this.lastEmittedDangerOpacity) >= 0.012
    ) {
      this.lastEmittedDangerOpacity = clamped;
      this.callbacks.onDangerFlashChange?.(clamped);
    }
  }

  private emitProjectedAnchors(): void {
    const anchors: StationAnchors = {};
    const layoutPos = this.counter.layout.positions;

    (Object.keys(layoutPos) as StationId[]).forEach((key) => {
      const pos = layoutPos[key];
      if (!pos) return;
      _projVec.copy(pos);
      if (key === 'customer') {
        _projVec.set(0, 1.96, -1.58);
      } else if (key === 'bread_baladi' || key === 'bread_fino' || key === 'bread_kaiser') {
        _projVec.set(pos.x, COUNTER_Y + 0.075, pos.z - 0.075);
      } else if (key === 'fries') {
        _projVec.set(pos.x, COUNTER_Y + 0.165, pos.z - 0.06);
      } else if (key === 'pickles_tub') {
        _projVec.set(pos.x, COUNTER_Y + 0.165, pos.z - 0.05);
      } else if (key === 'pickle_bags') {
        _projVec.set(pos.x, COUNTER_Y + 0.072, pos.z - 0.065);
      } else if (key === 'tahina') {
        _projVec.set(pos.x, COUNTER_Y + 0.21, pos.z);
      } else if (key === 'spices' || key === 'chili_jar') {
        _projVec.set(pos.x, COUNTER_Y + 0.16, pos.z);
      } else if (key === 'pyrosol') {
        _projVec.set(pos.x, pos.y + 0.24, pos.z + 0.04);
      } else if (key === 'aziza_stick') {
        _projVec.set(pos.x, pos.y + 0.24, pos.z + 0.04);
      } else if (key === 'radio') {
        _projVec.set(pos.x, pos.y + 0.14, pos.z);
      } else if (key === 'coffee_station') {
        _projVec.set(pos.x, COUNTER_Y + 0.16, pos.z);
      } else if (key === 'gas_cylinder') {
        _projVec.set(pos.x, pos.y + 0.5, pos.z);
      } else if (key === 'light_switch') {
        _projVec.copy(pos);
      } else if (this.counter.layout.griddleItems.includes(key as MenuItemId)) {
        _projVec.set(pos.x, COUNTER_Y + 0.055, pos.z - 0.115);
      } else {
        _projVec.y += 0.06;
      }
      _projVec.project(this.camera);
      const visible = _projVec.z >= -1 && _projVec.z <= 1;
      anchors[key] = {
        x: (_projVec.x * 0.5 + 0.5) * 100,
        y: (-_projVec.y * 0.5 + 0.5) * 100,
        visible,
      };
    });

    // Dynamic community anchors (Tax Collector Adam & Stray Dogs)
    if (this.taxCollectorAdamRig.root.visible) {
      _projVec.set(
        this.taxCollectorAdamRig.root.position.x,
        1.92,
        this.taxCollectorAdamRig.root.position.z,
      );
      _projVec.project(this.camera);
      anchors.tax_adam = {
        x: (_projVec.x * 0.5 + 0.5) * 100,
        y: (-_projVec.y * 0.5 + 0.5) * 100,
        visible: _projVec.z >= -1 && _projVec.z <= 1,
      };
    }

    if (this.state.strayDogs.length > 0 && this.strayDogRigs[0].root.visible) {
      _projVec.set(
        this.strayDogRigs[0].root.position.x,
        0.78,
        this.strayDogRigs[0].root.position.z,
      );
      _projVec.project(this.camera);
      anchors.stray_dog = {
        x: (_projVec.x * 0.5 + 0.5) * 100,
        y: (-_projVec.y * 0.5 + 0.5) * 100,
        visible: _projVec.z >= -1 && _projVec.z <= 1,
      };
    }

    this.callbacks.onAnchorsUpdate(anchors);
  }

  private cloneState(): GameState {
    const griddleCopy = {} as GameState['griddle'];
    (Object.keys(this.state.griddle) as MenuItemId[]).forEach((k) => {
      griddleCopy[k] = { ...this.state.griddle[k] };
    });
    return {
      ...this.state,
      unlockedItems: [...this.state.unlockedItems],
      communityToggles: { ...this.state.communityToggles },
      rivalCart: { ...this.state.rivalCart },
      reviews: this.state.reviews.map((r) => ({ ...r })),
      taxCollector: { ...this.state.taxCollector },
      strayDogs: this.state.strayDogs.map((d) => ({ ...d })),
      runner: this.state.runner
        ? { ...this.state.runner, appearance: { ...this.state.runner.appearance } }
        : null,
      scheduledEvents: this.state.scheduledEvents.map((e) => ({ ...e })),
      griddle: griddleCopy,
      sandwich: { ...this.state.sandwich },
      drinkPrep: { ...this.state.drinkPrep },
      hawawshi: { ...this.state.hawawshi },
      flies: this.state.flies.map((f) => ({ ...f })),
      raid: { ...this.state.raid },
      delivery: { ...this.state.delivery },
      queue: this.state.queue.map((c) => ({
        ...c,
        order: {
          ...c.order,
          sandwiches: c.order.sandwiches ? c.order.sandwiches.map((s) => ({ ...s })) : undefined,
        },
        appearance: { ...c.appearance },
      })),
      departingCustomer: this.state.departingCustomer
        ? {
            ...this.state.departingCustomer,
            order: {
              ...this.state.departingCustomer.order,
              sandwiches: this.state.departingCustomer.order.sandwiches
                ? this.state.departingCustomer.order.sandwiches.map((s) => ({ ...s }))
                : undefined,
            },
            appearance: { ...this.state.departingCustomer.appearance },
          }
        : null,
      summary: this.state.summary ? { ...this.state.summary } : null,
    };
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        try {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          if (sync) {
            gl.flush();
            gl.deleteSync(sync);
          }
        } catch {
          // ignore
        }
      }
      this.timerId = window.setTimeout(() => {
        if (!this.disposed) {
          this.rafId = window.requestAnimationFrame(this.tick);
        }
      }, 65);
    } else {
      this.rafId = window.requestAnimationFrame(this.tick);
    }
  }

  private updateNightAndOutageLighting(dt: number): void {
    const safeDt = Math.max(dt, 0.001);
    const isPlaying = this.state.phase === 'playing';
    const isNight = isPlaying && this.state.isNightShift;
    const nightTarget = isNight ? 1 : 0;
    this.nightBlend += (nightTarget - this.nightBlend) * (1 - Math.exp(-4 * safeDt));
    this.venue.setNightFactor(this.nightBlend);

    // Smooth atmospheric weather transitions (sunny -> dusty Khamsin -> rainy)
    const dustTarget = isPlaying && this.state.weather === 'dusty' ? 1 : 0;
    const rainTarget = isPlaying && this.state.weather === 'rainy' ? 1 : 0;
    const weatherAlpha = 1 - Math.exp(-2.8 * safeDt);
    this.dustBlend += (dustTarget - this.dustBlend) * weatherAlpha;
    this.rainBlend += (rainTarget - this.rainBlend) * weatherAlpha;

    const outageActive =
      isPlaying &&
      (this.state.powerOutageTimer > 0 || (this.state.isNightShift && !this.state.nightLightsOn));
    let targetOutage = outageActive ? 1 : 0;
    if (this.state.powerOutageTimer > 0 && this.state.powerOutageTimer < 1.2) {
      targetOutage = Math.sin(this.elapsed * 38) > 0.1 ? 0.25 : 0.95;
    }
    this.outageBlend += (targetOutage - this.outageBlend) * (1 - Math.exp(-8 * safeDt));

    const dustAtm = WEATHER_CONFIG.dusty.atmosphere;
    const rainAtm = WEATHER_CONFIG.rainy.atmosphere;
    const outdoorFactor = this.progress.venueTier <= 1 ? 1.0 : 0.85;
    const dW = this.dustBlend * outdoorFactor;
    const rW = this.rainBlend * outdoorFactor;

    const weatherAmbScale =
      1 + (dustAtm.ambientIntensityScale - 1) * dW + (rainAtm.ambientIntensityScale - 1) * rW;
    const weatherHemiScale =
      1 + (dustAtm.hemiIntensityScale - 1) * dW + (rainAtm.hemiIntensityScale - 1) * rW;
    const weatherSunScale =
      1 + (dustAtm.sunIntensityScale - 1) * dW + (rainAtm.sunIntensityScale - 1) * rW;
    const weatherFillScale =
      1 + (dustAtm.fillIntensityScale - 1) * dW + (rainAtm.fillIntensityScale - 1) * rW;
    const weatherEnvScale =
      1 + (dustAtm.envIntensityScale - 1) * dW + (rainAtm.envIntensityScale - 1) * rW;

    const nightHemiDim = 1 - this.nightBlend * 0.74;
    const nightAmbDim = 1 - this.nightBlend * 0.72;
    this.ambientLight.intensity =
      this.baseAmbientIntensity * weatherAmbScale * (1 - this.outageBlend * 0.88) * nightAmbDim;
    this.hemiLight.intensity =
      this.baseHemiIntensity * weatherHemiScale * (1 - this.outageBlend * 0.85) * nightHemiDim;
    this.sunLight.intensity =
      this.baseSunIntensity * weatherSunScale * (1 - this.outageBlend * 0.94) * (1 - this.nightBlend * 0.86);
    this.fillLight.intensity =
      this.baseFillIntensity * weatherFillScale * (1 - this.outageBlend * 0.9) * (1 - this.nightBlend * 0.65);
    this.rimLight.intensity =
      this.baseRimIntensity * (1 - this.outageBlend * 0.88) * (1 - this.nightBlend * 0.5);
    const baseEnv = this.graphicsQuality === 'high' ? 0.42 : 0.3;
    this.scene.environmentIntensity =
      baseEnv * weatherEnvScale * (1 - this.outageBlend * 0.82) * (1 - this.nightBlend * 0.65);

    // Blend sun & hemisphere light colors cleanly for Khamsin amber heat or cool overcast rain
    _tempSunColor.copy(this.baseSunColor).lerp(_dustSunColor, dW).lerp(_rainSunColor, rW);
    this.sunLight.color.copy(_tempSunColor);
    _tempHemiSkyColor.copy(this.baseHemiSkyColor).lerp(_dustHemiSky, dW).lerp(_rainHemiSky, rW);
    this.hemiLight.color.copy(_tempHemiSkyColor);
    _tempHemiGroundColor
      .copy(this.baseHemiGroundColor)
      .lerp(_dustHemiGround, dW)
      .lerp(_rainHemiGround, rW);
    this.hemiLight.groundColor.copy(_tempHemiGroundColor);

    if (this.scene.background instanceof THREE.Color) {
      _tempBgColor
        .copy(this.baseHorizonColor)
        .lerp(_dustSkyColor, dW)
        .lerp(_rainSkyColor, rW)
        .lerp(_cairoNightColor, this.nightBlend);
      _tempBgColor.lerp(_outageNightColor, this.outageBlend * 0.85);
      this.scene.background.copy(_tempBgColor);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(_tempBgColor);
        const targetFogDensity =
          this.baseFogDensity +
          (dustAtm.fogDensity - this.baseFogDensity) * dW +
          (rainAtm.fogDensity - this.baseFogDensity) * rW;
        this.scene.fog.density = targetFogDensity;
      }
    }

    // Warm glowing Edison Canopy Bulbs during Night Shift once switched on (or slightly brighter in rainy overcast)
    const bulbsLit = !this.state.isNightShift || this.state.nightLightsOn;
    const bulbGlow = bulbsLit ? (this.nightBlend > 0.3 ? 2.4 : 0.9 + this.rainBlend * 0.55) : 0.05;
    this.counter.canopyBulbMats.forEach((b) => {
      b.emissiveIntensity = bulbGlow;
    });

    const lanternBreath = 0.965 + 0.035 * Math.sin(this.elapsed * 6.2) * Math.cos(this.elapsed * 2.3);
    const lightsLitInNight = this.state.nightLightsOn;
    const nightBoost = lightsLitInNight ? this.nightBlend * 0.95 : -this.nightBlend * 0.42;
    this.cartLight.intensity = Math.max(
      0.08,
      (this.cartLightBaseIntensity + nightBoost + this.rainBlend * 0.28 + this.outageBlend * 0.72) *
        lanternBreath,
    );
    this.outageSpotLight.intensity =
      (this.state.powerOutageTimer > 0
        ? this.outageBlend * 4.2
        : lightsLitInNight
          ? this.nightBlend * 1.15
          : 0) * lanternBreath;
  }

  private tick = (now: number): void => {
    if (this.disposed) return;

    const rawDt = Math.max(0, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);

    this.elapsed += dt;

    if (this.state.phase === 'playing' && !this.transitionFrozen) {
      const allEvents: GameEvent[] = [];

      // Tick continuous tactile press-and-hold Drink Pouring gesture
      if (this.isHoldingPour && this.state.drinkPrep.pouring) {
        const pEvs = stepDrinkPour(this.state, dt);
        if (pEvs.length > 0) allEvents.push(...pEvs);
        this.pourSoundAccum += dt;
        if (this.pourSoundAccum >= 0.12) {
          this.pourSoundAccum = 0;
          this.sound.playLiquidPourTick(this.state.drinkPrep.pourProgress);
        }
        if (!this.state.drinkPrep.pouring) {
          this.isHoldingPour = false;
        }
      }

      // Step simulation smoothly at real-time speed even on SwiftShader
      let simBudget = this.isSoftwareGl ? Math.min(rawDt, 0.16) : dt;
      while (simBudget > 0.0001 && this.state.phase === 'playing') {
        const step = Math.min(simBudget, 0.05);
        simBudget -= step;
        const evs = stepGameSimulation(this.state, step);
        if (evs.length > 0) allEvents.push(...evs);
      }

      if (allEvents.length > 0) {
        this.processGameEvents(allEvents);
        this.syncHandVisuals();
      }

      // Smoothly decay red danger edge vignette back to 0 every frame (never stuck!)
      if (this.state.raid.active && !this.state.raid.covered) {
        const raidPulse = 0.08 + (0.5 + 0.5 * Math.sin(this.elapsed * 7.5)) * 0.12;
        this.setDangerFlash(Math.max(raidPulse, this.dangerFlashOpacity - dt * 1.4));
      } else if (this.dangerFlashOpacity > 0) {
        this.setDangerFlash(Math.max(0, this.dangerFlashOpacity - dt * 1.45));
      }

      this.syncGriddleVisuals(dt);
      this.syncQueueRigs(dt, false);
      this.syncExtraStationsVisuals(dt);
      this.syncCommunityRigs(dt);

      this.stateEmitAccum += rawDt;
      if (allEvents.length > 0 || this.stateEmitAccum >= 0.2) {
        this.stateEmitAccum = 0;
        this.callbacks.onStateChange(this.cloneState());
      }

      // Rolling Low-FPS Monitor (ignores first 3s warm-up, pauses/menus, and software GL)
      if (!this.isSoftwareGl && !this.lowFpsWarningEmitted && this.state.elapsedShiftSeconds >= 3) {
        this.fpsSampleFrames += 1;
        this.fpsSampleTime += Math.min(rawDt, 0.25);
        if (this.fpsSampleTime >= 0.5) {
          const avgFps = this.fpsSampleFrames / this.fpsSampleTime;
          if (avgFps < 28) {
            this.consecutiveLowFpsSec += this.fpsSampleTime;
            if (this.consecutiveLowFpsSec >= 5) {
              this.lowFpsWarningEmitted = true;
              this.callbacks.onLowFpsDetected?.();
            }
          } else {
            this.consecutiveLowFpsSec = 0;
          }
          this.fpsSampleFrames = 0;
          this.fpsSampleTime = 0;
        }
      }
    } else {
      this.fpsSampleFrames = 0;
      this.fpsSampleTime = 0;
      this.consecutiveLowFpsSec = 0;
      if (this.dangerFlashOpacity > 0) {
        this.setDangerFlash(0, true);
      }
      if (this.state.phase === 'title') {
        this.syncGriddleVisuals(dt);
        this.syncExtraStationsVisuals(dt);
        this.syncCommunityRigs(dt);
      }
    }

    // Animate 3D flying Pepsi bottle cap
    if (this.pepsiCapFlyTimer > 0) {
      this.pepsiCapFlyTimer = Math.max(0, this.pepsiCapFlyTimer - dt);
      const flyP = 1 - this.pepsiCapFlyTimer / 0.55;
      this.hands.pepsiCapMesh.visible = this.pepsiCapFlyTimer > 0.02;
      this.hands.pepsiCapMesh.position.set(flyP * 0.12, 0.136 + flyP * 0.28 - flyP * flyP * 0.18, -flyP * 0.16);
      this.hands.pepsiCapMesh.rotation.set(flyP * 11, flyP * 7, 0);
    }

    this.updateNightAndOutageLighting(dt);

    const animDt = this.isSoftwareGl ? Math.min(rawDt, 0.14) : dt;
    this.updateHandsAnimation(animDt);
    this.updateTutorialHighlight();
    this.applyActiveCameraPose(dt, this.elapsed);

    // Throttle non-critical background world animations (sway, crowd AI, dust, Tuk-Tuks) to every 2 frames
    this.ambientAccumDt += dt;
    this.ambientFrameCounter += 1;
    if (this.ambientFrameCounter >= 2) {
      this.updateAmbientWorld(this.ambientAccumDt);
      this.ambientAccumDt = 0;
      this.ambientFrameCounter = 0;
    }

    // Throttle particle & 3D weather physics simulation to every 2 frames using accumulated deltaTime
    this.particleAccumDt += dt;
    this.particleFrameCounter += 1;
    if (this.particleFrameCounter >= 2) {
      this.particles.update(this.particleAccumDt);
      this.weatherEffects.update(
        this.particleAccumDt,
        this.dustBlend,
        this.rainBlend,
        this.graphicsQuality,
      );
      this.particleAccumDt = 0;
      this.particleFrameCounter = 0;
    }

    this.renderer.render(this.scene, this.camera);

    this.anchorEmitAccum += rawDt;
    if (this.anchorEmitAccum >= 0.22) {
      this.anchorEmitAccum = 0;
      this.emitProjectedAnchors();
    }

    this.scheduleNextFrame();
  };

  private updateTutorialHighlight(): void {
    if (this.state.phase !== 'playing') {
      this.tutorialRing.visible = false;
      return;
    }

    let targetStation: StationId | null = null;
    if (this.state.isNightShift && !this.state.nightLightsOn) {
      targetStation = 'light_switch';
    } else if (this.state.tutorialStep !== 'none') {
      targetStation = TUTORIAL_STEP_META[this.state.tutorialStep].targetStation;
    } else if (this.state.refillHintItem !== null) {
      const slot = this.state.griddle[this.state.refillHintItem];
      if (slot?.phase === 'empty') targetStation = this.state.refillHintItem;
      else if (slot?.phase === 'raw') targetStation = 'spices';
    }

    if (!targetStation) {
      this.tutorialRing.visible = false;
      return;
    }

    const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 6.5);
    const ringScale = 0.92 + pulse * 0.22;

    if (targetStation === 'customer') {
      this.tutorialRing.visible = true;
      this.tutorialRing.position.set(0, 0.12, -1.58);
      this.tutorialRing.scale.setScalar(2.4 * ringScale);
      this.tutorialRingMat.color.setHex(0x4ade80);
      this.tutorialRingMat.opacity = 0.45 + pulse * 0.4;
      return;
    }

    const pos = this.counter.layout.positions[targetStation];
    if (!pos) {
      this.tutorialRing.visible = false;
      return;
    }

    this.tutorialRing.visible = true;
    const isGriddle = this.counter.layout.griddleItems.includes(targetStation as MenuItemId);
    const yOff = isGriddle ? COUNTER_Y + 0.056 : COUNTER_Y + 0.016;
    const baseScale = targetStation === 'tahina' || targetStation === 'spices' ? 0.72 : 1.05;
    this.tutorialRing.position.set(pos.x, targetStation === 'light_switch' ? pos.y : yOff, pos.z);
    this.tutorialRing.scale.setScalar(baseScale * ringScale);
    this.tutorialRingMat.color.setHex(0xffd54f);
    this.tutorialRingMat.opacity = 0.48 + pulse * 0.42;
  }

  public dispose(): void {
    this.disposed = true;
    this.sound.setAmbienceActive(false);
    this.sound.setSizzleLoop(false);
    this.sound.setFlyBuzz(false);
    this.sound.setRadioStation('off', false);
    window.cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timerId);
    this.resizeObserver.disconnect();
    window.removeEventListener('orientationchange', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);

    this.clearAllCustomerRigs();
    this.clearAllFlyRigs();
    this.clearRunnerRig();
    this.particles.dispose();
    this.weatherEffects.dispose();
    this.textures.dispose();
    this.envMap.dispose();
    this.tutorialRing.geometry.dispose();
    this.tutorialRingMat.dispose();
    this.counter.ratingSignRig.dispose();
    disposeObjectTree(this.rivalCartRig.root);
    disposeObjectTree(this.taxCollectorAdamRig.root);
    this.strayDogRigs.forEach((d) => disposeObjectTree(d.root));
    disposeObjectTree(this.silentHustlerRig.root);
    disposeObjectTree(this.thrownAzizaMesh);
    disposeObjectTree(this.venue.group);
    disposeObjectTree(this.counter.group);
    disposeObjectTree(this.hands.root);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
