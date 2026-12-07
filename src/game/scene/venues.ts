import * as THREE from 'three';
import { VenueTier } from '../types';
import { GraphicsQuality } from '../settings';
import { createCustomNeonSignTexture, ProceduralTextureSet } from './textures';
import { getCachedEgyptianStreetGLB, loadNormalizedEgyptianStreetGLB } from './streetLoader';
import {
  createTukTukRig,
  setTukTukHeadlights,
  STREET_PEDESTRIAN_GROUND_Y,
  TUKTUK_LANE1_GROUND_Y,
  TUKTUK_LANE2_GROUND_Y,
  TUKTUK_PARKED_GROUND_Y,
  TukTukVisualRig,
} from './tuktukLoader';

export const MAX_STREET_PEDESTRIANS = 3;

export interface DrivingTukTukAgent {
  rig: TukTukVisualRig;
  laneZ: number;
  baseY: number;
  dir: 1 | -1;
  speed: number;
  waitTimer: number;
  honkedThisPass: boolean;
  phase: number;
}

export interface InstancedPedestrianState {
  x: number;
  baseY: number;
  laneZ: number;
  dir: 1 | -1;
  speed: number;
  walkPhase: number;
  minX: number;
  maxX: number;
}

export interface InstancedPedestrianCrowd {
  group: THREE.Group;
  legsMesh: THREE.InstancedMesh;
  torsoMesh: THREE.InstancedMesh;
  armsMesh: THREE.InstancedMesh;
  headsMesh: THREE.InstancedMesh;
  agents: InstancedPedestrianState[];
  update: (dt: number) => void;
}

export interface VenueEnvironmentRig {
  group: THREE.Group;
  horizonColor: number;
  fogDensity: number;
  parkedTukTuk: TukTukVisualRig | null;
  parkedTukTukBaseY: number;
  drivingTukTuks: DrivingTukTukAgent[];
  pedestrianCrowd: InstancedPedestrianCrowd | null;
  dustMotes: THREE.Points | null;
  flickerMats: THREE.MeshStandardMaterial[];
  hangingPennants: THREE.Group[];
  utilityCables: THREE.Mesh[];
  municipalityTruck: {
    root: THREE.Group;
    redBeacon: THREE.MeshStandardMaterial;
    blueBeacon: THREE.MeshStandardMaterial;
  } | null;
  deliveryRider: {
    root: THREE.Group;
    hitbox: THREE.Mesh;
  } | null;
  neonSignMat: THREE.MeshStandardMaterial | null;
  updateCustomSignName: (name: string) => void;
  setGraphicsQuality: (quality: GraphicsQuality) => void;
  setNightFactor: (nightFactor: number) => void;
  waiter: {
    root: THREE.Group;
    leftLeg: THREE.Group;
    rightLeg: THREE.Group;
    trayArm: THREE.Group;
  } | null;
}

function buildSeatedDiner(shirtColor: number, skinColor: number): THREE.Group {
  const g = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.8, flatShading: true });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72, flatShading: true });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x262220, roughness: 0.85, flatShading: true });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.48, 7), shirtMat);
  torso.position.y = 0.72;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.145, 1), skinMat);
  head.position.y = 1.12;
  g.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), darkMat);
  hair.position.set(0, 1.16, -0.01);
  g.add(hair);

  return g;
}

const _pedDummy = new THREE.Object3D();
const _pedColor = new THREE.Color();

/**
 * Low-poly InstancedMesh crowd capped at 3 pedestrians max (4 draw calls total, zero shadow cost,
 * zero per-frame allocations) so mobile stays locked at 60 FPS.
 */
function buildInstancedPedestrianCrowd(
  specs: Array<[number, number, number, number, 1 | -1, number, number]>,
): InstancedPedestrianCrowd {
  const capped = specs.slice(0, MAX_STREET_PEDESTRIANS);
  const count = capped.length;
  const group = new THREE.Group();

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.0,
    flatShading: true,
  });

  const legsMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.56, 0.12), baseMat, count * 2);
  const torsoMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.54, 0.22), baseMat, count);
  const armsMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.42, 0.09), baseMat, count * 2);
  const headsMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), baseMat, count);

  [legsMesh, torsoMesh, armsMesh, headsMesh].forEach((m) => {
    m.castShadow = false;
    m.receiveShadow = false;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
  });

  const agents: InstancedPedestrianState[] = capped.map(
    ([shirtHex, pantsHex, skinHex, laneZ, dir, speed, startX], idx) => {
      torsoMesh.setColorAt(idx, _pedColor.setHex(shirtHex));
      headsMesh.setColorAt(idx, _pedColor.setHex(skinHex));
      legsMesh.setColorAt(idx * 2, _pedColor.setHex(pantsHex));
      legsMesh.setColorAt(idx * 2 + 1, _pedColor.setHex(pantsHex));
      armsMesh.setColorAt(idx * 2, _pedColor.setHex(shirtHex));
      armsMesh.setColorAt(idx * 2 + 1, _pedColor.setHex(shirtHex));
      return {
        x: startX,
        baseY: STREET_PEDESTRIAN_GROUND_Y,
        laneZ,
        dir,
        speed,
        walkPhase: idx * 2.1,
        minX: -9.2,
        maxX: 9.2,
      };
    },
  );

  [legsMesh, torsoMesh, armsMesh, headsMesh].forEach((m) => {
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  const update = (dt: number) => {
    for (let i = 0; i < agents.length; i += 1) {
      const ped = agents[i];
      ped.walkPhase += dt * ped.speed * 5.6;
      ped.x += ped.dir * ped.speed * dt;
      if (ped.dir > 0 && ped.x > ped.maxX) ped.x = ped.minX;
      else if (ped.dir < 0 && ped.x < ped.minX) ped.x = ped.maxX;

      const yaw = ped.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      const swing = Math.sin(ped.walkPhase);
      const bob = Math.abs(swing) * 0.022;
      const y0 = ped.baseY + bob;

      // Torso
      _pedDummy.position.set(ped.x, y0 + 0.85, ped.laneZ);
      _pedDummy.rotation.set(0, yaw, 0);
      _pedDummy.scale.set(1, 1, 1);
      _pedDummy.updateMatrix();
      torsoMesh.setMatrixAt(i, _pedDummy.matrix);

      // Head
      _pedDummy.position.set(ped.x, y0 + 1.28, ped.laneZ);
      _pedDummy.rotation.set(0, yaw, 0);
      _pedDummy.updateMatrix();
      headsMesh.setMatrixAt(i, _pedDummy.matrix);

      // Left & Right Legs (offset laterally perpendicular to walking X axis -> along Z)
      const sideSign = ped.dir > 0 ? 1 : -1;
      for (let side = 0; side < 2; side += 1) {
        const s = side === 0 ? -1 : 1;
        const legRot = (side === 0 ? swing : -swing) * 0.42;
        _pedDummy.position.set(ped.x + Math.sin(legRot) * 0.12 * ped.dir, y0 + 0.28, ped.laneZ + s * 0.09 * sideSign);
        _pedDummy.rotation.set(0, yaw, legRot);
        _pedDummy.updateMatrix();
        legsMesh.setMatrixAt(i * 2 + side, _pedDummy.matrix);

        const armRot = (side === 0 ? -swing : swing) * 0.3;
        _pedDummy.position.set(ped.x + Math.sin(armRot) * 0.08 * ped.dir, y0 + 0.86, ped.laneZ + s * 0.22 * sideSign);
        _pedDummy.rotation.set(0, yaw, armRot);
        _pedDummy.updateMatrix();
        armsMesh.setMatrixAt(i * 2 + side, _pedDummy.matrix);
      }
    }
    legsMesh.instanceMatrix.needsUpdate = true;
    torsoMesh.instanceMatrix.needsUpdate = true;
    armsMesh.instanceMatrix.needsUpdate = true;
    headsMesh.instanceMatrix.needsUpdate = true;
  };

  // Seed initial matrices immediately so frame 0 renders grounded pedestrians
  update(0);

  return { group, legsMesh, torsoMesh, armsMesh, headsMesh, agents, update };
}

function buildMunicipalityPickupTruck(): NonNullable<VenueEnvironmentRig['municipalityTruck']> {
  const root = new THREE.Group();
  root.position.set(-12, TUKTUK_PARKED_GROUND_Y, -5.5);
  root.visible = false;

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, flatShading: true });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.44, flatShading: true });
  const bedMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75, flatShading: true });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9, flatShading: true });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.2, transparent: true, opacity: 0.78 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.52, 1.24), whiteMat);
  chassis.position.set(0, 0.56, 0);
  chassis.castShadow = true;

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.16, 1.26), blueMat);
  stripe.position.set(0, 0.62, 0);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.62, 1.18), whiteMat);
  cab.position.set(0.54, 1.12, 0);
  cab.castShadow = true;

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 1.04), glassMat);
  windshield.position.set(1.08, 1.14, 0);

  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.34, 1.14), bedMat);
  bedFloor.position.set(-0.68, 0.86, 0);

  const redBeacon = new THREE.MeshStandardMaterial({
    color: 0xff2233,
    emissive: 0xff1122,
    emissiveIntensity: 2.2,
  });
  const blueBeacon = new THREE.MeshStandardMaterial({
    color: 0x2266ff,
    emissive: 0x2266ff,
    emissiveIntensity: 2.2,
  });
  const barL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.34), redBeacon);
  barL.position.set(0.54, 1.5, -0.2);
  const barR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.34), blueBeacon);
  barR.position.set(0.54, 1.5, 0.2);

  root.add(chassis, stripe, cab, windshield, bedFloor, barL, barR);

  const wheelG = new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10);
  [
    [0.88, 0.28, 0.62],
    [0.88, 0.28, -0.62],
    [-0.86, 0.28, 0.62],
    [-0.86, 0.28, -0.62],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelG, wheelMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, wy, wz);
    root.add(w);
  });

  return { root, redBeacon, blueBeacon };
}

