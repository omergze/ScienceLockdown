import { h, clear } from './dom';
import type { PuzzleDef } from '../content/types';
import { getClue, getItem } from '../content';
import { LAB_META } from '../core/types';
import type { Progress } from '../state/progress';
import { PUZZLE_UIS } from './puzzles';
import type { PuzzleCtx } from './puzzles';

export interface ModalOptions {
  practice: boolean;
  onComplete(first: boolean): void;
  onClose(): void;
  onWrong?(): void;
  sfx(name: string): void;
}

const SFX_MAP: Record<string, string> = { right: 'success', wrong: 'error' };

/** Bulmaca penceresi: bulmaca arayüzü + ipuçları + ilgili notlar + açıklama. */
export class PuzzleModal {
  readonly el: HTMLElement;
  private body!: HTMLElement;
  private feedback!: HTMLElement;
  private hintBox!: HTMLElement;
  private cluesBox!: HTMLElement;
  private hintBtn!: HTMLButtonElement;
  private def: PuzzleDef | null = null;
  private opts: ModalOptions | null = null;
  private practiceHint = 0;
  private done = false;
  open_ = false;

  constructor(parent: HTMLElement, private progress: Progress) {
    this.el = h('div', { class: 'overlay hidden', id: 'puzzle-modal', role: 'dialog', 'aria-modal': 'true', 'data-testid': 'puzzle-modal' });
    parent.appendChild(this.el);
  }

  get isOpen(): boolean {
    return this.open_;
  }

  get currentId(): string | null {
    return this.def?.id ?? null;
  }

  open(def: PuzzleDef, opts: ModalOptions): void {
    this.def = def;
    this.opts = opts;
    this.done = false;
    this.practiceHint = 0;
    this.open_ = true;
    clear(this.el);
    const meta = LAB_META[def.lab];
    this.el.style.setProperty('--accent', meta.color);
    this.el.classList.remove('hidden');
    this.feedback = h('div', { class: 'pz-feedback', 'aria-live': 'polite', 'data-testid': 'pz-feedback' });
    this.body = h('div', { class: 'pz-body', 'data-testid': 'pz-body' });
    this.hintBox = h('div', { class: 'pz-hints', 'data-testid': 'pz-hints' });
    this.cluesBox = h('div', { class: 'pz-clues' });
    this.hintBtn = h('button', { class: 'btn ghost', type: 'button', 'data-testid': 'pz-hint-btn', onclick: () => this.nextHint() }) as HTMLButtonElement;
    const closeBtn = h('button', { class: 'btn ghost', type: 'button', 'data-testid': 'pz-close', onclick: () => this.close() }, 'Kapat (Esc)');
    const head = h('div', { class: 'pz-head' }, h('div', null, h('div', { class: 'pz-lab' }, `${meta.name.toUpperCase()}${opts.practice ? ' · TEKRAR (puan değişmez)' : ''}`), h('h2', null, def.title), h('div', { class: 'pz-topic' }, def.topic)), closeBtn);
    const card = h('div', { class: 'pz-card' }, head, h('p', { class: 'pz-objective' }, def.objective), this.body, this.feedback, h('div', { class: 'pz-foot' }, this.hintBtn), this.hintBox, this.cluesBox);
    this.el.append(card);
    this.renderHints();
    this.renderClues();
    const ctx: PuzzleCtx = {
      def,
      practice: opts.practice,
      progress: this.progress,
      wrong: (msg) => {
        if (this.done) return;
        if (!opts.practice) this.progress.recordWrong(def.id);
        opts.sfx('error');
        this.say(msg, 'bad');
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
        opts.onWrong?.();
      },
      info: (msg, kind = 'info') => this.say(msg, kind),
      complete: () => this.finish(),
      sfx: (n) => opts.sfx(SFX_MAP[n] ?? n),
    };
    PUZZLE_UIS[def.kind](this.body, ctx);
  }

  private say(msg: string, kind: 'ok' | 'info' | 'bad'): void {
    this.feedback.className = `pz-feedback ${kind}`;
    this.feedback.textContent = msg;
  }

