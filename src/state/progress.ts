import type { GameMode, LabId, RoomId } from '../core/types';
import { Emitter } from '../core/events';
import { ALL_PUZZLES, getItem, getPuzzle, LAB_PUZZLES } from '../content';
import { ESCAPE_SECONDS, FINAL_BONUS, LOCKDOWN_SECONDS, puzzleScore, timeBonus, type PuzzleStat } from '../puzzles/logic/scoring';
import { findCombination } from '../facility/logic';
import { safeStorage } from './settings';

export const SAVE_VERSION = 2;
/** Anahtar adı v1'den korunur; böylece eski kayıtlar bulunup dönüştürülebilir. */
export const SAVE_KEY = 'sciencelockdown.save.v1';
export const HINT_BUDGET_ESCAPE = 12;
export const HINT_BUDGET_LOCKDOWN = 8;

export type LearningScope = LabId | 'all';

export interface Checkpoint {
  room: RoomId;
  x: number;
  z: number;
  yaw: number;
}

export interface SaveData {
  version: number;
  mode: GameMode;
  scope: LearningScope;
  elapsed: number;
  stats: Record<string, PuzzleStat>;
  items: string[];
  used: string[];
  notes: string[];
  hintLevels: Record<string, number>;
  hintsSpent: number;
  unlocked: string[];
  doors: string[];
  cardsInserted: string[];
  finalOpen: boolean;
  escaped: boolean;
  escapedAt: number;
  checkpoint: Checkpoint;
  introSeen: boolean;
  savedAt: number;
  /** Servis kanadı ve dünya durumu bayrakları (açılan dolap, takılan sigorta…). */
  flags: string[];
  /** Robot tarafından yakalanınca dönülecek son güvenli nokta. */
  safeSpot: Checkpoint;
  captures: number;
  /** Lockdown Modu'nda süre sınırı açık mı? */
  timePressure: boolean;
}

export const START_CHECKPOINT: Checkpoint = { room: 'hub', x: 0, z: 4.4, yaw: 0 };

export function labCheckpoint(lab: LabId): Checkpoint {
  switch (lab) {
    case 'math': return { room: 'math', x: -20, z: 0, yaw: Math.PI / 2 };
    case 'physics': return { room: 'physics', x: 20, z: 0, yaw: -Math.PI / 2 };
    case 'biology': return { room: 'biology', x: -7, z: 14, yaw: Math.PI };
    case 'chemistry': return { room: 'chemistry', x: 7, z: 14, yaw: Math.PI };
    default: return { room: 'control', x: 0, z: -14, yaw: 0 };
  }
}

export function newSave(mode: GameMode, scope: LearningScope = 'all', timePressure = true): SaveData {
  let checkpoint = { ...START_CHECKPOINT };
  const doors: string[] = [];
  if (mode === 'learning' && scope !== 'all' && scope !== 'final') {
    checkpoint = labCheckpoint(scope);
    doors.push(`door_${scope}`);
  }
  return {
    version: SAVE_VERSION,
    mode,
    scope,
    elapsed: 0,
    stats: {},
    items: [],
    used: [],
    notes: [],
    hintLevels: {},
    hintsSpent: 0,
    unlocked: [],
    doors,
    cardsInserted: [],
    finalOpen: false,
    escaped: false,
    escapedAt: 0,
    checkpoint,
    introSeen: false,
    savedAt: Date.now(),
    flags: [],
    safeSpot: { ...checkpoint },
    captures: 0,
    timePressure,
  };
}

const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const ROOMS: RoomId[] = ['hub', 'math', 'physics', 'biology', 'chemistry', 'control', 'service', 'security', 'maintenance', 'archive'];

function parseCheckpoint(v: unknown): Checkpoint {
  const cp = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const room = ROOMS.includes(cp.room as RoomId) ? (cp.room as RoomId) : 'hub';
  return { room, x: num(cp.x, START_CHECKPOINT.x), z: num(cp.z, START_CHECKPOINT.z), yaw: num(cp.yaw, 0) };
}

export type ParseResult = { ok: true; data: SaveData } | { ok: false; reason: 'empty' | 'corrupt' | 'outdated' };

