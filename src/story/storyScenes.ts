import * as THREE from 'three';
import { buildCustomerMesh, CustomerRig } from '../game/scene/meshes';
import { CustomerAppearance, CustomerType } from '../game/types';
import { acquireStoryTextureLibrary, StoryTextureLibrary } from './storyTextures';
import { AABB, InteractivePoint, StorySpeakerId } from './storyTypes';

export interface StoryBuiltScene {
  root: THREE.Group;
  colliders: AABB[];
  bounds: AABB;
  interactables: InteractivePoint[];
  tapTargets: THREE.Object3D[];
  spawn: { x: number; z: number; yaw: number; pitch: number };
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

/**
 * Recursively disposes geometries, materials, and non-shared textures under an Object3D
 * while safely preserving cached GLB prototypes (`userData.sharedAsset`) and shared texture libraries.
 */
export function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (obj.userData?.sharedAsset) return;
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => materials.add(m));
    } else if (mat) {
      materials.add(mat);
    }
  });

  materials.forEach((mat) => {
    const record = mat as unknown as Record<string, unknown>;
    for (const key of ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'emissiveMap']) {
      const tex = record[key];
      if (tex instanceof THREE.Texture && !tex.userData?.sharedLibrary) {
        textures.add(tex);
      }
    }
    mat.dispose();
  });

  textures.forEach((t) => t.dispose());
  geometries.forEach((g) => g.dispose());
}

/** Creates crisp tiled Egyptian floor CanvasTexture (zero external image files). */
export function createTiledFloorTexture(
  tileHex = '#e6d5bc',
  groutHex = '#bfa88a',
  accentHex = '#d8c2a3',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = tileHex;
    ctx.fillRect(0, 0, 256, 256);

    const step = 64;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        if ((x / step + y / step) % 2 === 0) {
          ctx.fillStyle = accentHex;
          ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
        }
        ctx.strokeStyle = groutHex;
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, step, step);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

/** Creates an Arabic shop/street signboard CanvasTexture cleanly offline with guaranteed auto-fit padding. */
export function createArabicSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  textHex: string,
  borderHex = '#e6b35a',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  const paint = () => {
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, bgHex);
    grad.addColorStop(1, '#1a0c05');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, W - 28, H - 28);

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Enforce >= 12% padding on BOTH left and right edges (maxTextWidth = 76% of canvas width)
    const maxTextWidth = W * 0.76;

    const fitFontSize = (text: string, weight: number, maxPx: number, minPx: number): number => {
      let size = maxPx;
      while (size > minPx) {
        ctx.font = `${weight} ${size}px 'Cairo', sans-serif`;
        if (ctx.measureText(text).width <= maxTextWidth) {
          return size;
        }
        size -= 2;
      }
      return minPx;
    };

    const titleSize = fitFontSize(title, 900, subtitle ? 46 : 54, 18);
    ctx.shadowColor = 'rgba(0,0,0,0.68)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = textHex;
    ctx.font = `900 ${titleSize}px 'Cairo', sans-serif`;
    ctx.fillText(title, W / 2, subtitle ? H * 0.39 : H * 0.52, maxTextWidth);

    if (subtitle) {
      const subSize = fitFontSize(subtitle, 700, 24, 13);
      ctx.shadowBlur = 3;
      ctx.fillStyle = borderHex;
      ctx.font = `700 ${subSize}px 'Cairo', sans-serif`;
      ctx.fillText(subtitle, W / 2, H * 0.75, maxTextWidth);
    }
  };

  paint();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    void document.fonts.ready.then(() => {
      paint();
      tex.needsUpdate = true;
    });
  }
  return tex;
}

export interface LowPolyCharOptions {
  role: StorySpeakerId | 'pedestrian' | 'shopkeeper';
  shirtColor?: number;
  pantsColor?: number;
  skinColor?: number;
  pointing?: boolean;
  clapping?: boolean;
  variantIndex?: number;
  textures?: StoryTextureLibrary;
}

const PEDESTRIAN_PRESETS: readonly Partial<CustomerAppearance>[] = [
  {
    outfitStyle: 'shirt',
    headwear: 'none',
    hairStyle: 'short_dark',
    facialHair: 'mustache',
    hasKeffiyeh: false,
    hasGlasses: false,
    shirtColor: 0x2563eb,
    pantsColor: 0x2a2f3a,
    accentColor: 0x1e40af,
    skinTone: 0xdca175,
  },
  {
    outfitStyle: 'jacket',
    headwear: 'cap',
    hairStyle: 'short_dark',
    facialHair: 'dark_beard',
    hasKeffiyeh: false,
    hasGlasses: false,
    shirtColor: 0x15803d,
    pantsColor: 0x293241,
    accentColor: 0x166534,
    skinTone: 0xc98c63,
  },
  {
    outfitStyle: 'galabeya',
    headwear: 'taqiya',
    hairStyle: 'gray_temple',
    facialHair: 'white_beard',
    hasKeffiyeh: true,
    hasGlasses: true,
    shirtColor: 0x6b7280,
    pantsColor: 0x374151,
    accentColor: 0xd6c3a5,
    skinTone: 0xd89c70,
  },
  {
    outfitStyle: 'galabeya',
    headwear: 'hijab',
    hairStyle: 'short_dark',
    facialHair: 'none',
    hasKeffiyeh: false,
    hasGlasses: false,
    shirtColor: 0x9333ea,
    pantsColor: 0x4c1d95,
    accentColor: 0xd8b4fe,
    skinTone: 0xe6b692,
  },
  {
    outfitStyle: 'jacket',
    headwear: 'none',
    hairStyle: 'short_dark',
    facialHair: 'mustache',
    hasKeffiyeh: true,
    hasGlasses: false,
    shirtColor: 0xb45309,
    pantsColor: 0x334155,
    accentColor: 0xf59e0b,
    skinTone: 0xd1946a,
  },
  {
    outfitStyle: 'shirt',
    headwear: 'hijab',
    hairStyle: 'short_dark',
    facialHair: 'none',
    hasKeffiyeh: false,
    hasGlasses: false,
    shirtColor: 0x0f766e,
    pantsColor: 0x1e293b,
    accentColor: 0x99f6e4,
    skinTone: 0xe8bc9a,
  },
  {
    outfitStyle: 'shirt',
    headwear: 'cap',
    hairStyle: 'short_dark',
    facialHair: 'none',
    hasKeffiyeh: false,
    hasGlasses: true,
    shirtColor: 0xc2410c,
    pantsColor: 0x1f2937,
    accentColor: 0x9a3412,
    skinTone: 0xd99e74,
  },
  {
    outfitStyle: 'galabeya',
    headwear: 'none',
    hairStyle: 'gray_temple',
    facialHair: 'mustache',
    hasKeffiyeh: true,
    hasGlasses: false,
    shirtColor: 0x475569,
    pantsColor: 0x1e293b,
    accentColor: 0xcbd5e1,
    skinTone: 0xc58860,
  },
];

