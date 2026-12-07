import * as THREE from 'three';
import { createFinoBreadMesh } from '../game/scene/finoLoader';
import { VenueAnchor } from './InWorldKitchenRig';
import {
  BREAD_META,
  computeAttractionChance,
  evaluateSandwichDelivery,
  generateCustomerOrder,
  HeldItemState,
  LiveCustomerOrder,
  MEAT_META,
  PedestrianAiState,
  pickAngryLeaveLine,
  shouldTriggerDineAndDash,
} from './liveCookingLogic';
import {
  AMBIENT_PEDESTRIAN_GREETINGS,
  getRushHourStatus,
  LOYAL_REGULARS,
} from './storyLifeSim';
import {
  isMorningHoseBlessingActive,
  pickHoseSplashPedestrianLine,
} from './morningHoseLogic';
import { createLowPolyCharacter, disposeObject3D } from './storyScenes';
import { acquireStoryTextureLibrary, StoryTextureLibrary } from './storyTextures';
import { StorySaveData } from './storyTypes';

export interface ProjectedCustomerBubble {
  npcId: number;
  queueSlot?: number;
  screenX: number;
  screenY: number;
  state: 'ORDERING_WAITING' | 'SERVED_HAPPY' | 'ANGRY_LEAVE' | 'AMBIENT_GREETING' | 'FLEEING_RUNNER';
  order: LiveCustomerOrder | null;
  patienceRatio: number;
  speechText: string;
  /** True only for the single active speaking customer during their brief 3.0s arrival/reaction window */
  showSpeech: boolean;
  payoutText?: string;
  specialRole?: 'normal' | 'blogger' | 'regular';
}

export interface ActiveCustomerTicket {
  npcId: number;
  queueSlot: number;
  order: LiveCustomerOrder;
  patienceRatio: number;
  specialRole: 'normal' | 'blogger' | 'regular';
}

interface LivingPedestrianNpc {
  id: number;
  mesh: THREE.Group;
  hitbox: THREE.Mesh;
  highlightRing: THREE.Mesh;
  heldSandwich: THREE.Group;
  selfieStickGroup: THREE.Group;
  headGroup: THREE.Object3D | null;
  leftLeg: THREE.Object3D | null;
  rightLeg: THREE.Object3D | null;
  leftArm: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;

  route: readonly [number, number][];
  waypointIdx: number;
  speed: number;
  walkCycle: number;

  state: PedestrianAiState;
  specialRole: 'normal' | 'blogger' | 'regular';
  regularBonusTip: number;
  queueSlot: number; // -1 if none, else 0..2
  order: LiveCustomerOrder | null;
  patienceRemaining: number;
  patienceMax: number;
  speechText: string;
  speechTimer: number;
  ambientGreetTimer: number;
  ambientGreetCooldown: number;
  payoutText: string;
  attractCooldown: number;
  hopTimer: number;
  owedPayout: number;
  fleeDirX: number;
  fleeTimer: number;
  splashCooldown: number;
  splashFleeTimer: number;
}

export const MAX_QUEUE_SLOTS = 4;
export const QUEUE_SLOT_SPACING_Z = 1.35;
export const QUEUE_SLOT_OFFSETS_Z: readonly number[] = [0, 1.35, 2.7, 4.05];
export const CUSTOMER_SPEECH_DURATION_SEC = 3.0;

/**
 * Pure single-file queue compaction helper: whenever Customer #1 (or any slot) leaves,
 * shifts everyone behind them cleanly forward (Slot 1 -> 0, Slot 2 -> 1, Slot 3 -> 2)
 * while preserving exact FIFO arrival order.
 */
export function compactSingleFileQueue(slots: readonly (number | null)[]): {
  nextSlots: (number | null)[];
  moved: { npcId: number; fromSlot: number; toSlot: number }[];
} {
  const nextSlots: (number | null)[] = Array(slots.length).fill(null);
  const moved: { npcId: number; fromSlot: number; toSlot: number }[] = [];
  let writeIdx = 0;
  for (let i = 0; i < slots.length; i += 1) {
    const npcId = slots[i];
    if (npcId !== null) {
      nextSlots[writeIdx] = npcId;
      if (writeIdx !== i) {
        moved.push({ npcId, fromSlot: i, toSlot: writeIdx });
      }
      writeIdx += 1;
    }
  }
  return { nextSlots, moved };
}

const PEDESTRIAN_ROUTES: readonly { shirt: number; route: readonly [number, number][] }[] = [
  // Main Market Street (شارع السوق الشعبي: x ∈ [-38, +38], z ∈ [-1.0, +2.4]) lively shoppers!
  { shirt: 0x2563eb, route: [[-10.5, 0.8], [14.0, 0.8], [14.0, 2.2], [-10.5, 2.2]] },
  { shirt: 0x16a34a, route: [[-4.2, 1.5], [-21.0, 1.5], [-21.0, 21.5], [-21.0, -0.4], [12.0, -0.4]] },
  { shirt: 0x9333ea, route: [[-8.0, 2.0], [21.0, 2.0], [21.0, -0.6], [-21.0, -0.6]] },
  { shirt: 0xd97706, route: [[1.5, 0.2], [34.0, 0.2], [34.0, 2.1], [-18.0, 2.1]] },
  { shirt: 0x0f766e, route: [[6.5, 1.4], [-34.0, 1.4], [-34.0, -0.5], [18.0, -0.5]] },
  { shirt: 0xe11d48, route: [[-14.5, 0.6], [19.5, 0.6], [21.0, 21.5], [21.0, 0.6]] },
  { shirt: 0x4f46e5, route: [[13.5, 1.8], [-16.0, 1.8], [-21.0, -21.5], [-21.0, 1.8]] },
  // Walkable Cross Alleys & Side Alleys weaving between Cairo blocks
  { shirt: 0xca8a04, route: [[-21.0, 21.5], [21.0, 21.5], [21.0, 2.2], [-21.0, 2.2]] },
  { shirt: 0x0284c7, route: [[21.0, -21.5], [-21.0, -21.5], [-21.0, -0.6], [21.0, -0.6]] },
  { shirt: 0x15803d, route: [[21.0, -2.0], [21.0, -27.5], [32.0, -27.5], [21.0, -27.5]] },
  // Upscale Corniche Boulevard (near Tier 3 Modern Restaurant at (24, -29.2))
  { shirt: 0x7c3aed, route: [[15.0, -25.5], [32.0, -25.5], [32.0, -28.0], [15.0, -28.0]] },
  { shirt: 0xb91c1c, route: [[18.0, -45.5], [39.5, -45.5], [39.5, -24.0], [21.0, -24.0]] },
  // Perimeter Ring Sidewalks (West Old Alley & Residential + East Ring)
  { shirt: 0x0d9488, route: [[-53.8, 34.0], [-53.8, 8.0], [-53.8, -14.0], [-53.8, 8.0]] },
  { shirt: 0xc2410c, route: [[-53.8, -10.0], [-53.8, -42.0], [-40.2, -42.0], [-40.2, -10.0]] },
  { shirt: 0x6d28d9, route: [[40.2, 28.0], [40.2, -18.0], [53.6, -18.0], [53.6, 28.0]] },
];

