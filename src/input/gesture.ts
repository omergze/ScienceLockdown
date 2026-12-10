/**
 * Tıklama ile kamera sürüklemesini ayırt eder.
 * Trackpad'de fiziksel tıklama imleci birkaç piksel oynatabildiği için küçük hareketler tıklama sayılır.
 */
export const DRAG_THRESHOLD_PX = 7;
export const CLICK_MAX_MS = 900;

export type GestureEnd = 'click' | 'drag' | 'hold';

export class PointerGesture {
  active = false;
  dragging = false;
  private startX = 0;
  private startY = 0;
  private lastX = 0;
  private lastY = 0;
  private startT = 0;

  constructor(
    private threshold = DRAG_THRESHOLD_PX,
    private maxClickMs = CLICK_MAX_MS,
  ) {}

  down(x: number, y: number, t: number): void {
    this.active = true;
    this.dragging = false;
    this.startX = this.lastX = x;
    this.startY = this.lastY = y;
    this.startT = t;
  }

  /** Sürükleme başladıysa son konumdan bu yana olan farkı döndürür. */
  move(x: number, y: number): { dx: number; dy: number } | null {
    if (!this.active) return null;
    if (!this.dragging) {
      if (Math.hypot(x - this.startX, y - this.startY) <= this.threshold) return null;
      this.dragging = true;
      // eşik içindeki hareket kameraya aktarılmaz (ani sıçrama olmasın)
      this.lastX = x;
      this.lastY = y;
      return { dx: 0, dy: 0 };
    }
    const d = { dx: x - this.lastX, dy: y - this.lastY };
    this.lastX = x;
    this.lastY = y;
    return d;
  }

  up(t: number): GestureEnd | null {
    if (!this.active) return null;
    this.active = false;
    if (this.dragging) {
      this.dragging = false;
      return 'drag';
    }
    return t - this.startT <= this.maxClickMs ? 'click' : 'hold';
  }

  cancel(): void {
    this.active = false;
    this.dragging = false;
  }
}
