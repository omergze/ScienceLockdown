import * as THREE from 'three';
import type { RoomId } from '../core/types';

export interface Interactable {
  id: string;
  room: RoomId;
  name: () => string;
  /** Etkileşim fiili; null ise bu an etkileşilemez (ör. yalnız bilgi). */
  prompt: () => string | null;
  proxies: THREE.Object3D[];
  range: number;
  onInteract: () => void;
  /** Etkileşim öncesi vurgulama rengi */
  tint?: number;
  /** true ise ışın bu nesnenin içinden geçer (ör. açılmış kapı). */
  passThrough?: () => boolean;
}

function visibleInTree(o: THREE.Object3D): boolean {
  for (let n: THREE.Object3D | null = o; n; n = n.parent) if (!n.visible) return false;
  return true;
}

export type TargetSource = 'pointer' | 'assist' | 'cycle';

export interface Target {
  item: Interactable;
  distance: number;
  inRange: boolean;
  source: TargetSource;
}

export interface UpdateOptions {
  /** İmleç konumu (NDC). Verilmezse ekran merkezi kullanılır. */
  pointer?: THREE.Vector2 | null;
  /** Doğrudan hedef yoksa yakındaki en uygun nesneyi öner. */
  assist?: boolean;
}

const CENTER = new THREE.Vector2(0, 0);
const MAX_RAY = 11;

