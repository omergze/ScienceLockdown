/** Servis Kanadı: servis koridoru, güvenlik odası, bakım bölümü ve araştırma arşivi. */
import * as THREE from 'three';
import { color, darkMetal, emissive, hazardMat, metal, THEMES } from '../../engine/materials';
import * as TEX from '../../engine/textures';
import { Door } from '../doors';
import { anchor, anim, box, cyl, dynScreen, glowSprite, particles, proxy, sph, torusGeo, tube, type BuildCtx } from '../kit';
import { cabinet, drawerDesk, hideLocker, pushButton, recorder } from '../furniture';
import { CONNECTOR, RECTS } from '../layout';
import { column, crate, floorDecal, monitor, noteSheet, pipeRun, poster, terminal, wallSign } from '../props';
import { floorAndCeiling, wallBlock } from '../shell';
import { addClue, addProp } from '../stations';
import type { RoomRuntime } from '../World';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Tavana gömülü uzun armatür. */
function tubeLight(ctx: BuildCtx, x: number, z: number, y: number, alongX: boolean, c: number): void {
  box(ctx.group, alongX ? 2.0 : 0.36, 0.08, alongX ? 0.36 : 2.0, darkMetal(), x, y - 0.04, z, { cast: false }).userData.static = true;
  box(ctx.group, alongX ? 1.8 : 0.2, 0.04, alongX ? 0.2 : 1.8, emissive(c, 1.9), x, y - 0.09, z, { cast: false, receive: false }).userData.static = true;
}

/** Zemin üstü uyarı / güvenli bölge yazısı. */
function floorText(ctx: BuildCtx, text: string, x: number, z: number, rot: number, fg: string, w = 2.4): void {
  const tex = TEX.label(text, { w: 512, h: 112, fg, bg: '#00000000', border: fg, font: 50 });
  floorDecal(ctx.group, tex, w, w * 0.22, x, z, rot, 0.85);
}

/** Güç gelene kadar yavaşça nabız atan kırmızı acil durum lambaları. */
function emergencyBeacons(ctx: BuildCtx, at: [number, number, number][]): void {
  const lamps = at.map(([x, y, z]) => {
    box(ctx.group, 0.34, 0.08, 0.34, darkMetal(), x, y + 0.08, z, { cast: false }).userData.static = true;
    const dome = new THREE.MeshStandardMaterial({ color: 0x300806, emissive: 0xff2a14, emissiveIntensity: 2 });
    sph(ctx.group, 0.12, dome, x, y, z, { cast: false });
    const glow = glowSprite(0xff3a1a, 1.5, 0.5);
    glow.position.set(x, y - 0.05, z);
    ctx.group.add(glow);
    return { dome, glow };
  });
  anim(ctx, (_dt, t) => {
    const on = !ctx.progress.has('power_restored');
    const k = on ? 0.55 + 0.45 * Math.sin(t * 2.4) : 0;
    for (const l of lamps) {
      l.dome.emissiveIntensity = on ? 0.6 + k * 2.2 : 0.05;
      (l.glow.material as THREE.SpriteMaterial).opacity = k * 0.55;
    }
  });
}

/** Hasarlı duvar paneli: sarkan kablolar ve ara sıra çakan kıvılcım. */
function brokenPanel(ctx: BuildCtx, x: number, y: number, z: number): void {
  const g = ctx.group;
  box(g, 0.95, 1.1, 0.05, darkMetal(), x, y, z, { cast: false }).userData.static = true;
  const cover = box(g, 0.8, 0.95, 0.04, metal(0x6a6f78, 0.55), x + 0.22, y - 0.16, z - 0.06, { cast: false });
  cover.rotation.z = -0.32;
  for (const [dx, c] of [[-0.25, 0x8a2a1a], [-0.1, 0x1a3a8a], [0.04, 0x16181c]] as const)
    tube(g, [new THREE.Vector3(x + dx, y + 0.2, z - 0.04), new THREE.Vector3(x + dx - 0.08, y - 0.35, z - 0.16), new THREE.Vector3(x + dx + 0.03, y - 0.8, z - 0.1)], 0.016, color(c, 0.5, 0.2), 12);
  const spark = glowSprite(0xaee4ff, 0.5, 0);
  spark.position.set(x - 0.12, y - 0.62, z - 0.18);
  g.add(spark);
  anim(ctx, (_dt, t) => {
    // düzensiz ama seyrek: saniyede birkaç kısa çakma
    const burst = Math.sin(t * 1.7) > 0.86 && Math.sin(t * 37) > 0.2;
    (spark.material as THREE.SpriteMaterial).opacity = burst ? 0.95 : 0;
  });
}