function buildDeliveryRider(): NonNullable<VenueEnvironmentRig['deliveryRider']> {
  const root = new THREE.Group();
  root.position.set(2.15, 0.06, -3.1);
  root.rotation.y = -0.62;
  root.visible = false;

  const scooterRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, flatShading: true });
  const boxOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45, flatShading: true });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, flatShading: true });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd29468, roughness: 0.72, flatShading: true });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 0.44), scooterRed);
  body.position.set(0, 0.42, 0);
  body.castShadow = true;
  const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.42), scooterRed);
  frontShield.position.set(0.46, 0.68, 0);
  const wheelG = new THREE.CylinderGeometry(0.2, 0.2, 0.12, 8);
  [-0.44, 0.46].forEach((wx) => {
    const w = new THREE.Mesh(wheelG, darkMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.2, 0);
    root.add(w);
  });

  // Insulated delivery box on the rear rack
  const delBox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 0.48), boxOrange);
  delBox.position.set(-0.46, 0.84, 0);
  delBox.castShadow = true;

  // Rider torso + helmet
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.5, 7), boxOrange);
  torso.position.set(0.06, 0.94, 0);
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 1), skinMat);
  head.position.set(0.08, 1.32, 0);
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.175, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62),
    scooterRed,
  );
  helmet.position.set(0.08, 1.35, 0);

  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 1.65, 0.95),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.set(0, 0.85, 0);
  hitbox.userData = { station: 'delivery_rider' };

  root.add(body, frontShield, delBox, torso, head, helmet, hitbox);
  return { root, hitbox };
}

function buildDiningTableSet(
  x: number,
  z: number,
  modern: boolean,
  textures: ProceduralTextureSet,
  dinerColors: [number, number],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const topMat = modern
    ? new THREE.MeshStandardMaterial({ map: textures.marbleAlbedo, color: 0xffffff, roughness: 0.25, metalness: 0.1 })
    : new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.75, flatShading: true });
  const legMat = new THREE.MeshStandardMaterial({
    color: modern ? 0xd4a038 : 0x4a2f1a,
    roughness: modern ? 0.3 : 0.82,
    metalness: modern ? 0.8 : 0.1,
    flatShading: true,
  });

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, modern ? 12 : 8), topMat);
  tableTop.position.y = 0.76;
  tableTop.castShadow = true;
  g.add(tableTop);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.26, 0.75, 8), legMat);
  pedestal.position.y = 0.375;
  g.add(pedestal);

  const plateMat = new THREE.MeshStandardMaterial({ color: 0xfff7e6, roughness: 0.35, flatShading: true });
  [-0.2, 0.2].forEach((px) => {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.02, 8), plateMat);
    plate.position.set(px, 0.8, 0);
    g.add(plate);
  });

  const chairMat = new THREE.MeshStandardMaterial({
    color: modern ? 0x264653 : 0x6e4221,
    roughness: 0.72,
    flatShading: true,
  });
  [-0.68, 0.68].forEach((cx, idx) => {
    const chair = new THREE.Group();
    chair.position.set(cx, 0, 0);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.36), chairMat);
    seat.position.y = 0.45;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.36), chairMat);
    back.position.set(cx < 0 ? -0.15 : 0.15, 0.68, 0);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 0.44, 6), legMat);
    base.position.y = 0.22;
    chair.add(seat, back, base);

    const diner = buildSeatedDiner(dinerColors[idx], idx === 0 ? 0xd89c72 : 0xb8764b);
    diner.rotation.y = cx < 0 ? Math.PI / 2 : -Math.PI / 2;
    chair.add(diner);
    g.add(chair);
  });

  return g;
}

function buildWaiterRig(textures: ProceduralTextureSet): NonNullable<VenueEnvironmentRig['waiter']> {
  const root = new THREE.Group();
  root.position.set(-2.4, 0.08, -4.6);

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8f5ee, roughness: 0.7, flatShading: true });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, flatShading: true });
  const bowMat = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.5, flatShading: true });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd49468, roughness: 0.72, flatShading: true });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe6ad38, roughness: 0.25, metalness: 0.85, flatShading: true });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.7),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, depthWrite: false, opacity: 0.5 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const legGeom = new THREE.BoxGeometry(0.13, 0.62, 0.14);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.1, 0.62, 0);
  const ll = new THREE.Mesh(legGeom, vestMat);
  ll.position.y = -0.31;
  leftLeg.add(ll);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.1, 0.62, 0);
  const rl = new THREE.Mesh(legGeom, vestMat);
  rl.position.y = -0.31;
  rightLeg.add(rl);
  root.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.56, 7), vestMat);
  torso.position.y = 0.92;
  root.add(torso);

  const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.16), whiteMat);
  shirtFront.position.set(0, 1.0, 0.08);
  root.add(shirtFront);

  const bowtie = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, 0.04), bowMat);
  bowtie.position.set(0, 1.18, 0.16);
  root.add(bowtie);

  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 1), skinMat);
  head.position.y = 1.42;
  root.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.165, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52),
    vestMat,
  );
  hair.position.set(0, 1.46, -0.01);
  root.add(hair);

  const trayArm = new THREE.Group();
  trayArm.position.set(0.26, 1.12, 0.05);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.35, 0.1), whiteMat);
  arm.position.set(0, 0.08, 0.1);
  arm.rotation.x = -0.9;
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.025, 10), brassMat);
  tray.position.set(0.05, 0.24, 0.26);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), brassMat);
  dome.position.set(0.05, 0.25, 0.26);
  trayArm.add(arm, tray, dome);
  root.add(trayArm);

  return { root, leftLeg, rightLeg, trayArm };
}

