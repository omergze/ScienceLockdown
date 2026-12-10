import * as THREE from 'three';
import { color, darkMetal, emissive, glass, holo, metal } from '../../engine/materials';
import * as TEX from '../../engine/textures';
import { RECTS } from '../layout';
import { elementBySymbol, ELEMENTS } from '../../puzzles/logic/elements';
import { anchor, anim, box, cyl, dynScreen, glowSprite, instanced, particles, proxy, sph, sphGeo, torusGeo, boxGeo, type BuildCtx } from '../kit';
import { bench, ceilingDetail, flask, noteSheet, poster, terminal, wallSign, locker } from '../props';
import { addClue, addProp, addStation } from '../stations';
import { buildLabShell } from './common';
import type { RoomRuntime } from '../World';

const PURPLE = 0xb37bff;
const PURPLE_CSS = '#b37bff';

const CAT_COLOR: Record<string, string> = {
  'alkali metal': '#ff8a6a',
  'toprak alkali metal': '#ffb86a',
  'geçiş metali': '#7ab8ff',
  metal: '#8ad0c0',
  'yarı metal': '#c0d86a',
  ametal: '#7aef9a',
  halojen: '#f0e06a',
  soygaz: '#d89aff',
};

/** Periyodik tablo duvar dokusu (ilk 4 periyot). */
function periodicTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 640;
  const g = c.getContext('2d')!;
  g.fillStyle = '#120d1c';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#b37bff';
  g.font = '700 38px "Segoe UI", system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText('PERİYODİK SİSTEM', 28, 48);
  const cw = 108;
  const ch = 120;
  const ox = 40;
  const oy = 80;
  for (let col = 1; col <= 18; col++) {
    g.fillStyle = '#7a6a9a';
    g.font = '600 20px "Segoe UI", system-ui, sans-serif';
    g.textAlign = 'center';
    const lab = col === 1 ? '1A' : col === 2 ? '2A' : col >= 13 ? `${col - 10}A` : '';
    g.fillText(lab, ox + (col - 1) * cw + cw / 2, oy - 8);
  }
  for (const e of ELEMENTS) {
    const x = ox + (e.groupNo - 1) * cw;
    const y = oy + (e.period - 1) * ch;
    g.fillStyle = CAT_COLOR[e.category];
    g.globalAlpha = 0.9;
    g.fillRect(x + 3, y + 3, cw - 6, ch - 6);
    g.globalAlpha = 1;
    g.fillStyle = '#10101a';
    g.textAlign = 'left';
    g.font = '600 20px "Segoe UI", system-ui, sans-serif';
    g.fillText(String(e.z), x + 10, y + 26);
    g.textAlign = 'center';
    g.font = '700 46px "Segoe UI", system-ui, sans-serif';
    g.fillText(e.symbol, x + cw / 2, y + 72);
    g.font = '500 17px "Segoe UI", system-ui, sans-serif';
    g.fillText(e.name, x + cw / 2, y + 100, cw - 8);
  }
  for (let p = 1; p <= 4; p++) {
    g.fillStyle = '#7a6a9a';
    g.textAlign = 'right';
    g.font = '600 22px "Segoe UI", system-ui, sans-serif';
    g.fillText(String(p), ox - 8, oy + (p - 1) * ch + 70);
  }
  g.fillStyle = '#9a8aba';
  g.textAlign = 'left';
  g.font = '500 22px "Segoe UI", system-ui, sans-serif';
  g.fillText('Satırlar: periyot (katman sayısı) · Sütunlar: grup (A grubunda değerlik elektron sayısı)', ox, 600);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function atomSculpture(ctx: BuildCtx, x: number, y: number, z: number, scale: number): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.scale.setScalar(scale);
  ctx.group.add(grp);
  const nuc = new THREE.Group();
  grp.add(nuc);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.399;
    const rr = 0.12 * Math.sqrt(i + 1);
    const m = new THREE.Mesh(sphGeo(0.1, 12, 8), emissive(i % 2 ? 0xff6a6a : 0x6aa8ff, 1.0));
    m.position.set(Math.cos(a) * rr, Math.sin(i * 1.7) * 0.16, Math.sin(a) * rr);
    nuc.add(m);
  }
  const rings: { pivot: THREE.Group; e: THREE.Mesh; speed: number }[] = [];
  [0.9, 1.4, 1.9].forEach((rad, i) => {
    const pivot = new THREE.Group();
    pivot.rotation.set(0.4 + i * 0.7, i * 1.1, i * 0.4);
    grp.add(pivot);
    const ring = new THREE.Mesh(torusGeo(rad, 0.012, 6, 64), new THREE.MeshBasicMaterial({ color: 0xc8a8ff, transparent: true, opacity: 0.6 }));
    ring.rotation.x = Math.PI / 2;
    pivot.add(ring);
    const e = new THREE.Mesh(sphGeo(0.07, 10, 8), emissive(0xe8d8ff, 2.2));
    pivot.add(e);
    rings.push({ pivot, e, speed: 1.4 - i * 0.35 });
  });
  const halo = glowSprite(PURPLE, 3.4, 0.35);
  grp.add(halo);
  anim(ctx, (dt, t) => {
    nuc.rotation.y += dt * 0.5;
    rings.forEach((r, i) => {
      const rad = [0.9, 1.4, 1.9][i];
      const a = t * r.speed + i;
      r.e.position.set(Math.cos(a) * rad, 0, Math.sin(a) * rad);
      // halka düzleminde (ring x=π/2 döndürülmüş)
      r.e.position.set(Math.cos(a) * rad, 0, Math.sin(a) * rad);
    });
    grp.rotation.y += dt * 0.15;
  });
  return grp;
}

