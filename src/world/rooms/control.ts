import * as THREE from 'three';
import { color, darkMetal, emissive, glass, hazardMat, holo, metal } from '../../engine/materials';
import * as TEX from '../../engine/textures';
import { RECTS } from '../layout';
import { LAB_META, type LabId } from '../../core/types';
import { Door } from '../doors';
import { anchor, anim, box, cyl, dynScreen, glowSprite, instanced, particles, proxy, sphGeo, torusGeo, boxGeo, type BuildCtx } from '../kit';
import { ceilingDetail, pipeRun, terminal, wallSign } from '../props';
import { addClue } from '../stations';
import { FINAL_CHALLENGES } from '../../content/final';
import { buildLabShell } from './common';
import type { RoomRuntime } from '../World';

const RED = 0xff5a4a;

export function buildControl(ctx: BuildCtx): RoomRuntime {
  const r = RECTS.control;
  const H = 8;
  buildLabShell(ctx, 'control', H, [{ side: 'N', center: 0, width: 6, height: 6.4 }]);
  ceilingDetail(ctx, r.x0, r.x1, r.z0, r.z1, H, 0xffd0c8, 2, 3, false);
  const g = ctx.group;
  const anchorStart = ctx.anchors.length;
  anchor(ctx, -7, 6.8, -20, 30, 24, 0xff6a5a);
  anchor(ctx, 7, 6.8, -20, 30, 24, 0xff6a5a);
  anchor(ctx, 0, 6.8, -28, 34, 26, 0xff6a5a);
  anchor(ctx, 0, 3.4, -24, 26, 18, 0xff4a3a);
  const myAnchors = ctx.anchors.slice(anchorStart);

  const lock = { v: ctx.extra.lockdown === false ? 0 : 1, target: ctx.extra.lockdown === false ? 0 : 1 };
  const lockMats: { m: THREE.MeshStandardMaterial; a: THREE.Color; b: THREE.Color }[] = [];
  const lockSprites: { s: THREE.Sprite; a: THREE.Color; b: THREE.Color }[] = [];
  const emissiveLock = (a: number, b: number, intensity = 1.8): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: a, emissiveIntensity: intensity, roughness: 0.4 });
    lockMats.push({ m, a: new THREE.Color(a), b: new THREE.Color(b) });
    return m;
  };

  // ---------- reaktör ----------
  const RX = 0;
  const RZ = -27;
  const base = new THREE.Group();
  base.position.set(RX, 0, RZ);
  g.add(base);
  cyl(base, 3.3, 3.6, 0.6, color(0x2a2f38, 0.4, 0.7), 0, 0.3, 0, 40);
  cyl(base, 2.7, 2.9, 0.3, hazardMat(), 0, 0.75, 0, 40);
  const coreTube = cyl(base, 1.4, 1.4, 6.2, glass(0xffb0a0, 0.18), 0, 3.9, 0, 32, { cast: false });
  void coreTube;
  const coreMat = emissiveLock(0xff3a2a, 0x7affff, 2.4);
  const core = new THREE.Mesh(sphGeo(0.9, 32, 20), coreMat);
  core.position.y = 3.9;
  base.add(core);
  const coreGlow = glowSprite(0xff3a2a, 6, 0.55);
  coreGlow.position.y = 3.9;
  base.add(coreGlow);
  lockSprites.push({ s: coreGlow, a: new THREE.Color(0xff3a2a), b: new THREE.Color(0x7affff) });
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(torusGeo(1.9 + i * 0.35, 0.07, 8, 56), emissiveLock(0xff6a4a, 0x66e8ff, 1.6));
    ring.position.y = 3.2 + i * 0.7;
    ring.rotation.x = Math.PI / 2 + i * 0.25;
    base.add(ring);
    rings.push(ring);
  }
  for (const [sy] of [[0.9], [6.8]]) cyl(base, 1.7, 1.7, 0.25, darkMetal(), 0, sy, 0, 32);
  cyl(base, 1.9, 1.9, 0.15, emissiveLock(0xff3a2a, 0x66e8ff, 1.4), 0, 7.0, 0, 32);
  // dikey çubuklar
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    cyl(base, 0.1, 0.1, 6.0, metal(0x7d8696, 0.3), Math.cos(a) * 1.65, 3.9, Math.sin(a) * 1.65, 8);
  }
  anim(ctx, (dt, t) => {
    rings.forEach((rg, i) => {
      rg.rotation.z += dt * (0.5 + i * 0.35) * (i % 2 ? -1 : 1) * (1 - lock.v * 0.4);
      rg.rotation.x += dt * 0.1 * (i % 2 ? 1 : -1);
    });
    const pulse = 1 + Math.sin(t * (lock.v > 0.5 ? 5 : 1.8)) * 0.06;
    core.scale.setScalar(pulse);
  });
  ctx.collision.addCentered('reactor', RX, RZ, 3.5, 3.5);
  // korkuluk (çarpışma + görsel)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    cyl(base, 0.03, 0.03, 0.9, metal(0xc0c8d4, 0.3), Math.cos(a) * 4.0, 0.45, Math.sin(a) * 4.0, 6);
  }
  const railRing = new THREE.Mesh(torusGeo(4.0, 0.03, 6, 64), emissiveLock(0xff5a4a, 0x6affc8, 1.2));
  railRing.rotation.x = Math.PI / 2;
  railRing.position.y = 0.9;
  base.add(railRing);

  // tavan boruları reaktöre
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    pipeRun(ctx, new THREE.Vector3(RX + Math.cos(a) * 1.3, 7.0, RZ + Math.sin(a) * 1.3), new THREE.Vector3(RX + Math.cos(a) * 6, 7.8, RZ + Math.sin(a) * 6), 0.18, metal(0x6d7686, 0.4));
  }

  // ---------- kart yuvaları ----------
  const labs: LabId[] = ['math', 'physics', 'biology', 'chemistry'];
  const slotX = [-7.5, -3.0, 3.0, 7.5];
  const slotVis: { lab: LabId; lamp: THREE.MeshStandardMaterial; card: THREE.Mesh }[] = [];
  labs.forEach((lab, i) => {
    const meta = LAB_META[lab];
    const cx = slotX[i];
    const cz = -17.5;
    const hex = parseInt(meta.color.slice(1), 16);
    const pyl = new THREE.Group();
    pyl.position.set(cx, 0, cz);
    g.add(pyl);
    box(pyl, 0.9, 1.25, 0.6, color(0x252b35, 0.4, 0.7), 0, 0.625, 0);
    box(pyl, 0.7, 0.5, 0.06, darkMetal(), 0, 1.1, 0.32).rotation.x = -0.35;
    box(pyl, 0.4, 0.04, 0.05, emissive(0x000000, 0), 0, 1.0, 0.36);
    const slot = box(pyl, 0.5, 0.04, 0.08, emissive(hex, 1.6), 0, 1.0, 0.34, { cast: false });
    slot.rotation.x = -0.35;
    const lampM = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a1a, emissiveIntensity: 2.2 });
    const lamp = new THREE.Mesh(sphGeo(0.07, 12, 8), lampM);
    lamp.position.set(0, 1.35, 0.1);
    pyl.add(lamp);
    const cardMesh = box(pyl, 0.42, 0.04, 0.28, emissive(hex, 2.0), 0, 1.5, 0.15, { cast: false });
    cardMesh.visible = false;
    const lbl = TEX.label(meta.short.toUpperCase(), { w: 256, h: 64, fg: meta.color, bg: '#0b0f16', border: meta.color });
    const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.2), new THREE.MeshBasicMaterial({ map: lbl }));
    lm.position.set(0, 0.5, 0.31);
    pyl.add(lm);
    ctx.collision.addCentered(`slot_${lab}`, cx, cz, 0.5, 0.35);
    slotVis.push({ lab, lamp: lampM, card: cardMesh });
    ctx.interact.register({
      id: `slot_${lab}`,
      room: 'control',
      name: () => `${meta.short} Kart Yuvası`,
      prompt: () => {
        if (ctx.progress.data.cardsInserted.includes(meta.cardId)) return null;
        return ctx.progress.hasItem(meta.cardId) ? 'E — Kartı yerleştir' : 'E — Yuva boş (kart gerekli)';
      },
      proxies: [proxy(g, 1.1, 1.6, 0.9, cx, 0.8, cz)],
      range: 3.4,
      onInteract: () => ctx.hooks.onCardSlot(lab),
      tint: hex,
    });
  });

  // ---------- merkez güvenlik terminali ----------
  const term = terminal(ctx, 0, -21.5, 0, RED);
  const drawTerm = () =>
    term.screen.redraw((c, w, h) => {
      const n = ctx.progress.data.cardsInserted.length;
      const open = ctx.progress.data.finalOpen;
      c.fillStyle = '#10080a';
      c.fillRect(0, 0, w, h);
      c.textAlign = 'center';
      c.fillStyle = open ? '#44ff99' : n >= 4 ? '#ffd08a' : '#ff6a5a';
      c.font = '700 30px monospace';
      c.fillText('MERKEZ GÜVENLİK', w / 2, 56);
      c.font = '26px monospace';
      c.fillText(open ? 'KİLİT AÇIK ✓' : n >= 4 ? 'PROTOKOLLER HAZIR' : `KARTLAR: ${n}/4`, w / 2, 130);
      c.font = '20px monospace';
      c.fillStyle = '#c8b0aa';
      const code = FINAL_CHALLENGES.map((ch) => (ctx.progress.isDone(ch.id) ? String(ch.digit) : '_')).join(' ');
      c.fillText(n >= 4 && !open ? `KOD: ${code}   [E]` : open ? 'Çıkış serbest' : 'Dört kartı yerleştirin', w / 2, 190);
    });
  drawTerm();
  // Yönetici Çipi yuvası
  const chipMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff6a2a, emissiveIntensity: 1.8 });
  box(g, 0.34, 0.04, 0.2, darkMetal(), 0.45, 1.02, -21.2, { cast: false });
  box(g, 0.16, 0.03, 0.08, chipMat, 0.45, 1.05, -21.2, { cast: false });
  ctx.interact.register({
    id: 'final_terminal',
    room: 'control',
    name: () => 'Merkez Güvenlik Terminali',
    prompt: () => {
      if (ctx.progress.data.finalOpen) return null;
      if (ctx.progress.needsAdminChip && ctx.progress.allCardsInserted() && ctx.progress.hasItem('item_admin_chip')) return 'E — Yönetici Çipini tak';
      return 'E — Terminali kullan';
    },
    proxies: [proxy(g, 1.5, 1.9, 0.9, 0, 1.1, -21.5)],
    range: 3.4,
    onInteract: () => ctx.hooks.onFinalTerminal(),
  });

  // ---------- büyük ekranlar ----------
  const screens: ReturnType<typeof dynScreen>[] = [];
  const mkBig = (x: number, y: number, z: number, ry: number, w: number, h: number) => {
    const s = dynScreen(g, w, h, Math.round(w * 160), Math.round(h * 160), x, y, z, ry, 1.15);
    box(g, w + 0.3, h + 0.3, 0.15, darkMetal(), x + Math.sin(ry) * -0.08, y, z + Math.cos(ry) * -0.08, { cast: false }).rotation.y = ry;
    screens.push(s);
    return s;
  };
  const bigL = mkBig(-8, 4.4, -33.6, 0, 6, 3);
  const bigR = mkBig(8, 4.4, -33.6, 0, 6, 3);
  const bigW = mkBig(-11.6, 3.6, -22, Math.PI / 2, 7, 2.6);
  const bigE = mkBig(11.6, 3.6, -22, -Math.PI / 2, 7, 2.6);
  const drawBig = (t: number) => {
    const open = ctx.progress.data.finalOpen;
    const label = (s: ReturnType<typeof dynScreen>, title: string, fn: (c: CanvasRenderingContext2D, w: number, h: number) => void) =>
      s.redraw((c, w, h) => {
        c.fillStyle = open ? '#04141a' : '#140808';
        c.fillRect(0, 0, w, h);
        c.fillStyle = open ? '#66e8ff' : '#ff6a5a';
        c.font = `700 ${Math.round(h * 0.09)}px monospace`;
        c.textAlign = 'left';
        c.fillText(title, 20, h * 0.12);
        fn(c, w, h);
      });
    label(bigL, 'ÇEKİRDEK SICAKLIĞI', (c, w, h) => {
      c.strokeStyle = open ? '#66e8ff' : '#ff6a5a';
      c.lineWidth = 3;
      c.beginPath();
      for (let x = 0; x < w; x += 6) c.lineTo(x, h * 0.6 + Math.sin(x * 0.03 + t * 3) * h * (open ? 0.04 : 0.16) * Math.sin(x * 0.011));
      c.stroke();
    });
    label(bigR, open ? 'SİSTEM: KARARLI' : 'SİSTEM: KRİTİK', (c, w, h) => {
      for (let i = 0; i < 6; i++) {
        c.fillStyle = open ? '#66e8ff' : '#ff6a5a';
        const bh = h * (open ? 0.3 : 0.2 + 0.5 * Math.abs(Math.sin(t * 2 + i)));
        c.fillRect(40 + i * (w / 6.4), h * 0.85 - bh, w / 9, bh);
      }
    });
    label(bigW, 'BÖLÜM DURUMU', (c, w, h) => {
      (['math', 'physics', 'biology', 'chemistry'] as LabId[]).forEach((lab, i) => {
        const meta = LAB_META[lab];
        const done = ctx.progress.labDone(lab);
        c.fillStyle = meta.color;
        c.font = `700 ${Math.round(h * 0.11)}px monospace`;
        c.fillText(`${meta.short.toUpperCase()}`, 30, h * 0.34 + i * h * 0.2);
        c.fillStyle = '#1c2230';
        c.fillRect(w * 0.4, h * 0.25 + i * h * 0.2, w * 0.5, h * 0.09);
        c.fillStyle = meta.color;
        c.fillRect(w * 0.4, h * 0.25 + i * h * 0.2, w * 0.5 * (done ? 1 : 0.15), h * 0.09);
      });
    });
    label(bigE, open ? 'KİLİTLENME KALDIRILDI' : 'ACİL DURUM KİLİTLENMESİ', (c, w, h) => {
      c.fillStyle = open ? '#44ff99' : '#ff4a3a';
      c.font = `700 ${Math.round(h * 0.2)}px monospace`;
      c.textAlign = 'center';
      c.fillText(open ? 'NORMAL' : 'KİLİT', w / 2, h * 0.6);
    });
  };
  let screenAcc = 0;
  drawBig(0);
  anim(ctx, (dt, t) => {
    screenAcc += dt;
    if (screenAcc > 0.5) {
      screenAcc = 0;
      drawBig(t);
    }
  });

  // ---------- final kapısı ----------
  const finalDoor: Door = new Door(
    g,
    ctx.collision,
    ctx.interact,
    { id: 'door_final', wall: 'x', x: 0, z: -34, width: 6, height: 6.4, room: 'control', accent: RED, nameText: 'Ana Güvenlik Kapısı' },
    () => ctx.hooks.onFinalDoor(),
    { name: () => 'Ana Güvenlik Kapısı', prompt: (): string | null => (finalDoor.isOpen ? null : 'E — İncele (mühürlü)') },
  );
  finalDoor.onMoveStart = () => ctx.hooks.sfx('door');
  ctx.extra.finalDoor = finalDoor;
  anim(ctx, (dt) => finalDoor.update(dt));
  wallSign(g, 'ANA ÇIKIŞ', 'Yalnızca yetkili personel', 0, 7.2, -33.7, 0, '#ff5a4a', 4, 0.8);
  // dış mekân (kapı açılınca görünür)
  const outside = new THREE.Group();
  outside.visible = false;
  g.add(outside);
  const skyC = document.createElement('canvas');
  skyC.width = 4;
  skyC.height = 256;
  const sg = skyC.getContext('2d')!;
  const grd = sg.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#6aa8ff');
  grd.addColorStop(0.55, '#ffd6a0');
  grd.addColorStop(1, '#fff2d6');
  sg.fillStyle = grd;
  sg.fillRect(0, 0, 4, 256);
  const skyTex = new THREE.CanvasTexture(skyC);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(70, 30), new THREE.MeshBasicMaterial({ map: skyTex, fog: false }));
  sky.position.set(0, 8, -62);
  outside.add(sky);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(70, 40), new THREE.MeshStandardMaterial({ color: 0x4a6a3a, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.02, -52);
  outside.add(ground);
  const sun = glowSprite(0xfff0c0, 18, 0.9);
  sun.position.set(6, 5, -61);
  outside.add(sun);
  const sunLight = new THREE.PointLight(0xfff0d0, 0, 60, 1.2);
  sunLight.position.set(0, 4, -40);
  outside.add(sunLight);
  // uzak tepeler
  for (let i = 0; i < 6; i++) {
    const hill = new THREE.Mesh(sphGeo(8 + (i % 3) * 3, 16, 8), new THREE.MeshStandardMaterial({ color: 0x3a5a3a, roughness: 1 }));
    hill.position.set(-25 + i * 10, -3, -58 - (i % 2) * 3);
    hill.scale.y = 0.45;
    outside.add(hill);
  }
  ctx.extra.outside = { group: outside, light: sunLight };

  // ---------- dekor ----------
  for (const sx of [-1, 1]) {
    const pil = new THREE.Group();
    pil.position.set(sx * 10.5, 0, -14);
    g.add(pil);
    box(pil, 1.2, H, 1.2, color(0x2a303a, 0.5, 0.6), 0, H / 2, 0);
    box(pil, 0.12, H * 0.8, 1.25, emissiveLock(0xff4a3a, 0x66e8ff, 1.2), 0.62 * -sx, H / 2, 0, { cast: false });
    ctx.collision.addCentered(`ctlpil${sx}`, sx * 10.5, -14, 0.6, 0.6);
  }
  // dönen acil durum ışıkları
  const beacons: THREE.Group[] = [];
  for (const [bx, bz] of [[-10, -32], [10, -32], [-10, -13], [10, -13]] as [number, number][]) {
    const b = new THREE.Group();
    b.position.set(bx, 7.4, bz);
    g.add(b);
    const lensM = emissiveLock(0xff2a1a, 0x22ff88, 2.4);
    const lens = new THREE.Mesh(sphGeo(0.18, 12, 8), lensM);
    b.add(lens);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.2, 4, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    cone.rotation.z = Math.PI / 2;
    cone.position.x = 2;
    const spin = new THREE.Group();
    spin.add(cone);
    b.add(spin);
    beacons.push(spin);
  }
  anim(ctx, (dt) => beacons.forEach((b, i) => { b.visible = lock.v > 0.5; b.rotation.y += dt * (i % 2 ? -2.2 : 2.2); }));
  // zemin işaretleri
  const ringFloor = new THREE.Mesh(torusGeo(6.4, 0.04, 6, 80), emissiveLock(0xff5a4a, 0x66e8ff, 1.2));
  ringFloor.rotation.x = Math.PI / 2;
  ringFloor.position.set(RX, 0.02, RZ);
  g.add(ringFloor);
  const seg: { x: number; y: number; z: number; ry: number }[] = [];
  for (let i = 0; i < 24; i++) seg.push({ x: Math.cos((i / 24) * Math.PI * 2) * 5.2 + RX, y: 0.015, z: Math.sin((i / 24) * Math.PI * 2) * 5.2 + RZ, ry: -(i / 24) * Math.PI * 2 });
  instanced(g, boxGeo(0.9, 0.012, 0.16), hazardMat(), seg);
  particles(ctx, 120, { x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: 0.3, y1: 7.5 }, 0xffc8b8, 0.05, 0.07, 0.5);
  addClue(ctx, 'f_c_log', 'Reaktör Günlüğü', [proxy(g, 1.2, 1.2, 1.2, -9.6, 1.0, -30.6)]);
  box(g, 1.0, 0.9, 0.7, darkMetal(), -9.6, 0.45, -30.6);
  const logScr = dynScreen(g, 0.9, 0.5, 256, 142, -9.6, 1.2, -30.2, 0, 1.2);
  logScr.redraw((c, w, h) => {
    c.fillStyle = '#10080a';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#ff9a8a';
    c.font = '700 26px monospace';
    c.fillText('> REAKTÖR GÜNLÜĞÜ', 14, 40);
    c.font = '22px monospace';
    c.fillText('[E] Oku', 14, 90);
  });
  ctx.collision.addCentered('logdesk', -9.6, -30.6, 0.5, 0.4);

  // ---------- durum eşitleme (ilerleme + kilitlenme) ----------
  const apply = (): void => {
    for (const s of slotVis) {
      const ins = ctx.progress.data.cardsInserted.includes(LAB_META[s.lab].cardId);
      s.lamp.emissive.setHex(ins ? 0x39ff7a : ctx.progress.hasItem(LAB_META[s.lab].cardId) ? 0xffb02e : 0xff2a1a);
      s.card.visible = ins;
    }
    drawTerm();
    drawBig(0);
    chipMat.emissive.setHex(ctx.progress.needsAdminChip ? 0xff6a2a : 0x39ff7a);
    lock.target = ctx.extra.lockdown === false ? 0 : 1;
    if (ctx.extra.instantLock) lock.v = lock.target;
  };
  ctx.onRefresh.push(apply);
  const tmp = new THREE.Color();
  const anchorFrom = new THREE.Color(0xff6a5a);
  const anchorTo = new THREE.Color(0xeaf6ff);
  anim(ctx, (dt) => {
    if (Math.abs(lock.v - lock.target) > 0.001) lock.v += (lock.target - lock.v) * Math.min(1, dt * 1.1);
    else lock.v = lock.target;
    for (const l of lockMats) {
      tmp.copy(l.a).lerp(l.b, 1 - lock.v);
      l.m.emissive.copy(tmp);
    }
    for (const sp of lockSprites) sp.s.material.color.copy(sp.a).lerp(sp.b, 1 - lock.v);
    const anchorColor = tmp.copy(anchorFrom).lerp(anchorTo, 1 - lock.v).getHex();
    for (const an of myAnchors) an.color = anchorColor;
  });
  void holo;
  return { id: 'control', group: ctx.group, key: { x: 0, y: 7.4, z: -22, color: 0xff9a8a, intensity: 170 }, tone: 140, fogDensity: 0.012 };
}
