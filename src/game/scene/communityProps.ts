import * as THREE from 'three';

export interface AzizaStickRig {
  group: THREE.Group;
  glowMat: THREE.MeshStandardMaterial;
}

export interface RatingSignboardRig {
  group: THREE.Group;
  hitbox: THREE.Mesh;
  updateRating: (rating: number) => void;
  dispose: () => void;
}

export interface RivalCartRig {
  root: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  signMesh: THREE.Mesh;
}

export interface TaxCollectorAdamRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  clipboardArm: THREE.Group;
  leftArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  hitbox: THREE.Mesh;
}

export interface StrayDogRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  legs: THREE.Mesh[];
  collar: THREE.Mesh;
  hitbox: THREE.Mesh;
}

export interface SilentHustlerRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

/**
 * Low-poly Egyptian wooden stick "عزيزة" resting beside the cart counter.
 */
export function buildAzizaStickModel(): AzizaStickRig {
  const group = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a21,
    roughness: 0.72,
    metalness: 0.05,
    flatShading: true,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.85,
    metalness: 0.04,
    flatShading: true,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.3,
    metalness: 0.75,
    flatShading: true,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.25,
    roughness: 0.4,
    metalness: 0.35,
    flatShading: true,
  });

  // Wooden stick leaning slightly upright beside the gas cylinder & Pyrosol on the lower shelf
  const stickHolder = new THREE.Group();
  stickHolder.rotation.z = -0.24;
  stickHolder.rotation.x = -0.18;
  stickHolder.position.set(0, 0.145, 0);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.013, 0.30, 7), woodMat);
  const handleGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.014, 0.09, 7), gripMat);
  handleGrip.position.y = -0.10;
  const brassBand = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.018, 7), brassMat);
  brassBand.position.y = -0.05;
  const topKnob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 7, 5), glowMat);
  topKnob.position.y = 0.152;

  stickHolder.add(shaft, handleGrip, brassBand, topKnob);
  group.add(stickHolder);

  return { group, glowMat };
}

/**
 * Thrown spinning "عزيزة" stick projectile launched at dine-and-dash runners.
 */
export function buildThrownAzizaMesh(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x854d1e,
    roughness: 0.65,
    flatShading: true,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.8,
    flatShading: true,
  });
  const tipMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.7,
    roughness: 0.3,
    flatShading: true,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 0.46, 7), woodMat);
  shaft.rotation.z = Math.PI / 2;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.02, 0.14, 7), gripMat);
  grip.rotation.z = Math.PI / 2;
  grip.position.x = -0.15;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.029, 7, 5), tipMat);
  tip.position.x = 0.23;
  g.add(shaft, grip, tip);
  g.visible = false;
  return g;
}

/**
 * Live Star Rating Signboard mounted on the cart canopy/side (Farida's feature).
 */
export function buildRatingSignboardRig(
  initialRating: number,
  position: THREE.Vector3,
): RatingSignboardRig {
  const group = new THREE.Group();
  group.position.copy(position);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  let lastRendered = -1;
  const updateRating = (rating: number) => {
    const rounded = Math.max(1, Math.min(5, Math.round(rating * 10) / 10));
    if (rounded === lastRendered || !ctx) return;
    lastRendered = rounded;

    ctx.fillStyle = '#1b1107';
    ctx.fillRect(0, 0, 256, 128);

    ctx.strokeStyle = rounded >= 4.0 ? '#f59e0b' : rounded >= 3.0 ? '#fbbf24' : '#ef4444';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 116);

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 26px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('تقييم العربية', 128, 36);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px Cairo, sans-serif';
    ctx.fillText(`⭐ ${rounded.toFixed(1)}`, 128, 86);

    tex.needsUpdate = true;
  };
  updateRating(initialRating);

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x3b2312,
    roughness: 0.72,
    metalness: 0.15,
    flatShading: true,
  });
  const boardMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0x452b06,
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.17, 0.025), frameMat);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.145), boardMat);
  face.position.z = 0.014;
  group.add(frame, face);

  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.22, 0.14),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.copy(position);
  hitbox.userData.station = 'rating_board';

  return {
    group,
    hitbox,
    updateRating,
    dispose: () => {
      tex.dispose();
    },
  };
}

/**
 * Low-poly Rival Kebda Cart across the street (Farida's feature).
 */
