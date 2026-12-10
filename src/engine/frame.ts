/**
 * Kare hızı sınırı. requestAnimationFrame ekran yenileme hızında çalıştığı için
 * sınır ancak kare atlayarak uygulanır; ekranın üzerinde bir hız elde edilemez.
 */
export class FrameLimiter {
  private next = 0;
  limit = 0;

  shouldRun(now: number): boolean {
    if (this.limit <= 0) return true;
    const interval = 1000 / this.limit;
    // 1 ms tolerans: zamanlayıcı titremesi kare kaçırmasın
    if (now < this.next - 1) return false;
    this.next = Math.max(this.next + interval, now + interval - 1);
    return true;
  }
}

/** Kare süresi hedefin üzerinde kalırsa çizim çözünürlüğünü kademeli düşürür. */
export class DynamicResolution {
  scale = 1;
  private time = 0;
  private frames = 0;

  static readonly MIN = 0.55;
  static readonly WINDOW_S = 1;

  /** Ölçek değiştiyse true döner. */
  sample(frameSeconds: number, targetFps: number): boolean {
    this.time += frameSeconds;
    this.frames++;
    if (this.time < DynamicResolution.WINDOW_S) return false;
    const avg = this.time / this.frames;
    this.time = 0;
    this.frames = 0;
    const target = 1 / targetFps;
    const before = this.scale;
    if (avg > target * 1.18) this.scale = Math.max(DynamicResolution.MIN, this.scale - 0.1);
    else if (avg < target * 1.05) this.scale = Math.min(1, this.scale + 0.05);
    this.scale = Math.round(this.scale * 100) / 100;
    return this.scale !== before;
  }

  reset(): void {
    this.scale = 1;
    this.time = 0;
    this.frames = 0;
  }
}
