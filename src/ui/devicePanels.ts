/** Kaçış odası cihaz panelleri: şifre, şalter, sembol ve desen kilitleri. */
import { h, clear } from './dom';
import { BREAKER_LINES, BREAKER_START, BREAKER_WIRING, breakerSolved, CABINET_CODE, PATTERN_ROUNDS, SYMBOLS, symbolsCorrect, toggleBreaker } from '../facility/logic';

export interface DeviceCtx {
  /** Cihaz çözüldü. */
  solved(): void;
  sfx(name: string): void;
}

const button = (label: string, cls: string, testid: string, fn: () => void): HTMLButtonElement => {
  const b = h('button', { class: cls, type: 'button', 'data-testid': testid }, label);
  b.addEventListener('click', fn);
  return b;
};

export function cabinetKeypad(ctx: DeviceCtx): HTMLElement {
  let code = '';
  const screen = h('div', { class: 'dev-screen', 'data-testid': 'dev-code', 'aria-live': 'polite' }, '_ _ _ _');
  const msg = h('p', { class: 'dim', 'data-testid': 'dev-msg' }, 'Dört haneli kodu girin.');
  const show = () => (screen.textContent = code.padEnd(CABINET_CODE.length, '_').split('').join(' '));
  let locked = false;
  const press = (d: string) => {
    if (locked || code.length >= CABINET_CODE.length) return;
    code += d;
    ctx.sfx('beepKey');
    show();
    if (code.length < CABINET_CODE.length) return;
    if (code === CABINET_CODE) {
      locked = true;
      screen.classList.add('ok');
      msg.textContent = 'Kilit açıldı.';
      ctx.solved();
    } else {
      ctx.sfx('error');
      msg.textContent = 'Yanlış kod. Notu tekrar okuyun: hangi sırayla yazılmış?';
      code = '';
      show();
    }
  };
  const keys = h('div', { class: 'dev-keys' }, ...['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => button(d, 'dev-key', `dev-key-${d}`, () => press(d))), button('⌫', 'dev-key', 'dev-key-del', () => { code = code.slice(0, -1); show(); }), button('0', 'dev-key', 'dev-key-0', () => press('0')));
  return h('div', { class: 'device' }, screen, msg, keys);
}

export function breakerPanel(ctx: DeviceCtx): HTMLElement {
  let lines = BREAKER_START.slice();
  let done = false;
  const lamps = Array.from({ length: BREAKER_LINES }, (_, i) => h('div', { class: 'bk-lamp', 'data-testid': `bk-line-${i}` }, h('i'), h('small', null, `Hat ${i + 1}`)));
  const msg = h('p', { class: 'dim', 'data-testid': 'dev-msg' });
  const sync = () => {
    lamps.forEach((l, i) => {
      l.classList.toggle('on', lines[i]);
      l.dataset.on = String(lines[i]);
    });
    msg.textContent = `${lines.filter(Boolean).length} / ${BREAKER_LINES} hat enerjili`;
  };
  const switches = BREAKER_WIRING.map((wires, i) => {
    const b = button('', 'bk-switch', `bk-switch-${i}`, () => {
      if (done) return;
      lines = toggleBreaker(lines, i);
      b.classList.toggle('flipped');
      ctx.sfx('switch');
      sync();
      if (breakerSolved(lines)) {
        done = true;
        msg.textContent = 'Tüm hatlar yeşil. Güç geri geliyor…';
        ctx.solved();
      }
    });
    b.append(h('b', null, `Ş${i + 1}`), h('span', { class: 'bk-lever' }), h('small', null, `bağlı: ${wires.map((w) => w + 1).join(' · ')}`));
    return b;
  });
  const reset = button('Panoyu sıfırla', 'btn ghost small', 'bk-reset', () => {
    if (done) return;
    lines = BREAKER_START.slice();
    switches.forEach((s) => s.classList.remove('flipped'));
    ctx.sfx('switch');
    sync();
  });
  sync();
  return h('div', { class: 'device' }, h('p', null, 'Her şalter bağlı olduğu hatların durumunu tersine çevirir. Beş hattı da yeşile getirin.'), h('div', { class: 'bk-lamps' }, ...lamps), h('div', { class: 'bk-switches' }, ...switches), msg, h('div', { class: 'row center' }, reset));
}

export function symbolPanel(ctx: DeviceCtx): HTMLElement {
  let picked: string[] = [];
  let done = false;
  const slots = h('div', { class: 'sym-slots', 'data-testid': 'sym-slots' });
  const msg = h('p', { class: 'dim', 'data-testid': 'dev-msg' }, 'Dört sembolü doğru sırayla seçin.');
  const draw = () => {
    clear(slots);
    for (let i = 0; i < 4; i++) slots.append(h('span', { class: picked[i] ? 'full' : '' }, picked[i] ?? '?'));
  };
  const keys = h(
    'div',
    { class: 'sym-keys' },
    ...SYMBOLS.map((s) =>
      button(s, 'dev-key sym', `sym-${s}`, () => {
        if (done || picked.length >= 4) return;
        picked.push(s);
        ctx.sfx('beepKey');
        draw();
        if (picked.length < 4) return;
        if (symbolsCorrect(picked)) {
          done = true;
          msg.textContent = 'Sıra doğru. Kasa açılıyor.';
          ctx.solved();
        } else {
          ctx.sfx('error');
          msg.textContent = 'Yanlış sıra. Hangi makine suyu çeker, hangisi döner, hangisi süzer, hangisi üretir?';
          picked = [];
          draw();
        }
      }),
    ),
  );
  draw();
  return h('div', { class: 'device' }, slots, keys, msg, h('div', { class: 'row center' }, button('Temizle', 'btn ghost small', 'sym-clear', () => { picked = []; draw(); })));
}

export function patternPanel(ctx: DeviceCtx): HTMLElement {
  let round = 0;
  const box = h('div', { class: 'device' });
  const msg = h('p', { class: 'dim', 'data-testid': 'dev-msg' });
  const draw = () => {
    clear(box);
    const r = PATTERN_ROUNDS[round];
    box.append(
      h('p', null, `Desen ${round + 1} / ${PATTERN_ROUNDS.length}: Sırada ne gelmeli?`),
      h('div', { class: 'pat-seq', 'data-testid': 'pat-seq' }, ...r.sequence.map((s) => h('span', null, s)), h('span', { class: 'q' }, '?')),
      h(
        'div',
        { class: 'pat-opts' },
        ...r.options.map((o, i) =>
          button(o, 'dev-key sym', `pat-opt-${i}`, () => {
            if (o === r.answer) {
              ctx.sfx('beepKey');
              msg.textContent = `Doğru. ${r.explain}`;
              round++;
              if (round >= PATTERN_ROUNDS.length) {
                round = PATTERN_ROUNDS.length - 1;
                box.querySelectorAll('button').forEach((b) => (b.disabled = true));
                ctx.solved();
              } else draw();
            } else {
              ctx.sfx('error');
              round = 0;
              msg.textContent = 'Kilit sıfırlandı. Dizide neyin tekrar ettiğine bakın.';
              draw();
            }
          }),
        ),
      ),
      msg,
    );
  };
  draw();
  return box;
}
