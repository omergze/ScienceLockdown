import * as THREE from 'three';
import { color, darkMetal, emissive, glass, holo, metal } from '../../engine/materials';
import * as TEX from '../../engine/textures';
import { RECTS } from '../layout';
import { anchor, anim, box, cyl, dynScreen, glowSprite, instanced, particles, proxy, sph, torusGeo, boxGeo, type BuildCtx } from '../kit';
import { bench, ceilingDetail, noteSheet, poster, holoPedestal, terminal, tween, wallSign, pot, crate } from '../props';
import { addClue, addProp, addStation } from '../stations';
import { buildLabShell } from './common';
import type { RoomRuntime } from '../World';

const BLUE = 0x3d9bff;
const BLUE_CSS = '#4aa8ff';

export function buildMath(ctx: BuildCtx): RoomRuntime {
  const r = RECTS.math;
  const H = 5;
  buildLabShell(ctx, 'math', H);
  ceilingDetail(ctx, r.x0, r.x1, r.z0, r.z1, H, 0xbcd8ff, 2, 3);
  anchor(ctx, -35, 4.4, -4, 24, 20);
  anchor(ctx, -26, 4.4, 4, 24, 20);
  anchor(ctx, -30, 4.4, 0, 20, 18, 0x9fd0ff);
  const g = ctx.group;

  // ---------- zemin süslemeleri: sayı doğrusu ve koordinat ızgarası ----------
  const gridTex = TEX.gridTexture('rgba(90,170,255,0.55)', 'rgba(0,0,0,0)', 8);
  const gridPlane = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  gridPlane.rotation.x = -Math.PI / 2;
  gridPlane.position.set(-29, 0.015, -1);
  g.add(gridPlane);
  // sayı doğrusu şeridi (güney)
  box(g, 18, 0.012, 0.12, emissive(BLUE, 1.2), -29, 0.014, 7.2, { cast: false, receive: false });
  const ticks: { x: number; y: number; z: number; sy?: number }[] = [];
  for (let i = -10; i <= 10; i++) ticks.push({ x: -29 + i * 0.85, y: 0.016, z: 7.2, sy: i % 5 === 0 ? 2.4 : 1 });
  instanced(g, boxGeo(0.05, 0.012, 0.35), emissive(BLUE, 1.2), ticks);

  // ---------- Geometrik tavan merkez parçası ----------
  const icoGroup = new THREE.Group();
  icoGroup.position.set(-29, 3.7, -1);
  g.add(icoGroup);
  const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), holo(0x6fb4ff, 0.25));
  icoGroup.add(ico);
  icoGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(ico.geometry), new THREE.LineBasicMaterial({ color: 0x9fd0ff })));
  const dod = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), new THREE.MeshBasicMaterial({ color: 0x3d9bff, wireframe: true, transparent: true, opacity: 0.5 }));
  icoGroup.add(dod);
  const halo = glowSprite(0x4aa8ff, 3.2, 0.5);
  icoGroup.add(halo);
  anim(ctx, (dt) => {
    icoGroup.rotation.y += dt * 0.4;
    dod.rotation.x -= dt * 0.6;
    ico.rotation.z += dt * 0.5;
  });

  // yüzen matematik sembolleri
  const symbols = ['√', 'π', 'Σ', '∞', '|x|', 'x²', '∈', '∪', '∩', 'f(x)', 'aⁿ', '≤'];
  const floaters: THREE.Sprite[] = [];
  symbols.forEach((s, i) => {
    const tex = TEX.label(s, { w: 128, h: 128, fg: '#9fd0ff', bg: '#00000000', font: 70 });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: true }));
    const a = (i / symbols.length) * Math.PI * 2;
    sp.position.set(-29 + Math.cos(a) * (5 + (i % 3)), 2.2 + (i % 4) * 0.5, -1 + Math.sin(a) * (4 + (i % 2) * 2));
    sp.scale.set(0.6, 0.6, 1);
    g.add(sp);
    floaters.push(sp);
  });
  anim(ctx, (dt, t) => floaters.forEach((f, i) => (f.position.y += Math.sin(t * 0.8 + i) * dt * 0.08)));

  // ---------- Kuzey duvarı ----------
  const NZ = -9.72;
  // Kasa notu 1/3 (poster)
  const note1Tex = TEX.board(['Kasa Notu 1/3', '', '√72 = a√b', '', 'a = ?'], { title: 'KASA ŞİFRESİ', accent: BLUE_CSS, w: 512, h: 512, align: 'center', font: 44 });
  poster(g, note1Tex, 1.3, 1.3, -37, 2.0, NZ, 0);
  addClue(ctx, 'm_c_rad1', 'Kasa Notu 1/3', [proxy(g, 1.4, 1.4, 0.4, -37, 2.0, NZ + 0.1)]);

  // Duvar kasası (M1)
  const safe = new THREE.Group();
  safe.position.set(-33, 1.7, -9.5);
  g.add(safe);
  box(safe, 1.7, 1.9, 0.55, color(0x1d2a3d, 0.35, 0.8), 0, 0, 0);
  box(safe, 1.5, 1.7, 0.1, metal(0x7d8aa0, 0.3), 0, 0, 0.25);
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.78, 0, 0.32);
  safe.add(doorPivot);
  const sdoor = box(doorPivot, 1.5, 1.7, 0.12, metal(0x8a97ad, 0.3), 0.75, 0, 0);
  sdoor.castShadow = true;
  const wheel = new THREE.Mesh(torusGeo(0.22, 0.03, 8, 24), metal(0xb8c4d8, 0.3));
  wheel.position.set(0.75, 0.25, 0.09);
  doorPivot.add(wheel);
  for (let i = 0; i < 4; i++) {
    const sp = box(doorPivot, 0.04, 0.5, 0.04, metal(0xb8c4d8, 0.3), 0.75, 0.25, 0.09);
    sp.rotation.z = (i * Math.PI) / 4;
  }
  const keypad = dynScreen(doorPivot, 0.5, 0.34, 256, 170, 0.75, -0.45, 0.07, 0, 1.2);
  const drawKeypad = (done: boolean) =>
    keypad.redraw((c, w, h) => {
      c.fillStyle = '#04101c';
      c.fillRect(0, 0, w, h);
      c.fillStyle = done ? '#39ff7a' : '#4aa8ff';
      c.font = '700 70px monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(done ? '6 5 4' : '_ _ _', w / 2, h / 2);
    });
  drawKeypad(false);
  const chip = box(safe, 0.3, 0.05, 0.2, emissive(BLUE, 2), 0, -0.6, 0.0, { cast: false });
  chip.visible = true;
  const safeAng = tween(ctx, 0, (v) => (doorPivot.rotation.y = -v), 2.5);
  addStation(ctx, 'm1', [proxy(g, 1.8, 2.0, 0.8, -33, 1.7, -9.3)], {
    lamp: [-32.0, 2.85, -9.5],
    onState: (s) => {
      safeAng.set(s === 'solved' ? 1.9 : 0);
      drawKeypad(s === 'solved');
      chip.visible = s !== 'solved';
    },
  });

  // Mutlak değer posteri
  const absTex = TEX.board(['|x − a| = uzaklık', '', 'a − r      a      a + r', '◄────●────●────●────►', '', '|x − a| = r'], { title: 'MUTLAK DEĞER', accent: BLUE_CSS, w: 768, h: 512, align: 'center', font: 40 });
  poster(g, absTex, 2.6, 1.75, -27.5, 2.2, NZ, 0);
  addClue(ctx, 'm_c_abs', 'Poster: Mutlak Değer', [proxy(g, 2.7, 1.85, 0.4, -27.5, 2.2, NZ + 0.1)]);

  // Üs posteri
  const expTex = TEX.board(['aᵐ · aⁿ = aᵐ⁺ⁿ', 'aᵐ ÷ aⁿ = aᵐ⁻ⁿ', '(aᵐ)ⁿ = aᵐⁿ', 'a⁰ = 1', 'a⁻ⁿ = 1/aⁿ'], { title: 'ÜSLÜ İFADELER', accent: BLUE_CSS, w: 512, h: 512, align: 'center', font: 42 });
  poster(g, expTex, 1.5, 1.5, -20.3, 2.2, NZ, 0);
  addClue(ctx, 'm_c_exp', 'Poster: Üslü İfadeler', [proxy(g, 1.6, 1.6, 0.4, -20.3, 2.2, NZ + 0.1)]);

  // Güç dağıtım panosu (M4)
  const cab = new THREE.Group();
  cab.position.set(-23.5, 1.5, -9.45);
  g.add(cab);
  box(cab, 2.2, 2.6, 0.6, color(0x1f2a3a, 0.4, 0.7), 0, 0.2, 0);
  box(cab, 2.0, 2.4, 0.05, darkMetal(), 0, 0.2, 0.32);
  const fuses: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 6; i++) {
    const row = Math.floor(i / 3);
    const col = i % 3;
    const fm = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a1a, emissiveIntensity: 1.8 });
    fuses.push(fm);
    const fx = -0.6 + col * 0.6;
    const fy = 0.65 - row * 0.7;
    cyl(cab, 0.14, 0.14, 0.1, metal(0x9aa6b8, 0.3), fx, fy, 0.4, 16).rotation.x = Math.PI / 2;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), fm);
    lamp.position.set(fx, fy, 0.47);
    cab.add(lamp);
    box(cab, 0.5, 0.05, 0.02, emissive(BLUE, 0.9), fx, fy - 0.27, 0.36, { cast: false });
  }
  const meter = dynScreen(cab, 1.4, 0.5, 512, 180, 0, -0.85, 0.36, 0, 1.2);
  const drawMeter = (state: string) =>
    meter.redraw((c, w, h) => {
      c.fillStyle = '#04101c';
      c.fillRect(0, 0, w, h);
      c.fillStyle = state === 'solved' ? '#39ff7a' : state === 'ready' ? '#ffb02e' : '#ff4a3a';
      c.font = '700 56px monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(state === 'solved' ? 'GÜÇ: 6/6' : state === 'ready' ? 'GÜÇ: 0/6' : 'RÖLE YOK', w / 2, h / 2);
    });
  drawMeter('locked');
  addStation(ctx, 'm4', [proxy(g, 2.3, 2.7, 0.9, -23.5, 1.7, -9.2)], {
    lamp: [-22.2, 3.05, -9.5],
    onState: (s) => {
      drawMeter(s);
      const c = s === 'solved' ? 0x39ff7a : s === 'ready' ? 0xffb02e : 0xff2a1a;
      fuses.forEach((f) => f.emissive.setHex(c));
    },
  });

  // ---------- Batı duvarı: fonksiyon terminali + kasa kapısı ----------
  const WX = -39.7;
  // yuvarlak çıkış (vault) kapısı
  const vault = new THREE.Group();
  vault.position.set(WX + 0.05, 2.0, 3.8);
  vault.rotation.y = Math.PI / 2;
  g.add(vault);
  cyl(vault, 1.35, 1.35, 0.35, darkMetal(), 0, 0, 0, 32).rotation.x = Math.PI / 2;
  const vdoor = new THREE.Group();
  vault.add(vdoor);
  const disc = cyl(vdoor, 1.15, 1.15, 0.3, metal(0x7f8ba0, 0.3), 0, 0, 0.12, 32);
  disc.rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const bolt = box(vdoor, 0.25, 0.08, 0.1, metal(0xb0bccd, 0.3), Math.cos((i * Math.PI) / 4) * 0.9, Math.sin((i * Math.PI) / 4) * 0.9, 0.3);
    bolt.rotation.z = (i * Math.PI) / 4;
  }
  const vring = new THREE.Mesh(torusGeo(1.15, 0.04, 8, 40), emissive(BLUE, 1.6));
  vring.position.z = 0.28;
  vdoor.add(vring);
  const vSlide = tween(ctx, 0, (v) => {
    vdoor.position.set(0, -v * 0.0, 0);
    vdoor.position.x = v * 2.6;
    vdoor.rotation.z = v * 1.2;
  }, 1.8);
  // kart podyumu (kasanın içi)
  const cardPed = box(vault, 0.7, 0.12, 0.5, darkMetal(), 0, -0.2, -0.2);
  void cardPed;
  const cardMesh = box(vault, 0.42, 0.03, 0.28, emissive(BLUE, 1.8), 0, -0.1, -0.2, { cast: false });
  cardMesh.rotation.x = 0.1;
  anim(ctx, (_dt, t) => {
    cardMesh.position.y = -0.05 + Math.sin(t * 2) * 0.03;
    cardMesh.rotation.y = t;
  });
  const cardGlow = glowSprite(BLUE, 1.2, 0.5);
  cardGlow.position.set(0, -0.05, -0.1);
  vault.add(cardGlow);

  const term = terminal(ctx, -37.6, 0, Math.PI / 2, BLUE);
  const drawTerm = (s: string) =>
    term.screen.redraw((c, w, h) => {
      c.fillStyle = '#04101c';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#3d9bff';
      c.lineWidth = 1;
      for (let i = 0; i <= 8; i++) {
        c.beginPath();
        c.moveTo(60 + i * 50, 30);
        c.lineTo(60 + i * 50, h - 30);
        c.moveTo(60, 30 + i * 28);
        c.lineTo(w - 40, 30 + i * 28);
        c.stroke();
      }
      c.strokeStyle = s === 'solved' ? '#39ff7a' : '#ffb02e';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(60, h - 40);
      c.lineTo(w - 40, 40);
      c.stroke();
      c.fillStyle = '#cfe8ff';
      c.font = '700 28px monospace';
      c.fillText(s === 'locked' ? 'f(x) = ?   [KİLİTLİ]' : s === 'solved' ? 'f(x)=2x−2  ✓' : 'f(x) = ?', 70, 26);
    });
  drawTerm('locked');
  addStation(ctx, 'm5', [proxy(g, 1.5, 1.9, 0.9, -37.6, 1.1, 0)], {
    lamp: [-37.6, 2.3, 0.0],
    onState: (s) => {
      drawTerm(s);
      vSlide.set(s === 'solved' ? 1 : 0);
      cardMesh.visible = s !== 'solved';
      cardGlow.visible = s !== 'solved';
    },
  });
  const fnTex = TEX.board(['f(x) = mx + n', 'm: eğim', 'n: y-kesim', '', 'm = Δy / Δx'], { title: 'TERMİNAL KILAVUZU', accent: BLUE_CSS, w: 512, h: 512, align: 'center', font: 42 });
  const fnStand = new THREE.Group();
  fnStand.position.set(-38.6, 0, -3.2);
  g.add(fnStand);
  box(fnStand, 0.9, 0.05, 0.4, darkMetal(), 0, 0.97, 0);
  box(fnStand, 0.1, 0.95, 0.1, darkMetal(), 0, 0.48, 0);
  const fnPanel = poster(fnStand, fnTex, 0.8, 0.8, 0, 1.45, 0.02, Math.PI / 2);
  fnPanel.rotation.y = Math.PI / 2;
  fnPanel.position.set(0.1, 1.45, 0);
  ctx.collision.addCentered('fnstand', -38.6, -3.2, 0.35, 0.35);
  addClue(ctx, 'm_c_fn', 'Terminal Kılavuzu', [proxy(g, 0.8, 1.0, 1.0, -38.5, 1.4, -3.2)]);

  // ---------- Güney bölge: mutlak değer lazer geçidi (M2) ----------
  const gate = new THREE.Group();
  gate.position.set(-32, 0, 5.2);
  g.add(gate);
  for (const gz of [-1.3, 1.3]) {
    box(gate, 0.25, 3.0, 0.25, metal(0x707d92, 0.35), 0, 1.5, gz);
    box(gate, 0.1, 2.9, 0.1, emissive(BLUE, 1.4), -0.17, 1.5, gz, { cast: false });
  }
  box(gate, 0.3, 0.25, 2.9, metal(0x707d92, 0.35), 0, 3.05, 0);
  const lasers: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 5; i++) {
    const lm = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a1a, emissiveIntensity: 2.4, transparent: true, opacity: 0.9 });
    lasers.push(lm);
    box(gate, 0.03, 0.03, 2.6, lm, 0, 0.5 + i * 0.5, 0, { cast: false, receive: false });
  }
  ctx.collision.addCentered('gate1', -32, 5.2 - 1.3, 0.2, 0.2);
  ctx.collision.addCentered('gate2', -32, 5.2 + 1.3, 0.2, 0.2);
  const absConsole = terminal(ctx, -26.5, 8.9, Math.PI, BLUE);
  const drawAbs = (s: string) =>
    absConsole.screen.redraw((c, w, h) => {
      c.fillStyle = '#04101c';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#3d9bff';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(30, h / 2);
      c.lineTo(w - 30, h / 2);
      c.stroke();
      for (let i = -5; i <= 5; i++) {
        c.beginPath();
        c.moveTo(w / 2 + i * 40, h / 2 - 12);
        c.lineTo(w / 2 + i * 40, h / 2 + 12);
        c.stroke();
      }
      c.fillStyle = s === 'solved' ? '#39ff7a' : '#ffb02e';
      c.font = '700 34px monospace';
      c.textAlign = 'center';
      c.fillText(s === 'locked' ? 'ÇİP GEREKLİ' : '|x − 1| = 4', w / 2, 50);
    });
  drawAbs('locked');
  addStation(ctx, 'm2', [proxy(g, 1.5, 1.9, 0.9, -26.5, 1.1, 8.9)], {
    lamp: [-26.5, 2.3, 8.9],
    onState: (s) => {
      drawAbs(s);
      const c = s === 'solved' ? 0x39ff7a : 0xff2a1a;
      lasers.forEach((l, i) => {
        l.emissive.setHex(c);
        l.opacity = s === 'solved' ? 0.25 : 0.9;
        void i;
      });
    },
  });

  // ---------- Küme masası (M3) ----------
  const vt = new THREE.Group();
  vt.position.set(-29.5, 0, 0.0);
  g.add(vt);
  cyl(vt, 1.25, 1.35, 0.9, color(0x1c2940, 0.35, 0.7), 0, 0.45, 0, 32);
  cyl(vt, 1.3, 1.3, 0.06, color(0x39465c, 0.3, 0.7), 0, 0.93, 0, 32);
  const rimV = new THREE.Mesh(torusGeo(1.3, 0.03, 6, 48), emissive(BLUE, 1.5));
  rimV.rotation.x = Math.PI / 2;
  rimV.position.y = 0.96;
  vt.add(rimV);
  const vennGroup = new THREE.Group();
  vennGroup.position.y = 1.55;
  vt.add(vennGroup);
  const discA = new THREE.Mesh(new THREE.CircleGeometry(0.65, 40), holo(0x4aa8ff, 0.35));
  const discB = new THREE.Mesh(new THREE.CircleGeometry(0.65, 40), holo(0xff9a4a, 0.3));
  discA.position.x = -0.4;
  discB.position.x = 0.4;
  discA.rotation.x = discB.rotation.x = -Math.PI / 2.4;
  vennGroup.add(discA, discB);
  const ringA = new THREE.Mesh(torusGeo(0.65, 0.012, 6, 48), new THREE.MeshBasicMaterial({ color: 0x8fd0ff }));
  const ringB = new THREE.Mesh(torusGeo(0.65, 0.012, 6, 48), new THREE.MeshBasicMaterial({ color: 0xffc08a }));
  ringA.position.x = -0.4;
  ringB.position.x = 0.4;
  ringA.rotation.x = ringB.rotation.x = Math.PI / 2 - Math.PI / 2.4 + Math.PI / 2;
  ringA.rotation.x = ringB.rotation.x = -Math.PI / 2.4 + Math.PI;
  vennGroup.add(ringA, ringB);
  const chipsV: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const cm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), emissive(i % 3 === 0 ? 0x4aa8ff : i % 3 === 1 ? 0xff9a4a : 0xdde6f0, 1.2));
    chipsV.push(cm);
    vennGroup.add(cm);
  }
  anim(ctx, (dt, t) => {
    vennGroup.rotation.y += dt * 0.25;
    chipsV.forEach((c, i) => {
      const a = (i / 12) * Math.PI * 2 + t * 0.4;
      c.position.set(Math.cos(a) * 1.0, Math.sin(t + i) * 0.1, Math.sin(a) * 0.55);
      c.rotation.x += dt;
    });
  });
  const lensCover = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.9, 32, 1, true), glass(0x9fd0ff, 0.1));
  lensCover.position.y = 1.45;
  vt.add(lensCover);
  ctx.collision.addCentered('vennT', -29.5, 0, 1.35, 1.35);
  addStation(ctx, 'm3', [proxy(g, 2.7, 2.3, 2.7, -29.5, 1.15, 0)], {
    lamp: [-28.3, 1.15, 1.3],
    onState: (s) => {
      vennGroup.visible = s !== 'locked';
      lensCover.visible = s === 'locked';
    },
  });

  // ---------- Güney duvarı: küme notu, beyaz tahta, masa notları ----------
  const SZ = 9.72;
  const setsTex = TEX.board(['A ∩ B : ortak', 'A − B : yalnız A', 'E : evrensel küme', '', 'çift sayı: 2k', 'bölen: kalansız'], { title: 'KÜME NOTU', accent: BLUE_CSS, w: 512, h: 512, align: 'center', font: 38 });
  poster(g, setsTex, 1.5, 1.5, -33.8, 2.2, SZ, Math.PI);
  addClue(ctx, 'm_c_sets', 'Küme Notu', [proxy(g, 1.6, 1.6, 0.4, -33.8, 2.2, SZ - 0.1)]);
  // beyaz tahta (dekor)
  const wbTex = TEX.board(['(a+b)² = a² + 2ab + b²', '√(a·b) = √a · √b', 'x + y = 10', '|x| = 3  →  x = ±3', 'A = {1, 2, 3}'], { title: 'DERS NOTLARI', accent: '#79b8ff', w: 1024, h: 512, font: 46, bg: '#101c2b' });
  poster(g, wbTex, 3.4, 1.7, -22.0, 2.3, SZ, Math.PI, 0x2f3b4d);

  // masa: Kasa Notu 2/3
  bench(ctx, -37.2, 7.6, 2.6, 0.9, BLUE, 0);
  noteSheet(g, -37.6, 0.96, 7.5, 0.2);
  addClue(ctx, 'm_c_rad2', 'Kasa Notu 2/3', [proxy(g, 0.7, 0.4, 0.7, -37.6, 1.05, 7.5)]);
  // holografik direk: Kasa Notu 3/3
  const holoTex = TEX.board(['Kasa Notu 3/3', '', '√2 · √8', '= ?'], { title: 'HOLOGRAM', accent: BLUE_CSS, w: 256, h: 256, align: 'center', font: 30, bg: '#06182e' });
  holoPedestal(ctx, -22.8, 5.4, BLUE, holoTex);
  addClue(ctx, 'm_c_rad3', 'Kasa Notu 3/3 (Hologram)', [proxy(g, 1.0, 1.8, 1.0, -22.8, 1.2, 5.4)]);

  // dekor: raf ve kutular, saksı
  bench(ctx, -37, -6.4, 3.2, 0.8, BLUE, Math.PI / 2 * 0);
  crate(ctx, -39, -7.8, 0.9, 0.3, 0x3a4a63);
  crate(ctx, -39.1, -6.8, 0.6, 0.1, 0x3a4a63);
  pot(g, -19.2, 8.8, 1.1, 'palm');
  ctx.collision.addCentered('potM', -19.2, 8.8, 0.35, 0.35);
  addProp(ctx, 'math_board', 'Geometri Maketleri', [proxy(g, 3.2, 0.5, 0.8, -37, 1.2, -6.4)], 'Küçük ahşap ve cam geometrik maketler: küp, piramit, prizma… Bir araştırmacı köşegenleri çizmeye çalışmış.');
  wallSign(g, 'MATEMATİK ODASI', 'Analitik Düşünce Merkezi', -18.3, 4.0, -6, -Math.PI / 2, BLUE_CSS, 3, 0.75);

  particles(ctx, 90, { x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: 0.3, y1: 4.6 }, 0x7fb6ff, 0.04, 0.05, 0.5);
  void sph;
  return { id: 'math', group: ctx.group, key: { x: -29, y: 4.7, z: 0, color: 0xbcd8ff, intensity: 130 }, tone: 190, fogDensity: 0.014 };
}
