import * as THREE from 'three';
import { ceilingMaterial, color, darkMetal, emissive, floorMaterial, shadeMat, wallMaterial } from '../engine/materials';
import { box, mesh, planeGeo, still, texBox, texPlane, type BuildCtx } from './kit';

export interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}
export interface Opening {
  side: 'N' | 'S' | 'E' | 'W';
  center: number;
  width: number;
  height: number;
}

export const WALL_T = 0.5;

export interface ShellOpts {
  height: number;
  sides?: ('N' | 'S' | 'E' | 'W')[];
  openings?: Opening[];
  ceiling?: boolean;
  /** Vurgu şeridi yüksekliği */
  stripY?: number;
}

type Side = 'N' | 'S' | 'E' | 'W';
/** Karartma şeridinin koyu kenarı duvara bakacak şekilde döndürme açısı. */
const FLOOR_TURN: Record<Side, number> = { N: 0, S: Math.PI, W: Math.PI / 2, E: -Math.PI / 2 };
const CEIL_TURN: Record<Side, number> = { N: Math.PI, S: 0, W: Math.PI / 2, E: -Math.PI / 2 };
const AO_W = 0.8;

/** Duvar dibinde (ve istenirse tavan birleşiminde) yumuşak köşe gölgesi. (x,z) duvarın iç yüzündeki orta nokta. */
function cornerShade(parent: THREE.Object3D, side: Side, x: number, z: number, len: number, ceilingY?: number): void {
  const dx = side === 'W' ? 1 : side === 'E' ? -1 : 0;
  const dz = side === 'N' ? 1 : side === 'S' ? -1 : 0;
  const place = (y: number, pitch: number, turn: number) => {
    const m = still(mesh(parent, planeGeo(len, AO_W), shadeMat('edge'), x + (dx * AO_W) / 2, y, z + (dz * AO_W) / 2, { cast: false, receive: false }));
    m.rotation.set(pitch, 0, turn);
  };
  place(0.008, -Math.PI / 2, FLOOR_TURN[side]);
  if (ceilingY !== undefined) place(ceilingY - 0.008, Math.PI / 2, CEIL_TURN[side]);
}

/** Zemin hizasında havalandırma menfezi. */
function ventGrille(parent: THREE.Object3D, x: number, z: number, horizontal: boolean): void {
  const frame = color(0x39414d, 0.45, 0.7);
  const slat = color(0x11151b, 0.7, 0.4);
  still(box(parent, horizontal ? 0.9 : 0.05, 0.34, horizontal ? 0.05 : 0.9, frame, x, 0.56, z, { cast: false }));
  for (let i = 0; i < 4; i++) still(box(parent, horizontal ? 0.76 : 0.062, 0.03, horizontal ? 0.062 : 0.76, slat, x, 0.46 + i * 0.07, z, { cast: false }));
}

