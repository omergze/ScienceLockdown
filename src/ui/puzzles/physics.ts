import { h, clear, svg } from '../dom';
import type { PuzzleUI } from './types';
import type { ClassifyData, ForcesData, MotionData, RobotData, SortData } from '../../content/physics';
import { dist, fromPolar, motionStats, runRobot, sumVectors, toPolar, type RobotMove } from '../../puzzles/logic/physics';
import { btn, numberField, parseNum, shuffle, stepper } from './widgets';
import { sortUI } from './sort';

// ---------------------------------------------------------------- Vektörlü robot
export const robotUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as RobotData;
  const moves: RobotMove[] = [
    { magnitude: 3, angleDeg: 0 },
    { magnitude: 0, angleDeg: 90 },
  ];
  const X0 = -1;
  const X1 = 12;
  const Y0 = -8;
  const Y1 = 10;
  const W = 340;
  const Hh = (W * (Y1 - Y0)) / (X1 - X0);
  const sx = (x: number) => ((x - X0) / (X1 - X0)) * W;
  const sy = (y: number) => Hh - ((y - Y0) / (Y1 - Y0)) * Hh;
  const field = svg('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'robot-svg', role: 'img', 'aria-label': 'Robot rota alanı', 'data-testid': 'robot-field' });
  const rows = h('div', { class: 'moves' });
  const info = h('div', { class: 'robot-info', 'data-testid': 'robot-info' });
  let lastRun: ReturnType<typeof runRobot> | null = null;
  const draw = () => {
    clear(field);
    for (let x = Math.ceil(X0); x <= X1; x++) field.append(svg('line', { x1: sx(x), y1: 0, x2: sx(x), y2: Hh, stroke: x === 0 ? '#6f8fb8' : '#1d2a40', 'stroke-width': x === 0 ? 1.4 : 1 }));
    for (let y = Y0; y <= Y1; y++) field.append(svg('line', { x1: 0, y1: sy(y), x2: W, y2: sy(y), stroke: y === 0 ? '#6f8fb8' : '#1d2a40', 'stroke-width': y === 0 ? 1.4 : 1 }));
    // duvar
    const w = d.wall;
    field.append(svg('line', { x1: sx(w.x), y1: sy(w.yMax), x2: sx(w.x), y2: sy(w.gapTo), stroke: '#ff6a5a', 'stroke-width': 6 }));
    field.append(svg('line', { x1: sx(w.x), y1: sy(w.gapFrom), x2: sx(w.x), y2: sy(w.yMin), stroke: '#ff6a5a', 'stroke-width': 6 }));
    field.append(svg('text', { x: sx(w.x) + 6, y: sy(w.gapTo) - 6, fill: '#ffb0a6', 'font-size': 10 }, 'kapı'));
    // hedef
    field.append(svg('circle', { cx: sx(d.target.x), cy: sy(d.target.y), r: (d.tolerance / (X1 - X0)) * W, fill: 'rgba(74,214,109,.2)', stroke: '#4ad66d', 'stroke-width': 1.5 }));
    field.append(svg('text', { x: sx(d.target.x) + 10, y: sy(d.target.y) + 4, fill: '#8cf0a8', 'font-size': 12, 'font-weight': 700 }, `T (${d.target.x}, ${d.target.y})`));
    // başlangıç
    field.append(svg('circle', { cx: sx(d.start.x), cy: sy(d.start.y), r: 5, fill: '#ffb02e' }));
    field.append(svg('text', { x: sx(d.start.x) + 8, y: sy(d.start.y) + 14, fill: '#ffd28a', 'font-size': 10 }, 'Başlangıç (0, 0)'));
    // önizleme yolu
    const active = moves.filter((m) => m.magnitude > 0);
    const run = runRobot(d.start, active, d.wall);
    lastRun = run;
    const pts = run.path;
    for (let i = 0; i < pts.length - 1; i++) {
      field.append(svg('line', { x1: sx(pts[i].x), y1: sy(pts[i].y), x2: sx(pts[i + 1].x), y2: sy(pts[i + 1].y), stroke: '#4aa8ff', 'stroke-width': 3, 'marker-end': 'url(#arr)' }));
      field.append(svg('circle', { cx: sx(pts[i + 1].x), cy: sy(pts[i + 1].y), r: 3.5, fill: '#4aa8ff' }));
    }
    const bot = pts[pts.length - 1];
    field.append(svg('rect', { x: sx(bot.x) - 7, y: sy(bot.y) - 7, width: 14, height: 14, rx: 3, fill: '#cfe4ff', stroke: '#2b5a99', 'stroke-width': 2, 'data-testid': 'robot-bot' }));
    const sum = sumVectors(active.map((m) => fromPolar(m.magnitude, m.angleDeg)));
    const pol = toPolar(sum);
    info.textContent = run.hitWall
      ? `⚠ ${run.wallIndex + 1}. vektör duvarın kapı açıklığı dışında çarpıyor.`
      : `Bileşke vektör R = (${sum.x.toFixed(1)}; ${sum.y.toFixed(1)})  |R| = ${pol.magnitude.toFixed(1)}  açı = ${pol.angleDeg.toFixed(0)}°`;
    info.classList.toggle('warn', run.hitWall);
  };
  const buildRows = () => {
    clear(rows);
    moves.forEach((m, i) => {
      const sm = stepper(m.magnitude, 0, d.maxMagnitude, (v) => { m.magnitude = v; draw(); }, `${i + 1}. vektör büyüklük`, 0.5, `mv-mag-${i}`);
      const sa = stepper(m.angleDeg, 0, 355, (v) => { m.angleDeg = v; draw(); }, `${i + 1}. vektör açı`, 5, `mv-ang-${i}`);
      rows.append(
        h('div', { class: 'move-row' }, h('b', null, `v${i + 1}`), h('div', null, h('small', null, 'büyüklük'), sm.el), h('div', null, h('small', null, 'açı (°, doğu = 0°, saat yönü tersi)'), sa.el), moves.length > 1 ? h('button', { class: 'stp-btn rm', type: 'button', 'aria-label': 'Vektörü sil', onclick: () => { moves.splice(i, 1); buildRows(); draw(); } }, '✕') : null),
      );
    });
    if (moves.length < d.maxMoves) rows.append(btn('+ Vektör Ekle', () => { moves.push({ magnitude: 0, angleDeg: 0 }); buildRows(); draw(); }, 'btn ghost small', { 'data-testid': 'add-move' }));
  };
  const run = () => {
    const active = moves.filter((m) => m.magnitude > 0);
    if (!active.length) return ctx.info('Önce en az bir vektörün büyüklüğünü artırın.');
    const r = runRobot(d.start, active, d.wall);
    if (r.hitWall) return ctx.wrong(`Robot ${r.wallIndex + 1}. komutta x = ${d.wall.x} duvarına çarptı. Duvardan yalnızca ${d.wall.gapFrom} < y < ${d.wall.gapTo} aralığındaki kapıdan geçilebilir: yolun duvarı kestiği yüksekliği kontrol edin.`);
    const e = dist(r.end, d.target);
    if (e <= d.tolerance) return ctx.complete();
    const rest = { x: d.target.x - r.end.x, y: d.target.y - r.end.y };
    ctx.wrong(`Robot (${r.end.x.toFixed(1)}; ${r.end.y.toFixed(1)}) konumunda durdu, hedefe ${e.toFixed(1)} birim uzak. ${Math.abs(rest.x) > Math.abs(rest.y) ? 'Yatay (x)' : 'Düşey (y)'} bileşenleri hedefe uymuyor: bileşkenin x ve y toplamlarını ayrı ayrı hedefle karşılaştırın.`);
  };
  const defs = svg('defs', {});
  void defs;
  root.append(h('div', { class: 'robot' }, h('div', { class: 'robot-left' }, field), h('div', { class: 'robot-right' }, h('p', { class: 'pz-prompt' }, ctx.def.objective), rows, info, h('div', { class: 'row' }, btn('Robotu Çalıştır', run, 'btn primary', { 'data-testid': 'robot-run' })))));
  buildRows();
  draw();
  void lastRun;
};

