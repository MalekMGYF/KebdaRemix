import * as THREE from 'three';
import {
  GLTFLoader,
  type GLTF,
  type GLTFLoaderPlugin,
  type GLTFParser,
} from 'three/examples/jsm/loaders/GLTFLoader.js';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const WEBGL_FILTERS: Record<number, THREE.TextureFilter> = {
  9728: THREE.NearestFilter,
  9729: THREE.LinearFilter,
  9984: THREE.NearestMipmapNearestFilter,
  9985: THREE.LinearMipmapNearestFilter,
  9986: THREE.NearestMipmapLinearFilter,
  9987: THREE.LinearMipmapLinearFilter,
};

const WEBGL_WRAPPINGS: Record<number, THREE.Wrapping> = {
  33071: THREE.ClampToEdgeWrapping,
  33648: THREE.MirroredRepeatWrapping,
  10497: THREE.RepeatWrapping,
};

/**
 * Strips trailing zero-padding bytes that GLB 4-byte chunk alignment appends after
 * an embedded PNG's `IEND` chunk. Strict PNG decoders / `createImageBitmap` on some
 * WebViews can fail or warn if trailing padding bytes remain after `IEND`.
 * Non-PNG buffers (e.g. JPEG/WebP) are returned untouched.
 */
export function trimPngTrailingPadding(bytes: Uint8Array): Uint8Array {
  if (bytes.byteLength < 12) return bytes;
  for (let i = 0; i < PNG_SIGNATURE.length; i += 1) {
    if (bytes[i] !== PNG_SIGNATURE[i]) {
      return bytes;
    }
  }

  let offset = 8;
  while (offset + 12 <= bytes.byteLength) {
    const length =
      ((bytes[offset] << 24) |
        (bytes[offset + 1] << 16) |
        (bytes[offset + 2] << 8) |
        bytes[offset + 3]) >>>
      0;
    const isIend =
      bytes[offset + 4] === 0x49 && // 'I'
      bytes[offset + 5] === 0x45 && // 'E'
      bytes[offset + 6] === 0x4e && // 'N'
      bytes[offset + 7] === 0x44; // 'D'

    const chunkEnd = offset + 12 + length;
    if (chunkEnd > bytes.byteLength) {
      return bytes;
    }
    if (isIend) {
      return chunkEnd < bytes.byteLength ? bytes.subarray(0, chunkEnd) : bytes;
    }
    offset = chunkEnd;
  }

  return bytes;
}

/**
 * Encodes a binary image buffer into a `data:<mime>;base64,...` URI in fixed 32 KB chunks
 * so large 2048x2048 textures never overflow JS call stacks or rely on `blob:` URL fetches.
 */
export function uint8ArrayToDataUrl(bytes: Uint8Array, mimeType = 'image/png'): string {
  const safeMime = mimeType && mimeType.includes('/') ? mimeType : 'image/png';
  if (typeof btoa === 'function') {
    const chunkSize = 0x8000;
    const parts: string[] = [];
    for (let i = 0; i < bytes.byteLength; i += chunkSize) {
      const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.byteLength));
      parts.push(String.fromCharCode(...slice));
    }
    return `data:${safeMime};base64,${btoa(parts.join(''))}`;
  }
  if (typeof Buffer !== 'undefined') {
    return `data:${safeMime};base64,${Buffer.from(bytes).toString('base64')}`;
  }
  return '';
}

function loadImageElementFromDataUrl(dataUrl: string): Promise<HTMLImageElement | null> {
  if (!dataUrl || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    const cleanup = () => {
      img.onload = null;
      img.onerror = null;
    };
    img.onload = () => {
      cleanup();
      resolve(img);
    };
    img.onerror = () => {
      cleanup();
      resolve(null);
    };
    img.src = dataUrl;
  });
}

/**
 * Decodes embedded GLB `bufferView` image bytes into a `THREE.Texture` directly from
 * memory, completely bypassing `URL.createObjectURL` + `fetch(blob:...)` in `GLTFLoader`
 * (which can fail inside sandboxed iframes or strict mobile WebViews).
 */
export async function decodeEmbeddedImageToTexture(
  rawBytes: Uint8Array,
  mimeType = 'image/png',
): Promise<THREE.Texture | null> {
  const normalizedMime = mimeType && mimeType.includes('/') ? mimeType : 'image/png';
  const cleanBytes = trimPngTrailingPadding(rawBytes);
  const isolatedBuffer = cleanBytes.slice().buffer;

  if (typeof Blob === 'function' && typeof createImageBitmap === 'function') {
    const blob = new Blob([isolatedBuffer], { type: normalizedMime });
    try {
      const bitmap = await createImageBitmap(blob, {
        premultiplyAlpha: 'none',
        colorSpaceConversion: 'none',
      });
      const tex = new THREE.Texture(bitmap);
      tex.needsUpdate = true;
      return tex;
    } catch {
      try {
        const bitmap = await createImageBitmap(blob);
        const tex = new THREE.Texture(bitmap);
        tex.needsUpdate = true;
        return tex;
      } catch {
        // Fall through to HTMLImageElement + data URL decoding
      }
    }
  }

  const dataUrl = uint8ArrayToDataUrl(cleanBytes, normalizedMime);
  const img = await loadImageElementFromDataUrl(dataUrl);
  if (img) {
    const tex = new THREE.Texture(img);
    tex.needsUpdate = true;
    return tex;
  }

  return null;
}

