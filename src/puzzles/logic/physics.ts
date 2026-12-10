/** Fizik bulmacaları için saf hesaplamalar. */
export interface Vec2 {
  x: number;
  y: number;
}

const DEG = Math.PI / 180;

/** Açı: doğuya (+x) göre saat yönünün tersine, derece. */
export function fromPolar(magnitude: number, angleDeg: number): Vec2 {
  return { x: magnitude * Math.cos(angleDeg * DEG), y: magnitude * Math.sin(angleDeg * DEG) };
}

export function toPolar(v: Vec2): { magnitude: number; angleDeg: number } {
  const angleDeg = ((Math.atan2(v.y, v.x) / DEG) % 360 + 360) % 360;
  return { magnitude: Math.hypot(v.x, v.y), angleDeg };
}

export function add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function sumVectors(vs: Vec2[]): Vec2 {
  return vs.reduce(add, { x: 0, y: 0 });
}

export interface Wall {
  x: number; // dikey duvarın x konumu
  gapFrom: number;
  gapTo: number;
  yMin: number;
  yMax: number;
}

export interface RobotMove {
  magnitude: number;
  angleDeg: number;
}

export interface RobotResult {
  path: Vec2[];
  hitWall: boolean;
  wallIndex: number;
  end: Vec2;
}

/** Duvarla (kapıdaki boşluk hariç) kesişen doğru parçası var mı? */
export function crossesWall(p: Vec2, q: Vec2, wall: Wall): boolean {
  if ((p.x - wall.x) * (q.x - wall.x) >= 0) return false; // duvarın aynı tarafında
  const t = (wall.x - p.x) / (q.x - p.x);
  const y = p.y + t * (q.y - p.y);
  if (y < wall.yMin || y > wall.yMax) return false;
  return !(y > wall.gapFrom && y < wall.gapTo);
}

export function runRobot(start: Vec2, moves: RobotMove[], wall: Wall): RobotResult {
  const path: Vec2[] = [start];
  let cur = start;
  for (let i = 0; i < moves.length; i++) {
    const v = fromPolar(moves[i].magnitude, moves[i].angleDeg);
    const next = add(cur, v);
    if (crossesWall(cur, next, wall)) return { path, hitWall: true, wallIndex: i, end: cur };
    path.push(next);
    cur = next;
  }
  return { path, hitWall: false, wallIndex: -1, end: cur };
}

export function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// ---- Hareket ----
export interface Segment {
  v: number; // m/s (işaretli)
  t: number; // s
}
export function motionStats(segs: Segment[]) {
  let x = 0;
  let path = 0;
  let time = 0;
  for (const s of segs) {
    const dx = s.v * s.t;
    x += dx;
    path += Math.abs(dx);
    time += s.t;
  }
  return {
    displacement: x,
    path,
    time,
    avgSpeed: time > 0 ? path / time : 0,
    avgVelocity: time > 0 ? x / time : 0,
  };
}