// ---------------------------------------------------------------- servis koridoru
export function buildService(ctx: BuildCtx): RoomRuntime {
  const r = RECTS.service;
  const H = 4;
  const g = ctx.group;
  // güvenli geçit (ana koridor → servis koridoru)
  floorAndCeiling(ctx, CONNECTOR[0], 3.4);
  floorAndCeiling(ctx, CONNECTOR[1], 3.42);
  wallBlock(ctx, -17, -12.5, -3.0, -2.5, 3.5);
  wallBlock(ctx, -17, -16.5, -12, -3.0, 3.5);
  wallBlock(ctx, -13.5, -12.5, -6.1, -5.6, 3.5);
  wallBlock(ctx, -13.5, -13.0, -12, -6.1, 3.5);
  tubeLight(ctx, -14.4, -4.3, 3.4, true, 0xbfffe0);
  tubeLight(ctx, -15, -9.3, 3.42, false, 0xbfffe0);
  floorText(ctx, 'GÜVENLİ BÖLGE', -15, -8.2, 0, '#6affc0');
  floorText(ctx, 'DİKKAT: DEVRİYE', -15, -11.2, 0, '#ff8a4a');
  wallSign(g, 'SERVİS KANADI', 'Yetkili personel', -16.44, 2.3, -8, Math.PI / 2, '#d9722f', 2.4, 0.6);
  box(g, 3.0, 0.014, 0.28, hazardMat(), -15, 0.012, -12.25, { cast: false }).userData.static = true;

  floorAndCeiling(ctx, r, H);
  floorAndCeiling(ctx, { x0: -31.5, x1: -31, z0: -16.7, z1: -14.3 }, 3.0);
  // güney duvarı (geçit açıklığı x −16.5…−13.5)
  wallBlock(ctx, -31.5, -16.5, -12.5, -12, H);
  wallBlock(ctx, -13.5, -12.5, -12.5, -12, H);
  wallBlock(ctx, -16.5, -13.5, -12.5, -12, H, 3.4);
  wallBlock(ctx, -13, -12.5, -19, -12.5, H);
  // kuzey duvarı: bakım bölümüne iki açıklık
  wallBlock(ctx, -31.5, -26.9, -19, -18.5, H);
  wallBlock(ctx, -25.1, -17.9, -19, -18.5, H);
  wallBlock(ctx, -16.1, -12.5, -19, -18.5, H);
  wallBlock(ctx, -26.9, -25.1, -19, -18.5, H, 3);
  wallBlock(ctx, -17.9, -16.1, -19, -18.5, H, 3);
  // batı duvarı: güvenlik odası açıklığı
  wallBlock(ctx, -31.5, -31, -18.5, -16.7, H);
  wallBlock(ctx, -31.5, -31, -14.3, -12.5, H);
  wallBlock(ctx, -31.5, -31, -16.7, -14.3, H, 3);

  for (const x of [-15.5, -20, -24.5, -29]) tubeLight(ctx, x, -15.5, H, true, 0xffc9a0);
  anchor(ctx, -17, 3.4, -15.5, 15, 12);
  anchor(ctx, -26, 3.4, -15.5, 15, 12);
  anchor(ctx, -15, 3.0, -7, 9, 9, 0xbfffe0);
  const pm = metal(0x6a6f78, 0.45);
  pipeRun(ctx, V(r.x0, 3.55, -18.2), V(r.x1, 3.55, -18.2), 0.13, pm);
  pipeRun(ctx, V(r.x0, 3.25, -18.28), V(r.x1, 3.25, -18.28), 0.07, metal(0x8a5a3a, 0.5));
  pipeRun(ctx, V(r.x0, 3.7, -12.8), V(r.x1, 3.7, -12.8), 0.09, pm);

  wallSign(g, '← GÜVENLİK ODASI', undefined, -19.6, 2.9, -12.56, Math.PI, '#5fc6d8', 2.6, 0.45);
  wallSign(g, 'BAKIM BÖLÜMÜ ↑', undefined, -23.4, 2.4, -18.44, 0, '#d9b23a', 2.4, 0.45);
  wallSign(g, 'DEVRİYE BÖLGESİ', 'Sessiz hareket edin: C', -19.4, 2.0, -18.44, 0, '#ff6a3a', 2.4, 0.6);
  for (const x of [-27.8, -24.2, -18.8, -15.2]) box(g, 0.1, 0.014, 0.9, hazardMat(), x, 0.012, -18.1, { cast: false }).userData.static = true;

  // siper alınacak eşyalar
  crate(ctx, -19.4, -17.6, 1.2, 0.1, 0x4a5260);
  crate(ctx, -23.6, -13.4, 1.3, -0.15, 0x5a4a3a);
  crate(ctx, -23.6, -14.8, 0.8, 0.3, 0x5a4a3a);
  crate(ctx, -28.4, -13.2, 1.0, 0.2, 0x4a5260);
  column(ctx, -21.5, -15.7, H, 0xd9722f, 0.42);
  hideLocker(ctx, 'hide_service_1', -20.6, -12.9, Math.PI);
  hideLocker(ctx, 'hide_service_2', -29.4, -18.1, 0);
  emergencyBeacons(ctx, [[-15.5, 3.75, -15.5], [-24.5, 3.75, -15.5], [-21, 5.0, -26]]);
  brokenPanel(ctx, -26.4, 2.05, -12.56);

  particles(ctx, 40, { x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: 0.2, y1: 3.6 }, 0xc8b8a0, 0.03, 0.03, 0.35);
  return { id: 'service', group: g, key: { x: -22, y: 3.8, z: -15.5, color: 0xffd2ac, intensity: 55 }, tone: 130, fogDensity: 0.022 };
}

