import * as THREE from 'three';

type ParticleKind = 'steam' | 'spark' | 'spice' | 'celebrate';

interface ParticleSlot {
  active: boolean;
  kind: ParticleKind;
  age: number;
  life: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  baseScale: number;
  rotY: number;
  rotSpeed: number;
}

const MAX_PARTICLES = 180;
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Zero-GC pooled InstancedMesh particle ring buffer for griddle steam,
 * kebda frying oil-sizzle droplets, red chili flakes, spice sprinkles, and celebration bursts.
 */
export class ParticlePool {
  public readonly mesh: THREE.InstancedMesh;
  private readonly slots: ParticleSlot[] = [];
  private cursor = 0;
  private densityScale = 1.0;

  constructor(scene: THREE.Scene) {
    const geom = new THREE.DodecahedronGeometry(0.032, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.05,
      flatShading: true,
    });

    this.mesh = new THREE.InstancedMesh(geom, mat, MAX_PARTICLES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      this.slots.push({
        active: false,
        kind: 'steam',
        age: 0,
        life: 1,
        px: 0,
        py: -10,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        baseScale: 1,
        rotY: 0,
        rotSpeed: 0,
      });
      _dummy.position.set(0, -10, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
      this.mesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);
  }

  public setDensityScale(scale: number): void {
    this.densityScale = Math.max(0.2, Math.min(1, scale));
  }

  private scaledCount(baseCount: number, minCount = 1): number {
    return Math.max(minCount, Math.round(baseCount * this.densityScale));
  }