function buildAppearanceForRole(options: LowPolyCharOptions): {
  appearance: CustomerAppearance;
  customerType: CustomerType;
} {
  const role = options.role;

  if (role === 'uncle_ahmed') {
    return {
      customerType: 'normal',
      appearance: {
        skinTone: options.skinColor ?? 0xe4b28a,
        shirtColor: options.shirtColor ?? 0xf3e8d6,
        pantsColor: options.pantsColor ?? 0x4e3b2d,
        accentColor: 0xd6c09e,
        outfitStyle: 'shirt',
        headwear: 'taqiya',
        hairStyle: 'gray_temple',
        facialHair: 'white_beard',
        hasKeffiyeh: false,
        hasGlasses: false,
      },
    };
  }

  if (role === 'landlord') {
    // Hagg Hanafy: dark charcoal galabeya, draped keffiyeh scarf, furrowed angry brows, mustache!
    return {
      customerType: 'picky',
      appearance: {
        skinTone: options.skinColor ?? 0xd3946a,
        shirtColor: options.shirtColor ?? 0x3b3530,
        pantsColor: options.pantsColor ?? 0x262220,
        accentColor: 0xb8a382,
        outfitStyle: 'galabeya',
        headwear: 'none',
        hairStyle: 'short_dark',
        facialHair: 'mustache',
        hasKeffiyeh: true,
        hasGlasses: false,
      },
    };
  }

  if (role === 'benefactor') {
    // Karim (Benefactor): warm friendly open olive-brown jacket, cream shirt, blue jeans
    return {
      customerType: 'normal',
      appearance: {
        skinTone: options.skinColor ?? 0xd99c72,
        shirtColor: options.shirtColor ?? 0x6f5a42,
        pantsColor: options.pantsColor ?? 0x2f435a,
        accentColor: 0xf1ece2,
        outfitStyle: 'jacket',
        headwear: 'none',
        hairStyle: 'short_dark',
        facialHair: 'none',
        hasKeffiyeh: false,
        hasGlasses: false,
      },
    };
  }

  if (role === 'salma') {
    return {
      customerType: 'normal',
      appearance: {
        skinTone: options.skinColor ?? 0xf0c4a0,
        shirtColor: options.shirtColor ?? 0x9d174d,
        pantsColor: options.pantsColor ?? 0x581c3a,
        accentColor: 0xf9a8d4,
        outfitStyle: 'galabeya',
        headwear: 'hijab',
        hairStyle: 'short_dark',
        facialHair: 'none',
        hasKeffiyeh: false,
        hasGlasses: false,
      },
    };
  }

  if (role === 'abu_anas') {
    return {
      customerType: 'picky',
      appearance: {
        skinTone: options.skinColor ?? 0xc88a60,
        shirtColor: options.shirtColor ?? 0x7f1d1d,
        pantsColor: options.pantsColor ?? 0x1e293b,
        accentColor: 0xf59e0b,
        outfitStyle: 'jacket',
        headwear: 'none',
        hairStyle: 'short_dark',
        facialHair: 'dark_beard',
        hasKeffiyeh: false,
        hasGlasses: true,
      },
    };
  }

  if (role === 'shopkeeper') {
    return {
      customerType: 'normal',
      appearance: {
        skinTone: options.skinColor ?? 0xdca175,
        shirtColor: options.shirtColor ?? 0x1d4ed8,
        pantsColor: options.pantsColor ?? 0x283244,
        accentColor: 0xfde68a,
        outfitStyle: 'shirt',
        headwear: 'taqiya',
        hairStyle: 'short_dark',
        facialHair: 'mustache',
        hasKeffiyeh: false,
        hasGlasses: false,
      },
    };
  }

  const preset =
    PEDESTRIAN_PRESETS[Math.abs(options.variantIndex ?? 0) % PEDESTRIAN_PRESETS.length];
  return {
    customerType: 'normal',
    appearance: {
      skinTone: options.skinColor ?? preset.skinTone ?? 0xdca175,
      shirtColor: options.shirtColor ?? preset.shirtColor ?? 0x2563eb,
      pantsColor: options.pantsColor ?? preset.pantsColor ?? 0x2a2d34,
      accentColor: preset.accentColor ?? 0xe2e8f0,
      outfitStyle: preset.outfitStyle ?? 'shirt',
      headwear: preset.headwear ?? 'none',
      hairStyle: preset.hairStyle ?? 'short_dark',
      facialHair: preset.facialHair ?? 'none',
      hasKeffiyeh: preset.hasKeffiyeh ?? false,
      hasGlasses: preset.hasGlasses ?? false,
    },
  };
}

/**
 * Reuses Classic Mode's exact high-craft `buildCustomerMesh` generator for ALL Story Mode characters
 * (rounded Icosahedron head, sclera/iris eyes, brows, nose, mustache/beard, Keffiyeh, cap/taqiya/hijab,
 * articulated swinging arms & legs) grounded cleanly at y = 0.
 */
export function createLowPolyCharacter(options: LowPolyCharOptions): THREE.Group {
  const lib = options.textures ?? acquireStoryTextureLibrary(4);
  const ownedLib = !options.textures;
  const { appearance, customerType } = buildAppearanceForRole(options);
  const rig: CustomerRig = buildCustomerMesh(appearance, lib.classic, customerType);

  // Ground flush on y = 0 (Classic Mode uses y = 0.08 curb offset)
  rig.body.position.y = 0;
  // Remove Classic Mode's station hitbox so Story Mode manages its own interact/raycast hitboxes cleanly
  rig.root.remove(rig.hitbox);
  rig.hitbox.geometry.dispose();
  (rig.hitbox.material as THREE.Material).dispose();

  // Ground contact shadow plane slightly above y = 0
  rig.root.children.forEach((child) => {
    if (child instanceof THREE.Mesh && child.rotation.x < -1) {
      child.position.y = 0.015;
    }
  });

  // Expose named articulated limbs & head for walking/clapping/pointing & head-tracking animations
  rig.head.name = 'headGroup';
  rig.leftLeg.name = 'leftLeg';
  rig.rightLeg.name = 'rightLeg';
  rig.leftArm.name = 'leftArm';
  rig.rightArm.name = 'rightArm';

  // Uncle Ahmed iconic butcher apron (مريلة المعلم)
  if (options.role === 'uncle_ahmed') {
    const apronMat = new THREE.MeshStandardMaterial({
      color: 0xd8c3a2,
      roughness: 0.88,
      flatShading: true,
    });
    const apronFront = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.05), apronMat);
    apronFront.position.set(0, 0.84, 0.175);
    const apronStrapL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.04), apronMat);
    apronStrapL.position.set(-0.11, 1.18, 0.16);
    const apronStrapR = apronStrapL.clone();
    apronStrapR.position.x = 0.11;
    rig.body.add(apronFront, apronStrapL, apronStrapR);
  }

  // Expressive poses for cutscenes
  if (options.pointing) {
    rig.rightArm.rotation.z = 1.25;
    rig.rightArm.rotation.x = -0.32;
  } else if (options.clapping) {
    rig.leftArm.rotation.x = -1.05;
    rig.leftArm.rotation.z = -0.4;
    rig.rightArm.rotation.x = -1.05;
    rig.rightArm.rotation.z = 0.4;
  }

  rig.root.userData.characterRig = rig;
  if (ownedLib) {
    rig.root.userData.releaseLib = () => lib.dispose();
  }
  return rig.root;
}

export type CharacterAnimMode =
  | 'idle'
  | 'angry_rant'
  | 'warm_talk'
  | 'clapping_cheer'
  | 'walk_in';

/**
 * Reusable Expressive 3D Cutscene & NPC Animator.
 * Smoothly animates articulated head, arms, legs, and posture bounce without any per-frame allocations.
 */
