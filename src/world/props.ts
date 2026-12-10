import * as THREE from 'three';
import { color, darkMetal, emissive, glass, hazardMat, metal, textured } from '../engine/materials';
import * as TEX from '../engine/textures';
import { add, box, cyl, mesh, sph, sphGeo, anim, solid, tube, dynScreen, type BuildCtx, cylGeo, boxGeo, torusGeo, planeGeo, still, contactShadow } from './kit';

/** Ortak sahne elemanları: masa, terminal, raf, boru, kablo, saksı vb. */

export function bench(ctx: BuildCtx, x: number, z: number, w: number, d: number, accent: number, rotY = 0, withCollider = true): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  ctx.group.add(g);
  const top = color(0x39414d, 0.35, 0.5);
  contactShadow(g, w + 0.9, d + 0.9);
  still(box(g, w, 0.08, d, top, 0, 0.92, 0));
  still(box(g, w + 0.04, 0.03, d + 0.04, emissive(accent, 1.0), 0, 0.875, 0, { cast: false }));
  still(box(g, w - 0.2, 0.7, d - 0.2, darkMetal(), 0, 0.5, 0));
  for (const sx of [-1, 1]) still(box(g, 0.08, 0.14, d - 0.1, metal(0x586070), sx * (w / 2 - 0.1), 0.07, 0));
  if (withCollider) {
    const c = Math.cos(rotY);
    const s = Math.abs(Math.sin(rotY));
    const hw = (Math.abs(c) * w + s * d) / 2;
    const hd = (Math.abs(c) * d + s * w) / 2;
    ctx.collision.addCentered(`bench_${ctx.room}_${ctx.collision.boxes.length}`, x, z, hw, hd, true, 0.98);
  }
  return g;
}

export function crate(ctx: BuildCtx, x: number, z: number, s: number, rotY = 0, tone = 0x56606e): THREE.Mesh {
  const m = still(box(ctx.group, s, s, s, color(tone, 0.6, 0.35), x, s / 2, z));
  m.rotation.y = rotY;
  contactShadow(ctx.group, s * 1.9, s * 1.9, x, z);
  still(box(ctx.group, s + 0.03, 0.06, s + 0.03, hazardMat(), x, s * 0.2, z, { cast: false })).rotation.y = rotY;
  solid(ctx, `crate_${x}_${z}`, x, z, s * 1.05, s * 1.05, s);
  return m;
}

export function pipeRun(ctx: BuildCtx, from: THREE.Vector3, to: THREE.Vector3, r: number, mat: THREE.Material): void {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const m = new THREE.Mesh(cylGeo(r, r, len, 12), mat);
  m.position.copy(from).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.castShadow = false;
  ctx.group.add(still(m));
}

/** Tavan boruları, kablo kanalları ve lamba panoları. */
export function ceilingDetail(ctx: BuildCtx, x0: number, x1: number, z0: number, z1: number, H: number, lightColor: number, rows = 2, cols = 3, panel = true): void {
  const pm = metal(0x6a7380, 0.45);
  const dm = darkMetal();
  const lm = emissive(lightColor, 2.2);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const w = x1 - x0;
  const d = z1 - z0;
  // kirişler
  const nb = Math.max(2, Math.floor(w / 4));
  for (let i = 0; i <= nb; i++) still(box(ctx.group, 0.35, 0.3, d, dm, x0 + (w * i) / nb, H - 0.16, cz, { cast: false }));
  // borular
  for (let i = 0; i < 3; i++) {
    const zz = z0 + 1 + i * 0.5;
    pipeRun(ctx, new THREE.Vector3(x0, H - 0.5 - i * 0.12, zz), new THREE.Vector3(x1, H - 0.5 - i * 0.12, zz), 0.1 + i * 0.015, pm);
  }
  // kablo kanalı
  still(box(ctx.group, w, 0.1, 0.4, dm, cx, H - 0.14, z1 - 1.2, { cast: false }));
  if (panel) {
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const px = x0 + (w * (c + 0.5)) / cols;
        const pz = z0 + (d * (r + 0.5)) / rows;
        still(box(ctx.group, 1.9, 0.07, 0.55, dm, px, H - 0.05, pz, { cast: false }));
        still(box(ctx.group, 1.7, 0.04, 0.4, lm, px, H - 0.095, pz, { cast: false, receive: false }));
      }
  }
  void cx;
}

