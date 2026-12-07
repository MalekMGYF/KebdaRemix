import * as THREE from 'three';
import { OFFLINE_ASSET_BY_ID } from '../../config/assets';
import { assetPreloader } from '../assetPreloader';
import { parseGlbBufferWithSafeTextures } from './glbLoaderUtils';

export const TUKTUK_GLB_URL = OFFLINE_ASSET_BY_ID.model_tuktuk.remote;

/** Exact asphalt road surface heights matching the loaded Egyptian street GLB so wheels sit flush. */
export const TUKTUK_PARKED_GROUND_Y = 0.28;
export const TUKTUK_LANE1_GROUND_Y = 0.3;
export const TUKTUK_LANE2_GROUND_Y = 0.52;
export const STREET_PEDESTRIAN_GROUND_Y = 0.3;

export interface TukTukVisualRig {
  root: THREE.Group;
  modelContainer: THREE.Group;
  headlightMats: THREE.MeshStandardMaterial[];
  headlightBeams: THREE.Mesh[];
  isGlbLoaded: boolean;
}

let cachedPrototype: THREE.Group | null = null;
let loadPromise: Promise<THREE.Group | null> | null = null;

/**
 * Fallback procedural Egyptian Tuk-Tuk used while the GLB streams in or if offline/blocked.
 */
export function buildFallbackTukTuk(): THREE.Group {
  const tukTuk = new THREE.Group();
  const greenMat = new THREE.MeshStandardMaterial({
    color: 0x262422,
    roughness: 0.44,
    metalness: 0.22,
    flatShading: true,
  });
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xf2b729,
    roughness: 0.36,
    metalness: 0.16,
    flatShading: true,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x1d1b19,
    roughness: 0.85,
    flatShading: true,
  });
  const seatRedMat = new THREE.MeshStandardMaterial({
    color: 0xa62c22,
    roughness: 0.72,
    flatShading: true,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbfe2f2,
    roughness: 0.16,
    metalness: 0.25,
    transparent: true,
    opacity: 0.72,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x1b1918,
    roughness: 0.9,
    flatShading: true,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.35,
    metalness: 0.75,
    flatShading: true,
  });

  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.56, 0.98), greenMat);
  lowerBody.position.set(0, 0.54, 0);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 1.0), yellowMat);
  stripe.position.set(0, 0.79, 0);

  const frontCowl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.84), yellowMat);
  frontCowl.position.set(-0.92, 0.56, 0);
  frontCowl.castShadow = true;
  frontCowl.receiveShadow = true;

  const windshieldFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.58, 0.86), yellowMat);
  windshieldFrame.position.set(-0.82, 1.12, 0);
  windshieldFrame.rotation.z = -0.18;

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.72), glassMat);
  windshield.position.set(-0.82, 1.14, 0);
  windshield.rotation.z = -0.18;

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.12, 0.96), canopyMat);
  roof.position.set(0.02, 1.46, 0);
  roof.castShadow = true;

  const rearBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.94), canopyMat);
  rearBack.position.set(0.78, 1.12, 0);

  const midPillarL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.64, 0.08), canopyMat);
  midPillarL.position.set(-0.18, 1.12, 0.44);
  const midPillarR = midPillarL.clone();
  midPillarR.position.z = -0.44;

  const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.8), seatRedMat);
  seatBase.position.set(0.36, 0.72, 0);
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.8), seatRedMat);
  seatBack.position.set(0.56, 0.96, 0);

  tukTuk.add(
    lowerBody,
    stripe,
    frontCowl,
    windshieldFrame,
    windshield,
    roof,
    rearBack,
    midPillarL,
    midPillarR,
    seatBase,
    seatBack,
  );

  const wheelGeom = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10);
  const hubGeom = new THREE.CylinderGeometry(0.11, 0.11, 0.155, 8);
  [
    [-0.95, 0.24, 0],
    [0.54, 0.24, 0.46],
    [0.54, 0.24, -0.46],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeom, wheelMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    const hub = new THREE.Mesh(hubGeom, rimMat);
    w.add(hub);
    tukTuk.add(w);
  });

  // Orient forward along +X by default (matching our normalized GLB helper convention)
  tukTuk.rotation.y = Math.PI;
  return tukTuk;
}

/**
 * Loads and normalizes the real 3D Tuk-Tuk GLB once, caching the normalized prototype
 * so parked & driving street clones share geometry/materials cleanly at 60 FPS.
 */