/** Kayıt verisini doğrular ve temizler. Bozuk veya eski sürümlü kayıtları reddeder. */
export function parseSave(raw: string | null | undefined): ParseResult {
  if (!raw) return { ok: false, reason: 'empty' };
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'corrupt' };
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, reason: 'corrupt' };
  const r = obj as Record<string, unknown>;
  if (typeof r.version !== 'number') return { ok: false, reason: 'corrupt' };
  // v1 kayıtları v2'ye dönüştürülür; daha eski veya bilinmeyen sürümler reddedilir.
  if (r.version !== 1 && r.version !== SAVE_VERSION) return { ok: false, reason: 'outdated' };
  if (r.mode !== 'escape' && r.mode !== 'learning' && r.mode !== 'lockdown') return { ok: false, reason: 'corrupt' };
  const base = newSave(r.mode, 'all');
  const validIds = new Set(ALL_PUZZLES.map((p) => p.id));
  const stats: Record<string, PuzzleStat> = {};
  if (r.stats && typeof r.stats === 'object') {
    for (const [k, v] of Object.entries(r.stats as Record<string, unknown>)) {
      if (!validIds.has(k) || !v || typeof v !== 'object') continue;
      const s = v as Record<string, unknown>;
      stats[k] = { wrong: Math.max(0, num(s.wrong, 0)), correct: Math.max(0, num(s.correct, 0)), hints: Math.max(0, num(s.hints, 0)), done: s.done === true };
    }
  }
  const checkpoint = parseCheckpoint(r.checkpoint);
  const hintLevels: Record<string, number> = {};
  if (r.hintLevels && typeof r.hintLevels === 'object') {
    for (const [k, v] of Object.entries(r.hintLevels as Record<string, unknown>)) if (validIds.has(k)) hintLevels[k] = Math.min(3, Math.max(0, Math.floor(num(v, 0))));
  }
  const scope = r.scope === 'all' || r.scope === 'math' || r.scope === 'physics' || r.scope === 'biology' || r.scope === 'chemistry' ? r.scope : 'all';
  const data: SaveData = {
    ...base,
    mode: r.mode,
    scope,
    elapsed: Math.max(0, num(r.elapsed, 0)),
    stats,
    items: isStrArr(r.items) ? r.items.filter((i) => !!getItem(i)) : [],
    used: isStrArr(r.used) ? r.used.filter((i) => !!getItem(i)) : [],
    notes: isStrArr(r.notes) ? r.notes : [],
    hintLevels,
    hintsSpent: Math.max(0, Math.floor(num(r.hintsSpent, 0))),
    unlocked: isStrArr(r.unlocked) ? r.unlocked.filter((i) => validIds.has(i)) : [],
    doors: isStrArr(r.doors) ? r.doors : [],
    cardsInserted: isStrArr(r.cardsInserted) ? r.cardsInserted : [],
    finalOpen: r.finalOpen === true,
    escaped: r.escaped === true,
    escapedAt: Math.max(0, num(r.escapedAt, 0)),
    checkpoint,
    introSeen: r.introSeen === true,
    savedAt: num(r.savedAt, Date.now()),
    flags: isStrArr(r.flags) ? r.flags : [],
    safeSpot: r.safeSpot ? parseCheckpoint(r.safeSpot) : { ...START_CHECKPOINT },
    captures: Math.max(0, Math.floor(num(r.captures, 0))),
    timePressure: r.timePressure !== false,
  };
  if (r.version === 1) migrateV1(data);
  return { ok: true, data };
}

/**
 * v1 → v2: Final aşamasına ulaşmış oyunculardan sonradan eklenen Yönetici Çipi istenmez;
 * aksi halde yarıda kalan eski bir oyun geriye gitmek zorunda kalırdı.
 */
function migrateV1(d: SaveData): void {
  const reachedFinal = d.finalOpen || d.cardsInserted.length > 0 || d.doors.includes('door_control') || Object.keys(d.stats).some((k) => k.startsWith('f') && d.stats[k].done);
  if (reachedFinal) d.flags.push('chip_installed');
}

