import * as THREE from 'three';
import type { CollisionWorld } from '../engine/collision';
import type { InteractionSystem } from '../engine/Interaction';
import { color, darkMetal, emissive, hazardMat, metal } from '../engine/materials';
import type { RoomId } from '../core/types';
import { box, glowSprite, proxy, sph } from './kit';

export interface DoorOpts {
  id: string;
  /** Duvarın çalıştığı eksen: 'x' = duvar x boyunca uzanır (N/S duvarı), 'z' = z boyunca (E/W) */
  wall: 'x' | 'z';
  x: number;
  z: number;
  width: number;
  height: number;
  room: RoomId;
  accent: number;
  nameText: string;
}

export type DoorState = 'locked' | 'ready' | 'open';

export class Door {
  readonly group = new THREE.Group();
  t = 0;
  target = 0;
  state: DoorState = 'locked';
  private leafA: THREE.Mesh;
  private leafB: THREE.Mesh;
  private lampMat: THREE.MeshStandardMaterial;
  private halo: THREE.Sprite;
  readonly proxy: THREE.Mesh;
  /** Kapalıyken etkileşim ışınını kesen görünmez panel. */
  private blocker: THREE.Mesh;
  private moving = false;
  onMoveStart: (() => void) | null = null;

  constructor(
    parent: THREE.Object3D,
    private collision: CollisionWorld,
    interact: InteractionSystem,
    public opts: DoorOpts,
    onUse: () => void,
    labels: { name: () => string; prompt: () => string | null },
  ) {
    const { width: W, height: H, wall } = opts;
    parent.add(this.group);
    this.group.position.set(opts.x, 0, opts.z);
    const leafW = W / 2 + 0.06;
    const leafT = 0.26;
    const panelMat = metal(0x6c7787, 0.4);
    const mk = (sign: number) => {
      const leaf = new THREE.Group();
      const body = box(leaf, wall === 'z' ? leafT : leafW, H, wall === 'z' ? leafW : leafT, panelMat, 0, H / 2, 0);
      body.castShadow = true;
      // iç paneller ve tehlike şeridi
      for (const s of [-1, 1]) {
        const off = (leafT / 2 + 0.012) * s;
        box(leaf, wall === 'z' ? 0.03 : leafW * 0.8, H * 0.7, wall === 'z' ? leafW * 0.8 : 0.03, darkMetal(), wall === 'z' ? off : 0, H * 0.5, wall === 'z' ? 0 : off, { cast: false });
        box(leaf, wall === 'z' ? 0.04 : leafW, 0.3, wall === 'z' ? leafW : 0.04, hazardMat(), wall === 'z' ? off : 0, 0.32, wall === 'z' ? 0 : off, { cast: false });
        box(leaf, wall === 'z' ? 0.04 : 0.1, H * 0.7, wall === 'z' ? 0.1 : 0.04, emissive(opts.accent, 1.2), wall === 'z' ? off : (sign * leafW) / 2 - sign * 0.08, H * 0.5, wall === 'z' ? (sign * leafW) / 2 - sign * 0.08 : off, { cast: false, receive: false });
      }
      leaf.position.set(wall === 'z' ? 0 : sign * leafW / 2, 0, wall === 'z' ? sign * leafW / 2 : 0);
      this.group.add(leaf);
      return leaf as unknown as THREE.Mesh;
    };
    this.leafA = mk(-1);
    this.leafB = mk(1);

    // durum lambası (kapı üstü)
    this.lampMat = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a1a, emissiveIntensity: 2.4 });
    const lamp = sph(this.group, 0.11, this.lampMat, 0, H + 0.38, 0, { cast: false });
    lamp.scale.set(1, 1, 1);
    this.halo = glowSprite(0xff2a1a, 0.9, 0.6);
    this.halo.position.copy(lamp.position);
    this.group.add(this.halo);
    // yan kart/panel kutusu
    const panelX = wall === 'z' ? 0 : W / 2 + 0.55;
    const panelZ = wall === 'z' ? W / 2 + 0.55 : 0;
    for (const s of [-1, 1]) {
      const off = 0.4 * s;
      const px = wall === 'z' ? off : panelX;
      const pz = wall === 'z' ? panelZ : off;
      box(this.group, 0.22, 0.4, 0.14, darkMetal(), px, 1.35, pz);
      box(this.group, 0.16, 0.12, 0.02, emissive(opts.accent, 1.6), px, 1.42, pz + (wall === 'z' ? 0 : 0.08 * s), { cast: false, receive: false });
    }
    this.proxy = proxy(this.group, wall === 'z' ? 1.6 : W, H, wall === 'z' ? W : 1.6, 0, H / 2, 0);
    this.blocker = proxy(this.group, wall === 'z' ? 0.2 : W, H, wall === 'z' ? W : 0.2, 0, H / 2, 0);
    interact.addBlocker(this.blocker);
    interact.register({
      id: opts.id,
      room: opts.room,
      name: labels.name,
      prompt: labels.prompt,
      proxies: [this.proxy],
      range: 4.2,
      onInteract: onUse,
      tint: 0x9fe8ff,
      passThrough: () => this.t > 0.82,
    });
    // çarpışma
    const hw = wall === 'z' ? 0.18 : W / 2;
    const hd = wall === 'z' ? W / 2 : 0.18;
    collision.addCentered(opts.id, opts.x, opts.z, hw, hd, true);
    this.apply();
  }

  setState(state: DoorState): void {
    this.state = state;
    const c = state === 'locked' ? 0xff2a1a : state === 'ready' ? 0xffb02e : 0x39ff7a;
    this.lampMat.emissive.setHex(c);
    (this.halo.material as THREE.SpriteMaterial).color.setHex(c);
  }

  open(instant = false): void {
    this.target = 1;
    this.setState('open');
    if (instant) {
      this.t = 1;
      this.apply();
    } else if (!this.moving) {
      this.moving = true;
      this.onMoveStart?.();
    }
  }

  close(instant = true): void {
    this.target = 0;
    if (instant) {
      this.t = 0;
      this.apply();
    }
  }

  get isOpen(): boolean {
    return this.target === 1;
  }

  update(dt: number): void {
    if (this.t === this.target) {
      this.moving = false;
      return;
    }
    const sp = dt * 0.5;
    this.t = this.t < this.target ? Math.min(this.target, this.t + sp) : Math.max(this.target, this.t - sp);
    this.apply();
  }

  private apply(): void {
    const e = this.t * this.t * (3 - 2 * this.t);
    const shift = (this.opts.width / 2 + 0.02) * e;
    const wall = this.opts.wall;
    if (wall === 'z') {
      this.leafA.position.z = -(this.opts.width / 4 + 0.03) - shift;
      this.leafB.position.z = this.opts.width / 4 + 0.03 + shift;
    } else {
      this.leafA.position.x = -(this.opts.width / 4 + 0.03) - shift;
      this.leafB.position.x = this.opts.width / 4 + 0.03 + shift;
    }
    this.collision.setEnabled(this.opts.id, this.t < 0.82);
    this.blocker.visible = this.t < 0.82;
  }
}

export function frameColor(): THREE.Material {
  return color(0x3b4452, 0.5, 0.7);
}