// ---------------------------------------------------------------- güvenlik odası
export function buildSecurity(ctx: BuildCtx): RoomRuntime {
  const r = RECTS.security;
  const H = 4;
  const g = ctx.group;
  floorAndCeiling(ctx, r, H);
  wallBlock(ctx, -39.5, -39, -19.5, -11, H);
  wallBlock(ctx, -39, -31, -11.5, -11, H);
  wallBlock(ctx, -39, -31, -19.5, -19, H);
  wallBlock(ctx, -31.5, -31, -12, -11.5, H);
  for (const [x, z] of [[-37, -15.2], [-33.4, -15.2]] as const) tubeLight(ctx, x, z, H, false, 0xbfe6f0);
  anchor(ctx, -35.2, 3.4, -15.2, 18, 13);
  floorText(ctx, 'GÜVENLİ BÖLGE', -32.5, -15.5, -Math.PI / 2, '#6affc0', 2.0);

  // gözetim duvarı
  const labels = ['KAM 01 · KORİDOR', 'KAM 02 · BAKIM', 'KAM 03 · ARŞİV', 'KAM 04 · LAB', 'KAM 05 · ÇIKIŞ'];
  labels.forEach((t, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const tex = TEX.board(['', i === 4 ? 'KAPI MÜHÜRLÜ' : i === 2 ? 'SİNYAL ZAYIF' : '● KAYIT', '', 'NÖBETÇİ İZLİYOR'], { title: t, w: 384, h: 256, bg: '#06141a', fg: '#7fd8e8', accent: '#5fc6d8', align: 'center', font: 28 });
    monitor(g, 1.25, 0.8, -38.92, 2.9 - row * 0.98, -17.4 + col * 1.45, Math.PI / 2, tex, 0x5fc6d8);
  });
  // canlı kat planı: robot konumu
  const map = dynScreen(g, 1.25, 0.8, 384, 246, -38.86, 1.92, -14.5, Math.PI / 2, 1.2);
  box(g, 0.06, 0.92, 1.37, darkMetal(), -38.93, 1.92, -14.5, { cast: false });
  const drawMap = () =>
    map.redraw((c, w, h) => {
      c.fillStyle = '#04100c';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#6affc0';
      c.font = '700 20px monospace';
      c.fillText('DEVRİYE TAKİBİ', 12, 24);
      const sx = (x: number) => ((x + 40) / 28) * (w - 20) + 10;
      const sz = (z: number) => ((z + 34) / 24) * (h - 50) + 38;
      c.lineWidth = 2;
      for (const id of ['service', 'security', 'maintenance', 'archive'] as const) {
        const q = RECTS[id];
        const danger = id === 'service' || id === 'maintenance';
        c.strokeStyle = danger ? '#d9722f' : '#3aa07a';
        c.strokeRect(sx(q.x0), sz(q.z0), sx(q.x1) - sx(q.x0), sz(q.z1) - sz(q.z0));
      }
      const robots = (ctx.extra.robots as (() => { x: number; z: number; alert: boolean }[]) | undefined)?.() ?? [];
      for (const rb of robots) {
        c.fillStyle = rb.alert ? '#ff4a3a' : '#ffc46a';
        c.beginPath();
        c.arc(sx(rb.x), sz(rb.z), 6, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#9fe8c8';
      c.font = '16px monospace';
      c.fillText(robots.length ? `${robots.length} ünite aktif` : 'devriye kapalı', 12, h - 8);
    });
  drawMap();
  let acc = 0;
  anim(ctx, (dt) => {
    acc += dt;
    if (acc > 0.35) {
      acc = 0;
      drawMap();
    }
  });

  // erişim kayıtları terminali
  const term = terminal(ctx, -37.8, -12.7, Math.PI * 0.75, 0x5fc6d8);
  term.screen.redraw((c, w, h) => {
    c.fillStyle = '#04141a';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#7fd8e8';
    c.font = '700 30px monospace';
    c.fillText('> ERİŞİM KAYITLARI', 20, 44);
    c.font = '22px monospace';
    c.fillStyle = '#d0f0f8';
    ['03.38 NÖBETÇİ: VERİ DÜZENLENDİ', '03.41 SOĞUTMA ALARMI', '03.44 KİLİTLENME', '', '[E] Oku'].forEach((l, i) => c.fillText(l, 20, 96 + i * 36));
  });
  addClue(ctx, 'x_access_log', 'Erişim Kayıtları Terminali', [proxy(g, 1.2, 1.5, 1.2, -37.8, 1.0, -12.7)]);

  // nöbet masası: yapışkan not ve kupa
  box(g, 2.4, 0.07, 0.8, color(0x5a4a3a, 0.55, 0.1), -35.4, 0.86, -18.5);
  for (const sx of [-1.1, 1.1]) box(g, 0.07, 0.83, 0.7, darkMetal(), -35.4 + sx, 0.415, -18.5);
  ctx.collision.addCentered('sec_desk', -35.4, -18.5, 1.2, 0.4, true, 0.9);
  noteSheet(g, -36.1, 0.9, -18.4, 0.25);
  addClue(ctx, 'x_kerem_code', 'Yapışkan Not', [proxy(g, 0.55, 0.35, 0.55, -36.1, 1.0, -18.4)]);
  // kupa
  cyl(g, 0.09, 0.08, 0.2, color(0xb8473a, 0.4, 0.1), -34.9, 0.995, -18.35, 18);
  const handle = new THREE.Mesh(torusGeo(0.055, 0.016, 8, 16), color(0xb8473a, 0.4, 0.1));
  handle.position.set(-34.8, 1.0, -18.35);
  g.add(handle);
  ctx.interact.register({
    id: 'inspect_mug',
    room: 'security',
    name: () => 'Kerem\'in Kupası',
    prompt: () => 'E — Elinize alıp inceleyin',
    proxies: [proxy(g, 0.45, 0.4, 0.45, -34.9, 1.05, -18.35)],
    range: 2.6,
    tint: 0xffd27a,
    onInteract: () => ctx.hooks.onInspect('mug'),
  });

  cabinet(ctx, {
    id: 'cab_security',
    name: 'Şifreli Ekipman Dolabı',
    x: -32.9,
    z: -18.6,
    ry: 0,
    device: { id: 'cabinet_code', flag: 'cabinet_open', verb: 'E — Şifreyi gir' },
    loot: { flag: 'loot_cabinet', items: ['item_fuse', 'item_uv_body'], note: 'x_cabinet_memo', label: 'sigorta ve UV feneri' },
  });
  cabinet(ctx, {
    id: 'safe_floor',
    name: 'Zemin Kasası',
    x: -38.6,
    z: -18.4,
    ry: Math.PI / 4,
    height: 0.95,
    width: 0.9,
    tone: 0x3a4048,
    requires: { flag: 'power_restored', text: 'Kasanın elektronik kilidi ölü. Önce tesisin gücü geri gelmeli.' },
    device: { id: 'pattern', flag: 'safe_open', verb: 'E — Desen kilidini çöz' },
    loot: { flag: 'loot_safe', items: ['item_chip_b'], label: 'çip yarısı' },
  });

  pushButton(
    ctx,
    'btn_override',
    'Devriye Duraklatma Düğmesi',
    -34.2,
    1.35,
    -11.55,
    Math.PI,
    'DEVRİYE DUR',
    () => (ctx.progress.isLearning ? 'E — İncele' : 'E — Robotu 30 sn uyut'),
    () => ctx.hooks.onDevice('robot_override'),
  );
  wallSign(g, 'GÜVENLİK ODASI', 'Devriye dışı alan', -31.56, 3.45, -15.5, -Math.PI / 2, '#5fc6d8', 2.4, 0.55);

  // dolap sırası ve kayıt rafı
  box(g, 0.35, 0.05, 1.2, metal(0x59636f, 0.5), -38.8, 0.9, -12.9);
  recorder(ctx, 'x_secret_1', -38.75, 0.93, -13.2);
  poster(g, TEX.board(['1. Kartını kimseye verme', '2. Dolap kodunu yazma', '3. Kupana HİÇ yazma', '', '— Yönetim'], { title: 'GÜVENLİK KURALLARI', w: 512, h: 384, accent: '#5fc6d8', font: 30 }), 1.5, 1.12, -35.8, 2.3, -11.54, Math.PI);
  return { id: 'security', group: g, key: { x: -35.2, y: 3.8, z: -15.2, color: 0xcdeef6, intensity: 45 }, tone: 190, fogDensity: 0.014 };
}

// ---------------------------------------------------------------- bakım bölümü
export function buildMaintenance(ctx: BuildCtx): RoomRuntime {
  const r = RECTS.maintenance;
  const H = 4.4;
  const g = ctx.group;
  floorAndCeiling(ctx, r, H);
  for (const x of [-26, -17]) floorAndCeiling(ctx, { x0: x - 0.9, x1: x + 0.9, z0: -19, z1: -18.5 }, 3);
  floorAndCeiling(ctx, { x0: -29.5, x1: -29, z0: -26.2, z1: -23.8 }, 3);
  wallBlock(ctx, -29.5, -12.5, -33.5, -33, H);
  wallBlock(ctx, -13, -12.5, -33, -19, H);
  wallBlock(ctx, -29.5, -12.5, -19, -18.5, H, 4);
  wallBlock(ctx, -29.5, -29, -33, -26.2, H);
  wallBlock(ctx, -29.5, -29, -23.8, -19, H);
  wallBlock(ctx, -29.5, -29, -26.2, -23.8, H, 3);

  for (const x of [-25.5, -17]) for (const z of [-22.5, -29]) tubeLight(ctx, x, z, H, true, 0xffe2ae);
  anchor(ctx, -24, 3.8, -22.5, 18, 14);
  anchor(ctx, -17, 3.8, -29, 18, 14);
  anchor(ctx, -26, 3.8, -30, 12, 11);

  const pm = metal(0x6f6a5c, 0.5);
  for (let i = 0; i < 3; i++) pipeRun(ctx, V(r.x0, 3.9 - i * 0.22, -32.7 + i * 0.12), V(r.x1, 3.9 - i * 0.22, -32.7 + i * 0.12), 0.1, i === 1 ? metal(0x8a4a32, 0.5) : pm);
  for (const x of [-27.5, -20, -14]) pipeRun(ctx, V(x, 4.15, -33), V(x, 4.15, -19), 0.16, pm);

  const spinners: { o: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }[] = [];
  const powered = () => ctx.progress.has('power_restored');
  const symbolPlate = (sym: string, title: string, x: number, y: number, z: number, ry: number) => {
    const tex = TEX.board(['', sym], { title, w: 256, h: 256, bg: '#14120c', fg: '#ffd96a', accent: '#d9b23a', align: 'center', font: 110 });
    poster(g, tex, 0.85, 0.85, x, y, z, ry, 0x4a4232);
  };

  // P-1 pompa
  const body = metal(0x4a6a72, 0.5);
  box(g, 2.2, 1.2, 1.2, body, -26.4, 0.6, -31.6);
  const drum = cyl(g, 0.55, 0.55, 1.0, metal(0x6a8a92, 0.4), -26.4, 1.75, -31.6, 20);
  drum.rotation.z = Math.PI / 2;
  const fly = new THREE.Mesh(torusGeo(0.42, 0.07, 8, 28), metal(0xb0b8c0, 0.3));
  fly.position.set(-25.15, 1.75, -31.6);
  fly.rotation.y = Math.PI / 2;
  g.add(fly);
  for (let i = 0; i < 3; i++) {
    const spoke = box(fly, 0.82, 0.05, 0.05, metal(0xb0b8c0, 0.3), 0, 0, 0);
    spoke.rotation.z = (i * Math.PI) / 3;
  }
  spinners.push({ o: fly, axis: 'z', speed: 3 });
  symbolPlate('◆', 'POMPA P-1', -26.4, 0.75, -30.97, 0);
  ctx.collision.addCentered('m_pump', -26.4, -31.6, 1.1, 0.65);
  addClue(ctx, 'x_sym_pump', 'Soğutma Pompası P-1', [proxy(g, 2.3, 2.3, 1.3, -26.4, 1.15, -31.55)]);

  // T-2 türbin
  const housing = cyl(g, 1.0, 1.0, 0.9, metal(0x6a6450, 0.5), -21.9, 1.45, -32.2, 28);
  housing.rotation.x = Math.PI / 2;
  box(g, 1.6, 0.55, 1.0, darkMetal(), -21.9, 0.27, -32.2);
  const rotor = new THREE.Group();
  rotor.position.set(-21.9, 1.45, -31.72);
  g.add(rotor);
  for (let i = 0; i < 7; i++) {
    const blade = box(rotor, 0.14, 0.72, 0.03, metal(0xc8ccd4, 0.3), 0, 0, 0);
    blade.position.set(Math.sin((i / 7) * Math.PI * 2) * 0.4, Math.cos((i / 7) * Math.PI * 2) * 0.4, 0);
    blade.rotation.z = -(i / 7) * Math.PI * 2;
  }
  sph(rotor, 0.16, darkMetal(), 0, 0, 0.03);
  spinners.push({ o: rotor, axis: 'z', speed: 5 });
  symbolPlate('▲', 'TÜRBİN T-2', -23.5, 1.5, -32.92, 0);
  ctx.collision.addCentered('m_turbine', -21.9, -32.2, 1.1, 0.8);
  addClue(ctx, 'x_sym_turbine', 'Türbin T-2', [proxy(g, 3.1, 2.4, 1.2, -22.4, 1.35, -32.2)]);

  // F-3 filtre
  for (const dz of [-0.55, 0.55]) {
    cyl(g, 0.45, 0.45, 2.4, metal(0x7a8a7a, 0.4), -13.65, 1.2, -28.4 + dz, 20);
    cyl(g, 0.5, 0.5, 0.12, darkMetal(), -13.65, 2.45, -28.4 + dz, 20);
  }
  symbolPlate('●', 'FİLTRE F-3', -14.14, 1.35, -28.4, -Math.PI / 2);
  ctx.collision.addCentered('m_filter', -13.65, -28.4, 0.55, 1.1);
  addClue(ctx, 'x_sym_filter', 'Filtre Ünitesi F-3', [proxy(g, 1.2, 2.5, 2.2, -13.75, 1.25, -28.4)]);

  // J-4 jeneratör
  box(g, 1.3, 1.5, 2.4, metal(0x8a7a3a, 0.55), -13.7, 0.75, -22.6);
  const coil = new THREE.Group();
  coil.position.set(-13.7, 1.85, -22.6);
  g.add(coil);
  for (let i = 0; i < 5; i++) {
    const t = new THREE.Mesh(torusGeo(0.32, 0.05, 8, 24), metal(0xc87a3a, 0.35));
    t.position.z = -0.7 + i * 0.35;
    coil.add(t);
  }
  const genLamp = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff2a1a, emissiveIntensity: 2 });
  box(g, 0.05, 0.16, 0.5, genLamp, -14.37, 1.3, -22.0, { cast: false });
  symbolPlate('■', 'JENERATÖR J-4', -14.38, 0.7, -22.9, -Math.PI / 2);
  ctx.collision.addCentered('m_gen', -13.7, -22.6, 0.7, 1.2);
  addClue(ctx, 'x_sym_generator', 'Jeneratör J-4', [proxy(g, 1.4, 2.3, 2.5, -13.75, 1.15, -22.6)]);

  // ana dağıtım panosu
  const px = -18;
  box(g, 2.2, 2.4, 0.35, metal(0x5a6068, 0.5), px, 1.45, -32.8);
  box(g, 2.0, 2.2, 0.04, darkMetal(), px, 1.45, -32.6);
  const lineMats: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff2a1a, emissiveIntensity: 1.8 });
    lineMats.push(m);
    sph(g, 0.065, m, px - 0.7 + i * 0.35, 2.2, -32.55, { cast: false });
    box(g, 0.14, 0.34, 0.08, metal(0xb8c0cc, 0.35), px - 0.7 + i * 0.35, 1.7, -32.55);
  }
  box(g, 0.5, 0.18, 0.05, color(0x050608, 0.9, 0), px, 1.05, -32.56, { cast: false });
  const fuse = cyl(g, 0.07, 0.07, 0.4, emissive(0xffd96a, 1.0), px, 1.05, -32.5, 16, { cast: false });
  fuse.rotation.z = Math.PI / 2;
  wallSign(g, 'ANA DAĞITIM PANOSU', undefined, px, 2.9, -32.9, 0, '#d9b23a', 2.2, 0.38);
  ctx.collision.addCentered('m_panel', px, -32.8, 1.1, 0.25);
  ctx.interact.register({
    id: 'power_panel',
    room: 'maintenance',
    name: () => 'Ana Dağıtım Panosu',
    prompt: () => {
      const p = ctx.progress;
      if (powered()) return 'E — İncele (güç normal)';
      if (p.has('fuse_installed')) return 'E — Şalterleri ayarla';
      return p.hasItem('item_fuse') ? 'E — Sigortayı tak' : 'E — İncele (sigorta eksik)';
    },
    proxies: [proxy(g, 2.3, 2.5, 0.6, px, 1.45, -32.65)],
    range: 3,
    tint: 0xffd96a,
    onInteract: () => {
      const p = ctx.progress;
      if (powered()) return ctx.hooks.notify('Beş hat da yeşil. Tesisin gücü geri geldi.', 'ok');
      if (!p.has('fuse_installed')) {
        if (!p.hasItem('item_fuse')) {
          ctx.hooks.sfx('doorLock');
          return ctx.hooks.notify('F-63 ana sigortasının yuvası boş. Yedek parça güvenlikte tutulur.', 'warn');
        }
        p.useItem('item_fuse');
        p.setFlag('fuse_installed');
        ctx.hooks.sfx('fuse');
        ctx.hooks.onLoot([]);
        return ctx.hooks.notify('Sigorta yerine oturdu. Şimdi şalterleri ayarlayın.', 'ok');
      }
      ctx.hooks.onDevice('breaker');
    },
  });
  poster(g, TEX.board(['1) F-63 sigortasını tak', '2) Beş hat yeşil olmalı', '3) Şalterler bağlantılıdır', '', 'Sırayla deneyin.'], { title: 'PANO TALİMATI', w: 512, h: 384, accent: '#d9b23a', font: 30 }), 1.2, 0.9, -15.9, 1.7, -32.92, 0);
  addClue(ctx, 'x_panel_manual', 'Pano Talimatı', [proxy(g, 1.3, 1.0, 0.4, -15.9, 1.7, -32.85)]);

  // orta tank grubu: görüş hattını keser
  for (const dx of [-1.0, 0.3]) {
    cyl(g, 0.62, 0.62, 2.7, metal(0x5f6b5a, 0.5), -20.8 + dx, 1.35, -25.8, 24);
    for (const y of [0.4, 1.4, 2.4]) {
      const ring = new THREE.Mesh(torusGeo(0.63, 0.035, 6, 32), darkMetal());
      ring.rotation.x = Math.PI / 2;
      ring.position.set(-20.8 + dx, y, -25.8);
      g.add(ring);
    }
  }
  box(g, 0.5, 2.0, 1.2, darkMetal(), -19.6, 1.0, -25.8);
  ctx.collision.add('m_tanks', -22.45, -19.35, -26.45, -25.15);

  crate(ctx, -25.4, -22.4, 1.4, 0.1, 0x6a5a2a);
  crate(ctx, -24.0, -22.2, 0.9, -0.2, 0x4a5260);
  crate(ctx, -17.2, -28.3, 1.3, 0.25, 0x4a5260);
  crate(ctx, -27.2, -29.8, 1.5, 0.05, 0x6a5a2a);
  crate(ctx, -26.9, -28.4, 0.8, 0.4, 0x4a5260);
  recorder(ctx, 'x_secret_2', -28.5, 0.02, -32.4);
  hideLocker(ctx, 'hide_maint_1', -13.45, -31.6, -Math.PI / 2);
  hideLocker(ctx, 'hide_maint_2', -28.55, -20.8, Math.PI / 2);

  // eski analog göstergeler
  for (let i = 0; i < 3; i++) {
    const x = -28.95;
    const z = -29.6 + i * 0.7;
    const dial = cyl(g, 0.24, 0.24, 0.06, color(0xe8e4d8, 0.5, 0.1), x, 2.0, z, 24);
    dial.rotation.z = Math.PI / 2;
    box(g, 0.02, 0.18, 0.025, color(0x1a8a4a, 0.4, 0), x + 0.045, 2.06, z, { cast: false }).rotation.x = -0.5;
  }
  addProp(ctx, 'maint_gauges', 'Eski Basınç Göstergeleri', [proxy(g, 0.4, 0.7, 2.2, -28.9, 2.0, -28.9)], 'Analog göstergeler: soğutma basıncı yeşil bölgede. Oysa ekranlar "kritik" diyor…');

  wallSign(g, 'ARAŞTIRMA ARŞİVİ', 'Elektronik kilit', -28.92, 3.45, -25, Math.PI / 2, '#7fb89a', 2.4, 0.55);
  const archiveDoor: Door = new Door(
    g,
    ctx.collision,
    ctx.interact,
    { id: 'door_archive', wall: 'z', x: -29.25, z: -25, width: 2.4, height: 3, room: 'maintenance', accent: THEMES.archive.accentHex, nameText: 'Araştırma Arşivi' },
    () => ctx.hooks.onDoor('door_archive'),
    { name: () => 'Arşiv Kapısı', prompt: (): string | null => (archiveDoor.isOpen ? null : powered() ? 'E — Kapıyı aç' : 'E — Kapıyı dene (elektrik yok)') },
  );
  archiveDoor.onMoveStart = () => ctx.hooks.sfx('door');
  ctx.extra.archiveDoor = archiveDoor;

  const sync = () => {
    const on = powered();
    fuse.visible = ctx.progress.has('fuse_installed');
    lineMats.forEach((m) => m.emissive.setHex(on ? 0x39ff7a : 0xff2a1a));
    genLamp.emissive.setHex(on ? 0x39ff7a : 0xff2a1a);
  };
  sync();
  ctx.onRefresh.push(sync);
  let level = 0;
  anim(ctx, (dt) => {
    level += ((powered() ? 1 : 0.08) - level) * Math.min(1, dt * 1.2);
    for (const s of spinners) s.o.rotation[s.axis] += dt * s.speed * level;
    coil.rotation.z += dt * 2 * level;
  });
  particles(ctx, 60, { x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: 0.2, y1: 4 }, 0xd8c8a0, 0.035, 0.05, 0.35);
  return { id: 'maintenance', group: g, key: { x: -21, y: 4.2, z: -26, color: 0xffe4b8, intensity: 75 }, tone: 110, fogDensity: 0.02 };
}

