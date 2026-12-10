/**
 * Etkileşimli mobilyalar. Tüm oyunda aynı kurallar geçerlidir:
 *   kilitli → (anahtar/şifre) → aç → içindekini al → kapat.
 */
import * as THREE from 'three';
import { color, darkMetal, emissive, metal } from '../engine/materials';
import * as TEX from '../engine/textures';
import { box, contactShadow, cyl, glowSprite, proxy, type BuildCtx, type DeviceId } from './kit';
import { tween } from './props';

export interface Loot {
  /** Alındığında işaretlenen bayrak (tekrar alınamaz). */
  flag: string;
  items: string[];
  note?: string;
  label: string;
}

export interface ContainerOpts {
  id: string;
  name: string;
  x: number;
  z: number;
  ry: number;
  /** Anahtarla açılan kilit */
  key?: { item: string; flag: string; lockedText: string };
  /** Panelle (şifre, sembol…) açılan kilit */
  device?: { id: DeviceId; flag: string; verb: string };
  /** Kilit bu bayrak olmadan hiç çalışmaz (ör. elektrik). */
  requires?: { flag: string; text: string };
  loot?: Loot;
}

/** Yerel (x,z) noktasını mobilyanın dönüşüne göre dünya koordinatına çevirir. */
function toWorld(x: number, z: number, ry: number, lx: number, lz: number): [number, number] {
  return [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];
}

function rotatedExtent(w: number, d: number, ry: number): [number, number] {
  const c = Math.abs(Math.cos(ry));
  const s = Math.abs(Math.sin(ry));
  return [c * w + s * d, s * w + c * d];
}

function registerContainer(ctx: BuildCtx, o: ContainerOpts, hit: THREE.Mesh, setOpen: (open: boolean) => void, isDrawer: boolean): void {
  const p = ctx.progress;
  let open = false;
  const set = (v: boolean) => {
    open = v;
    setOpen(v);
  };
  // yeni oyun / kayıt yükleme: her şey kapalı başlar
  ((ctx.extra.resetters ??= []) as (() => void)[]).push(() => set(false));
  const lockedByKey = () => !!o.key && !p.has(o.key.flag);
  const lockedByDevice = () => !!o.device && !p.has(o.device.flag);
  const hasLoot = () => !!o.loot && !p.has(o.loot.flag);
  ctx.interact.register({
    id: o.id,
    room: ctx.room,
    name: () => o.name,
    prompt: () => {
      if (o.requires && !p.has(o.requires.flag)) return 'E — İncele (çalışmıyor)';
      if (lockedByKey()) return p.hasItem(o.key!.item) ? 'E — Anahtarla aç' : 'E — İncele (kilitli)';
      if (lockedByDevice()) return o.device!.verb;
      if (!open) return 'E — Aç';
      if (hasLoot()) return `E — Al: ${o.loot!.label}`;
      return 'E — Kapat';
    },
    proxies: [hit],
    range: 2.9,
    tint: 0xffd27a,
    onInteract: () => {
      if (o.requires && !p.has(o.requires.flag)) {
        ctx.hooks.sfx('doorLock');
        ctx.hooks.notify(o.requires.text, 'warn');
        return;
      }
      if (lockedByKey()) {
        if (!p.hasItem(o.key!.item)) {
          ctx.hooks.sfx('doorLock');
          ctx.hooks.notify(o.key!.lockedText, 'warn');
          return;
        }
        p.useItem(o.key!.item);
        p.setFlag(o.key!.flag);
        ctx.hooks.sfx('unlock');
        set(true);
        ctx.hooks.sfx(isDrawer ? 'drawer' : 'cabinet');
        return;
      }
      if (lockedByDevice()) {
        ctx.hooks.onDevice(o.device!.id);
        return;
      }
      if (open && hasLoot()) {
        p.setFlag(o.loot!.flag);
        ctx.hooks.onLoot(o.loot!.items, o.loot!.note);
        return;
      }
      set(!open);
      ctx.hooks.sfx(isDrawer ? 'drawer' : 'cabinet');
    },
  });
  // panel kilidi çözülünce kapak kendiliğinden açılır
  if (o.device) {
    let was = p.has(o.device.flag);
    ctx.onRefresh.push(() => {
      const now = p.has(o.device!.flag);
      if (now !== was) {
        was = now;
        set(now);
        if (now) ctx.hooks.sfx('cabinet');
      }
    });
  }
}

