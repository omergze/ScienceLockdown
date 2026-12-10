import { describe, expect, it } from 'vitest';
import { CollisionWorld } from '../../src/engine/collision';
import { NavGrid } from '../../src/enemy/nav';
import { canHear, canSee } from '../../src/enemy/vision';
import { RobotBrain, type EnemyState, type Sense } from '../../src/enemy/brain';
import { difficultyFor } from '../../src/enemy/EnemyManager';

const vision = { range: 9, fov: Math.PI / 2, proximity: 1.4 };
const me = { x: 0, z: 0, heading: 0 }; // −Z yönüne bakar
const at = (x: number, z: number, crouching = false, hidden = false) => ({ x, z, crouching, hidden });

describe('görüş', () => {
  const open = new CollisionWorld();
  it('öndeki oyuncuyu görür; arkadakini ve menzil dışındakini görmez', () => {
    expect(canSee(me, at(0, -5), vision, open)).toBe(true);
    expect(canSee(me, at(0, 5), vision, open)).toBe(false);
    expect(canSee(me, at(0, -12), vision, open)).toBe(false);
    expect(canSee(me, at(5, -1), vision, open)).toBe(false);
  });
  it('duvarın arkasını göremez', () => {
    const w = new CollisionWorld();
    w.add('wall', -3, 3, -3, -2.5);
    expect(canSee(me, at(0, -5), vision, w)).toBe(false);
  });
  it('alçak eşya yalnız çömelen oyuncuyu gizler', () => {
    const w = new CollisionWorld();
    w.add('bench', -1, 1, -3, -2.5, true, 1.0);
    expect(canSee(me, at(0, -5), vision, w)).toBe(true);
    expect(canSee(me, at(0, -5, true), vision, w)).toBe(false);
  });
  it('dolapta saklanan oyuncu görülmez', () => {
    expect(canSee(me, at(0, -2, false, true), vision, open)).toBe(false);
  });
  it('çömelerek yürüyüş sessizdir; koşu duvar arkasından daha az duyulur', () => {
    const w = new CollisionWorld();
    expect(canHear(me, { x: 0, z: -2 }, 'silent', 9, 3, w)).toBe(false);
    expect(canHear(me, { x: 0, z: -7 }, 'run', 9, 3, w)).toBe(true);
    w.add('wall', -3, 3, -3, -2.5);
    expect(canHear(me, { x: 0, z: -7 }, 'run', 9, 3, w)).toBe(false);
  });
});

describe('yol bulma', () => {
  const world = new CollisionWorld();
  world.add('wall', -0.3, 0.3, -5, 3); // güneyde geçit bırakan duvar
  const nav = new NavGrid({ x0: -5, x1: 5, z0: -5, z1: 5 }, (x, z) => !world.overlaps(x, z, 0.4));
  it('duvarın etrafından dolaşır, içinden geçmez', () => {
    const from = { x: -3, z: -2 };
    const path = nav.findPath(from, { x: 3, z: -2 })!;
    expect(path.length).toBeGreaterThan(1);
    let prev = from;
    for (const p of path) {
      expect(world.segmentBlocked(prev.x, prev.z, p.x, p.z, 1)).toBe(false);
      prev = p;
    }
    expect(prev.x).toBeCloseTo(3, 0);
  });
  it('kapalı alana yol yoktur', () => {
    const closed = new CollisionWorld();
    closed.add('wall', -0.3, 0.3, -6, 6);
    const n = new NavGrid({ x0: -5, x1: 5, z0: -5, z1: 5 }, (x, z) => !closed.overlaps(x, z, 0.4));
    expect(n.findPath({ x: -3, z: 0 }, { x: 3, z: 0 })).toBeNull();
  });
});

describe('robot durum makinesi', () => {
  const cfg = difficultyFor('escape', 0)!.brain;
  const route = [{ x: 0, z: 0 }, { x: 5, z: 0 }];
  const blind: Sense = { visible: false, player: { x: 0, z: 0 }, distance: 20, heard: null };
  const seeing: Sense = { visible: true, player: { x: 0, z: -4 }, distance: 4, heard: null };
  const run = (b: RobotBrain, s: Sense, seconds: number, arrived = false) => {
    const seen: EnemyState[] = [];
    for (let t = 0; t < seconds; t += 0.05) {
      b.update(0.05, s, arrived);
      if (seen[seen.length - 1] !== b.state) seen.push(b.state);
    }
    return seen;
  };

  it('bekler, sonra devriyeye çıkar', () => {
    const b = new RobotBrain(route, cfg);
    run(b, blind, cfg.idleTime + 0.2);
    expect(b.state).toBe('patrol');
  });
  it('görünce önce şüphelenir, sonra kovalar (tepki süresi tanır)', () => {
    const b = new RobotBrain(route, cfg);
    run(b, seeing, 0.45);
    expect(b.state).toBe('suspicious');
    run(b, seeing, 3);
    expect(b.state).toBe('chase');
  });
  it('izini kaybedince arar, sonra devriyeye döner', () => {
    const b = new RobotBrain(route, cfg);
    run(b, seeing, 3);
    run(b, blind, cfg.loseTime + 0.2);
    expect(b.state).toBe('search');
    const after = run(b, blind, cfg.searchTime + 0.5);
    expect(after).toContain('return');
  });
  it('ses duyunca araştırır', () => {
    const b = new RobotBrain(route, cfg);
    b.update(0.05, { ...blind, heard: { x: 3, z: 3 } }, false);
    expect(b.state).toBe('investigate');
    expect(b.lastKnown).toEqual({ x: 3, z: 3 });
  });
  it('güvenli bölgeye kaçan oyuncuyu bırakır', () => {
    const b = new RobotBrain(route, cfg);
    run(b, seeing, 3);
    b.loseAtBoundary();
    expect(b.state).toBe('search');
  });
  it('uyutulunca görmez', () => {
    const b = new RobotBrain(route, cfg);
    b.sleep(5);
    run(b, seeing, 3);
    expect(b.state).toBe('idle');
    expect(b.alert).toBe(0);
  });
});

describe('modlar', () => {
  it('Öğrenme Modu’nda düşman yoktur', () => {
    expect(difficultyFor('learning', 0)).toBeNull();
  });
  it('Lockdown daha çok robot ve daha keskin sensör kullanır', () => {
    const a = difficultyFor('escape', 0)!;
    const b = difficultyFor('lockdown', 0)!;
    expect(b.routes.length).toBeGreaterThan(a.routes.length);
    expect(b.vision.fov).toBeGreaterThan(a.vision.fov);
    expect(b.brain.detectTime).toBeLessThan(a.brain.detectTime);
  });
  it('üç yakalanmadan sonra Macera Modu kolaylaşır; koşan oyuncu her zaman daha hızlıdır', () => {
    expect(difficultyFor('escape', 3)!.brain.detectTime).toBeGreaterThan(difficultyFor('escape', 0)!.brain.detectTime);
    expect(difficultyFor('lockdown', 0)!.brain.chaseSpeed).toBeLessThan(5.6);
  });
});
