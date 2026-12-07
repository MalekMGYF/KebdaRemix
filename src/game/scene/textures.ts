import * as THREE from 'three';
import { CartThemeId } from '../types';

export interface ProceduralTextureSet {
  metalAlbedo: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
  marbleAlbedo: THREE.CanvasTexture;
  griddleAlbedo: THREE.CanvasTexture;
  khayamiyaBanner: THREE.CanvasTexture;
  tileWall: THREE.CanvasTexture;
  tileFloor: THREE.CanvasTexture;
  neonSign: THREE.CanvasTexture;
  streetRoad: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  baladiCrust: THREE.CanvasTexture;
  koftaGrill: THREE.CanvasTexture;
  sogoqCut: THREE.CanvasTexture;
  keffiyehPattern: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  tex: THREE.CanvasTexture,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Renders the player's custom cart name dynamically onto a crisp CanvasTexture for the 3D canopy signboard.
 */
export function createCustomCartSignTexture(
  cartName: string,
  theme: CartThemeId = 'classic',
): THREE.CanvasTexture {
  const cleanName = (cartName || 'كبدة المعلم').trim().slice(0, 22) || 'كبدة المعلم';
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;

  if (theme === 'neon') {
    ctx.fillStyle = '#0c1020';
    ctx.fillRect(0, 0, 512, 144);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 128);
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 476, 108);

    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '900 54px Cairo, Tajawal, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleanName, 256, 74);
  } else if (theme === 'ramadan') {
    ctx.fillStyle = '#8b161c';
    ctx.fillRect(0, 0, 512, 144);
    ctx.strokeStyle = '#f5be41';
    ctx.lineWidth = 10;
    ctx.strokeRect(7, 7, 498, 130);
    ctx.strokeStyle = '#185b5c';
    ctx.lineWidth = 5;
    ctx.strokeRect(19, 19, 474, 106);

    // Subtle geometric Ramadan stars in corners
    ctx.fillStyle = '#f5be41';
    [46, 466].forEach((cx) => {
      ctx.beginPath();
      ctx.arc(cx, 72, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8b161c';
      ctx.beginPath();
      ctx.arc(cx + 5, 69, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5be41';
    });

    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#fff5dc';
    ctx.font = '900 52px Cairo, Tajawal, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleanName, 256, 74);
  } else {
    // Classic warm Egyptian wooden & brass signboard
    const grad = ctx.createLinearGradient(0, 0, 0, 144);
    grad.addColorStop(0, '#5a2d14');
    grad.addColorStop(0.5, '#43200d');
    grad.addColorStop(1, '#311507');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 144);

    // Subtle woodgrain lines
    ctx.strokeStyle = 'rgba(255, 200, 130, 0.08)';
    ctx.lineWidth = 2;
    for (let y = 16; y < 140; y += 14) {
      ctx.beginPath();
      ctx.moveTo(14, y);
      ctx.lineTo(498, y);
      ctx.stroke();
    }

    ctx.strokeStyle = '#f2b738';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 128);
    ctx.strokeStyle = '#c2410c';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 476, 108);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#fde68a';
    ctx.font = '900 54px Cairo, Tajawal, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleanName, 256, 74);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Glowing Arabic Neon Sign for Restaurant Venue Tiers 2 & 3 featuring the player's custom cart name.
 */