const _projVec = new THREE.Vector3();

function buildTinyHeldSandwich(): THREE.Group {
  const g = new THREE.Group();
  const fino = createFinoBreadMesh(() => {
    const fb = new THREE.Group();
    const bun = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.05, 0.14, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0xd99b43, roughness: 0.8 }),
    );
    bun.rotation.x = Math.PI / 2;
    fb.add(bun);
    return fb;
  }, 1.05);
  g.add(fino);
  const filling = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.036, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: 0.6 }),
  );
  filling.position.y = 0.048;
  g.add(filling);
  g.position.set(0, -0.4, 0.1);
  g.visible = false;
  return g;
}

/** Composite low-poly Selfie Stick + Glowing Smartphone for the Food Blogger / TikToker NPC (🎥) */
function buildSelfieStickPhone(): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.015, 0.62, 6),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.8 }),
  );
  pole.position.set(0, -0.25, 0.28);
  pole.rotation.x = Math.PI * 0.34;
  g.add(pole);

  const clamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.04, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }),
  );
  clamp.position.set(0, -0.02, 0.54);
  g.add(clamp);

  const phoneBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.19, 0.022),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.5 }),
  );
  phoneBody.position.set(0, 0.04, 0.55);
  g.add(phoneBody);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.094, 0.165),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
  );
  screen.position.set(0, 0.04, 0.563);
  g.add(screen);

  const recDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 6, 5),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  recDot.position.set(0.03, 0.11, 0.566);
  g.add(recDot);

  g.visible = false;
  return g;
}

export interface CityCustomerCallbacks {
  onCustomerSpeak?: (npcId: number, text: string, tone: 'ordering' | 'happy' | 'angry') => void;
  onCustomerAngryLeave?: (npcId: number, text: string) => void;
  maxPedestrians?: number;
}

/**
 * Smart World Pedestrian -> Customer AI State Machine.
 * Manages quality-capped live Egyptian NPCs patrolling city sidewalks who dynamically decide to
 * approach the player's OPEN cart/shop, queue cleanly, order with floating 3D-projected
 * bubbles & synced voice blips, accept sandwiches in hand, pay cash, and walk back into town!
 */
export class CityCustomerManager {
  public readonly root = new THREE.Group();
  public readonly raycastTargets: THREE.Object3D[] = [];
  private readonly npcs: LivingPedestrianNpc[] = [];
  private readonly queueOccupancy: (number | null)[] = Array(MAX_QUEUE_SLOTS).fill(null);
  private readonly callbacks: CityCustomerCallbacks;
  private readonly lib: StoryTextureLibrary;
  private highlightedNpcId: number | null = null;
  private activeSpeechNpcId: number | null = null;
  private wasShopOpen = false;
  private nextArrivalCooldown = 2.4;
  private globalAmbientGreetCooldown = 8.0;