/** Tek çekmeceli çalışma masası. */
export function drawerDesk(ctx: BuildCtx, o: ContainerOpts): THREE.Group {
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  g.rotation.y = o.ry;
  ctx.group.add(g);
  const body = color(0x3a424f, 0.55, 0.35);
  contactShadow(g, 2.2, 1.4);
  box(g, 1.5, 0.06, 0.75, color(0x6a5743, 0.55, 0.1), 0, 0.86, 0);
  for (const sx of [-1, 1]) box(g, 0.06, 0.83, 0.7, body, sx * 0.71, 0.415, 0);
  box(g, 1.36, 0.5, 0.04, body, 0, 0.55, -0.33);
  box(g, 1.36, 0.03, 0.66, body, 0, 0.58, 0);
  const drawer = new THREE.Group();
  drawer.position.set(0, 0.71, 0);
  g.add(drawer);
  box(drawer, 1.3, 0.2, 0.04, color(0x4a5464, 0.45, 0.45), 0, 0, 0.35);
  box(drawer, 1.22, 0.02, 0.6, darkMetal(), 0, -0.09, 0.02);
  for (const sx of [-1, 1]) box(drawer, 0.02, 0.12, 0.6, darkMetal(), sx * 0.6, -0.03, 0.02);
  box(drawer, 0.34, 0.03, 0.03, metal(0xc9a86a, 0.3), 0, 0.02, 0.39);
  cyl(drawer, 0.02, 0.02, 0.02, metal(0xd9bc7a, 0.3), 0.42, 0.01, 0.375, 10).rotation.x = Math.PI / 2;
  const loot = box(drawer, 0.26, 0.015, 0.16, emissive(0x7fd0ff, 0.9), 0.1, -0.06, 0.12, { cast: false });
  const slide = tween(ctx, 0, (v) => (drawer.position.z = v * 0.42), 7);
  const sync = () => (loot.visible = !!o.loot && !ctx.progress.has(o.loot.flag));
  sync();
  ctx.onRefresh.push(sync);
  const [w, d] = rotatedExtent(1.5, 0.75, o.ry);
  ctx.collision.addCentered(o.id, o.x, o.z, w / 2, d / 2, true, 0.9);
  const [pw, pd] = rotatedExtent(1.5, 1.0, o.ry);
  const [cx, cz] = toWorld(o.x, o.z, o.ry, 0, 0.15);
  registerContainer(ctx, o, proxy(ctx.group, pw, 0.75, pd, cx, 0.7, cz), (open) => slide.set(open ? 1 : 0), true);
  return g;
}