export interface ProgressEvents extends Record<string, unknown> {
  change: undefined;
  puzzleSolved: { id: string; first: boolean };
  itemAdded: string;
  noteAdded: string;
  cardInserted: string;
}

export class Progress extends Emitter<ProgressEvents> {
  data: SaveData = newSave('escape');

  constructor(private storage: Storage | undefined = safeStorage()) {
    super();
  }

  // ---------- Kalıcılık ----------
  hasSave(): boolean {
    return this.peek().ok;
  }

  peek(): ParseResult {
    try {
      return parseSave(this.storage?.getItem(SAVE_KEY));
    } catch {
      return { ok: false, reason: 'corrupt' };
    }
  }

  load(): ParseResult {
    const r = this.peek();
    if (r.ok) {
      this.data = r.data;
      this.emit('change', undefined);
    }
    return r;
  }

  save(): void {
    this.data.savedAt = Date.now();
    try {
      this.storage?.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      /* depolama dolu */
    }
  }

  clear(): void {
    try {
      this.storage?.removeItem(SAVE_KEY);
    } catch {
      /* yok say */
    }
  }

  start(mode: GameMode, scope: LearningScope = 'all', timePressure = true): void {
    this.data = newSave(mode, scope, timePressure);
    this.emit('change', undefined);
    this.save();
  }

  // ---------- Mod ve süre ----------
  get isEscape(): boolean {
    return this.data.mode === 'escape';
  }
  get isLearning(): boolean {
    return this.data.mode === 'learning';
  }
  /** Geri sayım var mı? */
  get isTimed(): boolean {
    return this.data.mode === 'escape' || (this.data.mode === 'lockdown' && this.data.timePressure);
  }
  get timeLimit(): number {
    return this.data.mode === 'lockdown' ? LOCKDOWN_SECONDS : ESCAPE_SECONDS;
  }
  remaining(): number {
    return Math.max(0, this.timeLimit - this.data.elapsed);
  }

  // ---------- Dünya bayrakları ----------
  has(flag: string): boolean {
    return this.data.flags.includes(flag);
  }
  setFlag(flag: string): boolean {
    if (this.has(flag)) return false;
    this.data.flags.push(flag);
    this.emit('change', undefined);
    this.save();
    return true;
  }
  /** Final terminali için Yönetici Çipi gerekiyor mu? (Öğrenme Modu'nda gerekmez.) */
  get needsAdminChip(): boolean {
    return !this.isLearning && !this.has('chip_installed');
  }
  /** İki eşyayı birleştirir; başarılıysa tarif mesajını döndürür. */
  combine(a: string, b: string): string | null {
    const c = findCombination(a, b);
    if (!c || !this.hasItem(a) || !this.hasItem(b)) return null;
    this.useItem(a);
    this.useItem(b);
    this.addItem(c.result);
    this.save();
    return c.message;
  }
  tick(dt: number): void {
    this.data.elapsed += dt;
  }

  // ---------- Eşyalar ve notlar ----------
  hasItem(id: string): boolean {
    return this.data.items.includes(id);
  }
  addItem(id: string): void {
    if (this.hasItem(id) || this.data.used.includes(id)) return;
    this.data.items.push(id);
    this.emit('itemAdded', id);
    this.emit('change', undefined);
  }
  useItem(id: string): void {
    if (!this.hasItem(id)) return;
    this.data.items = this.data.items.filter((i) => i !== id);
    this.data.used.push(id);
    this.emit('change', undefined);
  }
  cards(): string[] {
    return this.data.items.filter((i) => getItem(i)?.card);
  }
  addNote(id: string): boolean {
    if (this.data.notes.includes(id)) return false;
    this.data.notes.push(id);
    this.emit('noteAdded', id);
    this.emit('change', undefined);
    return true;
  }
  hasNote(id: string): boolean {
    return this.data.notes.includes(id);
  }