let leafMat: THREE.MeshStandardMaterial | undefined;

export function pot(parent: THREE.Object3D, x: number, z: number, scale = 1, plant: 'fern' | 'palm' | 'none' = 'fern'): void {
  still(cyl(parent, 0.28 * scale, 0.2 * scale, 0.45 * scale, color(0xd8d4cc, 0.6, 0.1), x, 0.225 * scale, z, 16));
  still(cyl(parent, 0.26 * scale, 0.26 * scale, 0.04, color(0x3a2a1e, 1, 0), x, 0.44 * scale, z, 16, { cast: false }));
  if (plant === 'none') return;
  // tüm saksılar tek yaprak malzemesini paylaşır; saydam sıralama yerine alfa testi kullanılır
  leafMat ??= new THREE.MeshStandardMaterial({ map: TEX.leafTexture('#1f7a3a', '#47c06a'), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7 });
  const n = plant === 'palm' ? 9 : 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + i * 0.7;
    const len = (plant === 'palm' ? 1.15 : 0.8) * scale * (0.8 + ((i * 37) % 10) / 25);
    const leaf = new THREE.Mesh(planeGeo(0.3 * scale, len), leafMat);
    const tilt = 0.5 + ((i * 13) % 7) * 0.07;
    leaf.position.set(x + Math.cos(a) * 0.12 * scale, 0.45 * scale + len * 0.45, z + Math.sin(a) * 0.12 * scale);
    leaf.rotation.set(0, -a + Math.PI / 2, 0);
    leaf.rotateX(-tilt);
    leaf.castShadow = true;
    parent.add(still(leaf));
  }
}

/** Duvar monitörü / terminal ekranı çerçevesi. */
export function monitor(parent: THREE.Object3D, w: number, h: number, x: number, y: number, z: number, ry: number, tex: THREE.Texture, glowColor = 0x66aaff): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  still(box(g, w + 0.12, h + 0.12, 0.08, darkMetal(), 0, 0, 0));
  const mat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.15, roughness: 0.35 });
  const scr = new THREE.Mesh(planeGeo(w, h), mat);
  scr.position.z = 0.045;
  g.add(scr);
  still(box(g, w + 0.14, 0.025, 0.1, emissive(glowColor, 1.2), 0, -(h / 2 + 0.07), 0.01, { cast: false }));
  return g;
}

/** Çalışma terminali: masa + eğik ekran + klavye. Ekran DynScreen döndürür. */
export function terminal(ctx: BuildCtx, x: number, z: number, ry: number, accent: number): { group: THREE.Group; screen: ReturnType<typeof dynScreen> } {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  ctx.group.add(g);
  contactShadow(g, 2.0, 1.4);
  still(box(g, 1.3, 0.95, 0.75, darkMetal(), 0, 0.475, 0));
  still(box(g, 1.34, 0.05, 0.8, color(0x3e4757, 0.4, 0.6), 0, 0.97, 0));
  still(box(g, 1.1, 0.02, 0.28, emissive(accent, 0.6), 0, 1.0, 0.18, { cast: false }));
  const head = new THREE.Group();
  head.position.set(0, 1.35, -0.1);
  head.rotation.x = -0.18;
  g.add(head);
  still(box(head, 1.15, 0.7, 0.08, darkMetal(), 0, 0, 0));
  const screen = dynScreen(head, 1.05, 0.6, 512, 292, 0, 0, 0.045, 0, 1.2);
  still(box(g, 0.1, 0.35, 0.1, darkMetal(), 0, 1.15, -0.12));
  const c = Math.abs(Math.cos(ry));
  const s = Math.abs(Math.sin(ry));
  ctx.collision.addCentered(`term_${x}_${z}`, x, z, (c * 1.3 + s * 0.75) / 2, (c * 0.75 + s * 1.3) / 2, true, 1.7);
  return { group: g, screen };
}

