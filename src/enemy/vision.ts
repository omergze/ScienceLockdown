/** Robot görüş ve işitme modeli. Katı geometrinin arkası asla görülmez. */
import type { CollisionWorld } from '../engine/collision';

export interface VisionParams {
  range: number;
  /** Toplam görüş açısı (radyan). */
  fov: number;
  /** Bu mesafede açı dışında da fark eder (yanından geçince). */
  proximity: number;
}

export interface Observer {
  x: number;
  z: number;
  /** yaw: 0 → −Z */
  heading: number;
}

export interface Watched {
  x: number;
  z: number;
  crouching: boolean;
  hidden: boolean;
}

/** Ayakta duran oyuncuyu yalnız yüksek engeller, çömeleni alçak eşyalar da gizler. */
export const sightHeight = (crouching: boolean): number => (crouching ? 0.75 : 1.5);

export function canSee(o: Observer, t: Watched, p: VisionParams, collision: CollisionWorld): boolean {
  if (t.hidden) return false;
  const dx = t.x - o.x;
  const dz = t.z - o.z;
  const d = Math.hypot(dx, dz);
  const range = p.range * (t.crouching ? 0.68 : 1);
  if (d > range) return false;
  if (d > p.proximity) {
    const bearing = Math.atan2(-dx, -dz);
    const off = Math.abs(Math.atan2(Math.sin(bearing - o.heading), Math.cos(bearing - o.heading)));
    if (off > p.fov / 2) return false;
  }
  return !collision.segmentBlocked(o.x, o.z, t.x, t.z, sightHeight(t.crouching));
}

export type NoiseKind = 'silent' | 'walk' | 'run';

export function canHear(o: { x: number; z: number }, t: { x: number; z: number }, noise: NoiseKind, runRadius: number, walkRadius: number, collision: CollisionWorld): boolean {
  if (noise === 'silent') return false;
  let radius = noise === 'run' ? runRadius : walkRadius;
  // duvar arkasından sesler boğuklaşır
  if (collision.segmentBlocked(o.x, o.z, t.x, t.z, 2.5)) radius *= 0.45;
  return Math.hypot(t.x - o.x, t.z - o.z) <= radius;
}

/** Görsel koni için: verilen yönde görüşün kesildiği mesafe. */
export function sightDistance(x: number, z: number, angle: number, max: number, collision: CollisionWorld): number {
  const dx = -Math.sin(angle);
  const dz = -Math.cos(angle);
  if (!collision.segmentBlocked(x, z, x + dx * max, z + dz * max, 1.5)) return max;
  let lo = 0;
  let hi = max;
  for (let i = 0; i < 7; i++) {
    const mid = (lo + hi) / 2;
    if (collision.segmentBlocked(x, z, x + dx * mid, z + dz * mid, 1.5)) hi = mid;
    else lo = mid;
  }
  return lo;
}
