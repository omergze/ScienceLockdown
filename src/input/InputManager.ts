import { clamp } from '../core/math';

export interface InputCallbacks {
  onInteract: () => void;
  onInventory: () => void;
  onPause: () => void;
  onHint: () => void;
  /** Pointer lock kaybı (kullanıcı Esc'ye bastı). */
  onLockLost: () => void;
}

/** Klavye, fare ve dokunmatik girdilerini birleştirir. */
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
  private dragging = false;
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
    window.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearKeys);
    document.removeEventListener('visibilitychange', this.onVisibility);
    document.removeEventListener('pointerlockchange', this.onLockChange);
    document.removeEventListener('pointerlockerror', this.onLockError);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
  }

  clearKeys = (): void => {
    this.keys.clear();
    this.touchMove = { x: 0, y: 0 };
    this.dragging = false;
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
    if (e.code === 'Tab') {
      e.preventDefault();
      if (!e.repeat) this.cb.onInventory();
      return;
    }
    if (e.repeat) {
      this.keys.add(e.code);
      return;
    }
    this.keys.add(e.code);
    if (e.code === 'KeyE') this.cb.onInteract();
    else if (e.code === 'KeyH') this.cb.onHint();
    else if (e.code === 'KeyI') this.cb.onInventory();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.enabled) return;
    if (this.locked) {
      this.lookX += e.movementX;
      this.lookY += e.movementY;
    } else if (this.dragFallback && this.dragging) {
      this.lookX += e.movementX;
      this.lookY += e.movementY;
    }
  };

  private onMouseDown = (): void => {
    if (!this.enabled) return;
    if (!this.locked && !this.dragFallback) this.requestLock();
    this.dragging = true;
  };

  private onMouseUp = (): void => {
    this.dragging = false;
  };

  requestLock(): void {
    if (!this.lockSupported) {
      this.dragFallback = true;
      return;
    }
    this.wantLock = true;
    try {
      const p = (this.canvas.requestPointerLock() as unknown) as Promise<void> | undefined;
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

  /** Okla bakış (erişilebilirlik / test). */
  arrowLook(dt: number): { dx: number; dy: number } {
    if (!this.enabled) return { dx: 0, dy: 0 };
    let dx = 0;
    let dy = 0;
    if (this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('ArrowRight')) dx += 1;
    if (this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('ArrowDown')) dy += 1;
    return { dx: dx * dt * 520, dy: dy * dt * 380 };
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
