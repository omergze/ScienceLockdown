import { h } from './dom';
import { applyPreset, FPS_LIMITS, type ControlMode, type Settings } from '../state/settings';
import type { QualityPreset } from '../core/types';

export type SettingsTab = 'control' | 'graphics' | 'audio';

type BoolKey = 'muted' | 'invertY' | 'reducedMotion' | 'quickTurnAnim' | 'interactAssist' | 'focusAssist' | 'antialias' | 'effects' | 'dynamicRes' | 'perfOverlay';
type NumKey = 'master' | 'music' | 'sfx' | 'renderScale' | 'sensitivity' | 'smoothing' | 'fov' | 'brightness';
type SelectKey = 'touch' | 'dragStyle' | 'shadows' | 'textures' | 'lighting' | 'fpsLimit';

const pct = (v: number): string => `%${Math.round(v * 100)}`;

/** Serbest İmleç / Klasik FPS seçici (ana menü, duraklatma ve ayarlarda kullanılır). */
export function controlModePicker(current: ControlMode, onPick: (m: ControlMode) => void, prefix = 'ctl'): HTMLElement {
  const opts: [ControlMode, string, string][] = [
    ['cursor', 'Serbest İmleç', 'Trackpad için: tıkla, sürükleyip bak'],
    ['fps', 'Klasik FPS', 'Fareyle bak, nişangâhla etkileş'],
  ];
  const wrap = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Kontrol modu', 'data-testid': `${prefix}-picker` });
  const buttons = opts.map(([m, title, sub]) => {
    const b = h('button', { class: 'seg-btn', type: 'button', role: 'radio', 'data-testid': `${prefix}-${m}` }, h('b', null, title), h('small', null, sub));
    b.addEventListener('click', () => {
      sync(m);
      onPick(m);
    });
    return [m, b] as const;
  });
  const sync = (m: ControlMode) => {
    for (const [k, b] of buttons) {
      b.classList.toggle('on', k === m);
      b.setAttribute('aria-checked', String(k === m));
    }
  };
  sync(current);
  wrap.append(...buttons.map((x) => x[1]));
  return wrap;
}

