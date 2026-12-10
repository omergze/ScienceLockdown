/** Koşu dayanıklılığı. Tükenince belli bir seviyeye dolana kadar koşulamaz. */
export class Stamina {
  value = 1;
  exhausted = false;
  private rest = 0;

  static readonly DRAIN_PER_S = 1 / 6; // ~6 sn kesintisiz koşu
  static readonly REGEN_PER_S = 1 / 5;
  static readonly REGEN_DELAY_S = 0.8;
  static readonly RECOVER_AT = 0.3;

  /** Bu karede koşulabiliyorsa true döner. */
  update(dt: number, wantsSprint: boolean, moving: boolean, unlimited = false): boolean {
    if (unlimited) {
      this.value = 1;
      this.exhausted = false;
      return wantsSprint;
    }
    const sprinting = wantsSprint && moving && !this.exhausted && this.value > 0;
    if (sprinting) {
      this.rest = 0;
      this.value = Math.max(0, this.value - Stamina.DRAIN_PER_S * dt);
      if (this.value === 0) this.exhausted = true;
    } else {
      this.rest += dt;
      if (this.rest >= Stamina.REGEN_DELAY_S) this.value = Math.min(1, this.value + Stamina.REGEN_PER_S * dt);
      if (this.exhausted && this.value >= Stamina.RECOVER_AT) this.exhausted = false;
    }
    return sprinting;
  }

  reset(): void {
    this.value = 1;
    this.exhausted = false;
    this.rest = 0;
  }
}
