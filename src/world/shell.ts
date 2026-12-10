import * as THREE from 'three';
import { ceilingMaterial, color, darkMetal, emissive, floorMaterial, wallMaterial } from '../engine/materials';
import { box, texBox, texPlane, type BuildCtx } from './kit';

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
  group.add(floor);

  if (o.ceiling !== false) {
    const ceil = new THREE.Mesh(texPlane(w, d, 0.7), ceilingMaterial(theme));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(cx, H, cz);
    group.add(ceil);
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
      group.add(m);
      interact.addBlocker(m);
      collision.add(`wall_${ctx.room}_${side}_${segIdx++}`, horizontal ? a : fixed - WALL_T / 2, horizontal ? b : fixed + WALL_T / 2, horizontal ? fixed - WALL_T / 2 : a, horizontal ? fixed + WALL_T / 2 : b);
      // süpürgelik ve vurgu şeridi (iç yüze doğru)
      const inward = side === 'N' ? 1 : side === 'S' ? -1 : side === 'W' ? 1 : -1;
      const off = (WALL_T / 2 + 0.03) * inward;
      const bx = horizontal ? mid : fixed + off;
      const bz = horizontal ? fixed + off : mid;
      box(group, horizontal ? l : 0.08, 0.28, horizontal ? 0.08 : l, trimMat, bx, 0.14, bz, { cast: false });
      box(group, horizontal ? l : 0.04, 0.07, horizontal ? 0.04 : l, stripMat, bx, stripY, bz, { cast: false, receive: false });
    }
    // kapı üstü (lento)
    for (const op of ops) {
      const lh = H - op.height;
      if (lh <= 0.02) continue;
      const geo = texBox(horizontal ? op.width : WALL_T, lh, horizontal ? WALL_T : op.width, 1 / 3);
      const m = new THREE.Mesh(geo, wallMat);
      m.position.set(horizontal ? op.center : fixed, op.height + lh / 2, horizontal ? fixed : op.center);
      m.receiveShadow = true;
      group.add(m);
      // çerçeve
      const fr = color(0x3b4452, 0.5, 0.7);
      const t = 0.18;
      const px = horizontal ? op.center - op.width / 2 - t / 2 : fixed;
      const pz = horizontal ? fixed : op.center - op.width / 2 - t / 2;
      const qx = horizontal ? op.center + op.width / 2 + t / 2 : fixed;
      const qz = horizontal ? fixed : op.center + op.width / 2 + t / 2;
      box(group, horizontal ? t : WALL_T + 0.12, op.height, horizontal ? WALL_T + 0.12 : t, fr, px, op.height / 2, pz);
      box(group, horizontal ? t : WALL_T + 0.12, op.height, horizontal ? WALL_T + 0.12 : t, fr, qx, op.height / 2, qz);
      box(group, horizontal ? op.width + t * 2 : WALL_T + 0.12, 0.2, horizontal ? WALL_T + 0.12 : op.width + t * 2, fr, horizontal ? op.center : fixed, op.height + 0.1, horizontal ? fixed : op.center);
    }
  }
}