function makeArabicShopSignTexture(
  title: string,
  bgHex: string,
  textHex: string,
  borderHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 80);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 70);
  ctx.fillStyle = textHex;
  ctx.font = '900 34px Cairo, Tajawal, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 128, 42);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCairoAlleyBuilding(
  w: number,
  h: number,
  d: number,
  wallHex: number,
  faceDir: 'front' | 'right' | 'left',
  options: {
    sign?: { title: string; bg: string; fg: string; border: string };
    awningHex?: number;
    laundryColors?: number[];
    warmGlow: number;
    flickerOut?: THREE.MeshStandardMaterial[];
  },
): THREE.Group {
  const bGroup = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    color: wallHex,
    roughness: 0.88,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xc29e74,
    roughness: 0.84,
    flatShading: true,
  });
  const shutterMat = new THREE.MeshStandardMaterial({
    color: 0x6b7278,
    roughness: 0.8,
    flatShading: true,
  });
  const woodBalcMat = new THREE.MeshStandardMaterial({
    color: 0x875633,
    roughness: 0.82,
    flatShading: true,
  });
  const warmWinMat = new THREE.MeshStandardMaterial({
    color: 0xffe2a8,
    emissive: 0xffa63b,
    emissiveIntensity: options.warmGlow,
    roughness: 0.3,
  });
  const shopInteriorMat = new THREE.MeshStandardMaterial({
    color: 0xffd27d,
    emissive: 0xff9f2e,
    emissiveIntensity: options.warmGlow * 0.85,
    roughness: 0.35,
  });

  if (options.flickerOut) {
    options.flickerOut.push(warmWinMat, shopInteriorMat);
  }

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h / 2;
  body.receiveShadow = true;
  bGroup.add(body);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.24, d + 0.16), trimMat);
  cornice.position.y = h + 0.08;
  bGroup.add(cornice);

  const facade = new THREE.Group();
  const facadeSpan = faceDir === 'front' ? w : d;
  const facadeHalfDepth = faceDir === 'front' ? d / 2 : w / 2;
  if (faceDir === 'right') facade.rotation.y = Math.PI / 2;
  else if (faceDir === 'left') facade.rotation.y = -Math.PI / 2;
  bGroup.add(facade);

  const shopDoor = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(2.1, facadeSpan * 0.56), 2.15, 0.1),
    shopInteriorMat,
  );
  shopDoor.position.set(0, 1.15, facadeHalfDepth + 0.02);
  facade.add(shopDoor);

  if (options.sign) {
    const tex = makeArabicShopSignTexture(
      options.sign.title,
      options.sign.bg,
      options.sign.fg,
      options.sign.border,
    );
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(2.6, facadeSpan * 0.72), 0.66, 0.12),
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.45,
        emissive: 0xffb347,
        emissiveIntensity: 0.16,
      }),
    );
    signBoard.position.set(0, 2.7, facadeHalfDepth + 0.08);
    facade.add(signBoard);
  }

  if (options.awningHex !== undefined) {
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(2.7, facadeSpan * 0.76), 0.14, 0.82),
      new THREE.MeshStandardMaterial({ color: options.awningHex, roughness: 0.82, flatShading: true }),
    );
    awning.position.set(0, 2.32, facadeHalfDepth + 0.4);
    awning.rotation.x = 0.28;
    facade.add(awning);
  }

  const floors = Math.floor((h - 2.6) / 2.45);
  for (let f = 0; f < floors; f += 1) {
    const fy = 4.1 + f * 2.45;
    const cols = facadeSpan >= 3.6 ? [-1, 1] : [0];
    cols.forEach((col) => {
      const wx = col * (facadeSpan * 0.24);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.12, 0.1), warmWinMat);
      win.position.set(wx, fy, facadeHalfDepth + 0.03);
      facade.add(win);

      const shutterL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.14, 0.13), shutterMat);
      shutterL.position.set(wx - 0.44, fy, facadeHalfDepth + 0.05);
      const shutterR = shutterL.clone();
      shutterR.position.x = wx + 0.44;
      facade.add(shutterL, shutterR);
    });

    if (f % 2 === 0) {
      const balcW = Math.min(2.7, facadeSpan * 0.74);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(balcW, 0.16, 0.62), trimMat);
      slab.position.set(0, fy - 0.62, facadeHalfDepth + 0.31);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(balcW, 0.08, 0.08), woodBalcMat);
      rail.position.set(0, fy - 0.04, facadeHalfDepth + 0.58);
      facade.add(slab, rail);

      for (let p = -3; p <= 3; p += 1) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.58, 0.055), woodBalcMat);
        post.position.set((p / 3) * (balcW * 0.45), fy - 0.33, facadeHalfDepth + 0.58);
        facade.add(post);
      }

      if (f === 0 && options.laundryColors && options.laundryColors.length > 0) {
        options.laundryColors.forEach((hex, li) => {
          const clothW = li === 2 ? 0.62 : 0.44;
          const clothH = li === 2 ? 0.74 : 0.48;
          const cloth = new THREE.Mesh(
            new THREE.BoxGeometry(clothW, clothH, 0.05),
            new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9, flatShading: true }),
          );
          cloth.position.set(
            (li - 1) * 0.62,
            fy - 0.08 - clothH * 0.42,
            facadeHalfDepth + 0.63,
          );
          cloth.rotation.x = 0.06;
          facade.add(cloth);
        });
      }
    }
  }

  return bGroup;
}

interface StreetBackdropLayer {
  parkedTukTuk: TukTukVisualRig;
  drivingTukTuks: DrivingTukTukAgent[];
  pedestrianCrowd: InstancedPedestrianCrowd;
  dustMotes: THREE.Points;
  setGraphicsQuality: (quality: GraphicsQuality) => void;
  setNightFactor: (nightFactor: number) => void;
}

