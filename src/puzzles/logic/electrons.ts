import { elementByZ } from './elements';

/** Aufbau sırası (Z ≤ 36 için yeterli). */
export const SUBSHELL_ORDER = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p'] as const;
export type Subshell = (typeof SUBSHELL_ORDER)[number];

export const SUBSHELL_BOXES: Record<Subshell, number> = { '1s': 1, '2s': 1, '2p': 3, '3s': 1, '3p': 3, '4s': 1, '3d': 5, '4p': 3 };
export const SUBSHELL_CAP: Record<Subshell, number> = { '1s': 2, '2s': 2, '2p': 6, '3s': 2, '3p': 6, '4s': 2, '3d': 10, '4p': 6 };

export type Config = Partial<Record<Subshell, number>>;

/** Temel hâl elektron dizilimi (Aufbau; Z ≤ 20 için istisna yok). */
export function groundStateConfig(electrons: number): Config {
  const cfg: Config = {};
  let left = electrons;
  for (const s of SUBSHELL_ORDER) {
    if (left <= 0) break;
    const n = Math.min(left, SUBSHELL_CAP[s]);
    cfg[s] = n;
    left -= n;
  }
  return cfg;
}

export function configToString(cfg: Config): string {
  const sup = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const toSup = (n: number) => String(n).split('').map((d) => sup[Number(d)]).join('');
  return SUBSHELL_ORDER.filter((s) => (cfg[s] ?? 0) > 0).map((s) => `${s}${toSup(cfg[s]!)}`).join(' ');
}

/** Katman (K, L, M, N) elektron sayıları: ana kuantum sayısına göre. */
export function shellCounts(cfg: Config): number[] {
  const out = [0, 0, 0, 0];
  for (const s of SUBSHELL_ORDER) {
    const n = Number(s[0]);
    out[n - 1] += cfg[s] ?? 0;
  }
  return out;
}

/** "2,8,7" gibi katman dizilimi dizesi. */
export function shellString(electrons: number): string {
  return shellCounts(groundStateConfig(electrons)).filter((n) => n > 0).join(',');
}

export function configEquals(a: Config, b: Config): boolean {
  return SUBSHELL_ORDER.every((s) => (a[s] ?? 0) === (b[s] ?? 0));
}

export function valenceElectrons(z: number): number {
  const e = elementByZ(z);
  if (e.groupNo === 18) return z === 2 ? 2 : 8;
  if (e.groupNo <= 2) return e.groupNo;
  if (e.groupNo >= 13) return e.groupNo - 10;
  return 2;
}

// ---------- Orbital diyagramı kuralları ----------

export type Spin = 'up' | 'down';
export interface OrbitalState {
  /** subshell -> kutu -> spinler */
  boxes: Record<Subshell, Spin[][]>;
}

export function emptyOrbitals(): OrbitalState {
  const boxes = {} as OrbitalState['boxes'];
  for (const s of SUBSHELL_ORDER) boxes[s] = Array.from({ length: SUBSHELL_BOXES[s] }, () => []);
  return { boxes };
}

export function subshellCount(st: OrbitalState, s: Subshell): number {
  return st.boxes[s].reduce((a, b) => a + b.length, 0);
}

export function totalElectrons(st: OrbitalState): number {
  return SUBSHELL_ORDER.reduce((a, s) => a + subshellCount(st, s), 0);
}

export type Violation = 'pauli' | 'hund' | 'aufbau' | 'hundSpin' | 'full';
export interface PlaceResult {
  ok: boolean;
  violation?: Violation;
}

/** Bir elektronu (spin) verilen kutuya koymayı dener; kuralları kontrol eder. */
export function canPlace(st: OrbitalState, s: Subshell, box: number, spin: Spin): PlaceResult {
  const boxes = st.boxes[s];
  const target = boxes[box];
  if (!target) return { ok: false, violation: 'full' };
  if (target.length >= 2) return { ok: false, violation: 'full' };
  // Aufbau: önceki alt kabuklar dolu olmalı
  const idx = SUBSHELL_ORDER.indexOf(s);
  for (let i = 0; i < idx; i++) {
    const lower = SUBSHELL_ORDER[i];
    if (subshellCount(st, lower) < SUBSHELL_CAP[lower]) return { ok: false, violation: 'aufbau' };
  }
  // Pauli: aynı kutuda aynı spin olamaz
  if (target.includes(spin)) return { ok: false, violation: 'pauli' };
  // Hund: boş kutu varken eşleşme olamaz
  if (target.length === 1) {
    const emptyExists = boxes.some((b) => b.length === 0);
    if (emptyExists) return { ok: false, violation: 'hund' };
  } else {
    // boş kutuya ilk elektron: diğer yarı dolu kutularla aynı spinde olmalı (paralel spin)
    const single = boxes.find((b) => b.length === 1);
    if (single && single[0] !== spin) return { ok: false, violation: 'hundSpin' };
  }
  return { ok: true };
}

export function place(st: OrbitalState, s: Subshell, box: number, spin: Spin): PlaceResult {
  const r = canPlace(st, s, box, spin);
  if (r.ok) st.boxes[s][box].push(spin);
  return r;
}

/** Durumun hedef temel hâl dizilimiyle uyuşup uyuşmadığını kontrol eder. */
export function orbitalMatches(st: OrbitalState, electrons: number): boolean {
  const target = groundStateConfig(electrons);
  return SUBSHELL_ORDER.every((s) => subshellCount(st, s) === (target[s] ?? 0));
}

export const VIOLATION_TEXT: Record<Violation, string> = {
  pauli: 'Pauli dışarlama ilkesi: Aynı orbitalde (kutuda) iki elektronun spini zıt olmalıdır; aynı yönlü iki elektron aynı kutuya konamaz.',
  hund: 'Hund kuralı: Aynı enerjili orbitaller (ör. 2p) önce birer elektronla dolar; boş kutu varken elektron eşleştirilmez.',
  hundSpin: 'Hund kuralı: Aynı alt kabuktaki yalnız elektronların spinleri paralel (aynı yönlü) olmalıdır.',
  aufbau: 'Aufbau ilkesi: Elektronlar enerjisi düşük alt kabuktan yükseğe doğru yerleşir; önceki alt kabuk dolmadan sonrakine geçilemez.',
  full: 'Bu orbital zaten dolu (en fazla 2 elektron).',
};
