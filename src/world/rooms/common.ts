import * as THREE from 'three';
import { darkMetal, emissive, metal } from '../../engine/materials';
import * as TEX from '../../engine/textures';
import { anchor, box, type BuildCtx } from '../kit';
import { CORRIDORS, LAB_OPENING, RECTS, DOOR_POS, type LabRoom } from '../layout';
import { buildShell, type Opening } from '../shell';
import { floorDecal, pipeRun, wallSign } from '../props';
import { LAB_META } from '../../core/types';

/** Laboratuvar odası kabuğu + koridoru birlikte kurar. */
export function buildLabShell(ctx: BuildCtx, room: LabRoom, height: number, extraOpenings: Opening[] = []): void {
  const r = RECTS[room];
  const op = LAB_OPENING[room];
  buildShell(ctx, r, { height, openings: [{ side: op.side, center: op.center, width: 4, height: 3.7 }, ...extraOpenings] });
  buildCorridor(ctx, room);
}

export function buildCorridor(ctx: BuildCtx, room: LabRoom): void {
  const c = CORRIDORS[room];
  const horizontal = c.x1 - c.x0 > c.z1 - c.z0; // x boyunca uzanır
  buildShell(ctx, c, { height: 3.8, sides: horizontal ? ['N', 'S'] : ['W', 'E'], stripY: 3.3 });
  const cx = (c.x0 + c.x1) / 2;
  const cz = (c.z0 + c.z1) / 2;
  // tavan lambaları
  const lm = emissive(ctx.theme.accentHex, 1.8);
  const n = 2;
  for (let i = 0; i < n; i++) {
    const px = horizontal ? c.x0 + ((c.x1 - c.x0) * (i + 0.5)) / n : cx;
    const pz = horizontal ? cz : c.z0 + ((c.z1 - c.z0) * (i + 0.5)) / n;
    box(ctx.group, horizontal ? 1.4 : 0.5, 0.06, horizontal ? 0.5 : 1.4, darkMetal(), px, 3.75, pz, { cast: false });
    box(ctx.group, horizontal ? 1.2 : 0.34, 0.04, horizontal ? 0.34 : 1.2, lm, px, 3.72, pz, { cast: false, receive: false });
  }
  anchor(ctx, cx, 3.2, cz, 10, 11);
  // zemin yön oku
  const arrow = TEX.arrowStrip('#' + ctx.theme.accentHex.toString(16).padStart(6, '0'));
  // ok laba doğru işaret etmeli: texture yukarı = -z yönü varsayılır
  const toLabDir = new THREE.Vector2(Math.sign(DOOR_POS[room].x - 0) , 0);
  void toLabDir;
  const len = horizontal ? c.x1 - c.x0 : c.z1 - c.z0;
  for (let i = 0; i < 2; i++) {
    const t = (i + 0.5) / 2;
    const px = horizontal ? c.x0 + (c.x1 - c.x0) * t : cx;
    const pz = horizontal ? cz : c.z0 + (c.z1 - c.z0) * t;
    // kapı konumundan uzağa = lab yönü
    const d = DOOR_POS[room];
    const awayX = horizontal ? Math.sign(px - d.x) : 0;
    const awayZ = horizontal ? 0 : Math.sign(pz - d.z);
    let rot = 0;
    if (awayX > 0) rot = -Math.PI / 2;
    else if (awayX < 0) rot = Math.PI / 2;
    else if (awayZ > 0) rot = Math.PI;
    else rot = 0;
    floorDecal(ctx.group, arrow, 1.0, 2.0, px, pz, rot, 0.85);
  }
  void len;
  // koridor boruları
  const pm = metal(0x5d6573, 0.5);
  if (horizontal) {
    pipeRun(ctx, new THREE.Vector3(c.x0, 3.5, c.z0 + 0.35), new THREE.Vector3(c.x1, 3.5, c.z0 + 0.35), 0.07, pm);
    pipeRun(ctx, new THREE.Vector3(c.x0, 3.35, c.z1 - 0.35), new THREE.Vector3(c.x1, 3.35, c.z1 - 0.35), 0.05, pm);
  } else {
    pipeRun(ctx, new THREE.Vector3(c.x0 + 0.35, 3.5, c.z0), new THREE.Vector3(c.x0 + 0.35, 3.5, c.z1), 0.07, pm);
    pipeRun(ctx, new THREE.Vector3(c.x1 - 0.35, 3.35, c.z0), new THREE.Vector3(c.x1 - 0.35, 3.35, c.z1), 0.05, pm);
  }
  // koridor tabelası (lab girişi yakınında, yan duvarda)
  const meta = LAB_META[room === 'control' ? 'final' : room];
  const css = meta.color;
  if (horizontal) {
    const labSide = room === 'math' ? c.x0 + 1.3 : c.x1 - 1.3;
    wallSign(ctx.group, meta.name.toUpperCase(), undefined, labSide, 2.35, c.z0 + 0.26, 0, css, 2.4, 0.5);
  } else {
    const labSide = room === 'control' ? c.z0 + 1.3 : c.z1 - 1.3;
    wallSign(ctx.group, meta.name.toUpperCase(), undefined, c.x0 + 0.26, 2.35, labSide, Math.PI / 2, css, 2.4, 0.5);
  }
}
