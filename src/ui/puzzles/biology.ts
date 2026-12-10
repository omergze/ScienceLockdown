import { h, clear, svg, append } from '../dom';
import type { PuzzleUI } from './types';
import type { AssemblerData, MicroscopeData, SequenceData, SpecimenData } from '../../content/biology';
import { assemblyDone, initialAssembly, toggleEdge } from '../../puzzles/logic/biology';
import { btn, numberField, parseNum, shuffle } from './widgets';

// ---------------------------------------------------------------- Sıralama
export const sequenceUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as SequenceData;
  let order = shuffle(d.steps, 11);
  if (order.every((s, i) => s.id === d.steps[i].id)) order = order.reverse();
  const list = h('ol', { class: 'seq', 'data-testid': 'seq-list' });
  const render = () => {
    clear(list);
    order.forEach((s, i) => {
      list.append(
        h(
          'li',
          { class: 'seq-item', 'data-id': s.id, 'data-testid': `seq-${s.id}` },
          h('span', { class: 'seq-n' }, String(i + 1)),
          h('span', { class: 'seq-t' }, s.text),
          h('span', { class: 'seq-btns' }, h('button', { class: 'stp-btn', type: 'button', 'aria-label': 'Yukarı taşı', disabled: i === 0, 'data-testid': `up-${s.id}`, onclick: () => move(i, -1) }, '▲'), h('button', { class: 'stp-btn', type: 'button', 'aria-label': 'Aşağı taşı', disabled: i === order.length - 1, 'data-testid': `down-${s.id}`, onclick: () => move(i, 1) }, '▼')),
        ),
      );
    });
  };
  const move = (i: number, dir: number) => {
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    ctx.sfx('click');
    render();
  };
  const check = () => {
    const wrongIdx = order.findIndex((s, i) => s.id !== d.steps[i].id);
    if (wrongIdx < 0) return ctx.complete();
    const correctN = order.filter((s, i) => s.id === d.steps[i].id).length;
    const expect = d.steps[wrongIdx];
    ctx.wrong(`${correctN} / ${order.length} kart doğru yerde. ${wrongIdx + 1}. sıra yanlış: burada olması gereken adım — "${expect.why}"`);
    list.querySelectorAll('.seq-item').forEach((el, i) => el.classList.toggle('ok', order[i].id === d.steps[i].id));
  };
  root.append(h('div', { class: 'sequence' }, h('p', { class: 'pz-prompt' }, d.scenario), list, h('div', { class: 'row' }, btn('Sıralamayı Kontrol Et', check, 'btn primary', { 'data-testid': 'seq-check' }))));
  render();
};