/** Dikdörtgen prizmanın yalnız köşelerini çizen sade vurgu. */
function bracketGeometry(): THREE.BufferGeometry {
  const pts: number[] = [];
  const L = 0.2;
  for (const x of [-0.5, 0.5])
    for (const y of [-0.5, 0.5])
      for (const z of [-0.5, 0.5]) {
        pts.push(x, y, z, x - Math.sign(x) * L, y, z);
        pts.push(x, y, z, x, y - Math.sign(y) * L, z);
        pts.push(x, y, z, x, y, z - Math.sign(z) * L);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return g;
}

/**
 * Işın izleme tabanlı etkileşim sistemi.
 * Işın hem ekran merkezinden (FPS modu) hem imleç konumundan (serbest imleç) atılabilir.
 * Duvarlar ve kapalı kapılar her iki durumda da etkileşimi engeller.
 */
export class InteractionSystem {
  private items: Interactable[] = [];
  private proxyMap = new Map<THREE.Object3D, Interactable>();
  private blockers: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();
  private highlight: THREE.LineSegments;
  private boxes = new Map<Interactable, THREE.Box3>();
  private size = new THREE.Vector3();
  private cen = new THREE.Vector3();
  private camPos = new THREE.Vector3();
  private camDir = new THREE.Vector3();
  private tmp = new THREE.Vector3();
  private tmp2 = new THREE.Vector3();
  private hits: THREE.Intersection[] = [];
  private rayList: THREE.Object3D[] = [];
  private blockList: THREE.Object3D[] = [];
  private cycled: Interactable | null = null;
  current: Target | null = null;
  /** İmlecin üzerinde olduğu ama menzil dışında kalan nesne. */
  far: Target | null = null;
  private roomVisible: (r: RoomId) => boolean = () => true;

  constructor(scene: THREE.Scene) {
    const m = new THREE.LineBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.9, depthTest: false, fog: false });
    this.highlight = new THREE.LineSegments(bracketGeometry(), m);
    this.highlight.renderOrder = 999;
    this.highlight.visible = false;
    this.highlight.frustumCulled = false;
    scene.add(this.highlight);
  }

  setRoomVisibility(fn: (r: RoomId) => boolean): void {
    this.roomVisible = fn;
  }

  register(item: Interactable): void {
    this.items.push(item);
    for (const p of item.proxies) {
      this.proxyMap.set(p, item);
      p.userData.interactable = item.id;
    }
  }

  addBlocker(o: THREE.Object3D): void {
    o.userData.blocker = true;
    this.blockers.push(o);
  }

  get(id: string): Interactable | undefined {
    return this.items.find((i) => i.id === id);
  }

  all(): Interactable[] {
    return this.items;
  }

  private boxOf(item: Interactable): THREE.Box3 {
    let b = this.boxes.get(item);
    if (!b) {
      b = new THREE.Box3();
      for (const p of item.proxies) {
        p.updateWorldMatrix(true, false);
        b.expandByObject(p);
      }
      this.boxes.set(item, b);
    }
    return b;
  }

  private rebuild(): void {
    this.rayList.length = 0;
    this.blockList.length = 0;
    for (const it of this.items) if (this.roomVisible(it.room)) for (const p of it.proxies) this.rayList.push(p);
    for (const b of this.blockers)
      if (visibleInTree(b)) {
        this.rayList.push(b);
        this.blockList.push(b);
      }
  }

  /** Verilen ekran noktasındaki ilk nesne. Arada duvar varsa null. */
  pick(camera: THREE.Camera, ndc: THREE.Vector2 = CENTER): Target | null {
    this.rebuild();
    camera.updateMatrixWorld();
    this.raycaster.setFromCamera(ndc, camera);
    this.raycaster.far = MAX_RAY;
    this.hits.length = 0;
    this.raycaster.intersectObjects(this.rayList, false, this.hits);
    for (const hit of this.hits) {
      const item = this.proxyMap.get(hit.object);
      if (!item) return null; // duvar veya kapalı kapı engeli
      if (item.passThrough?.()) continue;
      if (item.prompt() === null) return null;
      // Menzil, ışın boyunca değil nesneye olan gerçek uzaklıkla ölçülür (açılı tıklamalar cezalanmasın)
      camera.getWorldPosition(this.camPos);
      const d = Math.min(hit.distance, this.boxOf(item).distanceToPoint(this.camPos));
      return { item, distance: d, inRange: d <= item.range, source: 'pointer' };
    }
    return null;
  }

  /** Kameradan nesnenin merkezine giden hat açık mı? */
  private lineOfSight(box: THREE.Box3): boolean {
    box.getCenter(this.tmp);
    this.tmp2.copy(this.tmp).sub(this.camPos);
    const len = this.tmp2.length();
    if (len < 1e-3) return true;
    this.raycaster.ray.origin.copy(this.camPos);
    this.raycaster.ray.direction.copy(this.tmp2.divideScalar(len));
    let limit = len;
    if (this.raycaster.ray.intersectBox(box, this.tmp)) limit = Math.min(len, this.tmp.distanceTo(this.camPos));
    this.raycaster.far = Math.max(0, limit - 0.05);
    this.hits.length = 0;
    this.raycaster.intersectObjects(this.blockList, false, this.hits);
    return this.hits.length === 0;
  }

  /** Menzil içinde, görüş hattı açık ve oyuncunun arkasında olmayan nesneler; en uygunu önce. */
  candidates(camera: THREE.Camera, maxAngle = Math.PI * 0.62): { item: Interactable; distance: number; angle: number }[] {
    this.rebuild();
    camera.updateMatrixWorld();
    camera.getWorldPosition(this.camPos);
    camera.getWorldDirection(this.camDir);
    const out: { item: Interactable; distance: number; angle: number }[] = [];
    for (const item of this.items) {
      if (!this.roomVisible(item.room) || item.passThrough?.() || item.prompt() === null) continue;
      const box = this.boxOf(item);
      const distance = box.distanceToPoint(this.camPos);
      if (distance > item.range) continue;
      box.getCenter(this.cen).sub(this.camPos);
      // yatay açı: nesne yukarıda/aşağıda olsa da "önümde" sayılır
      const a = Math.atan2(this.cen.x, this.cen.z);
      const b = Math.atan2(this.camDir.x, this.camDir.z);
      const angle = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
      if (angle > maxAngle) continue;
      if (!this.lineOfSight(box)) continue;
      out.push({ item, distance, angle });
    }
    out.sort((x, y) => x.angle + x.distance * 0.22 - (y.angle + y.distance * 0.22));
    return out;
  }

  /** F tuşu: yakındaki nesneler arasında soldan sağa sırayla gez. */
  cycle(camera: THREE.Camera): Target | null {
    const list = this.candidates(camera, Math.PI);
    if (!list.length) {
      this.cycled = null;
      return null;
    }
    // kararlı sıra: oyuncu çevresindeki açıya göre
    camera.getWorldPosition(this.camPos);
    const bearing = (it: Interactable) => {
      this.boxOf(it).getCenter(this.cen);
      return Math.atan2(this.cen.x - this.camPos.x, this.cen.z - this.camPos.z);
    };
    const ordered = list.map((c) => c.item).sort((a, b) => bearing(b) - bearing(a));
    const from = this.cycled ?? this.current?.item ?? null;
    const i = from ? ordered.indexOf(from) : -1;
    const next = ordered[(i + 1) % ordered.length];
    this.cycled = next;
    const found = list.find((c) => c.item === next)!;
    this.current = { item: next, distance: found.distance, inRange: true, source: 'cycle' };
    this.showHighlight(this.current);
    return this.current;
  }

  clearCycle(): void {
    this.cycled = null;
  }

  /** Nesnenin dünya koordinatındaki merkezi. */
  centerOf(item: Interactable, out = new THREE.Vector3()): THREE.Vector3 {
    return this.boxOf(item).getCenter(out);
  }

  update(camera: THREE.Camera, enabled: boolean, opts: UpdateOptions = {}): Target | null {
    this.far = null;
    if (!enabled) {
      this.current = null;
      this.cycled = null;
      this.highlight.visible = false;
      return null;
    }
    const direct = this.pick(camera, opts.pointer ?? CENTER);
    let found: Target | null = null;
    if (direct?.inRange) found = direct;
    else {
      this.far = direct;
      if (this.cycled) {
        const c = this.candidates(camera, Math.PI).find((x) => x.item === this.cycled);
        if (c) found = { item: c.item, distance: c.distance, inRange: true, source: 'cycle' };
        else this.cycled = null;
      }
      if (!found && opts.assist && !direct) {
        const best = this.candidates(camera, 0.75)[0];
        if (best) found = { item: best.item, distance: best.distance, inRange: true, source: 'assist' };
      }
    }
    this.current = found;
    this.showHighlight(found ?? this.far);
    return found;
  }

  private showHighlight(t: Target | null): void {
    if (!t) {
      this.highlight.visible = false;
      return;
    }
    const box = this.boxOf(t.item);
    box.getSize(this.size);
    box.getCenter(this.cen);
    this.highlight.position.copy(this.cen);
    this.highlight.scale.copy(this.size).addScalar(0.08);
    this.highlight.visible = true;
    const m = this.highlight.material as THREE.LineBasicMaterial;
    m.color.setHex(t.inRange ? (t.item.tint ?? 0x9fe8ff) : 0x7d8794);
    m.opacity = !t.inRange ? 0.45 : t.source === 'assist' ? 0.55 : 0.95;
  }

  /** Test amaçlı: şu anki hedefin kimliği. */
  currentId(): string | null {
    return this.current?.item.id ?? null;
  }
}
