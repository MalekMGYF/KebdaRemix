import React, { useEffect, useRef } from 'react';
import { MiniMapBlip } from './storyTypes';

interface StoryMiniMapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  blips: readonly MiniMapBlip[];
  size?: number;
}

const DEFAULT_MAP_SIZE = 92;
const WORLD_RADIUS = 76; // meters visible from center to rim

// Road & walkable street network matching the dense Cairo neighborhood + perimeter avenues
const ROAD_SEGMENTS: readonly {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  isAlley?: boolean;
}[] = [
  // Wide 11m Perimeter Ring Avenues (Tuk-Tuk driving roads)
  { x1: -52.5, z1: -52, x2: 80, z2: -52, width: 11 },
  { x1: -52.5, z1: 45, x2: 52.5, z2: 45, width: 11 },
  { x1: -47, z1: -57, x2: -47, z2: 51, width: 11 },
  { x1: 47, z1: -57, x2: 47, z2: 51, width: 11 },
  // Feeder stubs to roadblocks
  { x1: -80, z1: 0, x2: -47, z2: 0, width: 9 },
  { x1: 47, z1: 0, x2: 80, z2: 0, width: 9 },
  { x1: 0, z1: -80, x2: 0, z2: -52, width: 9 },
  { x1: 0, z1: 45, x2: 0, z2: 80, width: 9 },
  // Tight 9.8m Main Market Street (شارع السوق الشعبي)
  { x1: -42, z1: 0, x2: 42, z2: 0, width: 9.8, isAlley: true },
  // Walkable 6.4m Side & Cross Alleys cutting between Cairo building blocks
  { x1: -21, z1: -46.5, x2: -21, z2: 39.5, width: 6.4, isAlley: true },
  { x1: 21, z1: -46.5, x2: 21, z2: 39.5, width: 6.4, isAlley: true },
  { x1: -41.5, z1: 21.5, x2: 41.5, z2: 21.5, width: 6.4, isAlley: true },
  { x1: -41.5, z1: -21.5, x2: 41.5, z2: -21.5, width: 6.4, isAlley: true },
];

// Dense Cairo apartment building block footprints framing Market Street & side alleys
const CITY_BLOCK_RECTS: readonly [number, number, number, number][] = [
  [-38, -18.5, 13.8, 13.6], // NW Market Block
  [-17.8, -18.5, 35.6, 13.6], // N Central Market Block
  [24.2, -18.5, 13.8, 13.6], // NE Market Block
  [-38, 4.9, 13.8, 13.6], // SW Market Block
  [-17.8, 4.9, 35.6, 13.6], // S Central Market Block
  [24.2, 4.9, 13.8, 13.6], // SE Market Block
  [-38, 25.0, 13.8, 12.0], // SW Inner Block
  [-17.8, 25.0, 35.6, 12.0], // S Inner Block
  [24.2, 25.0, 13.8, 12.0], // SE Inner Block
  [-38, -43.0, 13.8, 18.0], // NW Inner Block
  [-17.8, -43.0, 30.0, 18.0], // N Inner Block
];

const BLIP_COLORS: Record<MiniMapBlip['kind'], string> = {
  work: '#f97316', // Orange (🔥 Work / Cart)
  home: '#38bdf8', // Blue (🛏️ Home / Sleep)
  shop: '#22c55e', // Green (🛒 Shops)
  broker: '#a855f7', // Purple (🏠 Broker)
  quest: '#facc15', // Gold (⭐ Active Quest Target)
};

/**
 * Circular dark-brown/gold Mini-Map Radar (110px × 110px) drawn on crisp 2D canvas.
 * Smoothly rotates with the player's camera yaw so forward is always UP on the radar.
 */