export function buildRivalCartRig(): RivalCartRig {
  const root = new THREE.Group();
  root.position.set(2.05, 0, -6.1);
  root.rotation.y = -0.32;
  root.visible = false;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.55,
    metalness: 0.28,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.5,
    flatShading: true,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.32,
    metalness: 0.72,
    flatShading: true,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.85,
    flatShading: true,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.2,
    roughness: 0.3,
  });

  // Cart base hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.82, 0.78), bodyMat);
  hull.position.y = 0.56;
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.07, 0.86), steelMat);
  counterTop.position.y = 0.99;
  const frontStripe = new THREE.Mesh(new THREE.BoxGeometry(1.57, 0.14, 0.8), trimMat);
  frontStripe.position.y = 0.72;
  root.add(hull, counterTop, frontStripe);

  // Wheels grounded flush at y=0
  [-0.56, 0.56].forEach((wx) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 8), wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.18, 0.36);
    root.add(wheel);
  });

  // 4 Canopy posts + red/white striped roof
  [
    [-0.72, -0.34],
    [0.72, -0.34],
    [-0.72, 0.34],
    [0.72, 0.34],
  ].forEach(([px, pz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.12, 6), steelMat);
    pole.position.set(px, 1.56, pz);
    root.add(pole);
  });
  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.12, 1.02), trimMat);
  awning.position.y = 2.15;
  root.add(awning);

  // Canvas price-cut banner ("أرخص كبدة -20%!")
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 88);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 34px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('كبدة أرخص!', 128, 48);
  }
  const signTex = new THREE.CanvasTexture(canvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.42),
    new THREE.MeshBasicMaterial({ map: signTex }),
  );
  signMesh.position.set(0, 1.98, 0.53);
  root.add(signMesh);

  // Rival vendor silhouette behind cart
  const vendorShirt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.25), bodyMat);
  vendorShirt.position.set(0, 1.24, -0.22);
  const vendorHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 0.25, 0.25),
    new THREE.MeshStandardMaterial({ color: 0xdca57c, roughness: 0.7, flatShading: true }),
  );
  vendorHead.position.set(0, 1.66, -0.22);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 5), beaconMat);
  beacon.position.set(0, 2.3, 0);
  root.add(vendorShirt, vendorHead, beacon);

  return { root, beaconMat, signMesh };
}

/**
 * Low-poly Tax Collector "آدم" wearing glasses & holding a clipboard (Adam Ayman's feature).
 */
export function buildTaxCollectorAdamRig(): TaxCollectorAdamRig {
  const root = new THREE.Group();
  root.position.set(-1.16, 0, -1.52);
  root.rotation.y = 0.42;
  root.visible = false;

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe3b189, roughness: 0.68, flatShading: true });
  const suitMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, flatShading: true });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72, flatShading: true });
  const tieMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55, flatShading: true });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, flatShading: true });
  const glassesMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.25, metalness: 0.7 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.15, metalness: 0.4 });
  const boardMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.78, flatShading: true });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.9 });

  const body = new THREE.Group();
  body.position.y = 0.08;
  root.add(body);

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.11, 0.74, 0);
  const lLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.74, 0.18), pantsMat);
  lLegMesh.position.y = -0.37;
  leftLeg.add(lLegMesh);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.11, 0.74, 0);
  const rLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.74, 0.18), pantsMat);
  rLegMesh.position.y = -0.37;
  rightLeg.add(rLegMesh);
  body.add(leftLeg, rightLeg);

  // Suit Torso + Shirt + Red Tie
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.26), suitMat);
  torso.position.y = 1.05;
  const shirtV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.27), shirtMat);
  shirtV.position.set(0, 1.18, 0.01);
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.3, 0.285), tieMat);
  tie.position.set(0, 1.14, 0.012);
  body.add(torso, shirtV, tie);

  // Head + Hair + Glasses
  const head = new THREE.Group();
  head.position.set(0, 1.52, 0);
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.3), skinMat);
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.32), pantsMat);
  hair.position.set(0, 0.14, -0.01);
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.075, 0.03), glassesMat);
  frameL.position.set(-0.075, 0.02, 0.155);
  const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.075, 0.03), glassesMat);
  frameR.position.set(0.075, 0.02, 0.155);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.03), glassesMat);
  bridge.position.set(0, 0.025, 0.155);
  const lensL = new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.052), lensMat);
  lensL.position.set(-0.075, 0.02, 0.172);
  const lensR = new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.052), lensMat);
  lensR.position.set(0.075, 0.02, 0.172);
  head.add(headMesh, hair, frameL, frameR, bridge, lensL, lensR);
  body.add(head);

  // Left arm
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.29, 1.3, 0);
  const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.5, 0.14), suitMat);
  lArmMesh.position.y = -0.22;
  leftArm.add(lArmMesh);
  body.add(leftArm);

  // Right arm holding Tax Clipboard
  const clipboardArm = new THREE.Group();
  clipboardArm.position.set(0.29, 1.3, 0);
  clipboardArm.rotation.x = -0.95;
  const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.46, 0.14), suitMat);
  rArmMesh.position.y = -0.2;
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.025), boardMat);
  board.position.set(-0.04, -0.44, 0.09);
  board.rotation.x = 0.7;
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.24), paperMat);
  paper.position.set(-0.04, -0.43, 0.11);
  paper.rotation.x = 0.7;
  clipboardArm.add(rArmMesh, board, paper);
  body.add(clipboardArm);

  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 1.75, 0.65),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.set(0, 0.92, 0);
  hitbox.userData.station = 'tax_adam';
  root.add(hitbox);

  return { root, body, head, clipboardArm, leftArm, leftLeg, rightLeg, hitbox };
}

