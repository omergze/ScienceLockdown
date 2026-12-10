/** Matematik bulmacaları için saf (UI'dan bağımsız) hesaplamalar. */

/** √n ifadesini a√b biçiminde yazar (b karesiz). */
export function simplifyRadical(n: number): { a: number; b: number } {
  let a = 1;
  let b = n;
  for (let k = Math.floor(Math.sqrt(n)); k >= 2; k--) {
    if (b % (k * k) === 0) {
      a *= k;
      b /= k * k;
      break;
    }
  }
  return { a, b };
}

/** |x − a| = r denkleminin çözüm kümesi. */
export function absEquation(a: number, r: number): number[] {
  if (r < 0) return [];
  return r === 0 ? [a] : [a - r, a + r];
}

export function intRange(lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let i = lo; i <= hi; i++) out.push(i);
  return out;
}

export function sameSet(a: number[], b: number[]): boolean {
  const sa = new Set(a);
  const sb = new Set(b);
  if (sa.size !== sb.size) return false;
  for (const x of sa) if (!sb.has(x)) return false;
  return true;
}

export function sameStringSet(a: string[], b: string[]): boolean {
  const sa = new Set(a);
  const sb = new Set(b);
  if (sa.size !== sb.size) return false;
  for (const x of sa) if (!sb.has(x)) return false;
  return true;
}

// ---- Kümeler ----
export type VennRegion = 'A-only' | 'AB' | 'B-only' | 'outside';

export function vennRegion(inA: boolean, inB: boolean): VennRegion {
  if (inA && inB) return 'AB';
  if (inA) return 'A-only';
  if (inB) return 'B-only';
  return 'outside';
}

// ---- Üslü ifadeler ----
export function pow(base: number, exp: number): number {
  return Math.pow(base, exp);
}

// ---- Doğrusal fonksiyon ----
export interface Line {
  m: number;
  n: number;
}
export function lineThrough(p: [number, number], q: [number, number]): Line {
  const m = (q[1] - p[1]) / (q[0] - p[0]);
  return { m, n: p[1] - m * p[0] };
}
export function lineEval(l: Line, x: number): number {
  return l.m * x + l.n;
}
export function linesEqual(a: Line, b: Line): boolean {
  return Math.abs(a.m - b.m) < 1e-9 && Math.abs(a.n - b.n) < 1e-9;
}
/** ax + b = c x + d çözümü. */
export function solveLinear(a: number, b: number, c: number, d: number): number {
  return (d - b) / (a - c);
}
