import { describe, expect, it } from 'vitest';
import { CollisionWorld } from '../../src/engine/collision';

describe('çarpışma', () => {
  it('duvardan geçilemez', () => {
    const w = new CollisionWorld();
    w.add('wall', -10, 10, 5, 5.4);
    const p = { x: 0, z: 0 };
    for (let i = 0; i < 200; i++) w.move(p, 0, 0.1, 0.35);
    expect(p.z).toBeLessThanOrEqual(5 - 0.35 + 1e-6);
    expect(w.overlaps(p.x, p.z, 0.35 - 1e-6)).toBeNull();
  });
  it('çok hızlı hareket de duvarı geçemez (tünelleme yok)', () => {
    const w = new CollisionWorld();
    w.add('wall', -10, 10, 5, 5.2);
    const p = { x: 0, z: 4 };
    w.move(p, 0, 3, 0.35);
    expect(p.z).toBeLessThan(5);
  });
  it('duvara paralel kayma', () => {
    const w = new CollisionWorld();
    w.add('wall', -10, 10, 5, 5.4);
    const p = { x: 0, z: 4.6 };
    w.move(p, 1, 0.5, 0.35);
    expect(p.x).toBeGreaterThan(0.9);
    expect(p.z).toBeLessThan(5);
  });
  it('kapı kapalıyken engel, açıkken geçit', () => {
    const w = new CollisionWorld();
    w.add('door', -2, 2, -0.1, 0.1, true);
    const p = { x: 0, z: 2 };
    w.move(p, 0, -4, 0.35);
    expect(p.z).toBeGreaterThan(0.4);
    w.setEnabled('door', false);
    w.move(p, 0, -4, 0.35);
    expect(p.z).toBeLessThan(-1);
  });
  it('kutu içinde sıkışan oyuncu dışarı itilir', () => {
    const w = new CollisionWorld();
    w.add('box', -1, 1, -1, 1);
    const p = { x: 0.2, z: 0.1 };
    w.move(p, 0, 0, 0.35);
    expect(w.overlaps(p.x, p.z, 0.35 - 1e-6)).toBeNull();
  });
});