function attachSharedCairoStreetBackdrop(
  group: THREE.Group,
  textures: ProceduralTextureSet,
  warmGlow: number,
  flickerMats: THREE.MeshStandardMaterial[],
  options: { includeNearCafeTable?: boolean; parkedTukTukX?: number; parkedTukTukZ?: number } = {},
): StreetBackdropLayer {
  const proceduralBackdropGroup = new THREE.Group();
  group.add(proceduralBackdropGroup);

  // Warm sandy under-plane well below y=0 so shadows never break past GLB bounds
  const baseShadowFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 52),
    new THREE.MeshStandardMaterial({ color: 0x9b8264, roughness: 0.96 }),
  );
  baseShadowFloor.rotation.x = -Math.PI / 2;
  baseShadowFloor.position.set(0, -0.08, -14);
  baseShadowFloor.receiveShadow = true;
  group.add(baseShadowFloor);

  // Real 3D Egyptian Street Environment GLB (الحارة الشعبية)
  const streetGlbContainer = new THREE.Group();
  group.add(streetGlbContainer);
  const streetGlbMats: THREE.MeshStandardMaterial[] = [];
  let currentNightFactor = 0;

  const applyStreetGlbNightFactor = (nightFactor: number) => {
    const daylightBounce = 0.36 * (1 - nightFactor * 0.94);
    streetGlbMats.forEach((mat) => {
      mat.emissiveIntensity = daylightBounce;
    });
  };

  const attachStreetGlb = (proto: THREE.Group) => {
    while (streetGlbContainer.children.length > 0) {
      streetGlbContainer.remove(streetGlbContainer.children[0]);
    }
    streetGlbMats.length = 0;
    const clone = proto.clone(true);
    clone.traverse((child) => {
      child.userData.sharedAsset = true;
      if (child instanceof THREE.Mesh) {
        child.castShadow = false;
        child.receiveShadow = true;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (m && 'emissiveIntensity' in m) {
            streetGlbMats.push(m as THREE.MeshStandardMaterial);
          }
        });
      }
    });
    applyStreetGlbNightFactor(currentNightFactor);
    streetGlbContainer.add(clone);
    proceduralBackdropGroup.visible = false;
  };

  const cachedStreet = getCachedEgyptianStreetGLB();
  if (cachedStreet) {
    attachStreetGlb(cachedStreet);
  } else {
    loadNormalizedEgyptianStreetGLB().then((proto) => {
      if (proto) {
        attachStreetGlb(proto);
      }
    });
  }

  // Warm sun-baked Cairo sandy asphalt street & curb sidewalks (fallback while GLB loads)
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.streetRoad,
    color: 0xe3cba6,
    roughness: 0.92,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(34, 48), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, -14);
  road.receiveShadow = true;
  proceduralBackdropGroup.add(road);

  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xd6bc96,
    roughness: 0.88,
    flatShading: true,
  });
  const nearSidewalk = new THREE.Mesh(new THREE.BoxGeometry(26, 0.08, 4.4), sidewalkMat);
  nearSidewalk.position.set(0, 0.04, 0.2);
  nearSidewalk.receiveShadow = true;
  const leftSidewalk = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 22), sidewalkMat);
  leftSidewalk.position.set(-4.9, 0.05, -10.5);
  leftSidewalk.receiveShadow = true;
  const rightSidewalk = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 22), sidewalkMat);
  rightSidewalk.position.set(4.9, 0.05, -10.5);
  rightSidewalk.receiveShadow = true;
  proceduralBackdropGroup.add(nearSidewalk, leftSidewalk, rightSidewalk);

  // Flanking Left & Right Cairo Alley Buildings (fallback while GLB loads)
  const leftCornerBuilding = buildCairoAlleyBuilding(4.2, 10.6, 4.4, 0xd8b182, 'front', {
    sign: { title: 'شاي وقهوة البلد', bg: '#f5b82e', fg: '#7c2d12', border: '#9a3412' },
    laundryColors: [0x8b7ea8, 0xd98aa0, 0xc7c268],
    warmGlow,
    flickerOut: flickerMats,
  });
  leftCornerBuilding.position.set(-4.65, 0, -8.8);
  proceduralBackdropGroup.add(leftCornerBuilding);

  const leftNearBuilding = buildCairoAlleyBuilding(3.8, 10.2, 5.2, 0xcda174, 'right', {
    awningHex: 0xb93b25,
    laundryColors: [0x6ca898, 0xe8b058],
    warmGlow,
    flickerOut: flickerMats,
  });
  leftNearBuilding.position.set(-5.7, 0, -4.4);
  proceduralBackdropGroup.add(leftNearBuilding);

  const leftFarBuilding = buildCairoAlleyBuilding(3.8, 11.4, 5.4, 0xdfb98a, 'right', {
    sign: { title: 'بقالة الحارة', bg: '#e8a832', fg: '#5c240c', border: '#7c2d12' },
    warmGlow,
    flickerOut: flickerMats,
  });
  leftFarBuilding.position.set(-5.3, 0, -14.2);
  proceduralBackdropGroup.add(leftFarBuilding);

  const rightNearBuilding = buildCairoAlleyBuilding(3.8, 10.8, 5.2, 0xd4a474, 'left', {
    sign: { title: 'عطارة زمان', bg: '#c93a2b', fg: '#fff3d6', border: '#f5b82e' },
    awningHex: 0xe07a24,
    laundryColors: [0xd47f6a, 0xe2c76b],
    warmGlow,
    flickerOut: flickerMats,
  });
  rightNearBuilding.position.set(5.45, 0, -4.8);
  proceduralBackdropGroup.add(rightNearBuilding);

  const rightMidBuilding = buildCairoAlleyBuilding(4.0, 11.6, 5.4, 0xc68e5e, 'left', {
    sign: { title: 'عصير قصب', bg: '#f4ba38', fg: '#6b220e', border: '#8c2d19' },
    awningHex: 0x1e6b5c,
    warmGlow,
    flickerOut: flickerMats,
  });
  rightMidBuilding.position.set(5.35, 0, -10.5);
  proceduralBackdropGroup.add(rightMidBuilding);

  const rightFarBuilding = buildCairoAlleyBuilding(3.8, 10.2, 5.2, 0xe0b989, 'left', {
    warmGlow,
  });
  rightFarBuilding.position.set(5.2, 0, -16.2);
  proceduralBackdropGroup.add(rightFarBuilding);

  const backAlleyL = buildCairoAlleyBuilding(4.4, 12.2, 3.6, 0xe6c394, 'front', {
    sign: { title: 'فول وفلافل', bg: '#e6b85c', fg: '#6e2c14', border: '#9c4221' },
    warmGlow: 0.65,
    flickerOut: flickerMats,
  });
  backAlleyL.position.set(-2.3, 0, -21.2);
  const backAlleyR = buildCairoAlleyBuilding(4.6, 13.0, 3.6, 0xdfb684, 'front', {
    warmGlow: 0.65,
  });
  backAlleyR.position.set(2.4, 0, -22.2);
  proceduralBackdropGroup.add(backAlleyL, backAlleyR);

  if (options.includeNearCafeTable !== false) {
    const cafeTable = buildDiningTableSet(-3.35, -4.85, false, textures, [0x2b6cb0, 0x8c2d19]);
    cafeTable.scale.setScalar(0.82);
    proceduralBackdropGroup.add(cafeTable);
  }

  // Street Lamps (fallback)
  const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.5, metalness: 0.65, flatShading: true });
  const lampGlobeMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c2,
    emissive: 0xffb84d,
    emissiveIntensity: 1.5,
  });
  flickerMats.push(lampGlobeMat);
  [
    [-3.15, -3.5],
    [3.15, -7.2],
  ].forEach(([lx, lz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 4.4, 6), lampPostMat);
    pole.position.set(lx, 2.2, lz);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.06), lampPostMat);
    arm.position.set(lx + (lx < 0 ? 0.28 : -0.28), 4.25, lz);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), lampGlobeMat);
    globe.position.set(lx + (lx < 0 ? 0.52 : -0.52), 4.1, lz);
    proceduralBackdropGroup.add(pole, arm, globe);
  });

  // 1) Parked Real 3D GLB Tuk-Tuk aligned flush with the street GLB asphalt surface
  const parkedTukTuk = createTukTukRig(0.92);
  parkedTukTuk.root.position.set(
    options.parkedTukTukX ?? -1.68,
    TUKTUK_PARKED_GROUND_Y,
    options.parkedTukTukZ ?? -6.25,
  );
  parkedTukTuk.root.rotation.y = 0.42;
  group.add(parkedTukTuk.root);

  // 2) Two Lightweight Driving GLB Tuk-Tuks moving in opposite lanes flush with the road deck
  const driveRig1 = createTukTukRig(0.88);
  driveRig1.root.position.set(-11.5, TUKTUK_LANE1_GROUND_Y, -7.85);
  driveRig1.root.rotation.y = 0;
  group.add(driveRig1.root);

  const driveRig2 = createTukTukRig(0.86);
  driveRig2.root.position.set(11.5, TUKTUK_LANE2_GROUND_Y, -10.8);
  driveRig2.root.rotation.y = Math.PI;
  group.add(driveRig2.root);

  const drivingTukTuks: DrivingTukTukAgent[] = [
    {
      rig: driveRig1,
      laneZ: -7.85,
      baseY: TUKTUK_LANE1_GROUND_Y,
      dir: 1,
      speed: 2.95,
      waitTimer: 1.6,
      honkedThisPass: false,
      phase: 0.4,
    },
    {
      rig: driveRig2,
      laneZ: -10.8,
      baseY: TUKTUK_LANE2_GROUND_Y,
      dir: -1,
      speed: 2.65,
      waitTimer: 5.2,
      honkedThisPass: false,
      phase: 2.1,
    },
  ];

  // 3) Max 3 Low-Poly Instanced Walking Pedestrians (4 draw calls total, grounded on sidewalk)
  const pedestrianSpecs: Array<[number, number, number, number, 1 | -1, number, number]> = [
    [0x2b6cb0, 0x1e293b, 0xd89c72, -5.95, 1, 0.85, -3.8],
    [0x9b2c2c, 0x3b322c, 0xc78458, -6.85, -1, 0.72, 2.9],
    [0x2f855a, 0x2d3748, 0xe8b68e, -9.1, 1, 0.9, -1.6],
  ];
  const pedestrianCrowd = buildInstancedPedestrianCrowd(pedestrianSpecs);
  group.add(pedestrianCrowd.group);

  // 4) Drifting Golden Sunset Dust Motes (THREE.Points — capped at 48 for mobile 60 FPS)
  const dustCount = 48;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    dustPos[i * 3] = (Math.random() - 0.5) * 9.5;
    dustPos[i * 3 + 1] = 0.7 + Math.random() * 4.4;
    dustPos[i * 3 + 2] = -4.2 - Math.random() * 12.0;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffdf91,
    size: 0.065,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const dustMotes = new THREE.Points(dustGeo, dustMat);
  group.add(dustMotes);

  const setGraphicsQuality = (quality: GraphicsQuality) => {
    const count = quality === 'high' ? dustCount : quality === 'medium' ? 24 : 0;
    dustGeo.setDrawRange(0, count);
    dustMotes.visible = count > 0;
  };

  const setNightFactor = (nightFactor: number) => {
    currentNightFactor = nightFactor;
    applyStreetGlbNightFactor(nightFactor);
    setTukTukHeadlights(parkedTukTuk, nightFactor);
    drivingTukTuks.forEach((agent) => setTukTukHeadlights(agent.rig, nightFactor));
    dustMat.opacity = Math.max(0.14, 0.45 * (1 - nightFactor * 0.55));
    dustMat.color.setHex(nightFactor > 0.5 ? 0xffe49c : 0xffdf91);
  };

  return {
    parkedTukTuk,
    drivingTukTuks,
    pedestrianCrowd,
    dustMotes,
    setGraphicsQuality,
    setNightFactor,
  };
}

