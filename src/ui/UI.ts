import { h, clear, append } from './dom';
import type { GameMode, RoomId } from '../core/types';
import { LAB_META, LAB_ORDER, MODE_NAMES, ROOM_NAMES } from '../core/types';
import { PerfOverlay, StealthHud } from './hudExtras';
import { CONTROLS, HOW_TO_PLAY, TAGLINE } from '../content/story';
import { ALL_ITEMS, getClue, getItem } from '../content';
import type { ClueDef, PuzzleDef } from '../content/types';
import type { Settings } from '../state/settings';
import type { LearningScope, Progress } from '../state/progress';
import type { ResultsData } from '../state/results';
import { buildPeriodicTable } from './puzzles/chemistry';
import { buildSettings, controlModePicker } from './settingsPanel';
import { SECRET_IDS } from '../content/facility';
import type { ControlMode } from '../state/settings';

export interface UIHandlers {
  newGame(mode: GameMode, scope: LearningScope, timePressure?: boolean): void;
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
  combine(a: string, b: string): string | null;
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
  private promptKey = '';
  readonly stealth = new StealthHud();
  readonly perf = new PerfOverlay();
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
    this.root.append(this.stealth.el, this.hudEl, this.crosshair, this.promptEl, this.toastBox, this.flash, this.menuEl, this.perf.el);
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
    const info = hasSave && save.ok ? `${MODE_NAMES[save.data.mode]} modu · ${Object.values(save.data.stats).filter((s) => s.done).length}/25 bulmaca` : '';
    this.menuEl.append(
      h(
        'div',
        { class: 'menu-card' },
        h('div', { class: 'logo' }, h('div', { class: 'logo-top' }, 'SCIENCE'), h('div', { class: 'logo-bot' }, 'LOCKDOWN')),
        h('div', { class: 'tagline' }, TAGLINE),
        h('div', { class: 'menu-ctl' }, h('small', { class: 'dim' }, 'Kontrol modu'), this.modeSlot('ctl')),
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

  private confirmNew(mode: GameMode, scope: LearningScope, timePressure = true): void {
    const go = () => this.handlers.newGame(mode, scope, timePressure);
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
    const timer = h('input', { type: 'checkbox', 'data-testid': 'lockdown-timer' });
    timer.checked = true;
    this.panel(
      'Yeni Oyun',
      [
        h(
          'div',
          { class: 'mode-grid three' },
          h('div', { class: 'mode-card' }, h('h3', null, 'Macera Modu'), h('p', null, 'Tam hikâye: bilim bölümleri, kaçış bulmacaları ve Servis Kanadı\'nda dolaşan bir güvenlik robotu. 60 dakika; yakalanırsanız son güvenli noktadan devam edersiniz.'), this.btn('Maceraya Başla', () => this.confirmNew('escape', 'all'), 'btn primary', 'start-escape')),
          h('div', { class: 'mode-card' }, h('h3', null, 'Öğrenme Modu'), h('p', null, 'Robot yok, süre yok, ipucu sınırsız. İstediğiniz bölümden başlayın ve bulmacaları tekrar çözün.'), this.btn('Öğrenme Modunu Seç', () => { this.closeTop(); this.showLearning(); }, 'btn', 'goto-learning')),
          h('div', { class: 'mode-card hard' }, h('h3', null, 'Lockdown Modu'), h('p', null, 'Üç robot, daha keskin sensörler, 8 ipucu. Her yakalanış süreden 90 saniye götürür.'), h('label', { class: 'mode-opt' }, timer, h('span', null, 'Süre baskısı (50 dk)')), this.btn('Lockdown Başlat', () => this.confirmNew('lockdown', 'all', timer.checked), 'btn danger', 'start-lockdown')),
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
    this.panel('Ayarlar', [buildSettings(this.settings, (s) => this.handlers.settingsChanged(s))], {
      testid: 'settings',
      wide: true,
      onClose: () => this.refreshModePickers(),
    });
  }

  private modePicker(prefix: string): HTMLElement {
    return controlModePicker(this.settings.controlMode, (m) => this.setControlMode(m), prefix);
  }

  private setControlMode(m: ControlMode): void {
    this.handlers.uiClick();
    this.handlers.settingsChanged({ ...this.settings, controlMode: m });
  }

  private refreshModePickers(): void {
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-mode-slot]')) {
      el.replaceChildren(this.modePicker(el.dataset.modeSlot!));
    }
  }

  private modeSlot(prefix: string): HTMLElement {
    return h('div', { 'data-mode-slot': prefix }, this.modePicker(prefix));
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
    this.stealth.el.classList.remove('hidden');
    this.crosshair.classList.remove('hidden');
  }
  hideHud(): void {
    this.hudEl.classList.add('hidden');
    this.stealth.el.classList.add('hidden');
    this.crosshair.classList.add('hidden');
    this.setPrompt(null);
  }

  private hudKey = '';

  updateHud(s: HudState): void {
    // DOM'a yalnız bir şey değiştiğinde yazılır
    const key = `${s.room}|${s.objective}|${s.timeText}|${s.timeWarn}|${s.cardsHave}|${s.cardsIn}|${s.hintsText}|${s.progressText}|${s.mode}`;
    if (key === this.hudKey) return;
    this.hudKey = key;
    const r = this.hudRefs;
    r.room.textContent = ROOM_NAMES[s.room];
    if (r.obj.textContent !== s.objective) r.obj.textContent = s.objective;
    r.time.textContent = s.timeText ?? (s.mode === 'learning' ? '∞  ÖĞRENME' : '∞  SÜRESİZ');
    r.time.className = `hud-time ${s.timeWarn}`;
    r.cards.forEach((c, i) => {
      c.classList.toggle('have', s.cardsHave[i]);
      c.classList.toggle('in', s.cardsIn[i]);
    });
    r.hints.textContent = s.hintsText;
    r.prog.textContent = s.progressText;
    r.mode.textContent = `${MODE_NAMES[s.mode].toLocaleUpperCase('tr-TR')} MODU`;
  }

  /** at: verilirse istem imlecin yanında gösterilir (serbest imleç modu). */
  setPrompt(text: string | null, name = '', at: { x: number; y: number } | null = null, dim = false): void {
    if (!text) {
      if (this.promptKey !== '') {
        this.promptKey = '';
        this.promptEl.classList.add('hidden');
        this.crosshair.classList.remove('active');
      }
      return;
    }
    const key = `${name}|${text}|${dim}`;
    if (key !== this.promptKey) {
      this.promptKey = key;
      this.promptEl.classList.remove('hidden');
      this.promptEl.classList.toggle('dim-prompt', dim);
      this.crosshair.classList.toggle('active', !dim);
      clear(this.promptEl);
      this.promptEl.append(h('div', { class: 'prompt-name' }, name), h('div', { class: 'prompt-act' }, text));
    }
    this.promptEl.classList.toggle('at-cursor', !!at);
    if (at) {
      const w = this.root.clientWidth;
      const hh = this.root.clientHeight;
      this.promptEl.style.left = `${Math.min(w - 120, Math.max(120, at.x))}px`;
      this.promptEl.style.top = `${at.y + 90 > hh ? at.y - 70 : at.y + 22}px`;
    } else {
      this.promptEl.style.left = '';
      this.promptEl.style.top = '';
    }
  }

  /** Yakalanma geçişi: kısa kararma ve bilgi. */
  showCaught(lines: string[]): () => void {
    const ov = h('div', { class: 'caught', 'data-testid': 'caught', role: 'alert' }, h('h2', null, 'YAKALANDINIZ'), ...lines.map((l) => h('p', null, l)));
    this.root.append(ov);
    return () => {
      ov.classList.add('out');
      setTimeout(() => ov.remove(), 500);
    };
  }

  /** NÖBETÇİ'nin tesis anonsu. */
  announce(text: string, ms = 5200): void {
    this.toast(`NÖBETÇİ: “${text}”`, 'ai', ms);
  }

  toast(msg: string, kind: 'info' | 'ok' | 'warn' | 'bad' | 'ai' = 'info', ms = 3800): void {
    const t = h('div', { class: `toast ${kind}`, role: 'status' }, msg);
    // aynı anda tek yapay zekâ duyurusu; toplam en çok üç bildirim (ekran kapanmasın)
    if (kind === 'ai') this.toastBox.querySelector('.toast.ai')?.remove();
    this.toastBox.append(t);
    while (this.toastBox.children.length > 3) this.toastBox.firstChild?.remove();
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
        this.modeSlot('pause-ctl'),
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
    const cardsAll = ALL_ITEMS.filter((i) => i.card);
    const cardRow = h('div', { class: 'inv-cards' }, ...cardsAll.map((c) => h('div', { class: `inv-card ${p.data.cardsInserted.includes(c.id) ? 'in' : p.hasItem(c.id) ? 'have' : ''}`, style: `--c:${LAB_META[c.lab!].color}` }, c.glyph, h('small', null, LAB_META[c.lab!].short))));
    const slots = h('div', { class: 'inv-items', 'data-testid': 'inv-items' });
    const combineMsg = h('p', { class: 'inv-combine-msg dim', 'data-testid': 'combine-msg', 'aria-live': 'polite' });
    let selected: string | null = null;
    const draw = () => {
      clear(slots);
      const items = p.data.items.map((id) => getItem(id)).filter((i): i is NonNullable<typeof i> => !!i);
      if (!items.length) {
        slots.append(h('div', { class: 'dim' }, 'Envanterde eşya yok. Etrafı arayın ve bulmacaları çözün.'));
        return;
      }
      for (const i of items) {
        const el = h('div', { class: `inv-item ${i.card ? 'card' : ''} ${selected === i.id ? 'selected' : ''}`, 'data-testid': `inv-${i.id}` }, h('span', { class: 'glyph' }, i.glyph), h('div', null, h('b', null, i.name), h('small', null, i.desc)));
        if (!i.card && items.filter((x) => !x.card).length > 1) {
          const label = selected === i.id ? 'Vazgeç' : selected ? 'Bununla birleştir' : 'Birleştir';
          el.append(
            this.btn(label, () => {
              if (!selected) {
                selected = i.id;
                combineMsg.textContent = `${i.name} seçildi. Birleştireceğiniz ikinci eşyayı seçin.`;
              } else if (selected === i.id) {
                selected = null;
                combineMsg.textContent = '';
              } else {
                const msg = this.handlers.combine(selected, i.id);
                combineMsg.textContent = msg ?? 'Bu iki eşya birleşmiyor.';
                selected = null;
              }
              draw();
            }, 'btn small', `combine-${i.id}`),
          );
        }
        slots.append(el);
      }
    };
    draw();
    const notes = p.data.notes.map((id) => getClue(id)).filter((c): c is ClueDef => !!c);
    const noteList = h('div', { class: 'inv-notes', 'data-testid': 'inv-notes' }, notes.length ? notes.map((c) => h('details', { class: 'clue-note' }, h('summary', null, `📄 ${c.title}`, h('small', { class: 'dim' }, ` · ${c.tag ?? (c.lab === 'final' ? 'Genel' : LAB_META[c.lab].short)}`)), h('div', { class: 'clue-text', 'data-testid': `note-${c.id}` }, c.text))) : h('div', { class: 'dim' }, 'Henüz not bulmadınız. Odalardaki notları, posterleri ve ekranları inceleyin.'));
    const secrets = SECRET_IDS.filter((id) => p.hasNote(id)).length;
    this.panel('Envanter ve Notlar', [h('h4', null, 'Erişim Kartları'), cardRow, h('h4', null, 'Eşyalar'), slots, combineMsg, h('h4', null, `Notlar (${notes.length})${secrets ? ` · Gizli kayıt ${secrets}/3` : ''}`), noteList], { testid: 'inventory', wide: true, onClose: () => this.handlers.closeInventory() });
  }

  // ================================================================ cihaz panelleri ve nesne inceleme
  showDevice(title: string, content: HTMLElement): void {
    this.panel(title, [content], { testid: 'device', onClose: () => this.handlers.closeOverlay() });
  }

  showInspector(title: string, hint: string, rotate: (dx: number, dy: number) => void, zoom: (d: number) => void, onClose: () => void): void {
    const area = h('div', { class: 'inspect-area', 'data-testid': 'inspect-area' });
    let drag: { x: number; y: number; id: number } | null = null;
    area.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      area.setPointerCapture(e.pointerId);
    });
    area.addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      rotate(e.clientX - drag.x, e.clientY - drag.y);
      drag.x = e.clientX;
      drag.y = e.clientY;
    });
    const end = () => (drag = null);
    area.addEventListener('pointerup', end);
    area.addEventListener('pointercancel', end);
    area.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.ctrlKey) zoom(e.deltaY * 0.01);
      else rotate(-e.deltaX * 0.7, -e.deltaY * 0.7);
    }, { passive: false });
    const ov = h('div', { class: 'overlay inspect', 'data-testid': 'inspector', role: 'dialog', 'aria-label': title, tabindex: 0 });
    const turn = (label: string, aria: string, dx: number, dy: number, testid: string) => {
      const b = this.btn(label, () => rotate(dx, dy), 'btn', testid);
      b.setAttribute('aria-label', aria);
      return b;
    };
    ov.append(
      area,
      h('div', { class: 'inspect-head' }, h('h2', null, title), h('p', { class: 'dim' }, hint)),
      h('div', { class: 'inspect-bar' }, turn('◀', 'Sola çevir', -72, 0, 'insp-left'), turn('▶', 'Sağa çevir', 72, 0, 'insp-right'), turn('▲', 'Yukarı çevir', 0, -72, 'insp-up'), turn('▼', 'Aşağı çevir', 0, 72, 'insp-down'), this.btn('−', () => zoom(0.15), 'btn', 'insp-zoomout'), this.btn('+', () => zoom(-0.15), 'btn', 'insp-zoomin'), this.btn('Bırak', () => this.closeTop(), 'btn primary', 'insp-close')),
    );
    (ov as HTMLElement & { _onClose?: () => void })._onClose = () => {
      onClose();
      this.handlers.closeOverlay();
    };
    this.root.append(ov);
    this.panels.push(ov);
    ov.focus({ preventScroll: true });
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
  showHintPanel(def: PuzzleDef, mode: GameMode): void {
    const p = this.progress;
    const box = h('div', { class: 'hint-panel', 'data-testid': 'hint-panel' });
    const render = () => {
      clear(box);
      const lv = p.hintLevel(def.id);
      append(box, [h('p', { class: 'dim' }, `${def.stationName} — ${def.title}`)]);
      for (let i = 0; i < lv; i++) box.append(h('div', { class: 'hint' }, h('b', null, `İpucu ${i + 1}: `), def.hints[i]));
      const left = p.hintsLeft();
      const more = this.btn(lv >= 3 ? 'Tüm ipuçları açıldı' : left <= 0 ? 'İpucu hakkınız bitti' : `Sonraki ipucunu aç (${lv + 1}/3)${mode !== 'learning' ? ` · kalan hak: ${left}` : ''}`, () => { this.handlers.nextHintFor(def.id); render(); }, 'btn', 'hint-more');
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
        h('div', { class: 'res-grid', 'data-testid': 'results' }, this.stat('Süre', r.timeText), this.stat('Toplam Puan', `${r.score}`, r.mode !== 'learning' ? `maks. ${r.maxScore} + süre bonusu` : `maks. ${r.maxScore}`), this.stat('Çözülen', `${r.solved}/${r.totalPuzzles}`), this.stat('Yanlış Deneme', String(r.wrong)), this.stat('İpucu', String(r.hints)), r.mode !== 'learning' && r.escaped ? this.stat('Süre Bonusu', `+${r.timeBonus}`) : this.stat('Mod', MODE_NAMES[r.mode])),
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
    this.panel('Süre Doldu!', [h('p', null, 'Kaçış süresi bitti ve tesis kilitli kaldı. Ama öğrendikleriniz sizinle.'), h('p', { class: 'dim' }, summary), h('div', { class: 'row center wrap' }, this.btn('Baştan Dene', onRetry, 'btn primary', 'go-retry'), this.btn('Öğrenme Modunda Devam Et', onLearn, 'btn', 'go-learn'), this.btn('Ana Menü', onMenu, 'btn ghost', 'go-menu'))], { testid: 'gameover', closable: false, nokey: true });
  }

  /** Dünyadaki bir bulmaca engeli için kısa bilgilendirme. */
  lockedStation(def: PuzzleDef, needName: string, prevName: string): void {
    this.showMessage(`${def.stationName} kilitli`, [`Bu istasyonu çalıştırmak için "${needName}" eşyası gerekir.`, `Önceki istasyonu (${prevName}) çözerek bu parçayı kazanın.`], 'locked-station');
  }

  isModalLike(): boolean {
    return this.panels.length > 0;
  }
}
