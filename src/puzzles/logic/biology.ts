/** Makromolekül montajı: monomerler ve olası bağ noktaları (kenarlar). */
export interface AssemblyStage {
  id: string;
  title: string;
  monomer: string;
  unitNames: string[];
  edges: [number, number][];
  /** başlangıçta bağlı kenarlar */
  startBonded: number[];
  startWater: number;
  goal: 'bond-all' | 'break-all';
}

export interface AssemblyState {
  bonded: Set<number>;
  water: number;
}

export function initialAssembly(st: AssemblyStage): AssemblyState {
  return { bonded: new Set(st.startBonded), water: st.startWater };
}

/** Kenarı değiştirir: bağlıysa hidroliz (su harcar), değilse dehidrasyon (su açığa çıkar). */
export function toggleEdge(state: AssemblyState, edge: number): { ok: boolean; reason?: string; kind?: 'dehydration' | 'hydrolysis' } {
  if (state.bonded.has(edge)) {
    if (state.water < 1) return { ok: false, reason: 'Hidroliz için su molekülü gerekir; depoda su yok.' };
    state.bonded.delete(edge);
    state.water -= 1;
    return { ok: true, kind: 'hydrolysis' };
  }
  state.bonded.add(edge);
  state.water += 1;
  return { ok: true, kind: 'dehydration' };
}

export function assemblyDone(st: AssemblyStage, state: AssemblyState): boolean {
  return st.goal === 'bond-all' ? st.edges.every((_, i) => state.bonded.has(i)) : state.bonded.size === 0;
}
