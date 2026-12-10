import { h } from '../dom';

export function btn(label: string, onClick: () => void, cls = 'btn', attrs: Record<string, string> = {}): HTMLButtonElement {
  const b = h('button', { class: cls, type: 'button', ...attrs }, label);
  b.addEventListener('click', onClick);
  return b;
}

export interface Stepper {
  el: HTMLElement;
  get(): number;
  set(v: number): void;
}

export function stepper(value: number, min: number, max: number, onChange: (v: number) => void, label = '', step = 1, testid = ''): Stepper {
  let v = value;
  const out = h('output', { class: 'stp-val', 'aria-live': 'polite' }, String(v));
  const dec = h('button', { class: 'stp-btn', type: 'button', 'aria-label': `${label} azalt` }, '−');
  const inc = h('button', { class: 'stp-btn', type: 'button', 'aria-label': `${label} artır` }, '+');
  const sync = () => {
    out.textContent = String(Math.round(v * 100) / 100);
    dec.disabled = v <= min;
    inc.disabled = v >= max;
  };
  const set = (n: number) => {
    v = Math.min(max, Math.max(min, Math.round(n * 100) / 100));
    sync();
    onChange(v);
  };
  dec.addEventListener('click', () => set(v - step));
  inc.addEventListener('click', () => set(v + step));
  sync();
  const el = h('div', { class: 'stepper', 'data-testid': testid || null }, dec, out, inc);
  return { el, get: () => v, set: (n) => { v = Math.min(max, Math.max(min, n)); sync(); } };
}

export function numberField(placeholder: string, testid = ''): HTMLInputElement {
  return h('input', { class: 'num-field', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder, 'data-testid': testid || null });
}

/** Virgüllü/noktalı sayıyı sayıya çevirir; geçersizse NaN. */
export function parseNum(s: string): number {
  const t = s.trim().replace(',', '.').replace('−', '-');
  if (t === '' || !/^-?\d*\.?\d+$/.test(t)) return NaN;
  return Number(t);
}

export function shuffle<T>(arr: T[], seed = 1): T[] {
  const a = arr.slice();
  let s = seed * 9301 + 49297;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
