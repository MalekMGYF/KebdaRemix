import * as THREE from 'three';
import { OFFLINE_ASSET_BY_ID } from '../../config/assets';
import { assetPreloader } from '../assetPreloader';
import { parseGlbBufferWithSafeTextures } from './glbLoaderUtils';

export const FINO_GLB_URL = OFFLINE_ASSET_BY_ID.model_fino.remote;

/** Target real-world length of a single Egyptian Fino sandwich loaf (in meters). */
export const FINO_TARGET_LENGTH = 0.185;

/**
 * Local offsets for sandwich fillings & sauces inside the normalized open Fino bread groove.
 * The Fino loaf is oriented lengthwise along local Z with its open cut groove facing +Y.
 */
export const FINO_CAVITY_FILLING_OFFSET = Object.freeze({
  position: { x: 0, y: 0.012, z: 0 },
  scale: { x: 0.86, y: 0.88, z: 1.02 },
  tahinaPosition: { x: 0, y: 0.012, z: 0 },
  tahinaScale: { x: 0.84, y: 0.96, z: 0.98 },
});

let cachedFinoPrototype: THREE.Group | null = null;
let finoLoadPromise: Promise<THREE.Group | null> | null = null;

/**
 * Loads and normalizes the custom 3D open Fino bread model (offline-first local -> Cache API -> remote).
 * - Computes THREE.Box3, centers geometry at origin (0, 0, 0), and rests its base at y = 0.
 * - Auto-scales to realistic sandwich proportions (~0.185m long) aligned lengthwise along Z
 *   with the open groove facing upward (+Y) toward the camera.
 * - Enables castShadow and receiveShadow on all child meshes and normalizes PBR metalness.
 */
export function loadNormalizedFinoGLB(): Promise<THREE.Group | null> {
  if (cachedFinoPrototype) {
    return Promise.resolve(cachedFinoPrototype);
  }
  if (finoLoadPromise) {
    return finoLoadPromise;
  }

  finoLoadPromise = (async (): Promise<THREE.Group | null> => {
    try {
      const buffer = await assetPreloader.loadArrayBuffer('model_fino');
      if (!buffer) {
        return null;
      }
      const gltf = await parseGlbBufferWithSafeTextures(buffer);
      const raw = gltf.scene;
      raw.updateMatrixWorld(true);

      // Compute raw bounding box before scaling/orientation
      const rawBox = new THREE.Box3().setFromObject(raw);
      const rawSize = rawBox.getSize(new THREE.Vector3());
      const longestHoriz = Math.max(rawSize.x, rawSize.z, 0.001);
      const normScale = FINO_TARGET_LENGTH / longestHoriz;

      const wrapper = new THREE.Group();
      const inner = new THREE.Group();
      raw.scale.setScalar(normScale);

      // Orient longest horizontal axis along local Z (lengthwise in hand) with open groove facing +Y
      if (rawSize.x >= rawSize.z) {
        inner.rotation.y = Math.PI / 2;
      }
      inner.add(raw);
      wrapper.add(inner);
      wrapper.updateMatrixWorld(true);

      // Recompute exact Box3 after scale & rotation to center X/Z at 0 and rest base cleanly at y = 0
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
          child.castShadow = true;
          child.receiveShadow = true;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if (m && 'envMapIntensity' in m) {
              const std = m as THREE.MeshStandardMaterial;
              // Fix metallicFactor: 1 export so baked bread crust & crumb look warm and matte
              std.metalness = 0.0;
              std.roughness = 0.82;
              std.envMapIntensity = 0.85;
              if (std.map) {
                std.emissiveMap = std.map;
                std.emissive = new THREE.Color(0xfff3dc);
                std.emissiveIntensity = 0.24;
              }
              std.needsUpdate = true;
            }
          });
        }
      });

      inner.userData.sharedAsset = true;
      wrapper.userData.sharedAsset = true;
      cachedFinoPrototype = wrapper;
      return cachedFinoPrototype;
    } catch {
      return null;
    }
  })();

  return finoLoadPromise;
}

export function getCachedFinoGLB(): THREE.Group | null {
  return cachedFinoPrototype;
}

/**
 * Returns a THREE.Group that renders the procedural fallback immediately, then swaps seamlessly
 * to a cloned normalized Fino GLB model once loaded (safe for both counter stack & left hand).
 */
export function createFinoBreadMesh(
  fallbackBuilder: () => THREE.Group,
  scale = 1,
): THREE.Group {
  const container = new THREE.Group();
  container.scale.setScalar(scale);

  const mountClone = (proto: THREE.Group) => {
    while (container.children.length > 0) {
      const ch = container.children[0];
      container.remove(ch);
      if (!ch.userData?.sharedAsset) {
        ch.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => m?.dispose?.());
          }
        });
      }
    }
    const clone = proto.clone(true);
    clone.traverse((c) => {
      c.userData.sharedAsset = true;
      if (c instanceof THREE.Mesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    container.add(clone);
  };

  if (cachedFinoPrototype) {
    mountClone(cachedFinoPrototype);
  } else {
    container.add(fallbackBuilder());
    loadNormalizedFinoGLB().then((proto) => {
      if (proto && container.parent !== null) {
        mountClone(proto);
      } else if (proto) {
        // Also swap if detached briefly during build before parent add
        mountClone(proto);
      }
    });
  }

  return container;
}
