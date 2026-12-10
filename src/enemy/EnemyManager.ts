/** Robotların oluşturulması, güncellenmesi, yakalama ve güvenli bölge kuralları. */
import * as THREE from 'three';
import type { CollisionWorld } from '../engine/collision';
import type { GameMode } from '../core/types';
import { DANGER_ZONES, inRect, isDangerZone } from '../world/layout';
import { NavGrid, type Point } from './nav';
import { Robot, ROBOT_RADIUS } from './Robot';
import type { BrainConfig, EnemyState } from './brain';
import { canHear, canSee, type NoiseKind, type VisionParams } from './vision';

export const CAPTURE_DISTANCE = 1.05;

export interface Difficulty {
  brain: BrainConfig;
  vision: VisionParams;
  hearRun: number;
  hearWalk: number;
  routes: Point[][];
}

/** Ana devriye: servis koridoru ile bakım bölümü arasında döner. */
const ROUTE_MAIN: Point[] = [
  { x: -25, z: -29.2 },
  { x: -18.4, z: -23.6 },
  { x: -17, z: -20.2 },
  { x: -17.6, z: -15.4 },
  { x: -26, z: -15.8 },
  { x: -26, z: -20.4 },
  { x: -23.8, z: -26.8 },
];
const ROUTE_MAINT: Point[] = [
  { x: -15.8, z: -30.6 },
  { x: -15.8, z: -24.8 },
  { x: -22.8, z: -23.6 },
  { x: -23.2, z: -29 },
  { x: -19.4, z: -30.4 },
];
const ROUTE_CORRIDOR: Point[] = [
  { x: -29.6, z: -15.4 },
  { x: -25.4, z: -17.2 },
  { x: -19.6, z: -14 },
  { x: -25.6, z: -14.2 },
];

export function difficultyFor(mode: GameMode, captures: number): Difficulty | null {
  if (mode === 'learning') return null; // Öğrenme Modu'nda hiçbir düşman yoktur
  const hard = mode === 'lockdown';
  // Üç kez yakalanan oyuncuya yardım: sensörler yavaşlar
  const mercy = !hard && captures >= 3 ? 1.5 : 1;
  return {
    brain: {
      detectTime: (hard ? 0.95 : 1.5) * mercy,
      loseTime: hard ? 4 : 2.8,
      searchTime: hard ? 9 : 6.5,
      idleTime: hard ? 0.9 : 1.8,
      patrolSpeed: hard ? 1.75 : 1.4,
      investigateSpeed: hard ? 2.4 : 2.0,
      // oyuncu: yürüme 3.4, koşma 5.6 — koşarak her zaman kaçılabilir
      chaseSpeed: hard ? 4.5 : 3.9,
      range: hard ? 11 : 9,
    },
    vision: { range: hard ? 11 : 9, fov: ((hard ? 88 : 72) * Math.PI) / 180, proximity: hard ? 1.7 : 1.4 },
    hearRun: hard ? 11 : 8.5,
    hearWalk: hard ? 4.2 : 3.0,
    routes: hard ? [ROUTE_MAIN, ROUTE_MAINT, ROUTE_CORRIDOR] : [ROUTE_MAIN],
  };
}

export interface PlayerSnapshot {
  x: number;
  z: number;
  yaw: number;
  crouching: boolean;
  hidden: string | null;
  noise: NoiseKind;
}

export interface Threat {
  /** En tehlikeli robotun durumu */
  state: EnemyState;
  level: number;
  /** Oyuncunun bakış yönüne göre robotun açısı (0 = önde, + = sağda) */
  bearing: number;
  distance: number;
  visible: boolean;
}

const RANK: Record<EnemyState, number> = { idle: 0, patrol: 0, return: 1, search: 3, investigate: 2, suspicious: 4, chase: 5 };

export class EnemyManager {
  readonly group = new THREE.Group();
  robots: Robot[] = [];
  private nav: NavGrid;
  private diff: Difficulty | null = null;
  /** Yakalanma / yeniden başlama sonrası güvenlik süresi */
  grace = 0;
  private witnessed: { robot: Robot; spot: string } | null = null;
  private wasHidden: string | null = null;
  private visibleNow = new Map<Robot, number>();
  threat: Threat | null = null;
  onCapture: (() => void) | null = null;
  onState: ((robot: Robot, s: EnemyState, prev: EnemyState) => void) | null = null;

  constructor(
    scene: THREE.Scene,
    private collision: CollisionWorld,
  ) {
    this.group.name = 'enemies';
    scene.add(this.group);
    this.nav = this.buildNav();
  }

  private buildNav(): NavGrid {
    return new NavGrid({ x0: -31, x1: -13, z0: -33, z1: -12.5 }, (x, z) => DANGER_ZONES.some((r) => inRect(r, x, z)) && !this.collision.overlaps(x, z, ROBOT_RADIUS));
  }