export function animateCharacterRig(
  charGroup: THREE.Object3D,
  mode: CharacterAnimMode,
  elapsed: number,
  phaseOffset = 0,
  baseY = 0,
): void {
  const head = charGroup.getObjectByName('headGroup');
  const leftArm = charGroup.getObjectByName('leftArm');
  const rightArm = charGroup.getObjectByName('rightArm');
  const leftLeg = charGroup.getObjectByName('leftLeg');
  const rightLeg = charGroup.getObjectByName('rightLeg');
  const t = elapsed + phaseOffset;

  if (mode === 'angry_rant') {
    charGroup.position.y = baseY + Math.abs(Math.sin(t * 7.2)) * 0.042;
    if (head) {
      head.rotation.y = Math.sin(t * 8.5) * 0.22;
      head.rotation.x = Math.sin(t * 6.0) * 0.08 - 0.04;
    }
    if (rightArm) {
      // Aggressive Egyptian pointing / scolding finger jab
      rightArm.rotation.x = -1.25 + Math.sin(t * 9.5) * 0.34;
      rightArm.rotation.z = 0.28 + Math.cos(t * 4.8) * 0.14;
    }
    if (leftArm) {
      leftArm.rotation.x = -0.38 + Math.sin(t * 5.4) * 0.18;
      leftArm.rotation.z = -0.22;
    }
    if (leftLeg) leftLeg.rotation.x = Math.sin(t * 3.6) * 0.05;
    if (rightLeg) rightLeg.rotation.x = -Math.sin(t * 3.6) * 0.05;
    return;
  }

  if (mode === 'warm_talk') {
    charGroup.position.y = baseY + Math.abs(Math.sin(t * 3.2)) * 0.024;
    if (head) {
      head.rotation.x = Math.sin(t * 4.6) * 0.11;
      head.rotation.y = Math.sin(t * 2.1) * 0.14;
    }
    if (rightArm) {
      // Warm inviting wave / hand gesture
      rightArm.rotation.x = -0.78 + Math.sin(t * 5.2) * 0.28;
      rightArm.rotation.z = 0.34 + Math.sin(t * 3.1) * 0.16;
    }
    if (leftArm) {
      leftArm.rotation.x = -0.35 + Math.cos(t * 3.8) * 0.15;
      leftArm.rotation.z = -0.14;
    }
    if (leftLeg) leftLeg.rotation.x = 0;
    if (rightLeg) rightLeg.rotation.x = 0;
    return;
  }

  if (mode === 'clapping_cheer') {
    const clap = Math.abs(Math.sin(t * 8.4));
    charGroup.position.y = baseY + Math.abs(Math.sin(t * 5.2)) * 0.065;
    if (head) {
      head.rotation.x = -0.06 + Math.sin(t * 5.2) * 0.1;
      head.rotation.y = Math.sin(t * 2.4) * 0.12;
    }
    if (leftArm) {
      leftArm.rotation.x = -1.12;
      leftArm.rotation.z = -0.18 - clap * 0.34;
    }
    if (rightArm) {
      rightArm.rotation.x = -1.12;
      rightArm.rotation.z = 0.18 + clap * 0.34;
    }
    if (leftLeg) leftLeg.rotation.x = Math.sin(t * 5.2) * 0.08;
    if (rightLeg) rightLeg.rotation.x = -Math.sin(t * 5.2) * 0.08;
    return;
  }

  if (mode === 'walk_in') {
    const stride = Math.sin(t * 9.5);
    charGroup.position.y = baseY + Math.abs(stride) * 0.045;
    if (head) {
      head.rotation.x = 0;
      head.rotation.y = Math.sin(t * 3.0) * 0.06;
    }
    if (leftLeg) leftLeg.rotation.x = stride * 0.55;
    if (rightLeg) rightLeg.rotation.x = -stride * 0.55;
    if (leftArm) {
      leftArm.rotation.x = -stride * 0.45;
      leftArm.rotation.z = -0.06;
    }
    if (rightArm) {
      rightArm.rotation.x = stride * 0.45;
      rightArm.rotation.z = 0.06;
    }
    return;
  }

  // Gentle natural idle breathing & slight curious look
  charGroup.position.y = baseY + Math.abs(Math.sin(t * 2.1)) * 0.016;
  if (head) {
    head.rotation.x = Math.sin(t * 1.4) * 0.035;
    head.rotation.y = Math.sin(t * 0.9) * 0.08;
  }
  if (leftArm) {
    leftArm.rotation.x = Math.sin(t * 1.6) * 0.04;
    leftArm.rotation.z = -0.06;
  }
  if (rightArm) {
    rightArm.rotation.x = -Math.sin(t * 1.6) * 0.04;
    rightArm.rotation.z = 0.06;
  }
  if (leftLeg) leftLeg.rotation.x = 0;
  if (rightLeg) rightLeg.rotation.x = 0;
}

export interface ApartmentInteractiveState {
  frontDoorOpen: boolean;
  wardrobeOpen: boolean;
  clothesCollected: boolean;
  fridgeOpen: boolean;
  foodCollected: boolean;
  landlordVisible: boolean;
  doorKnocking?: boolean;
  landlordSpeaking?: boolean;
  hideMarkers?: boolean;
}

export interface ApartmentBuiltScene extends StoryBuiltScene {
  landlordNpc: THREE.Group;
  setApartmentState: (st: ApartmentInteractiveState) => void;
}

/**
 * Chapter 1: Egyptian Apartment Interior with physically CLOSED hinged wooden front door,
 * hinged 2-door wardrobe revealing 3D folded clothes + backpack inside, hinged white fridge
 * with interior light + 3D food items on shelves, and angry Landlord (الحاج حنفي).
 */
