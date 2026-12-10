import * as THREE from 'three';
import type { CollisionWorld } from '../engine/collision';
import type { InputManager } from '../input/InputManager';
import { clamp, damp } from '../core/math';
import type { Settings } from '../state/settings';

export const EYE_HEIGHT = 1.65;
export const PLAYER_RADIUS = 0.34;
export const WALK_SPEED = 3.3;
export const SPRINT_SPEED = 5.6;

/** Birinci şahıs oyuncu denetleyicisi: hareket, bakış, çarpışma. */
export class PlayerController {
  pos = { x: 0, z: 3.2 };
  yaw = 0;
  pitch = 0;
  private vel = { x: 0, z: 0 };
  private bob = 0;
  private stepAcc = 0;
  moving = false;
  speed = 0;
  onStep: ((sprint: boolean) => void) | null = null;
  /** Dışarıdan kamera kontrolü (sinematik) */
  frozen = false;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private collision: CollisionWorld,
    private input: InputManager,
    private settings: Settings,
  ) {
    this.applyCamera(0);
  }

  setSettings(s: Settings): void {
    this.settings = s;
  }

  teleport(x: number, z: number, yaw: number): void {
    this.pos.x = x;
    this.pos.z = z;
    this.yaw = yaw;
    this.pitch = 0;
    this.vel.x = this.vel.z = 0;
    this.collision.move(this.pos, 0, 0, PLAYER_RADIUS);
    this.applyCamera(0);
  }

  /** Kamera, bakış yönü sin/cos: yaw=0 → -Z (kuzey) */
  forward(): { x: number; z: number } {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }

  update(dt: number): void {
    if (this.frozen) return;
    const look = this.input.consumeLook();
    const al = this.input.arrowLook(dt);
    const sens = 0.0022 * this.settings.sensitivity;
    this.yaw -= (look.dx + al.dx) * sens;
    this.pitch -= (look.dy + al.dy) * sens * (this.settings.invertY ? -1 : 1);
    this.pitch = clamp(this.pitch, -1.35, 1.35);

    const mv = this.input.moveVector();
    const maxSpeed = this.input.sprint ? SPRINT_SPEED : WALK_SPEED;
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const tx = (fx * mv.y + rx * mv.x) * maxSpeed;
    const tz = (fz * mv.y + rz * mv.x) * maxSpeed;
    const accel = mv.x === 0 && mv.y === 0 ? 14 : 10;
    this.vel.x = damp(this.vel.x, tx, accel, dt);
    this.vel.z = damp(this.vel.z, tz, accel, dt);
    const before = { x: this.pos.x, z: this.pos.z };
    this.collision.move(this.pos, this.vel.x * dt, this.vel.z * dt, PLAYER_RADIUS);
    const moved = Math.hypot(this.pos.x - before.x, this.pos.z - before.z);
    this.speed = dt > 0 ? moved / dt : 0;
    this.moving = this.speed > 0.4;
    if (this.moving) {
      this.stepAcc += moved;
      const stride = this.input.sprint ? 2.3 : 1.75;
      if (this.stepAcc >= stride) {
        this.stepAcc = 0;
        this.onStep?.(this.input.sprint);
      }
      this.bob += moved * 2.9;
    }
    this.applyCamera(dt);
  }

  private applyCamera(_dt: number): void {
    const bobAmt = this.settings.reducedMotion ? 0 : this.moving ? 0.035 : 0;
    const y = EYE_HEIGHT + Math.sin(this.bob) * bobAmt;
    this.camera.position.set(this.pos.x, y, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  /** Bakış yönünü belirli bir noktaya çevirir (test ve sinematikler için). */
  lookAt(x: number, y: number, z: number): void {
    const dx = x - this.pos.x;
    const dz = z - this.pos.z;
    this.yaw = Math.atan2(-dx, -dz);
    this.pitch = Math.atan2(y - EYE_HEIGHT, Math.hypot(dx, dz));
    this.applyCamera(0);
  }
}
