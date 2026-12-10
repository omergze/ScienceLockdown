import { clamp } from '../core/math';
import type { ControlMode, DragStyle } from '../state/settings';
import { PointerGesture } from './gesture';

export interface InputCallbacks {
  onInteract: () => void;
  onInventory: () => void;
  onPause: () => void;
  onHint: () => void;
  /** Pointer lock kaybı (kullanıcı Esc'ye bastı). */
  onLockLost: () => void;
  /** Serbest imleç modunda (veya dokunmatik ekranda) sürüklemesiz tıklama; istemci koordinatları. */
  onClickAt: (x: number, y: number) => void;
  /** dir: -1 sola, +1 sağa 90 derece */
  onQuickTurn: (dir: -1 | 1) => void;
  onCrouch: () => void;
  onCycleTarget: () => void;
}

/** Klavye, fare/trackpad ve dokunmatik girdilerini birleştirir. */
export class InputManager {
  private keys = new Set<string>();
  private lookX = 0;
  private lookY = 0;
  touchMove = { x: 0, y: 0 };
  touchSprint = false;
  enabled = false;
  locked = false;
  /** Pointer lock alınamıyorsa fare sürükleyerek bakma. */
  dragFallback = false;
  mode: ControlMode = 'cursor';
  dragStyle: DragStyle = 'grab';
  /** İmlecin tuval üzerindeki istemci koordinatları; tuval dışındaysa null. */
  cursor: { x: number; y: number } | null = null;
  readonly gesture = new PointerGesture();
  private canvas: HTMLElement;
  private cb: InputCallbacks;
  private wantLock = false;
  private lockSupported: boolean;

