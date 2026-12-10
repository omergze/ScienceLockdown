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
}

function visibleInTree(o: THREE.Object3D): boolean {
  for (let n: THREE.Object3D | null = o; n; n = n.parent) if (!n.visible) return false;
  return true;
}

export interface Target {
  item: Interactable;
  distance: number;
}

/** Işın izleme tabanlı etkileşim sistemi. */
export class InteractionSystem {
  private items: Interactable[] = [];
  private proxyMap = new Map<THREE.Object3D, Interactable>();
  private blockers: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();
  private center = new THREE.Vector2(0, 0);
  private highlight: THREE.LineSegments;
  private box = new THREE.Box3();
  private size = new THREE.Vector3();
  private cen = new THREE.Vector3();
  current: Target | null = null;
  private roomVisible: (r: RoomId) => boolean = () => true;
  private candidateCache: THREE.Object3D[] = [];

  constructor(scene: THREE.Scene) {
    const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
    const m = new THREE.LineBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.95, depthTest: false, fog: false });
    this.highlight = new THREE.LineSegments(g, m);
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
    this.blockers.push(o);
  }

  get(id: string): Interactable | undefined {
    return this.items.find((i) => i.id === id);
  }

  all(): Interactable[] {
    return this.items;
  }

  private rebuild(): void {
    const list: THREE.Object3D[] = [];
    for (const it of this.items) if (this.roomVisible(it.room)) list.push(...it.proxies);
    for (const b of this.blockers) if (visibleInTree(b)) list.push(b);
    this.candidateCache = list;
  }

  update(camera: THREE.Camera, enabled: boolean): Target | null {
    if (!enabled) {
      this.current = null;
      this.highlight.visible = false;
      return null;
    }
    // Oda görünürlüğü her karede değişebileceğinden hafif bir yeniden kurulum yapılır
    this.rebuild();
    this.raycaster.setFromCamera(this.center, camera);
    this.raycaster.far = 8;
    const hits = this.raycaster.intersectObjects(this.candidateCache, false);
    let found: Target | null = null;
    for (const hit of hits) {
      const item = this.proxyMap.get(hit.object);
      if (!item) break; // duvar/kapı engeli
      if (hit.distance <= item.range && item.prompt() !== null) found = { item, distance: hit.distance };
      break;
    }
    this.current = found;
    if (found) {
      this.box.makeEmpty();
      for (const p of found.item.proxies) this.box.expandByObject(p);
      this.box.getSize(this.size);
      this.box.getCenter(this.cen);
      this.highlight.position.copy(this.cen);
      this.highlight.scale.copy(this.size).addScalar(0.06);
      this.highlight.visible = true;
      (this.highlight.material as THREE.LineBasicMaterial).color.setHex(found.item.tint ?? 0x9fe8ff);
    } else {
      this.highlight.visible = false;
    }
    return found;
  }

  /** Test amaçlı: bir etkileşilebilirin ekran merkezine gelip gelmediği. */
  currentId(): string | null {
    return this.current?.item.id ?? null;
  }
}