function buildStreetVenue(
  tier: 0 | 1,
  textures: ProceduralTextureSet,
  customName: string,
): VenueEnvironmentRig {
  const group = new THREE.Group();
  const flickerMats: THREE.MeshStandardMaterial[] = [];
  const warmGlow = tier === 1 ? 1.15 : 0.78;

  const street = attachSharedCairoStreetBackdrop(group, textures, warmGlow, flickerMats);

  // Overhead Cairo Utility Cables + Swaying Bunting Flags
  const hangingPennants: THREE.Group[] = [];
  const utilityCables: THREE.Mesh[] = [];
  const pennantColors = [0xd9383a, 0xf2b738, 0x2a8c82, 0xe87a38, 0xf7ebd2, 0x3b6ea5];
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x362419 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe49c,
    emissive: 0xffb733,
    emissiveIntensity: 1.75,
  });
  flickerMats.push(bulbMat);

  [
    { y: 4.55, z1: -2.8, z2: -3.6, sag: 0.45 },
    { y: 4.82, z1: -3.5, z2: -2.4, sag: 0.35 },
    { y: 5.15, z1: -5.4, z2: -6.2, sag: 0.52 },
  ].forEach((w) => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-4.2, w.y, w.z1),
      new THREE.Vector3(0, w.y - w.sag, (w.z1 + w.z2) * 0.5),
      new THREE.Vector3(4.2, w.y, w.z2),
    );
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.014, 4, false), wireMat);
    group.add(cable);
    utilityCables.push(cable);
  });

  // For Tier 1 bigger decorated cart, bring the street festive bunting lower into the FPV background vista!
  const rowSpecs =
    tier === 1
      ? [
          { z: -4.2, y: 2.55 },
          { z: -6.6, y: 2.95 },
          { z: -9.4, y: 3.45 },
          { z: -12.4, y: 3.95 },
        ]
      : [
          { z: -4.6, y: 3.45 },
          { z: -7.6, y: 3.9 },
          { z: -11.0, y: 4.3 },
        ];

  rowSpecs.forEach(({ z: zPos, y: yPos }, row) => {
    const rowGroup = new THREE.Group();
    rowGroup.position.set(0, yPos, zPos);

    const cordCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-3.8, 0.24, 0),
      new THREE.Vector3(0, -0.28, 0),
      new THREE.Vector3(3.8, 0.24, 0),
    );
    const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 12, 0.012, 4, false), wireMat);
    rowGroup.add(cord);

    const flagGeom = new THREE.ConeGeometry(0.16, 0.32, 3);
    const bulbG = new THREE.SphereGeometry(0.052, 6, 5);
    const count = 11;
    for (let i = 0; i < count; i += 1) {
      const t = (i + 0.5) / count;
      const pt = cordCurve.getPoint(t);
      const flag = new THREE.Mesh(
        flagGeom,
        new THREE.MeshStandardMaterial({
          color: pennantColors[(i + row * 2) % pennantColors.length],
          roughness: 0.7,
          flatShading: true,
        }),
      );
      flag.position.set(pt.x, pt.y - 0.16, 0);
      flag.rotation.x = Math.PI;
      rowGroup.add(flag);
      if (tier === 1 || i % 2 === 0) {
        const b = new THREE.Mesh(bulbG, bulbMat);
        b.position.set(pt.x, pt.y - 0.02, 0.03);
        rowGroup.add(b);
      }
    }
    group.add(rowGroup);
    hangingPennants.push(rowGroup);
  });

  // Municipal Pickup Truck for Municipality Raid event (Cart Tiers 0 & 1 ONLY)
  const municipalityTruck = buildMunicipalityPickupTruck();
  group.add(municipalityTruck.root);

  void customName;

  return {
    group,
    horizonColor: 0x87ceeb,
    fogDensity: 0.011,
    parkedTukTuk: street.parkedTukTuk,
    parkedTukTukBaseY: TUKTUK_PARKED_GROUND_Y,
    drivingTukTuks: street.drivingTukTuks,
    pedestrianCrowd: street.pedestrianCrowd,
    dustMotes: street.dustMotes,
    flickerMats,
    hangingPennants,
    utilityCables,
    municipalityTruck,
    deliveryRider: null,
    neonSignMat: null,
    updateCustomSignName: () => {},
    setGraphicsQuality: street.setGraphicsQuality,
    setNightFactor: street.setNightFactor,
    waiter: null,
  };
}