// ---------------------------------------------------------------- Bileşke kuvvet
export const forcesUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as ForcesData;
  let stage = 0;
  const wrap = h('div', { class: 'forces' });
  const render = () => {
    clear(wrap);
    const st = d.stages[stage];
    const vals: Record<string, number> = {};
    st.forces.forEach((f) => (vals[f.id] = f.value));
    const arrows = svg('svg', { viewBox: '-120 -100 240 200', class: 'forces-svg', role: 'img', 'aria-label': 'Kuvvet diyagramı' });
    const net = h('div', { class: 'force-net', 'data-testid': 'force-net', 'aria-live': 'polite' });
    const draw = () => {
      clear(arrows);
      arrows.append(svg('defs', {}, svg('marker', { id: 'fa', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, svg('path', { d: 'M0 0L10 5L0 10z', fill: '#ffb02e' }))));
      arrows.append(svg('rect', { x: -14, y: -14, width: 28, height: 28, rx: 4, fill: '#6b5a3a', stroke: '#c9a45e', 'stroke-width': 2 }));
      const vs = st.forces.map((f) => ({ x: f.dir.x * vals[f.id], y: f.dir.y * vals[f.id], f }));
      for (const v of vs) {
        const len = Math.hypot(v.x, v.y);
        if (len < 0.01) continue;
        const k = 5.6;
        arrows.append(svg('line', { x1: 0, y1: 0, x2: v.x * k, y2: -v.y * k, stroke: v.f.adjustable ? '#4aa8ff' : '#ffb02e', 'stroke-width': 3.5, 'marker-end': 'url(#fa)' }));
      }
      const s = sumVectors(vs);
      const pol = toPolar(s);
      net.textContent = `Bileşke: Rx = ${s.x.toFixed(0)} N, Ry = ${s.y.toFixed(0)} N  →  |R| = ${pol.magnitude.toFixed(1)} N`;
    };
    const controls = h('div', { class: 'force-ctrls' });
    for (const f of st.forces) {
      if (f.adjustable) {
        const s = stepper(f.value, f.min, f.max, (v) => { vals[f.id] = v; draw(); }, f.label, f.step, `force-${f.id}`);
        controls.append(h('div', { class: 'force-row' }, h('label', null, f.label), s.el, h('span', { class: 'unit' }, 'N')));
      } else controls.append(h('div', { class: 'force-row fixed' }, h('label', null, f.label), h('b', null, `${f.value} N`)));
    }
    const dots = h('div', { class: 'stage-dots' }, ...d.stages.map((_, i) => h('span', { class: `dot ${i < stage ? 'done' : i === stage ? 'cur' : ''}` })));
    wrap.append(
      dots,
      h('h4', { class: 'pz-sub' }, st.title),
      h('p', { class: 'pz-prompt' }, st.prompt),
      h('div', { class: 'forces-grid' }, arrows, h('div', null, controls, net)),
      h('div', { class: 'row' }, btn('Kuvvetleri Uygula', () => {
        const s = sumVectors(st.forces.map((f) => ({ x: f.dir.x * vals[f.id], y: f.dir.y * vals[f.id] })));
        const g = st.goal;
        const ok = g.kind === 'components' ? Math.abs(s.x - g.x) < 1e-6 && Math.abs(s.y - g.y) < 1e-6 : g.kind === 'zero' ? Math.abs(s.x) < 1e-6 && Math.abs(s.y) < 1e-6 : Math.abs(Math.hypot(s.x, s.y) - g.value) < 1e-6;
        if (!ok) return ctx.wrong(`Bileşke şu an (${s.x.toFixed(0)}; ${s.y.toFixed(0)}) N. ${st.wrongHint}`);
        if (stage + 1 < d.stages.length) { ctx.info(`${st.title} tamamlandı!`, 'ok'); ctx.sfx('right'); stage++; render(); } else ctx.complete();
      }, 'btn primary', { 'data-testid': 'force-check' })),
    );
    draw();
  };
  root.append(wrap);
  render();
};