// ---------------------------------------------------------------- Numune analizörü
export const specimenUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as SpecimenData;
  const tested = new Map<string, Set<string>>();
  const verdict = new Map<string, boolean>();
  let cur = d.samples[0].id;
  const wrap = h('div', { class: 'spec' });
  const render = () => {
    clear(wrap);
    const s = d.samples.find((x) => x.id === cur)!;
    const ts = tested.get(s.id) ?? new Set<string>();
    const tabs = h('div', { class: 'spec-tabs' }, ...d.samples.map((x) => h('button', { class: `spec-tab ${x.id === cur ? 'cur' : ''} ${verdict.has(x.id) ? 'done' : ''}`, type: 'button', 'data-testid': `sp-${x.id}`, onclick: () => { cur = x.id; render(); } }, x.name, verdict.has(x.id) ? ' ✓' : '')));
    const results = h('div', { class: 'spec-results' });
    d.tests.forEach((t) => {
      const done = ts.has(t.id);
      const r = s.results[t.id];
      results.append(
        h('div', { class: `spec-test ${done ? (r.pass ? 'pass' : 'fail') : ''}` }, h('button', { class: 'btn small', type: 'button', disabled: done || verdict.has(s.id), 'data-testid': `test-${s.id}-${t.id}`, onclick: () => { ts.add(t.id); tested.set(s.id, ts); ctx.sfx('click'); render(); } }, done ? t.label : `Test: ${t.label}`), done ? h('span', { class: 'spec-note' }, `${r.pass ? '✔' : '✘'} ${r.note}`) : h('span', { class: 'spec-note dim' }, 'Henüz test edilmedi')),
      );
    });
    const canJudge = ts.size >= d.minTests && !verdict.has(s.id);
    const judge = (alive: boolean) => {
      if (alive === s.alive) {
        verdict.set(s.id, alive);
        ctx.sfx('right');
        ctx.info(`✓ ${s.name}: ${s.why}`, 'ok');
        if (verdict.size === d.samples.length) return ctx.complete();
        const next = d.samples.find((x) => !verdict.has(x.id));
        if (next) cur = next.id;
        render();
      } else ctx.wrong(`${s.name} için karar yanlış. Test sonuçlarını birlikte değerlendirin: canlıda özellikler birlikte ve hücresel temelde görülür. ${s.alive ? 'Bir özelliğin eksik görünmesi yanıltabilir; sonuçları yeniden okuyun.' : 'Tek bir özelliğin benzer görünmesi canlı olduğu anlamına gelmez; hücresel yapı ve metabolizmaya bakın.'}`);
    };
    append(wrap, [
      h('p', { class: 'pz-prompt' }, `Her numunede en az ${d.minTests} test çalıştırın, sonuçlara bakarak karar verin. (${verdict.size}/${d.samples.length} sınıflandırıldı)`),
      tabs,
      h('div', { class: 'spec-card' }, h('h4', null, s.name), h('p', null, s.desc), results),
      verdict.has(s.id)
        ? h('div', { class: 'spec-final' }, `Karar: ${verdict.get(s.id) ? 'CANLI' : 'CANSIZ'}`)
        : h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', disabled: !canJudge, 'data-testid': `alive-${s.id}`, onclick: () => judge(true) }, 'CANLI'), h('button', { class: 'btn danger', type: 'button', disabled: !canJudge, 'data-testid': `dead-${s.id}`, onclick: () => judge(false) }, 'CANSIZ'), canJudge ? null : h('small', { class: 'dim' }, `Önce en az ${d.minTests} test çalıştırın (${ts.size}/${d.minTests}).`)),
    ]);
  };
  root.append(wrap);
  render();
};