// ---------------------------------------------------------------- araştırma arşivi
export function buildArchive(ctx: BuildCtx): RoomRuntime {
  const r = RECTS.archive;
  const H = 4;
  const g = ctx.group;
  floorAndCeiling(ctx, r, H);
  wallBlock(ctx, -39.5, -39, -30.5, -19.5, H);
  wallBlock(ctx, -39, -29, -30.5, -30, H);
  wallBlock(ctx, -31, -29.5, -19.5, -19, H);
  for (const x of [-36.4, -32.2]) tubeLight(ctx, x, -24.8, H, false, 0xffe8c8);
  anchor(ctx, -34.5, 3.3, -24.8, 18, 13);
  floorText(ctx, 'GÜVENLİ BÖLGE', -30.8, -25, -Math.PI / 2, '#6affc0', 2.0);

  // raflar
  const shelf = (x: number, z: number, len: number) => {
    const wood = color(0x4a3a2a, 0.7, 0.05);
    for (const y of [0.15, 0.85, 1.55, 2.25]) box(g, len, 0.06, 0.55, wood, x, y, z).userData.static = true;
    for (const sx of [-len / 2, len / 2]) box(g, 0.08, 2.35, 0.57, darkMetal(), x + sx, 1.18, z).userData.static = true;
    const tones = [0x7a3a32, 0x32547a, 0x4a6a3a, 0x8a7440, 0x5a4a6a, 0x9a948a];
    let k = Math.floor(Math.abs(x * 7 + z * 3));
    for (const y of [0.18, 0.88, 1.58])
      for (let cx = -len / 2 + 0.14; cx < len / 2 - 0.12; cx += 0.13) {
        k = (k * 73 + 41) % 997;
        if (k % 7 === 0) continue;
        const h = 0.38 + (k % 5) * 0.045;
        box(g, 0.1, h, 0.36, color(tones[k % tones.length], 0.8, 0), x + cx, y + h / 2, z, { cast: false }).userData.static = true;
      }
    ctx.collision.addCentered(`shelf_${x}_${z}`, x, z, len / 2 + 0.05, 0.3);
  };
  shelf(-36.2, -29.55, 3.2);
  shelf(-32.2, -29.55, 3.2);
  shelf(-35.4, -26.2, 2.6);
  shelf(-33.2, -20.0, 2.6);

  // Dr. Aras'ın çalışma masası
  box(g, 1.7, 0.07, 0.85, color(0x5a4632, 0.55, 0.05), -36.8, 0.86, -20.4);
  for (const sx of [-0.75, 0.75]) box(g, 0.07, 0.83, 0.75, darkMetal(), -36.8 + sx, 0.415, -20.4);
  ctx.collision.addCentered('aras_desk', -36.8, -20.4, 0.85, 0.45, true, 0.9);
  noteSheet(g, -37.1, 0.9, -20.45, -0.3, '#7fb89a');
  noteSheet(g, -36.85, 0.903, -20.3, 0.5, '#7fb89a');
  addClue(ctx, 'x_aras_file', 'Dr. Aras\'ın Dosyası', [proxy(g, 0.7, 0.35, 0.6, -37.0, 1.0, -20.4)]);
  cyl(g, 0.02, 0.1, 0.05, darkMetal(), -36.2, 0.92, -20.55, 12);
  cyl(g, 0.012, 0.012, 0.4, darkMetal(), -36.2, 1.13, -20.55, 8);
  cyl(g, 0.07, 0.15, 0.14, emissive(0xffd8a0, 1.2), -36.2, 1.37, -20.55, 16, { cast: false });
  const lampGlow = glowSprite(0xffd8a0, 0.9, 0.35);
  lampGlow.position.set(-36.2, 1.32, -20.55);
  g.add(lampGlow);
  // çerçeveli fotoğraf (her açıdan incelenebilir)
  box(g, 0.26, 0.34, 0.04, metal(0xb89a5a, 0.35), -36.45, 1.07, -20.65).rotation.x = -0.2;
  ctx.interact.register({
    id: 'inspect_photo',
    room: 'archive',
    name: () => 'Çerçeveli Fotoğraf',
    prompt: () => 'E — Elinize alıp inceleyin',
    proxies: [proxy(g, 0.35, 0.45, 0.3, -36.45, 1.1, -20.65)],
    range: 2.6,
    tint: 0xffd27a,
    onInteract: () => ctx.hooks.onInspect('photo'),
  });
  recorder(ctx, 'x_secret_3', -31.4, 0.9, -29.4);

  // görünmez mürekkep panosu
  const board = dynScreen(g, 2.6, 1.6, 640, 394, -38.93, 1.95, -26.2, Math.PI / 2, 1);
  box(g, 0.06, 1.74, 2.74, color(0x6a6252, 0.8, 0), -38.97, 1.95, -26.2, { cast: false });
  const drawBoard = () =>
    board.redraw((c, w, h) => {
      const read = ctx.progress.has('uv_read');
      c.fillStyle = read ? '#14062a' : '#57544c';
      c.fillRect(0, 0, w, h);
      if (!read) {
        c.fillStyle = 'rgba(255,255,255,0.05)';
        for (let i = 0; i < 60; i++) c.fillRect((i * 137) % w, (i * 71) % h, 40, 2);
        c.fillStyle = '#6a665c';
        c.font = '700 34px sans-serif';
        c.fillText('UV', w - 70, h - 24);
        return;
      }
      c.fillStyle = '#c9a8ff';
      c.textAlign = 'center';
      c.font = '700 40px "Segoe UI", system-ui, sans-serif';
      ['SEMBOL KASASI SIRASI', 'önce suyu ÇEKEN', 'sonra DÖNEN', 'sonra SÜZEN', 'en son ÜRETEN'].forEach((l, i) => c.fillText(l, w / 2, 70 + i * 66));
      c.textAlign = 'left';
    });
  drawBoard();
  ctx.onRefresh.push(drawBoard);
  ctx.interact.register({
    id: 'uv_wall',
    room: 'archive',
    name: () => (ctx.progress.has('uv_read') ? 'Görünmez Mürekkep Panosu' : 'Boş Pano'),
    prompt: () => (ctx.progress.has('uv_read') ? 'E — Tekrar oku' : ctx.progress.hasItem('item_uv_lamp') ? 'E — UV ışığı tut' : 'E — İncele'),
    proxies: [proxy(g, 0.4, 1.8, 2.8, -38.75, 1.95, -26.2)],
    range: 3.2,
    tint: 0xc9a8ff,
    onInteract: () => {
      const p = ctx.progress;
      if (p.has('uv_read')) return ctx.hooks.onClue('x_uv_message');
      if (!p.hasItem('item_uv_lamp')) return ctx.hooks.notify('Pano boş görünüyor. Köşesinde küçük bir "UV" işareti var.', 'info');
      p.setFlag('uv_read');
      ctx.hooks.sfx('uv');
      ctx.hooks.onLoot([]);
      ctx.hooks.onClue('x_uv_message');
    },
  });

  cabinet(ctx, {
    id: 'safe_symbol',
    name: 'Sembol Kasası',
    x: -38.6,
    z: -22.7,
    ry: Math.PI / 2,
    height: 1.5,
    tone: 0x4a5a50,
    device: { id: 'symbols', flag: 'symbol_open', verb: 'E — Sembol kilidini aç' },
    loot: { flag: 'loot_symbol', items: ['item_chip_a'], label: 'çip yarısı' },
  });
  cabinet(ctx, { id: 'cab_files', name: 'Personel Dosya Dolabı', x: -30.2, z: -28.4, ry: -Math.PI / 2, loot: { flag: 'loot_files', items: [], note: 'x_aras_file', label: 'dosya kopyası' } });
  drawerDesk(ctx, { id: 'drawer_archive', name: 'Katalog Masası', x: -32.4, z: -23.6, ry: 0 });
  wallSign(g, 'ARAŞTIRMA ARŞİVİ', 'Devriye dışı alan', -34.8, 3.3, -29.94, 0, '#7fb89a', 3, 0.6);
  particles(ctx, 40, { x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: 0.2, y1: 3.5 }, 0xffe8c8, 0.025, 0.02, 0.45);
  return { id: 'archive', group: g, key: { x: -34.5, y: 3.8, z: -24.8, color: 0xffe6c4, intensity: 48 }, tone: 240, fogDensity: 0.012 };
}
