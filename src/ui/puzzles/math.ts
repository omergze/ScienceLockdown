import { h, clear, svg } from '../dom';
import type { PuzzleUI } from './types';
import type { AbsLineData, ExponentsData, GraphFnData, KeypadData, VennData } from '../../content/math';
import { sameSet, vennRegion, type VennRegion } from '../../puzzles/logic/math';
import { btn, numberField, parseNum, stepper } from './widgets';

// ---------------------------------------------------------------- Tuş takımı
export const keypadUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as KeypadData;
  const len = d.code.length;
  let entry = '';
  const display = h('div', { class: 'kp-display', 'data-testid': 'kp-display', 'aria-live': 'polite' });
  const slots = d.digitLabels.map((l) => h('div', { class: 'kp-slot' }, h('span', { class: 'kp-d' }, '·'), h('span', { class: 'kp-l' }, l)));
  const slotRow = h('div', { class: 'kp-slots' }, ...slots);
  const render = () => {
    slots.forEach((s, i) => {
      s.firstElementChild!.textContent = entry[i] ?? '·';
      s.classList.remove('ok', 'bad');
    });
    display.textContent = entry.padEnd(len, '_').split('').join(' ');
  };
  const press = (k: string) => {
    ctx.sfx('click');
    if (k === 'del') entry = entry.slice(0, -1);
    else if (k === 'ok') return submit();
    else if (entry.length < len) entry += k;
    render();
  };
  const submit = () => {
    if (entry.length < len) return ctx.info(`Kod ${len} haneli. Henüz ${len - entry.length} hane eksik.`);
    if (entry === d.code) {
      slots.forEach((s) => s.classList.add('ok'));
      return ctx.complete();
    }
    const okMask = entry.split('').map((c, i) => c === d.code[i]);
    slots.forEach((s, i) => s.classList.add(okMask[i] ? 'ok' : 'bad'));
    const nOk = okMask.filter(Boolean).length;
    const badIdx = okMask.findIndex((o) => !o);
    ctx.wrong(
      nOk === 0
        ? `Hiçbir hane doğru değil. "${d.digitLabels[badIdx]}" notunu tekrar okuyup hesaplayın.`
        : `${nOk} hane doğru (yeşil). ${badIdx + 1}. hane (${d.digitLabels[badIdx]}) yanlış — hesabı yeniden kontrol edin.`,
    );
    entry = '';
    setTimeout(() => { if (!entry) slots.forEach((s) => s.classList.remove('bad')); }, 900);
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
  const pad = h(
    'div',
    { class: 'kp-pad' },
    ...keys.map((k) => h('button', { class: `kp-key ${k === 'ok' ? 'ok' : ''}`, type: 'button', 'data-key': k, 'data-testid': `kp-${k}`, onclick: () => press(k) }, k === 'del' ? '⌫' : k === 'ok' ? '✓' : k)),
  );
  const onKey = (e: KeyboardEvent) => {
    if (/^\d$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('del');
    else if (e.key === 'Enter') press('ok');
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  root.addEventListener('keydown', onKey);
  root.tabIndex = 0;
  root.append(h('div', { class: 'kp' }, h('div', { class: 'kp-title' }, d.panelTitle), slotRow, display, pad));
  render();
  root.focus({ preventScroll: true });
};

// ---------------------------------------------------------------- Mutlak değer lazer geçidi
export const absLineUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as AbsLineData;
  let stage = 0;
  let sel = new Set<number>();
  const wrap = h('div', { class: 'abs' });
  const render = () => {
    clear(wrap);
    const st = d.stages[stage];
    const prog = h('div', { class: 'stage-dots' }, ...d.stages.map((_, i) => h('span', { class: `dot ${i < stage ? 'done' : i === stage ? 'cur' : ''}` })));
    const line = h('div', { class: 'nl', 'data-testid': 'numberline' });
    for (let v = d.min; v <= d.max; v++) {
      const on = sel.has(v);
      line.append(
        h(
          'button',
          {
            class: `nl-pt ${on ? 'on' : ''} ${v === 0 ? 'zero' : ''}`,
            type: 'button',
            'data-x': v,
            'data-testid': `nl-${v}`,
            'aria-pressed': on,
            'aria-label': `Nokta ${v}`,
            onclick: () => {
              ctx.sfx('click');
              if (sel.has(v)) sel.delete(v);
              else sel.add(v);
              render();
            },
          },
          h('span', { class: 'nl-sensor' }),
          h('span', { class: 'nl-n' }, String(v)),
        ),
      );
    }
    wrap.append(
      prog,
      h('div', { class: 'abs-expr' }, st.expr),
      h('p', { class: 'pz-prompt' }, st.prompt),
      line,
      h('div', { class: 'abs-sel' }, `Seçili noktalar: ${[...sel].sort((a, b) => a - b).join(', ') || '—'}`),
      h('div', { class: 'row' }, btn('Seçimi Temizle', () => { sel = new Set(); render(); }, 'btn ghost'), btn('Lazerleri Etkinleştir', check, 'btn primary', { 'data-testid': 'abs-check' })),
    );
  };
  const check = () => {
    const st = d.stages[stage];
    const mine = [...sel];
    if (sameSet(mine, st.answer)) {
      if (stage + 1 < d.stages.length) {
        ctx.info(`Aşama ${stage + 1} tamam! Sıradaki koşula geçin.`, 'ok');
        ctx.sfx('right');
        stage++;
        sel = new Set();
        render();
      } else ctx.complete();
      return;
    }
    const missing = st.answer.filter((a) => !sel.has(a)).length;
    const extra = mine.filter((m) => !st.answer.includes(m)).length;
    const parts = [];
    if (mine.length === 0) parts.push('Hiç sensör yerleştirmediniz.');
    if (missing && mine.length) parts.push(`${missing} çözüm noktası eksik.`);
    if (extra) parts.push(`${extra} sensör çözüm olmayan bir noktada.`);
    ctx.wrong(`${parts.join(' ')} ${st.wrongHint}`);
  };
  root.append(wrap);
  render();
};

// ---------------------------------------------------------------- Venn şeması
export const vennUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as VennData;
  const placed = new Map<number, VennRegion>();
  let selected: number | null = null;
  const regionName: Record<VennRegion, string> = { 'A-only': 'yalnız A', AB: 'A ∩ B', 'B-only': 'yalnız B', outside: 'hiçbiri' };
  const truth = (n: number): VennRegion => vennRegion(d.a.includes(n), d.b.includes(n));
  const wrap = h('div', { class: 'venn' });
  const render = () => {
    clear(wrap);
    const pool = h('div', { class: 'venn-pool', 'data-testid': 'venn-pool' });
    d.universe.filter((n) => !placed.has(n)).forEach((n) => pool.append(chip(n)));
    const reg = (r: VennRegion, cls: string, label: string) => {
      const el = h('div', { class: `venn-reg ${cls} ${selected !== null ? 'armed' : ''}`, 'data-testid': `venn-${r}`, role: 'button', tabindex: 0, 'aria-label': `${label} bölgesi` });
      el.append(h('span', { class: 'venn-lbl' }, label));
      const inner = h('div', { class: 'venn-chips' });
      [...placed.entries()].filter(([, v]) => v === r).forEach(([n]) => inner.append(chip(n)));
      el.append(inner);
      const drop = () => {
        if (selected === null) return;
        placed.set(selected, r);
        ctx.sfx('click');
        selected = null;
        render();
      };
      el.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('.chip')) return;
        drop();
      });
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drop(); } });
      return el;
    };
    const diagram = h(
      'div',
      { class: 'venn-diagram' },
      reg('A-only', 'a', 'Yalnız A'),
      reg('AB', 'ab', 'A ∩ B'),
      reg('B-only', 'b', 'Yalnız B'),
      reg('outside', 'out', 'E (hiçbiri)'),
    );
    wrap.append(
      h('div', { class: 'venn-defs' }, h('div', { class: 'def a' }, d.aLabel), h('div', { class: 'def b' }, d.bLabel)),
      h('p', { class: 'pz-prompt' }, 'Bir sayıya dokunun, sonra yerleştireceğiniz bölgeye dokunun. Yerleştirdiğiniz sayıya dokunarak geri alabilirsiniz.'),
      pool,
      diagram,
      h('div', { class: 'row' }, btn('Kontrol Et', check, 'btn primary', { 'data-testid': 'venn-check' })),
    );
  };
  function chip(n: number): HTMLElement {
    return h(
      'button',
      {
        class: `chip ${selected === n ? 'sel' : ''}`,
        type: 'button',
        'data-n': n,
        'data-testid': `chip-${n}`,
        onclick: (e: Event) => {
          e.stopPropagation();
          ctx.sfx('click');
          if (placed.has(n)) {
            placed.delete(n);
            selected = null;
          } else selected = selected === n ? null : n;
          render();
        },
      },
      String(n),
    );
  }
  const check = () => {
    const un = d.universe.filter((n) => !placed.has(n));
    if (un.length) return ctx.info(`Henüz ${un.length} sayıyı yerleştirmediniz.`);
    const bad = d.universe.filter((n) => placed.get(n) !== truth(n));
    if (!bad.length) return ctx.complete();
    const n = bad[0];
    const inA = d.a.includes(n);
    const inB = d.b.includes(n);
    ctx.wrong(`${bad.length} sayı yanlış bölgede. Örneğin ${n}: A'nın elemanı ${inA ? 'mı? Evet' : 'mı? Hayır'}, B'nin elemanı ${inB ? 'mı? Evet' : 'mı? Hayır'} — bu nedenle "${regionName[truth(n)]}" bölgesine ait.`);
    bad.forEach((b) => placed.delete(b));
    render();
  };
  root.append(wrap);
  render();
};

