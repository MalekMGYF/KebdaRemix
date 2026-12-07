import * as THREE from 'three';
import { OFFLINE_ASSET_BY_ID } from '../../config/assets';
import { assetPreloader } from '../assetPreloader';
import { parseGlbBufferWithSafeTextures } from './glbLoaderUtils';

export const EGYPTIAN_STREET_GLB_URL = OFFLINE_ASSET_BY_ID.model_street.remote;

let cachedStreetPrototype: THREE.Group | null = null;
let streetLoadPromise: Promise<THREE.Group | null> | null = null;

/**
 * Loads and normalizes the detailed 3D low-poly Egyptian street environment (الحارة الشعبية)
 * offline-first via AssetPreloader + parseGlbBufferWithSafeTextures, caching the prototype
 * so venue switches stay instant and procedural fallbacks remain intact if offline/unavailable.
 */
export function loadNormalizedEgyptianStreetGLB(): Promise<THREE.Group | null> {
  if (cachedStreetPrototype) {
    return Promise.resolve(cachedStreetPrototype);
  }
  if (streetLoadPromise) {
    return streetLoadPromise;
  }

  streetLoadPromise = (async (): Promise<THREE.Group | null> => {
    try {
      const buffer = await assetPreloader.loadArrayBuffer('model_street');
      if (!buffer) {
        return null;
      }
      const gltf = await parseGlbBufferWithSafeTextures(buffer);
      const raw = gltf.scene;
      raw.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(raw);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxHoriz = Math.max(size.x, size.z, 0.001);

      // Scale so the Egyptian street block spans ~24m across and aligns naturally
      // with the ~2.3m food cart, ~1.65m customers, and ~2.15m Tuk-Tuks.
      const targetSpan = 24;
      const normScale = targetSpan / maxHoriz;

      const wrapper = new THREE.Group();
      raw.scale.setScalar(normScale);
      // Center horizontally and seat lowest ground plane flush at y = -0.01
      raw.position.set(
        -center.x * normScale,
        -box.min.y * normScale - 0.01,
        -center.z * normScale,
      );

      raw.traverse((child) => {
        child.userData.sharedAsset = true;
        if ((child as THREE.Light).isLight) {
          child.visible = false;
          (child as THREE.Light).intensity = 0;
        }
        if (child instanceof THREE.Mesh) {
          // Disable shadow casting on distant background buildings for 60 FPS mobile performance
          child.castShadow = false;
          child.receiveShadow = true;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if (m && 'envMapIntensity' in m) {
              const std = m as THREE.MeshStandardMaterial;
              // GLB exports with metallicFactor: 1 — zero it out so stucco/plaster facades
              // reflect full warm daylight instead of rendering dark/black.
              std.metalness = 0.0;
              std.roughness = 0.9;
              std.envMapIntensity = 1.0;
              if (std.map) {
                std.emissiveMap = std.map;
                std.emissive = new THREE.Color(0xfff4dc);
                std.emissiveIntensity = 0.36;
              }
              std.needsUpdate = true;
            }
          });
        }
      });

      wrapper.add(raw);
      wrapper.userData.sharedAsset = true;
      // Position street block directly behind the food cart & customer queue so
      // the road lane and multistory buildings form a rich, grounded Cairo alley backdrop.
      wrapper.position.set(0, 0, -7.8);

      cachedStreetPrototype = wrapper;
      return cachedStreetPrototype;
    } catch (err) {
      console.warn('Egyptian street GLB load/normalization fallback:', err);
      return null;
    }
  })();

  return streetLoadPromise;
}

export function getCachedEgyptianStreetGLB(): THREE.Group | null {
  return cachedStreetPrototype;
}
