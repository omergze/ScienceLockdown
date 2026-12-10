import { h, clear, svg, append } from '../dom';
import type { PuzzleUI } from './types';
import type { AtomBuilderData, ElectronConfigData, IdentifyData, OrbitalData, PeriodicQuizData } from '../../content/chemistry';
import { ELEMENTS, elementBySymbol, tablePosition } from '../../puzzles/logic/elements';
import { SUBSHELL_BOXES, SUBSHELL_CAP, SUBSHELL_ORDER, VIOLATION_TEXT, canPlace, configToString, emptyOrbitals, groundStateConfig, orbitalMatches, place, subshellCount, totalElectrons, type Spin, type Subshell } from '../../puzzles/logic/electrons';
import { btn, stepper } from './widgets';

const SUP: Record<string, string> = { '-': '⁻', '+': '⁺', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
const sup = (s: string) => s.split('').map((c) => SUP[c] ?? c).join('');
const chargeStr = (c: number) => (c === 0 ? '' : sup(`${Math.abs(c) > 1 ? Math.abs(c) : ''}${c > 0 ? '+' : '-'}`));

// ---------------------------------------------------------------- Atom yapım makinesi
export const atomBuilderUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as AtomBuilderData;
  let idx = 0;
  const wrap = h('div', { class: 'atom' });
  const render = () => {
    clear(wrap);
    const t = d.targets[idx];
    const el = elementBySymbol(t.symbol);
    const vals = { p: 1, n: 1, e: 1 };
    const viz = svg('svg', { viewBox: '0 0 220 220', class: 'atom-svg', role: 'img', 'aria-label': 'Atom modeli' });
    const draw = () => {
      clear(viz);
      const cx = 110;
      const cy = 110;
      const shells = [2, 8, 8, 8];
      let left = vals.e;
      shells.forEach((cap, i) => {
        viz.append(svg('circle', { cx, cy, r: 38 + i * 22, fill: 'none', stroke: '#2e4570', 'stroke-width': 1 }));
        const n = Math.min(cap, left);
        left -= n;
        for (let k = 0; k < n; k++) {
          const a = (k / Math.max(1, n)) * Math.PI * 2 + i;
          viz.append(svg('circle', { cx: cx + Math.cos(a) * (38 + i * 22), cy: cy + Math.sin(a) * (38 + i * 22), r: 4.2, fill: '#6fd3ff' }));
        }
      });
      const nuc = vals.p + vals.n;
      for (let k = 0; k < nuc; k++) {
        const a = k * 2.4;
        const r = 3.4 * Math.sqrt(k + 1) * 1.15;
        viz.append(svg('circle', { cx: cx + Math.cos(a) * r, cy: cy + Math.sin(a) * r, r: 3.6, fill: k % 2 === 0 || k >= vals.p * 2 ? (k < vals.p * 2 && k % 2 === 0 ? '#ff6a6a' : '#7aa8ff') : '#7aa8ff', opacity: 0.95 }));
      }
    };
    const sp = stepper(vals.p, 0, 20, (v) => { vals.p = v; draw(); }, 'proton', 1, 'atom-p');
    const sn = stepper(vals.n, 0, 30, (v) => { vals.n = v; draw(); }, 'nötron', 1, 'atom-n');
    const se = stepper(vals.e, 0, 20, (v) => { vals.e = v; draw(); }, 'elektron', 1, 'atom-e');
    const dots = h('div', { class: 'stage-dots' }, ...d.targets.map((_, i) => h('span', { class: `dot ${i < idx ? 'done' : i === idx ? 'cur' : ''}` })));
    const label = h('div', { class: 'atom-label', 'data-testid': 'atom-target' }, h('sup', null, String(t.mass)), h('span', { class: 'sym' }, t.symbol), h('sup', null, chargeStr(t.charge)), h('small', null, `  ${el.name} · Z = ${el.z}`));
    append(wrap, [
      dots,
      h('p', { class: 'pz-prompt' }, 'Aşağıdaki tür için proton, nötron ve elektron sayılarını ayarlayın. (Kütle numarası ve yük sembolün üstünde yazılıdır; atom numarası periyodik tabloda.)'),
      h('div', { class: 'atom-grid' }, viz, h('div', null, label, h('div', { class: 'gfn-row' }, h('label', null, 'Proton (p⁺)'), sp.el), h('div', { class: 'gfn-row' }, h('label', null, 'Nötron (n⁰)'), sn.el), h('div', { class: 'gfn-row' }, h('label', null, 'Elektron (e⁻)'), se.el))),
      h('div', { class: 'row' }, btn('Yapılandır', () => {
        const wantP = el.z;
        const wantN = t.mass - el.z;
        const wantE = el.z - t.charge;
        const bad: string[] = [];
        if (vals.p !== wantP) bad.push('Proton sayısı elementin atom numarasına eşittir.');
        if (vals.n !== wantN) bad.push('Nötron sayısı = kütle numarası − atom numarası.');
        if (vals.e !== wantE) bad.push(t.charge === 0 ? 'Nötr atomda elektron sayısı proton sayısına eşittir.' : t.charge > 0 ? 'Katyon elektron vermiştir: elektron sayısı = proton sayısı − yük.' : 'Anyon elektron almıştır: elektron sayısı = proton sayısı + |yük|.');
        if (bad.length) return ctx.wrong(bad.join(' '));
        if (idx + 1 < d.targets.length) {
          ctx.info(`✓ ${t.symbol}${chargeStr(t.charge)} yapılandırıldı: p=${wantP}, n=${wantN}, e=${wantE}.`, 'ok');
          ctx.sfx('right');
          idx++;
          render();
        } else ctx.complete();
      }, 'btn primary', { 'data-testid': 'atom-check' })),
    ]);
    draw();
  };
  root.append(wrap);
  render();
};