/**
 * Parses an in-memory `.glb` `ArrayBuffer` using `THREE.GLTFLoader` with an embedded
 * texture decoder plugin so neither the GLB file nor its embedded PNG/JPEG textures
 * ever trigger `fetch('blob:...')` or emit `THREE.GLTFLoader: Couldn't load texture blob:...`.
 */
export function parseGlbBufferWithSafeTextures(
  buffer: ArrayBuffer,
  resourcePath = './assets/models/',
): Promise<GLTF> {
  const loader = new GLTFLoader();

  loader.register((parser: GLTFParser): GLTFLoaderPlugin => {
    const sourcePromiseCache = new Map<number, Promise<THREE.Texture | null>>();
    const texturePromiseCache = new Map<string, Promise<THREE.Texture | null>>();

    const loadSafeSource = (sourceIndex: number): Promise<THREE.Texture | null> => {
      const cached = sourcePromiseCache.get(sourceIndex);
      if (cached) {
        return cached.then((tex) => (tex ? tex.clone() : null));
      }

      const json = parser.json as {
        images?: Array<{ bufferView?: number; mimeType?: string; name?: string; extras?: unknown }>;
      };
      const sourceDef = json.images?.[sourceIndex];
      if (!sourceDef || sourceDef.bufferView === undefined) {
        return Promise.resolve(null);
      }

      const promise = parser
        .getDependency('bufferView', sourceDef.bufferView)
        .then(async (viewBuf: ArrayBuffer) => {
          const bytes = new Uint8Array(viewBuf);
          const texture = await decodeEmbeddedImageToTexture(
            bytes,
            sourceDef.mimeType || 'image/png',
          );
          if (!texture) return null;
          if (sourceDef.extras && typeof sourceDef.extras === 'object') {
            texture.userData = { ...texture.userData, ...(sourceDef.extras as Record<string, unknown>) };
          }
          texture.userData.mimeType = sourceDef.mimeType || 'image/png';
          return texture;
        })
        .catch(() => null);

      sourcePromiseCache.set(sourceIndex, promise);
      return promise;
    };

    return {
      name: 'OFFLINE_BUFFERVIEW_TEXTURE_DECODER',
      loadTexture(textureIndex: number) {
        const json = parser.json as {
          textures?: Array<{ source?: number; sampler?: number; name?: string }>;
          images?: Array<{ bufferView?: number; mimeType?: string; name?: string }>;
          samplers?: Record<number, { magFilter?: number; minFilter?: number; wrapS?: number; wrapT?: number }>;
        };
        const textureDef = json.textures?.[textureIndex];
        if (!textureDef || textureDef.source === undefined) {
          return null;
        }
        const sourceIndex = textureDef.source;
        const sourceDef = json.images?.[sourceIndex];
        if (!sourceDef || sourceDef.bufferView === undefined) {
          // Fall back to default GLTFLoader behavior only for external URI textures
          return null;
        }

        const cacheKey = `${sourceDef.bufferView}:${textureDef.sampler ?? 'default'}`;
        const existing = texturePromiseCache.get(cacheKey);
        if (existing) {
          return existing as Promise<THREE.Texture>;
        }

        const promise = loadSafeSource(sourceIndex).then((texture) => {
          if (!texture) return null;

          texture.flipY = false;
          texture.name = textureDef.name || sourceDef.name || '';

          const samplers = json.samplers || {};
          const sampler =
            textureDef.sampler !== undefined ? samplers[textureDef.sampler] || {} : {};

          texture.magFilter =
            sampler.magFilter === 9728 ? THREE.NearestFilter : THREE.LinearFilter;
          const minFilter =
            (sampler.minFilter !== undefined ? WEBGL_FILTERS[sampler.minFilter] : undefined) ||
            THREE.LinearMipmapLinearFilter;
          texture.minFilter = minFilter as THREE.MinificationTextureFilter;
          texture.wrapS =
            (sampler.wrapS !== undefined ? WEBGL_WRAPPINGS[sampler.wrapS] : undefined) ||
            THREE.RepeatWrapping;
          texture.wrapT =
            (sampler.wrapT !== undefined ? WEBGL_WRAPPINGS[sampler.wrapT] : undefined) ||
            THREE.RepeatWrapping;
          texture.generateMipmaps =
            texture.minFilter !== THREE.NearestFilter && texture.minFilter !== THREE.LinearFilter;

          parser.associations.set(texture, { textures: textureIndex });
          return texture;
        });

        texturePromiseCache.set(cacheKey, promise);
        return promise as Promise<THREE.Texture>;
      },
    };
  });

  return new Promise<GLTF>((resolve, reject) => {
    loader.parse(buffer, resourcePath, resolve, reject);
  });
}
