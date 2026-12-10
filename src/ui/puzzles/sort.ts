import { h, clear, append } from '../dom';
import type { PuzzleUI } from './types';
import type { SortData, SortItem } from '../../content/physics';
import type { SortRoundsData } from '../../content/biology';
import { btn, shuffle } from './widgets';

/** Kartları kovalara ayırma bulmacası (tek tur veya çok turlu). */
export const sortUI: PuzzleUI = (root, ctx) => {
  const raw = ctx.def.data as SortData | SortRoundsData;
  const rounds: (SortData & { title?: string })[] = 'rounds' in raw ? raw.rounds : [raw];
  let round = 0;
  const wrap = h('div', { class: 'sort' });
  let placed = new Map<string, string>();
  let selected: string | null = null;
  const render = () => {
    clear(wrap);
    const r = rounds[round];
    const pool = h('div', { class: 'sort-pool', 'data-testid': 'sort-pool' });
    const items = shuffle(r.items, round + 3);
    items.filter((i) => !placed.has(i.id)).forEach((i) => pool.append(card(i)));
    const buckets = h('div', { class: 'sort-buckets' });
    r.buckets.forEach((b, bi) => {
      const el = h('div', { class: `sort-bucket b${bi} ${selected ? 'armed' : ''}`, 'data-testid': `bucket-${b.id}`, role: 'button', tabindex: 0, 'aria-label': `${b.label} kutusu` });
      el.append(h('div', { class: 'sb-head' }, h('b', null, b.label), h('small', null, b.desc)));
      const inner = h('div', { class: 'sb-items' });
      r.items.filter((i) => placed.get(i.id) === b.id).forEach((i) => inner.append(card(i)));
      el.append(inner);
      const drop = () => {
        if (!selected) return;
        placed.set(selected, b.id);
        ctx.sfx('click');
        selected = null;
        render();
      };
      el.addEventListener('click', (e) => {
        // Kart seçiliyken kutunun içindeki bir karta dokunmak da kutuya bırakır
        if (!selected && (e.target as HTMLElement).closest('.card')) return;
        drop();
      });
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drop(); } });
      buckets.append(el);
    });
    const dots = rounds.length > 1 ? h('div', { class: 'stage-dots' }, ...rounds.map((_, i) => h('span', { class: `dot ${i < round ? 'done' : i === round ? 'cur' : ''}` }))) : null;
    append(wrap, [
      dots,
      r.title ? h('h4', { class: 'pz-sub' }, r.title) : null,
      h('p', { class: 'pz-prompt' }, `${r.prompt} Bir karta dokunun, sonra kutuya dokunun. Yerleştirdiğiniz karta dokunarak geri alabilirsiniz.`),
      pool,
      buckets,
      h('div', { class: 'row' }, btn('Kontrol Et', check, 'btn primary', { 'data-testid': 'sort-check' })),
    ]);
  };
  function card(i: SortItem): HTMLElement {
    return h(
      'button',
      {
        class: `card ${selected === i.id ? 'sel' : ''}`,
        type: 'button',
        'data-id': i.id,
        'data-testid': `card-${i.id}`,
        onclick: (e: Event) => {
          if (placed.has(i.id) && selected) return; // olay kutuya yükselir ve seçili kartı bırakır
          e.stopPropagation();
          ctx.sfx('click');
          if (placed.has(i.id)) {
            placed.delete(i.id);
            selected = null;
          } else selected = selected === i.id ? null : i.id;
          render();
        },
      },
      i.label,
    );
  }
  const check = () => {
    const r = rounds[round];
    const left = r.items.filter((i) => !placed.has(i.id));
    if (left.length) return ctx.info(`Henüz ${left.length} kartı yerleştirmediniz.`);
    const bad = r.items.filter((i) => placed.get(i.id) !== i.bucket);
    if (!bad.length) {
      if (round + 1 < rounds.length) {
        ctx.info(`${r.title ?? 'Tur'} tamamlandı! Sıradaki tura geçin.`, 'ok');
        ctx.sfx('right');
        round++;
        placed = new Map();
        selected = null;
        render();
      } else ctx.complete();
      return;
    }
    ctx.wrong(`${bad.length} kart yanlış kutuda. Örneğin "${bad[0].label}": ${bad[0].why}`);
    bad.forEach((b) => placed.delete(b.id));
    render();
  };
  root.append(wrap);
  render();
};
