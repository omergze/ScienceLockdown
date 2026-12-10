/** 2B (XZ düzlemi) dairesel oyuncu – AABB çarpışma sistemi. */
export interface Box {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  enabled: boolean;
}

export class CollisionWorld {
  boxes: Box[] = [];
  private byId = new Map<string, Box[]>();

  add(id: string, minX: number, maxX: number, minZ: number, maxZ: number, enabled = true): Box {
    const b: Box = { id, minX: Math.min(minX, maxX), maxX: Math.max(minX, maxX), minZ: Math.min(minZ, maxZ), maxZ: Math.max(minZ, maxZ), enabled };
    this.boxes.push(b);
    const arr = this.byId.get(id) ?? [];
    arr.push(b);
    this.byId.set(id, arr);
    return b;
  }

  /** Merkez + yarı boyutlarla ekler. */
  addCentered(id: string, cx: number, cz: number, hw: number, hd: number, enabled = true): Box {
    return this.add(id, cx - hw, cx + hw, cz - hd, cz + hd, enabled);
  }

  setEnabled(id: string, enabled: boolean): void {
    for (const b of this.byId.get(id) ?? []) b.enabled = enabled;
  }

  /** Daire (x,z,r) hâlâ kutulardan birine giriyor mu? */
  overlaps(x: number, z: number, r: number): Box | null {
    for (const b of this.boxes) {
      if (!b.enabled) continue;
      const cx = Math.max(b.minX, Math.min(x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < r * r) return b;
    }
    return null;
  }

  /** Hareketi eksenlere ayırarak uygular ve kutulardan dışarı iter. */
  move(pos: { x: number; z: number }, dx: number, dz: number, r: number): void {
    // Büyük adımları böl (tünelleme önleme)
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(dist / (r * 0.6)));
    const sx = dx / steps;
    const sz = dz / steps;
    for (let i = 0; i < steps; i++) {
      pos.x += sx;
      this.resolve(pos, r);
      pos.z += sz;
      this.resolve(pos, r);
    }
  }

  private resolve(pos: { x: number; z: number }, r: number): void {
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const b of this.boxes) {
        if (!b.enabled) continue;
        const cx = Math.max(b.minX, Math.min(pos.x, b.maxX));
        const cz = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
        let dx = pos.x - cx;
        let dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2);
          const push = r - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        } else {
          // merkez kutunun içinde: en yakın kenara it
          const left = pos.x - b.minX;
          const right = b.maxX - pos.x;
          const up = pos.z - b.minZ;
          const down = b.maxZ - pos.z;
          const m = Math.min(left, right, up, down);
          if (m === left) pos.x = b.minX - r;
          else if (m === right) pos.x = b.maxX + r;
          else if (m === up) pos.z = b.minZ - r;
          else pos.z = b.maxZ + r;
          dx = 0;
          dz = 0;
        }
        moved = true;
      }
      if (!moved) break;
    }
  }
}