// ---------------------------------------------------------------- Makromolekül montajı
export const assemblerUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as AssemblerData;
  let stage = 0;
  let st = initialAssembly(d.stages[0]);
  let phase: 'build' | 'ask' = 'build';
  const wrap = h('div', { class: 'asm' });
  const layout = (sdef: (typeof d.stages)[number]) => {
    const n = sdef.unitNames.length;
    const star = sdef.edges.every(([a]) => a === 0) && n > 2;
    const pos: { x: number; y: number }[] = [];
    if (star) {
      pos.push({ x: 60, y: 110 });
      for (let i = 1; i < n; i++) pos.push({ x: 240, y: 40 + (i - 1) * 70 });
    } else for (let i = 0; i < n; i++) pos.push({ x: 40 + (i * 260) / Math.max(1, n - 1), y: 110 });
    return pos;
  };
  const render = () => {
    clear(wrap);
    const sdef = d.stages[stage];
    const dots = h('div', { class: 'stage-dots' }, ...d.stages.map((_, i) => h('span', { class: `dot ${i < stage ? 'done' : i === stage ? 'cur' : ''}` })));
    const pos = layout(sdef);
    const canvas = svg('svg', { viewBox: '0 0 300 220', class: 'asm-svg', role: 'group', 'aria-label': 'Monomer zinciri' });
    sdef.edges.forEach(([a, b], i) => {
      const bonded = st.bonded.has(i);
      const pa = pos[a];
      const pb = pos[b];
      canvas.append(svg('line', { x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y, stroke: bonded ? '#4ad66d' : '#3a4a66', 'stroke-width': bonded ? 6 : 2, 'stroke-dasharray': bonded ? '' : '4 4' }));
    });
    pos.forEach((p, i) => {
      const g = svg('g', {});
      g.append(svg('circle', { cx: p.x, cy: p.y, r: 17, fill: '#1f6f3a', stroke: '#7be39a', 'stroke-width': 2 }), svg('text', { x: p.x, y: p.y + 4, fill: '#eafff0', 'font-size': 9, 'text-anchor': 'middle' }, sdef.unitNames[i].slice(0, 4)));
      canvas.append(g);
    });
    sdef.edges.forEach(([a, b], i) => {
      const bonded = st.bonded.has(i);
      const mx = (pos[a].x + pos[b].x) / 2;
      const my = (pos[a].y + pos[b].y) / 2;
      const hit = svg('circle', { cx: mx, cy: my, r: 11, fill: bonded ? '#4ad66d' : '#ffb02e', stroke: '#111', 'stroke-width': 1.5, class: 'asm-bond', tabindex: 0, role: 'button', 'aria-label': bonded ? `Bağ ${i + 1}: kır (hidroliz)` : `Bağ ${i + 1}: kur (dehidrasyon)`, 'data-testid': `bond-${i}` });
      const act = () => {
        if (phase !== 'build') return;
        const r = toggleEdge(st, i);
        if (!r.ok) return ctx.info(r.reason ?? 'Bu işlem yapılamaz.');
        ctx.sfx('click');
        ctx.info(r.kind === 'dehydration' ? '💧 Dehidrasyon sentezi: bağ kuruldu, 1 su açığa çıktı.' : '💧 Hidroliz: bağ kırıldı, 1 su harcandı.', 'ok');
        render();
      };
      hit.addEventListener('click', act);
      hit.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') { e.preventDefault(); act(); } });
      canvas.append(hit, svg('text', { x: mx, y: my + 3, 'text-anchor': 'middle', 'font-size': 9, fill: '#111', 'pointer-events': 'none' }, bonded ? '✕' : '+'));
    });
    const done = assemblyDone(sdef, st);
    const tank = h('div', { class: 'asm-tank', 'data-testid': 'asm-water' }, '💧 Su deposu: ', h('b', null, String(st.water)), ` · Bağlı: ${st.bonded.size}/${sdef.edges.length}`);
    append(wrap, [
      dots,
      h('h4', { class: 'pz-sub' }, sdef.title),
      h('p', { class: 'pz-prompt' }, sdef.intro + ' Sarı noktaya dokunmak bağ kurar (dehidrasyon, su açığa çıkar); yeşil noktaya dokunmak bağı kırar (hidroliz, su harcanır).'),
      canvas,
      tank,
    ]);
    if (done && phase === 'build') {
      phase = 'ask';
    }
    if (phase === 'ask') {
      const inp = numberField('Cevap', 'asm-answer');
      const ok = () => {
        const v = parseNum(inp.value);
        if (Number.isNaN(v)) return ctx.info('Bir sayı girin.');
        if (v === sdef.waterAnswer) {
          ctx.info(`✓ ${sdef.note}`, 'ok');
          ctx.sfx('right');
          if (stage + 1 < d.stages.length) {
            stage++;
            st = initialAssembly(d.stages[stage]);
            phase = 'build';
            render();
          } else ctx.complete();
        } else ctx.wrong(`${sdef.waterQuestion} Hatırlatma: n monomerli doğrusal zincirde n − 1 bağ kurulur ve her bağ için bir su molekülü açığa çıkar (hidrolizde harcanır).`);
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
      append(wrap, [h('div', { class: 'asm-q' }, h('b', null, 'Görev tamam! '), sdef.waterQuestion), inp, h('div', { class: 'row' }, btn('Cevabı Onayla', ok, 'btn primary', { 'data-testid': 'asm-check' }))]);
    }
  };
  root.append(wrap);
  render();
};

// ---------------------------------------------------------------- Mikroskop
const MAGS = [40, 100, 400, 1000];
const FOCUS_TARGET: Record<string, number> = { onion: 35, cheek: 70, bacteria: 55 };