export function buildChemistry(ctx: BuildCtx): RoomRuntime {
  const r = RECTS.chemistry;
  const H = 5;
  buildLabShell(ctx, 'chemistry', H);
  ceilingDetail(ctx, r.x0, r.x1, r.z0, r.z1, H, 0xf0e8ff, 3, 3);
  anchor(ctx, 5, 4.4, 17, 24, 20);
  anchor(ctx, 14, 4.4, 21, 24, 20);
  anchor(ctx, 10, 4.4, 28, 22, 20, 0xe0ccff);
  const g = ctx.group;

  // ---------- merkez atom heykeli ----------
  atomSculpture(ctx, 10, 3.1, 20.5, 0.85);
  cyl(g, 0.7, 0.9, 0.4, color(0x2c2440, 0.3, 0.7), 10, 0.2, 20.5, 28);
  const rimA = new THREE.Mesh(torusGeo(0.72, 0.03, 6, 40), emissive(PURPLE, 1.6));
  rimA.rotation.x = Math.PI / 2;
  rimA.position.set(10, 0.42, 20.5);
  g.add(rimA);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.4, 2.6, 16, 1, true), holo(PURPLE, 0.12));
  beam.position.set(10, 1.7, 20.5);
  g.add(beam);
  ctx.collision.addCentered('atomSculpt', 10, 20.5, 0.9, 0.9);
  addProp(ctx, 'chem_atom', 'Atom Heykeli', [proxy(g, 1.8, 3.8, 1.8, 10, 2, 20.5)], 'Bohr modeli: çekirdekte proton (kırmızı) ve nötronlar, katmanlarda elektronlar. Gerçek atomlar bunun milyarlarca kat küçüğüdür.');

  // ---------- periyodik tablo (güney duvarı) ----------
  const ptex = periodicTexture();
  const ptMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: ptex, emissiveIntensity: 0.95 });
  const ptPlane = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 2.7), ptMat);
  ptPlane.position.set(10, 2.45, 31.7);
  ptPlane.rotation.y = Math.PI;
  g.add(ptPlane);
  box(g, 8.8, 2.9, 0.08, darkMetal(), 10, 2.45, 31.76);
  box(g, 8.8, 0.06, 0.1, emissive(PURPLE, 1.6), 10, 3.93, 31.7, { cast: false });
  box(g, 8.8, 0.06, 0.1, emissive(PURPLE, 1.6), 10, 0.97, 31.7, { cast: false });
  ctx.interact.register({
    id: 'prop_ptable',
    room: 'chemistry',
    name: () => 'Periyodik Sistem Panosu',
    prompt: () => 'E — İncele',
    proxies: [proxy(g, 8.8, 2.9, 0.5, 10, 2.45, 31.5)],
    range: 5.5,
    onInteract: () => ctx.hooks.onProp('ptable', ''),
    tint: 0xffe08a,
  });

  // ---------- C1: atom yapım makinesi (batı duvarı) ----------
  const m1 = new THREE.Group();
  m1.position.set(2.5, 0, 17.5);
  g.add(m1);
  box(m1, 1.4, 1.0, 2.4, color(0x2c2440, 0.35, 0.7), 0, 0.5, 0);
  cyl(m1, 0.8, 0.8, 1.6, glass(0xe0ccff, 0.22), 0.0, 1.8, 0, 24, { cast: false });
  const smallNuc = new THREE.Group();
  smallNuc.position.set(0, 1.8, 0);
  m1.add(smallNuc);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.399;
    const m = new THREE.Mesh(sphGeo(0.1, 10, 8), emissive(i % 2 ? 0xff6a6a : 0x6aa8ff, 1.1));
    m.position.set(Math.cos(a) * 0.12 * Math.sqrt(i + 1), 0, Math.sin(a) * 0.12 * Math.sqrt(i + 1));
    smallNuc.add(m);
  }
  const eOrb = new THREE.Mesh(sphGeo(0.06, 8, 6), emissive(0xe8d8ff, 2.4));
  smallNuc.add(eOrb);
  anim(ctx, (_dt, t) => {
    smallNuc.rotation.y += _dt * 0.8;
    eOrb.position.set(Math.cos(t * 2) * 0.55, 0.05, Math.sin(t * 2) * 0.55);
  });
  ctx.collision.addCentered('m1', 2.5, 17.5, 0.75, 1.25);
  const s1 = dynScreen(m1, 1.0, 0.45, 320, 142, 0.72, 0.8, 0, Math.PI / 2, 1.2);
  const d1 = (s: string) =>
    s1.redraw((c, w, h) => {
      c.fillStyle = '#0e0a18';
      c.fillRect(0, 0, w, h);
      c.fillStyle = s === 'solved' ? '#39ff7a' : s === 'ready' ? '#e0ccff' : '#ff5a4a';
      c.font = '700 28px monospace';
      c.textAlign = 'center';
      c.fillText('p⁺  n⁰  e⁻', w / 2, 56);
      c.fillText(s === 'solved' ? 'TAMAM ✓' : s === 'locked' ? 'KİLİTLİ' : 'AYARLA', w / 2, 112);
    });
  d1('ready');
  addStation(ctx, 'c1', [proxy(g, 1.6, 3.0, 2.6, 2.5, 1.5, 17.5)], { lamp: [2.5, 2.9, 19], onState: (s) => d1(s) });
  const atomTex = TEX.board(['Z = proton sayısı', 'A = proton + nötron', 'nötron = A − Z', 'elektron = Z − yük'], { title: 'ATOMUN YAPISI', accent: PURPLE_CSS, w: 768, h: 512, font: 40, bg: '#150f22' });
  poster(g, atomTex, 2.4, 1.6, 1.28, 2.5, 14.2, Math.PI / 2);
  addClue(ctx, 'c_c_atom', 'Poster: Atomun Yapısı', [proxy(g, 0.4, 1.7, 2.5, 1.4, 2.5, 14.2)]);

  // ---------- C2: elektron dizilim makinesi (batı duvarı) ----------
  const m2 = new THREE.Group();
  m2.position.set(2.5, 0, 24);
  g.add(m2);
  box(m2, 1.4, 2.2, 2.4, color(0x2c2440, 0.35, 0.7), 0, 1.1, 0);
  for (let i = 0; i < 4; i++) {
    const rr = 0.25 + i * 0.18;
    const tr = new THREE.Mesh(torusGeo(rr, 0.015, 6, 40), emissive(PURPLE, 1.4));
    tr.position.set(0.72, 1.5, 0);
    tr.rotation.y = Math.PI / 2;
    m2.add(tr);
  }
  sph(m2, 0.1, emissive(0xff6a6a, 1.6), 0.74, 1.5, 0);
  ctx.collision.addCentered('m2', 2.5, 24, 0.75, 1.25);
  const s2 = dynScreen(m2, 1.0, 0.45, 320, 142, 0.72, 0.65, 0, Math.PI / 2, 1.2);
  const d2 = (s: string) =>
    s2.redraw((c, w, h) => {
      c.fillStyle = '#0e0a18';
      c.fillRect(0, 0, w, h);
      c.fillStyle = s === 'solved' ? '#39ff7a' : s === 'ready' ? '#e0ccff' : '#ff5a4a';
      c.font = '700 26px monospace';
      c.textAlign = 'center';
      c.fillText('1s² 2s² 2p⁶…', w / 2, 56);
      c.fillText(s === 'solved' ? 'TAMAM ✓' : s === 'locked' ? 'ÇEKİRDEK YOK' : 'DİZİLİM', w / 2, 112);
    });
  d2('locked');
  addStation(ctx, 'c2', [proxy(g, 1.6, 2.4, 2.6, 2.5, 1.2, 24)], { lamp: [2.5, 2.5, 24], onState: (s) => d2(s) });
  const cfgTex = TEX.board(['1s → 2s → 2p → 3s', '→ 3p → 4s → 3d', 's: 2 · p: 6 · d: 10', 'K, L, M, N katmanları'], { title: 'ELEKTRON DİZİLİMİ', accent: PURPLE_CSS, w: 768, h: 512, font: 38, bg: '#150f22' });
  poster(g, cfgTex, 2.4, 1.6, 1.28, 2.5, 28.6, Math.PI / 2);
  addClue(ctx, 'c_c_config', 'Elektron Dizilimi Çizelgesi', [proxy(g, 0.4, 1.7, 2.5, 1.4, 2.5, 28.6)]);

  // ---------- C3: orbital panosu (doğu duvarı) ----------
  const m3 = new THREE.Group();
  m3.position.set(17.6, 0, 18);
  g.add(m3);
  box(m3, 0.5, 2.5, 3.2, color(0x2c2440, 0.35, 0.7), 0, 1.25, 0);
  const ob = dynScreen(m3, 2.8, 1.6, 640, 366, -0.27, 1.5, 0, -Math.PI / 2, 1.1);
  const d3 = (s: string) =>
    ob.redraw((c, w, h) => {
      c.fillStyle = '#0e0a18';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = s === 'solved' ? '#39ff7a' : '#b37bff';
      c.lineWidth = 3;
      const rows = [['1s', 1], ['2s', 1], ['2p', 3], ['3s', 1]] as [string, number][];
      rows.forEach(([n, b], i) => {
        c.fillStyle = '#e0ccff';
        c.font = '700 28px monospace';
        c.fillText(n, 24, 70 + i * 70);
        for (let k = 0; k < b; k++) c.strokeRect(100 + k * 70, 40 + i * 70, 56, 44);
      });
      c.fillStyle = s === 'solved' ? '#39ff7a' : s === 'locked' ? '#ff5a4a' : '#ffd08a';
      c.font = '700 30px monospace';
      c.fillText(s === 'solved' ? 'TAMAM ✓' : s === 'locked' ? 'MODÜL YOK' : '↑↓ yerleştir', 330, 330);
    });
  d3('locked');
  ctx.collision.addCentered('m3', 17.6, 18, 0.3, 1.6);
  addStation(ctx, 'c3', [proxy(g, 1.0, 2.6, 3.3, 17.6, 1.3, 18)], { lamp: [17.6, 2.7, 18], onState: (s) => d3(s) });
  bench(ctx, 17.9, 22.4, 0.9, 1.3, PURPLE, 0, false);
  noteSheet(g, 17.9, 0.99, 22.4, 0.3);
  addClue(ctx, 'c_c_orbital', 'Orbital Kuralları Kartı', [proxy(g, 0.6, 0.4, 0.6, 17.9, 1.05, 22.4)]);

  // ---------- C4: periyodik terminal ----------
  const t4 = terminal(ctx, 4.7, 30.5, Math.PI, PURPLE);
  const d4 = (s: string) =>
    t4.screen.redraw((c, w, h) => {
      c.fillStyle = '#0e0a18';
      c.fillRect(0, 0, w, h);
      c.fillStyle = s === 'solved' ? '#39ff7a' : s === 'ready' ? '#e0ccff' : '#ff5a4a';
      c.font = '700 28px monospace';
      c.textAlign = 'center';
      c.fillText('PERİYODİK TERMİNAL', w / 2, 60);
      c.fillText(s === 'solved' ? 'TAMAM ✓' : s === 'locked' ? 'ÇİP YOK' : 'ELEMENT BUL', w / 2, 120);
    });
  d4('locked');
  addStation(ctx, 'c4', [proxy(g, 1.5, 1.9, 0.9, 4.7, 1.1, 30.5)], { lamp: [4.7, 2.3, 30.5], onState: (s) => d4(s) });

  // ---------- C5: madde tanıma makinesi ----------
  const m5 = new THREE.Group();
  m5.position.set(16.2, 0, 28.4);
  g.add(m5);
  box(m5, 2.4, 0.9, 1.2, color(0x2c2440, 0.35, 0.7), 0, 0.45, 0);
  box(m5, 1.2, 0.6, 0.8, metal(0xcfc8e0, 0.3), -0.4, 1.2, 0);
  cyl(m5, 0.2, 0.2, 0.5, glass(0xe0ccff, 0.3), 0.7, 1.15, 0, 16);
  const lens = cyl(m5, 0.14, 0.14, 0.5, metal(0x88829a, 0.3), -0.4, 1.7, 0, 16);
  lens.rotation.z = 0.4;
  const beam5 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), emissive(0xff66ff, 2));
  beam5.rotation.z = Math.PI / 2;
  beam5.position.set(0.15, 1.2, 0);
  m5.add(beam5);
  anim(ctx, (_dt, t) => (beam5.scale.x = 1 + Math.sin(t * 6) * 0.3));
  ctx.collision.addCentered('m5', 16.2, 28.4, 1.25, 0.65);
  const s5 = dynScreen(m5, 1.0, 0.5, 320, 160, 0.3, 1.9, 0.52, 0, 1.2);
  const d5 = (s: string) =>
    s5.redraw((c, w, h) => {
      c.fillStyle = '#0e0a18';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = s === 'solved' ? '#39ff7a' : '#ff66ff';
      c.lineWidth = 2;
      c.beginPath();
      for (let x = 0; x < w; x += 4) c.lineTo(x, 100 + Math.sin(x * 0.12) * 20 * Math.sin(x * 0.02 + 1));
      c.stroke();
      c.fillStyle = s === 'locked' ? '#ff5a4a' : '#e0ccff';
      c.font = '700 24px monospace';
      c.fillText(s === 'locked' ? 'ANAHTAR YOK' : s === 'solved' ? 'TAMAM ✓' : 'SPEKTRUM', 12, 30);
    });
  d5('locked');
  addStation(ctx, 'c5', [proxy(g, 2.6, 2.2, 1.4, 16.2, 1.1, 28.4)], { lamp: [16.2, 2.5, 28.4], onState: (s) => d5(s) });
  const idTex = TEX.board(['Katman dizilimi → Z', 'son katman → grup', 'katman sayısı → periyot'], { title: 'TANIMA KILAVUZU', accent: PURPLE_CSS, w: 768, h: 384, font: 38, bg: '#150f22' });
  poster(g, idTex, 2.2, 1.1, 18.72, 2.7, 24.5, -Math.PI / 2);
  addClue(ctx, 'c_c_ident', 'Tanıma Makinesi Kılavuzu', [proxy(g, 0.4, 1.2, 2.3, 18.6, 2.7, 24.5)]);
  const ptNote = TEX.board(['Periyot = katman sayısı', 'A grubu = değerlik e⁻', '1A alkali · 2A t. alkali', '7A halojen · 8A soygaz'], { title: 'PERİYODİK SİSTEM NOTU', accent: PURPLE_CSS, w: 768, h: 512, font: 36, bg: '#150f22' });
  poster(g, ptNote, 2.2, 1.45, 15.4, 2.3, 12.28, 0);
  addClue(ctx, 'c_c_table', 'Periyodik Sistem Notu', [proxy(g, 2.3, 1.55, 0.4, 15.4, 2.3, 12.4)]);

  // ---------- dekor: laboratuvar adası, çeker ocak, raflar ----------
  bench(ctx, 9.2, 24.8, 3.2, 1.1, PURPLE, 0);
  const cols = [0xb37bff, 0x7affd0, 0xffa8e0, 0x7ab8ff, 0xffe08a];
  for (let i = 0; i < 5; i++) flask(g, 7.8 + i * 0.7, 0.96, 24.8, cols[i], 1.1, (['erlen', 'beaker', 'round'] as const)[i % 3]);
  for (let i = 0; i < 3; i++) cyl(g, 0.12, 0.12, 0.5, glass(0xe0ccff, 0.3), 12.2 + i * 0, 1.2, 24.4 + i * 0.35, 12);
  bench(ctx, 5.0, 28.0, 0.9, 2.0, PURPLE, 0);
  // çeker ocaklar (kuzey duvarı, doğu)
  for (let i = 0; i < 2; i++) {
    const hx = 12.5 + i * 2.8;
    box(g, 2.4, 2.4, 0.9, color(0xd6d0e6, 0.4, 0.4), hx, 1.2, 12.6);
    box(g, 2.0, 1.0, 0.04, glass(0xcfd8ff, 0.3), hx, 1.5, 13.1);
    box(g, 2.2, 0.06, 0.8, emissive(0xe0ccff, 1.1), hx, 2.35, 12.9, { cast: false });
    ctx.collision.addCentered(`hood${i}`, hx, 12.6, 1.2, 0.45);
    flask(g, hx, 0.98, 12.7, cols[i], 1.2);
  }
  // şişe rafı (instanced)
  const bottles: { x: number; y: number; z: number }[] = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 14; i++) bottles.push({ x: 2.6 + i * 0.28, y: 1.5 + row * 0.55, z: 31.4 });
  box(g, 4.4, 0.04, 0.3, metal(0xa098b8, 0.4), 4.6, 1.38, 31.5);
  box(g, 4.4, 0.04, 0.3, metal(0xa098b8, 0.4), 4.6, 1.93, 31.5);
  instanced(g, new THREE.CylinderGeometry(0.07, 0.07, 0.34, 10), emissive(0xb37bff, 0.55), bottles.slice(0, 14).map((b) => ({ ...b, y: 1.57 })));
  instanced(g, new THREE.CylinderGeometry(0.07, 0.07, 0.34, 10), emissive(0x7affd0, 0.5), bottles.slice(14, 28).map((b) => ({ ...b, y: 2.12 })));
  locker(ctx, 18.4, 14.2, -Math.PI / 2, PURPLE);
  locker(ctx, 18.4, 15.2, -Math.PI / 2, PURPLE);
  addProp(ctx, 'chem_hood', 'Çeker Ocak', [proxy(g, 5.8, 2.6, 1.2, 14.0, 1.3, 12.7)], 'Çeker ocak: Kimyasal buharlar burada dışarı atılır. Bu görevde tüm kimyasal işlemler sanal ve güvenlidir.');
  wallSign(g, 'KİMYA LABORATUVARI', 'Madde ve Atom', 8.2, 4.1, 12.3, 0, PURPLE_CSS, 3, 0.75);
  particles(ctx, 90, { x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: 0.3, y1: 4.6 }, 0xe0ccff, 0.04, 0.05, 0.5);
  void elementBySymbol;
  void boxGeo;
  return { id: 'chemistry', group: ctx.group, key: { x: 10, y: 4.7, z: 22, color: 0xe8dcff, intensity: 130 }, tone: 260, fogDensity: 0.014 };
}
