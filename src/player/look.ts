import { clamp } from '../core/math';

export const PITCH_LIMIT = 1.35;
export const QUICK_TURN_ANGLE = Math.PI / 2;
export const QUICK_TURN_SECONDS = 0.28;

export const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Kamera dönüşünü yumuşatır: girdiler bir "bekleyen dönüş" olarak biriktirilir ve
 * her karede bir kısmı uygulanır. Toplam dönüş miktarı yumuşatmadan bağımsızdır.
 */
export class LookSmoother {
  private yaw = 0;
  private pitch = 0;

  add(dyaw: number, dpitch: number): void {
    this.yaw += dyaw;
    this.pitch += dpitch;
  }

  /** smoothing: 0 = anında, 1 = en yumuşak */
  step(dt: number, smoothing: number): { yaw: number; pitch: number } {
    const k = smoothing <= 0.01 ? 1 : 1 - Math.exp(-dt * (42 - 32 * clamp(smoothing, 0, 1)));
    let y = this.yaw * k;
    let p = this.pitch * k;
    this.yaw -= y;
    this.pitch -= p;
    if (Math.abs(this.yaw) < 1e-4) {
      y += this.yaw;
      this.yaw = 0;
    }
    if (Math.abs(this.pitch) < 1e-4) {
      p += this.pitch;
      this.pitch = 0;
    }
    return { yaw: y, pitch: p };
  }

  clear(): void {
    this.yaw = this.pitch = 0;
  }
}

/** Belirli açıyı sabit sürede, yumuşak hız eğrisiyle döndürür. */
export class TurnTween {
  private total = 0;
  private applied = 0;
  private t = 0;
  private dur = 0;

  get active(): boolean {
    return this.dur > 0;
  }

  /** Süren bir dönüş varsa kalan açıya eklenir (art arda Q/R birikir). */
  start(angle: number, duration: number): void {
    const remaining = this.dur > 0 ? this.total - this.applied : 0;
    this.total = angle + remaining;
    this.applied = 0;
    this.t = 0;
    this.dur = Math.max(0.0001, duration);
  }

  /** Bu karede uygulanacak açı farkı. */
  step(dt: number): number {
    if (this.dur <= 0) return 0;
    this.t = Math.min(this.dur, this.t + dt);
    const x = this.t / this.dur;
    const e = x * x * (3 - 2 * x);
    const want = this.total * e;
    const d = want - this.applied;
    this.applied = want;
    if (this.t >= this.dur) this.dur = 0;
    return d;
  }

  cancel(): void {
    this.dur = 0;
  }
}