// ---------------------------------------------------------------- Elektron dizilimi
export const electronConfigUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as ElectronConfigData;
  let idx = 0;
  const wrap = h('div', { class: 'econf' });
  const subs: Subshell[] = ['1s', '2s', '2p', '3s', '3p', '4s', '3d'];
  const render = () => {
    clear(wrap);
    const t = d.targets[idx];
    const vals: Record<string, number> = {};
    subs.forEach((s) => (vals[s] = 0));
    const total = h('div', { class: 'econf-total', 'data-testid': 'econf-total' });
    const str = h('div', { class: 'econf-str' });
    const upd = () => {
      const n = subs.reduce((a, s) => a + vals[s], 0);
      total.textContent = `Yerleştirilen elektron: ${n} / ${t.electrons}`;
      total.classList.toggle('ok', n === t.electrons);
      str.textContent = subs.filter((s) => vals[s] > 0).map((s) => `${s}${sup(String(vals[s]))}`).join(' ') || '—';
    };
    const rows = subs.map((s) => {
      const st = stepper(0, 0, SUBSHELL_CAP[s], (v) => { vals[s] = v; upd(); }, `${s} alt kabuğu`, 1, `ec-${s}`);
      return h('div', { class: 'ec-row' }, h('b', null, s), st.el, h('small', null, `en fazla ${SUBSHELL_CAP[s]}`));
    });
    const dots = h('div', { class: 'stage-dots' }, ...d.targets.map((_, i) => h('span', { class: `dot ${i < idx ? 'done' : i === idx ? 'cur' : ''}` })));
    append(wrap, [
      dots,
      h('p', { class: 'pz-prompt' }, `Hedef: ${t.label}. ${t.electrons} elektronu enerji sırasına göre alt kabuklara yerleştirin.`),
      h('div', { class: 'ec-grid' }, ...rows),
      total,
      str,
      h('div', { class: 'row' }, btn('Dizilimi Onayla', () => {
        const n = subs.reduce((a, s) => a + vals[s], 0);
        if (n !== t.electrons) return ctx.wrong(`${t.label} için toplam ${t.electrons} elektron gerekir, siz ${n} yerleştirdiniz. ${t.label.includes('iyonu') ? 'İyonda elektron sayısı proton sayısıyla aynı değildir: yüke göre ayarlanır.' : 'Nötr atomda elektron sayısı atom numarasına eşittir.'}`);
        const want = groundStateConfig(t.electrons);
        const lowerUnfilled = SUBSHELL_ORDER.findIndex((s, i) => (vals[s] ?? 0) > 0 && SUBSHELL_ORDER.slice(0, i).some((l) => (vals[l] ?? 0) < SUBSHELL_CAP[l]));
        if (lowerUnfilled >= 0) {
          const s = SUBSHELL_ORDER[lowerUnfilled];
          return ctx.wrong(`${s} alt kabuğuna elektron koymak için daha düşük enerjili alt kabuklar önce dolmalıdır. Sıra: 1s, 2s, 2p, 3s, 3p, 4s, 3d.`);
        }
        const wrongSub = subs.find((s) => (vals[s] ?? 0) !== (want[s] ?? 0));
        if (wrongSub) return ctx.wrong(`${wrongSub} alt kabuğundaki elektron sayısı hatalı. Doğru dizilim enerji sırasına uyar; elektronlar sıradaki alt kabuk dolmadan diğerine geçmez.`);
        if (idx + 1 < d.targets.length) {
          ctx.info(`✓ ${t.label}: ${configToString(want)}`, 'ok');
          ctx.sfx('right');
          idx++;
          render();
        } else ctx.complete();
      }, 'btn primary', { 'data-testid': 'ec-check' })),
    ]);
    upd();
  };
  root.append(wrap);
  render();
};