  private finish(): void {
    if (this.done || !this.def || !this.opts) return;
    this.done = true;
    const def = this.def;
    let first = false;
    if (!this.opts.practice) {
      this.progress.recordCorrect(def.id);
      first = this.progress.complete(def.id);
    }
    this.opts.sfx('success');
    const item = def.grantsItem ? getItem(def.grantsItem) : undefined;
    clear(this.body);
    this.feedback.textContent = '';
    this.feedback.className = 'pz-feedback';
    this.hintBtn.classList.add('hidden');
    this.hintBox.classList.add('hidden');
    this.cluesBox.classList.add('hidden');
    const st = this.progress.stat(def.id);
    this.body.append(
      h(
        'div',
        { class: 'pz-done', 'data-testid': 'pz-done' },
        h('div', { class: 'pz-check' }, '✔'),
        h('h3', null, this.opts.practice ? 'Tekrar tamamlandı!' : 'Bulmaca çözüldü!'),
        item && first ? h('div', { class: `reward ${item.card ? 'card' : ''}` }, h('span', { class: 'glyph' }, item.glyph), h('div', null, h('b', null, item.name), h('div', { class: 'dim' }, item.desc))) : null,
        h('div', { class: 'pz-expl' }, h('h4', null, 'Neden böyle?'), h('p', null, def.explanation)),
        h('div', { class: 'pz-more' }, h('h4', null, 'Biraz daha öğren'), h('p', null, def.learnMore)),
        !this.opts.practice ? h('div', { class: 'pz-stats dim' }, `Yanlış deneme: ${st.wrong} · Kullanılan ipucu: ${st.hints}`) : null,
        h('div', { class: 'row center' }, h('button', { class: 'btn primary', type: 'button', 'data-testid': 'pz-continue', onclick: () => this.close() }, 'Devam Et')),
      ),
    );
    this.opts.onComplete(first);
  }

  // ---------- ipuçları ----------
  private renderHints(): void {
    if (!this.def) return;
    const def = this.def;
    clear(this.hintBox);
    const lv = this.opts?.practice ? this.practiceHint : this.progress.hintLevel(def.id);
    for (let i = 0; i < lv; i++) this.hintBox.append(h('div', { class: 'hint', 'data-testid': `hint-${i + 1}` }, h('b', null, `İpucu ${i + 1}: `), def.hints[i]));
    const left = this.progress.hintsLeft();
    if (lv >= 3) {
      this.hintBtn.disabled = true;
      this.hintBtn.textContent = 'Tüm ipuçları açıldı';
    } else if (left <= 0 && !this.opts?.practice) {
      this.hintBtn.disabled = true;
      this.hintBtn.textContent = 'İpucu hakkınız bitti';
    } else {
      this.hintBtn.disabled = false;
      this.hintBtn.textContent = `İpucu al (${lv + 1}/3)${Number.isFinite(left) && !this.opts?.practice ? ` · kalan hak: ${left}` : ''}`;
    }
  }

  nextHint(): void {
    if (!this.def || !this.opts) return;
    if (this.opts.practice) {
      this.practiceHint = Math.min(3, this.practiceHint + 1);
    } else {
      const r = this.progress.revealHint(this.def.id);
      if (r === 0) {
        this.say('İpucu hakkınız kalmadı.', 'bad');
        return;
      }
    }
    this.opts.sfx('select');
    this.renderHints();
    this.progress.save();
  }

  private renderClues(): void {
    if (!this.def) return;
    clear(this.cluesBox);
    if (!this.def.clues.length) return;
    const items = this.def.clues.map((id) => {
      const c = getClue(id);
      const have = this.progress.hasNote(id);
      return h('details', { class: `clue-note ${have ? '' : 'locked'}` }, h('summary', null, have ? `📄 ${c?.title ?? id}` : '🔒 Henüz bulunmayan not'), have ? h('div', { class: 'clue-text' }, c?.text ?? '') : h('div', { class: 'dim' }, 'Bu bulmacanın çözümüyle ilgili bir ipucu odanın bir yerinde saklı. Etrafı inceleyin.'));
    });
    this.cluesBox.append(h('h4', null, 'İlgili notlar'), ...items);
  }

  close(): void {
    if (!this.open_) return;
    this.open_ = false;
    this.el.classList.add('hidden');
    clear(this.el);
    const o = this.opts;
    this.def = null;
    this.opts = null;
    o?.onClose();
  }
}
