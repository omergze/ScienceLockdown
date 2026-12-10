import { beforeEach, describe, expect, it } from 'vitest';
import { ALL_ITEMS, getClue, getItem } from '../../src/content';
import { COMBINATIONS, FACILITY_CLUES, FACILITY_ITEMS, SECRET_IDS } from '../../src/content/facility';
import { BREAKER_START, breakerSolved, CABINET_CODE, facilityStep, MUG_DIGITS, PATTERN_ROUNDS, solveBreakers, SYMBOL_ORDER, symbolsCorrect, toggleBreaker } from '../../src/facility/logic';
import { Progress, SAVE_KEY, parseSave } from '../../src/state/progress';

beforeEach(() => localStorage.clear());

describe('Servis Kanadı bulmacaları', () => {
  it('dolap şifresi kupadaki rakamların tersidir', () => {
    expect(CABINET_CODE).toBe([...MUG_DIGITS].reverse().join(''));
  });
  it('şalter panosu çözülebilir ve başlangıçta çözülmüş değildir', () => {
    expect(breakerSolved(BREAKER_START)).toBe(false);
    const sol = solveBreakers(BREAKER_START)!;
    expect(sol).not.toBeNull();
    expect(breakerSolved(sol.reduce(toggleBreaker, BREAKER_START))).toBe(true);
  });
  it('sembol sırası denetlenir', () => {
    expect(symbolsCorrect(SYMBOL_ORDER)).toBe(true);
    expect(symbolsCorrect([...SYMBOL_ORDER].reverse())).toBe(false);
  });
  it('her desen turunun cevabı seçenekler arasındadır', () => {
    for (const r of PATTERN_ROUNDS) expect(r.options).toContain(r.answer);
  });
  it('içerik kimlikleri tekil ve birleştirmeler geçerlidir', () => {
    const ids = ALL_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of COMBINATIONS) for (const id of [c.a, c.b, c.result]) expect(getItem(id), id).toBeTruthy();
    for (const c of FACILITY_CLUES) expect(getClue(c.id)).toBeTruthy();
    for (const s of SECRET_IDS) expect(getClue(s)).toBeTruthy();
    expect(FACILITY_ITEMS.length).toBeGreaterThan(5);
  });
});

describe('eşya birleştirme', () => {
  it('iki parça tek eşyaya dönüşür ve tekrar toplanamaz', () => {
    const p = new Progress();
    p.start('escape');
    p.addItem('item_chip_a');
    p.addItem('item_chip_b');
    expect(p.combine('item_chip_b', 'item_chip_a')).toBeTruthy();
    expect(p.data.items).toEqual(['item_admin_chip']);
    p.addItem('item_chip_a');
    expect(p.hasItem('item_chip_a')).toBe(false);
  });
  it('uyumsuz veya sahip olunmayan eşyalar birleşmez', () => {
    const p = new Progress();
    p.start('escape');
    p.addItem('item_chip_a');
    expect(p.combine('item_chip_a', 'item_chip_b')).toBeNull();
    p.addItem('item_battery');
    expect(p.combine('item_chip_a', 'item_battery')).toBeNull();
    expect(p.data.items).toHaveLength(2);
  });
});

describe('görev zinciri', () => {
  it('ilerleme boyunca her adımda bir hedef verir ve çip takılınca biter', () => {
    const flags = new Set<string>();
    const items = new Set<string>();
    const doors = new Set<string>();
    const view = { has: (f: string) => flags.has(f), hasItem: (i: string) => items.has(i), hasNote: () => false, doorOpen: (d: string) => doors.has(d) };
    expect(facilityStep(view)?.id).toBe('note');
    items.add('item_drawer_key');
    expect(facilityStep(view)?.id).toBe('drawer');
    doors.add('door_service');
    expect(facilityStep(view)?.id).toBe('cabinet');
    flags.add('cabinet_open');
    expect(facilityStep(view)?.id).toBe('fuse');
    flags.add('fuse_installed').add('power_restored');
    expect(facilityStep(view)?.id).toBe('battery');
    flags.add('uv_read').add('symbol_open');
    expect(facilityStep(view)?.id).toBe('safe');
    flags.add('safe_open');
    expect(facilityStep(view)?.id).toBe('assemble');
    items.add('item_admin_chip');
    expect(facilityStep(view)?.id).toBe('install');
    flags.add('chip_installed');
    expect(facilityStep(view)).toBeNull();
  });
});

describe('v1 kayıtlarının dönüştürülmesi', () => {
  const v1 = (extra: Record<string, unknown> = {}) => ({
    version: 1,
    mode: 'escape',
    scope: 'all',
    elapsed: 600,
    stats: { m1: { wrong: 1, correct: 1, hints: 0, done: true } },
    items: ['item_coord_chip'],
    used: [],
    notes: [],
    hintLevels: {},
    hintsSpent: 2,
    unlocked: [],
    doors: ['door_math'],
    cardsInserted: [],
    finalOpen: false,
    escaped: false,
    escapedAt: 0,
    checkpoint: { room: 'math', x: -20, z: 0, yaw: 1 },
    introSeen: true,
    savedAt: 1,
    ...extra,
  });

  it('ilerleme, eşyalar, kapılar ve konum korunur', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(v1()));
    const p = new Progress();
    expect(p.load().ok).toBe(true);
    expect(p.isDone('m1')).toBe(true);
    expect(p.hasItem('item_coord_chip')).toBe(true);
    expect(p.doorOpen('door_math')).toBe(true);
    expect(p.data.checkpoint.room).toBe('math');
    expect(p.data.elapsed).toBe(600);
    expect(p.data.captures).toBe(0);
    // henüz finale gelmemiş oyuncu yeni zinciri oynar
    expect(p.needsAdminChip).toBe(true);
  });
  it('finale ulaşmış v1 oyuncusundan Yönetici Çipi istenmez', () => {
    const r = parseSave(JSON.stringify(v1({ doors: ['door_math', 'door_control'] })));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.flags).toContain('chip_installed');
  });
  it('v2 kaydı bayrakları ve güvenli noktayı geri yükler', () => {
    const p = new Progress();
    p.start('lockdown', 'all', false);
    p.setFlag('power_restored');
    p.data.captures = 2;
    p.data.safeSpot = { room: 'security', x: -33, z: -15, yaw: 0 };
    p.save();
    const q = new Progress();
    expect(q.load().ok).toBe(true);
    expect(q.has('power_restored')).toBe(true);
    expect(q.data.captures).toBe(2);
    expect(q.data.safeSpot.room).toBe('security');
    expect(q.isTimed).toBe(false);
  });
});
