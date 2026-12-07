import * as THREE from 'three';
import { createProceduralTextures, ProceduralTextureSet } from '../game/scene/textures';

export interface StoryTextureLibrary {
  classic: ProceduralTextureSet;
  asphaltRoad: THREE.CanvasTexture;
  asphaltCrosswalk: THREE.CanvasTexture;
  sidewalkTiles: THREE.CanvasTexture;
  plazaCobble: THREE.CanvasTexture;
  facades: THREE.CanvasTexture[];
  stripedAwningRed: THREE.CanvasTexture;
  stripedAwningTeal: THREE.CanvasTexture;
  woodGrain: THREE.CanvasTexture;
  plasterInterior: THREE.CanvasTexture;
  metalShutter: THREE.CanvasTexture;
  carpetPattern: THREE.CanvasTexture;
  dispose: () => void;
}

function makeSeededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  aniso: number,
  repX = 1,
  repY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = Math.min(8, Math.max(1, aniso));
  tex.needsUpdate = true;
  return tex;
}

function createAsphaltTexture(aniso: number, withCrosswalk: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(withCrosswalk ? 99 : 42);

  ctx.fillStyle = '#3b3733';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt aggregate speckles & warm Cairo dust
  for (let i = 0; i < 3600; i += 1) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 42 + Math.floor(rand() * 38);
    ctx.fillStyle = `rgb(${v + 4}, ${v + 1}, ${v - 2})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear lanes
  ctx.fillStyle = 'rgba(24, 21, 18, 0.24)';
  ctx.fillRect(92, 0, 74, 512);
  ctx.fillRect(346, 0, 74, 512);

  // Sandy curb gutter dust along edges
  const leftGrad = ctx.createLinearGradient(0, 0, 44, 0);
  leftGrad.addColorStop(0, 'rgba(196, 174, 140, 0.42)');
  leftGrad.addColorStop(1, 'rgba(196, 174, 140, 0)');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, 44, 512);

  const rightGrad = ctx.createLinearGradient(468, 0, 512, 0);
  rightGrad.addColorStop(0, 'rgba(196, 174, 140, 0)');
  rightGrad.addColorStop(1, 'rgba(196, 174, 140, 0.42)');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(468, 0, 44, 512);

  // Painted center dashed markings
  ctx.fillStyle = 'rgba(245, 224, 166, 0.78)';
  for (let y = 24; y < 512; y += 116) {
    ctx.fillRect(249, y, 14, 62);
  }

  if (withCrosswalk) {
    ctx.fillStyle = 'rgba(245, 236, 216, 0.72)';
    for (let x = 44; x < 468; x += 68) {
      ctx.fillRect(x, 200, 40, 112);
    }
  }

  return finalizeColorTex(c, aniso, 1, 6);
}

function createSidewalkTilesTexture(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(108);

  ctx.fillStyle = '#c8b69b';
  ctx.fillRect(0, 0, 512, 512);

  const step = 64;
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const x = col * step;
      const y = row * step;
      const shift = Math.floor((rand() - 0.5) * 16);
      const checker = (row + col) % 2 === 0 ? 6 : -6;
      const r = 204 + shift + checker;
      const g = 185 + shift + checker;
      const b = 154 + shift + checker;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);

      // Subtle inner tile bevel highlight & shadow
      ctx.strokeStyle = 'rgba(255, 248, 232, 0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 4, y + 4, step - 8, step - 8);

      ctx.strokeStyle = 'rgba(92, 74, 52, 0.38)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, step, step);
    }
  }

  // Fine sand grain
  for (let i = 0; i < 1400; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,244,224,0.16)' : 'rgba(95,78,56,0.16)';
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  return finalizeColorTex(c, aniso, 10, 10);
}

function createPlazaCobbleTexture(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(314);

  ctx.fillStyle = '#b49f81';
  ctx.fillRect(0, 0, 512, 512);

  const h = 32;
  const w = 64;
  for (let row = 0; row < 16; row += 1) {
    const offset = (row % 2) * (w / 2);
    for (let col = -1; col < 9; col += 1) {
      const x = col * w + offset;
      const y = row * h;
      const delta = Math.floor((rand() - 0.5) * 24);
      const r = 202 + delta;
      const g = 181 + delta;
      const b = 148 + delta;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      ctx.strokeStyle = 'rgba(84, 65, 45, 0.42)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
    }
  }
  return finalizeColorTex(c, aniso, 6, 6);
}

function createCairoFacadeTexture(
  aniso: number,
  style: 'plaster' | 'brick' | 'teal' | 'cream',
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(
    style === 'plaster' ? 11 : style === 'brick' ? 22 : style === 'teal' ? 33 : 44,
  );

  const baseColors = {
    plaster: { wall: '#dfbf92', trim: '#c79f6d', shutter: '#2f5a47', sill: '#b89468', dark: '#5e462d' },
    brick: { wall: '#bf6d4f', trim: '#d9b58f', shutter: '#5a3a22', sill: '#c9a37b', dark: '#4a291a' },
    teal: { wall: '#89aca2', trim: '#e6d8be', shutter: '#355c54', sill: '#d6c5a7', dark: '#2c4640' },
    cream: { wall: '#efe2c8', trim: '#d5bd94', shutter: '#6b472a', sill: '#c8ae82', dark: '#4c3823' },
  }[style];

  ctx.fillStyle = baseColors.wall;
  ctx.fillRect(0, 0, 512, 512);

  // Wall material texture: brick courses vs sun-baked Cairo plaster patina
  if (style === 'brick') {
    for (let y = 0; y < 512; y += 16) {
      const shift = ((y / 16) % 2) * 20;
      for (let x = -20; x < 532; x += 40) {
        const tint = Math.floor((rand() - 0.5) * 22);
        ctx.fillStyle = `rgb(${190 + tint}, ${106 + Math.floor(tint * 0.6)}, ${76 + Math.floor(tint * 0.5)})`;
        ctx.fillRect(x + shift + 1, y + 1, 38, 14);
      }
    }
  } else {
    for (let i = 0; i < 420; i += 1) {
      const px = rand() * 512;
      const py = rand() * 512;
      const rad = 12 + rand() * 34;
      const grad = ctx.createRadialGradient(px, py, 2, px, py, rad);
      grad.addColorStop(
        0,
        rand() > 0.5 ? 'rgba(255, 245, 224, 0.10)' : 'rgba(98, 72, 44, 0.09)',
      );
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ground-floor stone plinth & rolled metal shutter bay
  ctx.fillStyle = baseColors.trim;
  ctx.fillRect(0, 396, 512, 116);
  ctx.fillStyle = 'rgba(56, 42, 28, 0.22)';
  ctx.fillRect(0, 394, 512, 6);

  // Two ground-floor closed/semi-open metal shop shutters
  for (const sx of [42, 284]) {
    ctx.fillStyle = '#525b66';
    ctx.fillRect(sx, 412, 186, 100);
    ctx.strokeStyle = '#333b44';
    ctx.lineWidth = 3;
    ctx.strokeRect(sx, 412, 186, 100);
    for (let sy = 422; sy < 512; sy += 10) {
      ctx.fillStyle = sy % 20 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect(sx + 4, sy, 178, 4);
    }
  }

  // 3 Upper stories with cornice bands, recessed shuttered Egyptian windows (شيش), & AC boxes
  const floorYs = [24, 148, 272];
  const winXs = [44, 206, 368];
  for (let fi = 0; fi < floorYs.length; fi += 1) {
    const fy = floorYs[fi];
    // Horizontal floor cornice ledge
    ctx.fillStyle = baseColors.sill;
    ctx.fillRect(0, fy - 12, 512, 10);
    ctx.fillStyle = 'rgba(40, 28, 16, 0.24)';
    ctx.fillRect(0, fy - 2, 512, 5);

    for (let wi = 0; wi < winXs.length; wi += 1) {
      const wx = winXs[wi];
      const ww = 98;
      const wh = 86;

      // Outer stone window frame
      ctx.fillStyle = baseColors.trim;
      ctx.fillRect(wx - 6, fy + 4, ww + 12, wh + 10);

      // Dark interior glass / shadowed opening
      ctx.fillStyle = '#24303c';
      ctx.fillRect(wx, fy + 10, ww, wh - 6);

      // Warm interior glow hint in some windows
      if ((fi + wi) % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 214, 138, 0.22)';
        ctx.fillRect(wx + 8, fy + 16, ww - 16, wh - 20);
      }

      // Traditional wooden louvered shutters (شيش) left & right
      ctx.fillStyle = baseColors.shutter;
      ctx.fillRect(wx - 2, fy + 10, 24, wh - 6);
      ctx.fillRect(wx + ww - 22, fy + 10, 24, wh - 6);
      ctx.strokeStyle = 'rgba(0,0,0,0.32)';
      ctx.lineWidth = 1.5;
      for (let ly = fy + 16; ly < fy + wh; ly += 8) {
        ctx.beginPath();
        ctx.moveTo(wx, ly);
        ctx.lineTo(wx + 20, ly);
        ctx.moveTo(wx + ww - 20, ly);
        ctx.lineTo(wx + ww, ly);
        ctx.stroke();
      }

      // Protruding window sill + under-shadow
      ctx.fillStyle = baseColors.sill;
      ctx.fillRect(wx - 10, fy + wh + 4, ww + 20, 9);
      ctx.fillStyle = 'rgba(35, 24, 14, 0.28)';
      ctx.fillRect(wx - 8, fy + wh + 13, ww + 16, 6);

      // Occasional weathered wall-mounted AC condenser box next to window
      if ((fi === 1 && wi === 0) || (fi === 2 && wi === 2)) {
        const acX = wi === 0 ? wx + ww + 12 : wx - 42;
        const acY = fy + 56;
        ctx.fillStyle = '#d8d5cc';
        ctx.fillRect(acX, acY, 32, 24);
        ctx.strokeStyle = '#7e7b74';
        ctx.lineWidth = 2;
        ctx.strokeRect(acX, acY, 32, 24);
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(acX + 12, acY + 12, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return finalizeColorTex(c, aniso, 1, 1);
}

function createStripedAwningTexture(aniso: number, stripeHex: string, creamHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const stripeW = 32;
  for (let x = 0; x < 256; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? stripeHex : creamHex;
    ctx.fillRect(x, 0, stripeW, 256);
  }
  // Subtle fabric weave & bottom hem trim
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(0, 232, 256, 24);
  ctx.fillStyle = '#f2b738';
  ctx.fillRect(0, 224, 256, 8);
  return finalizeColorTex(c, aniso, 2, 1);
}

function createWoodGrainTexture(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(77);

  ctx.fillStyle = '#8b5732';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 3) {
    const shade = Math.floor(Math.sin(y * 0.14) * 14 + (rand() - 0.5) * 14);
    ctx.fillStyle = `rgb(${132 + shade}, ${82 + Math.floor(shade * 0.7)}, ${45 + Math.floor(shade * 0.4)})`;
    ctx.fillRect(0, y, 256, 3);
  }
  // Plank seams
  ctx.strokeStyle = 'rgba(42, 22, 10, 0.45)';
  ctx.lineWidth = 2;
  for (let y = 64; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  return finalizeColorTex(c, aniso, 1, 1);
}

function createPlasterInteriorTexture(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(55);

  ctx.fillStyle = '#e5cfa9';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 220; i += 1) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 10 + rand() * 26;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(255,248,232,0.12)' : 'rgba(130,96,62,0.09)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Baseboard trim along bottom
  ctx.fillStyle = '#9c7852';
  ctx.fillRect(0, 236, 256, 20);
  return finalizeColorTex(c, aniso, 2, 1);
}

function createMetalShutterTexture(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 12) {
    ctx.fillStyle = '#7c8ea3';
    ctx.fillRect(0, y, 256, 5);
    ctx.fillStyle = '#3f4d5e';
    ctx.fillRect(0, y + 7, 256, 4);
  }
  return finalizeColorTex(c, aniso, 1, 1);
}

function createCarpetTexture(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#8b1e24';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#e6b35a';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 228);
  ctx.strokeStyle = '#185b5c';
  ctx.lineWidth = 6;
  ctx.strokeRect(30, 30, 196, 196);
  // Central geometric medallion
  ctx.fillStyle = '#d99b38';
  ctx.beginPath();
  ctx.moveTo(128, 66);
  ctx.lineTo(182, 128);
  ctx.lineTo(128, 190);
  ctx.lineTo(74, 128);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5c1418';
  ctx.beginPath();
  ctx.moveTo(128, 90);
  ctx.lineTo(158, 128);
  ctx.lineTo(128, 166);
  ctx.lineTo(98, 128);
  ctx.closePath();
  ctx.fill();
  return finalizeColorTex(c, aniso, 1, 1);
}

let cachedStoryLib: StoryTextureLibrary | null = null;
let cachedStoryLibRefCount = 0;

/**
 * Returns a shared, cached procedural Cairo texture library (including Classic Mode's
 * stainless steel, griddle, Khayamiya, Keffiyeh, and contact shadow textures).
 */
export function acquireStoryTextureLibrary(maxAnisotropy = 4): StoryTextureLibrary {
  if (cachedStoryLib) {
    cachedStoryLibRefCount += 1;
    return cachedStoryLib;
  }

  const classic = createProceduralTextures(maxAnisotropy);
  const asphaltRoad = createAsphaltTexture(maxAnisotropy, false);
  const asphaltCrosswalk = createAsphaltTexture(maxAnisotropy, true);
  const sidewalkTiles = createSidewalkTilesTexture(maxAnisotropy);
  const plazaCobble = createPlazaCobbleTexture(maxAnisotropy);
  const facades = [
    createCairoFacadeTexture(maxAnisotropy, 'plaster'),
    createCairoFacadeTexture(maxAnisotropy, 'brick'),
    createCairoFacadeTexture(maxAnisotropy, 'teal'),
    createCairoFacadeTexture(maxAnisotropy, 'cream'),
  ];
  const stripedAwningRed = createStripedAwningTexture(maxAnisotropy, '#b8251e', '#f8ebd2');
  const stripedAwningTeal = createStripedAwningTexture(maxAnisotropy, '#156660', '#f6e7c8');
  const woodGrain = createWoodGrainTexture(maxAnisotropy);
  const plasterInterior = createPlasterInteriorTexture(maxAnisotropy);
  const metalShutter = createMetalShutterTexture(maxAnisotropy);
  const carpetPattern = createCarpetTexture(maxAnisotropy);

  const markShared = (t: THREE.Texture) => {
    t.userData = { ...(t.userData ?? {}), sharedLibrary: true };
  };
  Object.values(classic).forEach((v) => {
    if (v instanceof THREE.Texture) markShared(v);
  });
  [
    asphaltRoad,
    asphaltCrosswalk,
    sidewalkTiles,
    plazaCobble,
    ...facades,
    stripedAwningRed,
    stripedAwningTeal,
    woodGrain,
    plasterInterior,
    metalShutter,
    carpetPattern,
  ].forEach(markShared);

  const lib: StoryTextureLibrary = {
    classic,
    asphaltRoad,
    asphaltCrosswalk,
    sidewalkTiles,
    plazaCobble,
    facades,
    stripedAwningRed,
    stripedAwningTeal,
    woodGrain,
    plasterInterior,
    metalShutter,
    carpetPattern,
    dispose: () => {
      cachedStoryLibRefCount = Math.max(0, cachedStoryLibRefCount - 1);
      if (cachedStoryLibRefCount > 0) return;
      classic.dispose();
      asphaltRoad.dispose();
      asphaltCrosswalk.dispose();
      sidewalkTiles.dispose();
      plazaCobble.dispose();
      facades.forEach((f) => f.dispose());
      stripedAwningRed.dispose();
      stripedAwningTeal.dispose();
      woodGrain.dispose();
      plasterInterior.dispose();
      metalShutter.dispose();
      carpetPattern.dispose();
      cachedStoryLib = null;
    },
  };

  cachedStoryLib = lib;
  cachedStoryLibRefCount = 1;
  return lib;
}