/** Menteşeli kapaklı çelik dolap / kasa. */
export function cabinet(ctx: BuildCtx, o: ContainerOpts & { height?: number; width?: number; tone?: number }): THREE.Group {
  const H = o.height ?? 1.9;
  const W = o.width ?? 1.0;
  const D = 0.55;
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  g.rotation.y = o.ry;
  ctx.group.add(g);
  const shell = metal(o.tone ?? 0x59636f, 0.5);
  contactShadow(g, W + 0.7, D + 0.7);
  box(g, W, H, 0.05, shell, 0, H / 2, -D / 2 + 0.025);
  for (const sx of [-1, 1]) box(g, 0.05, H, D, shell, sx * (W / 2 - 0.025), H / 2, 0);
  box(g, W, 0.05, D, shell, 0, H - 0.025, 0);
  box(g, W, 0.08, D, darkMetal(), 0, 0.04, 0);
  box(g, W - 0.1, 0.03, D - 0.08, darkMetal(), 0, H * 0.55, 0);
  const loot = box(g, 0.22, 0.14, 0.16, emissive(0xffc46a, 0.9), 0, H * 0.55 + 0.09, 0, { cast: false });
  const pivot = new THREE.Group();
  pivot.position.set(-W / 2 + 0.02, 0, D / 2);
  g.add(pivot);
  box(pivot, W - 0.04, H - 0.06, 0.045, metal(0x6d7888, 0.45), W / 2 - 0.02, H / 2, 0);
  box(pivot, 0.04, 0.3, 0.05, metal(0xc8d0da, 0.3), W - 0.16, H * 0.52, 0.04);
  for (let i = 0; i < 3; i++) box(pivot, W * 0.5, 0.025, 0.01, darkMetal(), W / 2 - 0.02, H - 0.22 - i * 0.07, 0.028, { cast: false });
  let lamp: THREE.MeshStandardMaterial | null = null;
  if (o.device || o.key) {
    box(pivot, 0.24, 0.3, 0.04, darkMetal(), W - 0.38, H * 0.55, 0.035);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) box(pivot, 0.045, 0.045, 0.015, color(0xaab4c2, 0.4, 0.5), W - 0.45 + c * 0.07, H * 0.55 + 0.03 - r * 0.07, 0.062, { cast: false });
    lamp = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff2a1a, emissiveIntensity: 2 });
    box(pivot, 0.12, 0.035, 0.02, lamp, W - 0.38, H * 0.55 + 0.11, 0.062, { cast: false });
  }
  const swing = tween(ctx, 0, (v) => (pivot.rotation.y = -v * 1.9), 5);
  const sync = () => {
    loot.visible = !!o.loot && !ctx.progress.has(o.loot.flag);
    const flag = o.device?.flag ?? o.key?.flag;
    lamp?.emissive.setHex(flag && ctx.progress.has(flag) ? 0x39ff7a : 0xff2a1a);
  };
  sync();
  ctx.onRefresh.push(sync);
  const [w, d] = rotatedExtent(W, D, o.ry);
  ctx.collision.addCentered(o.id, o.x, o.z, w / 2, d / 2, true, H);
  const [pw, pd] = rotatedExtent(W + 0.1, D + 0.3, o.ry);
  const [cx, cz] = toWorld(o.x, o.z, o.ry, 0, 0.12);
  registerContainer(ctx, o, proxy(ctx.group, pw, H, pd, cx, H / 2, cz), (open) => swing.set(open ? 1 : 0), false);
  return g;
}

/** İçine saklanılabilen geniş personel dolabı. */
export function hideLocker(ctx: BuildCtx, id: string, x: number, z: number, ry: number): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  ctx.group.add(g);
  const shell = metal(0x3f5a54, 0.55);
  contactShadow(g, 1.7, 1.4);
  box(g, 1.05, 2.15, 0.06, shell, 0, 1.075, -0.37);
  for (const sx of [-1, 1]) box(g, 0.06, 2.15, 0.8, shell, sx * 0.495, 1.075, 0);
  box(g, 1.05, 0.06, 0.8, shell, 0, 2.15, 0);
  const door = box(g, 0.93, 2.05, 0.04, metal(0x4f7268, 0.5), 0, 1.05, 0.39);
  void door;
  for (let i = 0; i < 4; i++) box(g, 0.6, 0.03, 0.015, darkMetal(), 0, 1.72 - i * 0.07, 0.418, { cast: false });
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.17), new THREE.MeshBasicMaterial({ map: TEX.label('SIĞINAK', { w: 256, h: 72, fg: '#8ff0c4', bg: '#0b1a15', border: '#4ad6a0' }) }));
  tag.position.set(0, 1.28, 0.418);
  g.add(tag);
  box(g, 0.14, 0.05, 0.02, emissive(0x4ad6a0, 1.8), 0, 2.03, 0.42, { cast: false });
  const [w, d] = rotatedExtent(1.05, 0.8, ry);
  ctx.collision.addCentered(id, x, z, w / 2, d / 2, true, 2.2);
  const exit = toWorld(x, z, ry, 0, 0.95);
  const view = toWorld(x, z, ry, 0, 0.52);
  const [pw, pd] = rotatedExtent(1.1, 1.0, ry);
  const [cx, cz] = toWorld(x, z, ry, 0, 0.12);
  ctx.interact.register({
    id,
    room: ctx.room,
    name: () => 'Sığınak Dolabı',
    prompt: () => 'E — Saklan',
    proxies: [proxy(ctx.group, pw, 2.2, pd, cx, 1.1, cz)],
    range: 2.4,
    tint: 0x6affc0,
    // yaw=0 kuzeye (−Z) bakar; dolabın önü yerel +Z olduğundan yarım tur eklenir
    // bakış noktası kapağın hemen önünde: oyuncu havalandırma aralıklarından dışarıyı görür
    onInteract: () => ctx.hooks.onHide({ id, x: view[0], z: view[1], yaw: ry + Math.PI, exit: { x: exit[0], z: exit[1] } }),
  });
}