  // ---------- Bulmacalar ----------
  stat(id: string): PuzzleStat {
    return (this.data.stats[id] ??= { wrong: 0, correct: 0, hints: 0, done: false });
  }
  isDone(id: string): boolean {
    return this.data.stats[id]?.done === true;
  }
  isUnlocked(id: string): boolean {
    const p = getPuzzle(id);
    return !p.requiresItem || this.data.unlocked.includes(id) || this.isDone(id);
  }
  unlock(id: string): void {
    if (!this.data.unlocked.includes(id)) this.data.unlocked.push(id);
    const p = getPuzzle(id);
    if (p.requiresItem) this.useItem(p.requiresItem);
    this.emit('change', undefined);
    this.save();
  }
  /** Eşya, bulmaca yüzünden kilitliyse kullanılabilir mi? */
  canUnlock(id: string): boolean {
    const p = getPuzzle(id);
    return !!p.requiresItem && this.hasItem(p.requiresItem);
  }
  recordWrong(id: string): void {
    this.stat(id).wrong++;
    this.emit('change', undefined);
  }
  recordCorrect(id: string): void {
    this.stat(id).correct++;
    this.emit('change', undefined);
  }
  /** Bulmacayı tamamlar; ilk kez tamamlanıyorsa true döner. */
  complete(id: string): boolean {
    const st = this.stat(id);
    if (st.done) return false;
    st.done = true;
    const p = getPuzzle(id);
    if (p.grantsItem) this.addItem(p.grantsItem);
    this.emit('puzzleSolved', { id, first: true });
    this.emit('change', undefined);
    this.save();
    return true;
  }
  hintLevel(id: string): number {
    return this.data.hintLevels[id] ?? 0;
  }
  hintsLeft(): number {
    if (this.isLearning) return Infinity;
    return Math.max(0, (this.data.mode === 'lockdown' ? HINT_BUDGET_LOCKDOWN : HINT_BUDGET_ESCAPE) - this.data.hintsSpent);
  }
  /** Bir sonraki ipucunu açar. Başarılıysa yeni seviye, değilse 0 döner. */
  revealHint(id: string): number {
    const lv = this.hintLevel(id);
    if (lv >= 3) return lv;
    if (this.hintsLeft() <= 0) return 0;
    this.data.hintLevels[id] = lv + 1;
    this.stat(id).hints++;
    this.data.hintsSpent++;
    this.emit('change', undefined);
    return lv + 1;
  }

  // ---------- Kapılar ve final ----------
  doorOpen(id: string): boolean {
    return this.data.doors.includes(id);
  }
  openDoor(id: string): void {
    if (!this.data.doors.includes(id)) this.data.doors.push(id);
    this.emit('change', undefined);
    this.save();
  }
  insertCard(cardId: string): void {
    if (!this.data.cardsInserted.includes(cardId)) {
      this.useItem(cardId);
      this.data.cardsInserted.push(cardId);
      this.emit('cardInserted', cardId);
      this.emit('change', undefined);
      this.save();
    }
  }
  allCardsInserted(): boolean {
    return this.data.cardsInserted.length >= 4;
  }
  setCheckpoint(cp: Checkpoint): void {
    this.data.checkpoint = cp;
    this.save();
  }

  // ---------- Hedef ve özet ----------
  labDone(lab: LabId): boolean {
    return LAB_PUZZLES.filter((p) => p.lab === lab).every((p) => this.isDone(p.id));
  }
  labsCompleted(): number {
    return (['math', 'physics', 'biology', 'chemistry'] as LabId[]).filter((l) => this.labDone(l)).length;
  }
  /** Bir sonraki hedef bulmaca (ipucu düğmesi ve görev metni için). */
  activePuzzleFor(lab: LabId | null): string | null {
    if (!lab || lab === 'final') {
      const f = ['f1', 'f2', 'f3', 'f4', 'f5'].find((id) => !this.isDone(id));
      return f ?? null;
    }
    const next = LAB_PUZZLES.filter((p) => p.lab === lab).sort((a, b) => a.order - b.order).find((p) => !this.isDone(p.id));
    return next ? next.id : null;
  }
  totalScore(): number {
    let s = 0;
    for (const p of ALL_PUZZLES) s += puzzleScore(this.data.stats[p.id]);
    return s;
  }
  finalScore(): number {
    let s = this.totalScore();
    if (this.data.escaped) {
      s += FINAL_BONUS;
      if (this.isTimed) s += timeBonus(this.timeLimit - this.data.escapedAt);
    }
    return s;
  }
}