/** Basit laboratuvar cam balonu / beher. */
export function flask(parent: THREE.Object3D, x: number, y: number, z: number, liquid: number, scale = 1, kind: 'erlen' | 'beaker' | 'round' = 'erlen'): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  parent.add(g);
  const pts: THREE.Vector2[] = [];
  if (kind === 'erlen') pts.push(new THREE.Vector2(0.001, 0), new THREE.Vector2(0.11, 0), new THREE.Vector2(0.12, 0.02), new THREE.Vector2(0.04, 0.2), new THREE.Vector2(0.04, 0.28), new THREE.Vector2(0.05, 0.3));
  else if (kind === 'beaker') pts.push(new THREE.Vector2(0.001, 0), new THREE.Vector2(0.085, 0), new THREE.Vector2(0.09, 0.02), new THREE.Vector2(0.09, 0.22), new THREE.Vector2(0.1, 0.23));
  else pts.push(new THREE.Vector2(0.001, 0), new THREE.Vector2(0.07, 0.015), new THREE.Vector2(0.11, 0.08), new THREE.Vector2(0.12, 0.15), new THREE.Vector2(0.08, 0.23), new THREE.Vector2(0.035, 0.28), new THREE.Vector2(0.035, 0.34));
  const geo = new THREE.LatheGeometry(pts, 20);
  const gm = new THREE.Mesh(geo, glass(0xd7ecff, 0.3));
  g.add(gm);
  const lp = pts.map((p) => new THREE.Vector2(Math.max(0.001, p.x * 0.9), Math.min(p.y, 0.14)));
  const lg = new THREE.LatheGeometry(lp, 16);
  const lm = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: liquid, emissive: liquid, emissiveIntensity: 0.35, transparent: true, opacity: 0.85, roughness: 0.2 }));
  g.add(lm);
  return g;
}

export function cableTo(ctx: BuildCtx, pts: [number, number, number][], r = 0.025, c = 0x151820): void {
  tube(ctx.group, pts.map((p) => new THREE.Vector3(...p)), r, color(c, 0.5, 0.2));
}

export function locker(ctx: BuildCtx, x: number, z: number, ry: number, accent: number): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  ctx.group.add(g);
  contactShadow(g, 1.4, 1.0);
  still(box(g, 0.9, 2.1, 0.5, metal(0x56616f, 0.5), 0, 1.05, 0));
  still(box(g, 0.02, 1.9, 0.02, darkMetal(), 0, 1.05, 0.26));
  still(box(g, 0.1, 0.05, 0.03, emissive(accent, 1.4), -0.3, 1.5, 0.27, { cast: false }));
  still(box(g, 0.1, 0.05, 0.03, emissive(accent, 1.4), 0.15, 1.5, 0.27, { cast: false }));
  const c = Math.abs(Math.cos(ry));
  const s = Math.abs(Math.sin(ry));
  ctx.collision.addCentered(`lk_${x}_${z}`, x, z, (c * 0.9 + s * 0.5) / 2, (c * 0.5 + s * 0.9) / 2);
}

export function column(ctx: BuildCtx, x: number, z: number, H: number, accent: number, r = 0.35): void {
  still(cyl(ctx.group, r, r * 1.1, H, color(0x3c4552, 0.5, 0.6), x, H / 2, z, 20));
  still(cyl(ctx.group, r * 1.25, r * 1.25, 0.25, darkMetal(), x, 0.125, z, 20));
  contactShadow(ctx.group, r * 4.6, r * 4.6, x, z);
  const ring = new THREE.Mesh(torusGeo(r * 1.04, 0.025, 8, 28), emissive(accent, 1.6));
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 2.2, z);
  ctx.group.add(still(ring));
  ctx.collision.addCentered(`col_${x}_${z}`, x, z, r * 1.1, r * 1.1);
}