/** Duvara monte büyük basmalı düğme. */
export function pushButton(ctx: BuildCtx, id: string, name: string, x: number, y: number, z: number, ry: number, label: string, prompt: () => string, onPress: () => void): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  ctx.group.add(g);
  box(g, 0.62, 0.7, 0.1, darkMetal(), 0, 0, 0);
  const cap = cyl(g, 0.13, 0.14, 0.09, emissive(0xff4a3a, 1.3), 0, -0.08, 0.09, 20);
  cap.rotation.x = Math.PI / 2;
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.14), new THREE.MeshBasicMaterial({ map: TEX.label(label, { w: 256, h: 66, fg: '#ffd9d4', bg: '#1a0d0c', border: '#ff5a4a', font: 30 }) }));
  tag.position.set(0, 0.22, 0.056);
  g.add(tag);
  let t = 0;
  ctx.anims.push({
    room: ctx.room,
    fn: (dt) => {
      if (t <= 0) return;
      t = Math.max(0, t - dt);
      cap.position.z = 0.09 - (t > 0 ? 0.05 : 0);
    },
  });
  const [w, d] = rotatedExtent(0.75, 0.45, ry);
  const [cx, cz] = toWorld(x, z, ry, 0, 0.12);
  ctx.interact.register({
    id,
    room: ctx.room,
    name: () => name,
    prompt,
    proxies: [proxy(ctx.group, w, 0.85, d, cx, y, cz)],
    range: 2.6,
    tint: 0xff9a8a,
    onInteract: () => {
      t = 0.25;
      cap.position.z = 0.04;
      ctx.hooks.sfx('button');
      onPress();
    },
  });
}

/** Yerde/rafta duran küçük ses kayıt cihazı (gizli hikâye parçası). */
export function recorder(ctx: BuildCtx, clueId: string, x: number, y: number, z: number): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = x * 1.7;
  ctx.group.add(g);
  box(g, 0.24, 0.07, 0.14, color(0x20242c, 0.4, 0.6), 0, 0.035, 0);
  cyl(g, 0.03, 0.03, 0.012, metal(0xaeb6c4, 0.3), -0.05, 0.077, 0, 12);
  cyl(g, 0.03, 0.03, 0.012, metal(0xaeb6c4, 0.3), 0.05, 0.077, 0, 12);
  const led = box(g, 0.03, 0.012, 0.02, emissive(0xffb02e, 2.4), 0.09, 0.075, 0.045, { cast: false });
  const glow = glowSprite(0xffb02e, 0.22, 0.4);
  glow.position.set(0.09, 0.09, 0.045);
  g.add(glow);
  const sync = () => {
    const seen = ctx.progress.hasNote(clueId);
    led.visible = glow.visible = !seen;
  };
  sync();
  ctx.onRefresh.push(sync);
  ctx.interact.register({
    id: `clue_${clueId}`,
    room: ctx.room,
    name: () => 'Ses Kayıt Cihazı',
    prompt: () => (ctx.progress.hasNote(clueId) ? 'E — Tekrar dinle' : 'E — Dinle'),
    proxies: [proxy(ctx.group, 0.5, 0.4, 0.5, x, y + 0.12, z)],
    range: 2.6,
    tint: 0xffc46a,
    onInteract: () => ctx.hooks.onClue(clueId),
  });
}
