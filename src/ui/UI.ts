import { h, clear, append } from './dom';
import type { GameMode, RoomId } from '../core/types';
import { LAB_META, LAB_ORDER, ROOM_NAMES } from '../core/types';
import { CONTROLS, HOW_TO_PLAY, TAGLINE } from '../content/story';
import { ALL_ITEMS, getClue, getItem } from '../content';
import type { ClueDef, PuzzleDef } from '../content/types';
import type { Settings } from '../state/settings';
import type { LearningScope, Progress } from '../state/progress';
import type { ResultsData } from '../state/results';
import { buildPeriodicTable } from './puzzles/chemistry';

export interface UIHandlers {
  newGame(mode: GameMode, scope: LearningScope): void;
  continueGame(): void;
  resume(): void;
  restart(): void;
  toMenu(): void;
  settingsChanged(s: Settings): void;
  hint(): void;
  openInventory(): void;
  closeInventory(): void;
  pause(): void;
  switchToLearning(): void;
  nextHintFor(id: string): void;
  uiClick(): void;
  closeOverlay(): void;
}

export interface HudState {
  room: RoomId;
  objective: string;
  timeText: string | null;
  timeWarn: 'none' | 'low' | 'critical';
  cardsHave: boolean[];
  cardsIn: boolean[];
  hintsText: string;
  progressText: string;
  mode: GameMode;
}

export class UI {
  readonly root: HTMLElement;
  readonly hudEl: HTMLElement;
  private menuEl: HTMLElement;
  private toastBox: HTMLElement;
  private promptEl: HTMLElement;
  private crosshair: HTMLElement;
  private panels: HTMLElement[] = [];
  private flash: HTMLElement;
  private hudRefs!: { room: HTMLElement; obj: HTMLElement; time: HTMLElement; cards: HTMLElement[]; hints: HTMLElement; prog: HTMLElement; mode: HTMLElement };
  settings: Settings;