// ---------------------------------------------------------------- Konveyör (skaler/vektörel)
export const classifyUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as ClassifyData;
  const queue = shuffle(d.items, 7);
  const sorted = new Map<string, number>(d.buckets.map((b) => [b.id, 0]));
  let total = 0;
  const wrap = h('div', { class: 'conv' });
  const belt = h('div', { class: 'conv-belt' }, h('div', { class: 'conv-track' }));
  const cur = h('div', { class: 'conv-item', 'data-testid': 'conv-item', 'aria-live': 'polite' });
  const bins = h('div', { class: 'conv-bins' });
  const prog = h('div', { class: 'conv-prog' });
  const update = () => {
    clear(bins);
    d.buckets.forEach((b, i) => {
      bins.append(h('button', { class: `conv-bin b${i}`, type: 'button', 'data-testid': `bin-${b.id}`, onclick: () => choose(b.id), disabled: !queue.length }, h('b', null, b.label), h('small', null, b.desc), h('span', { class: 'cnt' }, `${sorted.get(b.id)} ✓`)));
    });
    prog.textContent = `Sınıflandırılan: ${total} / ${d.items.length}`;
    if (queue.length) {
      cur.textContent = queue[0].label;
      cur.classList.remove('gone');
      cur.classList.add('in');
    } else cur.textContent = '—';
  };
  const choose = (bucket: string) => {
    const it = queue[0];
    if (!it) return;
    if (it.bucket === bucket) {
      queue.shift();
      sorted.set(bucket, (sorted.get(bucket) ?? 0) + 1);
      total++;
      ctx.sfx('right');
      ctx.info(`✓ ${it.label}: ${it.why}`, 'ok');
      if (!queue.length) {
        update();
        return ctx.complete();
      }
    } else {
      queue.push(queue.shift()!);
      const bn = d.buckets.find((b) => b.id === it.bucket)!;
      ctx.wrong(`"${it.label}" yanlış kanala gönderildi. ${it.why} (Doğrusu: ${bn.label}.) Bant bu nesneyi daha sonra tekrar getirecek.`);
    }
    update();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') choose(d.buckets[0].id);
    else if (e.key === 'ArrowRight') choose(d.buckets[1].id);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  root.tabIndex = 0;
  root.addEventListener('keydown', onKey);
  belt.append(cur);
  wrap.append(h('p', { class: 'pz-prompt' }, d.prompt + ' (Klavye: ← / →)'), belt, bins, prog);
  root.append(wrap);
  update();
  root.focus({ preventScroll: true });
};