  constructor(canvas: HTMLElement, cb: InputCallbacks) {
    this.canvas = canvas;
    this.cb = cb;
    this.lockSupported = typeof canvas.requestPointerLock === 'function';
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearKeys);
    document.addEventListener('visibilitychange', this.onVisibility);
    document.addEventListener('pointerlockchange', this.onLockChange);
    document.addEventListener('pointerlockerror', this.onLockError);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerCancel);
    canvas.addEventListener('pointerleave', this.onPointerLeave);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearKeys);
    document.removeEventListener('visibilitychange', this.onVisibility);
    document.removeEventListener('pointerlockchange', this.onLockChange);
    document.removeEventListener('pointerlockerror', this.onLockError);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerCancel);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
  }

  setMode(mode: ControlMode, dragStyle: DragStyle): void {
    this.dragStyle = dragStyle;
    if (mode === this.mode) return;
    this.mode = mode;
    this.gesture.cancel();
    if (mode === 'cursor') this.releaseLock();
    this.updateCursorStyle(false);
  }

  clearKeys = (): void => {
    this.keys.clear();
    this.touchMove = { x: 0, y: 0 };
    this.gesture.cancel();
    this.updateCursorStyle(false);
  };

  private onVisibility = (): void => {
    if (document.hidden) this.clearKeys();
  };

  setEnabled(v: boolean): void {
    this.enabled = v;
    if (!v) {
      this.clearKeys();
      this.lookX = this.lookY = 0;
    }
  }

  isDown(code: string): boolean {
    return this.keys.has(code);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    if (e.code === 'Escape') {
      if (!e.repeat) this.cb.onPause();
      return;
    }
    if (!this.enabled) return;
    // Cmd/Ctrl kısayolları (yenile, sekme kapat vb.) oyuna karışmasın
    if (e.metaKey || e.ctrlKey) return;
    if (e.code === 'Tab') {
      e.preventDefault();
      if (!e.repeat) this.cb.onInventory();
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    this.keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyE') this.cb.onInteract();
    else if (e.code === 'KeyH') this.cb.onHint();
    else if (e.code === 'KeyI') this.cb.onInventory();
    else if (e.code === 'KeyQ') this.cb.onQuickTurn(-1);
    else if (e.code === 'KeyR') this.cb.onQuickTurn(1);
    else if (e.code === 'KeyC') this.cb.onCrouch();
    else if (e.code === 'KeyF') this.cb.onCycleTarget();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (!this.enabled || e.pointerType === 'touch' || e.button !== 0) return;
    if (this.mode === 'fps') {
      if (this.locked) {
        this.cb.onInteract();
        return;
      }
      if (!this.dragFallback) this.requestLock();
    }
    this.cursor = { x: e.clientX, y: e.clientY };
    this.gesture.down(e.clientX, e.clientY, performance.now());
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    if (e.target === this.canvas || this.gesture.active) this.cursor = { x: e.clientX, y: e.clientY };
    else this.cursor = null;
    if (!this.enabled) return;
    if (this.mode === 'fps' && this.locked) {
      this.lookX += e.movementX;
      this.lookY += e.movementY;
      return;
    }
    const d = this.gesture.move(e.clientX, e.clientY);
    if (!d) return;
    this.updateCursorStyle(true);
    if (this.mode === 'cursor') {
      // "tut ve çek": dünya imleci izler; "kamera": imleç yönüne bakılır
      const sign = this.dragStyle === 'grab' ? -1 : 1;
      this.lookX += d.dx * sign * 1.7;
      this.lookY += d.dy * sign * 1.7;
    } else if (this.dragFallback) {
      this.lookX += d.dx;
      this.lookY += d.dy;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    const r = this.gesture.up(performance.now());
    this.updateCursorStyle(false);
    if (r === 'click' && this.enabled && this.mode === 'cursor') this.cb.onClickAt(e.clientX, e.clientY);
  };

  private onPointerCancel = (): void => {
    this.gesture.cancel();
    this.updateCursorStyle(false);
  };

  private onPointerLeave = (): void => {
    if (!this.gesture.active) this.cursor = null;
  };

  /** İki parmakla kaydırma (trackpad) kamerayı çevirir. */
  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    if (!this.enabled || e.ctrlKey) return; // ctrlKey: tarayıcıda sıkıştırma (pinch) hareketi
    const unit = e.deltaMode === 1 ? 16 : 1;
    this.lookX += clamp(e.deltaX * unit, -120, 120) * 0.9;
    this.lookY += clamp(e.deltaY * unit, -120, 120) * 0.9;
  };

  private onContextMenu = (e: Event): void => e.preventDefault();

  private updateCursorStyle(dragging: boolean): void {
    this.canvas.classList.toggle('dragging', dragging);
  }

  requestLock(): void {
    if (this.mode === 'cursor') return;
    if (!this.lockSupported) {
      this.dragFallback = true;
      return;
    }
    this.wantLock = true;
    try {
      const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      if (p && typeof p.catch === 'function') p.catch(() => this.onLockError());
    } catch {
      this.onLockError();
    }
  }

  releaseLock(): void {
    this.wantLock = false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.locked = false;
  }

  private onLockChange = (): void => {
    const was = this.locked;
    this.locked = document.pointerLockElement === this.canvas;
    if (this.locked) this.dragFallback = false;
    if (was && !this.locked && this.wantLock) {
      this.wantLock = false;
      this.cb.onLockLost();
    }
  };

  private onLockError = (): void => {
    this.wantLock = false;
    this.dragFallback = true;
  };

  /** Hareket vektörü (x: sağ, y: ileri), -1..1. */
  moveVector(): { x: number; y: number } {
    if (!this.enabled) return { x: 0, y: 0 };
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW')) y += 1;
    if (this.keys.has('KeyS')) y -= 1;
    if (this.keys.has('KeyD')) x += 1;
    if (this.keys.has('KeyA')) x -= 1;
    x += this.touchMove.x;
    y += this.touchMove.y;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  get sprint(): boolean {
    return this.enabled && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint);
  }

  /** Ok tuşlarıyla bakış yönü: -1..1 */
  keyLook(): { x: number; y: number } {
    if (!this.enabled) return { x: 0, y: 0 };
    return {
      x: (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0),
      y: (this.keys.has('ArrowDown') ? 1 : 0) - (this.keys.has('ArrowUp') ? 1 : 0),
    };
  }

  addLook(dx: number, dy: number): void {
    this.lookX += dx;
    this.lookY += dy;
  }

  consumeLook(): { dx: number; dy: number } {
    const r = { dx: clamp(this.lookX, -400, 400), dy: clamp(this.lookY, -400, 400) };
    this.lookX = 0;
    this.lookY = 0;
    return r;
  }
}
