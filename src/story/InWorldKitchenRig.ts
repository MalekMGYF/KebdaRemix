import * as THREE from 'three';
import { buildAzizaStickModel } from '../game/scene/communityProps';
import { createFinoBreadMesh } from '../game/scene/finoLoader';
import {
  BREAD_META,
  HeldItemState,
  LiveBreadKind,
  LiveGrillSlot,
  LiveMeatKind,
  LiveToppingKind,
  MEAT_META,
  TOPPING_META,
} from './liveCookingLogic';
import { createArabicSignTexture, disposeObject3D } from './storyScenes';
import { acquireStoryTextureLibrary, StoryTextureLibrary } from './storyTextures';
import { BusinessTier, StockCrateKind, StoryIngredientId } from './storyTypes';

export type KitchenInteractKind =
  | { type: 'open_close_sign' }
  | { type: 'raw_tray'; meat: LiveMeatKind }
  | { type: 'grill_slot'; slotIndex: number }
  | { type: 'bread_stack'; bread: LiveBreadKind }
  | { type: 'topping'; topping: LiveToppingKind }
  | { type: 'cleaning_rag' }
  | { type: 'trash_bin' }
  | { type: 'delivery_box' };

/**
 * Strictly separated bread stack pedestal anchors & non-overlapping colliders:
 * - Euclidean gap = hypot(0.94 - 0.66, 0.24 - (-0.26)) = 0.573m (57.3cm >> 34cm minimum!)
 * - Pure 19cm air gap along Z AND 22.7 deg horizontal view separation from cook stand!
 */
export const FINO_STACK_POS = { x: 0.94, y: 0.98, z: -0.26 } as const;
export const BALADI_STACK_POS = { x: 0.72, y: 1.04, z: 0.24 } as const;
export const FINO_COLLIDER_BOUNDS = {
  minX: FINO_STACK_POS.x - 0.13,
  maxX: FINO_STACK_POS.x + 0.13,
  minZ: FINO_STACK_POS.z - 0.15,
  maxZ: FINO_STACK_POS.z + 0.15,
} as const;
export const BALADI_COLLIDER_BOUNDS = {
  minX: BALADI_STACK_POS.x - 0.16,
  maxX: BALADI_STACK_POS.x + 0.16,
  minZ: BALADI_STACK_POS.z - 0.16,
  maxZ: BALADI_STACK_POS.z + 0.16,
} as const;

export interface KitchenTargetMeta {
  id: string;
  action: KitchenInteractKind;
  mesh: THREE.Object3D;
  visualGroup: THREE.Object3D;
  getLabel: (held: HeldItemState, slots: readonly LiveGrillSlot[], isOpen: boolean) => string;
}

interface EmissiveSlotBackup {
  mat: THREE.MeshStandardMaterial;
  baseHex: number;
  baseIntensity: number;
}

interface GrillSlotVisual {
  group: THREE.Group;
  meatGroup: THREE.Group;
  portionClusters: THREE.Group[];
  meatMat: THREE.MeshStandardMaterial;
  barGroup: THREE.Group;
  barFill: THREE.Mesh;
  barFillMat: THREE.MeshBasicMaterial;
  progressDots: THREE.MeshBasicMaterial[];
  portionBadge: THREE.Mesh;
  portionBadgeMat: THREE.MeshBasicMaterial;
  lastPortionShown: number;
  readyRing: THREE.Mesh;
  steamPuffs: THREE.Mesh[];
  hitbox: THREE.Mesh;
}