export function buildApartmentScene(): ApartmentBuiltScene {
  const lib = acquireStoryTextureLibrary(4);
  const root = new THREE.Group();
  const colliders: AABB[] = [];
  const tapTargets: THREE.Object3D[] = [];
  const addTapHitbox = (id: string, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.set(x, y, z);
    hit.userData.landmarkPointId = id;
    root.add(hit);
    tapTargets.push(hit);
  };

  const roomW = 6.8;
  const roomD = 7.4;
  const roomH = 3.2;

  const floorTex = createTiledFloorTexture('#eddac0', '#c8b08e', '#e3cca8');
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.82 });
  const wallMat = new THREE.MeshStandardMaterial({
    map: lib.plasterInterior,
    color: 0xf7e6ca,
    roughness: 0.9,
  });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0xf2e3c8, roughness: 0.92 });
  const woodDarkMat = new THREE.MeshStandardMaterial({
    map: lib.woodGrain,
    color: 0xa67852,
    roughness: 0.76,
  });
  const woodMidMat = new THREE.MeshStandardMaterial({
    map: lib.woodGrain,
    color: 0xd8aa7e,
    roughness: 0.72,
  });
  const woodInteriorMat = new THREE.MeshStandardMaterial({
    map: lib.woodGrain,
    color: 0x7a5134,
    roughness: 0.86,
  });
  const fridgeMat = new THREE.MeshStandardMaterial({
    color: 0xf6f8fa,
    roughness: 0.28,
    metalness: 0.14,
  });
  const fridgeInteriorMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2fa,
    roughness: 0.45,
  });
  const shelfGlassMat = new THREE.MeshStandardMaterial({
    color: 0xcbe7f7,
    roughness: 0.18,
    transparent: true,
    opacity: 0.78,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6b35a,
    roughness: 0.3,
    metalness: 0.78,
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.25,
    metalness: 0.75,
  });

  // Floor & Ceiling
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = roomH;
  root.add(ceiling);

  // Walls
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW, roomH, 0.2), wallMat);
  backWall.position.set(0, roomH / 2, roomD / 2);
  root.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, roomH, roomD), wallMat);
  leftWall.position.set(-roomW / 2, roomH / 2, 0);
  root.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, roomH, roomD), wallMat);
  rightWall.position.set(roomW / 2, roomH / 2, 0);
  root.add(rightWall);

  const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(2.7, roomH, 0.2), wallMat);
  frontLeft.position.set(-2.05, roomH / 2, -roomD / 2);
  root.add(frontLeft);

  const frontRight = new THREE.Mesh(new THREE.BoxGeometry(2.7, roomH, 0.2), wallMat);
  frontRight.position.set(2.05, roomH / 2, -roomD / 2);
  root.add(frontRight);

  const frontLintel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 0.22), wallMat);
  frontLintel.position.set(0, 2.78, -roomD / 2);
  root.add(frontLintel);

  // Door Frame & HINGED Front Wooden Door (STARTS PHYSICALLY CLOSED: rotation.y = 0!)
  const jambGeo = new THREE.BoxGeometry(0.12, 2.38, 0.26);
  const jambL = new THREE.Mesh(jambGeo, woodDarkMat);
  jambL.position.set(-0.7, 1.19, -roomD / 2);
  root.add(jambL);
  const jambR = new THREE.Mesh(jambGeo, woodDarkMat);
  jambR.position.set(0.7, 1.19, -roomD / 2);
  root.add(jambR);

  // Pivot right on the left hinge edge (-0.64, 0, -roomD / 2 + 0.04)
  const frontDoorPivot = new THREE.Group();
  frontDoorPivot.position.set(-0.64, 0, -roomD / 2 + 0.04);
  frontDoorPivot.rotation.y = 0; // CLOSED at startup!

  const doorLeaf = new THREE.Group();
  doorLeaf.position.set(0.64, 1.16, 0);
  const doorMain = new THREE.Mesh(new THREE.BoxGeometry(1.28, 2.32, 0.08), woodMidMat);
  const panelTop = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.78, 0.1), woodDarkMat);
  panelTop.position.set(0, 0.54, 0);
  const panelBot = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.82, 0.1), woodDarkMat);
  panelBot.position.set(0, -0.48, 0);
  const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.16), brassMat);
  doorHandle.position.set(0.47, -0.04, 0);
  doorLeaf.add(doorMain, panelTop, panelBot, doorHandle);
  frontDoorPivot.add(doorLeaf);
  root.add(frontDoorPivot);

  // Textured Sunlit Cairo Alley Backdrop visible once door swings open
  const outsideGround = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 12),
    new THREE.MeshBasicMaterial({ map: lib.sidewalkTiles }),
  );
  outsideGround.rotation.x = -Math.PI / 2;
  outsideGround.position.set(0, -0.02, -roomD / 2 - 5.5);
  root.add(outsideGround);

  const outsideBldg1 = new THREE.Mesh(
    new THREE.BoxGeometry(6, 7.5, 3),
    new THREE.MeshBasicMaterial({ map: lib.facades[0] }),
  );
  outsideBldg1.position.set(0, 3.75, -roomD / 2 - 9.5);
  root.add(outsideBldg1);

  const outsideBldgL = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 6.8, 8),
    new THREE.MeshBasicMaterial({ map: lib.facades[1] }),
  );
  outsideBldgL.position.set(-3.2, 3.4, -roomD / 2 - 4.5);
  root.add(outsideBldgL);

  const outsideBldgR = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 6.8, 8),
    new THREE.MeshBasicMaterial({ map: lib.facades[3] }),
  );
  outsideBldgR.position.set(3.2, 3.4, -roomD / 2 - 4.5);
  root.add(outsideBldgR);

  // =========================================================================
  // INTERACTIVE HOLLOW WARDROBE (الدولاب) — ZERO Z-FIGHTING + CRAFTED 3D CLOTHES
  // =========================================================================
  const wardrobeGroup = new THREE.Group();
  wardrobeGroup.position.set(-2.25, 0, -2.95);

  // Hollow cabinet walls with strict non-overlapping bounds (inner X ∈ [-0.61, +0.61], back front-face Z = -0.28)
  const wBack = new THREE.Mesh(new THREE.BoxGeometry(1.24, 2.16, 0.06), woodInteriorMat);
  wBack.position.set(0, 1.16, -0.31);
  const wLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.24, 0.72), woodDarkMat);
  wLeft.position.set(-0.65, 1.12, 0);
  const wRight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.24, 0.72), woodDarkMat);
  wRight.position.set(0.65, 1.12, 0);
  const wBottom = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.1, 0.7), woodDarkMat);
  wBottom.position.set(0, 0.05, 0);
  const wTop = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 0.78), woodDarkMat);
  wTop.position.set(0, 2.26, 0);

  // Interior shelves cleanly offset ±0.02m away from back & side walls to eliminate all Z-fighting
  const wShelf1 = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.045, 0.56), woodInteriorMat);
  wShelf1.position.set(0, 0.72, 0.02);
  const wShelf2 = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.045, 0.56), woodInteriorMat);
  wShelf2.position.set(0, 1.32, 0.02);

  // Metallic horizontal hanging rod (ماسورة تعليق) with end sockets near the top
  const rodMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.85 });
  const hangRod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.18, 10), rodMat);
  hangRod.rotation.z = Math.PI / 2;
  hangRod.position.set(0, 2.04, 0.02);
  const rodBracketL = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.025, 8), handleMat);
  rodBracketL.rotation.z = Math.PI / 2;
  rodBracketL.position.set(-0.59, 2.04, 0.02);
  const rodBracketR = rodBracketL.clone();
  rodBracketR.position.x = 0.59;
  wardrobeGroup.add(wBack, wLeft, wRight, wBottom, wTop, wShelf1, wShelf2, hangRod, rodBracketL, rodBracketR);

  // Crafted Low-Poly 3D Clothes & Detailed Canvas Backpack sitting cleanly INSIDE wardrobe!
  const clothesInsideGroup = new THREE.Group();
  const hangerWireMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.8 });

  const buildHangingGarment = (opts: {
    x: number;
    color: number;
    accentColor: number;
    isHoodie: boolean;
    yawOffset: number;
  }): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(opts.x, 2.04, 0.02);
    g.rotation.y = opts.yawOffset;

    // Curved hanger hook wrapping over rod + triangular wire hanger shoulders
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 10, Math.PI * 1.2), hangerWireMat);
    hook.position.set(0, 0.0, 0);
    hook.rotation.z = -0.3;
    const hStem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.055, 6), hangerWireMat);
    hStem.position.set(0, -0.045, 0);
    const hShoulderL = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.16, 6), hangerWireMat);
    hShoulderL.position.set(-0.072, -0.088, 0);
    hShoulderL.rotation.z = 1.24;
    const hShoulderR = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.16, 6), hangerWireMat);
    hShoulderR.position.set(0.072, -0.088, 0);
    hShoulderR.rotation.z = -1.24;
    g.add(hook, hStem, hShoulderL, hShoulderR);

    const clothMat = new THREE.MeshStandardMaterial({
      color: opts.color,
      roughness: 0.86,
      flatShading: true,
    });
    const trimClothMat = new THREE.MeshStandardMaterial({
      color: opts.accentColor,
      roughness: 0.84,
      flatShading: true,
    });

    // Sculpted draped torso (slightly tapered low-poly silhouette, facing slightly sideways on the rod)
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.132, 0.42, 8), clothMat);
    torso.scale.set(1.28, 1.0, 0.48);
    torso.position.set(0, -0.31, 0);
    g.add(torso);

    // Rounded shoulders & collar / hood
    const shoulderBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.21, 4, 8), clothMat);
    shoulderBar.rotation.z = Math.PI / 2;
    shoulderBar.scale.set(1, 1, 0.85);
    shoulderBar.position.set(0, -0.115, 0);
    g.add(shoulderBar);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.016, 6, 10), trimClothMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -0.082, 0.005);
    g.add(collar);

    // Left & Right hanging sleeves angled gently downward
    const sleeveGeo = new THREE.CapsuleGeometry(0.036, 0.22, 4, 8);
    const sleeveL = new THREE.Mesh(sleeveGeo, clothMat);
    sleeveL.position.set(-0.155, -0.25, 0.008);
    sleeveL.rotation.z = -0.16;
    const sleeveR = new THREE.Mesh(sleeveGeo, clothMat);
    sleeveR.position.set(0.155, -0.25, -0.008);
    sleeveR.rotation.z = 0.16;
    g.add(sleeveL, sleeveR);

    if (opts.isHoodie) {
      // Hoodie front kangaroo pocket & hood fold behind collar
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.095, 0.035), trimClothMat);
      pocket.position.set(0, -0.41, 0.055);
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.068, 7, 6), clothMat);
      hood.scale.set(1.1, 0.72, 0.9);
      hood.position.set(0, -0.105, -0.045);
      g.add(pocket, hood);
    } else {
      // Crisp shirt placket stripe & small chest pocket
      const placket = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.16, 0.014), trimClothMat);
      placket.position.set(0, -0.19, 0.064);
      const chestPocket = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.055, 0.014), trimClothMat);
      chestPocket.position.set(0.062, -0.21, 0.062);
      g.add(placket, chestPocket);
    }

    return g;
  };

  // 3 recognizable hanging garments suspended from the top hanging rod
  clothesInsideGroup.add(
    buildHangingGarment({ x: -0.34, color: 0x1d4ed8, accentColor: 0x93c5fd, isHoodie: true, yawOffset: 0.32 }),
    buildHangingGarment({ x: 0.0, color: 0xb91c1c, accentColor: 0xfef3c7, isHoodie: false, yawOffset: 0.22 }),
    buildHangingGarment({ x: 0.34, color: 0x3f6212, accentColor: 0xd9f99d, isHoodie: false, yawOffset: -0.24 }),
  );

  // Neatly folded cloth layer helper (rounded folded front crease + crisp thickness)
  const buildFoldedGarment = (w: number, h: number, d: number, color: number, stripeHex?: number): THREE.Group => {
    const fg = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.88, flatShading: true });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d - h), mat);
    body.position.z = -h * 0.5;
    const frontFold = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.5, h * 0.5, w, 8), mat);
    frontFold.rotation.z = Math.PI / 2;
    frontFold.position.z = (d - h) * 0.5 - h * 0.5;
    fg.add(body, frontFold);
    if (stripeHex !== undefined) {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.98, h * 0.32, d * 0.35),
        new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.86 }),
      );
      band.position.set(0, h * 0.36, 0.02);
      fg.add(band);
    }
    return fg;
  };

  // Middle Shelf (top surface y = 1.342): Left stack of folded denim jeans + Right stack of folded shirts
  const jeans1 = buildFoldedGarment(0.36, 0.068, 0.32, 0x1e3a5f, 0xd97706);
  jeans1.position.set(-0.28, 1.378, 0.04);
  const jeans2 = buildFoldedGarment(0.34, 0.064, 0.3, 0x334155);
  jeans2.position.set(-0.27, 1.445, 0.05);
  jeans2.rotation.y = 0.06;
  const teeTop = buildFoldedGarment(0.31, 0.052, 0.28, 0xf3e8d2, 0x0284c7);
  teeTop.position.set(-0.28, 1.504, 0.04);
  teeTop.rotation.y = -0.05;

  const shirtFold1 = buildFoldedGarment(0.35, 0.058, 0.3, 0x0f766e);
  shirtFold1.position.set(0.26, 1.372, 0.05);
  const shirtFold2 = buildFoldedGarment(0.33, 0.054, 0.28, 0xea580c);
  shirtFold2.position.set(0.25, 1.428, 0.06);
  shirtFold2.rotation.y = -0.07;
  const shirtFold3 = buildFoldedGarment(0.3, 0.048, 0.26, 0xfef3c7);
  shirtFold3.position.set(0.27, 1.479, 0.05);
  shirtFold3.rotation.y = 0.05;

  // Lower Shelf (top surface y = 0.742): Detailed 3D Canvas Backpack (شنطة ظهر) + rolled sweatshirt
  const backpackGroup = new THREE.Group();
  backpackGroup.position.set(0.24, 0.745, 0.05);
  backpackGroup.rotation.y = -0.18;
  const canvasMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.84, flatShading: true });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72, flatShading: true });
  const zipMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.8 });

  const bpBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.2), canvasMat);
  bpBase.position.y = 0.16;
  // Rounded domed backpack top
  const bpDome = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.34, 10), canvasMat);
  bpDome.rotation.z = Math.PI / 2;
  bpDome.position.y = 0.32;
  // Tan leather bottom reinforcement & top carry handle
  const bpBottomTrim = new THREE.Mesh(new THREE.BoxGeometry(0.346, 0.055, 0.208), leatherMat);
  bpBottomTrim.position.y = 0.028;
  const bpHandle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.011, 6, 10, Math.PI), leatherMat);
  bpHandle.position.set(0, 0.415, 0);
  // Front zipper pocket + shiny brass zipper strip & pull tab
  const bpFrontPocket = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.17, 0.07), leatherMat);
  bpFrontPocket.position.set(0, 0.13, 0.125);
  const bpZipper = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.014, 0.014), zipMat);
  bpZipper.position.set(0, 0.185, 0.16);
  const bpZipPull = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.036, 0.014), zipMat);
  bpZipPull.position.set(0.06, 0.168, 0.165);
  // Side straps & mesh bottle sleeve
  const strapGeo = new THREE.CapsuleGeometry(0.022, 0.24, 4, 6);
  const strapL = new THREE.Mesh(strapGeo, leatherMat);
  strapL.position.set(-0.182, 0.2, -0.02);
  strapL.rotation.z = 0.14;
  const strapR = new THREE.Mesh(strapGeo, leatherMat);
  strapR.position.set(0.182, 0.2, -0.02);
  strapR.rotation.z = -0.14;
  const sidePatch = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.11, 0.11),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, flatShading: true }),
  );
  sidePatch.position.set(-0.175, 0.1, 0.02);
  backpackGroup.add(bpBase, bpDome, bpBottomTrim, bpHandle, bpFrontPocket, bpZipper, bpZipPull, strapL, strapR, sidePatch);

  // Rolled travel sweatshirt + folded scarf on lower shelf left
  const rolledSweater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.34, 10),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.88, flatShading: true }),
  );
  rolledSweater.rotation.z = Math.PI / 2;
  rolledSweater.position.set(-0.28, 0.82, 0.06);
  const foldedScarf = buildFoldedGarment(0.36, 0.055, 0.28, 0xd6c7b2, 0x991b1b);
  foldedScarf.position.set(-0.28, 0.772, -0.12);

  clothesInsideGroup.add(
    jeans1,
    jeans2,
    teeTop,
    shirtFold1,
    shirtFold2,
    shirtFold3,
    backpackGroup,
    rolledSweater,
    foldedScarf,
  );
  wardrobeGroup.add(clothesInsideGroup);

  // Two REAL Hinged Wardrobe Doors (pivots on outer left & right front edges; front molding cleanly proud with ZERO Z-fighting!)
  const wardrobeLeftPivot = new THREE.Group();
  wardrobeLeftPivot.position.set(-0.62, 1.14, 0.365);
  const wDoorL = new THREE.Mesh(new THREE.BoxGeometry(0.605, 2.08, 0.048), woodMidMat);
  wDoorL.position.set(0.3025, 0, 0);
  const wDoorLTrim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.82, 0.016), woodDarkMat);
  wDoorLTrim.position.set(0.3025, 0, 0.032);
  const wKnobL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), brassMat);
  wKnobL.position.set(0.54, 0.02, 0.056);
  wardrobeLeftPivot.add(wDoorL, wDoorLTrim, wKnobL);
  wardrobeGroup.add(wardrobeLeftPivot);

  const wardrobeRightPivot = new THREE.Group();
  wardrobeRightPivot.position.set(0.62, 1.14, 0.365);
  const wDoorR = new THREE.Mesh(new THREE.BoxGeometry(0.605, 2.08, 0.048), woodMidMat);
  wDoorR.position.set(-0.3025, 0, 0);
  const wDoorRTrim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.82, 0.016), woodDarkMat);
  wDoorRTrim.position.set(-0.3025, 0, 0.032);
  const wKnobR = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), brassMat);
  wKnobR.position.set(-0.54, 0.02, 0.056);
  wardrobeRightPivot.add(wDoorR, wDoorRTrim, wKnobR);
  wardrobeGroup.add(wardrobeRightPivot);

  const topCardboardBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.34, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xc29b6c, roughness: 0.9 }),
  );
  topCardboardBox.position.set(0.15, 2.48, 0);
  wardrobeGroup.add(topCardboardBox);
  root.add(wardrobeGroup);
  colliders.push({ minX: -2.96, maxX: -1.52, minZ: -3.4, maxZ: -2.52, label: 'wardrobe' });

  // =========================================================================
  // INTERACTIVE HOLLOW FRIDGE (التلاجة) WITH HINGED DOOR, LIGHT & REAL EGYPTIAN FOOD
  // =========================================================================
  const fridgeGroup = new THREE.Group();
  fridgeGroup.position.set(1.75, 0, -2.95);

  // Upper freezer section (closed white cabinet)
  const freezerBox = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.54, 0.74), fridgeMat);
  freezerBox.position.set(0, 1.41, 0);
  const freezerHandle = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.2, 4, 8), handleMat);
  freezerHandle.position.set(-0.32, 1.38, 0.4);
  fridgeGroup.add(freezerBox, freezerHandle);

  // Lower main fridge cavity with non-overlapping inner walls & offset translucent glass shelves
  const fBack = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.04, 0.06), fridgeInteriorMat);
  fBack.position.set(0, 0.6, -0.32);
  const fLeft = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.12, 0.72), fridgeMat);
  fLeft.position.set(-0.395, 0.56, 0);
  const fRight = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.12, 0.72), fridgeMat);
  fRight.position.set(0.395, 0.56, 0);
  const fBot = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.09, 0.7), fridgeMat);
  fBot.position.set(0, 0.045, 0);
  const fShelf1 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.024, 0.54), shelfGlassMat);
  fShelf1.position.set(0, 0.44, 0.01);
  const fShelf2 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.024, 0.54), shelfGlassMat);
  fShelf2.position.set(0, 0.8, 0.01);
  fridgeGroup.add(fBack, fLeft, fRight, fBot, fShelf1, fShelf2);

  // Warm interior fridge glow strip (zero extra PointLight shader cost!)
  const fridgeGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff7d6 });
  const fridgeGlowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.06), fridgeGlowMat);
  fridgeGlowStrip.position.set(0, 1.07, -0.08);
  fridgeGlowStrip.visible = false;
  fridgeGroup.add(fridgeGlowStrip);
  const fridgeInteriorLight = {
    set intensity(val: number) {
      fridgeGlowStrip.visible = val > 0.1;
    },
    get intensity(): number {
      return fridgeGlowStrip.visible ? 1.5 : 0;
    },
  };

  // Recognizable Low-Poly Egyptian Fridge Food sitting cleanly on glass shelves!
  const foodInsideGroup = new THREE.Group();

  // 1. Pitched Gable-Top Milk / Juice Carton (Top Shelf Left, y = 0.812)
  const milkGroup = new THREE.Group();
  milkGroup.position.set(-0.19, 0.812, 0.04);
  milkGroup.rotation.y = 0.22;
  const cartonWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const cartonBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42 });
  const cartonBody = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.19, 0.105), cartonWhiteMat);
  cartonBody.position.y = 0.095;
  const cartonLabel = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.082, 0.108), cartonBlueMat);
  cartonLabel.position.y = 0.105;
  // Gable pitched roof prism + top sealed crimp fin
  const cartonRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.074, 0.058, 4), cartonBlueMat);
  cartonRoof.rotation.y = Math.PI / 4;
  cartonRoof.position.y = 0.219;
  const cartonFin = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.018, 0.014), cartonWhiteMat);
  cartonFin.position.y = 0.252;
  milkGroup.add(cartonBody, cartonLabel, cartonRoof, cartonFin);

  // 2. Tapered Translucent Blue Water Bottle with Cap (Top Shelf Right, y = 0.812)
  const waterGroup = new THREE.Group();
  waterGroup.position.set(0.17, 0.812, 0.05);
  const bottleGlassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.16,
    metalness: 0.08,
    transparent: true,
    opacity: 0.72,
  });
  const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.165, 10), bottleGlassMat);
  bottleBody.position.y = 0.082;
  const bottleShoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.044, 0.052, 10), bottleGlassMat);
  bottleShoulder.position.y = 0.19;
  const bottleLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0465, 0.0465, 0.055, 10),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.5 }),
  );
  bottleLabel.position.y = 0.088;
  const bottleCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.026, 8),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35 }),
  );
  bottleCap.position.y = 0.228;
  waterGroup.add(bottleBody, bottleShoulder, bottleLabel, bottleCap);

  // 3. Ceramic Plate with Baladi Sandwich & Romy Cheese Wedge (Middle Shelf Left, y = 0.452)
  const plateGroup = new THREE.Group();
  plateGroup.position.set(-0.13, 0.452, 0.06);
  const plateDish = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.11, 0.022, 14),
    new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.28 }),
  );
  plateDish.position.y = 0.011;
  // Half-moon folded Baladi sandwich
  const baladiHalf = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.038, 12, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xd9a05b, roughness: 0.85, flatShading: true }),
  );
  baladiHalf.position.set(-0.02, 0.042, 0.01);
  baladiHalf.rotation.y = 0.35;
  const sandwichPeek = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.018, 0.024),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 }),
  );
  sandwichPeek.position.set(-0.02, 0.042, 0.012);
  sandwichPeek.rotation.y = 0.35;
  // Golden triangular Romy Cheese Wedge beside the sandwich
  const cheeseWedge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.042, 3),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.62, flatShading: true }),
  );
  cheeseWedge.position.set(0.065, 0.044, -0.02);
  cheeseWedge.rotation.y = -0.6;
  plateGroup.add(plateDish, baladiHalf, sandwichPeek, cheeseWedge);

  // 4. Small Egyptian Yogurt / White Cheese Tub (Middle Shelf Right, y = 0.452)
  const yogurtGroup = new THREE.Group();
  yogurtGroup.position.set(0.21, 0.452, 0.05);
  const tubBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.044, 0.095, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }),
  );
  tubBody.position.y = 0.048;
  const tubStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.051, 0.032, 10),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 }),
  );
  tubStripe.position.y = 0.052;
  const tubLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.062, 0.012, 10),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.3 }),
  );
  tubLid.position.y = 0.098;
  yogurtGroup.add(tubBody, tubStripe, tubLid);

  // 5. Ceramic Bowl Overflowing with Red Tomatoes & Bright Oranges (Bottom Shelf, y = 0.092)
  const fruitBowlGroup = new THREE.Group();
  fruitBowlGroup.position.set(-0.02, 0.092, 0.04);
  const bowlMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.125, 0.095, 12),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55, flatShading: true }),
  );
  bowlMesh.position.y = 0.048;
  fruitBowlGroup.add(bowlMesh);

  const tomatoMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.48 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 });
  const produceSpots: [number, number, number, boolean][] = [
    [-0.075, 0.11, 0.04, true],
    [0.068, 0.11, 0.05, true],
    [-0.01, 0.12, -0.06, true],
    [0.015, 0.145, 0.01, true],
    [-0.08, 0.108, -0.045, false],
    [0.085, 0.108, -0.035, false],
  ];
  for (const [px, py, pz, isTomato] of produceSpots) {
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), isTomato ? tomatoMat : orangeMat);
    fruit.scale.set(1.06, 0.88, 1.06);
    fruit.position.set(px, py, pz);
    fruitBowlGroup.add(fruit);
    if (isTomato) {
      const stem = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.018, 4), stemMat);
      stem.position.set(px, py + 0.042, pz);
      fruitBowlGroup.add(stem);
    }
  }

  foodInsideGroup.add(milkGroup, waterGroup, plateGroup, yogurtGroup, fruitBowlGroup);
  fridgeGroup.add(foodInsideGroup);

  // Real HINGED Fridge Door (pivot on right front edge x = +0.42, z = +0.36)
  const fridgeDoorPivot = new THREE.Group();
  fridgeDoorPivot.position.set(0.42, 0.56, 0.36);
  const fDoorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.1, 0.06), fridgeMat);
  fDoorPanel.position.set(-0.42, 0, 0);
  const fDoorHandle = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.26, 4, 8), handleMat);
  fDoorHandle.position.set(-0.74, 0.22, 0.055);
  fridgeDoorPivot.add(fDoorPanel, fDoorHandle);
  fridgeGroup.add(fridgeDoorPivot);

  const redBook = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.08, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.7 }),
  );
  redBook.position.set(-0.08, 1.72, 0);
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.05, 0.12, 10),
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.3 }),
  );
  mug.position.set(0.2, 1.74, 0.05);
  fridgeGroup.add(redBook, mug);
  root.add(fridgeGroup);
  colliders.push({ minX: 1.28, maxX: 2.24, minZ: -3.4, maxZ: -2.52, label: 'fridge' });

  // Framed Poster on Right Wall
  const posterFrame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.86, 0.64), woodDarkMat);
  posterFrame.position.set(roomW / 2 - 0.12, 1.75, -1.65);
  const posterInner = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.76, 0.54),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.75 }),
  );
  posterInner.position.set(roomW / 2 - 0.13, 1.75, -1.65);
  root.add(posterFrame, posterInner);

  // Cushioned Olive-Green Sofa
  const sofaGroup = new THREE.Group();
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x6b724e, roughness: 0.88 });
  const sofaSeat = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.28, 1.94), sofaMat);
  sofaSeat.position.y = 0.28;
  const sofaFrame = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.16, 2.02), woodDarkMat);
  sofaFrame.position.y = 0.12;
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.58, 1.94), sofaMat);
  sofaBack.position.set(0.32, 0.68, 0);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.14), woodDarkMat);
  armL.position.set(0, 0.34, -0.96);
  const armR = armL.clone();
  armR.position.z = 0.96;
  sofaGroup.add(sofaFrame, sofaSeat, sofaBack, armL, armR);
  sofaGroup.position.set(2.72, 0, 0.3);
  root.add(sofaGroup);
  colliders.push({ minX: 2.2, maxX: 3.3, minZ: -0.78, maxZ: 1.38, label: 'sofa' });

  // Four-legged Wooden Chair
  const chairGroup = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.52), woodMidMat);
  seat.position.y = 0.45;
  chairGroup.add(seat);
  const legGeo = new THREE.CylinderGeometry(0.025, 0.022, 0.45, 6);
  for (const lx of [-0.21, 0.21]) {
    for (const lz of [-0.21, 0.21]) {
      const leg = new THREE.Mesh(legGeo, woodDarkMat);
      leg.position.set(lx, 0.225, lz);
      chairGroup.add(leg);
    }
  }
  const backPostL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.56, 0.05), woodDarkMat);
  backPostL.position.set(-0.22, 0.72, -0.22);
  const backPostR = backPostL.clone();
  backPostR.position.z = 0.22;
  const backSlat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.46), woodMidMat);
  backSlat.position.set(-0.22, 0.84, 0);
  chairGroup.add(backPostL, backPostR, backSlat);
  chairGroup.position.set(-2.55, 0, 0.3);
  root.add(chairGroup);
  colliders.push({ minX: -2.95, maxX: -2.2, minZ: -0.05, maxZ: 0.65, label: 'chair' });

  // Bed at the back-left
  const bedGroup = new THREE.Group();
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 2.02), woodDarkMat);
  bedFrame.position.y = 0.18;
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.92, 0.1), woodDarkMat);
  headboard.position.set(0, 0.52, 0.98);
  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.22, 1.92),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 }),
  );
  mattress.position.y = 0.45;
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(1.44, 0.24, 1.25),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.88 }),
  );
  blanket.position.set(0, 0.46, -0.32);
  const pillow = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.14, 0.58, 5, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 }),
  );
  pillow.rotation.z = Math.PI / 2;
  pillow.position.set(0, 0.61, 0.68);
  bedGroup.add(bedFrame, headboard, mattress, blanket, pillow);
  bedGroup.position.set(-1.9, 0, 2.25);
  root.add(bedGroup);
  colliders.push({ minX: -2.7, maxX: -1.1, minZ: 1.2, maxZ: 3.35, label: 'bed' });

  // Warm Hanging Ceiling Lamp
  const lampCord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 6), woodDarkMat);
  lampCord.position.set(0, roomH - 0.25, 0);
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 10, 1, true), brassMat);
  lampShade.position.set(0, roomH - 0.46, 0);
  const lampBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe4a0 }),
  );
  lampBulb.position.set(0, roomH - 0.54, 0);
  root.add(lampCord, lampShade, lampBulb);

  // Subtle glowing floating gold rings cleanly above interactive targets
  const markerMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });
  const wardrobeMarker = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.13, 16), markerMat);
  wardrobeMarker.position.set(-2.25, 2.58, -2.55);
  wardrobeMarker.name = 'marker_wardrobe';
  root.add(wardrobeMarker);

  const fridgeMarker = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.13, 16), markerMat);
  fridgeMarker.position.set(1.75, 2.02, -2.55);
  fridgeMarker.name = 'marker_fridge';
  root.add(fridgeMarker);

  // Angry Landlord (الحاج حنفي) standing right outside the front doorway (hidden until door swings open in Cutscene 1!)
  const landlordNpc = createLowPolyCharacter({ role: 'landlord', pointing: true, textures: lib });
  landlordNpc.position.set(0, 0, -4.15);
  landlordNpc.visible = false;
  root.add(landlordNpc);

  const interactables: InteractivePoint[] = [
    {
      id: 'wardrobe',
      label: 'افتح الدولاب 🚪',
      position: { x: -2.25, y: 1.2, z: -2.55 },
      radius: 3.15,
      minFacingDot: 0.28,
      enabled: true,
    },
    {
      id: 'fridge',
      label: 'افتح التلاجة ❄️',
      position: { x: 1.75, y: 1.1, z: -2.55 },
      radius: 3.15,
      minFacingDot: 0.28,
      enabled: true,
    },
    {
      id: 'exit_door',
      label: 'افتح الباب واخرج 🚪',
      position: { x: 0, y: 1.2, z: -3.55 },
      radius: 3.15,
      minFacingDot: 0.28,
      enabled: true,
    },
  ];

  const bounds: AABB = {
    minX: -roomW / 2 + 0.15,
    maxX: roomW / 2 - 0.15,
    minZ: -roomD / 2 + 0.15,
    maxZ: roomD / 2 - 0.15,
  };

  let targetFrontDoorRot = 0;
  let targetWardrobeRot = 0;
  let targetFridgeRot = 0;
  let targetFridgeLight = 0;
  let doorKnocking = false;
  let landlordSpeaking = false;
  let landlordTargetZ = -4.35;

  const setApartmentState = (st: ApartmentInteractiveState) => {
    // Negative rotation swings the left-hinged door inward (+Z) cleanly into the apartment!
    targetFrontDoorRot = st.frontDoorOpen ? -Math.PI * 0.52 : 0;
    // Wardrobe doors swing outward (+Z) cleanly (~95° = 1.66 rad)
    targetWardrobeRot = st.wardrobeOpen ? 1.66 : 0;
    // Fridge door swings outward (+Z) cleanly (~100° = 1.75 rad)
    targetFridgeRot = st.fridgeOpen ? 1.75 : 0;
    targetFridgeLight = st.fridgeOpen ? 1.85 : 0;
    doorKnocking = Boolean(st.doorKnocking);
    landlordSpeaking = Boolean(st.landlordSpeaking);

    clothesInsideGroup.visible = !st.clothesCollected;
    foodInsideGroup.visible = !st.foodCollected;
    landlordNpc.visible = st.landlordVisible;
    landlordTargetZ = st.landlordVisible ? -3.32 : -4.35;

    wardrobeMarker.visible = !st.clothesCollected && !st.wardrobeOpen && !st.landlordVisible && !st.hideMarkers;
    fridgeMarker.visible = !st.foodCollected && !st.fridgeOpen && !st.landlordVisible && !st.hideMarkers;
  };

  // Generous direct-tap raycast hitboxes on Wardrobe, Fridge, and Front Exit Door
  addTapHitbox('wardrobe', 1.56, 2.35, 0.96, -2.25, 1.18, -2.95);
  addTapHitbox('fridge', 1.04, 1.85, 0.96, 1.75, 0.92, -2.95);
  addTapHitbox('exit_door', 1.44, 2.38, 0.45, 0, 1.19, -roomD / 2 + 0.08);

  return {
    root,
    colliders,
    bounds,
    interactables,
    tapTargets,
    spawn: { x: -0.2, z: 1.75, yaw: 0, pitch: 0.04 },
    landlordNpc,
    setApartmentState,
    update: (dt, elapsed) => {
      const k = Math.min(1, dt * 8.0);
      const knockRattle = doorKnocking && targetFrontDoorRot === 0 ? Math.sin(elapsed * 42) * 0.032 : 0;
      frontDoorPivot.rotation.y += (targetFrontDoorRot + knockRattle - frontDoorPivot.rotation.y) * k;
      wardrobeLeftPivot.rotation.y += (-targetWardrobeRot - wardrobeLeftPivot.rotation.y) * k;
      wardrobeRightPivot.rotation.y += (targetWardrobeRot - wardrobeRightPivot.rotation.y) * k;
      fridgeDoorPivot.rotation.y += (targetFridgeRot - fridgeDoorPivot.rotation.y) * k;
      fridgeInteriorLight.intensity += (targetFridgeLight - fridgeInteriorLight.intensity) * k;

      wardrobeMarker.position.y = 2.58 + Math.sin(elapsed * 3.5) * 0.06;
      fridgeMarker.position.y = 2.02 + Math.sin(elapsed * 3.5 + 1.2) * 0.06;
      if (landlordNpc.visible) {
        const dz = landlordTargetZ - landlordNpc.position.z;
        if (Math.abs(dz) > 0.04) {
          landlordNpc.position.z += Math.sign(dz) * Math.min(Math.abs(dz), dt * 4.2);
          animateCharacterRig(landlordNpc, 'walk_in', elapsed, 0, 0);
          const rArm = landlordNpc.getObjectByName('rightArm');
          if (rArm) {
            rArm.rotation.x = -1.25;
            rArm.rotation.z = 0.32;
          }
        } else {
          animateCharacterRig(
            landlordNpc,
            landlordSpeaking ? 'angry_rant' : 'idle',
            elapsed,
            0,
            0,
          );
        }
      } else {
        landlordNpc.position.z = -4.35;
      }
    },
    dispose: () => {
      disposeObject3D(root);
      lib.dispose();
    },
  };
}

