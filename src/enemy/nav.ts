/** Izgara tabanlı yol bulma (A*). Yürünebilirlik çarpışma dünyasından hesaplanır. */
export interface Point {
  x: number;
  z: number;
}

export interface Bounds {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export class NavGrid {
  readonly cols: number;
  readonly rows: number;
  private walk: Uint8Array;
  private g: Float32Array;
  private f: Float32Array;
  private from: Int32Array;
  private mark: Uint8Array;

  constructor(
    private bounds: Bounds,
    private walkable: (x: number, z: number) => boolean,
    readonly cell = 0.4,
  ) {
    this.cols = Math.ceil((bounds.x1 - bounds.x0) / cell);
    this.rows = Math.ceil((bounds.z1 - bounds.z0) / cell);
    const n = this.cols * this.rows;
    this.walk = new Uint8Array(n);
    this.g = new Float32Array(n);
    this.f = new Float32Array(n);
    this.from = new Int32Array(n);
    this.mark = new Uint8Array(n);
    this.rebuild();
  }

  rebuild(): void {
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const p = this.center(r * this.cols + c);
        this.walk[r * this.cols + c] = this.walkable(p.x, p.z) ? 1 : 0;
      }
  }

  private center(i: number): Point {
    return { x: this.bounds.x0 + ((i % this.cols) + 0.5) * this.cell, z: this.bounds.z0 + (Math.floor(i / this.cols) + 0.5) * this.cell };
  }

  private index(x: number, z: number): number {
    const c = Math.min(this.cols - 1, Math.max(0, Math.floor((x - this.bounds.x0) / this.cell)));
    const r = Math.min(this.rows - 1, Math.max(0, Math.floor((z - this.bounds.z0) / this.cell)));
    return r * this.cols + c;
  }

  isWalkable(x: number, z: number): boolean {
    const b = this.bounds;
    return x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && this.walk[this.index(x, z)] === 1;
  }

  /** Verilen noktaya en yakın yürünebilir hücre merkezi. */
  nearest(x: number, z: number): Point | null {
    const start = this.index(x, z);
    if (this.walk[start]) return this.center(start);
    let best: Point | null = null;
    let bd = Infinity;
    for (let i = 0; i < this.walk.length; i++) {
      if (!this.walk[i]) continue;
      const p = this.center(i);
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  /** İki nokta arasındaki düz çizgi boyunca her yer yürünebilir mi? */
  clearLine(a: Point, b: Point): boolean {
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(d / (this.cell * 0.5)));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (!this.isWalkable(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
    }
    return true;
  }

  /** Başlangıçtan hedefe yumuşatılmış yol (başlangıç hariç). Ulaşılamıyorsa null. */
  findPath(from: Point, to: Point): Point[] | null {
    const a = this.nearest(from.x, from.z);
    const b = this.nearest(to.x, to.z);
    if (!a || !b) return null;
    const start = this.index(a.x, a.z);
    const goal = this.index(b.x, b.z);
    if (start === goal) return [b];
    const { cols, rows, walk, g, f, from: prev, mark } = this;
    mark.fill(0);
    const open: number[] = [start];
    g[start] = 0;
    f[start] = 0;
    prev[start] = -1;
    mark[start] = 1;
    const gr = Math.floor(goal / cols);
    const gc = goal % cols;
    while (open.length) {
      // küçük ikili yığın yerine doğrusal arama: ızgara birkaç bin hücre ve yol seyrek hesaplanır
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i;
      const cur = open[bi];
      open[bi] = open[open.length - 1];
      open.pop();
      if (cur === goal) return this.reconstruct(from, goal);
      mark[cur] = 2;
      const cr = Math.floor(cur / cols);
      const cc = cur % cols;
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const r = cr + dr;
          const c = cc + dc;
          if (r < 0 || c < 0 || r >= rows || c >= cols) continue;
          const n = r * cols + c;
          if (!walk[n] || mark[n] === 2) continue;
          // köşe kesme yok
          if (dr && dc && (!walk[cr * cols + c] || !walk[r * cols + cc])) continue;
          const cost = g[cur] + (dr && dc ? 1.4142 : 1);
          if (mark[n] === 1 && cost >= g[n]) continue;
          g[n] = cost;
          const hr = Math.abs(r - gr);
          const hc = Math.abs(c - gc);
          f[n] = cost + Math.max(hr, hc) + 0.4142 * Math.min(hr, hc);
          prev[n] = cur;
          if (mark[n] !== 1) {
            mark[n] = 1;
            open.push(n);
          }
        }
    }
    return null;
  }

  private reconstruct(origin: Point, goal: number): Point[] {
    const raw: Point[] = [];
    for (let i = goal; i !== -1; i = this.from[i]) raw.push(this.center(i));
    raw.reverse();
    // düz görülebilen ara noktaları atla
    const out: Point[] = [];
    let anchor: Point = this.isWalkable(origin.x, origin.z) ? origin : raw[0];
    let i = 1;
    while (i < raw.length) {
      let j = raw.length - 1;
      while (j > i && !this.clearLine(anchor, raw[j])) j--;
      out.push(raw[j]);
      anchor = raw[j];
      i = j + 1;
    }
    return out;
  }
}
