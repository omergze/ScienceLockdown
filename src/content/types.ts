import type { LabId } from '../core/types';

export type PuzzleKind =
  | 'keypad'
  | 'absLine'
  | 'venn'
  | 'exponents'
  | 'graphFn'
  | 'robot'
  | 'forces'
  | 'sort'
  | 'classify'
  | 'motion'
  | 'sequence'
  | 'specimen'
  | 'assembler'
  | 'microscope'
  | 'atomBuilder'
  | 'electronConfig'
  | 'orbital'
  | 'periodicQuiz'
  | 'identify'
  | 'final';

export interface ItemDef {
  id: string;
  name: string;
  desc: string;
  glyph: string;
  card?: boolean;
  lab?: LabId;
}

export interface ClueDef {
  id: string;
  lab: LabId;
  title: string;
  text: string;
  /** İnceleme panelinde kullanılan basit görsel türü */
  style?: 'note' | 'poster' | 'screen' | 'chart';
  /** Envanterde bölüm adı yerine gösterilecek etiket */
  tag?: string;
}

export interface PuzzleDef<D = unknown> {
  id: string;
  lab: LabId;
  order: number;
  kind: PuzzleKind;
  title: string;
  topic: string;
  /** Müfredat kazanımı (kısaca) */
  outcome: string;
  objective: string;
  stationName: string;
  requiresItem?: string;
  grantsItem: string;
  clues: string[];
  hints: [string, string, string];
  explanation: string;
  learnMore: string;
  /** Escape modunda hedefe ulaşmak için yaklaşık süre (sn) — yalnız bilgi amaçlı */
  data: D;
}
