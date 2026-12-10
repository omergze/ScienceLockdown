import type { LabRoomId, RoomId } from '../core/types';
import type { Rect } from './shell';

export const RECTS: Record<RoomId, Rect> = {
  hub: { x0: -12, x1: 12, z0: -6, z1: 6 },
  math: { x0: -40, x1: -18, z0: -10, z1: 10 },
  physics: { x0: 18, x1: 40, z0: -10, z1: 10 },
  biology: { x0: -19, x1: -1, z0: 12, z1: 32 },
  chemistry: { x0: 1, x1: 19, z0: 12, z1: 32 },
  control: { x0: -12, x1: 12, z0: -34, z1: -12 },
  // Servis Kanadı (kuzeybatı). Komşu iç alanlar arasında 0,5 m'lik ortak duvar vardır.
  service: { x0: -31, x1: -13, z0: -18.5, z1: -12.5 },
  security: { x0: -39, x1: -31.5, z0: -19, z1: -11.5 },
  maintenance: { x0: -29, x1: -13, z0: -33, z1: -19 },
  archive: { x0: -39, x1: -29.5, z0: -30, z1: -19.5 },
};

/** Ana koridordan Servis Kanadı'na giden L biçimli güvenli geçit. */
export const CONNECTOR: Rect[] = [
  { x0: -16.5, x1: -12, z0: -5.6, z1: -3.0 },
  { x0: -16.5, x1: -13.5, z0: -12.5, z1: -5.6 },
];

/** Robotların dolaşabildiği ve oyuncunun yakalanabildiği alanlar. */
export const DANGER_ZONES: Rect[] = [RECTS.service, RECTS.maintenance, { x0: -26.9, x1: -25.1, z0: -19, z1: -18.5 }, { x0: -17.9, x1: -16.1, z0: -19, z1: -18.5 }];

export const inRect = (r: Rect, x: number, z: number, m = 0): boolean => x >= r.x0 - m && x <= r.x1 + m && z >= r.z0 - m && z <= r.z1 + m;
export const isDangerZone = (x: number, z: number): boolean => DANGER_ZONES.some((r) => inRect(r, x, z));

export type LabRoom = LabRoomId;

export const CORRIDORS: Record<LabRoom, Rect> = {
  math: { x0: -18, x1: -12, z0: -2, z1: 2 },
  physics: { x0: 12, x1: 18, z0: -2, z1: 2 },
  biology: { x0: -9, x1: -5, z0: 6, z1: 12 },
  chemistry: { x0: 5, x1: 9, z0: 6, z1: 12 },
  control: { x0: -2, x1: 2, z0: -12, z1: -6 },
};

export const DOOR_POS: Record<LabRoom, { x: number; z: number; wall: 'x' | 'z' }> = {
  math: { x: -12, z: 0, wall: 'z' },
  physics: { x: 12, z: 0, wall: 'z' },
  biology: { x: -7, z: 6, wall: 'x' },
  chemistry: { x: 7, z: 6, wall: 'x' },
  control: { x: 0, z: -6, wall: 'x' },
};

/** Koridorun lab tarafındaki duvar açıklığı. */
export const LAB_OPENING: Record<LabRoom, { side: 'N' | 'S' | 'E' | 'W'; center: number }> = {
  math: { side: 'E', center: 0 },
  physics: { side: 'W', center: 0 },
  biology: { side: 'N', center: -7 },
  chemistry: { side: 'N', center: 7 },
  control: { side: 'S', center: 0 },
};

export const HUB_OPENINGS = [
  { side: 'W' as const, center: 0, width: 4, height: 3.7 },
  { side: 'W' as const, center: -4.3, width: 2.6, height: 3.4 },
  { side: 'E' as const, center: 0, width: 4, height: 3.7 },
  { side: 'N' as const, center: 0, width: 4, height: 3.7 },
  { side: 'S' as const, center: -7, width: 4, height: 3.7 },
  { side: 'S' as const, center: 7, width: 4, height: 3.7 },
];

/** Her oda için oyuncunun doğacağı güvenli nokta (kapı içi). */
export const ROOM_SPAWN: Record<RoomId, { x: number; z: number; yaw: number }> = {
  hub: { x: 0, z: 4.4, yaw: 0 },
  math: { x: -20, z: 0, yaw: Math.PI / 2 },
  physics: { x: 20, z: 0, yaw: -Math.PI / 2 },
  biology: { x: -7, z: 14, yaw: Math.PI },
  chemistry: { x: 7, z: 14, yaw: Math.PI },
  control: { x: 0, z: -14, yaw: 0 },
  service: { x: -15, z: -9.5, yaw: 0 },
  security: { x: -33, z: -15.5, yaw: Math.PI / 2 },
  maintenance: { x: -17, z: -20.4, yaw: 0 },
  archive: { x: -31, z: -25, yaw: Math.PI / 2 },
};