function buildCompositeBrassFanoos(
  brassMat: THREE.Material,
  glowMat: THREE.Material,
  chainLen = 0.55,
): THREE.Group {
  const g = new THREE.Group();
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, chainLen, 5), brassMat);
  chain.position.y = chainLen / 2 + 0.22;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.008, 6, 10), brassMat);
  ring.position.y = 0.22;
  const dome = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.17, 6), brassMat);
  dome.position.y = 0.12;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.105, 0.24, 6), glowMat);
  body.position.y = -0.07;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.10, 0.08, 6), brassMat);
  base.position.y = -0.22;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.07, 6), brassMat);
  tip.rotation.x = Math.PI;
  tip.position.y = -0.29;
  g.add(chain, ring, dome, body, base, tip);
  return g;
}

function buildModernBrassPendant(
  brassMat: THREE.Material,
  glowMat: THREE.Material,
  darkSteelMat: THREE.Material,
  cordLen = 0.65,
): THREE.Group {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, cordLen, 6), darkSteelMat);
  stem.position.y = cordLen / 2 + 0.1;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.07, 10), brassMat);
  collar.position.y = 0.1;
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 14, 1, true), brassMat);
  shade.position.y = 0.0;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.082, 9, 7), glowMat);
  bulb.position.y = -0.055;
  g.add(stem, collar, shade, bulb);
  return g;
}

function buildPottedPlant(modern: boolean): THREE.Group {
  const g = new THREE.Group();
  const potMat = modern
    ? new THREE.MeshStandardMaterial({ color: 0x26262a, roughness: 0.45, metalness: 0.2, flatShading: true })
    : new THREE.MeshStandardMaterial({ color: 0xb4532a, roughness: 0.82, flatShading: true });
  const rimMat = modern
    ? new THREE.MeshStandardMaterial({ color: 0xe6ad38, roughness: 0.28, metalness: 0.85, flatShading: true })
    : new THREE.MeshStandardMaterial({ color: 0x9a401d, roughness: 0.8, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d22, roughness: 0.85, flatShading: true });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x1e6b45, roughness: 0.72, flatShading: true });
  const leafLight = new THREE.MeshStandardMaterial({ color: 0x2f8f5b, roughness: 0.68, flatShading: true });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.44, 8), potMat);
  pot.position.y = 0.22;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.23, 0.05, 8), rimMat);
  rim.position.y = 0.44;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.46, 6), trunkMat);
  trunk.position.y = 0.62;
  const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), leafDark);
  crown1.position.set(0, 0.96, 0);
  const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.21, 1), leafLight);
  crown2.position.set(0.11, 1.12, 0.06);
  const crown3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.19, 1), leafLight);
  crown3.position.set(-0.12, 1.06, -0.05);
  g.add(pot, rim, trunk, crown1, crown2, crown3);
  return g;
}

