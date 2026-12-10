import type { PuzzleDef } from '../../content/types';
import type { Progress } from '../../state/progress';

export interface PuzzleCtx {
  def: PuzzleDef;
  /** Daha önce tamamlanmış bulmacayı tekrar oynama (istatistik tutulmaz). */
  practice: boolean;
  progress: Progress;
  /** Yanlış deneme: istatistiğe yazılır (practice değilse) ve geri bildirim gösterir. */
  wrong(msg: string): void;
  /** Tarafsız bilgi / kısmi doğru geri bildirimi (deneme sayılmaz). */
  info(msg: string, kind?: 'ok' | 'info' | 'bad'): void;
  /** Bulmaca tamamen çözüldü. */
  complete(): void;
  sfx(name: string): void;
}

export type PuzzleUI = (root: HTMLElement, ctx: PuzzleCtx) => void;