export function loadNormalizedTukTukGLB(): Promise<THREE.Group | null> {
  if (cachedPrototype) {
    return Promise.resolve(cachedPrototype);
  }
  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async (): Promise<THREE.Group | null> => {
    try {
      const buffer = await assetPreloader.loadArrayBuffer('model_tuktuk');
      if (!buffer) {
        return null;
      }
      const gltf = await parseGlbBufferWithSafeTextures(buffer);
      const raw = gltf.scene;
      raw.updateMatrixWorld(true);

      // Compute raw bounding box to normalize scale cleanly
      const box = new THREE.Box3().setFromObject(raw);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);

      // Real Egyptian Tuk-Tuk is ~2.35m long; normalize max dimension to ~2.15m matching customers (1.65m tall)
      const targetMaxDim = 2.15;
      const normScale = targetMaxDim / maxDim;

      const wrapper = new THREE.Group();
      const inner = new THREE.Group();
      raw.scale.setScalar(normScale);

      // Align longest horizontal axis along +X so driving lanes move nose-first cleanly
      if (size.z > size.x * 1.08) {
        inner.rotation.y = Math.PI / 2;
      }
      inner.add(raw);
      wrapper.add(inner);
      wrapper.updateMatrixWorld(true);

      // Recompute exact post-rotation Box3 so wheel contact points sit strictly flush at local y = 0
      const alignedBox = new THREE.Box3().setFromObject(wrapper);
      const alignedCenter = alignedBox.getCenter(new THREE.Vector3());
      inner.position.set(-alignedCenter.x, -alignedBox.min.y, -alignedCenter.z);

      raw.traverse((child) => {
        child.userData.sharedAsset = true;
        if ((child as THREE.Light).isLight) {
          child.visible = false;
          (child as THREE.Light).intensity = 0;
        }
        if (child instanceof THREE.Mesh) {
          // Disable shadow casting on distant background Tuk-Tuks (contact shadow disc provides grounding at 60 FPS)
          child.castShadow = false;
          child.receiveShadow = false;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if (m && 'envMapIntensity' in m) {
              const std = m as THREE.MeshStandardMaterial;
              std.envMapIntensity = 0.75;
              if (std.metalness > 0.45) std.metalness = 0.18;
            }
          });
        }
      });

      inner.userData.sharedAsset = true;
      wrapper.userData.sharedAsset = true;
      cachedPrototype = wrapper;
      return cachedPrototype;
    } catch (err) {
      console.warn('Tuk-Tuk GLB load/normalization fallback:', err);
      return null;
    }
  })();

  return loadPromise;
}

/**
 * Creates a complete Tuk-Tuk rig (starts with procedural fallback immediately, then swaps
 * seamlessly to a normalized GLB clone once loaded) with Night Shift 3D headlights attached.
 */
export function createTukTukRig(scale = 1): TukTukVisualRig {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const modelContainer = new THREE.Group();
  root.add(modelContainer);

  // Subtle grounded contact shadow beneath the Tuk-Tuk
  const shadowPlane = new THREE.Mesh(
    new THREE.CircleGeometry(1.1, 14),
    new THREE.MeshBasicMaterial({
      color: 0x140b06,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.015;
  root.add(shadowPlane);

  // 3D Headlight bulbs & volumetric cones (brighten dramatically during Night Shifts!)
  const headlightMats: THREE.MeshStandardMaterial[] = [];
  const headlightBeams: THREE.Mesh[] = [];
  const beamGeom = new THREE.ConeGeometry(0.46, 2.2, 10, 1, true);
  beamGeom.translate(0, -1.1, 0);
  beamGeom.rotateZ(Math.PI / 2);

  [-0.24, 0.24].forEach((zOff) => {
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff7d6,
      emissive: 0xffd166,
      emissiveIntensity: 0.65,
      roughness: 0.2,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), bulbMat);
    bulb.position.set(1.04, 0.64, zOff);
    root.add(bulb);
    headlightMats.push(bulbMat);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe49c,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(beamGeom, beamMat);
    beam.position.set(1.06, 0.62, zOff);
    beam.rotation.z = -0.14;
    beam.visible = false;
    root.add(beam);
    headlightBeams.push(beam);
  });

  const rig: TukTukVisualRig = {
    root,
    modelContainer,
    headlightMats,
    headlightBeams,
    isGlbLoaded: false,
  };

  if (cachedPrototype) {
    const clone = cachedPrototype.clone(true);
    clone.traverse((c) => {
      c.userData.sharedAsset = true;
    });
    modelContainer.add(clone);
    rig.isGlbLoaded = true;
  } else {
    const fallback = buildFallbackTukTuk();
    modelContainer.add(fallback);
    loadNormalizedTukTukGLB().then((proto) => {
      if (!proto) return;
      // Swap fallback out cleanly for the real GLB model once loaded
      while (modelContainer.children.length > 0) {
        const ch = modelContainer.children[0];
        modelContainer.remove(ch);
      }
      const clone = proto.clone(true);
      clone.traverse((c) => {
        c.userData.sharedAsset = true;
      });
      modelContainer.add(clone);
      rig.isGlbLoaded = true;
    });
  }

  return rig;
}

export function setTukTukHeadlights(rig: TukTukVisualRig, nightIntensity: number): void {
  const glow = 0.6 + nightIntensity * 3.4;
  rig.headlightMats.forEach((mat) => {
    mat.emissiveIntensity = glow;
  });
  const showBeam = nightIntensity > 0.15;
  rig.headlightBeams.forEach((beam) => {
    beam.visible = showBeam;
    (beam.material as THREE.MeshBasicMaterial).opacity = nightIntensity * 0.24;
  });
}
