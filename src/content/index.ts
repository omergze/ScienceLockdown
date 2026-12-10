import type { LabId } from '../core/types';
import type { ClueDef, ItemDef, PuzzleDef } from './types';
import { MATH_CLUES, MATH_ITEMS, MATH_PUZZLES } from './math';
import { PHYSICS_CLUES, PHYSICS_ITEMS, PHYSICS_PUZZLES } from './physics';
import { BIOLOGY_CLUES, BIOLOGY_ITEMS, BIOLOGY_PUZZLES } from './biology';
import { CHEMISTRY_CLUES, CHEMISTRY_ITEMS, CHEMISTRY_PUZZLES } from './chemistry';
import { FINAL_CLUES, FINAL_PUZZLES } from './final';
import { FACILITY_CLUES, FACILITY_ITEMS } from './facility';

export const LAB_PUZZLES: PuzzleDef[] = [...MATH_PUZZLES, ...PHYSICS_PUZZLES, ...BIOLOGY_PUZZLES, ...CHEMISTRY_PUZZLES];
export const ALL_PUZZLES: PuzzleDef[] = [...LAB_PUZZLES, ...FINAL_PUZZLES];
export const ALL_ITEMS: ItemDef[] = [...MATH_ITEMS, ...PHYSICS_ITEMS, ...BIOLOGY_ITEMS, ...CHEMISTRY_ITEMS, ...FACILITY_ITEMS];
export const ALL_CLUES: ClueDef[] = [...MATH_CLUES, ...PHYSICS_CLUES, ...BIOLOGY_CLUES, ...CHEMISTRY_CLUES, ...FINAL_CLUES, ...FACILITY_CLUES];

const puzzleMap = new Map(ALL_PUZZLES.map((p) => [p.id, p]));
const itemMap = new Map(ALL_ITEMS.map((i) => [i.id, i]));
const clueMap = new Map(ALL_CLUES.map((c) => [c.id, c]));

export function getPuzzle(id: string): PuzzleDef {
  const p = puzzleMap.get(id);
  if (!p) throw new Error(`Bulmaca bulunamadı: ${id}`);
  return p;
}
export function findPuzzle(id: string): PuzzleDef | undefined {
  return puzzleMap.get(id);
}
export function getItem(id: string): ItemDef | undefined {
  return itemMap.get(id);
}
export function getClue(id: string): ClueDef | undefined {
  return clueMap.get(id);
}
export function puzzlesOfLab(lab: LabId): PuzzleDef[] {
  return ALL_PUZZLES.filter((p) => p.lab === lab).sort((a, b) => a.order - b.order);
}
export function previousPuzzle(p: PuzzleDef): PuzzleDef | undefined {
  return puzzlesOfLab(p.lab).find((q) => q.order === p.order - 1);
}

export { FINAL_CHALLENGES, FINAL_CODE } from './final';