export function floorDecal(parent: THREE.Object3D, tex: THREE.Texture, w: number, d: number, x: number, z: number, rotY = 0, opacity = 0.9): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: true });
  const m = new THREE.Mesh(planeGeo(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = rotY;
  m.position.set(x, 0.012, z);
  parent.add(m);
  return m;
}

/** Duvar tabelası: panel + etiket */
export function wallSign(parent: THREE.Object3D, text: string, sub: string | undefined, x: number, y: number, z: number, ry: number, accentCss: string, w = 3, h = 0.75): void {
  const tex = TEX.label(text, { w: 768, h: Math.round(768 * (h / w)), fg: '#f2f6ff', bg: '#0d131c', sub, border: accentCss });
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  still(box(g, w + 0.14, h + 0.14, 0.08, darkMetal(), 0, 0, 0));
  const mat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.0 });
  const m = new THREE.Mesh(planeGeo(w, h), mat);
  m.position.z = 0.045;
  g.add(m);
}

export { add, mesh, sph, sphGeo, boxGeo, textured, anim, glass, hazardMat, metal, emissive, color };

/** Çerçeveli poster/pano (doku emissive, okunabilir). */
export function poster(parent: THREE.Object3D, tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number, ry: number, frameCss = 0x2a3340): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  box(g, w + 0.12, h + 0.12, 0.05, color(frameCss, 0.5, 0.5), 0, 0, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.75, roughness: 0.6 });
  const m = new THREE.Mesh(planeGeo(w, h), mat);
  m.position.z = 0.03;
  g.add(m);
  return g;
}

/** Çekmece/ofis masasındaki kâğıt notu. */
export function noteSheet(parent: THREE.Object3D, x: number, y: number, z: number, ry: number, accent = '#ffe08a'): THREE.Mesh {
  const tex = TEX.board(['— — — —', '— — — —', '— — — —', '— — —'], { w: 256, h: 256, bg: '#f2e9c9', fg: '#4a4030', accent });
  const m = new THREE.Mesh(planeGeo(0.38, 0.38), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: 0x332c18, emissiveIntensity: 0.25 }));
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = ry;
  m.position.set(x, y + 0.006, z);
  parent.add(m);
  return m;
}

/** Holografik direk: tabanda disk, üstte dönen etiket. */
export function holoPedestal(ctx: BuildCtx, x: number, z: number, accent: number, labelTex: THREE.Texture): { top: THREE.Group } {
  cyl(ctx.group, 0.38, 0.45, 0.9, color(0x242b36, 0.4, 0.7), x, 0.45, z, 20);
  const rim = new THREE.Mesh(torusGeo(0.38, 0.02, 6, 28), emissive(accent, 1.6));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(x, 0.92, z);
  ctx.group.add(rim);
  const top = new THREE.Group();
  top.position.set(x, 1.55, z);
  ctx.group.add(top);
  const m = new THREE.Mesh(planeGeo(0.9, 0.9), new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false }));
  top.add(m);
  anim(ctx, (dt, t) => {
    top.rotation.y += dt * 0.5;
    top.position.y = 1.55 + Math.sin(t * 1.3 + x) * 0.04;
  });
  ctx.collision.addCentered(`ped_${x}_${z}`, x, z, 0.45, 0.45);
  return { top };
}

/** Hedefe doğru yumuşak yaklaşan değer (kapak, kapı, sürgü animasyonları için). */
export function tween(ctx: BuildCtx, initial: number, apply: (v: number) => void, speed = 3): { set(v: number): void; get(): number } {
  let cur = initial;
  let target = initial;
  apply(cur);
  anim(ctx, (dt) => {
    if (Math.abs(target - cur) < 1e-4) return;
    cur += (target - cur) * Math.min(1, dt * speed);
    if (Math.abs(target - cur) < 1e-3) cur = target;
    apply(cur);
  });
  return { set: (v) => (target = v), get: () => cur };
}