  constructor(callbacks: CityCustomerCallbacks = {}) {
    this.root.name = 'city_customer_manager';
    this.callbacks = callbacks;
    this.lib = acquireStoryTextureLibrary(4);

    const maxCount = Math.max(
      4,
      Math.min(PEDESTRIAN_ROUTES.length, callbacks.maxPedestrians ?? 12),
    );
    PEDESTRIAN_ROUTES.slice(0, maxCount).forEach((spec, idx) => {
      const mesh = createLowPolyCharacter({
        role: 'pedestrian',
        shirtColor: spec.shirt,
        variantIndex: idx,
        textures: this.lib,
      });
      const startPt = spec.route[0];
      mesh.position.set(startPt[0], 0, startPt[1]);

      const headGroup = mesh.getObjectByName('headGroup') ?? null;
      const leftLeg = mesh.getObjectByName('leftLeg') ?? null;
      const rightLeg = mesh.getObjectByName('rightLeg') ?? null;
      const leftArm = mesh.getObjectByName('leftArm') ?? null;
      const rightArm = mesh.getObjectByName('rightArm') ?? null;

      // Tiny 3D sandwich that visibly appears in their hand upon being served!
      const heldSandwich = buildTinyHeldSandwich();
      if (rightArm) {
        rightArm.add(heldSandwich);
      } else {
        heldSandwich.position.set(0.32, 0.9, 0.2);
        mesh.add(heldSandwich);
      }

      // Selfie stick + glowing smartphone (only visible when NPC visits as Food Blogger 🎥)
      const selfieStickGroup = buildSelfieStickPhone();
      if (leftArm) {
        leftArm.add(selfieStickGroup);
      } else {
        selfieStickGroup.position.set(-0.34, 1.1, 0.2);
        mesh.add(selfieStickGroup);
      }

      // Golden ground/outline ring when targeted by player's crosshair
      const highlightRing = new THREE.Mesh(
        new THREE.RingGeometry(0.36, 0.5, 20),
        new THREE.MeshBasicMaterial({
          color: 0xffd966,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        }),
      );
      highlightRing.rotation.x = -Math.PI / 2;
      highlightRing.position.y = 0.05;
      highlightRing.visible = false;
      mesh.add(highlightRing);

      // Generous forgiving raycast hitbox for crosshair aiming & direct tapping
      const hitbox = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 2.1, 1.25),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitbox.position.y = 1.02;
      hitbox.userData.customerNpcId = idx;
      mesh.add(hitbox);

      this.raycastTargets.push(hitbox);
      this.root.add(mesh);

      this.npcs.push({
        id: idx,
        mesh,
        hitbox,
        highlightRing,
        heldSandwich,
        selfieStickGroup,
        headGroup,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
        route: spec.route,
        waypointIdx: (idx + 1) % spec.route.length,
        speed: 1.7 + (idx % 4) * 0.22,
        walkCycle: idx * 0.9,
        state: 'WALKING_CITY',
        specialRole: 'normal',
        regularBonusTip: 0,
        queueSlot: -1,
        order: null,
        patienceRemaining: 0,
        patienceMax: 60,
        speechText: '',
        speechTimer: 0,
        ambientGreetTimer: 0,
        ambientGreetCooldown: 6 + idx * 1.4,
        payoutText: '',
        attractCooldown: 0,
        hopTimer: 0,
        owedPayout: 0,
        fleeDirX: 1,
        fleeTimer: 0,
        splashCooldown: 0,
        splashFleeTimer: 0,
      });
    });
  }

  public getNpc(npcId: number): LivingPedestrianNpc | undefined {
    return this.npcs[npcId];
  }

  public isCustomerWaiting(npcId: number): boolean {
    const npc = this.npcs[npcId];
    return Boolean(npc && npc.state === 'ORDERING_WAITING' && npc.order);
  }

  public getCustomerInteractLabel(npcId: number, held: HeldItemState): string | null {
    const npc = this.npcs[npcId];
    if (!npc || npc.state !== 'ORDERING_WAITING' || !npc.order) return null;
    const shortName = npc.order.customerName.replace(/\s*\([^)]*\)/g, '').trim() || npc.order.customerName;
    if (held.kind === 'sandwich' && held.meat !== null) {
      return `سلّم لـ ${shortName} 💸`;
    }
    return `${shortName}: ${BREAD_META[npc.order.bread].arabic} ${MEAT_META[npc.order.meat].arabic}`;
  }

  public setHighlightedNpc(npcId: number | null): void {
    if (this.highlightedNpcId === npcId) return;
    if (this.highlightedNpcId !== null) {
      const prev = this.npcs[this.highlightedNpcId];
      if (prev) prev.highlightRing.visible = false;
    }
    this.highlightedNpcId = npcId;
    if (npcId !== null) {
      const next = this.npcs[npcId];
      if (next && next.state === 'ORDERING_WAITING') {
        next.highlightRing.visible = true;
      }
    }
  }

  public getActiveQueueCount(): number {
    return this.queueOccupancy.filter((id) => id !== null).length;
  }

  public releaseAllApproaching(): void {
    for (const npc of this.npcs) {
      if (npc.state === 'APPROACHING_CART') {
        if (npc.queueSlot >= 0) {
          this.queueOccupancy[npc.queueSlot] = null;
          npc.queueSlot = -1;
        }
        npc.state = 'WALKING_CITY';
        npc.attractCooldown = 4;
      }
    }
  }

  public resetAllCustomers(): void {
    for (let i = 0; i < MAX_QUEUE_SLOTS; i += 1) {
      this.queueOccupancy[i] = null;
    }
    this.activeSpeechNpcId = null;
    this.wasShopOpen = false;
    this.nextArrivalCooldown = 2.4;
    for (const npc of this.npcs) {
      npc.state = 'WALKING_CITY';
      npc.specialRole = 'normal';
      npc.regularBonusTip = 0;
      npc.queueSlot = -1;
      npc.order = null;
      npc.speechText = '';
      npc.speechTimer = 0;
      npc.ambientGreetTimer = 0;
      npc.payoutText = '';
      npc.heldSandwich.visible = false;
      npc.selfieStickGroup.visible = false;
      npc.highlightRing.visible = false;
      npc.attractCooldown = 0;
    }
  }

  /** Spawns today's special Food Blogger (🎥) or Loyal Regular (⭐) straight toward the cart queue */
  public triggerDailyStreetEvent(kind: 'blogger' | 'regular', anchor: VenueAnchor): boolean {
    const slot = this.findFreeQueueSlot();
    if (slot === -1) return false;
    const candidates = this.npcs
      .filter((n) => n.state === 'WALKING_CITY')
      .map((n) => ({
        npc: n,
        dist: Math.hypot(n.mesh.position.x - anchor.x, n.mesh.position.z - anchor.z),
      }))
      .sort((a, b) => a.dist - b.dist);
    const picked = candidates[0]?.npc;
    if (!picked) return false;

    this.queueOccupancy[slot] = picked.id;
    picked.queueSlot = slot;
    picked.state = 'APPROACHING_CART';
    picked.specialRole = kind;
    picked.regularBonusTip = kind === 'regular' ? 20 : 0;
    picked.heldSandwich.visible = false;
    picked.selfieStickGroup.visible = kind === 'blogger';
    // Bring within clean visual walk-in distance if far away
    if (candidates[0].dist > 14) {
      picked.mesh.position.set(anchor.queueCenterX + (slot === 0 ? -4.5 : 4.5), 0, anchor.queueZ + 5.5);
    }
    return true;
  }

  /**
   * Forgiving front-cone helper so holding a finished sandwich and pressing ✋ / Space
   * naturally hands it to Customer #1 (or closest matching waiting customer) within 4.5m!
   */
  public findBestWaitingCustomerInView(
    playerX: number,
    playerZ: number,
    playerYaw: number,
    held: HeldItemState,
    maxDist = 4.5,
  ): number | null {
    const fwdX = -Math.sin(playerYaw);
    const fwdZ = -Math.cos(playerYaw);
    let bestId: number | null = null;
    let bestScore = -Infinity;

    for (const npc of this.npcs) {
      if (npc.state !== 'ORDERING_WAITING' || !npc.order) continue;
      const dx = npc.mesh.position.x - playerX;
      const dz = npc.mesh.position.z - playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist > maxDist || dist < 0.001) continue;
      const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
      if (dot < 0.2) continue;

      const matchesHeld =
        held.kind === 'sandwich' &&
        held.meat !== null &&
        held.bread === npc.order.bread &&
        held.meat === npc.order.meat;
      // Strongly prefer Customer #1 standing right on the waiting mat!
      const frontBonus = npc.queueSlot === 0 ? 1.8 : 0;
      const score = dot * 2.0 - dist * 0.3 + frontBonus + (matchesHeld ? 2.5 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestId = npc.id;
      }
    }
    return bestId;
  }

  private getSlotWorldPos(anchor: VenueAnchor, slotIndex: number): { x: number; z: number } {
    const oz = QUEUE_SLOT_OFFSETS_Z[slotIndex] ?? slotIndex * QUEUE_SLOT_SPACING_Z;
    return {
      x: anchor.queueCenterX,
      z: anchor.queueZ + oz,
    };
  }

  private findFreeQueueSlot(): number {
    // True Single-File Queue: always join the back of the line (first empty index 0..3)
    for (let idx = 0; idx < MAX_QUEUE_SLOTS; idx += 1) {
      if (this.queueOccupancy[idx] === null) return idx;
    }
    return -1;
  }

  /** Shifts everyone in the single-file queue smoothly forward whenever someone leaves the line */
  private compactQueueAndStepForward(): void {
    const { nextSlots, moved } = compactSingleFileQueue(this.queueOccupancy);
    for (let i = 0; i < MAX_QUEUE_SLOTS; i += 1) {
      this.queueOccupancy[i] = nextSlots[i];
    }
    for (const m of moved) {
      const npc = this.npcs[m.npcId];
      if (npc) {
        npc.queueSlot = m.toSlot;
      }
    }
  }

  /** Attempt to deliver the player's currently held sandwich to a waiting customer */
  public serveCustomer(
    npcId: number,
    held: HeldItemState,
    save: StorySaveData,
    viralTrendActive = false,
    azizaToggleEnabled = true,
    rng: () => number = Math.random,
    hoseBlessingActive?: boolean,
  ): {
    ok: boolean;
    payout: number;
    tip: number;
    exactExtras: boolean;
    reactionLine: string;
    customerName: string;
    deliveredMeat: 'kebda' | 'sogoq' | 'kalawi' | 'kofta' | null;
    isBlogger: boolean;
    isRegular: boolean;
    triggeredViralTrend: boolean;
    boltedWithoutPaying: boolean;
    owedAmount: number;
    reason?: string;
  } {
    const npc = this.npcs[npcId];
    if (!npc || npc.state !== 'ORDERING_WAITING' || !npc.order) {
      return {
        ok: false,
        payout: 0,
        tip: 0,
        exactExtras: false,
        reactionLine: '',
        customerName: '',
        deliveredMeat: null,
        isBlogger: false,
        isRegular: false,
        triggeredViralTrend: false,
        boltedWithoutPaying: false,
        owedAmount: 0,
        reason: 'الزبون ده مش مستني أوردر حالياً',
      };
    }

    const patienceRatio = npc.patienceMax > 0 ? npc.patienceRemaining / npc.patienceMax : 0.5;
    const evalRes = evaluateSandwichDelivery(
      held,
      npc.order,
      patienceRatio,
      save,
      rng,
      hoseBlessingActive,
    );
    if (!evalRes.ok) {
      return {
        ...evalRes,
        customerName: npc.order.customerName,
        deliveredMeat: null,
        isBlogger: npc.specialRole === 'blogger',
        isRegular: npc.specialRole === 'regular',
        triggeredViralTrend: false,
        boltedWithoutPaying: false,
        owedAmount: 0,
      };
    }

    const isBlogger = npc.specialRole === 'blogger';
    const isRegular = npc.specialRole === 'regular';
    const triggeredViralTrend = isBlogger && evalRes.exactExtras && patienceRatio >= 0.5;
    const customerName = npc.order.customerName;
    const deliveredMeat = npc.order.meat;

    const bonusTip = (viralTrendActive ? evalRes.tip : 0) + (isRegular ? Math.min(5, npc.regularBonusTip) : 0) + (triggeredViralTrend ? 15 : 0);
    const totalPayout = evalRes.payout + bonusTip;

    // Strict عزيزة / الهروب toggle coupling: OFF => NEVER runs away; ON => exact 10% (rng() < 0.10)!
    const hasExistingRunner = this.npcs.some((n) => n.state === 'FLEEING_RUNNER');
    const boltsNow =
      !isBlogger &&
      !hasExistingRunner &&
      shouldTriggerDineAndDash(azizaToggleEnabled, rng);

    if (npc.queueSlot >= 0) {
      this.queueOccupancy[npc.queueSlot] = null;
      npc.queueSlot = -1;
      this.compactQueueAndStepForward();
    }

    if (boltsNow) {
      npc.state = 'FLEEING_RUNNER';
      npc.order = null;
      npc.heldSandwich.visible = true;
      npc.owedPayout = totalPayout;
      npc.fleeDirX = rng() < 0.5 ? 1 : -1;
      npc.fleeTimer = 9.0;
      npc.speechText = 'مفيش فلوس النهاردة! باي باي 🏃‍♂️💨';
      npc.speechTimer = 4.5;
      npc.payoutText = '';
      npc.highlightRing.visible = true;
      (npc.highlightRing.material as THREE.MeshBasicMaterial).color.setHex(0xef4444);
      this.activeSpeechNpcId = npc.id;
      this.callbacks.onCustomerSpeak?.(npc.id, 'هرب من غير ما يدفع! الحقه بـ عزيزة! 🏃‍♂️💨', 'angry');
      return {
        ...evalRes,
        payout: 0,
        tip: 0,
        reactionLine: 'هرب من غير ما يدفع! الحقه بـ عزيزة! 🏃‍♂️💨',
        customerName,
        deliveredMeat,
        isBlogger,
        isRegular,
        triggeredViralTrend: false,
        boltedWithoutPaying: true,
        owedAmount: totalPayout,
      };
    }

    const finalReaction = triggeredViralTrend
      ? 'الريفيو طلع تريند! أحلى عربية كبدة في مصر كلها 🎥🔥'
      : isRegular
        ? `تسلم إيدك يا ${save.playerName}! ده المعتاد الجميل ⭐`
        : evalRes.reactionLine;

    npc.state = 'SERVED_HAPPY';
    npc.order = null;
    npc.heldSandwich.visible = true;
    npc.highlightRing.visible = false;
    npc.speechText = finalReaction;
    npc.speechTimer = CUSTOMER_SPEECH_DURATION_SEC + (triggeredViralTrend ? 1.0 : 0);
    npc.payoutText = `+${totalPayout} ج.م`;
    npc.hopTimer = 0.65;
    npc.attractCooldown = 18;
    this.activeSpeechNpcId = npc.id;

    this.callbacks.onCustomerSpeak?.(npc.id, finalReaction, 'happy');
    return {
      ...evalRes,
      payout: totalPayout,
      tip: evalRes.tip + bonusTip,
      reactionLine: finalReaction,
      customerName,
      deliveredMeat,
      isBlogger,
      isRegular,
      triggeredViralTrend,
      boltedWithoutPaying: false,
      owedAmount: 0,
    };
  }

  public getActiveFleeingRunner(): { npcId: number; owedPayout: number; remainingSec: number } | null {
    const runner = this.npcs.find((n) => n.state === 'FLEEING_RUNNER');
    if (!runner) return null;
    return { npcId: runner.id, owedPayout: runner.owedPayout, remainingSec: runner.fleeTimer };
  }

  public catchFleeingRunner(npcId?: number): { ok: boolean; recovered: number; npcId: number } {
    const runner =
      typeof npcId === 'number'
        ? this.npcs.find((n) => n.id === npcId && n.state === 'FLEEING_RUNNER')
        : this.npcs.find((n) => n.state === 'FLEEING_RUNNER');
    if (!runner) return { ok: false, recovered: 0, npcId: -1 };
    const recovered = Math.max(15, runner.owedPayout + 10);
    runner.state = 'WALKING_CITY';
    runner.owedPayout = 0;
    runner.fleeTimer = 0;
    runner.heldSandwich.visible = false;
    runner.highlightRing.visible = false;
    (runner.highlightRing.material as THREE.MeshBasicMaterial).color.setHex(0x4ade80);
    runner.speechText = 'آسف يا معلم! حقك عليّا أهو الفلوس! 🤕💸';
    runner.speechTimer = 3.0;
    runner.payoutText = `+${recovered} ج.م`;
    runner.hopTimer = 0.55;
    runner.attractCooldown = 28;
    return { ok: true, recovered, npcId: runner.id };
  }

  public update(
    dt: number,
    params: {
      isShopOpen: boolean;
      anchor: VenueAnchor;
      save: StorySaveData;
      starRating: number;
      playerX: number;
      playerZ: number;
      paused: boolean;
      viralTrendActive?: boolean;
      hoseBlessingActive?: boolean;
    },
  ): void {
    if (params.paused) return;

    const { isShopOpen, anchor, save, starRating, viralTrendActive = false } = params;
    const hoseBlessingActive = params.hoseBlessingActive ?? isMorningHoseBlessingActive(save);
    const rush = getRushHourStatus(save.timeOfDayHours);
    if (this.globalAmbientGreetCooldown > 0) {
      this.globalAmbientGreetCooldown = Math.max(0, this.globalAmbientGreetCooldown - dt);
    }

    // 1. Gradual, natural staggered customer arrivals (speeds up during Rush Hours & Viral Trend!)
    if (isShopOpen && !this.wasShopOpen) {
      this.nextArrivalCooldown = 0.22;
    }
    this.wasShopOpen = isShopOpen;

    if (isShopOpen) {
      const openSlots = this.queueOccupancy.filter((s) => s === null).length;
      if (openSlots > 0) {
        this.nextArrivalCooldown -= dt;
        if (this.nextArrivalCooldown <= 0) {
          const chance = computeAttractionChance({
            isShopOpen,
            starRating,
            timeOfDayHours: save.timeOfDayHours,
            muteCallerUnlocked: save.equipment.muteCaller,
            openQueueSlots: openSlots,
            chapter6OutageNightActive: save.chapter6OutageNightActive,
            rushDemandBoost: rush.demandBoost,
            viralTrendActive,
            hoseBlessingActive,
          });

          const candidates = this.npcs
            .filter((n) => n.state === 'WALKING_CITY' && n.attractCooldown <= 0)
            .map((n) => ({
              npc: n,
              dist: Math.hypot(n.mesh.position.x - anchor.x, n.mesh.position.z - anchor.z),
            }))
            .filter((c) => c.dist < 28)
            .sort((a, b) => a.dist - b.dist);

          const queueEmpty = openSlots === MAX_QUEUE_SLOTS;
          const slot = this.findFreeQueueSlot();
          if (slot !== -1 && candidates.length > 0 && (queueEmpty || Math.random() < Math.max(0.55, chance))) {
            const picked = candidates[0].npc;
            this.queueOccupancy[slot] = picked.id;
            picked.queueSlot = slot;
            picked.state = 'APPROACHING_CART';
            picked.heldSandwich.visible = false;
            // Small chance (18%) a returning customer is a Loyal Regular!
            if (Math.random() < 0.18 && save.totalSandwichesServed >= 3) {
              picked.specialRole = 'regular';
              picked.regularBonusTip = 18;
            } else {
              picked.specialRole = 'normal';
              picked.regularBonusTip = 0;
            }
            picked.selfieStickGroup.visible = false;

            const baseGap =
              openSlots >= MAX_QUEUE_SLOTS - 1
                ? 1.2 + Math.random() * 0.7
                : save.chapter6OutageNightActive || viralTrendActive
                  ? 3.2 + Math.random() * 1.5
                  : (5.2 + Math.random() * 2.4) * rush.cooldownMult;
            this.nextArrivalCooldown = baseGap;
          } else {
            this.nextArrivalCooldown = 2.0;
          }
        }
      } else {
        this.nextArrivalCooldown = Math.max(this.nextArrivalCooldown, 4.0);
      }
    }

    // 2. Update every NPC state, locomotion, limb swing, and patience
    for (const npc of this.npcs) {
      if (npc.attractCooldown > 0) npc.attractCooldown = Math.max(0, npc.attractCooldown - dt);
      if (npc.speechTimer > 0) {
        npc.speechTimer = Math.max(0, npc.speechTimer - dt);
        if (npc.speechTimer <= 0) {
          if (this.activeSpeechNpcId === npc.id) {
            this.activeSpeechNpcId = null;
          }
          if (npc.state !== 'ORDERING_WAITING') {
            npc.speechText = '';
            npc.payoutText = '';
          }
        }
      }

      if (npc.ambientGreetCooldown > 0) npc.ambientGreetCooldown = Math.max(0, npc.ambientGreetCooldown - dt);
      if (npc.ambientGreetTimer > 0) npc.ambientGreetTimer = Math.max(0, npc.ambientGreetTimer - dt);
      if (npc.splashCooldown > 0) npc.splashCooldown = Math.max(0, npc.splashCooldown - dt);
      if (npc.splashFleeTimer > 0) npc.splashFleeTimer = Math.max(0, npc.splashFleeTimer - dt);

      if (npc.state === 'FLEEING_RUNNER') {
        npc.fleeTimer = Math.max(0, npc.fleeTimer - dt);
        const fleeSpeed = 3.85;
        npc.mesh.position.x += npc.fleeDirX * fleeSpeed * dt;
        npc.mesh.position.z = THREE.MathUtils.damp(npc.mesh.position.z, 1.4, 3.0, dt);
        npc.mesh.rotation.y = npc.fleeDirX > 0 ? Math.PI / 2 : -Math.PI / 2;
        npc.walkCycle += fleeSpeed * dt * 6.2;
        npc.mesh.position.y = Math.abs(Math.sin(npc.walkCycle)) * 0.1;
        this.animateLimbs(npc, true, true, false);
        if (npc.fleeTimer <= 0 || Math.abs(npc.mesh.position.x - anchor.x) > 32) {
          npc.state = 'WALKING_CITY';
          npc.owedPayout = 0;
          npc.heldSandwich.visible = false;
          npc.highlightRing.visible = false;
          (npc.highlightRing.material as THREE.MeshBasicMaterial).color.setHex(0x4ade80);
          npc.attractCooldown = 25;
        }
        continue;
      }

      if (npc.state === 'WALKING_CITY' || npc.state === 'SERVED_HAPPY' || npc.state === 'ANGRY_LEAVE') {
        const wp = npc.route[npc.waypointIdx];
        const dx = wp[0] - npc.mesh.position.x;
        const dz = wp[1] - npc.mesh.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.45) {
          npc.waypointIdx = (npc.waypointIdx + 1) % npc.route.length;
          if (npc.state === 'SERVED_HAPPY' || npc.state === 'ANGRY_LEAVE') {
            npc.state = 'WALKING_CITY';
            npc.specialRole = 'normal';
            npc.regularBonusTip = 0;
            npc.heldSandwich.visible = false;
            npc.selfieStickGroup.visible = false;
          }
        } else {
          const moveSpeed =
            npc.splashFleeTimer > 0
              ? npc.speed * 1.95
              : npc.state === 'ANGRY_LEAVE'
                ? npc.speed * 1.25
                : npc.speed;
          const step = Math.min(dist, moveSpeed * dt);
          npc.mesh.position.x += (dx / dist) * step;
          npc.mesh.position.z += (dz / dist) * step;
          npc.mesh.rotation.y = Math.atan2(dx, dz);
          npc.walkCycle += step * 4.4;
          this.animateLimbs(npc, true, npc.state === 'SERVED_HAPPY', npc.selfieStickGroup.visible);
        }

        // Living Pedestrian Head-Tracking toward {playerName} when passing within 4m + occasional ambient greeting!
        if (npc.headGroup) {
          const pDx = params.playerX - npc.mesh.position.x;
          const pDz = params.playerZ - npc.mesh.position.z;
          const pDist = Math.hypot(pDx, pDz);
          let targetHeadYaw = 0;
          if (pDist < 4.2 && pDist > 0.35) {
            const worldYaw = Math.atan2(pDx, pDz);
            let relYaw = worldYaw - npc.mesh.rotation.y;
            while (relYaw > Math.PI) relYaw -= Math.PI * 2;
            while (relYaw < -Math.PI) relYaw += Math.PI * 2;
            targetHeadYaw = Math.max(-0.68, Math.min(0.68, relYaw));

            if (
              npc.state === 'WALKING_CITY' &&
              pDist < 3.6 &&
              this.globalAmbientGreetCooldown <= 0 &&
              npc.ambientGreetCooldown <= 0
            ) {
              const rawGreet =
                AMBIENT_PEDESTRIAN_GREETINGS[Math.floor(Math.random() * AMBIENT_PEDESTRIAN_GREETINGS.length)] ??
                AMBIENT_PEDESTRIAN_GREETINGS[0];
              npc.speechText = rawGreet.replace(/\{playerName\}/g, save.playerName);
              npc.ambientGreetTimer = 2.6;
              npc.ambientGreetCooldown = 35;
              this.globalAmbientGreetCooldown = 16;
            }
          }
          npc.headGroup.rotation.y = THREE.MathUtils.damp(npc.headGroup.rotation.y, targetHeadYaw, 6.5, dt);
        }

        if (npc.hopTimer > 0) {
          npc.hopTimer = Math.max(0, npc.hopTimer - dt);
          npc.mesh.position.y = Math.sin((npc.hopTimer / 0.65) * Math.PI) * 0.26;
        } else {
          npc.mesh.position.y = Math.abs(Math.sin(npc.walkCycle)) * 0.04;
        }
        continue;
      }

      if (npc.state === 'APPROACHING_CART') {
        if (!isShopOpen || npc.queueSlot < 0) {
          if (npc.queueSlot >= 0) {
            this.queueOccupancy[npc.queueSlot] = null;
            npc.queueSlot = -1;
          }
          npc.state = 'WALKING_CITY';
          npc.specialRole = 'normal';
          npc.selfieStickGroup.visible = false;
          continue;
        }

        const target = this.getSlotWorldPos(anchor, npc.queueSlot);
        const dx = target.x - npc.mesh.position.x;
        const dz = target.z - npc.mesh.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.24) {
          npc.mesh.position.set(target.x, 0, target.z);
          npc.mesh.rotation.y = Math.atan2(anchor.x - target.x, anchor.z - target.z);
          if (npc.headGroup) npc.headGroup.rotation.y = 0;
          npc.state = 'ORDERING_WAITING';
          const generatedOrder = generateCustomerOrder(save.unlockedIngredients);
          if (npc.specialRole === 'blogger') {
            generatedOrder.customerName = 'تيكتوكر الحارة 🎥';
            generatedOrder.requestLine = 'أحلى ريفيو لأشهر عربية كبدة في الحارة! 🎥🔥';
          } else if (npc.specialRole === 'regular') {
            const reg = LOYAL_REGULARS[npc.id % LOYAL_REGULARS.length];
            generatedOrder.customerName = reg.name;
            generatedOrder.requestLine = reg.greetingTemplate.replace(/\{playerName\}/g, save.playerName);
            npc.regularBonusTip = reg.bonusTip;
          }
          npc.order = generatedOrder;
          npc.patienceMax = save.equipment.fastPrep ? 72 : 62;
          npc.patienceRemaining = npc.patienceMax;
          npc.speechText = npc.order.requestLine;
          npc.speechTimer = CUSTOMER_SPEECH_DURATION_SEC + (npc.specialRole !== 'normal' ? 1.2 : 0);
          npc.payoutText = '';
          this.activeSpeechNpcId = npc.id;
          this.animateLimbs(npc, false, false, npc.selfieStickGroup.visible);
          this.callbacks.onCustomerSpeak?.(npc.id, npc.order.requestLine, 'ordering');
        } else {
          const step = Math.min(dist, (npc.speed + 1.05) * dt);
          npc.mesh.position.x += (dx / dist) * step;
          npc.mesh.position.z += (dz / dist) * step;
          npc.mesh.rotation.y = Math.atan2(dx, dz);
          npc.walkCycle += step * 4.8;
          npc.mesh.position.y = Math.abs(Math.sin(npc.walkCycle)) * 0.04;
          this.animateLimbs(npc, true, false, npc.selfieStickGroup.visible);
        }
        continue;
      }

      if (npc.state === 'ORDERING_WAITING') {
        // Dynamic Single-File Queue Stepping: smoothly walk forward into the newly vacated spot ahead!
        const slotTarget = this.getSlotWorldPos(anchor, Math.max(0, npc.queueSlot));
        const sDx = slotTarget.x - npc.mesh.position.x;
        const sDz = slotTarget.z - npc.mesh.position.z;
        const sDist = Math.hypot(sDx, sDz);

        if (sDist > 0.08) {
          const step = Math.min(sDist, (npc.speed + 0.35) * dt);
          npc.mesh.position.x += (sDx / sDist) * step;
          npc.mesh.position.z += (sDz / sDist) * step;
          npc.mesh.rotation.y = Math.atan2(sDx, sDz);
          npc.walkCycle += step * 4.6;
          npc.mesh.position.y = Math.abs(Math.sin(npc.walkCycle)) * 0.035;
          this.animateLimbs(npc, true, false, npc.selfieStickGroup.visible);
        } else {
          npc.mesh.position.x = slotTarget.x;
          npc.mesh.position.z = slotTarget.z;
          const lookX = params.playerX - npc.mesh.position.x;
          const lookZ = params.playerZ - npc.mesh.position.z;
          if (npc.queueSlot === 0 && Math.hypot(lookX, lookZ) < 6.5) {
            npc.mesh.rotation.y = Math.atan2(lookX, lookZ);
          } else {
            npc.mesh.rotation.y = Math.atan2(anchor.x - npc.mesh.position.x, anchor.z - npc.mesh.position.z);
          }
          // Subtle realistic idle waiting motion in line (gentle look-around & subtle foot shift)
          npc.walkCycle += dt * 1.4;
          const idleBob = Math.sin(npc.walkCycle * 1.8 + npc.id) * 0.012;
          npc.mesh.position.y = Math.max(0, idleBob);
          if (npc.headGroup) {
            const lookAround = npc.queueSlot === 0 ? 0 : Math.sin(npc.walkCycle * 0.75 + npc.id * 1.7) * 0.28;
            npc.headGroup.rotation.y = THREE.MathUtils.damp(npc.headGroup.rotation.y, lookAround, 4.5, dt);
          }
          this.animateLimbs(npc, false, false, npc.selfieStickGroup.visible);
          if (npc.rightLeg && npc.queueSlot > 0) {
            npc.rightLeg.rotation.x = Math.sin(npc.walkCycle * 3.1 + npc.id) * 0.055;
          }
        }

        npc.patienceRemaining = Math.max(0, npc.patienceRemaining - dt);
        if (npc.patienceRemaining <= 0) {
          if (npc.queueSlot >= 0) {
            this.queueOccupancy[npc.queueSlot] = null;
            npc.queueSlot = -1;
            this.compactQueueAndStepForward();
          }
          const line = pickAngryLeaveLine();
          npc.state = 'ANGRY_LEAVE';
          npc.order = null;
          npc.highlightRing.visible = false;
          npc.speechText = line;
          npc.speechTimer = CUSTOMER_SPEECH_DURATION_SEC;
          npc.payoutText = '';
          npc.attractCooldown = 20;
          this.activeSpeechNpcId = npc.id;
          this.callbacks.onCustomerSpeak?.(npc.id, line, 'angry');
          this.callbacks.onCustomerAngryLeave?.(npc.id, line);
        }
      }
    }
  }

  private animateLimbs(
    npc: LivingPedestrianNpc,
    walking: boolean,
    holdingFood: boolean,
    holdingSelfieStick = false,
  ): void {
    const swing = walking ? Math.sin(npc.walkCycle) * 0.45 : 0;
    if (npc.leftLeg) npc.leftLeg.rotation.x = swing;
    if (npc.rightLeg) npc.rightLeg.rotation.x = -swing;
    if (npc.leftArm) {
      npc.leftArm.rotation.x = holdingSelfieStick ? -1.15 : -swing * 0.7;
    }
    if (npc.rightArm) {
      npc.rightArm.rotation.x = holdingFood ? -0.95 : swing * 0.7;
    }
  }

  /**
   * Projects waiting/reacting customers' 3D head positions to viewport pixels
   * so crisp Arabic Order Bubbles, ambient greetings & floating +XX ج.م popups track them smoothly.
   */
  public projectBubbles(
    camera: THREE.PerspectiveCamera,
    viewportWidth: number,
    viewportHeight: number,
  ): ProjectedCustomerBubble[] {
    const out: ProjectedCustomerBubble[] = [];
    for (const npc of this.npcs) {
      const isAmbient = npc.state === 'WALKING_CITY' && npc.ambientGreetTimer > 0 && Boolean(npc.speechText);
      const isOrderOrReaction =
        npc.state === 'ORDERING_WAITING' ||
        ((npc.state === 'SERVED_HAPPY' || npc.state === 'ANGRY_LEAVE') && npc.speechTimer > 0);

      if (!isOrderOrReaction && !isAmbient) {
        continue;
      }

      const dist = camera.position.distanceTo(npc.mesh.position);
      if (dist > (isAmbient ? 8.5 : 16)) continue;

      _projVec.set(npc.mesh.position.x, 2.08, npc.mesh.position.z);
      _projVec.project(camera);
      if (_projVec.z > 1) continue; // Behind camera

      const screenX = (_projVec.x * 0.5 + 0.5) * viewportWidth;
      const screenY = (-_projVec.y * 0.5 + 0.5) * viewportHeight;
      if (screenX < -120 || screenX > viewportWidth + 120 || screenY < -80 || screenY > viewportHeight + 60) {
        continue;
      }

      if (isAmbient) {
        out.push({
          npcId: npc.id,
          screenX,
          screenY,
          state: 'AMBIENT_GREETING',
          order: null,
          patienceRatio: 1,
          speechText: npc.speechText,
          showSpeech: true,
        });
        continue;
      }

      const showSpeech =
        npc.speechTimer > 0 &&
        Boolean(npc.speechText) &&
        (this.activeSpeechNpcId === npc.id || npc.state !== 'ORDERING_WAITING');

      out.push({
        npcId: npc.id,
        queueSlot: npc.queueSlot,
        screenX,
        screenY,
        state: npc.state as 'ORDERING_WAITING' | 'SERVED_HAPPY' | 'ANGRY_LEAVE',
        order: npc.order,
        patienceRatio: npc.patienceMax > 0 ? npc.patienceRemaining / npc.patienceMax : 1,
        speechText: npc.speechText,
        showSpeech,
        payoutText: npc.payoutText || undefined,
        specialRole: npc.specialRole,
      });
    }
    return out;
  }

  /**
   * Returns all currently waiting queue customers sorted cleanly by queue slot (0..2)
   * so the pinned Order Ticket Board stays visible even when the cook glances down at the griddle!
   */
  public getActiveWaitingTickets(): ActiveCustomerTicket[] {
    const out: ActiveCustomerTicket[] = [];
    for (const npc of this.npcs) {
      if (npc.state === 'ORDERING_WAITING' && npc.order) {
        out.push({
          npcId: npc.id,
          queueSlot: Math.max(0, npc.queueSlot),
          order: npc.order,
          patienceRatio: npc.patienceMax > 0 ? npc.patienceRemaining / npc.patienceMax : 1,
          specialRole: npc.specialRole,
        });
      }
    }
    out.sort((a, b) => a.queueSlot - b.queueSlot);
    return out;
  }

  /**
   * Detects when the active water hose spray stream hits a passing pedestrian
   * and triggers a hilarious Egyptian reaction bubble + voice blip + fast walk away!
   */
  public splashByHoseStream(params: {
    hitWorldX: number | null;
    hitWorldZ: number | null;
    rayOriginX: number;
    rayOriginZ: number;
    rayDirX: number;
    rayDirZ: number;
  }): { npcId: number; line: string } | null {
    const dirLen = Math.hypot(params.rayDirX, params.rayDirZ) || 1;
    const ndx = params.rayDirX / dirLen;
    const ndz = params.rayDirZ / dirLen;

    for (const npc of this.npcs) {
      if (npc.state !== 'WALKING_CITY' || npc.splashCooldown > 0) continue;

      const nx = npc.mesh.position.x;
      const nz = npc.mesh.position.z;
      const hitNearStream =
        params.hitWorldX !== null &&
        params.hitWorldZ !== null &&
        Math.hypot(nx - params.hitWorldX, nz - params.hitWorldZ) <= 1.45;

      // Also check direct forward water stream cone up to 6.0m in front of player
      const ox = nx - params.rayOriginX;
      const oz = nz - params.rayOriginZ;
      const proj = ox * ndx + oz * ndz;
      const perp = Math.abs(ox * ndz - oz * ndx);
      const hitInCone = proj > 0.6 && proj <= 6.0 && perp <= 0.9;

      if (!hitNearStream && !hitInCone) continue;

      const line = pickHoseSplashPedestrianLine();
      npc.speechText = line;
      npc.ambientGreetTimer = 3.2;
      npc.splashCooldown = 7.5;
      npc.splashFleeTimer = 3.4;
      npc.hopTimer = 0.36;
      this.callbacks.onCustomerSpeak?.(npc.id, line, 'angry');
      return { npcId: npc.id, line };
    }
    return null;
  }

  public dispose(): void {
    disposeObject3D(this.root);
    this.lib.dispose();
  }
}
