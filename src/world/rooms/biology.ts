import * as THREE from 'three';
import { color, darkMetal, emissive, glass, holo, metal } from '../../engine/materials';
import * as TEX from '../../engine/textures';
import { RECTS } from '../layout';
import { anchor, anim, box, cyl, dynScreen, glowSprite, instanced, particles, proxy, sphGeo, torusGeo, boxGeo, type BuildCtx } from '../kit';
import { bench, ceilingDetail, flask, noteSheet, poster, pot, terminal, wallSign, locker } from '../props';
import { addClue, addProp, addStation } from '../stations';
import { buildLabShell } from './common';
import type { RoomRuntime } from '../World';

const GREEN = 0x4ad66d;
const GREEN_CSS = '#4ad66d';

function leafBed(ctx: BuildCtx, x: number, z: number, w: number, d: number, count: number, h = 0.7): void {
  const mat = new THREE.MeshStandardMaterial({ map: TEX.leafTexture('#1d7a3a', '#4fcf6c'), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7 });
  const geo = new THREE.PlaneGeometry(0.28, 0.7);
  geo.translate(0, 0.35, 0);
  const im = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (let i = 0; i < count; i++) {
    e.set((Math.random() - 0.5) * 0.9, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.6);
    q.setFromEuler(e);
    const s = 0.7 + Math.random() * 0.9;
    m.compose(new THREE.Vector3(x + (Math.random() - 0.5) * w, 0.45, z + (Math.random() - 0.5) * d), q, new THREE.Vector3(s, s * h * 1.4, s));
    im.setMatrixAt(i, m);
  }
  im.castShadow = true;
  im.receiveShadow = true;
  ctx.group.add(im);
}

function planter(ctx: BuildCtx, x: number, z: number, w: number, d: number, count = 60): void {
  box(ctx.group, w, 0.45, d, color(0x3a3428, 0.8, 0.1), x, 0.225, z);
  box(ctx.group, w - 0.1, 0.04, d - 0.1, color(0x2a1f14, 1, 0), x, 0.45, z, { cast: false });
  leafBed(ctx, x, z, w - 0.3, d - 0.3, count);
  ctx.collision.addCentered(`planter_${x}_${z}`, x, z, w / 2, d / 2);
}