// ---------------------------------------------------------------- Üslü ifadeler
export const exponentsUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as ExponentsData;
  const vals: Record<string, number> = {};
  const rows = d.fuses.map((f) => {
    vals[f.id] = 1;
    const row = h('div', { class: 'fuse', 'data-testid': `fuse-${f.id}` });
    const st = stepper(1, f.min, f.max, (v) => { vals[f.id] = v; row.classList.remove('ok', 'bad'); }, `Üs ${f.id}`, 1, `fuse-step-${f.id}`);
    row.append(h('div', { class: 'fuse-eq' }, f.before), h('div', { class: 'fuse-var' }, h('b', null, `${f.id} =`), st.el), h('div', { class: 'fuse-rule' }, f.rule));
    return { f, row, st };
  });
  const check = () => {
    let bad = 0;
    let first = '';
    for (const r of rows) {
      const ok = vals[r.f.id] === r.f.answer;
      r.row.classList.toggle('ok', ok);
      r.row.classList.toggle('bad', !ok);
      if (!ok) {
        bad++;
        if (!first) first = `${r.f.id} sigortası: ${r.f.rule.toLowerCase()}.`;
      }
    }
    if (!bad) return ctx.complete();
    ctx.wrong(`${bad} sigorta hâlâ dengelenmedi (kırmızı). ${first}`);
  };
  root.append(h('div', { class: 'fuses' }, h('p', { class: 'pz-prompt' }, ctx.def.objective), ...rows.map((r) => r.row), h('div', { class: 'row' }, btn('Gücü Ver', check, 'btn primary', { 'data-testid': 'exp-check' }))));
};

