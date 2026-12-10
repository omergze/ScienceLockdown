import type { InputManager } from './InputManager';
import { h } from '../ui/dom';
import { PointerGesture } from './gesture';

export interface TouchCallbacks {
  onInteract: () => void;
  onInventory: () => void;
  onHint: () => void;
  onPause: () => void;
  onCrouch: () => void;
  /** Bakış alanında sürüklemeden dokunma. */
  onTap: (x: number, y: number) => void;
}

/** Sanal joystick, sürükleyerek bakma ve bağlamsal düğmeler. */
export class TouchControls {
  readonly root: HTMLElement;
  private stick: HTMLElement;
  private knob: HTMLElement;
  private interactBtn: HTMLButtonElement;
  private joyId: number | null = null;
  private lookId: number | null = null;
  private joyCenter = { x: 0, y: 0 };
  private lastLook = { x: 0, y: 0 };
  private radius = 56;
  private tapGesture = new PointerGesture(12, 450);

  constructor(parent: HTMLElement, private input: InputManager, cb: TouchCallbacks) {
    this.knob = h('div', { class: 'tc-knob' });
    this.stick = h('div', { class: 'tc-stick', 'data-testid': 'touch-joystick' }, this.knob);
    const lookZone = h('div', { class: 'tc-look', 'data-testid': 'touch-look' });
    this.interactBtn = h('button', { class: 'tc-btn tc-interact', 'data-testid': 'touch-interact', type: 'button', 'aria-label': 'Etkileşim' }, 'EYLEM') as HTMLButtonElement;
    const inv = h('button', { class: 'tc-btn tc-small', 'data-testid': 'touch-inventory', type: 'button', 'aria-label': 'Envanter' }, 'ENV');
    const hint = h('button', { class: 'tc-btn tc-small', 'data-testid': 'touch-hint', type: 'button', 'aria-label': 'İpucu' }, '?');
    const pause = h('button', { class: 'tc-btn tc-small tc-pause', 'data-testid': 'touch-pause', type: 'button', 'aria-label': 'Duraklat' }, 'II');
    const sprint = h('button', { class: 'tc-btn tc-small tc-sprint', 'data-testid': 'touch-sprint', type: 'button', 'aria-label': 'Koş' }, '»');
    const crouch = h('button', { class: 'tc-btn tc-small tc-crouch', 'data-testid': 'touch-crouch', type: 'button', 'aria-label': 'Çömel' }, '▼');
    this.root = h('div', { class: 'touch-controls hidden', 'data-testid': 'touch-controls' }, lookZone, this.stick, this.interactBtn, h('div', { class: 'tc-stack' }, inv, hint), pause, sprint, crouch);
    parent.appendChild(this.root);

    const tap = (el: HTMLElement, fn: () => void) =>
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        fn();
      });
    tap(this.interactBtn, cb.onInteract);
    tap(inv, cb.onInventory);
    tap(hint, cb.onHint);
    tap(pause, cb.onPause);
    tap(crouch, () => {
      cb.onCrouch();
      crouch.classList.toggle('on');
    });
    sprint.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.input.touchSprint = !this.input.touchSprint;
      sprint.classList.toggle('on', this.input.touchSprint);
    });

    this.stick.addEventListener('pointerdown', (e) => {
      if (this.joyId !== null) return;
      e.preventDefault();
      this.joyId = e.pointerId;
      this.stick.setPointerCapture(e.pointerId);
      const r = this.stick.getBoundingClientRect();
      this.joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      this.radius = r.width / 2 - 8;
      this.moveJoy(e.clientX, e.clientY);
    });
    this.stick.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.joyId) this.moveJoy(e.clientX, e.clientY);
    });
    const endJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyId) return;
      this.joyId = null;
      this.input.touchMove = { x: 0, y: 0 };
      this.knob.style.transform = 'translate(-50%, -50%)';
    };
    this.stick.addEventListener('pointerup', endJoy);
    this.stick.addEventListener('pointercancel', endJoy);

    lookZone.addEventListener('pointerdown', (e) => {
      if (this.lookId !== null) return;
      e.preventDefault();
      this.lookId = e.pointerId;
      lookZone.setPointerCapture(e.pointerId);
      this.lastLook = { x: e.clientX, y: e.clientY };
      this.tapGesture.down(e.clientX, e.clientY, performance.now());
    });
    lookZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookId) return;
      this.tapGesture.move(e.clientX, e.clientY);
      this.input.addLook((e.clientX - this.lastLook.x) * 1.6, (e.clientY - this.lastLook.y) * 1.6);
      this.lastLook = { x: e.clientX, y: e.clientY };
    });
    const endLook = (e: PointerEvent) => {
      if (e.pointerId !== this.lookId) return;
      this.lookId = null;
      if (e.type === 'pointerup' && this.tapGesture.up(performance.now()) === 'click') cb.onTap(e.clientX, e.clientY);
      else this.tapGesture.cancel();
    };
    lookZone.addEventListener('pointerup', endLook);
    lookZone.addEventListener('pointercancel', endLook);
  }

  private moveJoy(cx: number, cy: number): void {
    let dx = cx - this.joyCenter.x;
    let dy = cy - this.joyCenter.y;
    const len = Math.hypot(dx, dy);
    if (len > this.radius) {
      dx = (dx / len) * this.radius;
      dy = (dy / len) * this.radius;
    }
    this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    const nx = dx / this.radius;
    const ny = -dy / this.radius;
    const dead = 0.12;
    this.input.touchMove = { x: Math.abs(nx) < dead ? 0 : nx, y: Math.abs(ny) < dead ? 0 : ny };
  }

  setVisible(v: boolean): void {
    this.root.classList.toggle('hidden', !v);
    if (!v) {
      this.input.touchMove = { x: 0, y: 0 };
      this.joyId = null;
      this.lookId = null;
    }
  }

  setInteractLabel(text: string | null): void {
    this.interactBtn.textContent = text ?? 'EYLEM';
    this.interactBtn.classList.toggle('active', !!text);
  }
}