function buildRestaurantVenue(
  tier: 2 | 3,
  textures: ProceduralTextureSet,
  customName: string,
): VenueEnvironmentRig {
  const group = new THREE.Group();
  const isLuxury = tier === 3;
  const flickerMats: THREE.MeshStandardMaterial[] = [];

  // Mount the LIVE Egyptian Cairo street right outside the open storefront!
  const street = attachSharedCairoStreetBackdrop(group, textures, 0.95, flickerMats, {
    includeNearCafeTable: false,
    parkedTukTukX: -1.35,
    parkedTukTukZ: -6.35,
  });

  // Interior architectural envelope spans z = +1.8 (behind chef) to z = -4.85 (WIDE OPEN storefront to Cairo street!)
  const frontZ = -4.85;
  const roomHalfW = isLuxury ? 4.8 : 4.45;
  const openHalfW = isLuxury ? 2.02 : 1.88;

  // 1. Grounded Interior Floor + Street Threshold Sill
  const floorMat = isLuxury
    ? new THREE.MeshStandardMaterial({ color: 0x2a2624, roughness: 0.28, metalness: 0.16 })
    : new THREE.MeshStandardMaterial({ map: textures.tileFloor, color: 0xfff5e4, roughness: 0.72 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(roomHalfW * 2 + 0.4, 0.14, 6.9), floorMat);
  floor.position.set(0, 0.01, -1.45);
  floor.receiveShadow = true;
  group.add(floor);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6ad38,
    roughness: 0.24,
    metalness: 0.86,
    flatShading: true,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffaa33,
    emissiveIntensity: 1.95,
  });
  flickerMats.push(warmGlowMat);

  // Threshold doorstep sill transitioning cleanly from interior tiles to the Cairo sidewalk
  const sillMat = isLuxury
    ? brassMat
    : new THREE.MeshStandardMaterial({ color: 0xd9c2a3, roughness: 0.78, flatShading: true });
  const threshold = new THREE.Mesh(new THREE.BoxGeometry(roomHalfW * 2 + 0.2, 0.04, 0.22), sillMat);
  threshold.position.set(0, 0.085, frontZ);
  group.add(threshold);

  // 2. Ceiling Slab (strictly over the interior so the Cairo sky opens wide outside!)
  const ceilH = isLuxury ? 3.55 : 3.45;
  const ceilMat = new THREE.MeshStandardMaterial({
    color: isLuxury ? 0x1d1917 : 0x5c3920,
    roughness: 0.85,
  });
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(roomHalfW * 2 + 0.6, 0.18, 7.2), ceilMat);
  ceiling.position.set(0, ceilH, -1.45);
  group.add(ceiling);

  // 3. Glowing Custom Arabic Neon Signboard mounted cleanly on the open storefront fascia!
  let currentNeonTex = createCustomNeonSignTexture(customName);
  const neonSignMat = new THREE.MeshStandardMaterial({
    map: currentNeonTex,
    emissiveMap: currentNeonTex,
    emissive: 0xffffff,
    emissiveIntensity: isLuxury ? 1.35 : 1.05,
    roughness: 0.2,
  });

  if (isLuxury) {
    // =========================================================================
    // TIER 3: MODERN CAIRO GRILL LOUNGE (المطعم الحديث) — Panoramic Open Front
    // =========================================================================
    const charcoalWallMat = new THREE.MeshStandardMaterial({
      color: 0x231f1e,
      roughness: 0.58,
      flatShading: true,
    });
    const oakSlatMat = new THREE.MeshStandardMaterial({
      color: 0x9c6538,
      roughness: 0.55,
      flatShading: true,
    });
    const blackSteelMat = new THREE.MeshStandardMaterial({
      color: 0x17181c,
      roughness: 0.34,
      metalness: 0.78,
      flatShading: true,
    });
    const ledCoveMat = new THREE.MeshStandardMaterial({
      color: 0xffe8a3,
      emissive: 0xffb83d,
      emissiveIntensity: 1.8,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeeff,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
    });

    // Brass inlaid geometric floor runners leading out to the open street
    [-openHalfW + 0.22, openHalfW - 0.22].forEach((bx) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 6.2), brassMat);
      strip.position.set(bx, 0.085, -1.65);
      group.add(strip);
    });

    // Architectural side walls with warm oak vertical slat panels & golden cove LED strips
    [-1, 1].forEach((side) => {
      const wx = side * roomHalfW;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.26, ceilH, 7.0), charcoalWallMat);
      wall.position.set(wx, ceilH / 2, -1.45);
      group.add(wall);

      const cove = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 6.5), ledCoveMat);
      cove.position.set(wx - side * 0.16, ceilH - 0.2, -1.55);
      group.add(cove);

      for (let z = -4.2; z <= 0.2; z += 0.36) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.75, 0.13), oakSlatMat);
        slat.position.set(wx - side * 0.16, 1.52, z);
        group.add(slat);
      }
    });

    // Panoramic Open-Front Black-Steel & Oak-Slat Storefront Header (z = -4.85)
    // Leaves y = 0 .. 2.34 completely OPEN across the wide 5.1m central opening straight to the Cairo street!
    const fasciaBeam = new THREE.Mesh(new THREE.BoxGeometry(roomHalfW * 2 + 0.4, 0.84, 0.34), blackSteelMat);
    fasciaBeam.position.set(0, 2.86, frontZ);
    group.add(fasciaBeam);

    // Warm oak-slat accent band across the storefront header
    for (let sx = -4.2; sx <= 4.2; sx += 0.28) {
      if (Math.abs(sx) < 1.38) continue;
      const hSlat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.64, 0.06), oakSlatMat);
      hSlat.position.set(sx, 2.78, frontZ + 0.18);
      group.add(hSlat);
    }

    // Sleek recessed gold trim bar + warm LED light bar under storefront lintel + cantilevered outdoor canopy soffit
    const lintelTrim = new THREE.Mesh(new THREE.BoxGeometry(roomHalfW * 2 + 0.1, 0.055, 0.38), brassMat);
    lintelTrim.position.set(0, 2.41, frontZ);
    const lintelLed = new THREE.Mesh(new THREE.BoxGeometry(openHalfW * 2 - 0.2, 0.028, 0.06), ledCoveMat);
    lintelLed.position.set(0, 2.37, frontZ + 0.14);
    const outerCanopy = new THREE.Mesh(new THREE.BoxGeometry(roomHalfW * 2 + 0.6, 0.14, 1.05), blackSteelMat);
    outerCanopy.position.set(0, 2.76, frontZ - 0.52);
    group.add(lintelTrim, lintelLed, outerCanopy);

    // Sleek black-steel & warm oak-slat storefront columns + crystal-clear flanking glass panels (center wide OPEN!)
    [-1, 1].forEach((side) => {
      const innerCol = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.55, 0.24), blackSteelMat);
      innerCol.position.set(side * openHalfW, 1.28, frontZ);
      const colAccentSlat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.38, 0.06), oakSlatMat);
      colAccentSlat.position.set(side * (openHalfW - 0.04), 1.25, frontZ + 0.13);
      const colLedStrip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 2.32, 0.03), ledCoveMat);
      colLedStrip.position.set(side * (openHalfW - 0.115), 1.25, frontZ + 0.12);
      const outerCol = new THREE.Mesh(new THREE.BoxGeometry(0.24, ceilH, 0.26), blackSteelMat);
      outerCol.position.set(side * (roomHalfW - 0.12), ceilH / 2, frontZ);
      group.add(innerCol, colAccentSlat, colLedStrip, outerCol);

      // Flanking clear glass pane + slim steel transom so even the sides look straight out to the street!
      const glassSpan = roomHalfW - openHalfW - 0.2;
      const glassCenter = side * (openHalfW + glassSpan / 2 + 0.08);
      const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(glassSpan, 2.18), glassMat);
      glassPane.position.set(glassCenter, 1.28, frontZ);
      const kneeWall = new THREE.Mesh(new THREE.BoxGeometry(glassSpan + 0.06, 0.34, 0.2), charcoalWallMat);
      kneeWall.position.set(glassCenter, 0.22, frontZ);
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.18, 0.06), blackSteelMat);
      mullion.position.set(glassCenter, 1.28, frontZ);
      group.add(glassPane, kneeWall, mullion);
    });

    // Backlit Custom Arabic Neon Sign centered cleanly on the storefront header fascia
    const signBack = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.68, 0.08), blackSteelMat);
    signBack.position.set(0, 2.74, frontZ + 0.18);
    const signFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.74, 0.04), brassMat);
    signFrame.position.set(0, 2.74, frontZ + 0.15);
    const neonMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.58, 0.58), neonSignMat);
    neonMesh.position.set(0, 2.74, frontZ + 0.23);
    group.add(signFrame, signBack, neonMesh);

    // Designer Brushed-Brass Pendant Lamps clearly framing both left & right edges on portrait phones!
    [
      [-1.34, -3.75],
      [1.34, -3.75],
      [-2.75, -2.25],
      [2.75, -2.25],
    ].forEach(([px, pz]) => {
      const pendant = buildModernBrassPendant(brassMat, warmGlowMat, blackSteelMat, 1.22);
      pendant.position.set(px, 2.14, pz);
      group.add(pendant);
    });

    // Sculptural fluted charcoal & gold planters flanking the wide open street entrance
    [-1.78, 1.78].forEach((px) => {
      const plant = buildPottedPlant(true);
      plant.scale.setScalar(0.92);
      plant.position.set(px, 0.08, frontZ + 0.36);
      group.add(plant);
    });

    // Upscale Marble & Brass Dining Tables on the left & right flanks (center open!)
    group.add(buildDiningTableSet(-3.35, -3.55, true, textures, [0x2b6cb0, 0xc53030]));
    group.add(buildDiningTableSet(3.35, -3.55, true, textures, [0x2f855a, 0xd69e2e]));
    group.add(buildDiningTableSet(-3.4, -1.95, true, textures, [0x7a3b7c, 0x2c7a7b]));
    group.add(buildDiningTableSet(3.4, -1.95, true, textures, [0xb86614, 0x3b82f6]));
  } else {
    // =========================================================================
    // TIER 2: AUTHENTIC EGYPTIAN BISTRO (المطعم الصغير) — Warm Open-to-Street
    // =========================================================================
    const stuccoWallMat = new THREE.MeshStandardMaterial({
      color: 0xf1e1c6,
      roughness: 0.84,
      flatShading: true,
    });
    const tileDadoMat = new THREE.MeshStandardMaterial({
      map: textures.tileWall,
      color: 0xffffff,
      roughness: 0.55,
    });
    const cedarWoodMat = new THREE.MeshStandardMaterial({
      color: 0x7a4420,
      roughness: 0.72,
      flatShading: true,
    });
    const terracottaMat = new THREE.MeshStandardMaterial({
      color: 0xb54b2c,
      roughness: 0.78,
      flatShading: true,
    });
    const awningStripeMat = new THREE.MeshStandardMaterial({
      map: textures.khayamiyaBanner,
      color: 0xffffff,
      roughness: 0.75,
      side: THREE.DoubleSide,
      flatShading: true,
    });

    // Warm Stucco Side Walls with Egyptian Glazed Ceramic Dado Tiles & Carved Wood Chair Rail
    [-1, 1].forEach((side) => {
      const wx = side * roomHalfW;
      const upperWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, ceilH, 7.0), stuccoWallMat);
      upperWall.position.set(wx, ceilH / 2, -1.45);
      const dado = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 6.7), tileDadoMat);
      dado.position.set(wx - side * 0.14, 0.7, -1.5);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 6.75), cedarWoodMat);
      rail.position.set(wx - side * 0.15, 1.34, -1.5);
      group.add(upperWall, dado, rail);

      // Warm wall sconce lantern on each side wall
      const sconce = buildCompositeBrassFanoos(brassMat, warmGlowMat, 0.15);
      sconce.scale.setScalar(0.75);
      sconce.position.set(wx - side * 0.34, 2.05, -2.6);
      group.add(sconce);
    });

    // Warm Cedar Ceiling Rafters across interior
    [-1.4, -3.1].forEach((bz) => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(roomHalfW * 2, 0.2, 0.24), cedarWoodMat);
      beam.position.set(0, ceilH - 0.18, bz);
      group.add(beam);
    });

    // Wide Open Egyptian Storefront Archway (z = -4.85) — 4.3m wide completely OPEN to the Cairo street!
    const headerWall = new THREE.Mesh(new THREE.BoxGeometry(roomHalfW * 2 + 0.4, 0.92, 0.36), stuccoWallMat);
    headerWall.position.set(0, 2.94, frontZ);
    const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(roomHalfW * 2 + 0.4, 0.18, 0.42), cedarWoodMat);
    headerBeam.position.set(0, 2.44, frontZ);
    group.add(headerWall, headerBeam);

    // Rolled-up vintage shop shutter valance + striped exterior Egyptian awning jutting over the street!
    const exteriorAwning = new THREE.Mesh(new THREE.BoxGeometry(openHalfW * 2 + 1.4, 0.09, 1.15), awningStripeMat);
    exteriorAwning.position.set(0, 2.48, frontZ - 0.62);
    exteriorAwning.rotation.x = 0.24;
    group.add(exteriorAwning);

    // Flanking Terracotta & Ceramic Tile Pilasters + Stepped Wooden Mashrabiya Corner Arch Brackets
    [-1, 1].forEach((side) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.55, 0.42), stuccoWallMat);
      pillar.position.set(side * (openHalfW + 0.18), 1.3, frontZ);
      const pillarTileBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.12, 0.46), tileDadoMat);
      pillarTileBase.position.set(side * (openHalfW + 0.18), 0.62, frontZ);
      const capital = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.52), terracottaMat);
      capital.position.set(side * (openHalfW + 0.18), 2.38, frontZ);

      // Decorative stepped wooden corner arch bracket framing the open view
      const bracket1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.22), cedarWoodMat);
      bracket1.position.set(side * (openHalfW - 0.18), 2.28, frontZ);
      const bracket2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.22), cedarWoodMat);
      bracket2.position.set(side * (openHalfW - 0.08), 2.1, frontZ);

      // Low tiled window wall + open side window looking onto the street on the far left/right
      const wingSpan = roomHalfW - openHalfW - 0.4;
      const wingCenter = side * (openHalfW + 0.36 + wingSpan / 2);
      const wingLowWall = new THREE.Mesh(new THREE.BoxGeometry(wingSpan, 1.05, 0.28), tileDadoMat);
      wingLowWall.position.set(wingCenter, 0.58, frontZ);
      const wingSill = new THREE.Mesh(new THREE.BoxGeometry(wingSpan + 0.06, 0.08, 0.34), cedarWoodMat);
      wingSill.position.set(wingCenter, 1.12, frontZ);

      group.add(pillar, pillarTileBase, capital, bracket1, bracket2, wingLowWall, wingSill);
    });

    // Glowing Custom Arabic Neon Sign framed in carved cedar wood right over the open storefront!
    const signFrame = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.72, 0.09), cedarWoodMat);
    signFrame.position.set(0, 2.74, frontZ + 0.17);
    const neonMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.48, 0.58), neonSignMat);
    neonMesh.position.set(0, 2.74, frontZ + 0.23);
    group.add(signFrame, neonMesh);

    // Ornate Multi-Part Hanging Brass Egyptian Fanoos Lanterns framing the left & right portrait edges!
    [
      [-1.36, -3.85],
      [1.36, -3.85],
    ].forEach(([lx, lz]) => {
      const fanoos = buildCompositeBrassFanoos(brassMat, warmGlowMat, 1.15);
      fanoos.position.set(lx, 2.08, lz);
      group.add(fanoos);
    });

    // Warm terracotta herb pots flanking the open doorway
    [-1.68, 1.68].forEach((px) => {
      const pot = buildPottedPlant(false);
      pot.scale.setScalar(0.84);
      pot.position.set(px, 0.08, frontZ + 0.34);
      group.add(pot);
    });

    // Cozy Wooden Bistro Tables on the left & right flanks (keeping central street vista 100% clear!)
    group.add(buildDiningTableSet(-3.1, -3.3, false, textures, [0x2b6cb0, 0xc53030]));
    group.add(buildDiningTableSet(3.1, -3.3, false, textures, [0x2f855a, 0xd69e2e]));
  }

  // Restaurant Delivery Rider on Scooter parked right outside the open storefront (Tier 2 & 3 ONLY)
  const deliveryRider = buildDeliveryRider();
  deliveryRider.root.position.set(2.05, 0.06, -5.65);
  group.add(deliveryRider.root);

  const waiter = isLuxury ? buildWaiterRig(textures) : null;
  if (waiter) {
    waiter.root.position.set(-2.35, 0.08, -3.2);
    group.add(waiter.root);
  }

  const updateCustomSignName = (name: string) => {
    const nextTex = createCustomNeonSignTexture(name);
    neonSignMat.map = nextTex;
    neonSignMat.emissiveMap = nextTex;
    neonSignMat.needsUpdate = true;
    currentNeonTex.dispose();
    currentNeonTex = nextTex;
  };

  return {
    group,
    horizonColor: 0x87ceeb,
    fogDensity: 0.011,
    parkedTukTuk: street.parkedTukTuk,
    parkedTukTukBaseY: TUKTUK_PARKED_GROUND_Y,
    drivingTukTuks: street.drivingTukTuks,
    pedestrianCrowd: street.pedestrianCrowd,
    dustMotes: street.dustMotes,
    flickerMats,
    hangingPennants: [],
    utilityCables: [],
    municipalityTruck: null,
    deliveryRider,
    neonSignMat,
    updateCustomSignName,
    setGraphicsQuality: street.setGraphicsQuality,
    setNightFactor: street.setNightFactor,
    waiter,
  };
}

export function buildVenueEnvironment(
  tier: VenueTier,
  textures: ProceduralTextureSet,
  customName = 'كبدة المعلم',
): VenueEnvironmentRig {
  if (tier === 0 || tier === 1) {
    return buildStreetVenue(tier, textures, customName);
  }
  return buildRestaurantVenue(tier, textures, customName);
}
