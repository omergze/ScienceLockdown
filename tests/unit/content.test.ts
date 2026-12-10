import { describe, expect, it } from 'vitest';
import { ALL_PUZZLES, ALL_ITEMS, ALL_CLUES, LAB_PUZZLES, getItem, puzzlesOfLab, FINAL_CODE } from '../../src/content';
import { simplifyRadical, absEquation, sameSet, intRange, vennRegion, lineThrough, solveLinear } from '../../src/puzzles/logic/math';
import type { AbsLineData, VennData, ExponentsData, GraphFnData, KeypadData } from '../../src/content/math';

describe('içerik bütünlüğü', () => {
  it('her bulmacanın 3 ipucu, açıklama ve hedefi var', () => {
    for (const p of ALL_PUZZLES) {
      expect(p.hints).toHaveLength(3);
      for (const h of p.hints) expect(h.length).toBeGreaterThanOrEqual(8);
      expect(p.explanation.length).toBeGreaterThan(40);
      expect(p.objective.length).toBeGreaterThan(10);
      expect(p.title.length).toBeGreaterThan(2);
    }
  });
  it('laboratuvarlarda 5 bulmaca vardır ve eşya zinciri tutarlıdır', () => {
    for (const lab of ['math', 'physics', 'biology', 'chemistry'] as const) {
      const ps = puzzlesOfLab(lab);
      expect(ps).toHaveLength(5);
      ps.forEach((p, i) => {
        expect(p.order).toBe(i + 1);
        if (i === 0) expect(p.requiresItem).toBeUndefined();
        else expect(p.requiresItem).toBe(ps[i - 1].grantsItem);
        expect(getItem(p.grantsItem)).toBeDefined();
      });
      expect(ps[4].grantsItem).toBe(`card_${lab}`);
    }
    expect(LAB_PUZZLES).toHaveLength(20);
  });
  it('bulmaca kimlikleri ve ipucu referansları geçerli', () => {
    const ids = new Set(ALL_PUZZLES.map((p) => p.id));
    expect(ids.size).toBe(ALL_PUZZLES.length);
    const clueIds = new Set(ALL_CLUES.map((c) => c.id));
    for (const p of ALL_PUZZLES) for (const c of p.clues) expect(clueIds.has(c)).toBe(true);
    expect(new Set(ALL_ITEMS.map((i) => i.id)).size).toBe(ALL_ITEMS.length);
  });
  it('final kodu 4586', () => {
    expect(FINAL_CODE).toBe('4586');
  });
});

describe('matematik çözümleri', () => {
  const get = <T,>(id: string) => ALL_PUZZLES.find((p) => p.id === id)!.data as T;
  it('köklü kasa şifresi 654', () => {
    expect(simplifyRadical(72)).toEqual({ a: 6, b: 2 });
    // √12 + √27 = 2√3 + 3√3
    const s = simplifyRadical(12).a + simplifyRadical(27).a;
    expect(simplifyRadical(12).b).toBe(3);
    expect(simplifyRadical(27).b).toBe(3);
    expect(s).toBe(5);
    expect(Math.sqrt(2) * Math.sqrt(8)).toBeCloseTo(4, 12);
    expect(get<KeypadData>('m1').code).toBe('654');
  });
  it('sadeleştirme genel doğrulukta', () => {
    for (let n = 1; n <= 200; n++) {
      const { a, b } = simplifyRadical(n);
      expect(a * a * b).toBe(n);
    }
  });
  it('mutlak değer aşamaları doğru kümeleri üretir', () => {
    const d = get<AbsLineData>('m2');
    expect(sameSet(d.stages[0].answer, absEquation(1, 4))).toBe(true);
    expect(d.stages[0].answer.sort((a, b) => a - b)).toEqual([-3, 5]);
    // |x+2| <= 2 tam sayı
    const s2 = intRange(-10, 10).filter((x) => Math.abs(x + 2) <= 2);
    expect(sameSet(d.stages[1].answer, s2)).toBe(true);
    const s3 = intRange(-10, 10).filter((x) => Math.abs(x) > 7 && Math.abs(x) < 9 && x < 0);
    expect(sameSet(d.stages[2].answer, s3)).toBe(true);
  });
  it('Venn bölgeleri', () => {
    const d = get<VennData>('m3');
    const reg = (n: number) => vennRegion(d.a.includes(n), d.b.includes(n));
    const grp = (r: string) => d.universe.filter((n) => reg(n) === r);
    expect(grp('AB')).toEqual([2, 4, 6, 12]);
    expect(grp('A-only')).toEqual([8, 10]);
    expect(grp('B-only')).toEqual([1, 3]);
    expect(grp('outside')).toEqual([5, 7, 9, 11]);
    // A çift sayılar, B 12'nin bölenleri doğrulaması
    expect(d.a).toEqual(d.universe.filter((n) => n % 2 === 0));
    expect(d.b).toEqual(d.universe.filter((n) => 12 % n === 0));
  });
  it('üslü sigortalar', () => {
    const d = get<ExponentsData>('m4');
    const ans = Object.fromEntries(d.fuses.map((f) => [f.id, f.answer]));
    expect(2 ** ans.a * 2 ** 3).toBe(2 ** 7);
    expect((3 ** 2) ** ans.b).toBe(3 ** 6);
    expect(5 ** ans.c / 5 ** 2).toBe(5 ** 4);
    expect(2 ** -ans.d).toBe(1 / 8);
    expect(7 ** ans.e).toBe(1);
    expect((2 ** 3) ** 2 / 2 ** 4).toBe(2 ** ans.f);
  });
  it('fonksiyon terminali', () => {
    const d = get<GraphFnData>('m5');
    const l = lineThrough(d.points[0], d.points[1]);
    expect(l).toEqual({ m: d.target.m, n: d.target.n });
    expect(l.m * d.evalX + l.n).toBe(d.evalAnswer);
    expect(solveLinear(3, -2, 2, 5)).toBe(d.eq.answer);
    expect(3 * (d.eq.answer - 2) + 4).toBe(2 * d.eq.answer + 5);
  });
});
