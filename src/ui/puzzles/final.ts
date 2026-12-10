import { h } from '../dom';
import type { PuzzleUI } from './types';
import { FINAL_CHALLENGES } from '../../content/final';
import { btn, numberField, parseNum } from './widgets';

/** Final protokolleri f1–f4: çok disiplinli, tek rakamlı cevap. */
export const finalUI: PuzzleUI = (root, ctx) => {
  const ch = FINAL_CHALLENGES.find((c) => c.id === ctx.def.id)!;
  const inp = numberField('Rakam', 'final-input');
  const ok = () => {
    const v = parseNum(inp.value);
    if (Number.isNaN(v)) return ctx.info('Bir sayı girin.');
    if (v === ch.digit) return ctx.complete();
    ctx.wrong(`${v} doğru değil. Soruyu adım adım çözün: önce ilgili hesabı yapın, sonra sorulan değeri bulun. Günlük ve laboratuvar notları yardımcı olur.`);
  };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
  root.append(
    h('div', { class: 'final-ch' }, h('div', { class: 'final-subj' }, ch.subjects), h('p', { class: 'pz-prompt big' }, ch.story), h('div', { class: 'asm-q' }, ch.question), inp, h('div', { class: 'row' }, btn('Protokolü Çalıştır', ok, 'btn primary', { 'data-testid': 'final-check' }))),
  );
  inp.focus({ preventScroll: true });
};