/** Zemin, tavan, duvarlar (kapı boşluklu), süpürgelik ve vurgu şeridi. */
export function buildShell(ctx: BuildCtx, r: Rect, o: ShellOpts): void {
  const { group, theme, collision, interact } = ctx;
  const w = r.x1 - r.x0;
  const d = r.z1 - r.z0;
  const cx = (r.x0 + r.x1) / 2;
  const cz = (r.z0 + r.z1) / 2;
  const H = o.height;

  // zemin
  const floor = new THREE.Mesh(texPlane(w, d, 0.5), floorMaterial(theme));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, 0, cz);
  floor.receiveShadow = true;
  group.add(still(floor));

  if (o.ceiling !== false) {
    const ceil = new THREE.Mesh(texPlane(w, d, 0.7), ceilingMaterial(theme));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(cx, H, cz);
    group.add(still(ceil));
  }

  const wallMat = wallMaterial(theme);
  const trimMat = darkMetal();
  const stripMat = emissive(theme.accentHex, 1.3);
  const sides = o.sides ?? ['N', 'S', 'E', 'W'];
  const stripY = o.stripY ?? Math.min(H - 0.5, 3.4);

  for (const side of sides) {
    const horizontal = side === 'N' || side === 'S'; // duvar x boyunca uzanır
    const len = horizontal ? w + WALL_T * 2 : d + WALL_T * 2;
    const start = horizontal ? r.x0 - WALL_T : r.z0 - WALL_T;
    const ops = (o.openings ?? []).filter((op) => op.side === side).sort((a, b) => a.center - b.center);
    // segment aralıkları
    const segs: [number, number][] = [];
    let cur = start;
    for (const op of ops) {
      const a = op.center - op.width / 2;
      const b = op.center + op.width / 2;
      if (a > cur) segs.push([cur, a]);
      cur = b;
    }
    segs.push([cur, start + len]);
    const fixed = side === 'N' ? r.z0 - WALL_T / 2 : side === 'S' ? r.z1 + WALL_T / 2 : side === 'W' ? r.x0 - WALL_T / 2 : r.x1 + WALL_T / 2;
    let segIdx = 0;
    for (const [a, b] of segs) {
      const l = b - a;
      if (l < 0.05) continue;
      const mid = (a + b) / 2;
      const geo = texBox(horizontal ? l : WALL_T, H, horizontal ? WALL_T : l, 1 / 3);
      const m = new THREE.Mesh(geo, wallMat);
      m.position.set(horizontal ? mid : fixed, H / 2, horizontal ? fixed : mid);
      m.receiveShadow = true;
      m.castShadow = false;
      group.add(still(m));
      interact.addBlocker(m);
      collision.add(`wall_${ctx.room}_${side}_${segIdx++}`, horizontal ? a : fixed - WALL_T / 2, horizontal ? b : fixed + WALL_T / 2, horizontal ? fixed - WALL_T / 2 : a, horizontal ? fixed + WALL_T / 2 : b);
      // süpürgelik ve vurgu şeridi (iç yüze doğru)
      const inward = side === 'N' ? 1 : side === 'S' ? -1 : side === 'W' ? 1 : -1;
      const off = (WALL_T / 2 + 0.03) * inward;
      const bx = horizontal ? mid : fixed + off;
      const bz = horizontal ? fixed + off : mid;
      still(box(group, horizontal ? l : 0.08, 0.28, horizontal ? 0.08 : l, trimMat, bx, 0.14, bz, { cast: false }));
      still(box(group, horizontal ? l : 0.04, 0.07, horizontal ? 0.04 : l, stripMat, bx, stripY, bz, { cast: false, receive: false }));
      const face = fixed + (WALL_T / 2) * inward;
      const ia = Math.max(a, horizontal ? r.x0 : r.z0);
      const ib = Math.min(b, horizontal ? r.x1 : r.z1);
      if (ib - ia < 0.1) continue;
      cornerShade(group, side, horizontal ? (ia + ib) / 2 : face, horizontal ? face : (ia + ib) / 2, ib - ia, o.ceiling !== false ? H : undefined);
      const vents = Math.floor((ib - ia) / 6.5);
      for (let v = 0; v < vents; v++) {
        const at = ia + ((ib - ia) * (v + 0.5)) / vents;
        ventGrille(group, horizontal ? at : face + 0.03 * inward, horizontal ? face + 0.03 * inward : at, horizontal);
      }
    }
    // kapı üstü (lento)
    for (const op of ops) {
      const lh = H - op.height;
      if (lh <= 0.02) continue;
      const geo = texBox(horizontal ? op.width : WALL_T, lh, horizontal ? WALL_T : op.width, 1 / 3);
      const m = new THREE.Mesh(geo, wallMat);
      m.position.set(horizontal ? op.center : fixed, op.height + lh / 2, horizontal ? fixed : op.center);
      m.receiveShadow = true;
      group.add(still(m));
      // çerçeve
      const fr = color(0x3b4452, 0.5, 0.7);
      const t = 0.18;
      const px = horizontal ? op.center - op.width / 2 - t / 2 : fixed;
      const pz = horizontal ? fixed : op.center - op.width / 2 - t / 2;
      const qx = horizontal ? op.center + op.width / 2 + t / 2 : fixed;
      const qz = horizontal ? fixed : op.center + op.width / 2 + t / 2;
      still(box(group, horizontal ? t : WALL_T + 0.12, op.height, horizontal ? WALL_T + 0.12 : t, fr, px, op.height / 2, pz));
      still(box(group, horizontal ? t : WALL_T + 0.12, op.height, horizontal ? WALL_T + 0.12 : t, fr, qx, op.height / 2, qz));
      still(box(group, horizontal ? op.width + t * 2 : WALL_T + 0.12, 0.2, horizontal ? WALL_T + 0.12 : op.width + t * 2, fr, horizontal ? op.center : fixed, op.height + 0.1, horizontal ? fixed : op.center));
    }
  }
  // köşe profilleri
  for (const [sx, cxr] of [['W', r.x0 + 0.08], ['E', r.x1 - 0.08]] as const)
    for (const [sz, czr] of [['N', r.z0 + 0.08], ['S', r.z1 - 0.08]] as const)
      if (sides.includes(sx) && sides.includes(sz)) still(box(group, 0.16, H, 0.16, trimMat, cxr, H / 2, czr, { cast: false }));
}

/** Serbest konumlu duvar parçası: görsel, etkileşim engeli ve (yerden başlıyorsa) çarpışma. */
export function wallBlock(ctx: BuildCtx, x0: number, x1: number, z0: number, z1: number, y1: number, y0 = 0): void {
  const w = x1 - x0;
  const d = z1 - z0;
  const m = new THREE.Mesh(texBox(w, y1 - y0, d, 1 / 3), wallMaterial(ctx.theme));
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.receiveShadow = true;
  m.userData.static = true;
  ctx.group.add(m);
  ctx.interact.addBlocker(m);
  if (y0 === 0) {
    ctx.collision.add(`wb_${ctx.room}_${ctx.collision.boxes.length}`, x0, x1, z0, z1);
    // süpürgelik: duvarın uzun kenarlarında ince koyu bant
    const base = darkMetal();
    box(ctx.group, w + 0.04, 0.2, d + 0.04, base, (x0 + x1) / 2, 0.1, (z0 + z1) / 2, { cast: false }).userData.static = true;
    if (w >= d) {
      cornerShade(ctx.group, 'N', (x0 + x1) / 2, z1, w);
      cornerShade(ctx.group, 'S', (x0 + x1) / 2, z0, w);
    } else {
      cornerShade(ctx.group, 'W', x1, (z0 + z1) / 2, d);
      cornerShade(ctx.group, 'E', x0, (z0 + z1) / 2, d);
    }
  }
}

export function floorAndCeiling(ctx: BuildCtx, r: Rect, height: number): void {
  const w = r.x1 - r.x0;
  const d = r.z1 - r.z0;
  const cx = (r.x0 + r.x1) / 2;
  const cz = (r.z0 + r.z1) / 2;
  const floor = new THREE.Mesh(texPlane(w, d, 0.5), floorMaterial(ctx.theme));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, 0, cz);
  floor.receiveShadow = true;
  floor.userData.static = true;
  const ceil = new THREE.Mesh(texPlane(w, d, 0.7), ceilingMaterial(ctx.theme));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(cx, height, cz);
  ceil.userData.static = true;
  ctx.group.add(floor, ceil);
}