// ---------------------------------------------------------------- Orbital diyagramı
export const orbitalUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as OrbitalData;
  let idx = 0;
  let spin: Spin = 'up';
  const wrap = h('div', { class: 'orb' });
  let st = emptyOrbitals();
  let history: [Subshell, number][] = [];
  const render = () => {
    clear(wrap);
    const t = d.targets[idx];
    const need = groundStateConfig(t.electrons);
    const maxIdx = Math.max(...SUBSHELL_ORDER.map((s, i) => ((need[s] ?? 0) > 0 ? i : 0)));
    const shown = SUBSHELL_ORDER.slice(0, Math.min(maxIdx + 2, SUBSHELL_ORDER.length));
    const total = totalElectrons(st);
    const sub = h('div', { class: 'orb-subs' });
    for (const s of shown) {
      const row = h('div', { class: 'orb-sub' }, h('b', { class: 'orb-name' }, s));
      for (let b = 0; b < SUBSHELL_BOXES[s]; b++) {
        const e = st.boxes[s][b];
        row.append(
          h(
            'button',
            {
              class: `orb-box ${e.length === 2 ? 'full' : ''}`,
              type: 'button',
              'data-testid': `orb-${s}-${b}`,
              'aria-label': `${s} orbital ${b + 1}, ${e.length} elektron`,
              onclick: () => {
                const r = place(st, s, b, spin);
                if (!r.ok) {
                  ctx.sfx('wrong');
                  return ctx.info(`✘ ${VIOLATION_TEXT[r.violation!]}`, 'bad');
                }
                ctx.sfx('click');
                history.push([s, b]);
                render();
              },
            },
            e.map((x) => (x === 'up' ? '↑' : '↓')).join(' ') || ' ',
          ),
        );
      }
      sub.append(row);
    }
    const spinBtns = h('div', { class: 'row tight' }, h('span', { class: 'dim' }, 'Elektron yönü:'), h('button', { class: `btn small ${spin === 'up' ? 'primary' : 'ghost'}`, type: 'button', 'data-testid': 'spin-up', onclick: () => { spin = 'up'; render(); } }, '↑ yukarı'), h('button', { class: `btn small ${spin === 'down' ? 'primary' : 'ghost'}`, type: 'button', 'data-testid': 'spin-down', onclick: () => { spin = 'down'; render(); } }, '↓ aşağı'));
    const dots = h('div', { class: 'stage-dots' }, ...d.targets.map((_, i) => h('span', { class: `dot ${i < idx ? 'done' : i === idx ? 'cur' : ''}` })));
    append(wrap, [
      dots,
      h('p', { class: 'pz-prompt' }, `Hedef: ${t.label}. Bir elektron yönü seçin, sonra yerleştireceğiniz orbital kutusuna dokunun. Kurallara aykırı yerleştirmeler reddedilir ve nedeni açıklanır.`),
      spinBtns,
      sub,
      h('div', { class: `econf-total ${total === t.electrons ? 'ok' : ''}`, 'data-testid': 'orb-total' }, `Yerleştirilen elektron: ${total} / ${t.electrons}`),
      h('div', { class: 'row' }, btn('Geri Al', () => { const l = history.pop(); if (l) { st.boxes[l[0]][l[1]].pop(); render(); } }, 'btn ghost', { 'data-testid': 'orb-undo' }), btn('Temizle', () => { st = emptyOrbitals(); history = []; render(); }, 'btn ghost'), btn('Diyagramı Onayla', () => {
        if (total !== t.electrons) return ctx.wrong(`${t.label} için ${t.electrons} elektron yerleştirmelisiniz; şu an ${total} elektron var.`);
        if (!orbitalMatches(st, t.electrons)) return ctx.wrong('Elektron sayısı doğru ama dağılım temel hâl dizilimine uymuyor. Düşük enerjili alt kabuklar tamamen dolmadan üst alt kabuğa elektron geçmez.');
        if (idx + 1 < d.targets.length) {
          ctx.info(`✓ ${t.label}: ${configToString(need)}`, 'ok');
          ctx.sfx('right');
          idx++;
          st = emptyOrbitals();
          history = [];
          render();
        } else ctx.complete();
      }, 'btn primary', { 'data-testid': 'orb-check' })),
    ]);
  };
  root.append(wrap);
  void subshellCount;
  void canPlace;
  render();
};

