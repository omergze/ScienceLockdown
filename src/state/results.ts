import { ALL_PUZZLES, LAB_PUZZLES } from '../content';
import { LAB_META, LAB_ORDER, type LabId } from '../core/types';
import { fmtTime } from '../core/math';
import { ESCAPE_SECONDS, FINAL_BONUS, POINTS_PER_PUZZLE, performancePercent, starRating, timeBonus, type PuzzleStat } from '../puzzles/logic/scoring';
import type { Progress } from './progress';

export interface LabResult {
  lab: LabId;
  name: string;
  color: string;
  solved: number;
  total: number;
  wrong: number;
  hints: number;
  percent: number;
}

export interface ResultsData {
  escaped: boolean;
  mode: 'escape' | 'learning';
  timeText: string;
  elapsed: number;
  score: number;
  maxScore: number;
  stars: number;
  solved: number;
  totalPuzzles: number;
  wrong: number;
  hints: number;
  timeBonus: number;
  finalBonus: number;
  labs: LabResult[];
  /** Tekrar edilmesi önerilen konular (en çok zorlanılandan başlayarak) */
  review: { topic: string; lab: LabId; reason: string }[];
}

export const MAX_SCORE = ALL_PUZZLES.length * POINTS_PER_PUZZLE + FINAL_BONUS;

const EMPTY: PuzzleStat = { wrong: 0, correct: 0, hints: 0, done: false };

export function computeResults(progress: Progress): ResultsData {
  const d = progress.data;
  const labs: LabResult[] = [...LAB_ORDER, 'final' as LabId].map((lab) => {
    const ps = ALL_PUZZLES.filter((p) => p.lab === lab);
    const stats = ps.map((p) => d.stats[p.id] ?? EMPTY);
    return {
      lab,
      name: lab === 'final' ? 'Final Protokolleri' : LAB_META[lab].short,
      color: LAB_META[lab].color,
      solved: stats.filter((s) => s.done).length,
      total: ps.length,
      wrong: stats.reduce((a, s) => a + s.wrong, 0),
      hints: stats.reduce((a, s) => a + s.hints, 0),
      percent: performancePercent(stats),
    };
  });
  const review = ALL_PUZZLES.filter((p) => p.lab !== 'final')
    .map((p) => {
      const s = d.stats[p.id] ?? EMPTY;
      return { p, weight: s.wrong * 2 + s.hints * 3 + (s.done ? 0 : 5), s };
    })
    .filter((x) => x.weight >= 4)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 5)
    .map(({ p, s }) => ({
      topic: p.topic,
      lab: p.lab,
      reason: !s.done ? 'Henüz çözülmedi' : s.hints > 0 && s.wrong > 0 ? `${s.wrong} yanlış deneme, ${s.hints} ipucu` : s.hints > 0 ? `${s.hints} ipucu kullanıldı` : `${s.wrong} yanlış deneme`,
    }));
  const tb = d.escaped && d.mode === 'escape' ? timeBonus(ESCAPE_SECONDS - d.escapedAt) : 0;
  const score = progress.finalScore();
  const allStats = LAB_PUZZLES.concat(ALL_PUZZLES.filter((p) => p.lab === 'final')).map((p) => d.stats[p.id] ?? EMPTY);
  return {
    escaped: d.escaped,
    mode: d.mode,
    timeText: fmtTime(d.escaped ? d.escapedAt : d.elapsed),
    elapsed: d.elapsed,
    score,
    maxScore: MAX_SCORE,
    stars: starRating(score, MAX_SCORE, d.escaped),
    solved: allStats.filter((s) => s.done).length,
    totalPuzzles: ALL_PUZZLES.length,
    wrong: allStats.reduce((a, s) => a + s.wrong, 0),
    hints: allStats.reduce((a, s) => a + s.hints, 0),
    timeBonus: tb,
    finalBonus: d.escaped ? FINAL_BONUS : 0,
    labs,
    review,
  };
}
