import type { LabId } from '../../core/types';

export interface PuzzleStat {
  wrong: number;
  correct: number;
  hints: number;
  done: boolean;
  timeSpent?: number;
}

export const POINTS_PER_PUZZLE = 100;
export const WRONG_PENALTY = 6;
export const HINT_PENALTY = 12;
export const FINAL_BONUS = 500;
export const TIME_BONUS_PER_SECOND = 0.5;
export const ESCAPE_SECONDS = 60 * 60;
export const LOCKDOWN_SECONDS = 50 * 60;

/** Bulmaca puanı: 100 − yanlış*6 − ipucu*12 (en az 20, tamamlandıysa). */
export function puzzleScore(stat: PuzzleStat | undefined): number {
  if (!stat || !stat.done) return 0;
  return Math.max(20, POINTS_PER_PUZZLE - stat.wrong * WRONG_PENALTY - stat.hints * HINT_PENALTY);
}

/** 0-100 başarı yüzdesi (bulmaca başına ortalama). */
export function performancePercent(stats: PuzzleStat[]): number {
  if (stats.length === 0) return 0;
  const sum = stats.reduce((a, s) => a + (s.done ? puzzleScore(s) : 0), 0);
  return Math.round((sum / (stats.length * POINTS_PER_PUZZLE)) * 100);
}

export function timeBonus(remainingSeconds: number): number {
  return Math.round(Math.max(0, remainingSeconds) * TIME_BONUS_PER_SECOND);
}

export function starRating(totalScore: number, maxScore: number, escaped: boolean): number {
  if (!escaped) return 0;
  const r = totalScore / maxScore;
  if (r >= 0.85) return 3;
  if (r >= 0.6) return 2;
  return 1;
}

export type LabStats = Record<LabId, PuzzleStat[]>;