// ---------------------------------------------------------------- Periyodik tablo yapısı (c4 ve başvuru)
export function buildPeriodicTable(onPick?: (symbol: string) => void, highlight?: string | null): HTMLElement {
  const grid = h('div', { class: 'ptable', 'data-testid': 'ptable' });
  const catClass = (c: string) => 'cat-' + c.replace(/\s+/g, '-').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u');
  for (const e of ELEMENTS) {
    const p = tablePosition(e.z);
    const cell = h(onPick ? 'button' : 'div', { class: `pt-cell ${catClass(e.category)} ${highlight === e.symbol ? 'hl' : ''}`, style: `grid-row:${p.row};grid-column:${p.col}`, 'data-sym': e.symbol, 'data-testid': `pt-${e.symbol}`, title: `${e.name} (Z=${e.z})`, type: onPick ? 'button' : null, 'aria-label': `${e.name}, atom numarası ${e.z}` }, h('small', null, String(e.z)), h('b', null, e.symbol));
    if (onPick) cell.addEventListener('click', () => onPick(e.symbol));
    grid.append(cell);
  }
  return grid;
}

export const periodicQuizUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as PeriodicQuizData;
  let idx = 0;
  const wrap = h('div', { class: 'pq' });
  const render = () => {
    clear(wrap);
    const r = d.riddles[idx];
    const dots = h('div', { class: 'stage-dots' }, ...d.riddles.map((_, i) => h('span', { class: `dot ${i < idx ? 'done' : i === idx ? 'cur' : ''}` })));
    const table = buildPeriodicTable((sym) => {
      ctx.sfx('click');
      if (sym === r.answer) {
        const e = elementBySymbol(sym);
        if (idx + 1 < d.riddles.length) {
          ctx.info(`✓ ${e.name} (${e.symbol}) — Z = ${e.z}, ${e.period}. periyot, ${e.group ? e.group : '—'}. grup.`, 'ok');
          ctx.sfx('right');
          idx++;
          render();
        } else ctx.complete();
      } else {
        const e = elementBySymbol(sym);
        ctx.wrong(`${e.name} (${e.symbol}): Z = ${e.z}, ${e.period}. periyot, ${e.group ?? '—'}. grup, ${e.category}. Bu özellikler tarife uymuyor; periyot (katman sayısı) ve grup (değerlik elektronu) bilgisini kullanın.`);
      }
    });
    append(wrap, [dots, h('div', { class: 'pq-riddle', 'data-testid': 'pq-riddle' }, `${idx + 1}/${d.riddles.length}  `, r.text), table, h('small', { class: 'dim' }, 'Elementin kutusuna dokunun. İlk 36 element gösterilir.')]);
  };
  root.append(wrap);
  render();
};

