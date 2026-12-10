import * as THREE from 'three';
import { color, darkMetal, emissive, glass, hazardMat, metal } from '../../engine/materials';
import * as TEX from '../../engine/textures';
import { RECTS } from '../layout';
import { anchor, anim, box, cyl, dynScreen, glowSprite, instanced, particles, proxy, sph, torusGeo, boxGeo, tube, type BuildCtx } from '../kit';
import { bench, ceilingDetail, noteSheet, poster, terminal, tween, wallSign, crate, pipeRun, floorDecal } from '../props';
import { addClue, addProp, addStation } from '../stations';
import { buildLabShell } from './common';
import { drawerDesk } from '../furniture';
import type { RoomRuntime } from '../World';

const AMBER = 0xffb02e;
const AMBER_CSS = '#ffb02e';

function gear(parent: THREE.Object3D, r: number, teeth: number, thick: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  const body = cyl(g, r, r, thick, mat, 0, 0, 0, 32);
  body.rotation.x = Math.PI / 2;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const t = box(g, r * 0.28, r * 0.22, thick, mat, Math.cos(a) * (r + r * 0.08), Math.sin(a) * (r + r * 0.08), 0);
    t.rotation.z = a;
  }
  const hub = cyl(g, r * 0.25, r * 0.25, thick * 1.3, darkMetal(), 0, 0, 0, 16);
  hub.rotation.x = Math.PI / 2;
  return g;
}

