/**
 * Güvenlik robotunun durum makinesi (3B sahneden bağımsız).
 *   idle ⇄ patrol → suspicious → investigate → chase → search → return → patrol
 */
import type { Point } from './nav';

export type EnemyState = 'idle' | 'patrol' | 'suspicious' | 'investigate' | 'chase' | 'search' | 'return';

export interface BrainConfig {
  /** Orta mesafede tam fark etme süresi (sn). */
  detectTime: number;
  /** Takipte görüş kaybolunca aramaya geçme süresi. */
  loseTime: number;
  searchTime: number;
  idleTime: number;
  patrolSpeed: number;
  investigateSpeed: number;
  chaseSpeed: number;
  range: number;
}

export interface Sense {
  visible: boolean;
  player: Point;
  distance: number;
  /** Bu karede duyulan ses konumu. */
  heard: Point | null;
}

export interface Intent {
  /** Gidilecek nokta; null ise yerinde dur. */
  goal: Point | null;
  speed: number;
  /** Bakılacak nokta. */
  face: Point | null;
  /** Etrafı tarama (baş sağa sola). */
  scan: boolean;
}

export class RobotBrain {
  state: EnemyState = 'idle';
  /** 0..1 fark etme seviyesi */
  alert = 0;
  lastKnown: Point = { x: 0, z: 0 };
  waypoint = 0;
  /** Mevcut durumda geçen süre */
  time = 0;
  private lost = 0;
  private searchStep = 0;
  private sleepLeft = 0;
  onState: ((s: EnemyState, prev: EnemyState) => void) | null = null;

  constructor(
    readonly route: Point[],
    public cfg: BrainConfig,
  ) {}

  get asleep(): boolean {
    return this.sleepLeft > 0;
  }

  /** Devriye duraklatma düğmesi. */
  sleep(seconds: number): void {
    this.sleepLeft = seconds;
    this.alert = 0;
    this.set('idle');
  }

  reset(waypoint = 0): void {
    this.alert = 0;
    this.lost = 0;
    this.sleepLeft = 0;
    this.waypoint = waypoint;
    this.set('idle');
    this.time = 0;
  }

  private set(s: EnemyState): void {
    if (s === this.state) return;
    const prev = this.state;
    this.state = s;
    this.time = 0;
    if (s === 'chase') this.lost = 0;
    if (s === 'search') this.searchStep = 0;
    this.onState?.(s, prev);
  }

  /** arrived: son verilen hedefe ulaşıldı mı? */
  update(dt: number, sense: Sense, arrived: boolean): Intent {
    const c = this.cfg;
    const still: Intent = { goal: null, speed: 0, face: null, scan: false };
    if (this.sleepLeft > 0) {
      this.sleepLeft -= dt;
      return still;
    }
    this.time += dt;
    if (sense.visible) {
      // yakınken çok daha hızlı fark eder
      const near = Math.max(0, 1 - sense.distance / c.range);
      this.alert = Math.min(1, this.alert + (dt / c.detectTime) * (0.55 + near * 1.5));
      this.lastKnown = { x: sense.player.x, z: sense.player.z };
    } else if (this.state !== 'chase') {
      this.alert = Math.max(0, this.alert - dt * (this.state === 'search' ? 0.12 : 0.3));
    }

    if (this.state !== 'chase' && this.alert >= 1) this.set('chase');
    const calm = this.state === 'idle' || this.state === 'patrol' || this.state === 'return';
    if (calm && sense.visible && this.alert > 0.22) this.set('suspicious');
    else if (calm && sense.heard) {
      this.lastKnown = { x: sense.heard.x, z: sense.heard.z };
      this.alert = Math.max(this.alert, 0.3);
      this.set('investigate');
    } else if ((this.state === 'investigate' || this.state === 'search') && sense.heard) {
      this.lastKnown = { x: sense.heard.x, z: sense.heard.z };
    }

    switch (this.state) {
      case 'idle':
        if (this.time >= c.idleTime) this.set('patrol');
        return { ...still, scan: true };
      case 'patrol': {
        if (arrived && this.time > 0.2) {
          this.waypoint = (this.waypoint + 1) % this.route.length;
          this.set('idle');
          return still;
        }
        return { goal: this.route[this.waypoint], speed: c.patrolSpeed, face: null, scan: false };
      }
      case 'suspicious':
        // oyuncuya dönüp bekler: kaçmak veya saklanmak için zaman tanır
        if (!sense.visible && this.time > 1.4) this.set(this.alert > 0.15 ? 'investigate' : 'return');
        return { ...still, face: this.lastKnown };
      case 'investigate':
        if ((arrived && this.time > 0.3) || this.time > 14) this.set('search');
        return { goal: this.lastKnown, speed: sense.visible ? c.investigateSpeed * 0.6 : c.investigateSpeed, face: sense.visible ? this.lastKnown : null, scan: false };
      case 'chase':
        if (sense.visible) {
          this.lost = 0;
          this.alert = 1;
        } else {
          this.lost += dt;
          if (this.lost >= c.loseTime || (arrived && this.lost > 0.8)) {
            this.alert = 0.55;
            this.set('search');
          }
        }
        return { goal: this.lastKnown, speed: c.chaseSpeed, face: sense.visible ? this.lastKnown : null, scan: false };
      case 'search': {
        if (this.time >= c.searchTime) {
          this.alert = 0;
          this.set('return');
          return still;
        }
        // son görülen noktanın çevresinde birkaç yere bak
        const phase = Math.floor(this.time / 2);
        if (phase !== this.searchStep) this.searchStep = phase;
        if (phase % 2 === 0) return { ...still, scan: true };
        const a = phase * 2.1;
        return { goal: { x: this.lastKnown.x + Math.cos(a) * 2, z: this.lastKnown.z + Math.sin(a) * 2 }, speed: c.patrolSpeed, face: null, scan: false };
      }
      case 'return':
        if (arrived && this.time > 0.2) this.set('patrol');
        return { goal: this.route[this.waypoint], speed: c.patrolSpeed, face: null, scan: false };
    }
  }

  /** Güvenli bölgeye kaçan oyuncu takip edilemez. */
  loseAtBoundary(): void {
    if (this.state === 'chase') {
      this.alert = 0.5;
      this.set('search');
    } else if (this.state === 'suspicious') {
      this.set('return');
      this.alert = 0;
    }
  }
}