// ---------------------------------------------------------------- Madde tanıma
export const identifyUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as IdentifyData;
  const scanned = new Map<string, Set<string>>();
  const guess = new Map<string, string>();
  const options = [...new Set([...d.samples.map((s) => s.answer), 'Ne', 'Li', 'F', 'Ar'])].sort((a, b) => elementBySymbol(a).z - elementBySymbol(b).z);
  let cur = d.samples[0].id;
  const wrap = h('div', { class: 'ident' });
  const render = () => {
    clear(wrap);
    const s = d.samples.find((x) => x.id === cur)!;
    const sc = scanned.get(s.id) ?? new Set<string>();
    const tabs = h('div', { class: 'spec-tabs' }, ...d.samples.map((x) => h('button', { class: `spec-tab ${x.id === cur ? 'cur' : ''} ${guess.has(x.id) ? 'done' : ''}`, type: 'button', 'data-testid': `id-${x.id}`, onclick: () => { cur = x.id; render(); } }, x.name, guess.has(x.id) ? ` → ${guess.get(x.id)}` : '')));
    const scans = h('div', { class: 'spec-results' });
    for (const k of d.scans) {
      const done = sc.has(k.id);
      scans.append(h('div', { class: `spec-test ${done ? 'pass' : ''}` }, h('button', { class: 'btn small', type: 'button', disabled: done, 'data-testid': `scan-${s.id}-${k.id}`, onclick: () => { sc.add(k.id); scanned.set(s.id, sc); ctx.sfx('click'); render(); } }, done ? k.label : `Tara: ${k.label}`), done ? h('span', { class: 'spec-note' }, s.readings[k.id]) : h('span', { class: 'spec-note dim' }, 'Henüz taranmadı')));
    }
    const can = sc.size >= d.minScans;
    const opts = h('div', { class: 'ident-opts' }, ...options.map((o) => h('button', { class: `chip ${guess.get(s.id) === o ? 'sel' : ''}`, type: 'button', disabled: !can, 'data-testid': `opt-${s.id}-${o}`, onclick: () => { guess.set(s.id, o); ctx.sfx('click'); render(); } }, o)));
    append(wrap, [
      h('p', { class: 'pz-prompt' }, `Her numunede en az ${d.minScans} tarama yapın, sonra elementi seçin. (${guess.size}/${d.samples.length} belirlendi)`),
      tabs,
      h('div', { class: 'spec-card' }, h('h4', null, s.name), scans, h('div', { class: 'dim' }, can ? 'Bu numune hangi element (ya da iyonun elementi)?' : `Önce en az ${d.minScans} tarama yapın (${sc.size}/${d.minScans}).`), opts),
      h('div', { class: 'row' }, btn('Tümünü Doğrula', () => {
        if (guess.size < d.samples.length) return ctx.info(`Henüz ${d.samples.length - guess.size} numuneyi belirlemediniz.`);
        const bad = d.samples.filter((x) => guess.get(x.id) !== x.answer);
        if (!bad.length) return ctx.complete();
        const b = bad[0];
        ctx.wrong(`${bad.map((x) => x.name).join(', ')} yanlış. Örneğin ${b.name}: okumaları yeniden inceleyin — katman dizilimindeki elektronların toplamı (nötr atomda) atom numarasını, iyonda ise proton sayısı = elektron + yük farkını verir.`);
        bad.forEach((x) => guess.delete(x.id));
        render();
      }, 'btn primary', { 'data-testid': 'id-check' })),
    ]);
  };
  root.append(wrap);
  render();
};