  private allocate(
    kind: ParticleKind,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    scale: number,
    hexColor: number,
  ): void {
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    const p = this.slots[idx];
    p.active = true;
    p.kind = kind;
    p.age = 0;
    p.life = life;
    p.px = x;
    p.py = y;
    p.pz = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.baseScale = scale;
    p.rotY = Math.random() * Math.PI * 2;
    p.rotSpeed = (Math.random() - 0.5) * 4.5;

    this.mesh.setColorAt(idx, _color.setHex(hexColor));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public emitSteam(x: number, y: number, z: number, heavy = false): void {
    const count = this.scaledCount(heavy ? 3 : 1, 1);
    for (let i = 0; i < count; i += 1) {
      this.allocate(
        'steam',
        x + (Math.random() - 0.5) * 0.14,
        y + 0.02,
        z + (Math.random() - 0.5) * 0.14,
        (Math.random() - 0.5) * 0.08,
        0.26 + Math.random() * 0.18,
        (Math.random() - 0.5) * 0.06,
        0.85 + Math.random() * 0.45,
        heavy ? 1.15 : 0.72,
        heavy ? 0xfff3e0 : 0xffe8c8,
      );
    }
  }

  /**
   * Lively sizzling oil droplets + glowing griddle embers when frying/stirring/scooping kebda!
   */
  public emitKebdaFryBurst(x: number, y: number, z: number, intensity: 'light' | 'strong' = 'strong'): void {
    const oilColors = [0xffb703, 0xfb8500, 0xffe066, 0xf97316, 0xfde047];
    const dropletCount = this.scaledCount(intensity === 'strong' ? 14 : 6, 2);
    for (let i = 0; i < dropletCount; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (intensity === 'strong' ? 0.28 : 0.18) + Math.random() * 0.36;
      this.allocate(
        'spark',
        x + (Math.random() - 0.5) * 0.15,
        y + 0.03,
        z + (Math.random() - 0.5) * 0.15,
        Math.cos(ang) * spd,
        (intensity === 'strong' ? 0.52 : 0.36) + Math.random() * 0.42,
        Math.sin(ang) * spd,
        0.34 + Math.random() * 0.22,
        intensity === 'strong' ? 0.44 : 0.32,
        oilColors[i % oilColors.length],
      );
    }
    this.emitSteam(x, y + 0.025, z, intensity === 'strong');
  }

  public emitSizzleBurst(x: number, y: number, z: number): void {
    this.emitKebdaFryBurst(x, y, z, 'strong');
  }

  public emitSpices(x: number, y: number, z: number): void {
    const colors = [0xd97706, 0xb91c1c, 0x22c55e, 0xeab308];
    const count = this.scaledCount(16, 4);
    for (let i = 0; i < count; i += 1) {
      this.allocate(
        'spice',
        x + (Math.random() - 0.5) * 0.16,
        y + 0.22 + Math.random() * 0.08,
        z + (Math.random() - 0.5) * 0.14,
        (Math.random() - 0.5) * 0.18,
        -0.55 - Math.random() * 0.35,
        (Math.random() - 0.5) * 0.18,
        0.45 + Math.random() * 0.2,
        0.34,
        colors[i % colors.length],
      );
    }
  }

  public reset(): void {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      const p = this.slots[i];
      if (!p.active) continue;
      p.active = false;
      p.age = 0;
      p.py = -10;
      _dummy.position.set(0, -10, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Fiery red chili flakes + spicy ember sparks when sprinkling/completing shatta (شطة نار)!
   */
  public emitChiliFlakes(x: number, y: number, z: number, heavy = false): void {
    const flakeColors = [0xef4444, 0xdc2626, 0xb91c1c, 0xf97316];
    const flakeCount = this.scaledCount(heavy ? 18 : 7, 2);
    for (let i = 0; i < flakeCount; i += 1) {
      this.allocate(
        'spice',
        x + (Math.random() - 0.5) * (heavy ? 0.18 : 0.12),
        y + (heavy ? 0.18 : 0.13) + Math.random() * 0.05,
        z + (Math.random() - 0.5) * (heavy ? 0.16 : 0.1),
        (Math.random() - 0.5) * (heavy ? 0.26 : 0.16),
        -0.46 - Math.random() * 0.28,
        (Math.random() - 0.5) * (heavy ? 0.24 : 0.16),
        0.38 + Math.random() * 0.18,
        heavy ? 0.38 : 0.3,
        flakeColors[i % flakeColors.length],
      );
    }
    if (heavy) {
      const sparkColors = [0xef4444, 0xf97316, 0xfacc15];
      const sparkCount = this.scaledCount(10, 3);
      for (let i = 0; i < sparkCount; i += 1) {
        const ang = (i / sparkCount) * Math.PI * 2 + Math.random() * 0.25;
        const spd = 0.26 + Math.random() * 0.32;
        this.allocate(
          'spark',
          x,
          y + 0.06,
          z,
          Math.cos(ang) * spd,
          0.48 + Math.random() * 0.34,
          Math.sin(ang) * spd,
          0.42 + Math.random() * 0.18,
          0.4,
          sparkColors[i % sparkColors.length],
        );
      }
    }
  }

  public emitSmoke(x: number, y: number, z: number, charred = false): void {
    const count = charred ? 4 : 2;
    const colorHex = charred ? 0x18181b : 0x52525b;
    for (let i = 0; i < count; i += 1) {
      this.allocate(
        'steam',
        x + (Math.random() - 0.5) * 0.15,
        y + 0.03,
        z + (Math.random() - 0.5) * 0.15,
        (Math.random() - 0.5) * 0.1,
        (charred ? 0.34 : 0.28) + Math.random() * 0.18,
        (Math.random() - 0.5) * 0.08,
        charred ? 1.25 : 0.95,
        charred ? 1.45 : 1.05,
        colorHex,
      );
    }
  }

  public emitPyrosolMist(x: number, y: number, z: number): void {
    const colors = [0xe0f7fa, 0xf0fdfa, 0xbae6fd, 0xffffff];
    for (let i = 0; i < 18; i += 1) {
      const spreadX = (Math.random() - 0.5) * 0.72;
      const spreadZ = (Math.random() - 0.5) * 0.32;
      this.allocate(
        'steam',
        x + spreadX * 0.35,
        y + 0.08 + (Math.random() - 0.5) * 0.1,
        z + spreadZ * 0.4,
        -0.45 + spreadX * 1.1,
        0.16 + Math.random() * 0.22,
        -0.32 + spreadZ * 0.8,
        0.48 + Math.random() * 0.28,
        0.72 + Math.random() * 0.4,
        colors[i % colors.length],
      );
    }
  }

  public emitCelebrate(x: number, y: number, z: number): void {
    const colors = [0xffd54f, 0xff8a65, 0x4db6ac, 0xfff176];
    for (let i = 0; i < 18; i += 1) {
      const ang = (i / 18) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 0.5 + Math.random() * 0.6;
      this.allocate(
        'celebrate',
        x,
        y,
        z,
        Math.cos(ang) * spd,
        0.8 + Math.random() * 0.7,
        Math.sin(ang) * spd,
        0.65 + Math.random() * 0.25,
        0.65,
        colors[i % colors.length],
      );
    }
  }

  public emitGoldHype(x: number, y: number, z: number): void {
    const colors = [0xfef08a, 0xfacc15, 0xf59e0b, 0xffffff];
    for (let i = 0; i < 24; i += 1) {
      const ang = (i / 24) * Math.PI * 2 + Math.random() * 0.18;
      const spd = 0.55 + Math.random() * 0.75;
      this.allocate(
        'celebrate',
        x,
        y,
        z,
        Math.cos(ang) * spd,
        1.0 + Math.random() * 0.75,
        Math.sin(ang) * spd,
        0.85 + Math.random() * 0.3,
        0.78,
        colors[i % colors.length],
      );
    }
  }

  public emitBonkStars(x: number, y: number, z: number): void {
    const colors = [0xfde047, 0xfbbf24, 0xfef9c3, 0xf97316, 0xef4444];
    for (let i = 0; i < 22; i += 1) {
      const ang = (i / 22) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 0.65 + Math.random() * 0.85;
      this.allocate(
        'celebrate',
        x,
        y,
        z,
        Math.cos(ang) * spd,
        0.95 + Math.random() * 0.9,
        Math.sin(ang) * spd,
        0.65 + Math.random() * 0.25,
        0.92,
        colors[i % colors.length],
      );
    }
  }

  public update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      const p = this.slots[i];
      if (!p.active) continue;
      dirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _dummy.position.set(0, -10, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        this.mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const t = p.age / p.life;
      if (p.kind === 'spark' || p.kind === 'celebrate') {
        p.vy -= 2.2 * dt;
      } else if (p.kind === 'spice') {
        p.vy -= 1.5 * dt;
      } else {
        // steam drifts gently upward and expands then fades
        p.vx += Math.sin(p.age * 5 + i) * 0.08 * dt;
      }

      p.px += p.vx * dt;
      p.py += p.vy * dt;
      p.pz += p.vz * dt;
      p.rotY += p.rotSpeed * dt;

      let s = p.baseScale;
      if (p.kind === 'steam') {
        s *= t < 0.25 ? t * 4 : (1 - t) * 1.45;
      } else {
        s *= 1 - t * 0.8;
      }

      _dummy.position.set(p.px, p.py, p.pz);
      _dummy.rotation.set(p.rotY * 0.5, p.rotY, 0);
      _dummy.scale.setScalar(Math.max(0.001, s));
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }

    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
