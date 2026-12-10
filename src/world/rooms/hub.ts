import * as THREE from 'three';
import { color, darkMetal, emissive, glass, holo, metal } from '../../engine/materials';
import * as TEX from '../../engine/textures';
import { CORRIDORS, DOOR_POS, HUB_OPENINGS, RECTS } from '../layout';
import { LAB_META, type LabId } from '../../core/types';
import { anchor, anim, box, cyl, dynScreen, glowSprite, particles, sph, torusGeo, mesh, proxy, type BuildCtx } from '../kit';
import { bench, ceilingDetail, column, floorDecal, locker, noteSheet, pot, terminal, wallSign } from '../props';
import { drawerDesk } from '../furniture';
import { buildShell } from '../shell';
import { addClue, addProp } from '../stations';
import type { RoomRuntime } from '../World';

export function buildHub(ctx: BuildCtx): RoomRuntime {
  const r = RECTS.hub;
  const H = 5.4;
  buildShell(ctx, r, { height: H, openings: HUB_OPENINGS, stripY: 3.9 });
  ceilingDetail(ctx, r.x0, r.x1, r.z0, r.z1, H, 0xd8e6ff, 2, 4);
  anchor(ctx, -7, 4.6, 0, 26, 22);
  anchor(ctx, 7, 4.6, 0, 26, 22);
  anchor(ctx, 0, 4.6, -3, 20, 18);
  anchor(ctx, 0, 4.6, 3.5, 20, 18, 0xffb090);

  // zemin renkli yönlendirme çizgileri
  const line = (x: number, z: number, w: number, d: number, c: number) => {
    const m = box(ctx.group, w, 0.012, d, emissive(c, 1.1), x, 0.012, z, { cast: false, receive: false });
    m.renderOrder = 1;
  };
  line(-6, 0, 12, 0.14, 0x4aa8ff); // matematik
  line(6, 0, 12, 0.14, 0xffb02e); // fizik
  line(-7, 3.2, 0.14, 5.6, 0x4ad66d); // biyoloji
  line(7, 3.2, 0.14, 5.6, 0xb37bff); // kimya
  line(0, -3, 0.14, 6, 0xff5a4a); // kontrol
  // çember
  const ring = new THREE.Mesh(torusGeo(2.9, 0.03, 6, 64), emissive(0xdde6f0, 1.0));
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0.02, 0);
  ctx.group.add(ring);

  // merkez holografik tesis haritası
  const base = new THREE.Group();
  base.position.set(0, 0, 0);
  ctx.group.add(base);
  cyl(base, 1.9, 2.1, 0.5, color(0x2c333d, 0.4, 0.7), 0, 0.25, 0, 40);
  cyl(base, 1.6, 1.7, 0.08, color(0x0a1626, 0.2, 0.8), 0, 0.52, 0, 40, { cast: false });
  const rim = new THREE.Mesh(torusGeo(1.62, 0.03, 6, 64), emissive(0x88c8ff, 1.6));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.56;
  base.add(rim);
  const holoGroup = new THREE.Group();
  holoGroup.position.y = 1.3;
  base.add(holoGroup);
  const rooms: [number, number, number, number, number][] = [
    [-0.9, 0, 0.45, 0.45, 0x4aa8ff],
    [0.9, 0, 0.45, 0.45, 0xffb02e],
    [-0.45, 0.8, 0.4, 0.4, 0x4ad66d],
    [0.45, 0.8, 0.4, 0.4, 0xb37bff],
    [0, -0.85, 0.7, 0.45, 0xff5a4a],
    [0, 0, 0.65, 0.35, 0xdde6f0],
  ];
  const holoNodes: THREE.Mesh[] = [];
  for (const [x, z, w, d, c] of rooms) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 0.22, d * 0.8), holo(c, 0.4));
    m.position.set(x, 0, z);
    holoGroup.add(m);
    holoNodes.push(m);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: c }));
    e.position.copy(m.position);
    holoGroup.add(e);
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 1.4, 32, 1, true), holo(0x88c8ff, 0.035));
  beam.position.y = 1.25;
  base.add(beam);
  anim(ctx, (dt, t) => {
    holoGroup.rotation.y += dt * 0.35;
    holoGroup.position.y = 1.35 + Math.sin(t * 0.9) * 0.05;
  });
  ctx.collision.addCentered('hub_holo', 0, 0, 2.05, 2.05);

  // sütunlar
  for (const [x, z] of [[-8, -3.6], [8, -3.6], [-3.5, 4.4], [3.5, 4.4]] as [number, number][]) column(ctx, x, z, H, 0x8ab4e8);

  // kapı üstü tabelaları (hub iç duvarı)
  const sign = (text: string, sub: string, x: number, y: number, z: number, ry: number, c: string) => wallSign(ctx.group, text, sub, x, y, z, ry, c, 3.6, 0.9);
  sign('MATEMATİK ODASI', 'Batı Kanadı', -11.72, 4.5, 0, Math.PI / 2, LAB_META.math.color);
  sign('FİZİK LABORATUVARI', 'Doğu Kanadı', 11.72, 4.5, 0, -Math.PI / 2, LAB_META.physics.color);
  sign('BİYOLOJİ LABORATUVARI', 'Güney – Sol', -7, 4.5, 5.72, Math.PI, LAB_META.biology.color);
  sign('KİMYA LABORATUVARI', 'Güney – Sağ', 7, 4.5, 5.72, Math.PI, LAB_META.chemistry.color);
  sign('MERKEZ KONTROL ODASI', '4 erişim kartı gerekli', 0, 4.5, -5.72, 0, '#ff5a4a');

  // acil durum bayrağı
  const banner = dynScreen(ctx.group, 5.2, 0.9, 1024, 178, -6.6, 3.5, 5.72, Math.PI, 1.1);
  const drawBanner = (lockdown: boolean) =>
    banner.redraw((g, w, h) => {
      g.fillStyle = lockdown ? '#2a0a0a' : '#0b2a1a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = lockdown ? '#ff4a3a' : '#44ff99';
      g.font = '700 70px "Segoe UI", system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(lockdown ? 'ACİL DURUM KİLİTLENMESİ' : 'SİSTEMLER NORMAL', w / 2, h / 2);
      g.strokeStyle = lockdown ? '#ff4a3a' : '#44ff99';
      g.lineWidth = 6;
      g.strokeRect(4, 4, w - 8, h - 8);
    });
  drawBanner(true);

  // kart durumu panosu
  const cards = dynScreen(ctx.group, 3.4, 1.7, 768, 384, 8.3, 2.6, -5.72, 0, 1.15);
  const drawCards = () =>
    cards.redraw((g, w, h) => {
      g.fillStyle = '#0b1018';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#9fb4cc';
      g.font = '700 44px "Segoe UI", system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('ERİŞİM KARTLARI', w / 2, 56);
      const labs: LabId[] = ['math', 'physics', 'biology', 'chemistry'];
      labs.forEach((lab, i) => {
        const x = 54 + i * 172;
        const meta = LAB_META[lab];
        const have = ctx.progress.hasItem(meta.cardId) || ctx.progress.data.cardsInserted.includes(meta.cardId);
        g.fillStyle = have ? meta.color : '#1b2330';
        g.fillRect(x, 100, 140, 170);
        g.strokeStyle = meta.color;
        g.lineWidth = 4;
        g.strokeRect(x, 100, 140, 170);
        g.fillStyle = have ? '#05080c' : '#506078';
        g.font = '700 30px "Segoe UI", system-ui, sans-serif';
        g.fillText(meta.short.toUpperCase(), x + 70, 150);
        g.font = '700 64px "Segoe UI", system-ui, sans-serif';
        g.fillText(have ? '✓' : '—', x + 70, 225);
      });
      g.fillStyle = '#cfe0f5';
      g.font = '600 34px "Segoe UI", system-ui, sans-serif';
      const n = ctx.progress.cards().length + ctx.progress.data.cardsInserted.length;
      g.fillText(`${n} / 4 kart toplandı`, w / 2, 336);
    });
  drawCards();
  box(ctx.group, 3.6, 1.9, 0.1, darkMetal(), 8.3, 2.6, -5.78, { cast: false });
  ctx.onRefresh.push(() => {
    drawCards();
    drawBanner(ctx.extra.lockdown !== false);
  });

  // güvenlik masası ve günlük terminali
  const desk = terminal(ctx, -9, -4.2, Math.PI / 2 - 0.2, 0x88c8ff);
  desk.screen.redraw((g, w, h) => {
    g.fillStyle = '#04101c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7fd0ff';
    g.font = '700 30px monospace';
    g.fillText('> GÜVENLİK GÜNLÜĞÜ', 20, 44);
    g.fillStyle = '#c8e8ff';
    g.font = '24px monospace';
    ['03.44 KİLİTLENME', 'KAPILAR: MÜHÜRLÜ', 'KARTLAR: 0/4', '', '[E] Oku'].forEach((l, i) => g.fillText(l, 20, 96 + i * 36));
  });
  addClue(ctx, 'h_c_log', 'Güvenlik Terminali', [proxy(ctx.group, 1.4, 1.5, 0.9, -9, 1.0, -4.2)]);

  // ---------- güvenlik görevlisinin çekmeceli masası (kaçış zincirinin başlangıcı) ----------
  drawerDesk(ctx, {
    id: 'drawer_hub',
    name: 'Güvenlik Masası Çekmecesi',
    x: -5.3,
    z: -5.45,
    ry: 0,
    key: { item: 'item_drawer_key', flag: 'drawer_unlocked', lockedText: 'Çekmece kilitli. Küçük bir anahtar gerekiyor.' },
    loot: { flag: 'loot_drawer', items: ['item_service_pass'], note: 'x_drawer_memo', label: 'geçiş kartı' },
  });
  noteSheet(ctx.group, -5.75, 0.9, -5.5, 0.2);
  addClue(ctx, 'x_kerem_note', 'Masadaki Not', [proxy(ctx.group, 0.55, 0.3, 0.55, -5.75, 1.05, -5.5)]);

  // kenar eşyaları
  bench(ctx, -10.8, 3.2, 3.2, 0.7, 0x8ab4e8, Math.PI / 2);
  bench(ctx, 10.8, 3.2, 3.2, 0.7, 0x8ab4e8, Math.PI / 2);
  locker(ctx, 10.9, -4.6, -Math.PI / 2, 0x8ab4e8);
  locker(ctx, 10.9, -3.6, -Math.PI / 2, 0x8ab4e8);
  locker(ctx, 10.9, -2.6, -Math.PI / 2, 0x8ab4e8);
  pot(ctx.group, -10.8, 5.0, 1.2, 'palm');
  pot(ctx.group, 10.8, 5.0, 1.2, 'palm');
  ctx.collision.addCentered('pot1', -10.8, 5.0, 0.35, 0.35);
  ctx.collision.addCentered('pot2', 10.8, 5.0, 0.35, 0.35);
  // anahtar doğudaki saksıda saklı
  const potSearch = (id: string, name: string, x: number, hasKey: boolean) => {
    ctx.interact.register({
      id,
      room: 'hub',
      name: () => name,
      prompt: () => 'E — Saksıyı incele',
      proxies: [proxy(ctx.group, 0.9, 0.75, 0.9, x, 0.4, 5.0)],
      range: 2.6,
      tint: 0xb8c4d6,
      onInteract: () => {
        const p = ctx.progress;
        if (hasKey && !p.has('loot_pot')) {
          p.setFlag('loot_pot');
          ctx.hooks.onLoot(['item_drawer_key']);
          return;
        }
        ctx.hooks.sfx('select');
        ctx.hooks.notify(hasKey ? 'Toprakta başka bir şey yok.' : 'Nemli toprak ve birkaç yaprak. Burada bir şey yok.', 'info');
      },
    });
  };
  potSearch('pot_east', 'Doğudaki Palmiye', 10.8, true);
  potSearch('pot_west', 'Batıdaki Palmiye', -10.8, false);
  addProp(ctx, 'hub_locker', 'Personel Dolapları', [proxy(ctx.group, 0.6, 2.2, 3, 10.9, 1.1, -3.6)], 'Dolaplar kilitli. Kilitlenme sırasında personel dolapları da mühürlendi.');

  // acil durum ışıkları (kırmızı döner)
  const beacons: THREE.Group[] = [];
  for (const [x, z] of [[-11.2, -5.2], [11.2, -5.2]] as [number, number][]) {
    const b = new THREE.Group();
    b.position.set(x, 4.8, z);
    ctx.group.add(b);
    cyl(b, 0.14, 0.18, 0.12, darkMetal(), 0, 0, 0, 12);
    const lens = sph(b, 0.14, emissive(0xff2a1a, 2.6), 0, 0.14, 0, { cast: false });
    lens.scale.y = 0.8;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.2, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    cone.rotation.z = Math.PI / 2;
    cone.position.set(1.6, 0.14, 0);
    const spin = new THREE.Group();
    spin.position.y = 0.14;
    spin.add(cone);
    b.add(spin);
    const glow = glowSprite(0xff2a1a, 1.4, 0.7);
    glow.position.y = 0.14;
    b.add(glow);
    beacons.push(spin);
    ctx.onRefresh.push(() => {
      const on = ctx.extra.lockdown !== false;
      spin.visible = on;
      glow.visible = on;
      (lens.material as THREE.MeshStandardMaterial).emissive.setHex(on ? 0xff2a1a : 0x22ff88);
    });
  }
  anim(ctx, (dt) => beacons.forEach((b, i) => (b.rotation.y += dt * (i % 2 ? -2.4 : 2.4))));
  particles(ctx, 80, { x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: 0.2, y1: 4.5 }, 0x9fb4cc, 0.035, 0.04, 0.4);

  void glass;
  void metal;
  void mesh;
  void TEX;
  void CORRIDORS;
  void DOOR_POS;
  void floorDecal;
  return { id: 'hub', group: ctx.group, key: { x: 0, y: 5.0, z: 0, color: 0xdde8ff, intensity: 90 }, tone: 220, fogDensity: 0.012 };
}