// ---------------------------------------------------------------- Hareket programı
export const motionUI: PuzzleUI = (root, ctx) => {
  const d = ctx.def.data as MotionData;
  let phase: 'build' | 'calc' = 'build';
  const segs = [
    { v: 4, t: 5 },
    { v: 0, t: 0 },
    { v: 0, t: 0 },
  ].slice(0, d.maxSegments);
  const wrap = h('div', { class: 'motion' });
  const render = () => {
    clear(wrap);
    if (phase === 'build') {
      const readout = h('div', { class: 'motion-read', 'data-testid': 'motion-read' });
      const chart = svg('svg', { viewBox: '0 0 300 130', class: 'motion-svg', role: 'img', 'aria-label': 'Konum–zaman grafiği' });
      const upd = () => {
        const s = motionStats(segs);
        readout.innerHTML = `Toplam süre: <b>${s.time} s</b> &nbsp; Yol: <b>${s.path} m</b> &nbsp; Yer değiştirme: <b>${s.displacement >= 0 ? '+' : ''}${s.displacement} m</b>`;
        clear(chart);
        chart.append(svg('line', { x1: 30, y1: 65, x2: 290, y2: 65, stroke: '#6f8fb8' }), svg('line', { x1: 30, y1: 8, x2: 30, y2: 122, stroke: '#6f8fb8' }));
        chart.append(svg('text', { x: 292, y: 62, fill: '#8fa6c4', 'font-size': 9, 'text-anchor': 'end' }, 't (s)'), svg('text', { x: 34, y: 14, fill: '#8fa6c4', 'font-size': 9 }, 'x (m)'));
        let x = 0;
        let t = 0;
        const sc = (tt: number) => 30 + (tt / Math.max(10, s.time)) * 255;
        const yy = (xx: number) => 65 - (xx / 60) * 52;
        let dpath = `M ${sc(0)} ${yy(0)}`;
        for (const g of segs) {
          t += g.t;
          x += g.v * g.t;
          dpath += ` L ${sc(t)} ${yy(x)}`;
        }
        chart.append(svg('path', { d: dpath, fill: 'none', stroke: '#ffb02e', 'stroke-width': 2.6, 'stroke-linejoin': 'round' }));
      };
      const rows = segs.map((g, i) => {
        const sv = stepper(g.v, -d.maxSpeed, d.maxSpeed, (v) => { g.v = v; upd(); }, `${i + 1}. aşama hız`, 1, `mo-v-${i}`);
        const stt = stepper(g.t, 0, d.totalTime, (v) => { g.t = v; upd(); }, `${i + 1}. aşama süre`, 1, `mo-t-${i}`);
        return h('div', { class: 'move-row' }, h('b', null, `${i + 1}. aşama`), h('div', null, h('small', null, 'hız (m/s, − = geri)'), sv.el), h('div', null, h('small', null, 'süre (s)'), stt.el));
      });
      wrap.append(
        h('p', { class: 'pz-prompt' }, `Taşıma arabasının hız–süre programını kurun: toplam ${d.totalTime} s sürsün, yol ${d.targetPath} m, yer değiştirme +${d.targetDisplacement} m olsun.`),
        h('div', { class: 'motion-grid' }, h('div', null, ...rows), h('div', null, chart)),
        readout,
        h('div', { class: 'row' }, btn('Programı Çalıştır', () => {
          const s = motionStats(segs);
          if (Math.abs(s.time - d.totalTime) > 1e-9) return ctx.wrong(`Toplam süre ${s.time} s, ${d.totalTime} s olmalı. Aşama sürelerini toplayın.`);
          if (Math.abs(s.path - d.targetPath) > 1e-9 && Math.abs(s.displacement - d.targetDisplacement) > 1e-9) return ctx.wrong(`Yol ${s.path} m ve yer değiştirme ${s.displacement} m. Yol, her aşamadaki |v·t| değerlerinin toplamıdır; yer değiştirme ise işaretli v·t toplamıdır.`);
          if (Math.abs(s.path - d.targetPath) > 1e-9) return ctx.wrong(`Yer değiştirme doğru, ama yol ${s.path} m (istenen ${d.targetPath} m). Geri gidilen mesafe de yola eklenir.`);
          if (Math.abs(s.displacement - d.targetDisplacement) > 1e-9) return ctx.wrong(`Yol doğru, ama yer değiştirme ${s.displacement >= 0 ? '+' : ''}${s.displacement} m (istenen +${d.targetDisplacement} m). Geri hareket yer değiştirmeyi azaltır.`);
          ctx.info('Program doğru! Şimdi ortalama sürat ve ortalama hızı hesaplayın.', 'ok');
          ctx.sfx('right');
          phase = 'calc';
          render();
        }, 'btn primary', { 'data-testid': 'motion-run' })),
      );
      upd();
    } else {
      const f1 = numberField('Ortalama sürat (m/s)', 'motion-avgspeed');
      const f2 = numberField('Ortalama hız (m/s)', 'motion-avgvel');
      wrap.append(
        h('p', { class: 'pz-prompt' }, `Program: toplam yol ${d.targetPath} m, yer değiştirme +${d.targetDisplacement} m, süre ${d.totalTime} s. Ortalama süratı ve ortalama hızı bulun.`),
        h('div', { class: 'calc-grid' }, h('label', null, 'Ortalama sürat = yol / süre', f1), h('label', null, 'Ortalama hız = yer değiştirme / süre', f2)),
        h('div', { class: 'row' }, btn('Onayla', () => {
          const a = parseNum(f1.value);
          const b = parseNum(f2.value);
          if (Number.isNaN(a) || Number.isNaN(b)) return ctx.info('İki alana da bir sayı girin.');
          if (a === d.avgSpeed && b === d.avgVelocity) return ctx.complete();
          if (a !== d.avgSpeed && b !== d.avgVelocity) return ctx.wrong('Sürat = toplam yol ÷ süre, hız = yer değiştirme ÷ süre. İkisini ayrı hesaplayın.');
          if (a !== d.avgSpeed) return ctx.wrong('Ortalama süratı bulmak için toplam yolu (50 m) geçen süreye bölün.');
          return ctx.wrong('Ortalama hız için yer değiştirmeyi (30 m) geçen süreye bölün; yön önemlidir.');
        }, 'btn primary', { 'data-testid': 'motion-calc' })),
      );
    }
  };
  root.append(wrap);
  render();
};

export { sortUI };
export type { SortData };
