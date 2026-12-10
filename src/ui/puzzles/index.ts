import type { PuzzleKind } from '../../content/types';
import type { PuzzleUI } from './types';
import { absLineUI, exponentsUI, graphFnUI, keypadUI, vennUI } from './math';
import { classifyUI, forcesUI, motionUI, robotUI } from './physics';
import { sortUI } from './sort';
import { assemblerUI, microscopeUI, sequenceUI, specimenUI } from './biology';
import { atomBuilderUI, electronConfigUI, identifyUI, orbitalUI, periodicQuizUI } from './chemistry';
import { finalUI } from './final';

export const PUZZLE_UIS: Record<PuzzleKind, PuzzleUI> = {
  keypad: keypadUI,
  absLine: absLineUI,
  venn: vennUI,
  exponents: exponentsUI,
  graphFn: graphFnUI,
  robot: robotUI,
  forces: forcesUI,
  sort: sortUI,
  classify: classifyUI,
  motion: motionUI,
  sequence: sequenceUI,
  specimen: specimenUI,
  assembler: assemblerUI,
  microscope: microscopeUI,
  atomBuilder: atomBuilderUI,
  electronConfig: electronConfigUI,
  orbital: orbitalUI,
  periodicQuiz: periodicQuizUI,
  identify: identifyUI,
  final: finalUI,
};
export type { PuzzleCtx, PuzzleUI } from './types';