export function createCustomNeonSignTexture(cartName: string): THREE.CanvasTexture {
  const cleanName = (cartName || 'كبدة المعلم').trim().slice(0, 22) || 'كبدة المعلم';
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const nCtx = canvas.getContext('2d')!;
  nCtx.fillStyle = '#1b1412';
  nCtx.fillRect(0, 0, 512, 160);
  nCtx.strokeStyle = '#ff9f1c';
  nCtx.lineWidth = 6;
  nCtx.strokeRect(10, 10, 492, 140);
  nCtx.shadowColor = '#ff7b00';
  nCtx.shadowBlur = 20;
  nCtx.fillStyle = '#ffe599';
  nCtx.font = '900 56px Cairo, Tajawal, sans-serif';
  nCtx.textAlign = 'center';
  nCtx.textBaseline = 'middle';
  nCtx.fillText(cleanName, 256, 68);
  nCtx.shadowColor = '#2ec4b6';
  nCtx.shadowBlur = 14;
  nCtx.fillStyle = '#a8f9ef';
  nCtx.font = '800 22px Cairo, sans-serif';
  nCtx.fillText('ملك الكبدة • أصل الطعم المصري', 256, 122);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Brushed Stainless Steel Albedo & Bump
  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = 256;
  metalCanvas.height = 256;
  const mCtx = metalCanvas.getContext('2d')!;
  mCtx.fillStyle = '#cfd4da';
  mCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const shade = 192 + Math.floor(Math.sin(y * 0.4) * 9 + (Math.random() - 0.5) * 14);
    mCtx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 6})`;
    mCtx.fillRect(0, y, 256, 2);
  }
  mCtx.strokeStyle = 'rgba(70, 78, 86, 0.32)';
  mCtx.lineWidth = 2;
  mCtx.strokeRect(4, 4, 248, 248);
  const metalAlbedo = configureTexture(new THREE.CanvasTexture(metalCanvas), aniso, true, 2, 2);

  const metalBumpCanvas = document.createElement('canvas');
  metalBumpCanvas.width = 256;
  metalBumpCanvas.height = 256;
  const mbCtx = metalBumpCanvas.getContext('2d')!;
  mbCtx.fillStyle = '#808080';
  mbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const v = 115 + Math.floor(Math.random() * 26);
    mbCtx.fillStyle = `rgb(${v},${v},${v})`;
    mbCtx.fillRect(0, y, 256, 1);
  }
  const metalBump = configureTexture(new THREE.CanvasTexture(metalBumpCanvas), aniso, false, 2, 2);

  // 2. Luxury Warm Veined Marble Counter (Venue Tier 3)
  const marbleCanvas = document.createElement('canvas');
  marbleCanvas.width = 256;
  marbleCanvas.height = 256;
  const maCtx = marbleCanvas.getContext('2d')!;
  maCtx.fillStyle = '#ede5d8';
  maCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 14; i += 1) {
    maCtx.strokeStyle = i % 2 === 0 ? 'rgba(176, 148, 114, 0.35)' : 'rgba(255, 250, 240, 0.6)';
    maCtx.lineWidth = 1.5 + Math.random() * 2.5;
    maCtx.beginPath();
    let x = Math.random() * 256;
    let y = 0;
    maCtx.moveTo(x, y);
    for (let s = 0; s < 6; s += 1) {
      x += (Math.random() - 0.5) * 48;
      y += 45;
      maCtx.lineTo(x, y);
    }
    maCtx.stroke();
  }
  const marbleAlbedo = configureTexture(new THREE.CanvasTexture(marbleCanvas), aniso, true, 2, 1);

  // 3. Seasoned Cast-Iron Griddle
  const griddleCanvas = document.createElement('canvas');
  griddleCanvas.width = 256;
  griddleCanvas.height = 256;
  const gCtx = griddleCanvas.getContext('2d')!;
  gCtx.fillStyle = '#24201f';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i += 1) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 10 + Math.random() * 28;
    const grad = gCtx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, 'rgba(72, 52, 36, 0.34)');
    grad.addColorStop(1, 'rgba(30, 25, 22, 0)');
    gCtx.fillStyle = grad;
    gCtx.beginPath();
    gCtx.arc(x, y, r, 0, Math.PI * 2);
    gCtx.fill();
  }
  const griddleAlbedo = configureTexture(new THREE.CanvasTexture(griddleCanvas), aniso, true, 1, 1);

  // 4. Egyptian Khayamiya Canopy Fabric Pattern
  const khCanvas = document.createElement('canvas');
  khCanvas.width = 512;
  khCanvas.height = 128;
  const kCtx = khCanvas.getContext('2d')!;
  kCtx.fillStyle = '#a81c22';
  kCtx.fillRect(0, 0, 512, 128);
  kCtx.fillStyle = '#f2b738';
  kCtx.fillRect(0, 0, 512, 12);
  kCtx.fillRect(0, 116, 512, 12);
  kCtx.fillStyle = '#185b5c';
  kCtx.fillRect(0, 14, 512, 10);
  kCtx.fillRect(0, 104, 512, 10);
  for (let x = 32; x < 512; x += 64) {
    kCtx.fillStyle = '#fff5dc';
    kCtx.beginPath();
    kCtx.moveTo(x, 30);
    kCtx.lineTo(x + 24, 64);
    kCtx.lineTo(x, 98);
    kCtx.lineTo(x - 24, 64);
    kCtx.closePath();
    kCtx.fill();
    kCtx.fillStyle = '#185b5c';
    kCtx.beginPath();
    kCtx.moveTo(x, 42);
    kCtx.lineTo(x + 14, 64);
    kCtx.lineTo(x, 86);
    kCtx.lineTo(x - 14, 64);
    kCtx.closePath();
    kCtx.fill();
    kCtx.fillStyle = '#f2b738';
    kCtx.beginPath();
    kCtx.arc(x, 64, 6, 0, Math.PI * 2);
    kCtx.fill();
  }
  const khayamiyaBanner = configureTexture(new THREE.CanvasTexture(khCanvas), aniso, true, 2, 1);

  // 5. Traditional Egyptian Ceramic Tile Wall (Venue Tier 2)
  const tileCanvas = document.createElement('canvas');
  tileCanvas.width = 256;
  tileCanvas.height = 256;
  const tCtx = tileCanvas.getContext('2d')!;
  tCtx.fillStyle = '#f4ead5';
  tCtx.fillRect(0, 0, 256, 256);
  const step = 64;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      tCtx.strokeStyle = '#c4a882';
      tCtx.lineWidth = 2;
      tCtx.strokeRect(x + 1, y + 1, step - 2, step - 2);
      tCtx.fillStyle = (x / step + y / step) % 2 === 0 ? '#1e6e72' : '#c95c2b';
      tCtx.beginPath();
      tCtx.moveTo(x + step / 2, y + 12);
      tCtx.lineTo(x + step - 12, y + step / 2);
      tCtx.lineTo(x + step / 2, y + step - 12);
      tCtx.lineTo(x + 12, y + step / 2);
      tCtx.closePath();
      tCtx.fill();
      tCtx.fillStyle = '#f5be41';
      tCtx.beginPath();
      tCtx.arc(x + step / 2, y + step / 2, 5, 0, Math.PI * 2);
      tCtx.fill();
    }
  }
  const tileWall = configureTexture(new THREE.CanvasTexture(tileCanvas), aniso, true, 5, 2);

  // 6. Warm Checkered Restaurant Tile Floor (Venues 2 & 3)
  const flCanvas = document.createElement('canvas');
  flCanvas.width = 256;
  flCanvas.height = 256;
  const fCtx = flCanvas.getContext('2d')!;
  for (let y = 0; y < 2; y += 1) {
    for (let x = 0; x < 2; x += 1) {
      fCtx.fillStyle = (x + y) % 2 === 0 ? '#d8c3a5' : '#8a684a';
      fCtx.fillRect(x * 128, y * 128, 128, 128);
    }
  }
  const tileFloor = configureTexture(new THREE.CanvasTexture(flCanvas), aniso, true, 8, 8);

  // 7. Default Neon Arabic Sign
  const neonSign = createCustomNeonSignTexture('كبدة المعلم');

  // 8. Cairo Street Road
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 256;
  roadCanvas.height = 256;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#5c534a';
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 800; i += 1) {
    const shade = 75 + Math.floor(Math.random() * 32);
    rCtx.fillStyle = `rgb(${shade + 10}, ${shade + 4}, ${shade - 4})`;
    rCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  rCtx.fillStyle = 'rgba(244, 211, 130, 0.45)';
  rCtx.fillRect(122, 16, 12, 84);
  rCtx.fillRect(122, 144, 12, 84);
  const streetRoad = configureTexture(new THREE.CanvasTexture(roadCanvas), aniso, true, 3, 10);

  // 9. Soft Contact Shadow Disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shCtx = shadowCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(20, 10, 4, 0.55)');
  grad.addColorStop(0.55, 'rgba(20, 10, 4, 0.25)');
  grad.addColorStop(1, 'rgba(20, 10, 4, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = configureTexture(new THREE.CanvasTexture(shadowCanvas), aniso, true, 1, 1);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 10. Toasted Egyptian Baladi Pita Crust
  const baladiCanvas = document.createElement('canvas');
  baladiCanvas.width = 256;
  baladiCanvas.height = 256;
  const bCtx = baladiCanvas.getContext('2d')!;
  bCtx.fillStyle = '#e7c69c';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i += 1) {
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(170, 122, 74, 0.16)' : 'rgba(255, 245, 224, 0.22)';
    bCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const toastSpots = [
    [128, 124, 62, 0.42],
    [104, 148, 44, 0.36],
    [152, 112, 38, 0.34],
    [122, 92, 32, 0.28],
    [146, 152, 30, 0.28],
  ];
  toastSpots.forEach(([sx, sy, sr, alpha]) => {
    const g = bCtx.createRadialGradient(sx, sy, 4, sx, sy, sr);
    g.addColorStop(0, `rgba(148, 86, 40, ${alpha})`);
    g.addColorStop(0.65, `rgba(178, 114, 60, ${alpha * 0.55})`);
    g.addColorStop(1, 'rgba(218, 168, 112, 0)');
    bCtx.fillStyle = g;
    bCtx.beginPath();
    bCtx.arc(sx, sy, sr, 0, Math.PI * 2);
    bCtx.fill();
  });
  const baladiCrust = configureTexture(new THREE.CanvasTexture(baladiCanvas), aniso, true, 1, 1);
  baladiCrust.wrapS = THREE.ClampToEdgeWrapping;
  baladiCrust.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Grilled Kofta Finger Texture
  const koftaCanvas = document.createElement('canvas');
  koftaCanvas.width = 128;
  koftaCanvas.height = 128;
  const kfCtx = koftaCanvas.getContext('2d')!;
  kfCtx.fillStyle = '#6e422a';
  kfCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 360; i += 1) {
    kfCtx.fillStyle = i % 3 === 0 ? 'rgba(60, 28, 14, 0.35)' : 'rgba(138, 88, 56, 0.28)';
    kfCtx.fillRect(Math.random() * 128, Math.random() * 128, 4, 4);
  }
  for (let y = 16; y < 120; y += 26) {
    const g = kfCtx.createLinearGradient(0, y - 6, 0, y + 6);
    g.addColorStop(0, 'rgba(32, 14, 8, 0)');
    g.addColorStop(0.5, 'rgba(28, 12, 6, 0.85)');
    g.addColorStop(1, 'rgba(32, 14, 8, 0)');
    kfCtx.fillStyle = g;
    kfCtx.fillRect(0, y - 6, 128, 12);
  }
  const koftaGrill = configureTexture(new THREE.CanvasTexture(koftaCanvas), aniso, true, 1, 1);

  // 12. Sogoq Cut Cross-Section
  const sogoqCanvas = document.createElement('canvas');
  sogoqCanvas.width = 64;
  sogoqCanvas.height = 64;
  const sqCtx = sogoqCanvas.getContext('2d')!;
  sqCtx.fillStyle = '#c2594a';
  sqCtx.fillRect(0, 0, 64, 64);
  sqCtx.strokeStyle = '#7d2415';
  sqCtx.lineWidth = 6;
  sqCtx.beginPath();
  sqCtx.arc(32, 32, 29, 0, Math.PI * 2);
  sqCtx.stroke();
  for (let i = 0; i < 18; i += 1) {
    const ang = (i / 18) * Math.PI * 2;
    const dist = 6 + (i % 4) * 5.2;
    sqCtx.fillStyle = i % 3 === 0 ? '#f3c6b6' : '#963120';
    sqCtx.beginPath();
    sqCtx.arc(32 + Math.cos(ang) * dist, 32 + Math.sin(ang) * dist, 2.2, 0, Math.PI * 2);
    sqCtx.fill();
  }
  const sogoqCut = configureTexture(new THREE.CanvasTexture(sogoqCanvas), aniso, true, 1, 1);

  // 13. Patterned Egyptian Keffiyeh Scarf Texture
  const kefCanvas = document.createElement('canvas');
  kefCanvas.width = 128;
  kefCanvas.height = 128;
  const kf2 = kefCanvas.getContext('2d')!;
  kf2.fillStyle = '#f5f0e6';
  kf2.fillRect(0, 0, 128, 128);
  kf2.fillStyle = '#24201d';
  for (let y = 0; y < 128; y += 16) {
    for (let x = 0; x < 128; x += 16) {
      if ((x / 16 + y / 16) % 2 === 0) {
        kf2.fillRect(x + 2, y + 2, 10, 10);
      } else {
        kf2.fillRect(x + 6, y + 6, 4, 4);
      }
    }
  }
  kf2.strokeStyle = '#1e1b18';
  kf2.lineWidth = 3;
  kf2.beginPath();
  kf2.moveTo(0, 118);
  kf2.lineTo(128, 118);
  kf2.moveTo(0, 10);
  kf2.lineTo(128, 10);
  kf2.stroke();
  const keffiyehPattern = configureTexture(new THREE.CanvasTexture(kefCanvas), aniso, true, 2, 1);

  return {
    metalAlbedo,
    metalBump,
    marbleAlbedo,
    griddleAlbedo,
    khayamiyaBanner,
    tileWall,
    tileFloor,
    neonSign,
    streetRoad,
    contactShadow,
    baladiCrust,
    koftaGrill,
    sogoqCut,
    keffiyehPattern,
    dispose: () => {
      metalAlbedo.dispose();
      metalBump.dispose();
      marbleAlbedo.dispose();
      griddleAlbedo.dispose();
      khayamiyaBanner.dispose();
      tileWall.dispose();
      tileFloor.dispose();
      neonSign.dispose();
      streetRoad.dispose();
      contactShadow.dispose();
      baladiCrust.dispose();
      koftaGrill.dispose();
      sogoqCut.dispose();
      keffiyehPattern.dispose();
    },
  };
}