  get navGrid(): NavGrid {
    return this.nav;
  }

  /** Mod ve zorluğa göre robotları kurar. */
  configure(mode: GameMode, captures = 0): void {
    for (const r of this.robots) r.dispose();
    this.robots = [];
    this.visibleNow.clear();
    this.witnessed = null;
    this.threat = null;
    this.diff = difficultyFor(mode, captures);
    if (!this.diff) return;
    this.nav.rebuild();
    for (const route of this.diff.routes) {
      const r = new Robot(route, this.diff.brain, this.diff.vision, this.collision, this.nav);
      r.brain.onState = (s, prev) => this.onState?.(r, s, prev);
      r.reset(0);
      this.robots.push(r);
      this.group.add(r.group);
    }
    this.grace = 4;
  }

  /** Yakalanma sonrası: robotlar başlangıç noktalarına döner. */
  reset(captures: number, mode: GameMode): void {
    const d = difficultyFor(mode, captures);
    for (const r of this.robots) {
      if (d) {
        r.brain.cfg = d.brain;
        this.diff = d;
      }
      r.reset(0);
    }
    this.witnessed = null;
    this.threat = null;
    this.grace = 5;
  }

  sleepAll(seconds: number): void {
    for (const r of this.robots) r.brain.sleep(seconds);
    this.witnessed = null;
    this.threat = null;
  }

  get isChasing(): boolean {
    return this.robots.some((r) => r.brain.state === 'chase');
  }

  /** Harita ekranı için */
  snapshot(): { x: number; z: number; alert: boolean }[] {
    return this.robots.map((r) => ({ x: r.pos.x, z: r.pos.z, alert: r.brain.state === 'chase' || r.brain.state === 'suspicious' }));
  }

  /** active=false ise robotlar çizilir ama düşünmez (bulmaca, menü, duraklatma). */
  update(dt: number, player: PlayerSnapshot, effects: boolean): void {
    if (!this.diff) return;
    this.grace = Math.max(0, this.grace - dt);
    const safe = !isDangerZone(player.x, player.z);
    let top: Threat | null = null;

    // dolaba girildiği an görülüyor muydu?
    if (player.hidden && player.hidden !== this.wasHidden) {
      const seer = this.robots.find((r) => r.brain.state === 'chase' && (this.visibleNow.get(r) ?? 9) < 0.35);
      this.witnessed = seer ? { robot: seer, spot: player.hidden } : null;
    }
    if (!player.hidden) this.witnessed = null;
    this.wasHidden = player.hidden;

    for (const r of this.robots) {
      const dist = Math.hypot(player.x - r.pos.x, player.z - r.pos.z);
      const watched = this.witnessed?.robot === r;
      const visible =
        !safe &&
        this.grace <= 0 &&
        !r.brain.asleep &&
        (watched ||
          canSee({ x: r.pos.x, z: r.pos.z, heading: r.lookHeading }, { x: player.x, z: player.z, crouching: player.crouching, hidden: !!player.hidden }, r.vision, this.collision));
      this.visibleNow.set(r, visible ? 0 : (this.visibleNow.get(r) ?? 9) + dt);
      const heard = !safe && this.grace <= 0 && !player.hidden && canHear(r.pos, player, player.noise, this.diff.hearRun, this.diff.hearWalk, this.collision) ? { x: player.x, z: player.z } : null;
      if (safe) r.brain.loseAtBoundary();
      const intent = r.brain.update(dt, { visible, player: { x: player.x, z: player.z }, distance: dist, heard }, r.hasArrived);
      r.act(dt, intent);
      r.animate(dt, intent.scan, effects);

      const st = r.brain.state;
      // saklanılan dolabın dibine gelen robot, girişi gördüyse yakalar
      const reach = watched ? 1.5 : CAPTURE_DISTANCE;
      if (st === 'chase' && !safe && this.grace <= 0 && dist < reach && (!player.hidden || watched) && !this.collision.segmentBlocked(r.pos.x, r.pos.z, player.x, player.z, 2.5)) {
        this.grace = 99; // tek kez tetikle; reset() yeniden ayarlar
        this.onCapture?.();
        return;
      }
      const level = st === 'chase' ? 1 : r.brain.alert;
      if (!r.brain.asleep && (RANK[st] >= 2 || level > 0.04)) {
        const world = Math.atan2(-(r.pos.x - player.x), -(r.pos.z - player.z));
        const t: Threat = { state: st, level, bearing: -Math.atan2(Math.sin(world - player.yaw), Math.cos(world - player.yaw)), distance: dist, visible };
        if (!top || RANK[t.state] > RANK[top.state] || (RANK[t.state] === RANK[top.state] && t.level > top.level)) top = t;
      }
    }
    this.threat = top;
  }

  dispose(): void {
    for (const r of this.robots) r.dispose();
    this.robots = [];
    this.group.removeFromParent();
  }
}