/**
 * Cute low-poly Egyptian Baladi Stray Dog (Adam Ayman's feature).
 */
export function buildStrayDogRig(): StrayDogRig {
  const root = new THREE.Group();
  root.visible = false;

  const furMat = new THREE.MeshStandardMaterial({ color: 0xc99253, roughness: 0.88, flatShading: true });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xe6c391, roughness: 0.9, flatShading: true });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.4 });
  const earMat = new THREE.MeshStandardMaterial({ color: 0x8f5d2b, roughness: 0.85, flatShading: true });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 0.45,
    roughness: 0.45,
  });

  const body = new THREE.Group();
  root.add(body);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.48), furMat);
  torso.position.y = 0.34;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.24), bellyMat);
  chest.position.set(0, 0.3, 0.14);
  body.add(torso, chest);

  // Friendly collar (hidden until fed!)
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.022, 6, 10), collarMat);
  collar.position.set(0, 0.43, 0.22);
  collar.rotation.x = Math.PI * 0.4;
  collar.visible = false;
  body.add(collar);

  // Head + snout + nose + floppy ears
  const head = new THREE.Group();
  head.position.set(0, 0.5, 0.27);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.2), furMat);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.14), bellyMat);
  snout.position.set(0, -0.025, 0.13);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.03), noseMat);
  nose.position.set(0, 0.0, 0.2);
  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.07), earMat);
  earL.position.set(-0.11, 0.05, -0.02);
  earL.rotation.z = 0.25;
  const earR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.07), earMat);
  earR.position.set(0.11, 0.05, -0.02);
  earR.rotation.z = -0.25;
  head.add(skull, snout, nose, earL, earR);
  body.add(head);

  // Articulated wagging tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.42, -0.24);
  const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.032, 0.24, 6), earMat);
  tailMesh.position.set(0, 0.09, -0.06);
  tailMesh.rotation.x = -0.65;
  tail.add(tailMesh);
  body.add(tail);

  // 4 grounded legs (touch y=0)
  const legGeom = new THREE.BoxGeometry(0.065, 0.24, 0.075);
  const legs: THREE.Mesh[] = [];
  [
    [-0.08, 0.12, 0.16],
    [0.08, 0.12, 0.16],
    [-0.08, 0.12, -0.16],
    [0.08, 0.12, -0.16],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(legGeom, furMat);
    leg.position.set(lx, ly, lz);
    body.add(leg);
    legs.push(leg);
  });

  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.72, 0.78),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.set(0, 0.36, 0.04);
  hitbox.userData.station = 'stray_dog';
  root.add(hitbox);

  return { root, body, head, tail, legs, collar, hitbox };
}

/**
 * Lively low-poly Silent Street Hustler (المنادي الأخرس / مجنون الحارة) — Soska's feature.
 * Strictly zero text/speech bubbles: pure exaggerated waving, jumping, and gesturing!
 */
export function buildSilentHustlerRig(): SilentHustlerRig {
  const root = new THREE.Group();
  root.position.set(1.42, 0, -2.18);
  root.rotation.y = -0.58;
  root.visible = false;

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xdfa67b, roughness: 0.65, flatShading: true });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.72, flatShading: true });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.75, flatShading: true });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.85, flatShading: true });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6, flatShading: true });

  const body = new THREE.Group();
  body.position.y = 0.08;
  root.add(body);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.11, 0.72, 0);
  const lLegM = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.72, 0.16), pantsMat);
  lLegM.position.y = -0.36;
  leftLeg.add(lLegM);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.11, 0.72, 0);
  const rLegM = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.72, 0.16), pantsMat);
  rLegM.position.y = -0.36;
  rightLeg.add(rLegM);
  body.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.24), shirtMat);
  torso.position.y = 1.02;
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.44, 0.26), vestMat);
  vest.position.y = 1.04;
  body.add(torso, vest);

  const head = new THREE.Group();
  head.position.set(0, 1.48, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.28), skinMat);
  const headband = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.3), bandMat);
  headband.position.y = 0.09;
  head.add(skull, headband);
  body.add(head);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.28, 1.28, 0);
  const lArmM = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.12), shirtMat);
  lArmM.position.y = -0.22;
  leftArm.add(lArmM);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.28, 1.28, 0);
  const rArmM = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.12), shirtMat);
  rArmM.position.y = -0.22;
  rightArm.add(rArmM);

  body.add(leftArm, rightArm);

  return { root, body, head, leftArm, rightArm, leftLeg, rightLeg };
}
