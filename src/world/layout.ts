import type { RoomId } from '../core/types';
import type { Rect } from './shell';

export const RECTS: Record<RoomId, Rect> = {
  hub: { x0: -12, x1: 12, z0: -6, z1: 6 },
  math: { x0: -40, x1: -18, z0: -10, z1: 10 },
  physics: { x0: 18, x1: 40, z0: -10, z1: 10 },
  biology: { x0: -19, x1: -1, z0: 12, z1: 32 },
  chemistry: { x0: 1, x1: 19, z0: 12, z1: 32 },
  control: { x0: -12, x1: 12, z0: -34, z1: -12 },
};

export type LabRoom = Exclude<RoomId, 'hub'>;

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
};
