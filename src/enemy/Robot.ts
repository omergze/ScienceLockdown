/** Güvenlik robotunun sahnedeki gövdesi: model, hareket, animasyon, durum ışıkları, görüş konisi. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CollisionWorld } from '../engine/collision';
import { glowSprite } from '../world/kit';
import { RobotBrain, type BrainConfig, type EnemyState, type Intent } from './brain';
import type { NavGrid, Point } from './nav';
import { sightDistance, type VisionParams } from './vision';

export const ROBOT_RADIUS = 0.42;

/** Durum renkleri: oyuncu robotun ne düşündüğünü ışığından anlar. */
export const STATE_COLORS: Record<EnemyState, number> = {
  idle: 0x46d6ff,
  patrol: 0x46d6ff,
  suspicious: 0xffc22e,
  investigate: 0xff9a1e,
  chase: 0xff2a1a,
  search: 0xff7a1e,
  return: 0x46d6ff,
};

let modelPromise: Promise<THREE.Group | null> | null = null;
function loadModel(): Promise<THREE.Group | null> {
  modelPromise ??= new GLTFLoader()
    .loadAsync(`${import.meta.env.BASE_URL}models/security_robot.glb`)
    .then((g) => g.scene)
    .catch((e) => {
      console.warn('Robot modeli yüklenemedi, yedek model kullanılıyor.', e);
      return null;
    });
  return modelPromise;
}

const CONE_RAYS = 22;

export class Robot {
  readonly group = new THREE.Group();
  readonly brain: RobotBrain;
  pos: Point;
  heading = 0;
  moving = false;
  speed = 0;
  private path: Point[] = [];
  private pathGoal: Point | null = null;
  private repath = 0;
  private arrived = false;
  private stuck = 0;
  private body = new THREE.Group();
  private head: THREE.Object3D | null = null;
  private wheels: THREE.Object3D[] = [];
  private glowMats: THREE.MeshStandardMaterial[] = [];
  private halo: THREE.Sprite;
  private cone: THREE.Mesh;
  private coneMat: THREE.MeshBasicMaterial;
  private coneAcc = 1;
  private t = 0;

