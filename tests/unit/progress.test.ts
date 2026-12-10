import { describe, expect, it } from 'vitest';
import { Progress, HINT_BUDGET_ESCAPE } from '../../src/state/progress';
import { computeResults, MAX_SCORE } from '../../src/state/results';
import { ALL_PUZZLES, getPuzzle, previousPuzzle } from '../../src/content';
import { ESCAPE_SECONDS, puzzleScore } from '../../src/puzzles/logic/scoring';

const mem = (): Storage => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), clear: () => m.clear(), key: () => null, length: 0 } as Storage;
};

describe('Progress', () => {
  it('ipucu bütçesi yalnız Kaçış Modu\'nda sınırlıdır', () => {
    const p = new Progress(mem());
    p.start('escape');
    for (let i = 0; i < HINT_BUDGET_ESCAPE; i++) {
      const id = ALL_PUZZLES[Math.floor(i / 3)].id;
      expect(p.revealHint(id)).toBeGreaterThan(0);
    }
    expect(p.hintsLeft()).toBe(0);
    expect(p.revealHint(ALL_PUZZLES[10].id)).toBe(0);
    const l = new Progress(mem());
    l.start('learning');
    expect(l.hintsLeft()).toBe(Infinity);
    expect(l.revealHint('m1')).toBe(1);
    expect(l.revealHint('m1')).toBe(2);
    expect(l.revealHint('m1')).toBe(3);
    expect(l.revealHint('m1')).toBe(3); // üç seviyeden sonrası değişmez
  });

  it('eşya zinciri: bulmaca ancak önceki ödülle açılır ve eşya tüketilir', () => {
    const p = new Progress(mem());
    p.start('escape');
    expect(p.isUnlocked('m1')).toBe(true);
    expect(p.isUnlocked('m2')).toBe(false);
    expect(p.canUnlock('m2')).toBe(false);
    p.complete('m1');
    expect(p.hasItem('item_coord_chip')).toBe(true);
    expect(p.canUnlock('m2')).toBe(true);
    p.unlock('m2');
    expect(p.isUnlocked('m2')).toBe(true);
    expect(p.hasItem('item_coord_chip')).toBe(false);
    // tüketilen eşya geri gelmez
    p.addItem('item_coord_chip');
    expect(p.hasItem('item_coord_chip')).toBe(false);
  });

  it('tamamlama yalnız ilk seferde ödül verir', () => {
    const p = new Progress(mem());
    p.start('escape');
    expect(p.complete('m1')).toBe(true);
    expect(p.complete('m1')).toBe(false);
    expect(p.data.items.filter((i) => i === 'item_coord_chip')).toHaveLength(1);
  });

  it('her bulmacanın önceki bulmaca ödülü zincirde tutarlı', () => {
    for (const p of ALL_PUZZLES.filter((x) => x.lab !== 'final')) {
      const prev = previousPuzzle(p);
      if (p.order === 1) expect(p.requiresItem).toBeUndefined();
      else expect(p.requiresItem).toBe(prev!.grantsItem);
    }
  });

  it('kaydet ve yükle gidiş-dönüş', () => {
    const st = mem();
    const p = new Progress(st);
    p.start('learning', 'math');
    p.complete('m1');
    p.recordWrong('m2');
    p.addNote('m_c_rad1');
    p.save();
    const q = new Progress(st);
    expect(q.load().ok).toBe(true);
    expect(q.data.mode).toBe('learning');
    expect(q.data.scope).toBe('math');
    expect(q.isDone('m1')).toBe(true);
    expect(q.stat('m2').wrong).toBe(1);
    expect(q.hasNote('m_c_rad1')).toBe(true);
  });

  it('süre: kalan süre elapsed ile azalır', () => {
    const p = new Progress(mem());
    p.start('escape');
    p.tick(100);
    expect(p.remaining()).toBe(ESCAPE_SECONDS - 100);
    p.tick(ESCAPE_SECONDS);
    expect(p.remaining()).toBe(0);
  });
});

describe('Sonuç hesaplama', () => {
  it('hiçbir şey çözülmediyse 0 yıldız, 0 puan', () => {
    const p = new Progress(mem());
    p.start('escape');
    const r = computeResults(p);
    expect(r.stars).toBe(0);
    expect(r.score).toBe(0);
    expect(r.solved).toBe(0);
    expect(r.review.length).toBeGreaterThan(0);
  });

  it('tam ve hatasız oyun yüksek puan ve 3 yıldız verir', () => {
    const p = new Progress(mem());
    p.start('escape');
    for (const pz of ALL_PUZZLES) p.complete(pz.id);
    p.data.escaped = true;
    p.data.escapedAt = 20 * 60;
    const r = computeResults(p);
    expect(r.solved).toBe(ALL_PUZZLES.length);
    expect(r.stars).toBe(3);
    expect(r.finalBonus).toBe(500);
    expect(r.timeBonus).toBe(Math.round((ESCAPE_SECONDS - 20 * 60) * 0.5));
    expect(r.score).toBeGreaterThanOrEqual(MAX_SCORE);
    expect(r.labs.every((l) => l.percent === 100)).toBe(true);
    expect(r.review).toHaveLength(0);
  });

  it('yanlış deneme ve ipucu puanı düşürür, tekrar önerisi üretir', () => {
    const p = new Progress(mem());
    p.start('learning');
    p.complete('m1');
    p.stat('m1').wrong = 4;
    p.stat('m1').hints = 2;
    expect(puzzleScore(p.stat('m1'))).toBe(100 - 24 - 24);
    const r = computeResults(p);
    expect(r.wrong).toBe(4);
    expect(r.hints).toBe(2);
    expect(r.review.some((x) => x.topic === getPuzzle('m1').topic)).toBe(true);
  });
});