export const StoryMiniMap: React.FC<StoryMiniMapProps> = ({
  playerX,
  playerZ,
  playerYaw,
  blips,
  size = DEFAULT_MAP_SIZE,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const half = size / 2;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    // Circular radar clip
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    // Warm dark Cairo parchment/earth backdrop
    ctx.fillStyle = '#24170f';
    ctx.fillRect(0, 0, size, size);

    // Subtle radar distance rings
    ctx.strokeStyle = 'rgba(230, 179, 90, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(half, half, half * 0.48, 0, Math.PI * 2);
    ctx.stroke();

    const scale = (half - 5) / WORLD_RADIUS;
    // Rotate map by +playerYaw so camera forward (-sin(yaw), -cos(yaw)) points straight UP (-Y)
    const cosY = Math.cos(playerYaw);
    const sinY = Math.sin(playerYaw);

    const worldToMap = (wx: number, wz: number): [number, number] => {
      const dx = wx - playerX;
      const dz = wz - playerZ;
      const rx = dx * cosY - dz * sinY;
      const rz = dx * sinY + dz * cosY;
      return [half + rx * scale, half + rz * scale];
    };

    // Draw dense Cairo building block silhouettes
    ctx.fillStyle = '#3b281c';
    ctx.strokeStyle = 'rgba(230, 179, 90, 0.22)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < CITY_BLOCK_RECTS.length; i += 1) {
      const [bx, bz, bw, bd] = CITY_BLOCK_RECTS[i];
      const [p1x, p1y] = worldToMap(bx, bz);
      const [p2x, p2y] = worldToMap(bx + bw, bz);
      const [p3x, p3y] = worldToMap(bx + bw, bz + bd);
      const [p4x, p4y] = worldToMap(bx, bz + bd);
      ctx.beginPath();
      ctx.moveTo(p1x, p1y);
      ctx.lineTo(p2x, p2y);
      ctx.lineTo(p3x, p3y);
      ctx.lineTo(p4x, p4y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Draw perimeter avenues, Market Street & walkable side alleys
    ctx.lineCap = 'butt';
    for (let i = 0; i < ROAD_SEGMENTS.length; i += 1) {
      const seg = ROAD_SEGMENTS[i];
      const [mx1, my1] = worldToMap(seg.x1, seg.z1);
      const [mx2, my2] = worldToMap(seg.x2, seg.z2);
      ctx.strokeStyle = seg.isAlley ? '#6c543e' : '#534134';
      ctx.lineWidth = Math.max(2.2, seg.width * scale);
      ctx.beginPath();
      ctx.moveTo(mx1, my1);
      ctx.lineTo(mx2, my2);
      ctx.stroke();
    }

    // Draw blips (clamp quest target to rim so player always sees direction!)
    const nowSec = performance.now() * 0.004;
    for (let i = 0; i < blips.length; i += 1) {
      const blip = blips[i];
      let [bx, by] = worldToMap(blip.x, blip.z);
      const dx = bx - half;
      const dy = by - half;
      const dist = Math.hypot(dx, dy);
      const maxDist = half - 8;

      if (dist > maxDist) {
        if (blip.kind !== 'quest' && blip.kind !== 'home' && blip.kind !== 'work') {
          continue;
        }
        bx = half + (dx / dist) * maxDist;
        by = half + (dy / dist) * maxDist;
      }

      const color = BLIP_COLORS[blip.kind];
      if (blip.kind === 'quest') {
        const ringR = 5 + Math.sin(nowSec * 2.2) * 1.8;
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx, by, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = '#1b0f08';
      ctx.beginPath();
      ctx.arc(bx, by, blip.kind === 'quest' ? 4.4 : 3.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(bx, by, blip.kind === 'quest' ? 3.4 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center Player Directional Arrow (always pointing straight up)
    ctx.fillStyle = '#ffd966';
    ctx.strokeStyle = '#1c0f08';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(half, half - 6);
    ctx.lineTo(half + 4.4, half + 4.5);
    ctx.lineTo(half, half + 2.1);
    ctx.lineTo(half - 4.4, half + 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }, [playerX, playerZ, playerYaw, blips, size, half]);

  return (
    <div
      data-story-minimap="true"
      className="relative rounded-full border-[2.5px] border-[#e6b35a] bg-[#1c1009] shadow-[0_8px_20px_rgba(0,0,0,0.65)] overflow-hidden shrink-0"
      style={{ width: size, height: size }}
      aria-label="خريطة المدينة المصغرة"
    >
      <canvas ref={canvasRef} style={{ width: size, height: size, display: 'block' }} />
      {/* Mini legend indicator N */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 text-[8px] font-black text-[#ffd966]/80"
      >
        ▲
      </span>
    </div>
  );
};