export function buildBiology(ctx: BuildCtx): RoomRuntime {
  const r = RECTS.biology;
  const H = 5;
  buildLabShell(ctx, 'biology', H);
  ceilingDetail(ctx, r.x0, r.x1, r.z0, r.z1, H, 0xd8ffe0, 3, 3);
  anchor(ctx, -14, 4.4, 17, 24, 20);
  anchor(ctx, -5, 4.4, 21, 24, 20);
  anchor(ctx, -10, 4.4, 28, 22, 20, 0xb8ffc8);
  const g = ctx.group;

  // ---------- bitkiler ----------
  planter(ctx, -17.2, 13.6, 3.2, 1.2, 70);
  planter(ctx, -2.8, 13.6, 3.2, 1.2, 70);
  planter(ctx, -17.4, 30.6, 3, 1.2, 60);
  pot(g, -2.2, 31, 1.4, 'palm');
  pot(g, -2.4, 19.5, 1.3, 'fern');
  pot(g, -17.8, 20.6, 1.3, 'palm');
  ctx.collision.addCentered('bp1', -2.2, 31, 0.4, 0.4);
  ctx.collision.addCentered('bp2', -2.4, 19.5, 0.4, 0.4);
  ctx.collision.addCentered('bp3', -17.8, 20.6, 0.4, 0.4);
  // ---------- hücre modeli (merkez) ----------
  const cellG = new THREE.Group();
  cellG.position.set(-10, 1.9, 21.5);
  g.add(cellG);
  cyl(g, 0.7, 0.85, 1.0, color(0x20332a, 0.4, 0.6), -10, 0.5, 21.5, 24);
  const rimC = new THREE.Mesh(torusGeo(0.72, 0.03, 6, 32), emissive(GREEN, 1.6));
  rimC.rotation.x = Math.PI / 2;
  rimC.position.set(-10, 1.02, 21.5);
  g.add(rimC);
  const membrane = new THREE.Mesh(sphGeo(0.95, 32, 20), new THREE.MeshPhysicalMaterial({ color: 0x8cf0b0, transparent: true, opacity: 0.22, roughness: 0.15, side: THREE.DoubleSide, depthWrite: false }));
  cellG.add(membrane);
  const nucleus = new THREE.Mesh(sphGeo(0.3, 24, 16), color(0x6a4aa8, 0.4, 0.1));
  nucleus.position.set(0.1, 0.05, 0);
  cellG.add(nucleus);
  const nucleolus = new THREE.Mesh(sphGeo(0.1, 16, 12), emissive(0xff9a5a, 0.8));
  nucleolus.position.set(0.2, 0.1, 0.1);
  cellG.add(nucleolus);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const mt = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.16, 4, 8), color(0xe06a5a, 0.5, 0.1));
    mt.position.set(Math.cos(a) * 0.62, Math.sin(a * 2) * 0.3, Math.sin(a) * 0.62);
    mt.rotation.set(a, a * 2, 0);
    cellG.add(mt);
  }
  const chl: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [];
  for (let i = 0; i < 40; i++) {
    const a = i * 2.399;
    const rr = 0.45 + (i % 5) * 0.08;
    chl.push({ x: Math.cos(a) * rr, y: Math.sin(i * 1.3) * 0.5, z: Math.sin(a) * rr, sx: 0.5, sy: 0.5, sz: 0.5 });
  }
  instanced(cellG, sphGeo(0.04, 8, 6), emissive(0xb8ffd0, 0.7), chl);
  anim(ctx, (dt) => {
    cellG.rotation.y += dt * 0.25;
  });
  ctx.collision.addCentered('cellModel', -10, 21.5, 0.9, 0.9);
  addProp(ctx, 'bio_cell', 'Hücre Modeli', [proxy(g, 1.9, 2.2, 1.9, -10, 1.6, 21.5)], 'Büyük hücre modeli: zarla çevrili çekirdek, mitokondriler ve ribozomlar görülüyor. Gerçek bir hücre bunun milyonlarca kat küçüğüdür.');

  // ---------- DNA sarmalı ----------
  const dna = new THREE.Group();
  dna.position.set(-3.4, 1.9, 17.4);
  g.add(dna);
  cyl(g, 0.45, 0.55, 0.5, color(0x20332a, 0.4, 0.6), -3.4, 0.25, 17.4, 20);
  const strand: { x: number; y: number; z: number }[] = [];
  const strand2: { x: number; y: number; z: number }[] = [];
  const rungs: { x: number; y: number; z: number; sx: number; ry: number }[] = [];
  for (let i = 0; i < 28; i++) {
    const y = (i - 14) * 0.1;
    const a = i * 0.45;
    strand.push({ x: Math.cos(a) * 0.3, y, z: Math.sin(a) * 0.3 });
    strand2.push({ x: Math.cos(a + Math.PI) * 0.3, y, z: Math.sin(a + Math.PI) * 0.3 });
    rungs.push({ x: 0, y, z: 0, sx: 1, ry: -a });
  }
  instanced(dna, sphGeo(0.06, 10, 8), emissive(0x6ad0ff, 1.2), strand);
  instanced(dna, sphGeo(0.06, 10, 8), emissive(0xff8ad0, 1.2), strand2);
  instanced(dna, boxGeo(0.6, 0.02, 0.02), emissive(0xe8ffe8, 0.6), rungs.map((r2) => ({ ...r2, sx: 1 })));
  anim(ctx, (dt) => (dna.rotation.y += dt * 0.7));
  ctx.collision.addCentered('dnaBase', -3.4, 17.4, 0.5, 0.5);

  // ---------- B1: araştırma terminali (batı duvarı) ----------
  const t1 = terminal(ctx, -17.6, 16.5, Math.PI / 2, GREEN);
  const draw1 = (s: string) =>
    t1.screen.redraw((c, w, h) => {
      c.fillStyle = '#04140a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = s === 'solved' ? '#39ff7a' : '#b8ffc8';
      c.font = '700 28px monospace';
      c.fillText('ARAŞTIRMA KAYITLARI', 30, 44);
      c.font = '24px monospace';
      ['1 ░░░░░░░░░', '2 ░░░░░░░░', '3 ░░░░░░░░░░', '4 ░░░░░░░'].forEach((l, i) => c.fillText(s === 'solved' ? l.replace(/░/g, '█') : l, 30, 96 + i * 36));
    });
  draw1('ready');
  addStation(ctx, 'b1', [proxy(g, 0.9, 1.9, 1.5, -17.6, 1.1, 16.5)], { lamp: [-17.6, 2.3, 16.5], onState: (s) => draw1(s) });
  noteSheet(g, -17.3, 0.99, 15.2, 0.2);
  bench(ctx, -17.4, 14.8, 0.9, 1.4, GREEN, 0, false);
  addClue(ctx, 'b_c_sci', 'Araştırma Günlüğü', [proxy(g, 0.7, 0.4, 0.7, -17.3, 1.05, 15.2)]);

  // ---------- Poster: canlıların ortak özellikleri ----------
  const lifeTex = TEX.board(['Hücresel yapı', 'Metabolizma', 'Üreme', 'Büyüme ve gelişme', 'Uyarılara tepki', 'Homeostazi · Uyum'], { title: 'CANLILARIN ORTAK ÖZELLİKLERİ', accent: GREEN_CSS, w: 768, h: 512, font: 40, bg: '#0c1a12' });
  poster(g, lifeTex, 2.6, 1.75, -18.72, 2.4, 20.0, Math.PI / 2);
  addClue(ctx, 'b_c_life', 'Poster: Canlıların Özellikleri', [proxy(g, 0.4, 1.85, 2.7, -18.6, 2.4, 20.0)]);

  // ---------- B2: numune analizörü ----------
  bench(ctx, -17.2, 24.2, 1.6, 3.4, GREEN, 0);
  const an = new THREE.Group();
  an.position.set(-17.2, 0.96, 24.2);
  g.add(an);
  box(an, 1.1, 0.5, 1.8, darkMetal(), 0, 0.25, 0);
  const jarMats = [0x6aff9a, 0xff9a6a, 0xe0e0ff, 0xffd86a];
  for (let i = 0; i < 4; i++) {
    cyl(an, 0.16, 0.16, 0.34, glass(0xcfeedd, 0.3), 0, 0.67, -0.65 + i * 0.43, 16);
    cyl(an, 0.12, 0.12, 0.18, emissive(jarMats[i], 0.9), 0, 0.57, -0.65 + i * 0.43, 12);
  }
  const t2s = dynScreen(an, 0.9, 0.4, 320, 142, 0.45, 0.7, 0, Math.PI / 2, 1.2);
  const draw2 = (s: string) =>
    t2s.redraw((c, w, h) => {
      c.fillStyle = '#04140a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = s === 'solved' ? '#39ff7a' : s === 'ready' ? '#b8ffc8' : '#ff5a4a';
      c.font = '700 32px monospace';
      c.textAlign = 'center';
      c.fillText(s === 'locked' ? 'KİT YOK' : s === 'solved' ? 'ANALİZ ✓' : 'CANLI / CANSIZ?', w / 2, 82);
    });
  draw2('locked');
  addStation(ctx, 'b2', [proxy(g, 1.7, 1.4, 3.5, -17.2, 1.3, 24.2)], { lamp: [-17.8, 2.1, 24.2], onState: (s) => draw2(s) });
  // numune rafı (dekor)
  box(g, 0.4, 0.05, 3.2, metal(0x7d8a80, 0.4), -18.5, 2.3, 24.2);
  for (let i = 0; i < 6; i++) flask(g, -18.5, 2.33, 22.9 + i * 0.5, [0x6aff9a, 0xff9a6a, 0xe0b0ff][i % 3], 1, i % 2 ? 'beaker' : 'round');

  // ---------- B3: su-mineral istasyonu (güney duvarı) ----------
  const tank = new THREE.Group();
  tank.position.set(-10, 0, 30.4);
  g.add(tank);
  cyl(tank, 1.0, 1.1, 0.35, darkMetal(), 0, 0.175, 0, 28);
  const water = cyl(tank, 0.92, 0.92, 2.1, new THREE.MeshStandardMaterial({ color: 0x6ad0ff, emissive: 0x1a6a9a, emissiveIntensity: 0.6, transparent: true, opacity: 0.6, roughness: 0.1 }), 0, 1.4, 0, 28, { cast: false });
  void water;
  cyl(tank, 1.0, 1.0, 2.2, glass(0xd8f4ff, 0.15), 0, 1.4, 0, 28, { cast: false });
  cyl(tank, 1.1, 1.0, 0.12, darkMetal(), 0, 2.55, 0, 28);
  const bubbles = particles(ctx, 40, { x0: -10.5, x1: -9.5, z0: 29.9, z1: 30.9, y0: 0.5, y1: 2.4 }, 0xd8f4ff, 0.06, 0.4, 0.8);
  void bubbles;
  ctx.collision.addCentered('tank', -10, 30.4, 1.1, 1.1);
  const wc = terminal(ctx, -13.4, 30.7, Math.PI, GREEN);
  const draw3 = (s: string) =>
    wc.screen.redraw((c, w, h) => {
      c.fillStyle = '#04140a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = s === 'solved' ? '#39ff7a' : s === 'ready' ? '#b8ffc8' : '#ff5a4a';
      c.font = '700 30px monospace';
      c.textAlign = 'center';
      c.fillText('H₂O · MİNERAL', w / 2, 60);
      c.fillText(s === 'locked' ? 'ÖRNEK YOK' : s === 'solved' ? 'ANALİZ ✓' : 'ANALİZ', w / 2, 120);
    });
  draw3('locked');
  addStation(ctx, 'b3', [proxy(g, 1.5, 1.9, 0.9, -13.4, 1.1, 30.7), proxy(g, 2.2, 3, 2.2, -10, 1.5, 30.4)], { lamp: [-13.4, 2.3, 30.7], onState: (s) => draw3(s) });
  const waterTex = TEX.board(['Kohezyon: suyun suya', 'Adhezyon: suyun yüzeye', 'Yüksek özgül ısı', 'İyi çözücü'], { title: 'SUYUN ÖZELLİKLERİ', accent: GREEN_CSS, w: 768, h: 512, font: 38, bg: '#0c1a12' });
  poster(g, waterTex, 2.4, 1.6, -16.2, 2.4, 31.72, Math.PI);
  addClue(ctx, 'b_c_water', 'Poster: Suyun Özellikleri', [proxy(g, 2.5, 1.7, 0.4, -16.2, 2.4, 31.6)]);
  const minTex = TEX.board(['Fe → hemoglobin', 'Ca → kemik, kas', 'I → tiroksin', 'Mg → klorofil'], { title: 'MİNERAL TABLOSU', accent: GREEN_CSS, w: 768, h: 512, font: 40, bg: '#0c1a12' });
  poster(g, minTex, 2.4, 1.6, -4.6, 2.4, 31.72, Math.PI);
  addClue(ctx, 'b_c_mineral', 'Mineral Tablosu', [proxy(g, 2.5, 1.7, 0.4, -4.6, 2.4, 31.6)]);

  // ---------- B4: makromolekül montaj makinesi (doğu duvarı) ----------
  const mach = new THREE.Group();
  mach.position.set(-2.4, 0, 22.5);
  g.add(mach);
  box(mach, 1.4, 2.3, 3.6, color(0x1d3a2b, 0.4, 0.7), 0, 1.15, 0);
  box(mach, 0.1, 1.1, 3.2, glass(0xcfffe0, 0.2), -0.7, 1.35, 0);
  const molecules: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const mm = new THREE.Mesh(sphGeo(0.17, 14, 10), emissive([0xffb02e, 0x6ad0ff, 0xff7aa8][i % 3], 1.0));
    mm.position.set(-0.45, 1.3, -1.2 + i * 0.4);
    mach.add(mm);
    molecules.push(mm);
  }
  for (let i = 0; i < 6; i++) box(mach, 0.04, 0.04, 0.36, emissive(0xe8ffe8, 0.8), -0.45, 1.3, -1.0 + i * 0.4, { cast: false });
  anim(ctx, (_dt, t) => molecules.forEach((m, i) => (m.position.y = 1.3 + Math.sin(t * 2 + i) * 0.05)));
  const arm = new THREE.Group();
  arm.position.set(-0.5, 2.3, 0);
  mach.add(arm);
  box(arm, 0.1, 0.8, 0.1, metal(0x9ad0aa, 0.3), 0, -0.4, 0);
  box(arm, 0.5, 0.08, 0.08, metal(0x9ad0aa, 0.3), 0, -0.8, 0);
  anim(ctx, (_dt, t) => (arm.position.z = Math.sin(t * 0.8) * 1.2));
  const mScr = dynScreen(mach, 1.2, 0.55, 384, 176, -0.72, 1.95, 0, -Math.PI / 2, 1.2);
  const draw4 = (s: string) =>
    mScr.redraw((c, w, h) => {
      c.fillStyle = '#04140a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = s === 'solved' ? '#39ff7a' : s === 'ready' ? '#b8ffc8' : '#ff5a4a';
      c.font = '700 30px monospace';
      c.textAlign = 'center';
      c.fillText('MONOMER → POLİMER', w / 2, 64);
      c.fillText(s === 'locked' ? 'BAĞLAYICI YOK' : s === 'solved' ? 'MONTAJ ✓' : '− H₂O  /  + H₂O', w / 2, 120);
    });
  draw4('locked');
  ctx.collision.addCentered('machine', -2.4, 22.5, 0.75, 1.85);
  addStation(ctx, 'b4', [proxy(g, 1.5, 2.4, 3.7, -2.4, 1.2, 22.5)], { lamp: [-2.4, 2.6, 22.5], onState: (s) => draw4(s) });
  const macTex = TEX.board(['n monomer → n − 1 bağ', 'her bağ: + 1 H₂O', 'hidroliz: − 1 H₂O', 'lipit: polimer değil'], { title: 'MAKROMOLEKÜL', accent: GREEN_CSS, w: 768, h: 512, font: 38, bg: '#0c1a12' });
  poster(g, macTex, 2.2, 1.45, -1.28, 2.4, 18.4, -Math.PI / 2);
  addClue(ctx, 'b_c_macro', 'Makromolekül Şeması', [proxy(g, 0.4, 1.55, 2.3, -1.4, 2.4, 18.4)]);

  // ---------- B5: mikroskop tezgâhı ----------
  bench(ctx, -2.7, 27.8, 1.1, 2.4, GREEN, 0);
  const mic = new THREE.Group();
  mic.position.set(-2.7, 0.96, 27.8);
  mic.rotation.y = -Math.PI / 2;
  g.add(mic);
  box(mic, 0.4, 0.06, 0.5, darkMetal(), 0, 0.03, 0);
  box(mic, 0.08, 0.5, 0.08, metal(0xd8d8d0, 0.3), 0, 0.28, -0.18);
  const tubeM = cyl(mic, 0.05, 0.05, 0.45, metal(0xe8e8e0, 0.25), 0, 0.55, -0.05, 14);
  tubeM.rotation.x = -0.5;
  cyl(mic, 0.04, 0.04, 0.1, darkMetal(), 0, 0.72, -0.2, 12);
  box(mic, 0.3, 0.025, 0.25, metal(0xb0b0a8, 0.3), 0, 0.32, 0.04);
  for (let i = 0; i < 3; i++) cyl(mic, 0.025, 0.025, 0.1, metal(0x909088, 0.3), -0.06 + i * 0.06, 0.42, 0.08, 8);
  const mScreen = dynScreen(g, 0.9, 0.55, 320, 196, -2.7, 1.55, 29.6, Math.PI, 1.2);
  const draw5 = (s: string) =>
    mScreen.redraw((c, w, h) => {
      c.fillStyle = '#04140a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#1c3a26';
      c.beginPath();
      c.arc(w / 2, h / 2, 78, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = s === 'solved' ? '#39ff7a' : '#7affb0';
      c.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.arc(w / 2 + (i - 2) * 22, h / 2 + (i % 2) * 10 - 5, 16, 0, Math.PI * 2);
        c.stroke();
      }
      c.fillStyle = s === 'locked' ? '#ff5a4a' : '#b8ffc8';
      c.font = '700 24px monospace';
      c.fillText(s === 'locked' ? 'LENS YOK' : s === 'solved' ? '1000× ✓' : '40× 100× 400×', 10, 26);
    });
  draw5('locked');
  box(g, 1.0, 0.65, 0.06, darkMetal(), -2.7, 1.55, 29.68);
  addStation(ctx, 'b5', [proxy(g, 1.4, 1.5, 2.4, -2.7, 1.3, 27.8)], { lamp: [-2.7, 2.2, 29.6], onState: (s) => draw5(s) });
  const micTex = TEX.board(['Büyütme = oküler × objektif', 'Oküler 10×; objektif 4×-100×', 'Önce küçük büyütme, sonra ince ayar', 'Bitki: duvar+kloroplast · Bakteri: çekirdek yok'], { title: 'MİKROSKOP KARTI', accent: GREEN_CSS, w: 768, h: 512, font: 34, bg: '#0c1a12' });
  poster(g, micTex, 2.2, 1.45, -1.28, 2.2, 25.4, -Math.PI / 2);
  addClue(ctx, 'b_c_micro', 'Mikroskop Kullanım Kartı', [proxy(g, 0.4, 1.55, 2.3, -1.4, 2.2, 25.4)]);

  // ---------- dekor: hidroponik raf, dolap, petri ----------
  for (let i = 0; i < 3; i++) {
    const rx = -11.5 + i * 2.2;
    box(g, 1.9, 0.08, 0.7, metal(0x7d8a80, 0.4), rx, 1.1 + 0, 13.3);
    box(g, 1.9, 0.08, 0.7, metal(0x7d8a80, 0.4), rx, 2.2, 13.3);
    box(g, 1.8, 0.04, 0.3, emissive(0xff66cc, 1.4), rx, 2.0, 13.3, { cast: false, receive: false });
    leafBed(ctx, rx, 13.3, 1.6, 0.5, 14, 0.5);
    ctx.collision.addCentered(`hydro${i}`, rx, 13.3, 1.0, 0.4);
  }
  locker(ctx, -18.3, 28.5, Math.PI / 2, GREEN);
  locker(ctx, -18.3, 29.5, Math.PI / 2, GREEN);
  addProp(ctx, 'bio_fridge', 'Numune Dolabı', [proxy(g, 0.7, 2.2, 2.2, -18.3, 1.1, 29)], 'Numune dolabı: Üzerinde "−20 °C — Açmayın" yazıyor. Kilitlenme sırasında soğutma sistemi otomatik olarak çalışmaya devam ediyor.');
  wallSign(g, 'BİYOLOJİ LABORATUVARI', 'Yaşamın Bilimi', -10.2, 4.1, 12.3, 0, GREEN_CSS, 3, 0.75);
  particles(ctx, 100, { x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: 0.3, y1: 4.6 }, 0xc8ffd8, 0.045, 0.06, 0.5);
  void holo;
  void glowSprite;
  return { id: 'biology', group: ctx.group, key: { x: -10, y: 4.7, z: 22, color: 0xd8ffe0, intensity: 130 }, tone: 170, fogDensity: 0.016 };
}
