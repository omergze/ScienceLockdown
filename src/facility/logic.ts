/** Kaçış odası bulmacalarının saf mantığı (arayüz ve 3B sahneden bağımsız, birim testli). */
import { COMBINATIONS } from '../content/facility';

// ---------- güvenlik dolabı şifresi ----------
/** Kupanın altında yazan rakamlar; kod bunun tersidir (nota bakın). */
export const MUG_DIGITS = '9174';
export const CABINET_CODE = [...MUG_DIGITS].reverse().join('');

// ---------- ana dağıtım panosu ----------
export const BREAKER_LINES = 5;
/** Her şalterin tersine çevirdiği hatlar. */
export const BREAKER_WIRING: number[][] = [
  [0, 1],
  [1, 2, 3],
  [0, 2],
  [3, 4],
  [1, 4],
];
/** Başlangıçta hangi hatların enerjili olduğu. */
export const BREAKER_START: boolean[] = [false, false, true, true, false];

export function toggleBreaker(lines: boolean[], sw: number): boolean[] {
  const next = lines.slice();
  for (const i of BREAKER_WIRING[sw]) next[i] = !next[i];
  return next;
}
export const breakerSolved = (lines: boolean[]): boolean => lines.every(Boolean);

/** Verilen durumdan çözüme giden en kısa şalter dizisi; çözülemiyorsa null. */
export function solveBreakers(start: boolean[]): number[] | null {
  let best: number[] | null = null;
  const n = BREAKER_WIRING.length;
  for (let mask = 0; mask < 1 << n; mask++) {
    let s = start;
    const used: number[] = [];
    for (let i = 0; i < n; i++)
      if (mask & (1 << i)) {
        s = toggleBreaker(s, i);
        used.push(i);
      }
    if (breakerSolved(s) && (!best || used.length < best.length)) best = used;
  }
  return best;
}

// ---------- sembol kasası ----------
export const SYMBOLS = ['■', '▲', '✚', '◆', '★', '●'];
/** Çeken (pompa) → dönen (türbin) → süzen (filtre) → üreten (jeneratör) */
export const SYMBOL_ORDER = ['◆', '▲', '●', '■'];
export const symbolsCorrect = (picked: string[]): boolean => picked.length === SYMBOL_ORDER.length && picked.every((s, i) => s === SYMBOL_ORDER[i]);

// ---------- zemin kasası: örüntü tanıma ----------
export interface PatternRound {
  sequence: string[];
  options: string[];
  answer: string;
  explain: string;
}
export const PATTERN_ROUNDS: PatternRound[] = [
  { sequence: ['▲', '●', '■', '▲', '●'], options: ['▲', '●', '■', '◆'], answer: '■', explain: 'Üç şekil sırayla tekrar ediyor: ▲ ● ■.' },
  { sequence: ['↑', '→', '↓', '←', '↑', '→'], options: ['←', '↑', '→', '↓'], answer: '↓', explain: 'Ok her adımda saat yönünde çeyrek tur dönüyor.' },
  { sequence: ['◆', '◆◆', '▲', '▲▲', '●'], options: ['●', '●●', '◆◆', '▲▲▲'], answer: '●●', explain: 'Her şekil önce bir, sonra iki kez gösteriliyor.' },
];

// ---------- eşya birleştirme ----------
export function findCombination(a: string, b: string): (typeof COMBINATIONS)[number] | null {
  return COMBINATIONS.find((c) => (c.a === a && c.b === b) || (c.a === b && c.b === a)) ?? null;
}

// ---------- görev zinciri ----------
export interface FacilityView {
  has(flag: string): boolean;
  hasItem(id: string): boolean;
  hasNote(id: string): boolean;
  doorOpen(id: string): boolean;
}

export interface FacilityStep {
  id: string;
  objective: string;
  hint: string;
}

/** Servis kanadı zincirinde sıradaki adım; zincir bittiyse null. */
export function facilityStep(p: FacilityView): FacilityStep | null {
  if (p.has('chip_installed')) return null;
  const step = (id: string, objective: string, hint: string): FacilityStep => ({ id, objective, hint });
  if (p.hasItem('item_admin_chip')) return step('install', 'Yönetici Çipi\'ni Merkez Güvenlik Terminali\'ne takın', 'Dört erişim kartıyla Kontrol Odası\'na girin ve merkez terminali kullanın.');
  if (!p.doorOpen('door_service')) {
    if (p.hasItem('item_service_pass')) return step('service_door', 'Servis Kanadı kapısını açın', 'Kapı ana koridorun batı duvarında, matematik kapısının sağında.');
    if (p.has('drawer_unlocked')) return step('take_pass', 'Açık çekmeceden geçiş kartını alın', 'Güvenlik masasının çekmecesine tekrar bakın.');
    if (p.hasItem('item_drawer_key')) return step('drawer', 'Güvenlik masasının çekmecesini açın', 'Çekmeceli masa ana koridorun kuzeybatısında.');
    if (p.hasNote('x_kerem_note')) return step('key', 'Çekmece anahtarını bulun', 'Not "doğu tarafındaki palmiye" diyor. Saksıyı inceleyin.');
    return step('note', 'Ana koridordaki güvenlik masasını inceleyin', 'Kuzeybatıdaki çekmeceli masanın üzerinde bir not var.');
  }
  if (!p.has('cabinet_open')) return step('cabinet', 'Güvenlik Odası\'ndaki şifreli dolabı açın', 'Masadaki yapışkan notu okuyun, sonra kupayı elinize alıp altına bakın. Kod tersten yazılmış.');
  if (!p.has('fuse_installed')) return step('fuse', 'Bakım Bölümü\'ndeki ana panoya sigortayı takın', 'Ana pano bakım bölümünün kuzey duvarında.');
  if (!p.has('power_restored')) return step('power', 'Ana panodan gücü geri getirin', 'Şalterlerin hangi hatları etkilediğini tek tek deneyerek öğrenin; sıfırlama düğmesi var.');
  const chipA = p.hasItem('item_chip_a') || p.has('symbol_open');
  const chipB = p.hasItem('item_chip_b') || p.has('safe_open');
  if (!chipA) {
    if (!p.has('uv_read')) {
      if (!p.hasItem('item_uv_lamp')) {
        if (!p.hasItem('item_battery')) return step('battery', 'UV feneri için pil bulun', 'Fizik laboratuvarının girişine yakın alet çekmecesine bakın.');
        return step('combine', 'Pili UV feneriyle birleştirin', 'Envanteri açın (Tab), feneri seçip pille "Birleştir" deyin.');
      }
      return step('uv', 'Arşivde görünmez yazıyı arayın', 'Araştırma Arşivi\'ndeki boş duvar panosuna UV feneriyle bakın.');
    }
    return step('symbols', 'Arşivdeki sembol kasasını açın', 'Bakım bölümündeki dört makinenin işaretlerini, yazıdaki sıraya göre girin.');
  }
  if (!chipB) return step('safe', 'Güvenlik Odası\'ndaki zemin kasasını açın', 'Her dizide tekrar eden kuralı bulun.');
  return step('assemble', 'İki çip yarısını birleştirin', 'Envanteri açın (Tab) ve iki yarıyı birleştirin.');
}
