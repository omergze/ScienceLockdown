import { describe, expect, it } from 'vitest';
import { ALL_PUZZLES } from '../../src/content';
import type { RobotData, ForcesData, SortData, ClassifyData, MotionData } from '../../src/content/physics';
import { dist, fromPolar, motionStats, runRobot, sumVectors, toPolar } from '../../src/puzzles/logic/physics';

const get = <T,>(id: string) => ALL_PUZZLES.find((p) => p.id === id)!.data as T;

describe('vektörler', () => {
  it('kutupsal dönüşümler', () => {
    const v = fromPolar(5, 36.8699);
    expect(v.x).toBeCloseTo(4, 3);
    expect(v.y).toBeCloseTo(3, 3);
    const p = toPolar({ x: 3, y: 4 });
    expect(p.magnitude).toBeCloseTo(5, 10);
    expect(p.angleDeg).toBeCloseTo(53.13, 2);
  });
  it('robot: çözüm hedefe ulaşır, doğrudan yol duvara çarpar', () => {
    const d = get<RobotData>('p1');
    const ok = runRobot(d.start, [{ magnitude: 6, angleDeg: 0 }, { magnitude: Math.hypot(2, 6), angleDeg: (Math.atan2(6, 2) * 180) / Math.PI }], d.wall);
    expect(ok.hitWall).toBe(false);
    expect(dist(ok.end, d.target)).toBeLessThan(d.tolerance);
    const direct = runRobot(d.start, [{ magnitude: 10, angleDeg: (Math.atan2(6, 8) * 180) / Math.PI }], d.wall);
    expect(direct.hitWall).toBe(true);
    // yalnızca kapıdan geçen düz yol
    const bad = runRobot(d.start, [{ magnitude: 6, angleDeg: 30 }], d.wall);
    expect(bad.hitWall).toBe(true);
  });
  it('robot: tolerans içinde birden çok çözüm vardır (3 vektör)', () => {
    const d = get<RobotData>('p1');
    const r = runRobot(d.start, [{ magnitude: 5, angleDeg: 0 }, { magnitude: 3, angleDeg: 90 }, { magnitude: Math.hypot(3, 3), angleDeg: Math.atan2(3, 3) * 180 / Math.PI }], d.wall);
    expect(r.hitWall).toBe(false);
    expect(dist(r.end, d.target)).toBeLessThan(0.01);
  });
});

describe('bileşke kuvvet', () => {
  it('aşama hedefleri sağlanabilir', () => {
    const d = get<ForcesData>('p2');
    const res = (vals: number[], stage: number) => sumVectors(d.stages[stage].forces.map((f, i) => ({ x: f.dir.x * vals[i], y: f.dir.y * vals[i] })));
    const r1 = res([10, 6, 11, 8], 0);
    expect(r1).toEqual({ x: 4, y: 3 });
    expect(Math.hypot(r1.x, r1.y)).toBe(5);
    expect(res([15, 7, -8], 1).x).toBe(0);
    const r3 = res([6, 8], 2);
    expect(Math.hypot(r3.x, r3.y)).toBe(10);
  });
  it('slider sınırları çözümü kapsar', () => {
    const d = get<ForcesData>('p2');
    const f = d.stages[0].forces;
    expect(f[1].max).toBeGreaterThanOrEqual(6);
    expect(f[2].max).toBeGreaterThanOrEqual(11);
    expect(d.stages[1].forces[2].min).toBeLessThanOrEqual(-8);
  });
});

describe('sınıflandırma verileri', () => {
  it('temel nicelikler 6 + türetilmiş 6', () => {
    const d = get<SortData>('p3');
    expect(d.items.filter((i) => i.bucket === 'base')).toHaveLength(6);
    expect(d.items.filter((i) => i.bucket === 'derived')).toHaveLength(6);
  });
  it('skaler / vektörel dengeli', () => {
    const d = get<ClassifyData>('p4');
    expect(d.items.filter((i) => i.bucket === 'scalar')).toHaveLength(6);
    expect(d.items.filter((i) => i.bucket === 'vector')).toHaveLength(6);
    const vec = d.items.filter((i) => i.bucket === 'vector').map((i) => i.id);
    expect(vec).toEqual(expect.arrayContaining(['hiz', 'yerdeg', 'kuvvet', 'ivme', 'agirlik']));
  });
});

describe('hareket', () => {
  it('örnek program yol 50, yer değiştirme 30, süre 10', () => {
    const d = get<MotionData>('p5');
    const s = motionStats([{ v: 8, t: 5 }, { v: -5, t: 2 }, { v: 0, t: 3 }]);
    expect(s.path).toBe(d.targetPath);
    expect(s.displacement).toBe(d.targetDisplacement);
    expect(s.time).toBe(d.totalTime);
    expect(s.avgSpeed).toBe(d.avgSpeed);
    expect(s.avgVelocity).toBe(d.avgVelocity);
  });
});