export function buildPhysics(ctx: BuildCtx): RoomRuntime {
  const r = RECTS.physics;
  const H = 5;
  buildLabShell(ctx, 'physics', H);
  ceilingDetail(ctx, r.x0, r.x1, r.z0, r.z1, H, 0xffe2b0, 2, 3);
  anchor(ctx, 24, 4.4, -4, 24, 20);
  anchor(ctx, 34, 4.4, 4, 24, 20);
  anchor(ctx, 30, 4.4, -2, 20, 18, 0xffd08a);
  const g = ctx.group;
  const hz = hazardMat();

  // zemin tehlike çizgileri ve işaretler
  const hzTex = TEX.hazard();
  for (const [x, z, w, d] of [[27, 3.1, 11, 0.3], [27, 9.8, 11, 0.3], [34.5, 5, 0.3, 8]] as [number, number, number, number][]) {
    floorDecal(g, hzTex, w, d, x, z, 0, 0.9);
  }

  // ---------- P1: Robot arenası (güneybatı) ----------
  const arena = new THREE.Group();
  arena.position.set(25, 0, 6.5);
  g.add(arena);
  box(arena, 10.2, 0.18, 6.2, color(0x2e2a22, 0.5, 0.5), 0, 0.09, 0);
  const aTex = TEX.gridTexture('rgba(255,176,46,0.65)', '#1a1710', 10);
  const aTop = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), new THREE.MeshStandardMaterial({ map: aTex, roughness: 0.5, metalness: 0.2 }));
  aTop.rotation.x = -Math.PI / 2;
  aTop.position.y = 0.185;
  arena.add(aTop);
  // x ekseni: -5..5 (arena yerel). Duvar x=+? Duvar x=4 birim (başlangıçtan), başlangıç arenanın sol kenarına yakın
  const wallX = -3.4 + 4 * 0.55; // ölçek 0.55 m / birim
  const wallParts: [number, number][] = [[-2.9, -0.8], [0.8, 2.8]];
  for (const [a, b] of wallParts) box(arena, 0.18, 0.9, b - a, metal(0x6e6a60, 0.5), wallX, 0.65, (a + b) / 2);
  box(arena, 0.2, 0.06, 1.6, emissive(AMBER, 1.5), wallX, 0.25, 0, { cast: false });
  const target = new THREE.Mesh(torusGeo(0.35, 0.04, 8, 32), emissive(AMBER, 2));
  target.rotation.x = Math.PI / 2;
  const tx = -3.4 + 8 * 0.55;
  const tz = -0.2 * 0.55 - 1.0;
  target.position.set(tx, 0.22, tz);
  arena.add(target);
  const tpad = cyl(arena, 0.3, 0.3, 0.02, emissive(AMBER, 0.8), tx, 0.2, tz, 24, { cast: false });
  void tpad;
  // robot
  const robot = new THREE.Group();
  robot.position.set(-3.4, 0.2, 0.2);
  arena.add(robot);
  box(robot, 0.5, 0.22, 0.4, metal(0xc9c2b0, 0.4), 0, 0.2, 0);
  const dome = sph(robot, 0.17, emissive(AMBER, 0.7), 0, 0.38, 0);
  dome.scale.y = 0.8;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(robot, 0.08, 0.08, 0.06, darkMetal(), sx * 0.2, 0.08, sz * 0.22, 12).rotation.x = Math.PI / 2;
  cyl(robot, 0.015, 0.015, 0.22, darkMetal(), 0.1, 0.52, 0, 6);
  const rled = sph(robot, 0.03, emissive(0xff3322, 2.5), 0.1, 0.64, 0);
  void rled;
  const robotMove = tween(ctx, 0, (v) => {
    robot.position.x = -3.4 + (tx + 3.4) * v;
    robot.position.z = 0.2 + (tz - 0.2) * v;
    robot.rotation.y = v > 0 ? -0.4 : 0;
  }, 0.6);
  anim(ctx, (_dt, t) => {
    if (robotMove.get() < 0.01) robot.rotation.y = Math.sin(t * 0.8) * 0.35;
  });
  ctx.collision.addCentered('robotArena', 25, 6.5, 5.1, 3.1, false);
  // arenanın etrafı: alçak korkuluk (çarpışma)
  ctx.collision.add('arenaRailN', 19.8, 30.2, 3.2, 3.4);
  ctx.collision.add('arenaRailE', 30.0, 30.3, 3.3, 9.8);
  const console1 = terminal(ctx, 25, 2.3, 0, AMBER);
  const draw1 = (s: string) =>
    console1.screen.redraw((c, w, h) => {
      c.fillStyle = '#140f04';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#ffb02e';
      c.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        c.beginPath();
        c.moveTo(40 + i * 44, 40);
        c.lineTo(40 + i * 44, h - 30);
        c.stroke();
      }
      c.fillStyle = s === 'solved' ? '#39ff7a' : '#ffd08a';
      c.font = '700 30px monospace';
      c.fillText(s === 'locked' ? 'ROBOT: KİLİTLİ' : s === 'solved' ? 'ROTA TAMAM ✓' : 'ROTA PLANLA →', 44, 36);
    });
  draw1('ready');
  addStation(ctx, 'p1', [proxy(g, 1.5, 1.9, 0.9, 25, 1.1, 2.3)], {
    lamp: [25, 2.3, 2.3],
    onState: (s) => {
      draw1(s);
      robotMove.set(s === 'solved' ? 1 : 0);
    },
  });
  noteSheet(g, 24.0, 0.99, 2.15, -0.3);
  addClue(ctx, 'p_c_robot', 'Robot Bakım Notu', [proxy(g, 0.6, 0.4, 0.6, 24.0, 1.05, 2.15)]);

  // ---------- Vektör çizelgesi (batı duvarı) ----------
  const vecTex = TEX.board(['v = (vₓ , vᵧ)', 'vₓ = |v|·cosθ', 'vᵧ = |v|·sinθ', '|v| = √(vₓ²+vᵧ²)', '3-4-5 üçgeni'], { title: 'VEKTÖR ÇİZELGESİ', accent: AMBER_CSS, w: 768, h: 512, font: 42, bg: '#1b160b' });
  poster(g, vecTex, 2.6, 1.75, 18.3, 2.2, 6.0, Math.PI / 2);
  addClue(ctx, 'p_c_vec', 'Vektör Çizelgesi', [proxy(g, 0.4, 1.85, 2.7, 18.4, 2.2, 6.0)]);

  // ---------- P2: Kuvvet masası (güneydoğu) ----------
  const ft = new THREE.Group();
  ft.position.set(33.5, 0, 6.2);
  g.add(ft);
  cyl(ft, 1.5, 1.6, 0.85, color(0x3b3426, 0.4, 0.6), 0, 0.425, 0, 36);
  cyl(ft, 1.55, 1.55, 0.07, metal(0x9a9078, 0.35), 0, 0.88, 0, 36);
  const rim = new THREE.Mesh(torusGeo(1.55, 0.03, 6, 56), emissive(AMBER, 1.5));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.92;
  ft.add(rim);
  const fcrate = box(ft, 0.55, 0.45, 0.55, color(0x8a6a3a, 0.7, 0.2), 0, 1.15, 0);
  fcrate.castShadow = true;
  box(ft, 0.58, 0.06, 0.58, hz, 0, 1.0, 0, { cast: false });
  const forces = new THREE.Group();
  forces.position.set(0, 1.18, 0);
  ft.add(forces);
  const dirs: [number, number][] = [[1, 0], [-1, 0], [0, -1], [0, 1]];
  const arrowMats = [0xff7a3a, 0x7ad0ff, 0xffe04a, 0x9aff7a];
  dirs.forEach(([dx, dz], i) => {
    const a = new THREE.Group();
    a.position.set(dx * 0.75, 0, dz * 0.75);
    a.rotation.y = Math.atan2(-dz, dx);
    forces.add(a);
    cyl(a, 0.03, 0.03, 0.5, emissive(arrowMats[i], 1.8), 0, 0, 0, 8).rotation.z = Math.PI / 2;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 10), emissive(arrowMats[i], 1.8));
    head.rotation.z = -Math.PI / 2;
    head.position.x = 0.32;
    a.add(head);
    // makara ve ağırlık
    const px = dx * 1.55;
    const pz = dz * 1.55;
    cyl(ft, 0.16, 0.16, 0.08, metal(0xb0a88e, 0.3), px, 0.95, pz, 16).rotation.x = Math.PI / 2;
    cyl(ft, 0.01, 0.01, 0.9, darkMetal(), dx * 1.7, 0.5, dz * 1.7, 6);
    box(ft, 0.3, 0.3, 0.3, metal(0x8c8470, 0.4), dx * 1.7, 0.12 + (i % 2) * 0.1, dz * 1.7);
  });
  forces.visible = true;
  anim(ctx, (_dt, t) => {
    forces.rotation.y = Math.sin(t * 0.5) * 0.04;
  });
  ctx.collision.addCentered('forceT', 33.5, 6.2, 1.75, 1.75);
  const fPoster = TEX.board(['ΣF = F₁ + F₂ + …', 'dik: R = √(F₁²+F₂²)', 'denge: ΣF = 0', 'birim: N (newton)'], { title: 'BİLEŞKE KUVVET', accent: AMBER_CSS, w: 768, h: 512, font: 40, bg: '#1b160b' });
  poster(g, fPoster, 2.4, 1.6, 39.7, 2.3, 6.2, -Math.PI / 2);
  addClue(ctx, 'p_c_force', 'Poster: Bileşke Kuvvet', [proxy(g, 0.4, 1.7, 2.5, 39.6, 2.3, 6.2)]);
  const fLamp = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a1a, emissiveIntensity: 1.8 });
  const fScreen = dynScreen(ft, 0.9, 0.45, 256, 128, 0, 1.55, 1.4, 0, 1.2);
  fScreen.mesh.rotation.x = -0.25;
  const drawF = (s: string) =>
    fScreen.redraw((c, w, h) => {
      c.fillStyle = '#140f04';
      c.fillRect(0, 0, w, h);
      c.fillStyle = s === 'solved' ? '#39ff7a' : s === 'ready' ? '#ffd08a' : '#ff5a4a';
      c.font = '700 34px monospace';
      c.textAlign = 'center';
      c.fillText(s === 'locked' ? 'SERVO YOK' : s === 'solved' ? 'ΣF = 0 ✓' : 'ΣF = ?', w / 2, 76);
    });
  drawF('locked');
  void fLamp;
  addStation(ctx, 'p2', [proxy(g, 3.4, 2.0, 3.4, 33.5, 1.1, 6.2)], { lamp: [33.5, 2.5, 7.9], onState: (s) => drawF(s) });

  // ---------- P3: Ölçüm istasyonu (kuzey duvarı, batı) ----------
  bench(ctx, 22.5, -8.6, 4.2, 1.0, AMBER, 0);
  const mb = new THREE.Group();
  mb.position.set(22.5, 0.96, -8.6);
  g.add(mb);
  // terazi
  cyl(mb, 0.18, 0.2, 0.05, metal(0xb0a88e, 0.3), -1.5, 0.02, 0, 16);
  cyl(mb, 0.02, 0.02, 0.45, darkMetal(), -1.5, 0.27, 0, 8);
  box(mb, 0.6, 0.025, 0.03, metal(0xb0a88e, 0.3), -1.5, 0.5, 0);
  for (const sx of [-1, 1]) cyl(mb, 0.13, 0.13, 0.02, metal(0xc9c0a4, 0.3), -1.5 + sx * 0.28, 0.3, 0, 16);
  // cetvel
  box(mb, 0.9, 0.012, 0.09, color(0xe6c46a, 0.6, 0.1), -0.55, 0.01, 0.2);
  // kronometre
  cyl(mb, 0.12, 0.12, 0.05, metal(0xb0a88e, 0.3), 0.1, 0.03, 0.15, 24);
  cyl(mb, 0.09, 0.09, 0.052, emissive(0xffe6b0, 0.7), 0.1, 0.031, 0.15, 24);
  // termometre
  cyl(mb, 0.015, 0.015, 0.5, glass(0xffffff, 0.5), 0.6, 0.28, -0.1, 8);
  cyl(mb, 0.008, 0.008, 0.28, emissive(0xff3322, 1.0), 0.6, 0.2, -0.1, 6);
  sph(mb, 0.035, emissive(0xff3322, 1.0), 0.6, 0.03, -0.1);
  // ampermetre / voltmetre kutusu
  box(mb, 0.4, 0.28, 0.25, darkMetal(), 1.35, 0.14, -0.05);
  const dialTex = TEX.label('A', { w: 128, h: 128, fg: '#ffd08a', bg: '#140f04', border: '#ffb02e', font: 80 });
  const dialMesh = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), new THREE.MeshBasicMaterial({ map: dialTex }));
  dialMesh.position.set(1.35, 0.16, 0.08);
  mb.add(dialMesh);
  const mTerm = dynScreen(g, 1.1, 0.5, 384, 170, 22.5, 1.85, -9.72, 0, 1.1);
  const drawM = (s: string) =>
    mTerm.redraw((c, w, h) => {
      c.fillStyle = '#140f04';
      c.fillRect(0, 0, w, h);
      c.fillStyle = s === 'solved' ? '#39ff7a' : s === 'ready' ? '#ffd08a' : '#ff5a4a';
      c.font = '700 30px monospace';
      c.textAlign = 'center';
      c.fillText('ÖLÇÜM İSTASYONU', w / 2, 56);
      c.fillText(s === 'locked' ? 'KARTUŞ YOK' : s === 'solved' ? 'TAMAM ✓' : 'HAZIR', w / 2, 112);
    });
  drawM('locked');
  box(g, 1.3, 0.7, 0.06, darkMetal(), 22.5, 1.85, -9.77);
  addStation(ctx, 'p3', [proxy(g, 4.2, 1.9, 1.3, 22.5, 1.3, -8.7)], { lamp: [20.2, 1.9, -9.5], onState: (s) => drawM(s) });
  const qTex = TEX.board(['TEMEL: m, kg, s, K, A, mol, cd', 'TÜRETİLMİŞ: m², m³, m/s,', 'm/s², N, kg/m³, Pa'], { title: 'SI BİRİM TABLOSU', accent: AMBER_CSS, w: 768, h: 384, font: 34, bg: '#1b160b' });
  poster(g, qTex, 2.4, 1.2, 25.8, 2.6, -9.72, 0);
  addClue(ctx, 'p_c_quant', 'SI Birim Tablosu', [proxy(g, 2.5, 1.3, 0.4, 25.8, 2.6, -9.6)]);

  // ---------- P4: Konveyör sınıflandırıcı (kuzey duvarı, orta) ----------
  const conv = new THREE.Group();
  conv.position.set(31, 0, -7.6);
  g.add(conv);
  box(conv, 7.6, 0.18, 1.1, darkMetal(), 0, 0.72, 0);
  const beltTex = TEX.hazard('#3a3426', '#1e1c16').clone();
  beltTex.repeat.set(10, 1);
  beltTex.wrapS = THREE.RepeatWrapping;
  beltTex.needsUpdate = true;
  const beltMat = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.8 });
  box(conv, 7.4, 0.05, 0.9, beltMat, 0, 0.83, 0);
  for (let i = 0; i < 9; i++) cyl(conv, 0.05, 0.05, 1.0, metal(0x8a8470, 0.4), -3.6 + i * 0.9, 0.78, 0, 8).rotation.x = Math.PI / 2;
  for (const lx of [-3.4, -1.2, 1.2, 3.4]) box(conv, 0.12, 0.7, 0.9, darkMetal(), lx, 0.35, 0);
  const itemsGeo = boxGeo(0.28, 0.28, 0.28);
  const items: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(itemsGeo, emissive(i % 2 ? 0x7ad0ff : 0xffb02e, 0.8));
    m.position.set(-3 + i * 1.8, 1.0, 0);
    conv.add(m);
    items.push(m);
  }
  let running = false;
  anim(ctx, (dt) => {
    if (!running) return;
    beltTex.offset.x -= dt * 0.35;
    for (const m of items) {
      m.position.x += dt * 0.9;
      if (m.position.x > 3.6) m.position.x = -3.6;
      m.rotation.y += dt * 0.3;
    }
  });
  // iki kanal
  for (const [i, c] of [[0, 0xffb02e], [1, 0x7ad0ff]] as [number, number][]) {
    const bx = 3.2 + 0;
    const bin = box(conv, 1.1, 0.7, 1.0, color(0x2e2a22, 0.5, 0.5), 4.7, 0.35, -0.6 + i * 1.25);
    void bx;
    void bin;
    box(conv, 1.1, 0.05, 1.0, emissive(c, 1.2), 4.7, 0.72, -0.6 + i * 1.25, { cast: false });
  }
  const lab1 = TEX.label('SKALER', { w: 256, h: 64, fg: '#ffd08a', bg: '#140f04', border: '#ffb02e' });
  const lab2 = TEX.label('VEKTÖREL', { w: 256, h: 64, fg: '#9fe0ff', bg: '#071418', border: '#7ad0ff' });
  for (const [i, tex] of [[0, lab1], [1, lab2]] as [number, THREE.Texture][]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.22), new THREE.MeshBasicMaterial({ map: tex }));
    m.position.set(4.7, 0.95, -0.6 + i * 1.25 + 0.51);
    conv.add(m);
  }
  ctx.collision.add('conv', 27.2, 34.8, -8.2, -7.0);
  ctx.collision.add('convBins', 35.3, 36.4, -8.4, -6.8);
  const cConsole = dynScreen(conv, 1.0, 0.5, 256, 128, -3.8, 1.5, 0.45, 0, 1.2);
  const drawC = (s: string) =>
    cConsole.redraw((c, w, h) => {
      c.fillStyle = '#140f04';
      c.fillRect(0, 0, w, h);
      c.fillStyle = s === 'solved' ? '#39ff7a' : s === 'ready' ? '#ffd08a' : '#ff5a4a';
      c.font = '700 30px monospace';
      c.textAlign = 'center';
      c.fillText(s === 'locked' ? 'KİLİTLİ' : s === 'solved' ? 'TAMAM ✓' : 'AYIRMA', w / 2, 76);
    });
  drawC('locked');
  addStation(ctx, 'p4', [proxy(g, 8, 1.6, 1.8, 31, 1.2, -7.6)], {
    lamp: [27.0, 1.9, -7.0],
    onState: (s) => {
      drawC(s);
      running = s !== 'locked';
    },
  });
  noteSheet(g, 29.2, 0.99 + 0.0, -9.0, 0.1);
  box(g, 0.9, 0.08, 0.5, darkMetal(), 28, 1.2, -9.5, { cast: false });
  const sNote = TEX.board(['Skaler: yalnız büyüklük', 'Vektörel: büyüklük + yön', 'sürat ≠ hız'], { title: 'SKALER – VEKTÖREL', accent: AMBER_CSS, w: 768, h: 384, font: 36, bg: '#1b160b' });
  poster(g, sNote, 2.2, 1.1, 31, 2.9, -9.72, 0);
  addClue(ctx, 'p_c_scalar', 'Skaler – Vektörel Notu', [proxy(g, 2.3, 1.2, 0.4, 31, 2.9, -9.6)]);

  // ---------- P5: Raylı taşıma hattı (doğu duvarı) ----------
  const trackX = 39.0;
  box(g, 0.14, 0.12, 15.5, metal(0x8c8470, 0.4), trackX - 0.4, 0.1, -3);
  box(g, 0.14, 0.12, 15.5, metal(0x8c8470, 0.4), trackX + 0.4, 0.1, -3);
  const sleepers: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < 32; i++) sleepers.push({ x: trackX, y: 0.04, z: -10 + 0.0 + i * 0.5 + 0.2 - 2.2 });
  instanced(g, boxGeo(1.2, 0.08, 0.2), color(0x3a3426, 0.8, 0.2), sleepers);
  // mesafe işaretleri
  for (let i = 0; i <= 8; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.14), new THREE.MeshBasicMaterial({ map: TEX.label(`${i * 10}`, { w: 128, h: 48, fg: '#ffd08a', bg: '#1b160b' }) }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(trackX - 0.95, 0.02, -8 + i * 1.9);
    g.add(m);
  }
  const cart = new THREE.Group();
  cart.position.set(trackX, 0, -7);
  g.add(cart);
  box(cart, 0.9, 0.3, 1.5, color(0xc89a3a, 0.5, 0.5), 0, 0.5, 0);
  box(cart, 0.8, 0.5, 0.15, color(0x8a6a2a, 0.6, 0.4), 0, 0.8, 0.7);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(cart, 0.14, 0.14, 0.1, darkMetal(), sx * 0.45, 0.25, sz * 0.5, 14).rotation.z = Math.PI / 2;
  const cargo = box(cart, 0.5, 0.4, 0.5, color(0x7a5a2a, 0.7, 0.2), 0, 0.85, -0.2);
  void cargo;
  const lamp = sph(cart, 0.06, emissive(AMBER, 2.2), 0, 0.95, 0.72);
  void lamp;
  let cartT = 0;
  let cartOn = false;
  anim(ctx, (dt) => {
    if (!cartOn) return;
    cartT += dt * 0.25;
    cart.position.z = -7 + (Math.sin(cartT) * 0.5 + 0.5) * 7.5;
  });
  const endStopMat = emissive(0xff3322, 1.2);
  box(g, 1.1, 0.4, 0.2, endStopMat, trackX, 0.3, -9.4);
  box(g, 1.1, 0.4, 0.2, endStopMat, trackX, 0.3, 4.2);
  ctx.collision.add('rail', 38.4, 39.7, -9.6, 4.4);
  const console5 = terminal(ctx, 36.8, 0.2, -Math.PI / 2, AMBER);
  const draw5 = (s: string) =>
    console5.screen.redraw((c, w, h) => {
      c.fillStyle = '#140f04';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#ffb02e';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(40, h - 40);
      c.lineTo(120, 120);
      c.lineTo(200, 120);
      c.lineTo(260, h - 60);
      c.stroke();
      c.fillStyle = s === 'solved' ? '#39ff7a' : s === 'ready' ? '#ffd08a' : '#ff5a4a';
      c.font = '700 30px monospace';
      c.fillText(s === 'locked' ? 'BOBİN YOK' : s === 'solved' ? 'HAT ÇALIŞIYOR ✓' : 'x(t) PROGRAMI', 40, 40);
    });
  draw5('locked');
  addStation(ctx, 'p5', [proxy(g, 0.9, 1.9, 1.5, 36.8, 1.1, 0.2)], {
    lamp: [36.8, 2.3, 0.2],
    onState: (s) => {
      draw5(s);
      cartOn = s === 'solved';
    },
  });
  const mTex = TEX.board(['yol = toplam uzunluk', 'Δx = x_son − x_ilk', 'sürat = yol / süre', 'hız = Δx / süre'], { title: 'HAREKET PANOSU', accent: AMBER_CSS, w: 768, h: 512, font: 40, bg: '#1b160b' });
  poster(g, mTex, 2.2, 1.5, 39.7, 2.4, -6.5, -Math.PI / 2);
  addClue(ctx, 'p_c_motion', 'Hareket Panosu', [proxy(g, 0.4, 1.6, 2.3, 39.6, 2.4, -6.5)]);

  // ---------- Dekor: dişli duvarı, Newton beşiği, volan, tüpler ----------
  const gearMat = metal(0xb09a62, 0.4);
  const gears = [gear(g, 1.0, 14, 0.25, gearMat, 19.0, 3.0, -4.5), gear(g, 0.7, 10, 0.25, gearMat, 20.55, 3.9, -4.5), gear(g, 1.3, 18, 0.25, gearMat, 20.3, 1.8, -6.7)];
  gears[0].rotation.y = Math.PI / 2;
  gears.forEach((gr) => (gr.rotation.y = Math.PI / 2));
  anim(ctx, (dt) => {
    gears[0].rotation.x += dt * 0.5;
    gears[1].rotation.x -= dt * 0.714;
    gears[2].rotation.x -= dt * 0.38;
  });
  // Newton beşiği
  const cradle = new THREE.Group();
  cradle.position.set(30.5, 0, 0.3);
  g.add(cradle);
  box(cradle, 1.1, 0.06, 0.7, darkMetal(), 0, 0.93, 0);
  box(cradle, 0.04, 0.5, 0.04, metal(0xbab18f, 0.3), -0.5, 1.18, -0.3);
  box(cradle, 0.04, 0.5, 0.04, metal(0xbab18f, 0.3), 0.5, 1.18, -0.3);
  box(cradle, 1.0, 0.03, 0.03, metal(0xbab18f, 0.3), 0, 1.42, -0.3);
  const balls: THREE.Group[] = [];
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Group();
    p.position.set(-0.2 + i * 0.1, 1.42, -0.3);
    cradle.add(p);
    cyl(p, 0.004, 0.004, 0.36, darkMetal(), 0, -0.18, 0, 4);
    sph(p, 0.05, metal(0xdddddd, 0.1), 0, -0.37, 0);
    balls.push(p);
  }
  anim(ctx, (_dt, t) => {
    const a = Math.sin(t * 2.6) * 0.5;
    balls[0].rotation.z = Math.min(0, a) * 1.0;
    balls[4].rotation.z = Math.max(0, a) * 1.0;
  });
  ctx.collision.addCentered('cradle', 30.5, 0.3, 0.6, 0.4);
  addProp(ctx, 'phys_cradle', 'Newton Beşiği', [proxy(g, 1.2, 1.2, 0.9, 30.5, 1.4, 0.3)], 'Newton beşiği: Enerji ve momentumun korunumunu gösterir. Bu beşik acil durumdan bu yana durmadan sallanıyor.');
  // volan
  const fly = gear(g, 0.9, 20, 0.35, metal(0x9a8a5a, 0.4), 24.5, 1.2, -1.2);
  fly.rotation.y = Math.PI / 2;
  anim(ctx, (dt) => (fly.rotation.x += dt * 1.2));
  box(g, 0.6, 1.2, 0.2, darkMetal(), 24.5, 0.6, -2.3, { cast: true });
  box(g, 0.6, 1.2, 0.2, darkMetal(), 24.5, 0.6, -0.1, { cast: true });
  ctx.collision.addCentered('flywheel', 24.5, -1.2, 0.4, 1.2);
  // tüpler / borular
  pipeRun(ctx, new THREE.Vector3(18.4, 0.3, -9.5), new THREE.Vector3(18.4, 4.5, -9.5), 0.2, metal(0x8c7a46, 0.4));
  pipeRun(ctx, new THREE.Vector3(39.5, 0.3, 9.5), new THREE.Vector3(39.5, 4.5, 9.5), 0.22, metal(0x8c7a46, 0.4));
  tube(g, [new THREE.Vector3(18.5, 4.2, -9.4), new THREE.Vector3(21, 4.4, -9.4), new THREE.Vector3(24, 4.0, -9.4)], 0.05, darkMetal());
  // alet çekmecesi: UV fenerinin yedek pili (Servis Kanadı zinciri)
  drawerDesk(ctx, { id: 'drawer_physics', name: 'Alet Çekmecesi', x: 21.6, z: 9.45, ry: Math.PI, loot: { flag: 'loot_battery', items: ['item_battery'], label: '9 V pil' } });
  wallSign(g, 'ALET ÇEKMECESİ', 'Yedek pil ve sigorta', 21.6, 1.75, 9.72, Math.PI, '#ffb02e', 1.5, 0.4);
  crate(ctx, 38.5, 8.8, 0.9, 0.2, 0x5a5444);
  crate(ctx, 37.4, 9.0, 0.6, 0.5, 0x5a5444);
  crate(ctx, 19.2, -9.0, 0.8, 0.4, 0x5a5444);
  wallSign(g, 'FİZİK LABORATUVARI', 'Kuvvet ve Hareket', 18.3, 4.0, -6, Math.PI / 2, AMBER_CSS, 3, 0.75);
  particles(ctx, 80, { x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: 0.3, y1: 4.6 }, 0xffd08a, 0.04, 0.05, 0.45);
  void glowSprite;
  void torusGeo;
  void instanced;
  return { id: 'physics', group: ctx.group, key: { x: 29, y: 4.7, z: 0, color: 0xffe2b0, intensity: 130 }, tone: 240, fogDensity: 0.014 };
}