/** Ayarlar panelinin içeriği. `initial` kopyalanır; her değişiklikte `onChange` yeni nesne alır. */
export function buildSettings(initial: Settings, onChange: (s: Settings) => void, start: SettingsTab = 'control'): HTMLElement {
  let s: Settings = { ...initial };
  const apply = () => onChange({ ...s });
  const syncers: (() => void)[] = [];

  const slider = (label: string, key: NumKey, min: number, max: number, step: number, fmt: (v: number) => string, testid: string) => {
    const out = h('output', null, fmt(s[key]));
    const input = h('input', { type: 'range', min, max, step, value: s[key], 'data-testid': testid, 'aria-label': label });
    input.addEventListener('input', () => {
      s[key] = Number(input.value);
      out.textContent = fmt(s[key]);
      apply();
    });
    syncers.push(() => {
      input.value = String(s[key]);
      out.textContent = fmt(s[key]);
    });
    return h('label', { class: 'set-row' }, h('span', null, label), input, out);
  };

  const check = (label: string, key: BoolKey, testid: string, note = '') => {
    const input = h('input', { type: 'checkbox', 'data-testid': testid });
    input.checked = s[key];
    input.addEventListener('change', () => {
      s[key] = input.checked;
      apply();
    });
    syncers.push(() => (input.checked = s[key]));
    return h('label', { class: 'set-row check' }, input, h('span', null, label, note ? h('small', { class: 'dim' }, ` ${note}`) : null));
  };

  const select = (label: string, key: SelectKey, options: [string, string][], testid: string) => {
    const sel = h('select', { 'data-testid': testid, 'aria-label': label }, ...options.map(([v, t]) => h('option', { value: v }, t)));
    sel.value = String(s[key]);
    sel.addEventListener('change', () => {
      const v = key === 'fpsLimit' ? Number(sel.value) : sel.value;
      s = { ...s, [key]: v };
      apply();
    });
    syncers.push(() => (sel.value = String(s[key])));
    return h('label', { class: 'set-row' }, h('span', null, label), sel);
  };

  const quality = h('select', { 'data-testid': 'set-quality', 'aria-label': 'Kalite ön ayarı' }, ...([['low', 'Düşük'], ['medium', 'Orta'], ['high', 'Yüksek'], ['ultra', 'Ultra']] as const).map(([v, t]) => h('option', { value: v }, t)));
  quality.value = s.quality;
  quality.addEventListener('change', () => {
    s = applyPreset(s, quality.value as QualityPreset);
    syncers.forEach((f) => f());
    apply();
  });

  const picker = controlModePicker(s.controlMode, (m) => {
    s.controlMode = m;
    apply();
  }, 'set-ctl');

  const control = h(
    'div',
    { class: 'settings', 'data-pane': 'control' },
    picker,
    slider('Bakış hassasiyeti', 'sensitivity', 0.3, 2.5, 0.1, (v) => v.toFixed(1), 'set-sens'),
    slider('Kamera yumuşatma', 'smoothing', 0, 1, 0.05, pct, 'set-smoothing'),
    slider('Görüş açısı', 'fov', 60, 95, 1, (v) => `${v}°`, 'set-fov'),
    select('Sürükleme yönü (imleç modu)', 'dragStyle', [['grab', 'Sahneyi tut ve çek'], ['camera', 'Kamerayı yönlendir']], 'set-drag'),
    check('Dikey bakışı ters çevir', 'invertY', 'set-invert'),
    check('Hızlı dönüş animasyonu (Q / R)', 'quickTurnAnim', 'set-quickturn'),
    check('Etkileşim yardımı', 'interactAssist', 'set-assist', '— yakındaki nesneyi otomatik önerir'),
    check('Seçince kamerayı çevir (F)', 'focusAssist', 'set-focus'),
    check('Kamera hareketini azalt', 'reducedMotion', 'set-reduced', '— sallanma ve geçişler kapalı'),
    select('Dokunmatik kontroller', 'touch', [['auto', 'Otomatik'], ['on', 'Açık'], ['off', 'Kapalı']], 'set-touch'),
  );

  const graphics = h(
    'div',
    { class: 'settings', 'data-pane': 'graphics' },
    h('label', { class: 'set-row' }, h('span', null, 'Kalite ön ayarı'), quality),
    slider('Çözünürlük ölçeği', 'renderScale', 0.5, 1, 0.05, pct, 'set-scale'),
    check('Dinamik çözünürlük', 'dynamicRes', 'set-dynres', '— kare hızı düşünce ölçeği azaltır'),
    select('Gölgeler', 'shadows', [['off', 'Kapalı'], ['low', 'Normal'], ['high', 'Yüksek']], 'set-shadows'),
    select('Işıklandırma', 'lighting', [['low', 'Düşük'], ['medium', 'Orta'], ['high', 'Yüksek'], ['ultra', 'Ultra']], 'set-lighting'),
    select('Doku kalitesi', 'textures', [['low', 'Düşük'], ['medium', 'Orta'], ['high', 'Yüksek']], 'set-textures'),
    check('Kenar yumuşatma', 'antialias', 'set-aa', '— sayfa yenilenince uygulanır'),
    check('Ortam efektleri', 'effects', 'set-effects', '— toz parçacıkları, parıltılar, kenar karartma'),
    slider('Parlaklık', 'brightness', 0.7, 1.6, 0.05, pct, 'set-brightness'),
    select('Kare hızı sınırı', 'fpsLimit', FPS_LIMITS.map((v) => [String(v), v === 0 ? 'Sınırsız' : `${v} FPS`] as [string, string]), 'set-fps'),
    h('p', { class: 'dim set-note' }, 'Tarayıcı, ekranınızın yenileme hızından daha fazla kare gösteremez.'),
    check('Performans göstergesi', 'perfOverlay', 'set-perf'),
  );

  const audio = h(
    'div',
    { class: 'settings', 'data-pane': 'audio' },
    slider('Ana ses', 'master', 0, 1, 0.05, pct, 'set-master'),
    slider('Müzik ve ortam', 'music', 0, 1, 0.05, pct, 'set-music'),
    slider('Efektler', 'sfx', 0, 1, 0.05, pct, 'set-sfx'),
    check('Sesi kapat', 'muted', 'set-mute'),
  );

  const panes: Record<SettingsTab, HTMLElement> = { control, graphics, audio };
  const names: [SettingsTab, string][] = [['control', 'Kontrol'], ['graphics', 'Grafik'], ['audio', 'Ses']];
  const tabs = names.map(([id, name]) => {
    const b = h('button', { class: 'tab', type: 'button', role: 'tab', 'data-testid': `tab-${id}` }, name);
    b.addEventListener('click', () => show(id));
    return [id, b] as const;
  });
  const show = (id: SettingsTab) => {
    for (const [k, b] of tabs) {
      b.classList.toggle('on', k === id);
      b.setAttribute('aria-selected', String(k === id));
    }
    for (const k of Object.keys(panes) as SettingsTab[]) panes[k].classList.toggle('hidden', k !== id);
  };
  show(start);
  return h('div', null, h('div', { class: 'tabs', role: 'tablist' }, ...tabs.map((t) => t[1])), control, graphics, audio, h('p', { class: 'dim' }, 'Ayarlar otomatik kaydedilir.'));
}
