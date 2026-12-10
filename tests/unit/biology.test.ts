import { describe, expect, it } from 'vitest';
import { ALL_PUZZLES } from '../../src/content';
import type { AssemblerData, SequenceData, SpecimenData, SortRoundsData } from '../../src/content/biology';
import { assemblyDone, initialAssembly, toggleEdge } from '../../src/puzzles/logic/biology';

const get = <T,>(id: string) => ALL_PUZZLES.find((p) => p.id === id)!.data as T;

describe('biyoloji', () => {
  it('araştırma basamakları 7 adım ve benzersiz', () => {
    const d = get<SequenceData>('b1');
    expect(d.steps).toHaveLength(7);
    expect(new Set(d.steps.map((s) => s.id)).size).toBe(7);
  });
  it('numune sınıflandırması tutarlı', () => {
    const d = get<SpecimenData>('b2');
    for (const s of d.samples) {
      const cell = s.results.cell.pass;
      const meta = s.results.meta.pass;
      const repro = s.results.repro.pass;
      expect(s.alive).toBe(cell && meta && repro);
      for (const t of d.tests) expect(s.results[t.id]).toBeDefined();
    }
    expect(d.samples.filter((s) => s.alive)).toHaveLength(3);
  });
  it('su-mineral turları: her kova en az bir öğe içerir', () => {
    const d = get<SortRoundsData>('b3');
    expect(d.rounds).toHaveLength(3);
    for (const r of d.rounds) {
      for (const b of r.buckets) expect(r.items.some((i) => i.bucket === b.id)).toBe(true);
      for (const i of r.items) expect(r.buckets.some((b) => b.id === i.bucket)).toBe(true);
    }
  });
  it('montaj: n monomer → n−1 bağ → n−1 su; hidroliz su harcar', () => {
    const d = get<AssemblerData>('b4');
    for (const st of d.stages) {
      const state = initialAssembly(st);
      if (st.goal === 'bond-all') {
        st.edges.forEach((_, i) => expect(toggleEdge(state, i).kind).toBe('dehydration'));
        expect(state.water).toBe(st.edges.length);
        expect(assemblyDone(st, state)).toBe(true);
        expect(st.waterAnswer).toBe(st.edges.length);
      } else {
        st.edges.forEach((_, i) => expect(toggleEdge(state, i).kind).toBe('hydrolysis'));
        expect(state.water).toBe(0);
        expect(assemblyDone(st, state)).toBe(true);
        expect(st.waterAnswer).toBe(st.edges.length);
      }
    }
    // zincirin n−1 bağı var
    expect(d.stages[0].unitNames.length - 1).toBe(d.stages[0].edges.length);
  });
  it('hidroliz: su yokken bağ kırılamaz', () => {
    const st = (get<AssemblerData>('b4')).stages[2];
    const state = initialAssembly(st);
    state.water = 0;
    expect(toggleEdge(state, 0).ok).toBe(false);
  });
});
