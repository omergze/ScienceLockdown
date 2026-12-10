import type * as THREE from 'three';
import type { CollisionWorld } from '../engine/collision';
import type { InputManager } from '../input/InputManager';
import { clamp, damp } from '../core/math';
import type { Settings } from '../state/settings';
import { Stamina } from './stamina';
import { LookSmoother, PITCH_LIMIT, QUICK_TURN_ANGLE, QUICK_TURN_SECONDS, TurnTween, wrapAngle } from './look';

export const EYE_HEIGHT = 1.65;
export const CROUCH_HEIGHT = 1.0;
export const PLAYER_RADIUS = 0.34;
export const WALK_SPEED = 3.4;
export const SPRINT_SPEED = 5.6;
export const CROUCH_SPEED = 1.8;

/** Düşman işitme sistemi için hareket gürültüsü. */
export type Noise = 'silent' | 'walk' | 'run';

/** Birinci şahıs oyuncu denetleyicisi: hareket, bakış, çömelme, saklanma, çarpışma. */
export class PlayerController {
  pos = { x: 0, z: 3.2 };
  yaw = 0;
  pitch = 0;
  private vel = { x: 0, z: 0 };
  private bob = 0;
  private stepAcc = 0;
  private eye = EYE_HEIGHT;
  moving = false;
  sprinting = false;
  crouching = false;
  /** Saklanma dolabının içindeyken: dışarı bakış yönü. */
  hidden: { yaw: number; exit: { x: number; z: number } } | null = null;
  speed = 0;
  readonly stamina = new Stamina();
  unlimitedStamina = false;
  onStep: ((kind: 'walk' | 'run' | 'crouch') => void) | null = null;
  /** Dışarıdan kamera kontrolü (sinematik) */
  frozen = false;
  private smoother = new LookSmoother();
  private turn = new TurnTween();
  /** Odak yardımı: oyuncunun isteğiyle belirli bir noktaya yumuşak dönüş. */
  private focus: { yaw: number; pitch: number; t: number } | null = null;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private collision: CollisionWorld,
    private input: InputManager,
    private settings: Settings,
  ) {
    this.applyCamera();
  }

  setSettings(s: Settings): void {
    this.settings = s;
  }

  teleport(x: number, z: number, yaw: number): void {
    this.pos.x = x;
    this.pos.z = z;
    this.yaw = yaw;
    this.pitch = 0;
    this.hidden = null;
    this.resetMotion();
    this.collision.move(this.pos, 0, 0, PLAYER_RADIUS);
    this.applyCamera();
  }

  private resetMotion(): void {
    this.vel.x = this.vel.z = 0;
    this.moving = this.sprinting = false;
    this.smoother.clear();
    this.turn.cancel();
    this.focus = null;
  }

  /** Kamera, bakış yönü sin/cos: yaw=0 → -Z (kuzey) */
  forward(): { x: number; z: number } {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }

  /** Q / R: 90 derecelik hızlı dönüş (dir: -1 sola, +1 sağa). */
  quickTurn(dir: -1 | 1): void {
    this.focus = null;
    const angle = -dir * QUICK_TURN_ANGLE;
    if (!this.settings.quickTurnAnim) {
      this.yaw = wrapAngle(this.yaw + angle);
      this.applyCamera();
      return;
    }
    this.turn.start(angle, this.settings.reducedMotion ? QUICK_TURN_SECONDS * 0.6 : QUICK_TURN_SECONDS);
  }

  toggleCrouch(): void {
    if (!this.hidden) this.crouching = !this.crouching;
  }

  /** Oyuncu bir nesneyi seçtiğinde kamerayı yumuşakça ona çevirir. */
  focusOn(x: number, y: number, z: number): void {
    const dx = x - this.pos.x;
    const dz = z - this.pos.z;
    this.turn.cancel();
    this.focus = { yaw: Math.atan2(-dx, -dz), pitch: clamp(Math.atan2(y - this.eye, Math.hypot(dx, dz)), -PITCH_LIMIT, PITCH_LIMIT), t: 0 };
  }

  hide(spot: { x: number; z: number; yaw: number; exit: { x: number; z: number } }): void {
    this.hidden = { yaw: spot.yaw, exit: spot.exit };
    this.pos.x = spot.x;
    this.pos.z = spot.z;
    this.yaw = spot.yaw;
    this.pitch = 0;
    this.crouching = false;
    this.resetMotion();
    this.applyCamera();
  }

  unhide(): void {
    if (!this.hidden) return;
    this.pos.x = this.hidden.exit.x;
    this.pos.z = this.hidden.exit.z;
    this.hidden = null;
    this.resetMotion();
    this.applyCamera();
  }

  get noise(): Noise {
    if (this.hidden || this.crouching || !this.moving) return 'silent';
    return this.sprinting ? 'run' : 'walk';
  }

  update(dt: number): void {
    if (this.frozen) return;
    this.updateLook(dt);
    if (this.hidden) {
      this.stamina.update(dt, false, false, this.unlimitedStamina);
      this.moving = this.sprinting = false;
      this.applyCamera();
      return;
    }
    const mv = this.input.moveVector();
    const wants = this.input.sprint;
    if (wants && (mv.x !== 0 || mv.y !== 0) && this.crouching) this.crouching = false;
    this.sprinting = this.stamina.update(dt, wants, mv.x !== 0 || mv.y !== 0, this.unlimitedStamina);
    const maxSpeed = this.crouching ? CROUCH_SPEED : this.sprinting ? SPRINT_SPEED : WALK_SPEED;
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const tx = (fx * mv.y + rx * mv.x) * maxSpeed;
    const tz = (fz * mv.y + rz * mv.x) * maxSpeed;
    const accel = mv.x === 0 && mv.y === 0 ? 18 : 14;
    this.vel.x = damp(this.vel.x, tx, accel, dt);
    this.vel.z = damp(this.vel.z, tz, accel, dt);
    const bx = this.pos.x;
    const bz = this.pos.z;
    this.collision.move(this.pos, this.vel.x * dt, this.vel.z * dt, PLAYER_RADIUS);
    const moved = Math.hypot(this.pos.x - bx, this.pos.z - bz);
    this.speed = dt > 0 ? moved / dt : 0;
    this.moving = this.speed > 0.4;
    if (this.moving) {
      this.stepAcc += moved;
      const stride = this.crouching ? 1.4 : this.sprinting ? 2.3 : 1.75;
      if (this.stepAcc >= stride) {
        this.stepAcc = 0;
        this.onStep?.(this.crouching ? 'crouch' : this.sprinting ? 'run' : 'walk');
      }
      this.bob += moved * 2.9;
    }
    const targetEye = this.crouching ? CROUCH_HEIGHT : EYE_HEIGHT;
    this.eye = this.settings.reducedMotion ? targetEye : damp(this.eye, targetEye, 12, dt);
    this.applyCamera();
  }

  private updateLook(dt: number): void {
    const look = this.input.consumeLook();
    const key = this.input.keyLook();
    const sens = 0.0022 * this.settings.sensitivity;
    const inv = this.settings.invertY ? -1 : 1;
    if (look.dx || look.dy) {
      this.focus = null;
      this.smoother.add(-look.dx * sens, -look.dy * sens * inv);
    }
    const s = this.smoother.step(dt, this.settings.smoothing);
    this.yaw += s.yaw;
    this.pitch += s.pitch;
    if (key.x || key.y) {
      this.focus = null;
      this.yaw -= key.x * dt * 2.1 * this.settings.sensitivity;
      this.pitch -= key.y * dt * 1.4 * this.settings.sensitivity * inv;
    }
    this.yaw += this.turn.step(dt);
    if (this.focus) {
      const f = this.focus;
      f.t += dt;
      const k = this.settings.reducedMotion ? 1 : 1 - Math.exp(-dt * 10);
      this.yaw += wrapAngle(f.yaw - this.yaw) * k;
      this.pitch += (f.pitch - this.pitch) * k;
      if (f.t > 0.6 || (Math.abs(wrapAngle(f.yaw - this.yaw)) < 0.01 && Math.abs(f.pitch - this.pitch) < 0.01)) this.focus = null;
    }
    this.pitch = clamp(this.pitch, -PITCH_LIMIT, PITCH_LIMIT);
    if (this.hidden) {
      // dolabın içinden yalnız sınırlı açı görülür
      const off = clamp(wrapAngle(this.yaw - this.hidden.yaw), -0.75, 0.75);
      this.yaw = this.hidden.yaw + off;
      this.pitch = clamp(this.pitch, -0.5, 0.4);
    }
  }

  applyCamera(): void {
    const bobAmt = this.settings.reducedMotion || this.hidden ? 0 : this.moving ? (this.crouching ? 0.02 : 0.032) : 0;
    const y = (this.hidden ? 1.5 : this.eye) + Math.sin(this.bob) * bobAmt;
    this.camera.position.set(this.pos.x, y, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  /** Bakış yönünü belirli bir noktaya çevirir (test ve sinematikler için). */
  lookAt(x: number, y: number, z: number): void {
    const dx = x - this.pos.x;
    const dz = z - this.pos.z;
    this.resetMotion();
    this.yaw = Math.atan2(-dx, -dz);
    this.pitch = Math.atan2(y - this.eye, Math.hypot(dx, dz));
    this.applyCamera();
  }
}
