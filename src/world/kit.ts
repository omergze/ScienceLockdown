import * as THREE from 'three';
import type { CollisionWorld } from '../engine/collision';
import type { InteractionSystem } from '../engine/Interaction';
import type { LightAnchor } from '../engine/Renderer';
import type { RoomId } from '../core/types';
import type { Progress } from '../state/progress';
import { shadeMat, type Theme } from '../engine/materials';

export type Anim = (dt: number, t: number) => void;

export interface WorldHooks {
  onStation(puzzleId: string): void;
  onClue(clueId: string): void;
  onDoor(doorId: string): void;
  onCardSlot(slotLab: string): void;
  onFinalTerminal(): void;
  onFinalDoor(): void;
  onProp(propId: string, msg: string): void;
  sfx(name: string, arg?: number): void;
  /** Kısa bilgi mesajı. */
  notify(msg: string, kind?: 'info' | 'ok' | 'warn'): void;
  /** Dünyadan eşya/not alındı. */
  onLoot(items: string[], noteId?: string): void;
  /** Şifre, şalter, sembol veya desen paneli; ya da özel düğme. */
  onDevice(id: DeviceId): void;
  /** Nesneyi ele alıp her açıdan inceleme. */
  onInspect(id: string): void;
  onHide(spot: HideSpot): void;
}

export type DeviceId = 'cabinet_code' | 'breaker' | 'symbols' | 'pattern' | 'robot_override';

export interface HideSpot {
  id: string;
  x: number;
  z: number;
  yaw: number;
  exit: { x: number; z: number };
}

export interface StationVisual {
  puzzleId: string;
  setState(state: 'locked' | 'ready' | 'solved'): void;
}

/** Oda inşa fonksiyonlarına verilen ortak bağlam. */
export interface BuildCtx {
  room: RoomId;
  group: THREE.Group;
  theme: Theme;
  collision: CollisionWorld;
  interact: InteractionSystem;
  anchors: LightAnchor[];
  anims: { fn: Anim; room: RoomId }[];
  progress: Progress;
  hooks: WorldHooks;
  stations: Map<string, StationVisual>;
  quality: { particles: number };
  /** Çözüm sonrası değişen dünya parçaları için geri çağırmalar */
  onRefresh: (() => void)[];
  /** Kontrol odası özel durum etiketi */
  extra: Record<string, unknown>;
}

// ---------- geometri önbelleği ----------
const geoCache = new Map<string, THREE.BufferGeometry>();
function g<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let v = geoCache.get(key) as T | undefined;
  if (!v) {
    v = make();
    geoCache.set(key, v);
  }
  return v;
}

