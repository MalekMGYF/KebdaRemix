import * as THREE from 'three';
import { GraphicsQuality } from '../settings';

const RAIN_COUNT_HIGH = 150;
const RAIN_COUNT_LOW = 75;
const DUST_COUNT_HIGH = 110;
const DUST_COUNT_LOW = 55;

function createDustSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(248, 206, 138, 0.92)');
    grad.addColorStop(0.45, 'rgba(224, 166, 92, 0.52)');
    grad.addColorStop(1, 'rgba(205, 142, 72, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Lightweight 3D weather effects rig (2 total draw calls: 1 LineSegments for rain, 1 Points for Khamsin dust).
 * Completely skips buffer updates and hides geometries when sunny for zero idle overhead on mobile.
 */
export class WeatherEffectsRig {
  public readonly group: THREE.Group;

  private readonly rainLines: THREE.LineSegments;
  private readonly rainGeo: THREE.BufferGeometry;
  private readonly rainMat: THREE.LineBasicMaterial;
  private readonly rainPos: Float32Array;
  private readonly rainSpeed: Float32Array;
  private readonly rainLen: Float32Array;

  private readonly dustPoints: THREE.Points;
  private readonly dustGeo: THREE.BufferGeometry;
  private readonly dustMat: THREE.PointsMaterial;
  private readonly dustTex: THREE.CanvasTexture;
  private readonly dustPos: Float32Array;
  private readonly dustSpeedX: Float32Array;
  private readonly dustPhase: Float32Array;

  private elapsed = 0;

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'weather_effects_rig';

    // 1. Slanted 3D Raindrop Streaks (single LineSegments draw call)
    this.rainPos = new Float32Array(RAIN_COUNT_HIGH * 2 * 3);
    this.rainSpeed = new Float32Array(RAIN_COUNT_HIGH);
    this.rainLen = new Float32Array(RAIN_COUNT_HIGH);

    for (let i = 0; i < RAIN_COUNT_HIGH; i += 1) {
      const x = (Math.random() - 0.5) * 9.0;
      const y = 0.55 + Math.random() * 5.0;
      const z = -8.2 + Math.random() * 7.25; // strictly outside cart canopy (z <= -0.95)
      const len = 0.22 + Math.random() * 0.16;
      this.rainSpeed[i] = 7.8 + Math.random() * 3.4;
      this.rainLen[i] = len;

      const idx = i * 6;
      this.rainPos[idx] = x;
      this.rainPos[idx + 1] = y;
      this.rainPos[idx + 2] = z;
      this.rainPos[idx + 3] = x - 0.08;
      this.rainPos[idx + 4] = y - len;
      this.rainPos[idx + 5] = z;
    }

    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xd6ecff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(this.rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.group.add(this.rainLines);

    // 2. Blowing Khamsin Desert Sand / Dust Motes (single Points draw call)
    this.dustPos = new Float32Array(DUST_COUNT_HIGH * 3);
    this.dustSpeedX = new Float32Array(DUST_COUNT_HIGH);
    this.dustPhase = new Float32Array(DUST_COUNT_HIGH);

    for (let i = 0; i < DUST_COUNT_HIGH; i += 1) {
      this.dustPos[i * 3] = (Math.random() - 0.5) * 10.5;
      this.dustPos[i * 3 + 1] = 0.75 + Math.random() * 4.0;
      this.dustPos[i * 3 + 2] = -8.2 + Math.random() * 7.25; // strictly in front of counter
      this.dustSpeedX[i] = 3.2 + Math.random() * 2.6;
      this.dustPhase[i] = Math.random() * Math.PI * 2;
    }

    this.dustTex = createDustSpriteTexture();
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPos, 3));
    this.dustMat = new THREE.PointsMaterial({
      map: this.dustTex,
      color: 0xefd0a0,
      size: 0.24,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
    this.dustPoints.frustumCulled = false;
    this.dustPoints.visible = false;
    this.group.add(this.dustPoints);
  }

  public update(
    dt: number,
    dustBlend: number,
    rainBlend: number,
    quality: GraphicsQuality,
    reduceParticles = false,
  ): void {
    this.elapsed += dt;
    const isLow = quality === 'low' || reduceParticles;

    // Rain update
    const showRain = rainBlend > 0.015;
    this.rainLines.visible = showRain;
    if (showRain) {
      const count = isLow
        ? Math.round(RAIN_COUNT_LOW * 0.45)
        : quality === 'high'
          ? RAIN_COUNT_HIGH
          : RAIN_COUNT_LOW;
      this.rainGeo.setDrawRange(0, count * 2);
      this.rainMat.opacity = Math.min(0.68, rainBlend * 0.68);
      const posAttr = this.rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const windX = -1.65;
      for (let i = 0; i < count; i += 1) {
        const idx = i * 6;
        let x = this.rainPos[idx] + windX * dt;
        let y = this.rainPos[idx + 1] - this.rainSpeed[i] * dt;
        const z = this.rainPos[idx + 2];

        if (y < 0.45) {
          y = 5.2 + Math.random() * 0.8;
          x = (Math.random() - 0.5) * 9.0;
        } else if (x < -4.8) {
          x += 9.6;
        }

        const len = this.rainLen[i];
        this.rainPos[idx] = x;
        this.rainPos[idx + 1] = y;
        this.rainPos[idx + 2] = z;
        this.rainPos[idx + 3] = x - 0.085;
        this.rainPos[idx + 4] = y - len;
        this.rainPos[idx + 5] = z;
      }
      posAttr.needsUpdate = true;
    }

    // Khamsin dust update
    const showDust = dustBlend > 0.015;
    this.dustPoints.visible = showDust;
    if (showDust) {
      const count = isLow
        ? Math.round(DUST_COUNT_LOW * 0.45)
        : quality === 'high'
          ? DUST_COUNT_HIGH
          : DUST_COUNT_LOW;
      this.dustGeo.setDrawRange(0, count);
      this.dustMat.opacity = Math.min(0.66, dustBlend * 0.66);
      const posAttr = this.dustGeo.getAttribute('position') as THREE.BufferAttribute;
      const gust = 1 + Math.sin(this.elapsed * 2.1) * 0.25;
      for (let i = 0; i < count; i += 1) {
        const idx = i * 3;
        let x = this.dustPos[idx] + this.dustSpeedX[i] * gust * dt;
        let y = this.dustPos[idx + 1] + Math.sin(this.elapsed * 3.4 + this.dustPhase[i]) * 0.45 * dt;
        if (x > 6.2) {
          x = -6.2 - Math.random() * 0.8;
          y = 0.75 + Math.random() * 4.2;
        }
        if (y < 0.6) y = 4.6;
        if (y > 5.0) y = 0.9;
        this.dustPos[idx] = x;
        this.dustPos[idx + 1] = y;
      }
      posAttr.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.rainGeo.dispose();
    this.rainMat.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
    this.dustTex.dispose();
  }
}