function createPortionBadgeTexture(portions: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 64);
    ctx.fillStyle = portions <= 1 ? 'rgba(180, 83, 9, 0.95)' : 'rgba(20, 83, 45, 0.95)';
    ctx.strokeStyle = portions <= 1 ? '#fde047' : '#86efac';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(6, 6, 116, 52, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${portions}/4`, 64, 34);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Generous effortless interaction reach (meters) covering the entire griddle, trays, bread, toppings & Customer #1 from one central spot */
export const COOKING_INTERACT_REACH_M = 4.5;

export interface VenueAnchor {
  x: number;
  z: number;
  /** World Z coordinate where Queue Spot #1 stands (1.25m directly in front of counter center) */
  queueZ: number;
  /** World X center for the single-file queue */
  queueCenterX: number;
  /** World point flush behind the counter where the cook naturally stands */
  cookStandX: number;
  cookStandZ: number;
}

export function getVenueAnchorForTier(tier: BusinessTier): VenueAnchor {
  if (tier === 0) {
    // Uncle Ahmed's Cart backed against North Market Street wall (-4.90) with 1.45m clear cook workspace
    return {
      x: -7.5,
      z: -2.76,
      queueCenterX: -7.5,
      queueZ: -1.51,
      cookStandX: -7.5,
      cookStandZ: -3.82,
    };
  }
  if (tier === 1) {
    // Player's Own Small Cart backed against North Market Street wall (-4.90) with 1.45m workspace
    return {
      x: 7.5,
      z: -2.76,
      queueCenterX: 7.5,
      queueZ: -1.51,
      cookStandX: 7.5,
      cookStandZ: -3.82,
    };
  }
  if (tier === 2) {
    // Player's Built-In Ground-Floor Shop ("مطعم ملك الكبدة") inside Building N4 at (7.5, -4.90)
    return {
      x: 7.5,
      z: -2.76,
      queueCenterX: 7.5,
      queueZ: -1.51,
      cookStandX: 7.5,
      cookStandZ: -3.82,
    };
  }
  // Tier 3 Modern Restaurant front terrace counter in Upscale Corniche Boulevard
  return {
    x: 24.0,
    z: -29.2,
    queueCenterX: 24.0,
    queueZ: -27.95,
    cookStandX: 24.0,
    cookStandZ: -30.28,
  };
}

// Warm emissive hover & tactile bounce replace wireframe selection boxes completely!

function buildFallbackOpenFino(): THREE.Group {
  const g = new THREE.Group();
  const crustMat = new THREE.MeshStandardMaterial({
    color: 0xd99640,
    roughness: 0.8,
    flatShading: true,
  });
  const crumbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.88,
    flatShading: true,
  });
  const outer = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.13, 5, 10), crustMat);
  outer.rotation.x = Math.PI / 2;
  outer.position.y = 0.04;
  const crumb = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.025, 0.155), crumbMat);
  crumb.position.y = 0.07;
  g.add(outer, crumb);
  return g;
}

/**
 * Creates a crisp, physical miniature 3D Arabic tent-plaque mounted directly on the counter.
 * Angled cleanly toward the standing cook (-Z looking toward +Z) for instant 1-glance legibility.
 */
function createCounterPlaque(
  text: string,
  accentColor: string,
  width = 0.24,
  height = 0.084,
  drawBaladiIcon = false,
): THREE.Group {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich dark espresso plaque body
    ctx.fillStyle = '#1f1007';
    ctx.fillRect(0, 0, 256, 96);
    // Colored top category accent strip
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, 256, 14);
    // Crisp gold frame
    ctx.strokeStyle = '#e6b35a';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 88);
    // Crisp bold Arabic label (optional custom hand-drawn golden Baladi pita icon — zero missing glyph boxes!)
    ctx.fillStyle = '#fff8e6';
    ctx.font = '900 42px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (drawBaladiIcon) {
      // Draw crisp golden round Baladi flatbread emblem on left side
      ctx.save();
      ctx.fillStyle = '#e5b869';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(54, 56, 22, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(47, 52, 3, 0, Math.PI * 2);
      ctx.arc(60, 58, 2.5, 0, Math.PI * 2);
      ctx.arc(54, 62, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#fff8e6';
      ctx.fillText(text, 152, 56);
    } else {
      ctx.fillText(text, 128, 56);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const plaqueGroup = new THREE.Group();
  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.012),
    new THREE.MeshStandardMaterial({ color: 0x3b200e, roughness: 0.55, metalness: 0.35 }),
  );
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.006, height - 0.006),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  face.position.z = 0.007;
  plaqueGroup.add(backing, face);
  // Face -Z (toward the cook standing behind the counter) & tilt up cleanly toward eye level
  plaqueGroup.rotation.order = 'YXZ';
  plaqueGroup.rotation.y = Math.PI;
  plaqueGroup.rotation.x = -0.46;
  return plaqueGroup;
}

/**
 * Live In-World 3D First-Person Cooking Rig mounted directly onto the active cart/shop counter.
 * Reuses Classic Mode's brushed stainless steel, seasoned cast-iron griddle, real open Fino GLB,
 * glass pickle jar, squeeze bottles, tissue box, and Aziza stick!
 */
export class InWorldKitchenRig {
  public readonly root = new THREE.Group();
  public readonly raycastTargets: THREE.Object3D[] = [];
  private readonly targetMap = new Map<string, KitchenTargetMeta>();
  private readonly lib: StoryTextureLibrary;

  private signFrontMat!: THREE.MeshBasicMaterial;
  private signBackMat!: THREE.MeshBasicMaterial;
  private signGlowMat!: THREE.MeshBasicMaterial;
  private openTex!: THREE.CanvasTexture;
  private closedTex!: THREE.CanvasTexture;

  private readonly trayGroups = new Map<LiveMeatKind, THREE.Group>();
  private readonly trayMeatChunks = new Map<LiveMeatKind, THREE.Mesh[]>();
  private readonly finoLoaves: THREE.Object3D[] = [];
  private readonly baladiLoaves: THREE.Object3D[] = [];
  private readonly toppingVesselMeshes: THREE.Object3D[] = [];
  private readonly grillVisuals: GrillSlotVisual[] = [];
  private readonly portionBadgeTextures: Record<number, THREE.CanvasTexture> = {};
  private currentHighlightedId: string | null = null;
  private extraServiceCounterGroup: THREE.Group;
  private underCartShelfGroup!: THREE.Group;

  // Live 3D stock counter plaques right beneath cart stations ([كبدة: 12], [عيش: 8], [إضافات: 15])
  private stockBadgeMats: Partial<Record<'meat' | 'bread' | 'extras', THREE.MeshBasicMaterial>> = {};
  private stockBadgeLastCount: Record<'meat' | 'bread' | 'extras', number> = {
    meat: -1,
    bread: -1,
    extras: -1,
  };
  private currentMeatStock = 25;
  private currentBreadStock = 35;
  private currentExtrasStock = 30;

  // Empty-tray subtle shake + Refill sparkle/dust burst particles
  private readonly shakeTimers = new Map<string, number>();
  private readonly shakeBasePositions = new Map<string, THREE.Vector3>();
  private readonly refillParticles: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
  private refillBurstTimer = 0;

  // Express Delivery 3D runner NPC + delivered wooden box beside the cart
  private deliveryBoxGroup!: THREE.Group;
  private deliveryBoxBeacon!: THREE.Mesh;
  private deliveryRunnerGroup!: THREE.Group;
  private deliveryBoxAvailable = false;

  // Animated 3D Metal Spatula/Tongs for interactive stirring (`تقليب الكبدة 🔄`)
  private spatulaGroup!: THREE.Group;
  private stirAnimSlotIdx = -1;
  private stirAnimTimer = 0;

  // Counter dirt, flies, cleaning rag & sparkle burst
  private dirtGroup!: THREE.Group;
  private readonly flyMeshes: THREE.Group[] = [];
  private readonly sparkleMeshes: THREE.Mesh[] = [];
  private sparkleTimer = 0;
  private counterIsDirty = false;

  // Tactile tap scale-bounce + warm emissive hover highlight tracking (ZERO wireframe boxes!)
  private readonly targetBounceGroups = new Map<string, THREE.Object3D>();
  private readonly bounceTimers = new Map<string, number>();
  private readonly targetEmissiveMats = new Map<string, EmissiveSlotBackup[]>();
  private readonly claimedMaterials = new Set<THREE.Material>();
  private brightLightsGroup!: THREE.Group;

  constructor(lib?: StoryTextureLibrary) {
    this.lib = lib ?? acquireStoryTextureLibrary(4);
    this.root.name = 'in_world_kitchen_rig';
    for (let p = 1; p <= 4; p += 1) {
      this.portionBadgeTextures[p] = createPortionBadgeTexture(p);
    }

    // Standalone compact service counter table used for Tier 2 Small Shop & Tier 3 Restaurant fronts (counter top at Y = 0.98m)
    this.extraServiceCounterGroup = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(2.72, 0.92, 1.38),
      new THREE.MeshStandardMaterial({
        map: this.lib.woodGrain,
        color: 0x9a653e,
        roughness: 0.72,
      }),
    );
    base.position.y = 0.46;
    this.extraServiceCounterGroup.add(base);
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(2.84, 0.08, 1.5),
      new THREE.MeshStandardMaterial({
        map: this.lib.classic.metalAlbedo,
        bumpMap: this.lib.classic.metalBump,
        bumpScale: 0.004,
        roughness: 0.3,
        metalness: 0.78,
      }),
    );
    top.position.y = 0.94;
    this.extraServiceCounterGroup.add(top);
    const grillBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.08, 0.88),
      new THREE.MeshStandardMaterial({
        map: this.lib.classic.griddleAlbedo,
        roughness: 0.45,
        metalness: 0.55,
      }),
    );
    grillBase.position.set(-0.07, 1.0, 0);
    this.extraServiceCounterGroup.add(grillBase);
    this.extraServiceCounterGroup.visible = false;
    this.root.add(this.extraServiceCounterGroup);

    this.buildOpenCloseSign();
    this.buildRawMeatTrays();
    this.buildGrillSlots();
    this.buildGriddleSpatula();
    this.buildBreadStacks();
    this.buildToppings();
    this.buildDecorativeCartProps();
    this.buildUnderCartShelf();
    this.buildCleaningAndDirtSystem();
    this.buildTrashBin();
    this.buildQueueWaitingMat();
    this.buildBrightCartLights();
    this.buildCartStockBadges();
    this.buildRefillParticlesAndDelivery();
  }

  private buildBrightCartLights(): void {
    this.brightLightsGroup = new THREE.Group();
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.4, metalness: 0.7 });
    for (const lx of [-1.05, 0, 1.05]) {
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 8), shadeMat);
      shade.position.set(lx, 2.34, 0.55);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), bulbMat);
      bulb.position.set(lx, 2.27, 0.55);
      this.brightLightsGroup.add(shade, bulb);
    }
    this.brightLightsGroup.visible = false;
    this.root.add(this.brightLightsGroup);
  }

  public setBrightLightsEnabled(enabled: boolean): void {
    if (this.brightLightsGroup) {
      this.brightLightsGroup.visible = enabled;
    }
  }

  private buildQueueWaitingMat(): void {
    // Warm woven Egyptian waiting mat directly at Queue Spot #1 (z = +1.25m in front of cart) + woven queue runner & chalk stepping marks behind
    const matGroup = new THREE.Group();
    matGroup.position.set(0, 0.141, 0);

    const rugOuter = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.014, 1.56),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.94 }),
    );
    rugOuter.position.set(0, 0.007, 1.65);
    const rugBorder = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 0.016, 1.42),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.9 }),
    );
    rugBorder.position.set(0, 0.008, 1.65);
    const rugCenter = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.018, 1.24),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.94 }),
    );
    rugCenter.position.set(0, 0.009, 1.65);
    matGroup.add(rugOuter, rugBorder, rugCenter);

    // Subtle chalk floor marks for Queue Spots #2, #3, #4 (1.35m single-file spacing behind Spot #1)
    const chalkMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.54,
      side: THREE.DoubleSide,
    });
    for (let slot = 1; slot <= 3; slot += 1) {
      const zPos = 1.25 + slot * 1.35;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.3, 18), chalkMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.014, zPos);
      matGroup.add(ring);
    }

    this.root.add(matGroup);
  }

  private registerTarget(meta: KitchenTargetMeta): void {
    meta.mesh.userData.kitchenTargetId = meta.id;
    this.raycastTargets.push(meta.mesh);
    this.targetMap.set(meta.id, meta);
    this.targetBounceGroups.set(meta.id, meta.visualGroup);

    // Attach direct-tap raycasting to ALL child meshes & record unique materials for smooth emissive hover glow!
    const backups: EmissiveSlotBackup[] = [];
    const seenForTarget = new Set<THREE.Material>();
    meta.visualGroup.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.userData.kitchenTargetId = meta.id;
      if (child !== meta.mesh) {
        this.raycastTargets.push(child);
      }
      if (!child.visible) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((rawMat, matIdx) => {
        if (!(rawMat instanceof THREE.MeshStandardMaterial)) return;
        let mat = rawMat;
        if (this.claimedMaterials.has(mat) && !seenForTarget.has(mat)) {
          mat = mat.clone();
          if (Array.isArray(child.material)) {
            child.material[matIdx] = mat;
          } else {
            child.material = mat;
          }
        }
        if (!seenForTarget.has(mat)) {
          seenForTarget.add(mat);
          this.claimedMaterials.add(mat);
          backups.push({
            mat,
            baseHex: mat.emissive.getHex(),
            baseIntensity: mat.emissiveIntensity,
          });
        }
      });
    });
    this.targetEmissiveMats.set(meta.id, backups);
  }

  public triggerTargetBounce(id: string): void {
    if (this.targetBounceGroups.has(id)) {
      this.bounceTimers.set(id, 0.22);
    }
  }

  public getTargetById(id: string): KitchenTargetMeta | undefined {
    return this.targetMap.get(id);
  }

  private buildOpenCloseSign(): void {
    this.openTex = createArabicSignTexture('مفتوح 🟢', 'شغّال الآن', '#0b4a24', '#bbf7d0', '#4ade80');
    this.closedTex = createArabicSignTexture('مغلق 🔴', 'اضغط للفتح', '#631414', '#fecaca', '#f87171');

    // Cleanly mounted high on an UNOBSTRUCTED front hanging bracket so customer sightlines stay wide open!
    const group = new THREE.Group();
    group.position.set(0.54, 2.26, 0.68);

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe6ad38,
      roughness: 0.3,
      metalness: 0.82,
    });

    // Two slim brass hanging chains connecting cleanly up to the front awning frame (Y = 2.38)
    const chainGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6);
    const chainL = new THREE.Mesh(chainGeo, brassMat);
    chainL.position.set(-0.15, 0.17, 0);
    const chainR = new THREE.Mesh(chainGeo, brassMat);
    chainR.position.set(0.15, 0.17, 0);
    group.add(chainL, chainR);

    const board = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.032), brassMat);
    group.add(board);

    this.signFrontMat = new THREE.MeshBasicMaterial({ map: this.closedTex });
    this.signBackMat = new THREE.MeshBasicMaterial({ map: this.closedTex });

    const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.17), this.signFrontMat);
    frontFace.position.z = 0.019;
    group.add(frontFace);

    const backFace = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.17), this.signBackMat);
    backFace.rotation.y = Math.PI;
    backFace.position.z = -0.019;
    group.add(backFace);

    this.signGlowMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const glowTop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.04), this.signGlowMat);
    glowTop.position.y = 0.11;
    const glowBot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.04), this.signGlowMat);
    glowBot.position.y = -0.11;
    group.add(glowTop, glowBot);

    const hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.48, 0.34),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    group.add(hitbox);

    this.root.add(group);
    this.registerTarget({
      id: 'open_close_sign',
      action: { type: 'open_close_sign' },
      mesh: hitbox,
      visualGroup: group,
      getLabel: (_held, _slots, isOpen) =>
        isOpen ? 'اقفل العربية (مغلق 🔴)' : 'افتح العربية للزباين (مفتوح 🟢)',
    });
  }

  private buildRawMeatTrays(): void {
    // Spacious staggered 2x2 raw meat rack on the player's right (-X), framed cleanly inside 16:9 viewport!
    const trayPositions: { meat: LiveMeatKind; x: number; z: number; accent: string }[] = [
      { meat: 'kebda', x: -0.82, z: -0.22, accent: '#dc2626' },
      { meat: 'sogoq', x: -0.82, z: 0.24, accent: '#ea580c' },
      { meat: 'kalawi', x: -1.18, z: -0.22, accent: '#be185d' },
      { meat: 'kofta', x: -1.18, z: 0.24, accent: '#b45309' },
    ];

    const trayMetalMat = new THREE.MeshStandardMaterial({
      map: this.lib.classic.metalAlbedo,
      color: 0xe2e8f0,
      roughness: 0.28,
      metalness: 0.78,
    });

    for (const spec of trayPositions) {
      const g = new THREE.Group();
      g.position.set(spec.x, 1.01, spec.z);

      // Stainless steel Gastro pan with raised rim
      const pan = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.065, 0.32), trayMetalMat);
      g.add(pan);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.345, 0.018, 0.345), trayMetalMat);
      rim.position.y = 0.032;
      g.add(rim);

      const rawMat = new THREE.MeshStandardMaterial({
        color: MEAT_META[spec.meat].rawHex,
        roughness: 0.55,
        flatShading: true,
      });
      const chunks: THREE.Mesh[] = [];
      for (let i = 0; i < 5; i += 1) {
        const chunk = new THREE.Mesh(
          spec.meat === 'sogoq' || spec.meat === 'kofta'
            ? new THREE.CapsuleGeometry(0.024, 0.115, 4, 6)
            : new THREE.DodecahedronGeometry(0.048, 0),
          rawMat,
        );
        if (spec.meat === 'sogoq' || spec.meat === 'kofta') {
          chunk.rotation.z = Math.PI / 2;
        } else {
          chunk.scale.set(1.2, 0.55, 1.0);
        }
        chunk.position.set(
          (i % 2 === 0 ? -0.065 : 0.065) * (i === 4 ? 0 : 1),
          0.056 + (i === 4 ? 0.02 : 0),
          i < 2 ? -0.058 : i < 4 ? 0.058 : 0,
        );
        chunk.rotation.y = i * 0.65;
        g.add(chunk);
        chunks.push(chunk);
      }
      this.trayMeatChunks.set(spec.meat, chunks);

      // Crisp 3D Arabic station plaque mounted right on the cook-facing rim of the tray!
      const plaque = createCounterPlaque(MEAT_META[spec.meat].arabic, spec.accent, 0.22, 0.08);
      plaque.position.set(0, 0.078, -0.172);
      g.add(plaque);

      const hitbox = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.34, 0.44),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitbox.position.y = 0.11;
      g.add(hitbox);

      this.root.add(g);
      this.trayGroups.set(spec.meat, g);

      const info = MEAT_META[spec.meat];
      this.registerTarget({
        id: `tray_${spec.meat}`,
        action: { type: 'raw_tray', meat: spec.meat },
        mesh: hitbox,
        visualGroup: g,
        getLabel: (held) => {
          if (held.kind === 'stock_crate') return 'فضّي البضاعة 📦';
          if (this.currentMeatStock <= 0) return 'نفذ المخزن! محتاج ريستوك 📦';
          return `حط ${info.arabic} على الصاج ${info.emoji}🔥`;
        },
      });
    }
  }

  private buildGrillSlots(): void {
    // Divided cast-iron griddle rim & warm burner glow directly on top of cart grill
    const ironRimMat = new THREE.MeshStandardMaterial({
      color: 0x2c2725,
      roughness: 0.42,
      metalness: 0.72,
    });
    const dividerMid = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.04, 0.022), ironRimMat);
    dividerMid.position.set(-0.02, 1.06, 0.01);
    const dividerCross = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.04, 0.78), ironRimMat);
    dividerCross.position.set(-0.02, 1.06, 0.01);
    this.root.add(dividerMid, dividerCross);

    const emberMat = new THREE.MeshBasicMaterial({
      color: 0xff6b1a,
      transparent: true,
      opacity: 0.62,
    });
    const emberStrip = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.015, 0.76), emberMat);
    emberStrip.position.set(-0.02, 1.035, 0.01);
    this.root.add(emberStrip);

    // Crisp cook-facing griddle plaque (`الصاج 🔥`) right on front edge
    const grillPlaque = createCounterPlaque('الصاج 🔥', '#ea580c', 0.28, 0.088);
    grillPlaque.position.set(-0.02, 1.055, -0.43);
    this.root.add(grillPlaque);

    const coords: [number, number][] = [
      [-0.23, -0.19],
      [0.19, -0.19],
      [-0.23, 0.21],
      [0.19, 0.21],
      [-0.02, -0.34],
      [-0.02, 0.34],
    ];

    const steamGeo = new THREE.SphereGeometry(0.055, 6, 5);
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const griddlePlateMat = new THREE.MeshStandardMaterial({
      map: this.lib.classic.griddleAlbedo,
      color: 0xffffff,
      roughness: 0.48,
      metalness: 0.55,
    });

    coords.forEach(([sx, sz], idx) => {
      const group = new THREE.Group();
      group.position.set(sx, 1.055, sz);

      const zonePlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.3), griddlePlateMat);
      group.add(zonePlate);

      const meatGroup = new THREE.Group();
      const meatMat = new THREE.MeshStandardMaterial({
        color: 0xa63a3a,
        roughness: 0.52,
        flatShading: true,
      });
      // 4 distinct cooked portion clusters so scooping 4/4 -> 3/4 -> 2/4 -> 1/4 visibly shrinks the pile!
      const portionClusters: THREE.Group[] = [];
      const clusterCenters: [number, number][] = [
        [-0.068, -0.055],
        [0.068, -0.055],
        [-0.068, 0.055],
        [0.068, 0.055],
      ];
      for (let c = 0; c < 4; c += 1) {
        const cluster = new THREE.Group();
        const [cx, cz] = clusterCenters[c];
        for (let p = 0; p < 2; p += 1) {
          const piece = new THREE.Mesh(new THREE.DodecahedronGeometry(0.044, 0), meatMat);
          piece.scale.set(1.22, 0.52, 0.96);
          piece.position.set(
            cx + (p === 0 ? -0.014 : 0.018),
            0.032 + p * 0.016,
            cz + (p === 0 ? -0.012 : 0.014),
          );
          piece.rotation.y = (c * 2 + p) * 0.72;
          cluster.add(piece);
        }
        meatGroup.add(cluster);
        portionClusters.push(cluster);
      }
      meatGroup.visible = false;
      group.add(meatGroup);

      const readyRing = new THREE.Mesh(
        new THREE.RingGeometry(0.14, 0.19, 18),
        new THREE.MeshBasicMaterial({
          color: 0x4ade80,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92,
        }),
      );
      readyRing.rotation.x = -Math.PI / 2;
      readyRing.position.y = 0.025;
      readyRing.visible = false;
      group.add(readyRing);

      // Crisp 3D cooking progress bar + 3 readable Classic-style status dots + floating 4/4 portion badge
      const barGroup = new THREE.Group();
      barGroup.position.set(0, 0.27, 0);
      const barBg = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.052, 0.018),
        new THREE.MeshBasicMaterial({ color: 0x1c1009 }),
      );
      barGroup.add(barBg);
      const barFillMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
      const barFill = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.032, 0.024), barFillMat);
      barGroup.add(barFill);

      const progressDots: THREE.MeshBasicMaterial[] = [];
      const dotGeo = new THREE.SphereGeometry(0.02, 8, 6);
      for (let d = 0; d < 3; d += 1) {
        const dotMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.position.set((d - 1) * 0.082, 0.054, 0);
        barGroup.add(dot);
        progressDots.push(dotMat);
      }

      const portionBadgeMat = new THREE.MeshBasicMaterial({
        map: this.portionBadgeTextures[4],
        transparent: true,
        side: THREE.DoubleSide,
      });
      const portionBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.155, 0.078), portionBadgeMat);
      portionBadge.position.set(0, 0.102, 0.01);
      portionBadge.visible = false;
      barGroup.add(portionBadge);

      barGroup.visible = false;
      group.add(barGroup);

      const steamPuffs: THREE.Mesh[] = [];
      for (let s = 0; s < 3; s += 1) {
        const puff = new THREE.Mesh(steamGeo, steamMat.clone());
        puff.position.set((s - 1) * 0.05, 0.1 + s * 0.12, 0);
        puff.visible = false;
        group.add(puff);
        steamPuffs.push(puff);
      }

      const hitbox = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.16, 0.36),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitbox.position.y = 0.06;
      group.add(hitbox);

      this.root.add(group);
      this.grillVisuals.push({
        group,
        meatGroup,
        portionClusters,
        meatMat,
        barGroup,
        barFill,
        barFillMat,
        progressDots,
        portionBadge,
        portionBadgeMat,
        lastPortionShown: 4,
        readyRing,
        steamPuffs,
        hitbox,
      });

      this.registerTarget({
        id: `grill_slot_${idx}`,
        action: { type: 'grill_slot', slotIndex: idx },
        mesh: hitbox,
        visualGroup: group,
        getLabel: (held, slots) => {
          const sl = slots[idx];
          if (!sl || sl.phase === 'empty' || !sl.meat) {
            return 'صاج ساخن (فاضي) 🔥';
          }
          const m = MEAT_META[sl.meat];
          if (sl.phase === 'cooking') {
            return `${m.arabic} بتستوي (${Math.round(sl.cookProgress * 100)}%) 🔥`;
          }
          if (sl.phase === 'burnt') {
            return `شيل ${m.arabic} المحروقة للزبالة 🗑️`;
          }
          const rem = Math.max(1, sl.portionsRemaining || 1);
          if (held.kind === 'sandwich' && !held.meat) {
            return sl.phase === 'warning'
              ? `احشي ${m.arabic} (${rem}/4) — قلّبها قبل ما تنشف! 🥖`
              : `احشي ${m.arabic} في ${BREAD_META[held.bread].arabic} (${rem}/4) 🥖✨`;
          }
          if (sl.phase === 'warning') {
            return `قلّب ${m.arabic} بسرعة عشان ما تتحرقش! 🔄 (${rem}/4)`;
          }
          return `قلّب ${m.arabic} 🔄 (${rem}/4) · أو امسك عيش للغرف`;
        },
      });
    });
  }

  private buildGriddleSpatula(): void {
    // 3D Stainless-steel Egyptian grill spatula resting neatly on the griddle rim
    this.spatulaGroup = new THREE.Group();
    const bladeMat = new THREE.MeshStandardMaterial({
      map: this.lib.classic.metalAlbedo,
      color: 0xe2e8f0,
      roughness: 0.25,
      metalness: 0.85,
    });
    const handleMat = new THREE.MeshStandardMaterial({
      map: this.lib.woodGrain,
      color: 0x7c2d12,
      roughness: 0.72,
    });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.16), bladeMat);
    blade.position.set(0, 0.01, 0.1);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.012, 0.13), bladeMat);
    neck.position.set(0, 0.025, -0.02);
    neck.rotation.x = -0.22;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.16, 8), handleMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0.044, -0.14);
    this.spatulaGroup.add(blade, neck, handle);
    this.spatulaGroup.position.set(-0.56, 1.07, -0.28);
    this.spatulaGroup.rotation.set(0, 0.35, 0);
    this.root.add(this.spatulaGroup);
  }

  public triggerStirAnimation(slotIndex: number): void {
    if (slotIndex < 0 || slotIndex >= this.grillVisuals.length) return;
    this.stirAnimSlotIdx = slotIndex;
    this.stirAnimTimer = 0.52;
  }

  private buildUnderCartShelf(): void {
    // Lower storage shelf tucked cleanly under the cart (Y = 0.20..0.52):
    // Vintage Egyptian Radio + Teal Gas Cylinder (أنبوبة بوتاجاز) + Spare Wooden Supply Crate
    this.underCartShelfGroup = new THREE.Group();

    const shelfMat = new THREE.MeshStandardMaterial({
      map: this.lib.woodGrain,
      color: 0x8a5832,
      roughness: 0.8,
    });
    const shelfPlank = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.045, 1.04), shelfMat);
    shelfPlank.position.set(0, 0.18, 0);
    this.underCartShelfGroup.add(shelfPlank);

    // 1. Teal Egyptian Gas Cylinder (أنبوبة بوتاجاز) tucked on far right under cart
    const gasGroup = new THREE.Group();
    const gasTealMat = new THREE.MeshStandardMaterial({
      color: 0x0f766e,
      roughness: 0.42,
      metalness: 0.38,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.3,
      metalness: 0.82,
    });
    const cylBody = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 14), gasTealMat);
    cylBody.position.y = 0.2;
    const cylTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      gasTealMat,
    );
    cylTop.position.y = 0.38;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 10, 1, true), gasTealMat);
    collar.position.y = 0.48;
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.07, 8), brassMat);
    valve.position.y = 0.5;
    gasGroup.add(cylBody, cylTop, collar, valve);
    gasGroup.position.set(-0.84, 0.2, -0.12);
    this.underCartShelfGroup.add(gasGroup);

    // 2. Vintage Egyptian Street Radio (راديو الحارة) on center-left lower shelf
    const radioGroup = new THREE.Group();
    const radioBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.22, 0.16),
      new THREE.MeshStandardMaterial({ map: this.lib.woodGrain, color: 0x7c3f1d, roughness: 0.65 }),
    );
    radioBody.position.y = 0.11;
    const grille = new THREE.Mesh(
      new THREE.BoxGeometry(0.19, 0.14, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xd6c3a5, roughness: 0.9 }),
    );
    grille.position.set(-0.06, 0.11, -0.082);
    const dial = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.06, 0.02),
      new THREE.MeshBasicMaterial({ color: 0xfde68a }),
    );
    dial.position.set(0.1, 0.14, -0.082);
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.005, 0.32, 5),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 }),
    );
    antenna.position.set(0.14, 0.34, 0.04);
    antenna.rotation.z = -0.22;
    radioGroup.add(radioBody, grille, dial, antenna);
    radioGroup.position.set(0.08, 0.2, -0.24);
    this.underCartShelfGroup.add(radioGroup);

    // 3. Spare Wooden Supply Crate on left side under cart
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.28, 0.38),
      new THREE.MeshStandardMaterial({ map: this.lib.woodGrain, color: 0xb4783e, roughness: 0.85 }),
    );
    crate.position.set(0.76, 0.34, -0.14);
    this.underCartShelfGroup.add(crate);

    this.root.add(this.underCartShelfGroup);
  }

  private buildBreadStacks(): void {
    const boardMat = new THREE.MeshStandardMaterial({
      map: this.lib.woodGrain,
      color: 0xd9a773,
      roughness: 0.78,
      flatShading: true,
    });
    const raisedBaseMat = new THREE.MeshStandardMaterial({
      map: this.lib.woodGrain,
      color: 0xb67d47,
      roughness: 0.76,
      flatShading: true,
    });

    // 1. FINO BREAD STACK (`عيش فينو`) on its OWN forward-left wooden pedestal at FINO_STACK_POS!
    const finoPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.34), boardMat);
    finoPedestal.position.set(FINO_STACK_POS.x, FINO_STACK_POS.y + 0.02, FINO_STACK_POS.z);
    this.root.add(finoPedestal);

    const finoGroup = new THREE.Group();
    finoGroup.position.set(FINO_STACK_POS.x, FINO_STACK_POS.y + 0.04, FINO_STACK_POS.z);
    for (let i = 0; i < 3; i += 1) {
      const loaf = createFinoBreadMesh(buildFallbackOpenFino, 1.24);
      loaf.rotation.y = Math.PI / 2 + (i - 1) * 0.05;
      loaf.position.set(0, i * 0.052, (i - 1) * 0.015);
      finoGroup.add(loaf);
      this.finoLoaves.push(loaf);
    }
    const finoPlaque = createCounterPlaque('فينو 🥖', '#d97706', 0.21, 0.074);
    finoPlaque.position.set(0, 0.046, -0.155);
    finoGroup.add(finoPlaque);

    // Narrow, tight rectangular bounding box (`finoStackCollider`) — ZERO bleed into Baladi!
    const finoStackCollider = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.22, 0.3),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    finoStackCollider.name = 'finoStackCollider';
    finoStackCollider.position.y = 0.1;
    finoGroup.add(finoStackCollider);
    this.root.add(finoGroup);

    this.registerTarget({
      id: 'bread_fino',
      action: { type: 'bread_stack', bread: 'fino' },
      mesh: finoStackCollider,
      visualGroup: finoGroup,
      getLabel: (held) => {
        if (held.kind === 'stock_crate') return 'فضّي البضاعة 📦';
        if (this.currentBreadStock <= 0) return 'نفذ المخزن! محتاج ريستوك 📦';
        return 'عيش فينو 🥖';
      },
    });

    // 2. BALADI BREAD STACK (`عيش بلدي`) on its OWN raised wooden base shifted back-left (57cm gap — ZERO overlap!)
    const baladiPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.19, 0.075, 14), raisedBaseMat);
    baladiPedestal.position.set(BALADI_STACK_POS.x, BALADI_STACK_POS.y - 0.02, BALADI_STACK_POS.z);
    this.root.add(baladiPedestal);

    const baladiGroup = new THREE.Group();
    baladiGroup.position.set(BALADI_STACK_POS.x, BALADI_STACK_POS.y + 0.018, BALADI_STACK_POS.z);
    const baladiMat = new THREE.MeshStandardMaterial({
      map: this.lib.classic.baladiCrust,
      color: 0xf4e1be,
      roughness: 0.88,
    });
    for (let i = 0; i < 4; i += 1) {
      const pita = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.15, 0.034, 14), baladiMat);
      pita.position.set(i % 2 === 0 ? -0.006 : 0.006, 0.018 + i * 0.036, 0);
      pita.rotation.y = i * 0.8;
      baladiGroup.add(pita);
      this.baladiLoaves.push(pita);
    }
    // Crisp Baladi plaque using hand-drawn golden pita emblem (zero missing glyph!)
    const baladiPlaque = createCounterPlaque('بلدي', '#b45309', 0.22, 0.078, true);
    baladiPlaque.position.set(0, 0.21, -0.02);
    baladiGroup.add(baladiPlaque);

    // Standalone tight cylinder collider (`baladiStackCollider`) — 100% exclusive Baladi touch accuracy!
    const baladiStackCollider = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.3, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    baladiStackCollider.name = 'baladiStackCollider';
    baladiStackCollider.position.y = 0.15;
    baladiGroup.add(baladiStackCollider);
    this.root.add(baladiGroup);

    this.registerTarget({
      id: 'bread_baladi',
      action: { type: 'bread_stack', bread: 'baladi' },
      mesh: baladiStackCollider,
      visualGroup: baladiGroup,
      getLabel: (held) => {
        if (held.kind === 'stock_crate') return 'فضّي البضاعة 📦';
        if (this.currentBreadStock <= 0) return 'نفذ المخزن! محتاج ريستوك 📦';
        return 'عيش بلدي 🫓';
      },
    });
  }

  private buildToppings(): void {
    // Sleek 3-step terraced spice riser on far-left (+X = 1.24) keeping ALL 3 bottles & plaques
    // high above the bottom-left joystick and cleanly separated from Fino & Baladi!
    const riserX = 1.24;
    const riserMat = new THREE.MeshStandardMaterial({
      map: this.lib.woodGrain,
      color: 0x7c4824,
      roughness: 0.72,
    });
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.055, 0.26), riserMat);
    step1.position.set(riserX, 1.012, -0.1);
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.105, 0.26), riserMat);
    step2.position.set(riserX, 1.037, 0.18);
    const step3 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.155, 0.26), riserMat);
    step3.position.set(riserX, 1.062, 0.45);
    this.root.add(step1, step2, step3);

    // 1. Classic Tahina Squeeze Bottle (طحينة)
    const tahinaGroup = new THREE.Group();
    tahinaGroup.position.set(riserX, 1.04, -0.1);
    const tahinaVessel = new THREE.Group();
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.062, 0.24, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35 }),
    );
    bottle.position.y = 0.12;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.059, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.5 }),
    );
    band.position.y = 0.13;
    const capRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.056, 0.04, 10),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35 }),
    );
    capRing.position.y = 0.255;
    const nozzle = new THREE.Mesh(
      new THREE.ConeGeometry(0.022, 0.075, 8),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 }),
    );
    nozzle.position.y = 0.31;
    tahinaVessel.add(bottle, band, capRing, nozzle);
    this.toppingVesselMeshes.push(tahinaVessel);
    tahinaGroup.add(tahinaVessel);

    const tahinaPlaque = createCounterPlaque('طحينة 🥣', '#d97706', 0.21, 0.074);
    tahinaPlaque.position.set(0, 0.145, -0.088);
    tahinaGroup.add(tahinaPlaque);

    const tHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.44, 0.28),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    tHit.position.y = 0.2;
    tahinaGroup.add(tHit);
    this.root.add(tahinaGroup);

    this.registerTarget({
      id: 'topping_tahina',
      action: { type: 'topping', topping: 'tahina' },
      mesh: tHit,
      visualGroup: tahinaGroup,
      getLabel: (held) => {
        if (held.kind === 'stock_crate') return 'فضّي البضاعة 📦';
        if (this.currentExtrasStock <= 0) return 'نفذ المخزن! محتاج ريستوك 📦';
        return `ضيف ${TOPPING_META.tahina.arabic} ${TOPPING_META.tahina.emoji}`;
      },
    });

    // 2. Classic Glass Pickle Jar with Visible Colorful Pickles Inside (برطمان مخلل)
    const picklesGroup = new THREE.Group();
    picklesGroup.position.set(riserX, 1.09, 0.18);
    const picklesVessel = new THREE.Group();
    const brineMat = new THREE.MeshStandardMaterial({
      color: 0xe6a832,
      transparent: true,
      opacity: 0.48,
      roughness: 0.25,
    });
    const brine = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.084, 0.16, 12), brineMat);
    brine.position.y = 0.088;
    picklesVessel.add(brine);

    const pColors = [0x22c55e, 0xf97316, 0xeab308, 0xdb2777, 0x84cc16, 0xef4444];
    for (let i = 0; i < 6; i += 1) {
      const bit = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.032, 0),
        new THREE.MeshStandardMaterial({ color: pColors[i], roughness: 0.55, flatShading: true }),
      );
      const a = (i / 6) * Math.PI * 2;
      bit.position.set(Math.cos(a) * 0.044, 0.055 + (i % 3) * 0.042, Math.sin(a) * 0.044);
      picklesVessel.add(bit);
    }

    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.34,
      roughness: 0.12,
      metalness: 0.15,
      depthWrite: false,
    });
    const glassJar = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.094, 0.21, 14), glassMat);
    glassJar.position.y = 0.105;
    glassJar.renderOrder = 2;
    const jarLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.092, 0.032, 12),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4, metalness: 0.5 }),
    );
    jarLid.position.y = 0.22;
    picklesVessel.add(glassJar, jarLid);
    this.toppingVesselMeshes.push(picklesVessel);
    picklesGroup.add(picklesVessel);

    const picklesPlaque = createCounterPlaque('مخلل 🥒', '#16a34a', 0.21, 0.074);
    picklesPlaque.position.set(0, 0.265, -0.02);
    picklesGroup.add(picklesPlaque);

    const pHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.38, 0.28),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    pHit.position.y = 0.15;
    picklesGroup.add(pHit);
    this.root.add(picklesGroup);

    this.registerTarget({
      id: 'topping_pickles',
      action: { type: 'topping', topping: 'pickles' },
      mesh: pHit,
      visualGroup: picklesGroup,
      getLabel: (held) => {
        if (held.kind === 'stock_crate') return 'فضّي البضاعة 📦';
        if (this.currentExtrasStock <= 0) return 'نفذ المخزن! محتاج ريستوك 📦';
        return `ضيف ${TOPPING_META.pickles.arabic} ${TOPPING_META.pickles.emoji}`;
      },
    });

    // 3. Fiery Shatta Squeeze Bottle (شطة حارة) — top step of riser, plaque stands crisp & clear!
    const shattaGroup = new THREE.Group();
    shattaGroup.position.set(riserX, 1.14, 0.45);
    const shattaVessel = new THREE.Group();
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.058, 0.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }),
    );
    jar.position.y = 0.1;
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.045, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.5 }),
    );
    stripe.position.y = 0.1;
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.032, 0.075, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32 }),
    );
    cap.position.y = 0.235;
    shattaVessel.add(jar, stripe, cap);
    this.toppingVesselMeshes.push(shattaVessel);
    shattaGroup.add(shattaVessel);

    const shattaPlaque = createCounterPlaque('شطة 🌶️', '#dc2626', 0.21, 0.074);
    shattaPlaque.position.set(0, 0.305, -0.01);
    shattaGroup.add(shattaPlaque);

    const sHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.42, 0.28),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    sHit.position.y = 0.18;
    shattaGroup.add(sHit);
    this.root.add(shattaGroup);

    this.registerTarget({
      id: 'topping_shatta',
      action: { type: 'topping', topping: 'shatta' },
      mesh: sHit,
      visualGroup: shattaGroup,
      getLabel: (held) => {
        if (held.kind === 'stock_crate') return 'فضّي البضاعة 📦';
        if (this.currentExtrasStock <= 0) return 'نفذ المخزن! محتاج ريستوك 📦';
        return `ضيف ${TOPPING_META.shatta.arabic} ${TOPPING_META.shatta.emoji}`;
      },
    });
  }

  private buildDecorativeCartProps(): void {
    // Classic Tissue Box (علبة مناديل) on back-left corner of counter
    const tissueGroup = new THREE.Group();
    tissueGroup.position.set(1.14, 0.99, 0.56);
    const tBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.1, 0.13),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.65 }),
    );
    tBox.position.y = 0.05;
    const tPaper = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.09, 5),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 }),
    );
    tPaper.position.y = 0.13;
    tissueGroup.add(tBox, tPaper);
    this.root.add(tissueGroup);

    // Classic Aziza Stick (العصاية عزيزة) mounted neatly beside the right pole!
    const aziza = buildAzizaStickModel();
    aziza.group.position.set(-1.32, 0.98, -0.52);
    aziza.group.rotation.set(0.08, 0, -0.15);
    this.root.add(aziza.group);
  }

  private buildCleaningAndDirtSystem(): void {
    // 1. Subtle grease smudges & tiny orbiting buzzing flies on the counter front edge
    this.dirtGroup = new THREE.Group();
    const greaseMat = new THREE.MeshStandardMaterial({
      color: 0x3b2410,
      roughness: 0.18,
      metalness: 0.12,
      transparent: true,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const smudges: [number, number, number][] = [
      [-0.52, 0.56, 0.13],
      [0.05, 0.58, 0.16],
      [0.48, 0.52, 0.11],
    ];
    for (const [sx, sz, rad] of smudges) {
      const blot = new THREE.Mesh(new THREE.CircleGeometry(rad, 10), greaseMat);
      blot.rotation.x = -Math.PI / 2;
      blot.position.set(sx, 0.992, sz);
      this.dirtGroup.add(blot);
    }

    const flyBodyMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
    const flyWingMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    for (let f = 0; f < 3; f += 1) {
      const fly = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 5), flyBodyMat);
      const wL = new THREE.Mesh(new THREE.PlaneGeometry(0.024, 0.012), flyWingMat);
      wL.position.set(-0.014, 0.008, 0);
      wL.rotation.x = -0.6;
      const wR = wL.clone();
      wR.position.x = 0.014;
      fly.add(body, wL, wR);
      fly.position.set((f - 1) * 0.32, 1.18, 0.55);
      this.dirtGroup.add(fly);
      this.flyMeshes.push(fly);
    }
    this.dirtGroup.visible = false;
    this.root.add(this.dirtGroup);

    // 2. Tactile Folded Microfiber Cleaning Rag (فوطة التنظيف 🧽) tucked neatly beside griddle front-right!
    const ragGroup = new THREE.Group();
    ragGroup.position.set(-0.56, 0.99, -0.44);
    const ragClothMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.92,
      flatShading: true,
    });
    const ragStripeMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.88,
    });
    const foldBottom = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.024, 0.15), ragClothMat);
    foldBottom.position.y = 0.014;
    const foldTop = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.13), ragClothMat);
    foldTop.position.set(0.008, 0.032, -0.005);
    foldTop.rotation.y = 0.09;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.022, 0.03), ragStripeMat);
    stripe.position.set(0.008, 0.033, 0.018);
    stripe.rotation.y = 0.09;
    ragGroup.add(foldBottom, foldTop, stripe);

    const ragPlaque = createCounterPlaque('فوطة 🧽', '#0284c7', 0.2, 0.072);
    ragPlaque.position.set(0, 0.072, -0.055);
    ragGroup.add(ragPlaque);

    const ragHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.28, 0.34),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    ragHit.position.y = 0.09;
    ragGroup.add(ragHit);
    this.root.add(ragGroup);

    this.registerTarget({
      id: 'cleaning_rag',
      action: { type: 'cleaning_rag' },
      mesh: ragHit,
      visualGroup: ragGroup,
      getLabel: (held) => {
        if (held.kind === 'stock_crate') return 'فضّي البضاعة في العربية 📦';
        return this.counterIsDirty ? 'امسح ونضف الطاولة 🧽✨' : 'فوطة التنظيف (الطاولة نضيفة ✨)';
      },
    });

    // 3. Golden Clean Sparkle Particles (burst when rag wipes counter)
    const sparkGeo = new THREE.OctahedronGeometry(0.032, 0);
    for (let i = 0; i < 8; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xfef08a : 0x7dd3fc,
        transparent: true,
        opacity: 0,
      });
      const sp = new THREE.Mesh(sparkGeo, mat);
      sp.visible = false;
      this.root.add(sp);
      this.sparkleMeshes.push(sp);
    }
  }

  private createStockCounterTexture(label: string, count: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const empty = count <= 0;
      const low = count > 0 && count <= 5;
      ctx.fillStyle = empty ? '#7f1d1d' : low ? '#78350f' : '#1b1109';
      ctx.fillRect(0, 0, 256, 64);
      ctx.strokeStyle = empty ? '#f87171' : low ? '#fbbf24' : '#e6b35a';
      ctx.lineWidth = 5;
      ctx.strokeRect(3, 3, 250, 58);
      ctx.fillStyle = empty ? '#fecaca' : low ? '#fde68a' : '#fef3c7';
      ctx.font = '900 32px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(empty ? `${label}: فاضي!` : `${label}: ${count}`, 128, 34);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildCartStockBadges(): void {
    // Stock levels deplete physically on trays/bread stacks and alert cleanly in HUD when low,
    // keeping the front counter edge unobstructed behind touch controls!
  }

  private buildRefillParticlesAndDelivery(): void {
    // 1. Animated sparkle + warm dust burst particles when refilling trays
    const pGeo = new THREE.OctahedronGeometry(0.028, 0);
    for (let i = 0; i < 14; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xfde047 : i % 3 === 1 ? 0x4ade80 : 0xfef3c7,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.refillParticles.push({ mesh, vx: 0, vy: 0, vz: 0 });
    }

    // 2. Express Delivery Wooden Box right beside the cart (appears when NPC delivers!)
    this.deliveryBoxGroup = new THREE.Group();
    this.deliveryBoxGroup.position.set(1.66, 0.14, -0.28);
    const boxMat = new THREE.MeshStandardMaterial({
      map: this.lib.woodGrain,
      color: 0xc28a52,
      roughness: 0.82,
      flatShading: true,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x7c4d26, roughness: 0.85, flatShading: true });
    const boxBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.36), boxMat);
    boxBody.position.y = 0.17;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.38), trimMat);
    band.position.y = 0.25;
    this.deliveryBoxBeacon = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.35, 18),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.88 }),
    );
    this.deliveryBoxBeacon.rotation.x = -Math.PI / 2;
    this.deliveryBoxBeacon.position.y = 0.02;
    const boxPlaque = createCounterPlaque('دليفري 📦', '#16a34a', 0.3, 0.09);
    boxPlaque.position.set(0, 0.44, 0);
    const boxHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.65, 0.65),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    boxHit.position.y = 0.28;
    this.deliveryBoxGroup.add(boxBody, band, this.deliveryBoxBeacon, boxPlaque, boxHit);
    this.deliveryBoxGroup.visible = false;
    this.root.add(this.deliveryBoxGroup);

    this.registerTarget({
      id: 'delivery_drop_box',
      action: { type: 'delivery_box' },
      mesh: boxHit,
      visualGroup: this.deliveryBoxGroup,
      getLabel: () => (this.deliveryBoxAvailable ? 'استلم وفضّي الدليفري 📦✨' : ''),
    });

    // 3. 3D Express Delivery Runner NPC (runs along Market Street to drop the crate beside the cart in 10s!)
    this.deliveryRunnerGroup = new THREE.Group();
    const vestMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72, flatShading: true });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, flatShading: true });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xdca175, roughness: 0.75, flatShading: true });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6, flatShading: true });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), vestMat);
    torso.position.y = 1.04;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), skinMat);
    head.position.y = 1.48;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.32), capMat);
    cap.position.set(0, 1.64, 0.03);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.16), pantsMat);
    legL.position.set(-0.11, 0.42, 0);
    const legR = legL.clone();
    legR.position.x = 0.11;
    const carriedBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.28), boxMat);
    carriedBox.position.set(0, 1.05, 0.28);
    this.deliveryRunnerGroup.add(torso, head, cap, legL, legR, carriedBox);
    this.deliveryRunnerGroup.visible = false;
    this.root.add(this.deliveryRunnerGroup);
  }

  public syncExpressDeliveryVisual(state: {
    active: boolean;
    progress01: number;
    boxReady: boolean;
  }): void {
    this.deliveryBoxAvailable = state.boxReady;
    this.deliveryBoxGroup.visible = state.boxReady;
    if (state.active && !state.boxReady) {
      this.deliveryRunnerGroup.visible = true;
      // Sprint smoothly along Market Street from x = +16m down to x = +1.9m beside the cart!
      const p = Math.max(0, Math.min(1, state.progress01));
      const x = 16.0 - p * 14.1;
      const z = 0.9 - p * 1.1;
      const bob = Math.abs(Math.sin(p * Math.PI * 26)) * 0.09;
      this.deliveryRunnerGroup.position.set(x, 0.14 + bob, z);
      this.deliveryRunnerGroup.rotation.y = -Math.PI / 2;
    } else {
      this.deliveryRunnerGroup.visible = false;
    }
  }

  public triggerEmptyShake(targetId: string): void {
    const obj = this.targetBounceGroups.get(targetId);
    if (!obj) return;
    if (!this.shakeBasePositions.has(targetId)) {
      this.shakeBasePositions.set(targetId, obj.position.clone());
    }
    this.shakeTimers.set(targetId, 0.36);
  }

  public triggerRefillBurst(crateType: StockCrateKind): void {
    const originX = crateType === 'meat_crate' ? -0.95 : crateType === 'bread_sack' ? 0.8 : 1.24;
    const originZ = crateType === 'meat_crate' ? 0.0 : crateType === 'bread_sack' ? 0.0 : 0.18;
    this.refillBurstTimer = 0.95;
    this.refillParticles.forEach((p, idx) => {
      const ang = (idx / this.refillParticles.length) * Math.PI * 2;
      const spd = 0.45 + (idx % 3) * 0.22;
      p.mesh.visible = true;
      p.mesh.position.set(originX + Math.cos(ang) * 0.08, 1.14, originZ + Math.sin(ang) * 0.08);
      p.vx = Math.cos(ang) * spd;
      p.vy = 0.72 + (idx % 4) * 0.18;
      p.vz = Math.sin(ang) * spd;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1;
    });
  }

  public syncStockVisuals(meatStock: number, breadStock: number, extrasStock = 30): void {
    this.currentMeatStock = meatStock;
    this.currentBreadStock = breadStock;
    this.currentExtrasStock = extrasStock;

    const visibleMeatCount = meatStock <= 0 ? 0 : Math.max(1, Math.min(5, Math.ceil((meatStock / 25) * 5)));
    for (const chunks of this.trayMeatChunks.values()) {
      for (let i = 0; i < chunks.length; i += 1) {
        chunks[i].visible = i < visibleMeatCount;
      }
    }
    const visibleFino = breadStock <= 0 ? 0 : Math.max(1, Math.min(3, Math.ceil((breadStock / 35) * 3)));
    for (let i = 0; i < this.finoLoaves.length; i += 1) {
      this.finoLoaves[i].visible = i < visibleFino;
    }
    const visibleBaladi = breadStock <= 0 ? 0 : Math.max(1, Math.min(4, Math.ceil((breadStock / 35) * 4)));
    for (let i = 0; i < this.baladiLoaves.length; i += 1) {
      this.baladiLoaves[i].visible = i < visibleBaladi;
    }
    const extrasVisible = extrasStock > 0;
    for (const vessel of this.toppingVesselMeshes) {
      vessel.visible = extrasVisible;
    }

    // Update live 3D counter plaques only when count changes (zero GC churn!)
    const updates: ['meat' | 'bread' | 'extras', string, number][] = [
      ['meat', 'كبدة', meatStock],
      ['bread', 'عيش', breadStock],
      ['extras', 'إضافات', extrasStock],
    ];
    for (const [key, label, val] of updates) {
      if (this.stockBadgeLastCount[key] !== val) {
        this.stockBadgeLastCount[key] = val;
        const mat = this.stockBadgeMats[key];
        if (mat) {
          mat.map?.dispose();
          mat.map = this.createStockCounterTexture(label, val);
          mat.needsUpdate = true;
        }
      }
    }
  }

  public setCounterDirty(isDirty: boolean): void {
    this.counterIsDirty = isDirty;
    this.dirtGroup.visible = isDirty;
  }

  public triggerCleanSparkles(): void {
    this.sparkleTimer = 1.1;
    this.sparkleMeshes.forEach((sp, i) => {
      sp.visible = true;
      sp.position.set(-0.65 + (i / 7) * 1.3, 1.04, 0.42 + (i % 2) * 0.16);
    });
  }

  private buildTrashBin(): void {
    const g = new THREE.Group();
    g.position.set(-1.72, 0, -0.32);

    const binBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.21, 0.72, 12),
      new THREE.MeshStandardMaterial({
        map: this.lib.classic.metalAlbedo,
        color: 0x475569,
        roughness: 0.52,
        metalness: 0.58,
      }),
    );
    binBody.position.y = 0.36;
    g.add(binBody);

    const binRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.03, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.75 }),
    );
    binRim.rotation.x = Math.PI / 2;
    binRim.position.y = 0.72;
    g.add(binRim);

    const binHole = new THREE.Mesh(
      new THREE.CircleGeometry(0.23, 12),
      new THREE.MeshBasicMaterial({ color: 0x0f172a }),
    );
    binHole.rotation.x = -Math.PI / 2;
    binHole.position.y = 0.71;
    g.add(binHole);

    const trashPlaque = createCounterPlaque('زبالة 🗑️', '#475569', 0.24, 0.084);
    trashPlaque.position.set(0, 0.68, -0.27);
    g.add(trashPlaque);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.9, 0.66),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.y = 0.42;
    g.add(hit);

    this.root.add(g);
    this.registerTarget({
      id: 'cart_trash',
      action: { type: 'trash_bin' },
      mesh: hit,
      visualGroup: g,
      getLabel: (held) =>
        held.kind === 'none'
          ? 'صندوق الزبالة 🗑️'
          : held.kind === 'burnt_meat'
            ? 'ارمي المحروق في الزبالة 🗑️'
            : 'ارمي الساندوتش في الزبالة 🗑️',
    });
  }

  public syncVenue(
    tier: BusinessTier,
    unlockedIngredients: readonly StoryIngredientId[],
    _extraGrillSlots: boolean,
    isOpen: boolean,
  ): VenueAnchor {
    const anchor = getVenueAnchorForTier(tier);
    this.syncVenueAnchor(tier, unlockedIngredients);
    this.setOpenState(isOpen);
    return anchor;
  }

  public syncVenueAnchor(tier: BusinessTier, unlockedIngredients: readonly StoryIngredientId[]): void {
    const anchor = getVenueAnchorForTier(tier);
    this.root.position.set(anchor.x, 0, anchor.z);
    this.extraServiceCounterGroup.visible = tier >= 2;
    this.underCartShelfGroup.visible = tier <= 1;

    for (const [meat, group] of this.trayGroups.entries()) {
      const unlocked = meat === 'kebda' || unlockedIngredients.includes(meat);
      group.visible = unlocked;
    }
  }

  public setOpenState(isOpen: boolean): void {
    const tex = isOpen ? this.openTex : this.closedTex;
    this.signFrontMat.map = tex;
    this.signBackMat.map = tex;
    this.signFrontMat.needsUpdate = true;
    this.signBackMat.needsUpdate = true;
    this.signGlowMat.color.setHex(isOpen ? 0x22c55e : 0xef4444);
  }

  public setHighlightedId(targetId: string | null): void {
    this.setHighlightedTarget(targetId);
  }

  public setHighlightedTarget(targetId: string | null): void {
    if (this.currentHighlightedId === targetId) return;
    if (this.currentHighlightedId) {
      const prevMats = this.targetEmissiveMats.get(this.currentHighlightedId);
      if (prevMats) {
        for (const entry of prevMats) {
          entry.mat.emissive.setHex(entry.baseHex);
          entry.mat.emissiveIntensity = entry.baseIntensity;
        }
      }
      if (!this.bounceTimers.has(this.currentHighlightedId)) {
        const prevGrp = this.targetBounceGroups.get(this.currentHighlightedId);
        if (prevGrp) prevGrp.scale.setScalar(1);
      }
    }
    this.currentHighlightedId = targetId;
    if (targetId) {
      const nextMats = this.targetEmissiveMats.get(targetId);
      if (nextMats) {
        for (const entry of nextMats) {
          entry.mat.emissive.setHex(0x8a5a10);
          entry.mat.emissiveIntensity = Math.max(0.52, entry.baseIntensity + 0.45);
        }
      }
      if (!this.bounceTimers.has(targetId)) {
        const nextGrp = this.targetBounceGroups.get(targetId);
        if (nextGrp) nextGrp.scale.setScalar(1.035);
      }
    }
  }

  public updateVisuals(
    slots: readonly LiveGrillSlot[],
    elapsed: number,
    camera: THREE.Camera,
  ): void {
    this.updateGrillVisuals(slots, elapsed, camera.position);
  }

  public updateGrillVisuals(
    slots: readonly LiveGrillSlot[],
    elapsed: number,
    cameraPos: THREE.Vector3,
  ): void {
    const cRaw = new THREE.Color();
    const cCooked = new THREE.Color();
    const cBurnt = new THREE.Color();

    for (let i = 0; i < this.grillVisuals.length; i += 1) {
      const vis = this.grillVisuals[i];
      const slot = slots[i];
      const isEnabled = i < slots.length;
      vis.group.visible = isEnabled;
      if (!isEnabled || !slot) continue;

      if (slot.phase === 'empty' || !slot.meat) {
        vis.meatGroup.visible = false;
        vis.barGroup.visible = false;
        vis.readyRing.visible = false;
        vis.steamPuffs.forEach((p) => {
          p.visible = false;
        });
        continue;
      }

      const meta = MEAT_META[slot.meat];
      cRaw.setHex(meta.rawHex);
      cCooked.setHex(meta.cookedHex);
      cBurnt.setHex(meta.burntHex);

      vis.meatGroup.visible = true;
      vis.barGroup.visible = true;
      vis.barGroup.lookAt(cameraPos);

      if (slot.phase === 'cooking') {
        vis.meatMat.color.copy(cRaw).lerp(cCooked, slot.cookProgress);
        vis.meatGroup.position.y = Math.sin(elapsed * 22 + i) * 0.004;
        vis.portionClusters.forEach((cl) => {
          cl.visible = true;
        });
        vis.portionBadge.visible = false;
        vis.readyRing.visible = false;
        vis.barFillMat.color.setHex(0xf59e0b);
        const w = Math.max(0.06, slot.cookProgress);
        vis.barFill.scale.x = w;
        vis.barFill.position.x = -(1 - w) * 0.14;
        vis.progressDots[0].color.setHex(0xfacc15);
        vis.progressDots[1].color.setHex(slot.cookProgress >= 0.35 ? 0xf59e0b : 0x334155);
        vis.progressDots[2].color.setHex(slot.cookProgress >= 0.72 ? 0x4ade80 : 0x334155);
      } else if (slot.phase === 'cooked' || slot.phase === 'warning') {
        const isWarn = slot.phase === 'warning';
        const remPortions = Math.max(1, Math.min(4, slot.portionsRemaining || 1));
        for (let c = 0; c < vis.portionClusters.length; c += 1) {
          vis.portionClusters[c].visible = c < remPortions;
        }
        if (vis.lastPortionShown !== remPortions) {
          vis.lastPortionShown = remPortions;
          vis.portionBadgeMat.map = this.portionBadgeTextures[remPortions];
          vis.portionBadgeMat.needsUpdate = true;
        }
        vis.portionBadge.visible = true;

        const tintAmt = isWarn ? 0.25 + slot.burnProgress * 0.45 : 0;
        vis.meatMat.color.copy(cCooked).lerp(cBurnt, tintAmt);
        const stirBounce =
          this.stirAnimTimer > 0 && this.stirAnimSlotIdx === i
            ? Math.sin((1 - this.stirAnimTimer / 0.52) * Math.PI) * 0.065
            : 0;
        vis.meatGroup.position.y = Math.sin(elapsed * 14 + i) * 0.002 + stirBounce;

        vis.readyRing.visible = true;
        const pulse = 1 + Math.sin(elapsed * (isWarn ? 11.0 : 6.5) + i) * 0.12;
        vis.readyRing.scale.set(pulse, pulse, 1);
        (vis.readyRing.material as THREE.MeshBasicMaterial).color.setHex(
          isWarn ? 0xf97316 : 0x4ade80,
        );
        vis.barFillMat.color.setHex(isWarn ? 0xf97316 : 0x4ade80);
        const remBar = isWarn
          ? Math.max(0.06, 1 - slot.burnProgress)
          : Math.max(0.08, 1 - slot.freshnessElapsed / 60);
        vis.barFill.scale.x = remBar;
        vis.barFill.position.x = -(1 - remBar) * 0.14;
        const dotHex = isWarn ? 0xf97316 : 0x4ade80;
        vis.progressDots[0].color.setHex(dotHex);
        vis.progressDots[1].color.setHex(dotHex);
        vis.progressDots[2].color.setHex(dotHex);
      } else {
        vis.meatMat.color.copy(cBurnt);
        vis.meatGroup.position.y = 0;
        vis.portionClusters.forEach((cl) => {
          cl.visible = true;
        });
        vis.portionBadge.visible = false;
        vis.readyRing.visible = false;
        vis.barFillMat.color.setHex(0x991b1b);
        vis.barFill.scale.x = 1;
        vis.barFill.position.x = 0;
        vis.progressDots[0].color.setHex(0xef4444);
        vis.progressDots[1].color.setHex(0xef4444);
        vis.progressDots[2].color.setHex(0xef4444);
      }

      for (let s = 0; s < vis.steamPuffs.length; s += 1) {
        const puff = vis.steamPuffs[s];
        puff.visible = true;
        const cycle = (elapsed * 0.95 + s * 0.33 + i * 0.19) % 1;
        puff.position.set(
          Math.sin(elapsed * 3.5 + s * 2 + i) * 0.06,
          0.08 + cycle * 0.44,
          Math.cos(elapsed * 2.8 + s) * 0.05,
        );
        const sc = 0.65 + cycle * 0.9;
        puff.scale.setScalar(sc);
        const mat = puff.material as THREE.MeshBasicMaterial;
        mat.color.setHex(
          slot.phase === 'burnt' ? 0x1e293b : slot.phase === 'warning' ? 0x94a3b8 : 0xf8fafc,
        );
        mat.opacity = (1 - cycle) * (slot.phase === 'warning' ? 0.64 : 0.5);
      }
    }

    // Animate 3D metal spatula tossing the stirred batch, then returning smoothly to griddle rim
    if (this.stirAnimTimer > 0 && this.stirAnimSlotIdx >= 0) {
      this.stirAnimTimer = Math.max(0, this.stirAnimTimer - 0.016);
      const targetVis = this.grillVisuals[this.stirAnimSlotIdx];
      if (targetVis) {
        const t = 1 - this.stirAnimTimer / 0.52;
        const arc = Math.sin(t * Math.PI);
        const tx = targetVis.group.position.x;
        const tz = targetVis.group.position.z;
        this.spatulaGroup.position.set(
          -0.56 + (tx + 0.56) * arc,
          1.07 + arc * 0.18 + Math.sin(t * Math.PI * 3) * 0.03,
          -0.28 + (tz + 0.28) * arc,
        );
        this.spatulaGroup.rotation.set(
          -0.4 * Math.sin(t * Math.PI * 2),
          0.35 + arc * 1.4,
          Math.sin(t * Math.PI * 4) * 0.35,
        );
      }
      if (this.stirAnimTimer <= 0) {
        this.stirAnimSlotIdx = -1;
        this.spatulaGroup.position.set(-0.56, 1.07, -0.28);
        this.spatulaGroup.rotation.set(0, 0.35, 0);
      }
    }

    // Animate buzzing flies when counter is dirty
    if (this.dirtGroup.visible) {
      for (let f = 0; f < this.flyMeshes.length; f += 1) {
        const fly = this.flyMeshes[f];
        const a = elapsed * (5.2 + f * 0.9) + f * 2.1;
        fly.position.set(
          (f - 1) * 0.36 + Math.cos(a) * 0.14,
          1.14 + Math.sin(a * 1.7) * 0.065,
          0.54 + Math.sin(a) * 0.1,
        );
        fly.rotation.y = a + Math.PI / 2;
      }
    }

    // Animate rising golden clean sparkle particles
    if (this.sparkleTimer > 0) {
      this.sparkleTimer = Math.max(0, this.sparkleTimer - 0.016);
      const t = 1 - this.sparkleTimer / 1.1;
      for (let i = 0; i < this.sparkleMeshes.length; i += 1) {
        const sp = this.sparkleMeshes[i];
        sp.position.y = 1.04 + t * 0.48 + Math.sin(elapsed * 10 + i) * 0.02;
        sp.rotation.y = elapsed * 5 + i;
        const sc = Math.sin(t * Math.PI) * 1.15;
        sp.scale.setScalar(Math.max(0.01, sc));
        (sp.material as THREE.MeshBasicMaterial).opacity = Math.sin(t * Math.PI);
        if (this.sparkleTimer <= 0) sp.visible = false;
      }
    }

    // Animate subtle horizontal shake on empty ingredient trays when tapped
    if (this.shakeTimers.size > 0) {
      for (const [id, rem] of Array.from(this.shakeTimers.entries())) {
        const next = Math.max(0, rem - 0.016);
        const obj = this.targetBounceGroups.get(id);
        const basePos = this.shakeBasePositions.get(id);
        if (obj && basePos) {
          if (next <= 0) {
            obj.position.copy(basePos);
            this.shakeTimers.delete(id);
          } else {
            const amp = (next / 0.36) * 0.032;
            obj.position.set(basePos.x + Math.sin(next * 52) * amp, basePos.y, basePos.z);
            this.shakeTimers.set(id, next);
          }
        } else {
          this.shakeTimers.delete(id);
        }
      }
    }

    // Animate sparkle/dust burst when refilling a stock crate onto the cart
    if (this.refillBurstTimer > 0) {
      this.refillBurstTimer = Math.max(0, this.refillBurstTimer - 0.016);
      const ratio = this.refillBurstTimer / 0.95;
      for (const p of this.refillParticles) {
        p.mesh.position.x += p.vx * 0.016;
        p.mesh.position.y += p.vy * 0.016;
        p.mesh.position.z += p.vz * 0.016;
        p.vy -= 1.45 * 0.016;
        p.mesh.rotation.y += 0.14;
        p.mesh.scale.setScalar(Math.max(0.01, ratio * 1.15));
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
        if (this.refillBurstTimer <= 0) p.mesh.visible = false;
      }
    }

    if (this.deliveryBoxGroup?.visible && this.deliveryBoxBeacon) {
      const pulse = 1 + Math.sin(elapsed * 5.2) * 0.1;
      this.deliveryBoxBeacon.scale.set(pulse, pulse, 1);
    }

    // Animate snappy tactile tap bounce feedback (`1.0 -> 1.09 -> 1.0`) preserving gentle hover scale
    if (this.bounceTimers.size > 0) {
      for (const [id, rem] of Array.from(this.bounceTimers.entries())) {
        const next = Math.max(0, rem - 0.016);
        const obj = this.targetBounceGroups.get(id);
        if (obj) {
          if (next <= 0) {
            obj.scale.setScalar(this.currentHighlightedId === id ? 1.035 : 1);
            this.bounceTimers.delete(id);
          } else {
            const prog = 1 - next / 0.22;
            const pop = 1 + Math.sin(prog * Math.PI) * 0.095;
            obj.scale.setScalar(pop);
            this.bounceTimers.set(id, next);
          }
        } else {
          this.bounceTimers.delete(id);
        }
      }
    }
  }

  public dispose(): void {
    this.openTex.dispose();
    this.closedTex.dispose();
    Object.values(this.portionBadgeTextures).forEach((tex) => tex.dispose());
    disposeObject3D(this.root);
    this.lib.dispose();
  }
}

/**
 * First-Person Right Hand Rig attached directly to the PerspectiveCamera.
 * Uses the game's REAL open Fino `.glb` model (`createFinoBreadMesh`) and textured Baladi pita
 * with cooked meat filling, tahini drizzle, pickles, and shatta nestled cleanly inside!
 */
export class FirstPersonHandRig {
  public readonly root = new THREE.Group();
  private readonly lib: StoryTextureLibrary;

  private readonly handMesh: THREE.Group;
  private readonly finoBreadGroup: THREE.Group;
  private readonly baladiBreadGroup: THREE.Group;
  private readonly meatFillGroup: THREE.Group;
  private readonly meatFillMat: THREE.MeshStandardMaterial;
  private readonly tahinaMesh: THREE.Group;
  private readonly picklesMesh: THREE.Group;
  private readonly shattaMesh: THREE.Group;
  private readonly burntScrapGroup: THREE.Group;
  private readonly meatCrateGroup: THREE.Group;
  private readonly breadSackGroup: THREE.Group;
  private readonly extrasCrateGroup: THREE.Group;
  private readonly cleaningRagGroup: THREE.Group;
  private readonly hoseNozzleGroup: THREE.Group;

  private popAnim = 0;
  private eatAnim = 0;
  private isSpraying = false;
  private activeKind: HeldItemState['kind'] = 'none';
  private lastSignature = '';

  constructor(lib?: StoryTextureLibrary) {
    this.lib = lib ?? acquireStoryTextureLibrary(4);
    this.root.position.set(0.27, -0.22, -0.5);
    this.root.rotation.set(0.28, -0.34, 0.08);

    // Stylized warm low-poly forearm + palm holding the sandwich
    this.handMesh = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xdca175,
      roughness: 0.72,
      flatShading: true,
    });
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.82,
      flatShading: true,
    });
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.14), skinMat);
    palm.position.set(0.02, -0.028, 0.04);
    this.handMesh.add(palm);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.2, 4, 8), sleeveMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0.055, -0.07, 0.21);
    arm.rotation.z = -0.16;
    this.handMesh.add(arm);
    this.root.add(this.handMesh);

    // 1. REAL Open Fino GLB Model (`model_fino`)!
    this.finoBreadGroup = createFinoBreadMesh(buildFallbackOpenFino, 1.38);
    this.finoBreadGroup.position.set(0, 0.0, 0);
    this.root.add(this.finoBreadGroup);

    // 2. Textured Open Baladi Pita Pocket (عيش بلدي)
    this.baladiBreadGroup = new THREE.Group();
    const pitaBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.13, 0.052, 14, 1, false, 0, Math.PI * 1.45),
      new THREE.MeshStandardMaterial({
        map: this.lib.classic.baladiCrust,
        color: 0xf4e1be,
        roughness: 0.86,
      }),
    );
    pitaBase.position.y = 0.03;
    pitaBase.rotation.y = -Math.PI * 0.22;
    this.baladiBreadGroup.add(pitaBase);
    const pitaPocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.105, 0.026, 12),
      new THREE.MeshStandardMaterial({ color: 0xc9a36f, roughness: 0.9 }),
    );
    pitaPocket.position.y = 0.045;
    this.baladiBreadGroup.add(pitaPocket);
    this.root.add(this.baladiBreadGroup);

    // 3. Rich Seared Golden-Brown Diced Kebda Pieces + Green Pepper & Garlic Flecks nestled inside bread!
    this.meatFillGroup = new THREE.Group();
    this.meatFillMat = new THREE.MeshStandardMaterial({
      color: 0x5e2f16,
      roughness: 0.44,
      metalness: 0.08,
      flatShading: true,
    });
    const pepperMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.55,
      flatShading: true,
    });
    const garlicMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.65,
    });
    for (let i = 0; i < 8; i += 1) {
      const bit = new THREE.Mesh(new THREE.DodecahedronGeometry(0.027, 0), this.meatFillMat);
      bit.scale.set(1.25, 0.68, 0.95);
      bit.position.set(
        i % 2 === 0 ? -0.017 : 0.017,
        0.072 + (i % 3) * 0.007,
        -0.085 + i * 0.024,
      );
      bit.rotation.set(i * 0.35, i * 0.65, 0);
      this.meatFillGroup.add(bit);
    }
    for (let p = 0; p < 3; p += 1) {
      const pep = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.009, 0.018), pepperMat);
      pep.position.set((p - 1) * 0.016, 0.094, -0.05 + p * 0.048);
      pep.rotation.y = p * 0.9;
      this.meatFillGroup.add(pep);
      const gar = new THREE.Mesh(new THREE.SphereGeometry(0.006, 5, 4), garlicMat);
      gar.position.set((1 - p) * 0.015, 0.095, -0.03 + p * 0.042);
      this.meatFillGroup.add(gar);
    }
    this.root.add(this.meatFillGroup);

    // 4. Tahina Drizzle
    this.tahinaMesh = new THREE.Group();
    const tahinaMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
    for (let i = 0; i < 4; i += 1) {
      const squiggle = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.012, 0.014), tahinaMat);
      squiggle.position.set(0, 0.098, -0.06 + i * 0.042);
      squiggle.rotation.y = i % 2 === 0 ? 0.35 : -0.35;
      this.tahinaMesh.add(squiggle);
    }
    this.root.add(this.tahinaMesh);

    // 5. Pickles Cubes
    this.picklesMesh = new THREE.Group();
    const pCols = [0x22c55e, 0xf97316, 0xfacc15];
    for (let i = 0; i < 3; i += 1) {
      const cube = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.018, 0),
        new THREE.MeshStandardMaterial({ color: pCols[i], roughness: 0.5, flatShading: true }),
      );
      cube.position.set((i - 1) * 0.03, 0.102, (i - 1) * 0.04);
      this.picklesMesh.add(cube);
    }
    this.root.add(this.picklesMesh);

    // 6. Shatta Flakes
    this.shattaMesh = new THREE.Group();
    const shattaMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    for (let i = 0; i < 5; i += 1) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.01, 5, 5), shattaMat);
      dot.position.set(Math.sin(i * 2.1) * 0.03, 0.106, -0.06 + i * 0.03);
      this.shattaMesh.add(dot);
    }
    this.root.add(this.shattaMesh);

    // 7. Burnt Meat Scrap
    this.burntScrapGroup = new THREE.Group();
    const burntMat = new THREE.MeshStandardMaterial({
      color: 0x1c1714,
      roughness: 0.92,
      flatShading: true,
    });
    for (let i = 0; i < 4; i += 1) {
      const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.042, 0), burntMat);
      lump.position.set((i - 1.5) * 0.035, 0.045, i % 2 === 0 ? -0.02 : 0.02);
      this.burntScrapGroup.add(lump);
    }
    this.root.add(this.burntScrapGroup);

    // 8. Composite 3D Wooden Butcher Supply Crate (قفص خامات 📦) carried in both hands!
    this.meatCrateGroup = new THREE.Group();
    const crateWoodMat = new THREE.MeshStandardMaterial({
      map: this.lib.woodGrain,
      color: 0xc28a52,
      roughness: 0.84,
      flatShading: true,
    });
    const crateTrimMat = new THREE.MeshStandardMaterial({
      color: 0x7c4d26,
      roughness: 0.86,
      flatShading: true,
    });
    const crateBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.028, 0.25), crateWoodMat);
    const frontSlat1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.048, 0.02), crateWoodMat);
    frontSlat1.position.set(0, 0.055, 0.12);
    const frontSlat2 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.048, 0.02), crateWoodMat);
    frontSlat2.position.set(0, 0.12, 0.12);
    const backSlat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.02), crateWoodMat);
    backSlat.position.set(0, 0.075, -0.12);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.13, 0.25), crateTrimMat);
    sideL.position.set(-0.175, 0.075, 0);
    const sideR = sideL.clone();
    sideR.position.x = 0.175;
    // Butcher-wrapped meat parcels nestled inside the wooden crate
    const parcelMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78 });
    const rawPeekMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.52, flatShading: true });
    for (let i = 0; i < 3; i += 1) {
      const parcel = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.075, 0.16), parcelMat);
      parcel.position.set((i - 1) * 0.105, 0.068, 0);
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.028, 0.045), rawPeekMat);
      ribbon.position.set((i - 1) * 0.105, 0.1, 0);
      this.meatCrateGroup.add(parcel, ribbon);
    }
    // Two hands gripping the crate sides
    const leftGrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.1), skinMat);
    leftGrip.position.set(-0.2, 0.06, 0.04);
    const rightGrip = leftGrip.clone();
    rightGrip.position.x = 0.2;
    this.meatCrateGroup.add(crateBase, frontSlat1, frontSlat2, backSlat, sideL, sideR, leftGrip, rightGrip);
    this.meatCrateGroup.visible = false;
    this.root.add(this.meatCrateGroup);

    // 9. Composite 3D Burlap Bread Sack (شنطة عيش 🥖📦) with golden loaves poking out!
    this.breadSackGroup = new THREE.Group();
    const sackMat = new THREE.MeshStandardMaterial({
      color: 0xd6b483,
      roughness: 0.92,
      flatShading: true,
    });
    const twineMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
    const sackBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.165, 0.22, 10), sackMat);
    sackBody.scale.set(1.15, 1, 0.85);
    sackBody.position.y = 0.09;
    const sackCuff = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.022, 6, 12), twineMat);
    sackCuff.rotation.x = Math.PI / 2;
    sackCuff.position.y = 0.18;
    const loafMat = new THREE.MeshStandardMaterial({ color: 0xd99640, roughness: 0.78, flatShading: true });
    for (let i = 0; i < 3; i += 1) {
      const loaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.11, 4, 8), loafMat);
      loaf.position.set((i - 1) * 0.062, 0.24, (i % 2 === 0 ? -0.02 : 0.02));
      loaf.rotation.z = (i - 1) * -0.22;
      this.breadSackGroup.add(loaf);
    }
    const sGripL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.09), skinMat);
    sGripL.position.set(-0.18, 0.08, 0.04);
    const sGripR = sGripL.clone();
    sGripR.position.x = 0.18;
    this.breadSackGroup.add(sackBody, sackCuff, sGripL, sGripR);
    this.breadSackGroup.visible = false;
    this.root.add(this.breadSackGroup);

    // 9b. Composite 3D Wooden Spices & Extras Crate (قفص إضافات وتوابل 🌶️📦) with tahina, shatta & pickle jars!
    this.extrasCrateGroup = new THREE.Group();
    const exBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.028, 0.24), crateWoodMat);
    const exFront = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.02), crateWoodMat);
    exFront.position.set(0, 0.06, 0.11);
    const exBack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.02), crateWoodMat);
    exBack.position.set(0, 0.06, -0.11);
    const exSideL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.24), crateTrimMat);
    exSideL.position.set(-0.165, 0.06, 0);
    const exSideR = exSideL.clone();
    exSideR.position.x = 0.165;
    const jarColors = [0xdc2626, 0xfef3c7, 0x22c55e];
    for (let i = 0; i < 3; i += 1) {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.044, 0.16, 10),
        new THREE.MeshStandardMaterial({ color: jarColors[i], roughness: 0.42, flatShading: true }),
      );
      bottle.position.set((i - 1) * 0.095, 0.1, 0);
      this.extrasCrateGroup.add(bottle);
    }
    const exGripL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.09), skinMat);
    exGripL.position.set(-0.19, 0.06, 0.04);
    const exGripR = exGripL.clone();
    exGripR.position.x = 0.19;
    this.extrasCrateGroup.add(exBase, exFront, exBack, exSideL, exSideR, exGripL, exGripR);
    this.extrasCrateGroup.visible = false;
    this.root.add(this.extrasCrateGroup);

    // 10. 3D Cleaning Rag held in hand during counter wipe
    this.cleaningRagGroup = new THREE.Group();
    const ragHold = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.032, 0.13),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.9 }),
    );
    ragHold.position.set(0, 0.02, -0.02);
    const ragBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.165, 0.035, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.85 }),
    );
    ragBand.position.set(0, 0.02, 0.01);
    this.cleaningRagGroup.add(ragHold, ragBand);
    this.cleaningRagGroup.visible = false;
    this.root.add(this.cleaningRagGroup);

    // 11. 3D Low-Poly Green Water Hose + Brass Nozzle held in right hand
    this.hoseNozzleGroup = new THREE.Group();
    const hoseMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.45,
      flatShading: true,
    });
    const hoseBrassMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.28,
      metalness: 0.82,
      flatShading: true,
    });
    const hoseBlueTipMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.35,
      flatShading: true,
    });
    const hoseTail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.28, 8), hoseMat);
    hoseTail.rotation.x = Math.PI / 2;
    hoseTail.position.set(0.02, -0.02, 0.14);
    const hoseBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.14, 8), hoseBrassMat);
    hoseBarrel.rotation.x = Math.PI / 2;
    hoseBarrel.position.set(0, 0.015, -0.04);
    const hoseTip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.07, 8), hoseBlueTipMat);
    hoseTip.rotation.x = -Math.PI / 2;
    hoseTip.position.set(0, 0.015, -0.14);
    this.hoseNozzleGroup.add(hoseTail, hoseBarrel, hoseTip);
    this.hoseNozzleGroup.visible = false;
    this.root.add(this.hoseNozzleGroup);

    this.root.visible = false;
  }

  public triggerMicroPop(): void {
    this.popAnim = 1;
  }

  public triggerEatAnimation(): void {
    this.eatAnim = 1;
  }

  public setSprayActive(active: boolean): void {
    this.isSpraying = active;
  }

  public syncHeld(held: HeldItemState): void {
    const sig = JSON.stringify(held);
    if (sig !== this.lastSignature) {
      this.lastSignature = sig;
      this.popAnim = 1;
    }

    this.activeKind = held.kind;

    if (held.kind === 'none') {
      this.root.visible = false;
      return;
    }

    this.root.visible = true;
    const isSandwich = held.kind === 'sandwich';
    const isCrate = held.kind === 'stock_crate';
    const isRag = held.kind === 'cleaning_rag';
    const isHose = held.kind === 'hose_nozzle';

    this.handMesh.visible = !isCrate;
    this.burntScrapGroup.visible = held.kind === 'burnt_meat';
    this.finoBreadGroup.visible = isSandwich && held.bread === 'fino';
    this.baladiBreadGroup.visible = isSandwich && held.bread === 'baladi';
    this.meatCrateGroup.visible = isCrate && held.crateType === 'meat_crate';
    this.breadSackGroup.visible = isCrate && held.crateType === 'bread_sack';
    this.extrasCrateGroup.visible = isCrate && held.crateType === 'extras_crate';
    this.cleaningRagGroup.visible = isRag;
    this.hoseNozzleGroup.visible = isHose;

    if (isSandwich && held.meat) {
      this.meatFillGroup.visible = true;
      this.meatFillMat.color.setHex(MEAT_META[held.meat].cookedHex);
    } else {
      this.meatFillGroup.visible = false;
    }

    this.tahinaMesh.visible = isSandwich && held.toppings.includes('tahina');
    this.picklesMesh.visible = isSandwich && held.toppings.includes('pickles');
    this.shattaMesh.visible = isSandwich && held.toppings.includes('shatta');
  }

  public update(dt: number, elapsed: number, isMoving: boolean): void {
    if (!this.root.visible) return;
    if (this.popAnim > 0) {
      this.popAnim = Math.max(0, this.popAnim - dt * 5.2);
    }
    if (this.eatAnim > 0) {
      this.eatAnim = Math.max(0, this.eatAnim - dt * 2.6);
    }
    const popOffset = Math.sin(this.popAnim * Math.PI) * 0.045;
    const eatArc = Math.sin(this.eatAnim * Math.PI);

    if (this.activeKind === 'stock_crate') {
      // Heavy two-handed carry centered low in front of camera with weighty walking sway
      const swayX = isMoving ? Math.sin(elapsed * 6.8) * 0.026 : Math.sin(elapsed * 1.7) * 0.006;
      const swayY = isMoving ? Math.abs(Math.cos(elapsed * 6.8)) * 0.022 : Math.sin(elapsed * 2.1) * 0.005;
      this.root.position.set(swayX, -0.34 - swayY + popOffset, -0.52);
      this.root.rotation.set(0.14, 0, swayX * 1.4);
      return;
    }

    if (this.activeKind === 'cleaning_rag') {
      // Crisp brisk scrubbing motion across the counter!
      const wipeX = Math.sin(elapsed * 22) * 0.14;
      const wipeY = Math.cos(elapsed * 22) * 0.025;
      this.root.position.set(0.08 + wipeX, -0.24 + wipeY, -0.46);
      this.root.rotation.set(0.35, -0.15, -wipeX * 1.8);
      return;
    }

    if (this.activeKind === 'hose_nozzle') {
      const swayX = isMoving ? Math.sin(elapsed * 7.2) * 0.015 : Math.sin(elapsed * 1.9) * 0.004;
      const swayY = isMoving ? Math.abs(Math.cos(elapsed * 7.2)) * 0.013 : Math.sin(elapsed * 2.2) * 0.004;
      const sprayVibX = this.isSpraying ? Math.sin(elapsed * 48) * 0.006 : 0;
      const sprayVibY = this.isSpraying ? Math.cos(elapsed * 54) * 0.006 : 0;
      const recoilZ = this.isSpraying ? 0.025 : 0;
      this.root.position.set(
        0.24 + swayX + sprayVibX,
        -0.21 - swayY + popOffset + sprayVibY,
        -0.46 + recoilZ,
      );
      this.root.rotation.set(
        this.isSpraying ? -0.12 : 0.12,
        -0.16,
        0.04,
      );
      return;
    }

    const swayX = isMoving ? Math.sin(elapsed * 7.5) * 0.017 : Math.sin(elapsed * 1.8) * 0.0045;
    const swayY = isMoving ? Math.abs(Math.cos(elapsed * 7.5)) * 0.015 : Math.sin(elapsed * 2.4) * 0.0045;
    this.root.position.set(
      0.27 + swayX - eatArc * 0.2,
      -0.22 - swayY + popOffset + eatArc * 0.12,
      -0.5 + eatArc * 0.18,
    );
    this.root.rotation.set(0.28 + eatArc * 0.3, -0.34 + eatArc * 0.28, 0.08);
  }

  public dispose(): void {
    disposeObject3D(this.root);
    this.lib.dispose();
  }
}