export function boxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
  return g(`b:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
}
export function cylGeo(rt: number, rb: number, h: number, seg = 20): THREE.CylinderGeometry {
  return g(`c:${rt}:${rb}:${h}:${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
}
export function sphGeo(r: number, ws = 24, hs = 16): THREE.SphereGeometry {
  return g(`s:${r}:${ws}:${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
}
export function torusGeo(r: number, t: number, rs = 12, ts = 40): THREE.TorusGeometry {
  return g(`t:${r}:${t}:${rs}:${ts}`, () => new THREE.TorusGeometry(r, t, rs, ts));
}
export function planeGeo(w: number, h: number): THREE.PlaneGeometry {
  return g(`p:${w}:${h}`, () => new THREE.PlaneGeometry(w, h));
}

/** Kutu geometrisi; UV'leri metre başına karo sayısına göre ölçekler (doku tekrarı). */
export function texBox(w: number, h: number, d: number, tilesPerMeter: number): THREE.BoxGeometry {
  return g(`tb:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${tilesPerMeter}`, () => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    // yüz sırası: +x, -x, +y, -y, +z, -z ; her yüz 4 köşe
    const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) {
      for (let i = 0; i < 4; i++) {
        const idx = f * 4 + i;
        uv.setXY(idx, uv.getX(idx) * dims[f][0] * tilesPerMeter, uv.getY(idx) * dims[f][1] * tilesPerMeter);
      }
    }
    uv.needsUpdate = true;
    return geo;
  });
}

export function texPlane(w: number, h: number, tilesPerMeter: number): THREE.PlaneGeometry {
  return g(`tp:${w}:${h}:${tilesPerMeter}`, () => {
    const geo = new THREE.PlaneGeometry(w, h);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * tilesPerMeter, uv.getY(i) * h * tilesPerMeter);
    uv.needsUpdate = true;
    return geo;
  });
}

// ---------- mesh yardımcıları ----------
export interface MeshOpts {
  cast?: boolean;
  receive?: boolean;
  name?: string;
}

/** Hiç hareket etmeyecek mesh: yükleme sonunda aynı malzemeli komşularıyla birleştirilir. */
export function still<T extends THREE.Object3D>(o: T): T {
  o.userData.static = true;
  return o;
}

export function add<T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x = 0, y = 0, z = 0): T {
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}

export function mesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, opts: MeshOpts = {}): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = opts.receive ?? true;
  if (opts.name) m.name = opts.name;
  parent.add(m);
  return m;
}

export function box(parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, opts: MeshOpts = {}): THREE.Mesh {
  return mesh(parent, boxGeo(w, h, d), mat, x, y, z, opts);
}

export function cyl(parent: THREE.Object3D, rt: number, rb: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 20, opts: MeshOpts = {}): THREE.Mesh {
  return mesh(parent, cylGeo(rt, rb, h, seg), mat, x, y, z, opts);
}

export function sph(parent: THREE.Object3D, r: number, mat: THREE.Material, x = 0, y = 0, z = 0, opts: MeshOpts = {}): THREE.Mesh {
  return mesh(parent, sphGeo(r), mat, x, y, z, opts);
}

/** Görünmez etkileşim vekil kutusu. */
const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
export function proxy(parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(boxGeo(w, h, d), proxyMat);
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

export function tube(parent: THREE.Object3D, pts: THREE.Vector3[], r: number, mat: THREE.Material, seg = 24): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, seg, r, 8, false);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = false;
  parent.add(m);
  return m;
}

/** Çarpışma kutusu (dünya koordinatlarında merkez ve tam boyutlar). */
export function solid(ctx: BuildCtx, id: string, cx: number, cz: number, w: number, d: number, height = 3): void {
  ctx.collision.add(id, cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, true, height);
}

export function anim(ctx: BuildCtx, fn: Anim): void {
  ctx.anims.push({ fn, room: ctx.room });
}

export function anchor(ctx: BuildCtx, x: number, y: number, z: number, intensity = 22, distance = 20, color?: number): void {
  ctx.anchors.push({ pos: new THREE.Vector3(x, y, z), color: color ?? ctx.theme.light, intensity, distance, room: ctx.room });
}

/** Eşyanın zemine bastığı yerde yumuşak temas gölgesi. */
export function contactShadow(parent: THREE.Object3D, w: number, d: number, x = 0, z = 0): void {
  const m = new THREE.Mesh(planeGeo(w, d), shadeMat('blob'));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.01, z);
  parent.add(still(m));
}

/** Tavan ışık panosu: emissive plaka + çerçeve. */
export function lightPanel(parent: THREE.Object3D, mat: THREE.Material, w: number, d: number, x: number, y: number, z: number, frame: THREE.Material): void {
  box(parent, w + 0.16, 0.06, d + 0.16, frame, x, y + 0.02, z, { cast: false });
  box(parent, w, 0.05, d, mat, x, y - 0.01, z, { cast: false, receive: false });
}

export function instanced(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, transforms: { x: number; y: number; z: number; sx?: number; sy?: number; sz?: number; ry?: number }[], cast = false): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, mat, transforms.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  transforms.forEach((t, i) => {
    e.set(0, t.ry ?? 0, 0);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1));
    im.setMatrixAt(i, m);
  });
  im.castShadow = cast;
  im.receiveShadow = true;
  im.instanceMatrix.needsUpdate = true;
  parent.add(im);
  return im;
}

/** Duvar çıkıntısı boyunca yerleştirilen metin tabelası. */
export function sign(parent: THREE.Object3D, tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number, ry = 0, emissive = true): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: emissive ? 1 : 0.4, roughness: 0.5 });
  const m = new THREE.Mesh(planeGeo(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  parent.add(m);
  return m;
}

/** Yumuşak parlama sprite'ı (dairesel gradyan). */
let glowTex: THREE.CanvasTexture | null = null;
function dotTexture(): THREE.CanvasTexture {
  if (!glowTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const cx = c.getContext('2d')!;
    const gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = gr;
    cx.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(c);
  }
  return glowTex;
}

export function glowSprite(color: number, size: number, opacity = 0.7): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({ map: dotTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const s = new THREE.Sprite(mat);
  s.scale.set(size, size, 1);
  return s;
}

// ---------- istasyon ve ipucu kayıtları ----------
const lampGeo = () => sphGeo(0.07, 12, 8);

/** Durum lambası: kırmızı (kilitli), amber (hazır), yeşil (çözüldü). */
export function statusLamp(parent: THREE.Object3D, x: number, y: number, z: number): { set(state: 'locked' | 'ready' | 'solved'): void; mat: THREE.MeshStandardMaterial } {
  const mat = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a1a, emissiveIntensity: 2.2, roughness: 0.3 });
  const m = new THREE.Mesh(lampGeo(), mat);
  m.position.set(x, y, z);
  parent.add(m);
  const halo = glowSprite(0xff3a2a, 0.5, 0.55);
  halo.position.set(x, y, z);
  parent.add(halo);
  return {
    mat,
    set(state) {
      const c = state === 'locked' ? 0xff2a1a : state === 'ready' ? 0xffb02e : 0x39ff7a;
      mat.emissive.setHex(c);
      (halo.material as THREE.SpriteMaterial).color.setHex(c);
    },
  };
}

/** Yeniden çizilebilen canvas ekran (terminal, pano). */
export interface DynScreen {
  mesh: THREE.Mesh;
  tex: THREE.CanvasTexture;
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  redraw(fn: (g: CanvasRenderingContext2D, w: number, h: number) => void): void;
}

export function dynScreen(parent: THREE.Object3D, wMeters: number, hMeters: number, px: number, py: number, x: number, y: number, z: number, ry = 0, intensity = 1.1): DynScreen {
  const c = document.createElement('canvas');
  c.width = px;
  c.height = py;
  const cx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: intensity, roughness: 0.4 });
  const m = new THREE.Mesh(planeGeo(wMeters, hMeters), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  parent.add(m);
  return {
    mesh: m,
    tex,
    ctx: cx,
    w: px,
    h: py,
    redraw(fn) {
      fn(cx, px, py);
      tex.needsUpdate = true;
    },
  };
}

/** Basit hareketli toz/parçacık bulutu (kaliteyle ölçeklenir). */
export function particles(ctx: BuildCtx, count: number, bounds: { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }, color: number, size = 0.05, speed = 0.05, opacity = 0.5): THREE.Points | null {
  const n = Math.floor(count * ctx.quality.particles);
  if (n < 4) return null;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = bounds.x0 + Math.random() * (bounds.x1 - bounds.x0);
    pos[i * 3 + 1] = bounds.y0 + Math.random() * (bounds.y1 - bounds.y0);
    pos[i * 3 + 2] = bounds.z0 + Math.random() * (bounds.z1 - bounds.z0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  // yuvarlak, yumuşak kenarlı toz tanesi (düz kare nokta yerine)
  const mat = new THREE.PointsMaterial({ color, map: dotTexture(), size: size * 1.7, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: true });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  ctx.group.add(pts);
  anim(ctx, (dt, t) => {
    const a = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) {
      let y = a.getY(i) + (speed * (0.5 + ((i * 7) % 5) / 5)) * dt;
      if (y > bounds.y1) y = bounds.y0;
      a.setY(i, y);
      a.setX(i, a.getX(i) + Math.sin(t * 0.3 + i) * dt * 0.03);
    }
    a.needsUpdate = true;
  });
  return pts;
}