/**
 * Enterable Home Interior Builder for Housing Upgrades (Rooftop Room, Popular Apartment, Dream Villa).
 * Upgraded with procedural plaster walls, woodgrain furniture, patterned Egyptian carpet, and brass fixtures.
 */
export function buildHomeInteriorScene(
  tier: 'home_rooftop' | 'home_apartment' | 'home_villa',
): StoryBuiltScene {
  const lib = acquireStoryTextureLibrary(4);
  const root = new THREE.Group();
  const colliders: AABB[] = [];
  const tapTargets: THREE.Object3D[] = [];

  const isRooftop = tier === 'home_rooftop';
  const isVilla = tier === 'home_villa';
  const roomW = isRooftop ? 5.2 : isVilla ? 8.8 : 7.0;
  const roomD = isRooftop ? 5.2 : isVilla ? 8.2 : 6.8;
  const roomH = isVilla ? 3.8 : 3.0;

  const floorTex = isVilla
    ? lib.classic.marbleAlbedo
    : createTiledFloorTexture(
        isRooftop ? '#c7b8a3' : '#e2cfa8',
        '#9c8b75',
        isRooftop ? '#baa993' : '#d8be90',
      );
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(roomW, roomD),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: isVilla ? 0.25 : 0.78 }),
  );
  floor.rotation.x = -Math.PI / 2;
  root.add(floor);

  const wallTint = isVilla ? 0xfff5e4 : isRooftop ? 0xdecbb0 : 0xf2e1c4;
  const wallMat = new THREE.MeshStandardMaterial({
    map: lib.plasterInterior,
    color: wallTint,
    roughness: 0.9,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: lib.woodGrain,
    color: isVilla ? 0x9a653c : 0xc08c5c,
    roughness: 0.72,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf2b738,
    roughness: 0.28,
    metalness: 0.82,
  });

  const ceil = new THREE.Mesh(
    new THREE.PlaneGeometry(roomW, roomD),
    new THREE.MeshStandardMaterial({ color: wallTint, roughness: 0.92 }),
  );
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = roomH;
  root.add(ceil);

  const addWall = (w: number, h: number, d: number, x: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, h / 2, z);
    root.add(m);
  };
  addWall(roomW, roomH, 0.2, 0, -roomD / 2);
  addWall(roomW, roomH, 0.2, 0, roomD / 2);
  addWall(0.2, roomH, roomD, -roomW / 2, 0);
  addWall(0.2, roomH, roomD, roomW / 2, 0);

  // Exit Door
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.25, 0.1), woodMat);
  door.position.set(0, 1.125, roomD / 2 - 0.14);
  root.add(door);
  const doorSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 0.32),
    new THREE.MeshBasicMaterial({
      map: createArabicSignTexture('اخرج للمدينة', '', '#2c190e', '#ffd966'),
    }),
  );
  doorSign.position.set(0, 2.45, roomD / 2 - 0.16);
  doorSign.rotation.y = Math.PI;
  root.add(doorSign);

  // Bed
  const bedW = isVilla ? 2.2 : isRooftop ? 1.25 : 1.7;
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(bedW, 0.36, 2.05), woodMat);
  bedFrame.position.set(-roomW / 2 + bedW / 2 + 0.45, 0.18, -roomD / 2 + 1.2);
  root.add(bedFrame);

  const headboard = new THREE.Mesh(new THREE.BoxGeometry(bedW + 0.08, 0.96, 0.1), woodMat);
  headboard.position.set(bedFrame.position.x, 0.56, bedFrame.position.z - 1.0);
  root.add(headboard);

  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(bedW - 0.08, 0.22, 1.95),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 }),
  );
  mattress.position.set(bedFrame.position.x, 0.45, bedFrame.position.z);
  root.add(mattress);

  const blanketColor = isVilla ? 0xb45309 : isRooftop ? 0x1d4ed8 : 0x15803d;
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(bedW - 0.05, 0.24, 1.3),
    new THREE.MeshStandardMaterial({ color: blanketColor, roughness: 0.88 }),
  );
  blanket.position.set(bedFrame.position.x, 0.47, bedFrame.position.z + 0.28);
  root.add(blanket);

  const pillow = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.14, bedW * 0.45, 5, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
  );
  pillow.rotation.z = Math.PI / 2;
  pillow.position.set(bedFrame.position.x, 0.61, bedFrame.position.z - 0.68);
  root.add(pillow);

  colliders.push({
    minX: bedFrame.position.x - bedW / 2 - 0.05,
    maxX: bedFrame.position.x + bedW / 2 + 0.05,
    minZ: bedFrame.position.z - 1.05,
    maxZ: bedFrame.position.z + 1.05,
    label: 'home_bed',
  });

  let fanHead: THREE.Group | null = null;
  if (isRooftop) {
    const fanStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.22, 1.25, 10),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.65 }),
    );
    fanStand.position.set(1.55, 0.625, -1.55);
    root.add(fanStand);

    fanHead = new THREE.Group();
    fanHead.position.set(1.55, 1.32, -1.55);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 });
    for (let i = 0; i < 3; i += 1) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.02), bladeMat);
      blade.rotation.z = (i * Math.PI * 2) / 3;
      fanHead.add(blade);
    }
    root.add(fanHead);

    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.7), woodMat);
    tableTop.position.set(1.6, 0.68, 0.2);
    root.add(tableTop);
    for (const tx of [-0.36, 0.36]) {
      for (const tz of [-0.26, 0.26]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.68, 6), woodMat);
        leg.position.set(1.6 + tx, 0.34, 0.2 + tz);
        root.add(leg);
      }
    }
    colliders.push({ minX: 1.15, maxX: 2.05, minZ: -0.15, maxZ: 0.55, label: 'table' });
  } else {
    // Patterned Egyptian Carpet Rug
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(isVilla ? 4.2 : 2.9, isVilla ? 3.2 : 2.2),
      new THREE.MeshStandardMaterial({ map: lib.carpetPattern, roughness: 0.92 }),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.3, 0.02, 0.2);
    root.add(rug);

    // Cushioned Sofa
    const sofaColor = isVilla ? 0xd97706 : 0x1e40af;
    const sofaMat = new THREE.MeshStandardMaterial({ color: sofaColor, roughness: 0.85 });
    const sofaSeat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 2.2), sofaMat);
    sofaSeat.position.set(roomW / 2 - 0.72, 0.28, 0.1);
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 2.2), sofaMat);
    sofaBack.position.set(roomW / 2 - 0.36, 0.66, 0.1);
    root.add(sofaSeat, sofaBack);
    colliders.push({
      minX: roomW / 2 - 1.25,
      maxX: roomW / 2 - 0.2,
      minZ: -1.05,
      maxZ: 1.25,
      label: 'sofa',
    });

    const tvStand = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 0.45), woodMat);
    tvStand.position.set(1.1, 0.28, -roomD / 2 + 0.45);
    root.add(tvStand);
    const tvScreen = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.68, 0.08),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x1e3a8a,
        emissiveIntensity: 0.35,
        roughness: 0.2,
      }),
    );
    tvScreen.position.set(1.1, 0.92, -roomD / 2 + 0.42);
    root.add(tvScreen);
    colliders.push({
      minX: 0.35,
      maxX: 1.85,
      minZ: -roomD / 2 + 0.15,
      maxZ: -roomD / 2 + 0.78,
      label: 'tv',
    });
  }

  // Ceiling Lamp / Ornate Villa Chandelier
  if (isVilla) {
    const chanRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 8, 18), brassMat);
    chanRing.rotation.x = Math.PI / 2;
    chanRing.position.set(0, roomH - 0.55, 0);
    root.add(chanRing);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffe49e }),
      );
      b.position.set(Math.cos(a) * 0.45, roomH - 0.48, Math.sin(a) * 0.45);
      root.add(b);
    }
  } else {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe49e }),
    );
    bulb.position.set(0, roomH - 0.42, 0);
    root.add(bulb);
  }

  const interactables: InteractivePoint[] = [
    {
      id: 'home_bed',
      label: 'نام لحد الصبح 🛏️',
      position: { x: bedFrame.position.x, y: 0.9, z: bedFrame.position.z },
      radius: 2.8,
      enabled: true,
    },
    {
      id: 'home_exit',
      label: 'اخرج للمدينة 🚶',
      position: { x: 0, y: 1.1, z: roomD / 2 - 0.25 },
      radius: 2.6,
      enabled: true,
    },
  ];

  const bounds: AABB = {
    minX: -roomW / 2 + 0.2,
    maxX: roomW / 2 - 0.2,
    minZ: -roomD / 2 + 0.2,
    maxZ: roomD / 2 - 0.2,
  };

  const bedTap = new THREE.Mesh(
    new THREE.BoxGeometry(bedW + 0.25, 1.1, 2.2),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  bedTap.position.set(bedFrame.position.x, 0.55, bedFrame.position.z);
  bedTap.userData.landmarkPointId = 'home_bed';
  root.add(bedTap);
  tapTargets.push(bedTap);

  const exitTap = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 2.35, 0.42),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  exitTap.position.set(0, 1.18, roomD / 2 - 0.14);
  exitTap.userData.landmarkPointId = 'home_exit';
  root.add(exitTap);
  tapTargets.push(exitTap);

  return {
    root,
    colliders,
    bounds,
    interactables,
    tapTargets,
    spawn: { x: 0, z: roomD / 2 - 1.35, yaw: 0, pitch: 0 },
    update: (dt) => {
      if (fanHead) {
        fanHead.rotation.z += dt * 10;
      }
    },
    dispose: () => {
      disposeObject3D(root);
      lib.dispose();
    },
  };
}