export const microscopeUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as MicroscopeData;
  let slide = 0;
  let mag = 40;
  let focus = 0;
  let found = new Set<string>();
  let phase: 'view' | 'verdict' | 'calc' = 'view';
  const wrap = h('div', { class: 'micro' });
  const zoom = (m: number) => (m === 40 ? 0.7 : m === 100 ? 1 : m === 400 ? 1.7 : 2.4);
  const blurOf = () => Math.abs(focus - FOCUS_TARGET[d.slides[slide].id]) * 0.32;
  const sharp = () => blurOf() <= 1.6;
  const buildScene = (id: string, m: number): SVGSVGElement => {
    const sv = svg('svg', { viewBox: '0 0 300 200', class: 'micro-svg' });
    const feat = (fid: string): boolean => found.has(fid);
    const hot = (fid: string, el: SVGElement) => {
      el.classList.add('hot');
      el.setAttribute('data-testid', `hot-${fid}`);
      el.setAttribute('tabindex', '0');
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', d.slides[slide].features.find((f) => f.id === fid)?.label ?? fid);
      if (feat(fid)) el.classList.add('found');
      const act = () => pick(fid);
      el.addEventListener('click', act);
      el.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') act(); });
      sv.append(el);
    };
    sv.append(svg('rect', { width: 300, height: 200, fill: id === 'bacteria' ? '#d9d2c3' : '#e6dff0' }));
    if (id === 'onion') {
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const x = 20 + c * 66 + (r % 2) * 18;
        const y = 20 + r * 56;
        sv.append(svg('rect', { x, y, width: 62, height: 52, fill: '#f1e6f7', stroke: m >= 100 ? '#a0522d' : '#b9a3c9', 'stroke-width': m >= 100 ? 3 : 1, 'pointer-events': 'none' }));
        if (m >= 400) sv.append(svg('ellipse', { cx: x + 31, cy: y + 26, rx: 10, ry: 8, fill: '#7a4fa8', 'pointer-events': 'none' }));
      }
      hot('wall', svg('rect', { x: 86, y: 76, width: 62, height: 52, fill: 'rgba(160,82,45,.0)', stroke: 'transparent', 'stroke-width': 8 }));
      hot('nucleus', svg('ellipse', { cx: 117, cy: 102, rx: 12, ry: 10, fill: 'rgba(122,79,168,.0)' }));
    } else if (id === 'cheek') {
      for (let i = 0; i < 6; i++) {
        const x = 40 + (i % 3) * 90 + (i > 2 ? 20 : 0);
        const y = 55 + Math.floor(i / 3) * 90;
        sv.append(svg('ellipse', { cx: x, cy: y, rx: 38, ry: 30, fill: '#f8d7e0', stroke: m >= 100 ? '#c2587a' : '#e3b5c5', 'stroke-width': m >= 100 ? 2.4 : 1, 'pointer-events': 'none' }));
        if (m >= 400) sv.append(svg('circle', { cx: x, cy: y, r: 9, fill: '#8b3a62', 'pointer-events': 'none' }));
      }
      hot('membrane', svg('ellipse', { cx: 130, cy: 55, rx: 38, ry: 30, fill: 'rgba(0,0,0,0)', stroke: 'transparent', 'stroke-width': 8 }));
      hot('nucleus', svg('circle', { cx: 130, cy: 55, r: 9, fill: 'rgba(0,0,0,0)' }));
    } else {
      for (let i = 0; i < 9; i++) {
        const x = 40 + (i % 3) * 100 + ((i * 37) % 20);
        const y = 40 + Math.floor(i / 3) * 60 + ((i * 53) % 14);
        sv.append(svg('rect', { x, y, width: m >= 1000 ? 34 : 14, height: m >= 1000 ? 12 : 5, rx: 6, fill: m >= 1000 ? '#3a6b3a' : '#8a8a7a', transform: `rotate(${(i * 41) % 90} ${x + 6} ${y + 3})`, 'pointer-events': 'none' }));
      }
      hot('cell', svg('rect', { x: 140, y: 100, width: 40, height: 20, rx: 8, fill: 'rgba(0,0,0,0)', stroke: 'transparent', 'stroke-width': 10 }));
    }
    return sv;
  };
  const pick = (fid: string) => {
    const s = d.slides[slide];
    const f = s.features.find((x) => x.id === fid)!;
    if (found.has(fid)) return;
    if (mag < f.minMag) return ctx.wrong(`${f.label} bu büyütmede seçilemiyor. Bu yapı için en az ${f.minMag}× toplam büyütme gerekir.`);
    if (!sharp()) return ctx.info('Görüntü bulanık! Odak kolunu ayarlayarak görüntüyü netleştirin.');
    found.add(fid);
    ctx.sfx('right');
    ctx.info(`✓ ${f.label} işaretlendi.`, 'ok');
    if (found.size === s.features.length) phase = 'verdict';
    render();
  };
  const render = () => {
    clear(wrap);
    const s = d.slides[slide];
    const dots = h('div', { class: 'stage-dots' }, ...d.slides.map((_, i) => h('span', { class: `dot ${i < slide ? 'done' : i === slide && phase !== 'calc' ? 'cur' : phase === 'calc' ? 'done' : ''}` })));
    if (phase === 'calc') {
      const inp = numberField('Toplam büyütme', 'micro-calc');
      const ok = () => {
        const v = parseNum(inp.value);
        if (Number.isNaN(v)) return ctx.info('Bir sayı girin.');
        if (v === d.calcAnswer) ctx.complete();
        else ctx.wrong('Toplam büyütme = oküler büyütme × objektif büyütme. İki değeri çarpın.');
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
      append(wrap, [dots, h('p', { class: 'pz-prompt' }, d.calcQuestion), inp, h('div', { class: 'row' }, btn('Onayla', ok, 'btn primary', { 'data-testid': 'micro-calc-ok' }))]);
      return;
    }
    const view = h('div', { class: 'micro-view', 'data-testid': 'micro-view' });
    const sc = buildScene(s.id, mag);
    sc.style.transform = `scale(${zoom(mag)})`;
    sc.style.filter = `blur(${blurOf().toFixed(1)}px)`;
    view.append(sc, h('div', { class: 'micro-mask' }));
    const magBtns = h('div', { class: 'row tight' }, ...MAGS.map((m) => h('button', { class: `btn small ${m === mag ? 'primary' : 'ghost'}`, type: 'button', 'data-testid': `mag-${m}`, onclick: () => { mag = m; ctx.sfx('click'); render(); } }, `${m}×`)));
    const slider = h('input', { type: 'range', min: 0, max: 100, value: focus, class: 'micro-focus', 'data-testid': 'micro-focus', 'aria-label': 'Odak ayarı' }) as HTMLInputElement;
    slider.addEventListener('input', () => {
      focus = Number(slider.value);
      sc.style.filter = `blur(${blurOf().toFixed(1)}px)`;
      status.textContent = sharp() ? 'Görüntü net ✓' : 'Görüntü bulanık';
      status.classList.toggle('ok', sharp());
    });
    const status = h('div', { class: `micro-status ${sharp() ? 'ok' : ''}`, 'data-testid': 'micro-status' }, sharp() ? 'Görüntü net ✓' : 'Görüntü bulanık');
    append(wrap, [
      dots,
      h('h4', { class: 'pz-sub' }, s.title),
      h('p', { class: 'pz-prompt' }, s.task),
      h('div', { class: 'micro-grid' }, view, h('div', { class: 'micro-ctrl' }, h('label', null, 'Toplam büyütme'), magBtns, h('label', null, 'Odak'), slider, status, h('ul', { class: 'micro-tasks' }, ...s.features.map((f) => h('li', { class: found.has(f.id) ? 'done' : '' }, `${found.has(f.id) ? '☑' : '☐'} ${f.label}`))))),
    ]);
    if (phase === 'verdict') {
      const v = s.verdict;
      append(wrap, [
        h('div', { class: 'asm-q' }, v.question),
        h('div', { class: 'row' }, ...v.options.map((o) => h('button', { class: 'btn', type: 'button', 'data-testid': `verdict-${o.id}`, onclick: () => {
          if (o.id === v.answer) {
            ctx.info(`✓ ${v.why}`, 'ok');
            ctx.sfx('right');
            if (slide + 1 < d.slides.length) { slide++; found = new Set(); mag = 40; focus = 0; phase = 'view'; } else phase = 'calc';
            render();
          } else ctx.wrong(`Yanlış. Gördüğünüz yapılara bakın: ${[...found].length ? s.features.map((f) => f.label).join(', ') : ''} — hücre duvarı yalnız bitki hücresinde; zarlı çekirdek yalnız ökaryotlarda bulunur.`);
        } }, o.label))),
      ]);
    }
  };
  root.append(wrap);
  render();
};
