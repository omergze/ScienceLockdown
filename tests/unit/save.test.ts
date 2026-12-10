import { beforeEach, describe, expect, it } from 'vitest';
import { HINT_BUDGET_ESCAPE, Progress, SAVE_KEY, SAVE_VERSION, newSave, parseSave } from '../../src/state/progress';
import { defaultSettings, loadSettings, saveSettings, SETTINGS_KEY, sanitizeSettings } from '../../src/state/settings';
import { puzzleScore, starRating, performancePercent } from '../../src/puzzles/logic/scoring';

beforeEach(() => localStorage.clear());

describe('kayıt sistemi', () => {
  it('kaydet ve geri yükle', () => {
    const p = new Progress();
    p.start('escape');
    p.addItem('item_coord_chip');
    p.recordWrong('m1');
    p.complete('m1');
    p.data.elapsed = 123.4;
    p.save();
    const q = new Progress();
    const r = q.load();
    expect(r.ok).toBe(true);
    expect(q.hasItem('item_coord_chip')).toBe(true);
    expect(q.isDone('m1')).toBe(true);
    expect(q.stat('m1').wrong).toBe(1);
    expect(q.data.elapsed).toBeCloseTo(123.4);
  });
  it('bozuk JSON güvenle reddedilir', () => {
    localStorage.setItem(SAVE_KEY, '{bozuk json');
    const p = new Progress();
    expect(p.load()).toEqual({ ok: false, reason: 'corrupt' });
    expect(p.hasSave()).toBe(false);
  });
  it('yanlış tipli alanlar temizlenir', () => {
    const r = parseSave(JSON.stringify({ version: SAVE_VERSION, mode: 'escape', elapsed: 'x', items: [1, 2], stats: { m1: { wrong: -4, done: true }, uydurma: {} }, checkpoint: { room: 'yok' } }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.elapsed).toBe(0);
      expect(r.data.items).toEqual([]);
      expect(r.data.stats.m1.wrong).toBe(0);
      expect(r.data.stats.uydurma).toBeUndefined();
      expect(r.data.checkpoint.room).toBe('hub');
    }
  });
  it('eski sürüm reddedilir', () => {
    expect(parseSave(JSON.stringify({ version: 0, mode: 'escape' }))).toEqual({ ok: false, reason: 'outdated' });
    expect(parseSave(JSON.stringify([]))).toEqual({ ok: false, reason: 'corrupt' });
    expect(parseSave(null)).toEqual({ ok: false, reason: 'empty' });
  });
  it('tamamlanmış bulmaca tekrar sayılmaz', () => {
    const p = new Progress();
    p.start('escape');
    expect(p.complete('m1')).toBe(true);
    expect(p.complete('m1')).toBe(false);
    expect(p.data.items.filter((i) => i === 'item_coord_chip')).toHaveLength(1);
  });
  it('eşya kullanılınca envanterden düşer ve tekrar eklenemez', () => {
    const p = new Progress();
    p.start('escape');
    p.addItem('item_coord_chip');
    p.unlock('m2');
    expect(p.hasItem('item_coord_chip')).toBe(false);
    expect(p.isUnlocked('m2')).toBe(true);
    p.addItem('item_coord_chip');
    expect(p.hasItem('item_coord_chip')).toBe(false);
  });
  it('ipucu bütçesi (Kaçış) sınırlıdır; Öğrenme modunda sınırsız', () => {
    const p = new Progress();
    p.start('escape');
    for (let i = 0; i < HINT_BUDGET_ESCAPE; i++) p.data.hintsSpent++;
    expect(p.revealHint('m1')).toBe(0);
    const l = new Progress();
    l.start('learning');
    expect(l.revealHint('m1')).toBe(1);
    expect(l.revealHint('m1')).toBe(2);
    expect(l.revealHint('m1')).toBe(3);
    expect(l.revealHint('m1')).toBe(3);
    expect(l.stat('m1').hints).toBe(3);
  });
  it('öğrenme modu laboratuvar kapsamı başlangıç noktasını ayarlar', () => {
    const s = newSave('learning', 'biology');
    expect(s.checkpoint.room).toBe('biology');
    expect(s.doors).toContain('door_biology');
  });
});

describe('ayarlar', () => {
  it('kalıcı ve temizlenir', () => {
    const s = defaultSettings();
    s.master = 0.3;
    s.quality = 'ultra';
    saveSettings(s);
    expect(loadSettings().master).toBeCloseTo(0.3);
    expect(loadSettings().quality).toBe('ultra');
    localStorage.setItem(SETTINGS_KEY, '###');
    expect(loadSettings().master).toBe(defaultSettings().master);
    expect(sanitizeSettings({ master: 5, quality: 'x', fov: 10 }).master).toBe(1);
    expect(sanitizeSettings({ quality: 'x' }).quality).toBe(defaultSettings().quality);
    expect(sanitizeSettings({ fov: 10 }).fov).toBe(60);
  });
});

describe('puan', () => {
  it('bulmaca puanı', () => {
    expect(puzzleScore(undefined)).toBe(0);
    expect(puzzleScore({ wrong: 0, correct: 1, hints: 0, done: true })).toBe(100);
    expect(puzzleScore({ wrong: 2, correct: 1, hints: 1, done: true })).toBe(100 - 12 - 12);
    expect(puzzleScore({ wrong: 50, correct: 1, hints: 9, done: true })).toBe(20);
    expect(puzzleScore({ wrong: 0, correct: 0, hints: 0, done: false })).toBe(0);
  });
  it('yıldız ve yüzde', () => {
    expect(starRating(2400, 2500, true)).toBe(3);
    expect(starRating(1600, 2500, true)).toBe(2);
    expect(starRating(500, 2500, true)).toBe(1);
    expect(starRating(2500, 2500, false)).toBe(0);
    expect(performancePercent([{ wrong: 0, correct: 1, hints: 0, done: true }, { wrong: 0, correct: 0, hints: 0, done: false }])).toBe(50);
  });
});
