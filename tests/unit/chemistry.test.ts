import { describe, expect, it } from 'vitest';
import { ELEMENTS, elementBySymbol, elementByZ } from '../../src/puzzles/logic/elements';
import { canPlace, configToString, emptyOrbitals, groundStateConfig, orbitalMatches, place, shellString, totalElectrons, valenceElectrons, shellCounts } from '../../src/puzzles/logic/electrons';
import { ALL_PUZZLES } from '../../src/content';
import type { AtomBuilderData, IdentifyData, PeriodicQuizData } from '../../src/content/chemistry';

const get = <T,>(id: string) => ALL_PUZZLES.find((p) => p.id === id)!.data as T;

describe('elementler', () => {
  it('36 element, atom numaraları sıralı', () => {
    expect(ELEMENTS).toHaveLength(36);
    ELEMENTS.forEach((e, i) => expect(e.z).toBe(i + 1));
  });
  it('grup/periyot doğruluğu', () => {
    expect(elementBySymbol('Cl')).toMatchObject({ group: '7A', period: 3, z: 17 });
    expect(elementBySymbol('K')).toMatchObject({ group: '1A', period: 4 });
    expect(elementBySymbol('Mg')).toMatchObject({ group: '2A', period: 3 });
    expect(elementBySymbol('N')).toMatchObject({ group: '5A', period: 2 });
    expect(elementBySymbol('He').group).toBe('8A');
    expect(elementBySymbol('Fe').group).toBe('8B');
    expect(elementBySymbol('Ne').z).toBe(10);
  });
  it('periyot başına eleman sayısı', () => {
    expect(ELEMENTS.filter((e) => e.period === 1)).toHaveLength(2);
    expect(ELEMENTS.filter((e) => e.period === 2)).toHaveLength(8);
    expect(ELEMENTS.filter((e) => e.period === 3)).toHaveLength(8);
    expect(ELEMENTS.filter((e) => e.period === 4)).toHaveLength(18);
  });
});

describe('elektron dizilimi', () => {
  it('klasik örnekler', () => {
    expect(configToString(groundStateConfig(8))).toBe('1s² 2s² 2p⁴');
    expect(configToString(groundStateConfig(17))).toBe('1s² 2s² 2p⁶ 3s² 3p⁵');
    expect(configToString(groundStateConfig(19))).toBe('1s² 2s² 2p⁶ 3s² 3p⁶ 4s¹');
    expect(configToString(groundStateConfig(18))).toBe('1s² 2s² 2p⁶ 3s² 3p⁶');
    expect(shellString(17)).toBe('2,8,7');
    expect(shellString(12)).toBe('2,8,2');
    expect(shellString(19)).toBe('2,8,8,1');
    expect(shellCounts(groundStateConfig(20))).toEqual([2, 8, 8, 2]);
  });
  it('değerlik elektronları', () => {
    expect(valenceElectrons(17)).toBe(7);
    expect(valenceElectrons(10)).toBe(8);
    expect(valenceElectrons(2)).toBe(2);
    expect(valenceElectrons(11)).toBe(1);
  });
});

describe('orbital kuralları', () => {
  it('Pauli: aynı spin aynı kutuya konamaz', () => {
    const st = emptyOrbitals();
    expect(place(st, '1s', 0, 'up').ok).toBe(true);
    expect(place(st, '1s', 0, 'up')).toEqual({ ok: false, violation: 'pauli' });
    expect(place(st, '1s', 0, 'down').ok).toBe(true);
    expect(place(st, '1s', 0, 'down')).toEqual({ ok: false, violation: 'full' });
  });
  it('Aufbau: 1s dolmadan 2s yasak', () => {
    const st = emptyOrbitals();
    place(st, '1s', 0, 'up');
    expect(canPlace(st, '2s', 0, 'up')).toEqual({ ok: false, violation: 'aufbau' });
  });
  it('Hund: boş kutu varken eşleşme yasak; spinler paralel', () => {
    const st = emptyOrbitals();
    for (const [s, sp] of [['1s', 'up'], ['1s', 'down'], ['2s', 'up'], ['2s', 'down']] as const) place(st, s, 0, sp);
    expect(place(st, '2p', 0, 'up').ok).toBe(true);
    expect(canPlace(st, '2p', 0, 'down')).toEqual({ ok: false, violation: 'hund' });
    expect(canPlace(st, '2p', 1, 'down')).toEqual({ ok: false, violation: 'hundSpin' });
    expect(place(st, '2p', 1, 'up').ok).toBe(true);
    expect(place(st, '2p', 2, 'up').ok).toBe(true);
    expect(canPlace(st, '2p', 0, 'down').ok).toBe(true);
  });
  it('azot ve oksijen kurallara uygun yerleştirilebilir', () => {
    const fill = (n: number) => {
      const st = emptyOrbitals();
      const seq: [string, number, 'up' | 'down'][] = [['1s', 0, 'up'], ['1s', 0, 'down'], ['2s', 0, 'up'], ['2s', 0, 'down'], ['2p', 0, 'up'], ['2p', 1, 'up'], ['2p', 2, 'up'], ['2p', 0, 'down'], ['2p', 1, 'down'], ['2p', 2, 'down']];
      for (let i = 0; i < n; i++) expect(place(st, seq[i][0] as '1s', seq[i][1], seq[i][2]).ok).toBe(true);
      return st;
    };
    expect(orbitalMatches(fill(7), 7)).toBe(true);
    expect(totalElectrons(fill(8))).toBe(8);
    expect(orbitalMatches(fill(8), 8)).toBe(true);
    expect(orbitalMatches(fill(8), 7)).toBe(false);
  });
});

describe('kimya bulmaca verileri', () => {
  it('atom yapım hedefleri', () => {
    const d = get<AtomBuilderData>('c1');
    const want = d.targets.map((t) => {
      const z = elementBySymbol(t.symbol).z;
      return [z, t.mass - z, z - t.charge];
    });
    expect(want).toEqual([[6, 6, 6], [11, 12, 10], [17, 18, 18], [13, 14, 10]]);
  });
  it('periyodik tablo bilmeceleri', () => {
    const d = get<PeriodicQuizData>('c4');
    const f = (s: string) => elementBySymbol(s);
    expect(f(d.riddles[0].answer)).toMatchObject({ period: 3, group: '7A' });
    expect(shellString(f(d.riddles[1].answer).z)).toBe('2,8,2');
    expect(f(d.riddles[2].answer)).toMatchObject({ period: 1, category: 'soygaz' });
    expect(f(d.riddles[3].answer).z).toBe(7);
    expect(f(d.riddles[4].answer)).toMatchObject({ period: 4, group: '1A' });
  });
  it('madde tanıma örnekleri', () => {
    const d = get<IdentifyData>('c5');
    expect(shellString(elementBySymbol('Cl').z)).toBe('2,8,7');
    expect(shellString(elementBySymbol('Na').z)).toBe('2,8,1');
    expect(elementBySymbol('He').z).toBe(2);
    expect(elementByZ(10 + 2).symbol).toBe('Mg');
    expect(d.samples.map((s) => s.answer)).toEqual(['Cl', 'Na', 'He', 'Mg']);
  });
});