  constructor(parent: HTMLElement, private handlers: UIHandlers, settings: Settings, private progress: Progress) {
    this.settings = settings;
    this.root = h('div', { id: 'ui-root' });
    parent.appendChild(this.root);
    this.hudEl = this.buildHud();
    this.toastBox = h('div', { class: 'toasts', 'aria-live': 'polite', 'data-testid': 'toasts' });
    this.promptEl = h('div', { class: 'prompt hidden', 'data-testid': 'prompt' });
    this.crosshair = h('div', { class: 'crosshair hidden', 'data-testid': 'crosshair' });
    this.flash = h('div', { class: 'flash' });
    this.menuEl = h('div', { class: 'menu hidden', 'data-testid': 'main-menu' });
    this.root.append(this.hudEl, this.crosshair, this.promptEl, this.toastBox, this.flash, this.menuEl);
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.panels.length && !(this.top()?.dataset.nokey === '1')) {
        e.stopPropagation();
        this.closeTop();
      }
    }, true);
  }

  // ================================================================ yardımcılar
  private btn(label: string, fn: () => void, cls = 'btn', testid = ''): HTMLButtonElement {
    const b = h('button', { class: cls, type: 'button', 'data-testid': testid || null }, label);
    b.addEventListener('click', () => {
      this.handlers.uiClick();
      fn();
    });
    return b;
  }

  top(): HTMLElement | undefined {
    return this.panels[this.panels.length - 1];
  }
  get hasPanel(): boolean {
    return this.panels.length > 0;
  }

  /** Genel panel/diyalog. */
  panel(title: string, content: Node[], opts: { testid?: string; wide?: boolean; onClose?: () => void; closable?: boolean; cls?: string; nokey?: boolean } = {}): HTMLElement {
    const ov = h('div', { class: `overlay panel-overlay ${opts.cls ?? ''}`, 'data-testid': opts.testid ?? 'panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
    if (opts.nokey) ov.dataset.nokey = '1';
    const card = h('div', { class: `panel ${opts.wide ? 'wide' : ''}` });
    const head = h('div', { class: 'panel-head' }, h('h2', null, title));
    if (opts.closable !== false) head.append(this.btn('✕', () => this.closeTop(), 'btn ghost small', 'panel-close'));
    card.append(head, ...content);
    ov.append(card);
    (ov as HTMLElement & { _onClose?: () => void })._onClose = opts.onClose;
    this.root.append(ov);
    this.panels.push(ov);
    const first = card.querySelector('button.primary, button') as HTMLElement | null;
    first?.focus({ preventScroll: true });
    return ov;
  }

  closeTop(): void {
    const p = this.panels.pop() as (HTMLElement & { _onClose?: () => void }) | undefined;
    if (!p) return;
    p.remove();
    p._onClose?.();
  }

  closeAll(): void {
    while (this.panels.length) this.closeTop();
  }

  // ================================================================ ana menü
  showMenu(hasSave: boolean): void {
    this.hideHud();
    this.menuEl.classList.remove('hidden');
    clear(this.menuEl);
    const save = this.progress.peek();
    const info = hasSave && save.ok ? `${save.data.mode === 'escape' ? 'Kaçış' : 'Öğrenme'} modu · ${Object.values(save.data.stats).filter((s) => s.done).length}/25 bulmaca` : '';
    this.menuEl.append(
      h(
        'div',
        { class: 'menu-card' },
        h('div', { class: 'logo' }, h('div', { class: 'logo-top' }, 'SCIENCE'), h('div', { class: 'logo-bot' }, 'LOCKDOWN')),
        h('div', { class: 'tagline' }, TAGLINE),
        h(
          'nav',
          { class: 'menu-list', 'aria-label': 'Ana menü' },
          this.btn('Yeni Oyun', () => this.showNewGame(), 'btn big primary', 'menu-new'),
          this.menuContinue(hasSave, info),
          this.btn('Öğrenme Modu', () => this.showLearning(), 'btn big', 'menu-learning'),
          this.btn('Nasıl Oynanır?', () => this.showHowTo(), 'btn big', 'menu-howto'),
          this.btn('Ayarlar', () => this.showSettings(), 'btn big', 'menu-settings'),
          this.btn('Hakkında', () => this.showAbout(), 'btn big', 'menu-about'),
        ),
        h('div', { class: 'menu-foot' }, '9. sınıf Matematik · Fizik · Biyoloji · Kimya'),
      ),
    );
  }

  private menuContinue(hasSave: boolean, info: string): HTMLElement {
    const b = this.btn('Devam Et', () => this.handlers.continueGame(), 'btn big', 'menu-continue');
    b.disabled = !hasSave;
    if (info) b.append(h('small', null, info));
    if (!hasSave) b.title = 'Kayıtlı oyun yok';
    return b;
  }

  hideMenu(): void {
    this.menuEl.classList.add('hidden');
  }

  private confirmNew(mode: GameMode, scope: LearningScope): void {
    const go = () => this.handlers.newGame(mode, scope);
    if (!this.progress.hasSave()) return go();
    this.panel(
      'Mevcut kayıt silinsin mi?',
      [
        h('p', null, 'Yeni bir oyun başlatmak mevcut kayıtlı oyunun üzerine yazacak.'),
        h('div', { class: 'row center' }, this.btn('İptal', () => this.closeTop(), 'btn ghost', 'confirm-no'), this.btn('Yeni Oyun Başlat', () => { this.closeAll(); go(); }, 'btn danger', 'confirm-yes')),
      ],
      { testid: 'confirm-new' },
    );
  }

  showNewGame(): void {
    this.panel(
      'Yeni Oyun',
      [
        h(
          'div',
          { class: 'mode-grid' },
          h('div', { class: 'mode-card' }, h('h3', null, '⏱ Kaçış Modu'), h('p', null, '40 dakika içinde tüm bölümleri çözüp kaçın. İpucu hakkı sınırlıdır; puan ve yıldız kazanırsınız.'), this.btn('Kaçış Modunu Başlat', () => this.confirmNew('escape', 'all'), 'btn primary', 'start-escape')),
          h('div', { class: 'mode-card' }, h('h3', null, '📘 Öğrenme Modu'), h('p', null, 'Süre yok, ipucu sınırsız. İstediğiniz bölümden başlayın ve bulmacaları tekrar çözün.'), this.btn('Öğrenme Modunu Seç', () => { this.closeTop(); this.showLearning(); }, 'btn', 'goto-learning')),
        ),
      ],
      { testid: 'new-game', wide: true },
    );
  }

  showLearning(): void {
    const scopes: [LearningScope, string, string][] = [['all', 'Tüm Bölümler', '#e8e8e8'], ...LAB_ORDER.map<[LearningScope, string, string]>((l) => [l, LAB_META[l].name, LAB_META[l].color])];
    this.panel(
      'Öğrenme Modu',
      [
        h('p', null, 'Süre yok · sınırsız ipucu · çözülmüş bulmacaları tekrar oynayabilirsiniz. Nereden başlamak istersiniz?'),
        h('div', { class: 'lab-grid' }, ...scopes.map(([s, n, c]) => h('button', { class: 'lab-card', style: `--c:${c}`, type: 'button', 'data-testid': `learn-${s}`, onclick: () => { this.handlers.uiClick(); this.confirmNew('learning', s); } }, h('b', null, n), h('small', null, s === 'all' ? 'Başlangıç koridorundan' : 'Doğrudan bölüme girin')))),
      ],
      { testid: 'learning-select', wide: true },
    );
  }

  showHowTo(): void {
    this.panel('Nasıl Oynanır?', [h('div', { class: 'howto' }, ...HOW_TO_PLAY.map((s) => h('div', { class: 'howto-item' }, h('b', null, s.title), h('p', null, s.text)))), this.controlsTable()], { testid: 'howto', wide: true });
  }

  controlsTable(): HTMLElement {
    return h('table', { class: 'controls-table', 'data-testid': 'controls-table' }, ...CONTROLS.map(([k, v]) => h('tr', null, h('td', null, h('kbd', null, k)), h('td', null, v))));
  }

  showControls(): void {
    this.panel('Kontroller', [this.controlsTable(), h('p', { class: 'dim' }, 'Dokunmatik cihazlarda: sol joystick ile yürüyün, sağ tarafı sürükleyerek bakın, EYLEM düğmesiyle etkileşin.')], { testid: 'controls' });
  }

  showAbout(): void {
    this.panel('Hakkında', [
      h('p', null, 'SCIENCE LOCKDOWN, 9. sınıf düzeyinde Matematik, Fizik, Biyoloji ve Kimya konularını bir kaçış odası macerasıyla pekiştiren, tarayıcıda çalışan 3D bir eğitim oyunudur.'),
      h('p', null, 'Tüm görseller ve sesler oyun içinde üretilir; dış sunucu, hesap veya ücretli servis gerekmez. İlerlemeniz yalnız bu tarayıcıda (localStorage) saklanır.'),
      h('p', { class: 'dim' }, 'Three.js · TypeScript · Vite · Web Audio API'),
    ], { testid: 'about' });
  }

  // ================================================================ ayarlar
  showSettings(): void {
    const s: Settings = { ...this.settings }; // panel'e özel çalışma kopyası (Game her değişiklikte yeni nesne üretir)
    const apply = () => this.handlers.settingsChanged({ ...s });
    const slider = (label: string, key: 'master' | 'music' | 'sfx' | 'renderScale' | 'sensitivity' | 'fov', min: number, max: number, step: number, fmt: (v: number) => string, testid: string) => {
      const out = h('output', null, fmt(s[key]));
      const input = h('input', { type: 'range', min, max, step, value: s[key], 'data-testid': testid, 'aria-label': label }) as HTMLInputElement;
      input.addEventListener('input', () => {
        (s[key] as number) = Number(input.value);
        out.textContent = fmt(s[key]);
        apply();
      });
      return h('label', { class: 'set-row' }, h('span', null, label), input, out);
    };
    const check = (label: string, key: 'muted' | 'invertY' | 'reducedMotion', testid: string) => {
      const input = h('input', { type: 'checkbox', checked: s[key], 'data-testid': testid }) as HTMLInputElement;
      input.checked = s[key];
      input.addEventListener('change', () => {
        s[key] = input.checked;
        apply();
      });
      return h('label', { class: 'set-row check' }, input, h('span', null, label));
    };
    const select = <K extends 'quality' | 'touch'>(label: string, key: K, options: [string, string][], testid: string) => {
      const sel = h('select', { 'data-testid': testid, 'aria-label': label }, ...options.map(([v, t]) => h('option', { value: v, selected: s[key] === v }, t))) as HTMLSelectElement;
      sel.value = String(s[key]);
      sel.addEventListener('change', () => {
        (s[key] as string) = sel.value;
        apply();
      });
      return h('label', { class: 'set-row' }, h('span', null, label), sel);
    };
    const pct = (v: number) => `${Math.round(v * 100)}%`;
    this.panel(
      'Ayarlar',
      [
        h('div', { class: 'settings' }, h('h4', null, 'Ses'), slider('Ana ses', 'master', 0, 1, 0.05, pct, 'set-master'), slider('Müzik', 'music', 0, 1, 0.05, pct, 'set-music'), slider('Efektler', 'sfx', 0, 1, 0.05, pct, 'set-sfx'), check('Sesi kapat', 'muted', 'set-mute'),
          h('h4', null, 'Görüntü'), select('Kalite', 'quality', [['low', 'Düşük'], ['medium', 'Orta'], ['high', 'Yüksek'], ['ultra', 'Ultra']], 'set-quality'), slider('Çözünürlük ölçeği', 'renderScale', 0.5, 1, 0.05, pct, 'set-scale'), slider('Görüş açısı', 'fov', 60, 95, 1, (v) => `${v}°`, 'set-fov'), check('Hareketi azalt (kamera sallanması kapalı)', 'reducedMotion', 'set-reduced'),
          h('h4', null, 'Kontrol'), slider('Fare / bakış hassasiyeti', 'sensitivity', 0.3, 2.5, 0.1, (v) => v.toFixed(1), 'set-sens'), check('Dikey bakışı ters çevir', 'invertY', 'set-invert'), select('Dokunmatik kontroller', 'touch', [['auto', 'Otomatik'], ['on', 'Açık'], ['off', 'Kapalı']], 'set-touch')),
        h('p', { class: 'dim' }, 'Ayarlar otomatik kaydedilir.'),
      ],
      { testid: 'settings', wide: true },
    );
  }

  // ================================================================ giriş / bitiş sinematiği
  showIntro(lines: string[], onDone: () => void): void {
    const box = h('div', { class: 'cine-lines', 'aria-live': 'polite' });
    let i = 0;
    let done = false;
    const ov = h('div', { class: 'overlay cine', 'data-testid': 'intro', tabindex: 0 }, h('div', { class: 'cine-title' }, 'SCIENCE LOCKDOWN'), box, h('div', { class: 'cine-skip dim' }, 'Devam: tıklayın / Boşluk · Atla: Esc'));
    this.root.append(ov);
    ov.focus();
    const finish = () => {
      if (done) return;
      done = true;
      clearInterval(timer);
      window.removeEventListener('keydown', key, true);
      ov.remove();
      onDone();
    };
    const next = () => {
      if (i >= lines.length) return finish();
      box.append(h('p', { class: 'cine-line' }, lines[i]));
      i++;
    };
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        finish();
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', key, true);
    ov.addEventListener('click', next);
    next();
    const timer = window.setInterval(next, 3600);
  }

  showEnding(lines: string[], onDone: () => void): void {
    const box = h('div', { class: 'cine-lines' });
    const ov = h('div', { class: 'overlay cine ending', 'data-testid': 'ending', tabindex: 0 }, h('div', { class: 'cine-title' }, 'KAÇTINIZ!'), box, h('div', { class: 'cine-skip dim' }, 'Devam: tıklayın / Boşluk'));
    this.root.append(ov);
    ov.focus();
    let i = 0;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearInterval(timer);
      window.removeEventListener('keydown', key, true);
      ov.remove();
      onDone();
    };
    const next = () => {
      if (i >= lines.length) return finish();
      box.append(h('p', { class: 'cine-line' }, lines[i]));
      i++;
    };
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        next();
      }
    };
    window.addEventListener('keydown', key, true);
    ov.addEventListener('click', next);
    next();
    const timer = window.setInterval(next, 3200);
  }

  // ================================================================ HUD
  private buildHud(): HTMLElement {
    const room = h('div', { class: 'hud-room', 'data-testid': 'hud-room' });
    const obj = h('div', { class: 'hud-obj', 'data-testid': 'hud-objective' });
    const mode = h('div', { class: 'hud-mode' });
    const time = h('div', { class: 'hud-time', 'data-testid': 'hud-timer' });
    const cards = LAB_ORDER.map((l) => h('div', { class: 'card-pip', style: `--c:${LAB_META[l].color}`, title: LAB_META[l].cardName, 'data-testid': `card-${l}` }, LAB_META[l].short.slice(0, 1)));
    const hints = h('div', { class: 'hud-hints', 'data-testid': 'hud-hints' });
    const prog = h('div', { class: 'hud-prog', 'data-testid': 'hud-progress' });
    this.hudRefs = { room, obj, time, cards, hints, prog, mode };
    const left = h('div', { class: 'hud-left' }, room, obj, prog);
    const right = h('div', { class: 'hud-right' }, h('div', { class: 'card-row', 'aria-label': 'Erişim kartları' }, ...cards), hints, mode);
    const keys = h('div', { class: 'hud-keys' }, h('button', { class: 'hud-btn', type: 'button', 'data-testid': 'hud-inventory', onclick: () => this.handlers.openInventory() }, 'Envanter [Tab]'), h('button', { class: 'hud-btn', type: 'button', 'data-testid': 'hud-hint', onclick: () => this.handlers.hint() }, 'İpucu [H]'), h('button', { class: 'hud-btn', type: 'button', 'data-testid': 'hud-pause', onclick: () => this.handlers.pause() }, 'Duraklat [Esc]'));
    return h('div', { class: 'hud hidden', 'data-testid': 'hud' }, left, h('div', { class: 'hud-center' }, time), right, keys);
  }

  showHud(): void {
    this.hudEl.classList.remove('hidden');
    this.crosshair.classList.remove('hidden');
  }
  hideHud(): void {
    this.hudEl.classList.add('hidden');
    this.crosshair.classList.add('hidden');
    this.setPrompt(null);
  }

  updateHud(s: HudState): void {
    const r = this.hudRefs;
    r.room.textContent = ROOM_NAMES[s.room];
    if (r.obj.textContent !== s.objective) r.obj.textContent = s.objective;
    r.time.textContent = s.timeText ?? '∞  ÖĞRENME';
    r.time.className = `hud-time ${s.timeWarn}`;
    r.cards.forEach((c, i) => {
      c.classList.toggle('have', s.cardsHave[i]);
      c.classList.toggle('in', s.cardsIn[i]);
    });
    r.hints.textContent = s.hintsText;
    r.prog.textContent = s.progressText;
    r.mode.textContent = s.mode === 'escape' ? 'KAÇIŞ MODU' : 'ÖĞRENME MODU';
  }

  setPrompt(text: string | null, name = ''): void {
    if (!text) {
      this.promptEl.classList.add('hidden');
      this.crosshair.classList.remove('active');
      return;
    }
    this.promptEl.classList.remove('hidden');
    this.crosshair.classList.add('active');
    clear(this.promptEl);
    this.promptEl.append(h('div', { class: 'prompt-name' }, name), h('div', { class: 'prompt-act' }, text));
  }

  toast(msg: string, kind: 'info' | 'ok' | 'warn' | 'bad' = 'info', ms = 3800): void {
    const t = h('div', { class: `toast ${kind}`, role: 'status' }, msg);
    this.toastBox.append(t);
    while (this.toastBox.children.length > 4) this.toastBox.firstChild?.remove();
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 400);
    }, ms);
  }

  flashScreen(color = '#fff'): void {
    this.flash.style.background = color;
    this.flash.classList.remove('go');
    void this.flash.offsetWidth;
    this.flash.classList.add('go');
  }

  // ================================================================ duraklatma
  showPause(): void {
    this.panel(
      'Duraklatıldı',
      [
        h('div', { class: 'pause-list' }, this.btn('Devam Et', () => { this.closeAll(); this.handlers.resume(); }, 'btn big primary', 'pause-resume'), this.btn('Ayarlar', () => this.showSettings(), 'btn big', 'pause-settings'), this.btn('Kontroller', () => this.showControls(), 'btn big', 'pause-controls'), this.btn('Yeniden Başlat', () => this.confirmRestart(), 'btn big', 'pause-restart'), this.btn('Ana Menü', () => this.confirmMenu(), 'btn big', 'pause-menu')),
      ],
      { testid: 'pause', closable: false, onClose: () => undefined },
    );
  }

  private confirmRestart(): void {
    this.panel('Yeniden başlatılsın mı?', [h('p', null, 'Bu oyundaki tüm ilerlemeniz silinir ve aynı modda baştan başlanır.'), h('div', { class: 'row center' }, this.btn('Vazgeç', () => this.closeTop(), 'btn ghost', 'restart-no'), this.btn('Yeniden Başlat', () => { this.closeAll(); this.handlers.restart(); }, 'btn danger', 'restart-yes'))], { testid: 'confirm-restart' });
  }

  private confirmMenu(): void {
    this.panel('Ana menüye dönülsün mü?', [h('p', null, 'İlerlemeniz otomatik olarak kaydedildi; "Devam Et" ile kaldığınız yerden sürdürebilirsiniz.'), h('div', { class: 'row center' }, this.btn('Vazgeç', () => this.closeTop(), 'btn ghost', 'menu-no'), this.btn('Ana Menü', () => { this.closeAll(); this.handlers.toMenu(); }, 'btn primary', 'menu-yes'))], { testid: 'confirm-menu' });
  }

  // ================================================================ envanter ve notlar
  showInventory(): void {
    const p = this.progress;
    const items = p.data.items.map((id) => getItem(id)).filter(Boolean);
    const cardsAll = ALL_ITEMS.filter((i) => i.card);
    const slots = h(
      'div',
      { class: 'inv-items', 'data-testid': 'inv-items' },
      items.length ? items.map((i) => h('div', { class: `inv-item ${i!.card ? 'card' : ''}`, 'data-testid': `inv-${i!.id}` }, h('span', { class: 'glyph' }, i!.glyph), h('div', null, h('b', null, i!.name), h('small', null, i!.desc)))) : h('div', { class: 'dim' }, 'Envanterde eşya yok. Bulmacaları çözerek parça kazanın.'),
    );
    const cardRow = h('div', { class: 'inv-cards' }, ...cardsAll.map((c) => h('div', { class: `inv-card ${p.data.cardsInserted.includes(c.id) ? 'in' : p.hasItem(c.id) ? 'have' : ''}`, style: `--c:${LAB_META[c.lab!].color}` }, c.glyph, h('small', null, LAB_META[c.lab!].short))));
    const notes = p.data.notes.map((id) => getClue(id)).filter((c): c is ClueDef => !!c);
    const noteList = h('div', { class: 'inv-notes', 'data-testid': 'inv-notes' }, notes.length ? notes.map((c) => h('details', { class: 'clue-note' }, h('summary', null, `📄 ${c.title}`, h('small', { class: 'dim' }, ` · ${c.lab === 'final' ? 'Genel' : LAB_META[c.lab].short}`)), h('div', { class: 'clue-text', 'data-testid': `note-${c.id}` }, c.text))) : h('div', { class: 'dim' }, 'Henüz not bulmadınız. Odalardaki notları, posterleri ve ekranları inceleyin.'));
    this.panel('Envanter ve Notlar', [h('h4', null, 'Erişim Kartları'), cardRow, h('h4', null, 'Eşyalar'), slots, h('h4', null, `Notlar (${notes.length})`), noteList], { testid: 'inventory', wide: true, onClose: () => this.handlers.closeInventory() });
  }

  // ================================================================ not / ipucu görüntüleyici
  showClue(c: ClueDef, isNew: boolean): void {
    this.panel(c.title, [h('div', { class: `clue-view ${c.style ?? 'note'}`, 'data-testid': 'clue-text' }, c.text.split('\n').map((l) => h('p', null, l))), h('div', { class: 'dim' }, isNew ? '✔ Not envanterinize eklendi (Tab).' : 'Bu not envanterinizde kayıtlı.'), h('div', { class: 'row center' }, this.btn('Tamam', () => this.closeTop(), 'btn primary', 'clue-ok'))], { testid: 'clue', onClose: () => this.handlers.closeOverlay() });
  }

  showMessage(title: string, lines: (string | Node)[], testid = 'message'): void {
    this.panel(title, [...lines.map((l) => (typeof l === 'string' ? h('p', null, l) : l)), h('div', { class: 'row center' }, this.btn('Tamam', () => this.closeTop(), 'btn primary', 'msg-ok'))], { testid, onClose: () => this.handlers.closeOverlay() });
  }

  showPeriodicRef(): void {
    this.panel('Periyodik Sistem (ilk 36 element)', [buildPeriodicTable(undefined, null), h('p', { class: 'dim' }, 'Periyot = katman sayısı · A grubu numarası = değerlik elektron sayısı.'), h('div', { class: 'row center' }, this.btn('Kapat', () => this.closeTop(), 'btn primary', 'ptable-ok'))], { testid: 'ptable-ref', wide: true, onClose: () => this.handlers.closeOverlay() });
  }

  /** Dünyadan ipucu iste: açık bulmaca için kademeli ipucu paneli. */
  showHintPanel(def: PuzzleDef, mode: 'escape' | 'learning'): void {
    const p = this.progress;
    const box = h('div', { class: 'hint-panel', 'data-testid': 'hint-panel' });
    const render = () => {
      clear(box);
      const lv = p.hintLevel(def.id);
      append(box, [h('p', { class: 'dim' }, `${def.stationName} — ${def.title}`)]);
      for (let i = 0; i < lv; i++) box.append(h('div', { class: 'hint' }, h('b', null, `İpucu ${i + 1}: `), def.hints[i]));
      const left = p.hintsLeft();
      const more = this.btn(lv >= 3 ? 'Tüm ipuçları açıldı' : left <= 0 ? 'İpucu hakkınız bitti' : `Sonraki ipucunu aç (${lv + 1}/3)${mode === 'escape' ? ` · kalan hak: ${left}` : ''}`, () => { this.handlers.nextHintFor(def.id); render(); }, 'btn', 'hint-more');
      more.disabled = lv >= 3 || left <= 0;
      box.append(more);
    };
    render();
    this.panel('İpucu', [box, h('div', { class: 'row center' }, this.btn('Kapat', () => this.closeTop(), 'btn primary', 'hint-close'))], { testid: 'hint-modal', onClose: () => this.handlers.closeOverlay() });
  }

  // ================================================================ sonuçlar
  showResults(r: ResultsData, onMenu: () => void, onAgain: () => void, opts: { title?: string; extra?: Node[] } = {}): void {
    const stars = h('div', { class: 'stars', 'data-testid': 'stars', 'aria-label': `${r.stars} yıldız` }, ...[1, 2, 3].map((i) => h('span', { class: i <= r.stars ? 'on' : '' }, '★')));
    const rows = r.labs.map((l) => h('div', { class: 'perf-row', style: `--c:${l.color}` }, h('span', { class: 'perf-name' }, l.name), h('div', { class: 'perf-bar' }, h('div', { class: 'perf-fill', style: `width:${l.percent}%` })), h('span', { class: 'perf-pct' }, `%${l.percent}`), h('small', { class: 'dim' }, `${l.solved}/${l.total} · ${l.wrong} yanlış · ${l.hints} ipucu`)));
    const review = r.review.length ? h('div', { class: 'review' }, h('h4', null, 'Tekrar etmeniz önerilen konular'), h('ul', null, ...r.review.map((x) => h('li', null, h('b', { style: `color:${LAB_META[x.lab].color}` }, `${LAB_META[x.lab].short}: `), x.topic, h('small', { class: 'dim' }, ` — ${x.reason}`))))) : h('p', { class: 'ok-text' }, 'Harika! Tekrar önerilen konu yok.');
    this.panel(
      opts.title ?? (r.escaped ? 'Tesisten Kaçtınız! 🎉' : 'Sonuçlar'),
      [
        stars,
        h('div', { class: 'res-grid', 'data-testid': 'results' }, this.stat('Süre', r.timeText), this.stat('Toplam Puan', `${r.score}`, r.mode === 'escape' ? `maks. ${r.maxScore} + süre bonusu` : `maks. ${r.maxScore}`), this.stat('Çözülen', `${r.solved}/${r.totalPuzzles}`), this.stat('Yanlış Deneme', String(r.wrong)), this.stat('İpucu', String(r.hints)), r.mode === 'escape' && r.escaped ? this.stat('Süre Bonusu', `+${r.timeBonus}`) : this.stat('Mod', r.mode === 'escape' ? 'Kaçış' : 'Öğrenme')),
        h('h4', null, 'Bölüm Performansı'),
        h('div', { class: 'perf', 'data-testid': 'perf' }, ...rows),
        review,
        ...(opts.extra ?? []),
        h('div', { class: 'row center' }, this.btn('Yeniden Oyna', onAgain, 'btn primary', 'res-again'), this.btn('Ana Menü', onMenu, 'btn', 'res-menu')),
      ],
      { testid: 'results-panel', wide: true, closable: false, nokey: true },
    );
  }

  private stat(label: string, value: string, sub = ''): HTMLElement {
    return h('div', { class: 'stat' }, h('small', null, label), h('b', null, value), sub ? h('small', { class: 'dim' }, sub) : null);
  }

  showGameOver(onRetry: () => void, onLearn: () => void, onMenu: () => void, summary: string): void {
    this.panel('Süre Doldu!', [h('p', null, 'Kaçış süresi bitti ve tesis kilitli kaldı. Ama öğrendikleriniz sizinle.'), h('p', { class: 'dim' }, summary), h('div', { class: 'row center wrap' }, this.btn('Baştan Dene (Kaçış Modu)', onRetry, 'btn primary', 'go-retry'), this.btn('Öğrenme Modunda Devam Et', onLearn, 'btn', 'go-learn'), this.btn('Ana Menü', onMenu, 'btn ghost', 'go-menu'))], { testid: 'gameover', closable: false, nokey: true });
  }

  /** Dünyadaki bir bulmaca engeli için kısa bilgilendirme. */
  lockedStation(def: PuzzleDef, needName: string, prevName: string): void {
    this.showMessage(`${def.stationName} kilitli`, [`Bu istasyonu çalıştırmak için "${needName}" eşyası gerekir.`, `Önceki istasyonu (${prevName}) çözerek bu parçayı kazanın.`], 'locked-station');
  }

  isModalLike(): boolean {
    return this.panels.length > 0;
  }
}