// ---------------------------------------------------------------- Fonksiyon terminali
export const graphFnUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as GraphFnData;
  let stage = 0;
  let m = 1;
  let n = 0;
  const wrap = h('div', { class: 'gfn' });
  const W = 300;
  const Hh = 300;
  const R = 6;
  const sx = (x: number) => W / 2 + (x * (W / 2 - 14)) / R;
  const sy = (y: number) => Hh / 2 - (y * (Hh / 2 - 14)) / R;
  const graph = svg('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'gfn-svg', role: 'img', 'aria-label': 'Koordinat düzlemi' });
  const redraw = () => {
    clear(graph);
    for (let i = -R; i <= R; i++) {
      graph.append(svg('line', { x1: sx(i), y1: sy(-R), x2: sx(i), y2: sy(R), stroke: i === 0 ? '#8fb3d9' : '#24324a', 'stroke-width': i === 0 ? 1.6 : 1 }));
      graph.append(svg('line', { x1: sx(-R), y1: sy(i), x2: sx(R), y2: sy(i), stroke: i === 0 ? '#8fb3d9' : '#24324a', 'stroke-width': i === 0 ? 1.6 : 1 }));
      if (i !== 0 && i % 2 === 0) {
        const t1 = svg('text', { x: sx(i), y: sy(0) + 12, fill: '#8fa6c4', 'font-size': 9, 'text-anchor': 'middle' }, String(i));
        const t2 = svg('text', { x: sx(0) - 4, y: sy(i) + 3, fill: '#8fa6c4', 'font-size': 9, 'text-anchor': 'end' }, String(i));
        graph.append(t1, t2);
      }
    }
    if (stage >= 0) {
      const x0 = -R;
      const x1 = R;
      graph.append(svg('line', { x1: sx(x0), y1: sy(m * x0 + n), x2: sx(x1), y2: sy(m * x1 + n), stroke: '#4aa8ff', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'data-testid': 'gfn-line' }));
    }
    d.points.forEach(([x, y]) => {
      graph.append(svg('circle', { cx: sx(x), cy: sy(y), r: 5, fill: '#ffb02e', stroke: '#111', 'stroke-width': 1 }));
      graph.append(svg('text', { x: sx(x) + 8, y: sy(y) - 6, fill: '#ffd28a', 'font-size': 10 }, `(${x}, ${y})`));
    });
  };
  const body = h('div', { class: 'gfn-body' });
  const render = () => {
    clear(body);
    redraw();
    const dots = h('div', { class: 'stage-dots' }, ...[0, 1, 2].map((i) => h('span', { class: `dot ${i < stage ? 'done' : i === stage ? 'cur' : ''}` })));
    if (stage === 0) {
      const sm = stepper(m, -6, 6, (v) => { m = v; redraw(); fx.textContent = fxText(); }, 'eğim', 1, 'gfn-m');
      const sn = stepper(n, -6, 6, (v) => { n = v; redraw(); fx.textContent = fxText(); }, 'kesişim', 1, 'gfn-n');
      const fxText = () => `f(x) = ${m}x ${n < 0 ? '−' : '+'} ${Math.abs(n)}`;
      const fx = h('div', { class: 'gfn-fx', 'data-testid': 'gfn-fx' }, fxText());
      body.append(dots, h('p', { class: 'pz-prompt' }, '1) Grafikte işaretli iki noktadan geçen doğrusal fonksiyonu f(x) = mx + n biçiminde kurun. Eğim (m) ve y eksenini kestiği nokta (n) değerlerini ayarlayın.'), h('div', { class: 'gfn-row' }, h('label', null, 'm (eğim)'), sm.el), h('div', { class: 'gfn-row' }, h('label', null, 'n (y kesişimi)'), sn.el), fx, h('div', { class: 'row' }, btn('Doğruyu Onayla', () => {
        if (m === d.target.m && n === d.target.n) { ctx.info('Doğru! Fonksiyon kuruldu: f(x) = 2x − 2.', 'ok'); ctx.sfx('right'); stage = 1; render(); }
        else if (m === d.target.m) ctx.wrong('Eğim doğru. Fakat doğru, y eksenini (0, −2) noktasında kesmeli: n değerini grafikteki işaretli noktadan okuyun.');
        else if (n === d.target.n) ctx.wrong('y eksenini kestiği nokta doğru. Eğimi bulmak için iki noktanın y farkını x farkına bölün: (y₂ − y₁)/(x₂ − x₁).');
        else ctx.wrong('Doğru işaretli iki noktadan geçmiyor. Önce (0, −2) noktasından n\'yi, sonra eğimi (y farkı / x farkı) bulun.');
      }, 'btn primary', { 'data-testid': 'gfn-check0' })));
    } else if (stage === 1) {
      const inp = numberField('f(5) = ?', 'gfn-eval');
      body.append(dots, h('p', { class: 'pz-prompt' }, `2) Kurduğunuz fonksiyonda f(${d.evalX}) değerini hesaplayın.`), inp, h('div', { class: 'row' }, btn('Onayla', () => {
        const v = parseNum(inp.value);
        if (Number.isNaN(v)) return ctx.info('Lütfen bir sayı girin.');
        if (v === d.evalAnswer) { ctx.info('Doğru! f(5) = 8.', 'ok'); ctx.sfx('right'); stage = 2; render(); }
        else ctx.wrong(`f(x) = 2x − 2 fonksiyonunda x yerine ${d.evalX} yazın: 2·${d.evalX} − 2.`);
      }, 'btn primary', { 'data-testid': 'gfn-check1' })));
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') (body.querySelector('[data-testid=gfn-check1]') as HTMLElement).click(); });
    } else {
      const inp = numberField('x = ?', 'gfn-eq');
      body.append(dots, h('p', { class: 'pz-prompt' }, '3) Çıkış kilidini açmak için denklemi çözün:'), h('div', { class: 'abs-expr' }, d.eq.text), inp, h('div', { class: 'row' }, btn('Kilidi Aç', () => {
        const v = parseNum(inp.value);
        if (Number.isNaN(v)) return ctx.info('Lütfen bir sayı girin.');
        if (v === d.eq.answer) ctx.complete();
        else ctx.wrong(`Parantezi açın (${d.eq.steps}), sonra x'li terimleri bir tarafa, sayıları diğer tarafa toplayın.`);
      }, 'btn primary', { 'data-testid': 'gfn-check2' })));
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') (body.querySelector('[data-testid=gfn-check2]') as HTMLElement).click(); });
    }
  };
  wrap.append(h('div', { class: 'gfn-graph' }, graph), body);
  root.append(wrap);
  render();
};