  constructor(
    readonly route: Point[],
    cfg: BrainConfig,
    public vision: VisionParams,
    private collision: CollisionWorld,
    private nav: NavGrid,
  ) {
    this.brain = new RobotBrain(route, cfg);
    this.pos = { ...route[0] };
    this.group.add(this.body);
    this.buildFallback();
    this.halo = glowSprite(STATE_COLORS.idle, 0.7, 0.7);
    this.halo.position.y = 1.65;
    this.group.add(this.halo);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((CONE_RAYS + 2) * 3), 3));
    const idx: number[] = [];
    for (let i = 1; i <= CONE_RAYS; i++) idx.push(0, i, i + 1);
    geo.setIndex(idx);
    this.coneMat = new THREE.MeshBasicMaterial({ color: STATE_COLORS.idle, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    this.cone = new THREE.Mesh(geo, this.coneMat);
    this.cone.frustumCulled = false;
    this.cone.position.y = 0.04;
    this.group.add(this.cone);
    void loadModel().then((m) => m && this.useModel(m.clone(true)));
    this.syncTransform();
  }

  /** Model yüklenene kadar (veya yüklenemezse) görünen sade gövde. */
  private buildFallback(): void {
    const shell = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.6, roughness: 0.4 });
    const eye = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: STATE_COLORS.idle, emissiveIntensity: 3 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.4, 16), shell);
    base.position.y = 0.25;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.8, 8), shell);
    torso.position.y = 0.88;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.34), shell);
    head.position.y = 1.47;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.02), eye);
    visor.position.z = -0.18;
    head.add(visor);
    this.body.add(base, torso, head);
    this.head = head;
    this.glowMats = [eye];
  }

  private useModel(model: THREE.Group): void {
    this.body.clear();
    this.wheels = [];
    this.glowMats = [];
    model.traverse((o) => {
      if (o.name === 'head') this.head = o;
      if (o.name.startsWith('wheel_')) this.wheels.push(o);
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat.name === 'Eye' || mat.name === 'Beacon') {
        // her robot kendi ışık rengini yönetebilsin
        const own = mat.clone();
        own.emissive.setHex(STATE_COLORS.idle);
        m.material = own;
        this.glowMats.push(own);
      }
    });
    this.body.add(model);
  }

  reset(waypoint = 0): void {
    this.pos = { ...this.route[waypoint % this.route.length] };
    this.brain.reset(waypoint % this.route.length);
    this.path = [];
    this.pathGoal = null;
    this.arrived = false;
    const next = this.route[(waypoint + 1) % this.route.length];
    this.heading = Math.atan2(-(next.x - this.pos.x), -(next.z - this.pos.z));
    this.syncTransform();
  }

  get hasArrived(): boolean {
    return this.arrived;
  }

  /** Durum makinesinin isteğini uygular: yol bul, yürü, dön. */
  act(dt: number, intent: Intent): void {
    this.moving = false;
    this.speed = 0;
    this.repath -= dt;
    if (!intent.goal) {
      this.pathGoal = null;
      this.arrived = false;
      if (intent.face) this.turnTowards(intent.face, dt * 3.5);
      return;
    }
    const g = intent.goal;
    const goalMoved = !this.pathGoal || Math.hypot(g.x - this.pathGoal.x, g.z - this.pathGoal.z) > 0.6;
    if (goalMoved || (this.repath <= 0 && !this.arrived)) {
      this.pathGoal = { ...g };
      this.path = this.nav.findPath(this.pos, g) ?? [];
      this.repath = 0.45;
      this.arrived = this.path.length === 0;
    }
    const next = this.path[0];
    if (!next) {
      this.arrived = true;
      return;
    }
    const dx = next.x - this.pos.x;
    const dz = next.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.18) {
      this.path.shift();
      if (!this.path.length) this.arrived = true;
      return;
    }
    const off = this.turnTowards(next, dt * 6);
    // keskin dönüşte yavaşlar
    const factor = off > 1.2 ? 0.25 : 1;
    const step = Math.min(d, intent.speed * factor * dt);
    const bx = this.pos.x;
    const bz = this.pos.z;
    this.collision.move(this.pos, (dx / d) * step, (dz / d) * step, ROBOT_RADIUS * 0.85);
    const moved = Math.hypot(this.pos.x - bx, this.pos.z - bz);
    this.speed = dt > 0 ? moved / dt : 0;
    this.moving = moved > 0.001;
    this.stuck = moved < step * 0.2 ? this.stuck + dt : 0;
    if (this.stuck > 1) {
      this.stuck = 0;
      this.path = [];
      this.arrived = true;
    }
  }

  private turnTowards(p: Point, maxStep: number): number {
    const want = Math.atan2(-(p.x - this.pos.x), -(p.z - this.pos.z));
    const diff = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading));
    this.heading += Math.max(-maxStep, Math.min(maxStep, diff));
    return Math.abs(diff);
  }

  /** Görüş yönü: baş taraması dahil. */
  get lookHeading(): number {
    return this.heading + (this.head?.rotation.y ?? 0);
  }

  animate(dt: number, scan: boolean, effects: boolean): void {
    this.t += dt;
    const s = this.brain.state;
    const asleep = this.brain.asleep;
    const color = asleep ? 0x303844 : STATE_COLORS[s];
    const pulse = s === 'chase' ? 2.5 + Math.sin(this.t * 16) * 1.6 : s === 'suspicious' || s === 'search' ? 2.4 + Math.sin(this.t * 7) : 2.4;
    for (const m of this.glowMats) {
      m.emissive.setHex(color);
      m.emissiveIntensity = asleep ? 0.3 : pulse;
    }
    const sm = this.halo.material as THREE.SpriteMaterial;
    sm.color.setHex(color);
    sm.opacity = asleep ? 0.1 : s === 'chase' ? 0.95 : 0.55;
    for (const w of this.wheels) w.rotation.x -= (this.speed * dt) / 0.22;
    // eğilme ve boşta nefes alma
    this.body.rotation.x = THREE.MathUtils.damp(this.body.rotation.x, this.moving ? -0.045 * Math.min(2, this.speed) : 0, 6, dt);
    this.body.position.y = asleep ? -0.03 : Math.sin(this.t * (this.moving ? 11 : 2.2)) * (this.moving ? 0.008 : 0.006);
    if (this.head) {
      const target = asleep ? 0 : scan ? Math.sin(this.t * (s === 'search' ? 2.6 : 1.3)) * (s === 'search' ? 1.2 : 0.75) : 0;
      this.head.rotation.y = THREE.MathUtils.damp(this.head.rotation.y, target, 5, dt);
      this.head.rotation.x = THREE.MathUtils.damp(this.head.rotation.x, asleep ? -0.35 : 0, 4, dt);
    }
    this.cone.visible = !asleep;
    this.coneMat.color.setHex(color);
    this.coneMat.opacity = (s === 'chase' ? 0.2 : s === 'patrol' || s === 'idle' || s === 'return' ? 0.1 : 0.17) * (effects ? 1 : 0.8);
    this.coneAcc += dt;
    if (this.coneAcc > 0.08) {
      this.coneAcc = 0;
      this.updateCone();
    }
    this.syncTransform();
  }

  /** Zemindeki koni, robotun gerçekten gördüğü alanı (engellerle kırpılmış) gösterir. */
  private updateCone(): void {
    const p = this.cone.geometry.attributes.position as THREE.BufferAttribute;
    const head = this.head?.rotation.y ?? 0;
    p.setXYZ(0, 0, 0, 0);
    for (let i = 0; i <= CONE_RAYS; i++) {
      const rel = head + (i / CONE_RAYS - 0.5) * this.vision.fov;
      const d = sightDistance(this.pos.x, this.pos.z, this.heading + rel, this.vision.range, this.collision);
      // grup zaten heading kadar döndüğünden yerel açı kullanılır
      p.setXYZ(i + 1, -Math.sin(rel) * d, 0, -Math.cos(rel) * d);
    }
    p.needsUpdate = true;
  }

  private syncTransform(): void {
    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.group.rotation.y = this.heading;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.cone.geometry.dispose();
    this.coneMat.dispose();
    (this.halo.material as THREE.SpriteMaterial).dispose();
    for (const m of this.glowMats) m.dispose();
  }
}
