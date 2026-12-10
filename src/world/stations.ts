import type * as THREE from 'three';
import { getPuzzle } from '../content';
import { statusLamp, type BuildCtx, type StationVisual } from './kit';

export interface StationOpts {
  lamp?: [number, number, number];
  /** Sahnedeki grubun yerel koordinatlarında lamba ebeveyni */
  lampParent?: THREE.Object3D;
  onState?: (s: 'locked' | 'ready' | 'solved') => void;
  range?: number;
}

/** Bir bulmaca istasyonunu etkileşilebilir yapar ve durum lambası ekler. */
export function addStation(ctx: BuildCtx, puzzleId: string, proxies: THREE.Object3D[], o: StationOpts = {}): StationVisual {
  const def = getPuzzle(puzzleId);
  const lamp = o.lamp ? statusLamp(o.lampParent ?? ctx.group, o.lamp[0], o.lamp[1], o.lamp[2]) : null;
  const visual: StationVisual = {
    puzzleId,
    setState(s) {
      lamp?.set(s);
      o.onState?.(s);
    },
  };
  ctx.stations.set(puzzleId, visual);
  ctx.interact.register({
    id: `station_${puzzleId}`,
    room: ctx.room,
    name: () => def.stationName,
    prompt: () => {
      if (ctx.progress.isDone(puzzleId)) return ctx.progress.data.mode === 'learning' ? 'E — Tekrar çöz' : 'E — İncele (tamamlandı)';
      if (ctx.progress.isUnlocked(puzzleId)) return 'E — Kullan';
      return ctx.progress.canUnlock(puzzleId) ? 'E — Eşyayı yerleştir' : 'E — İncele (kilitli)';
    },
    proxies,
    range: o.range ?? 3.4,
    onInteract: () => ctx.hooks.onStation(puzzleId),
  });
  return visual;
}

/** İpucu notu / poster / ekran. */
export function addClue(ctx: BuildCtx, clueId: string, name: string, proxies: THREE.Object3D[], range = 3.2): void {
  ctx.interact.register({
    id: `clue_${clueId}`,
    room: ctx.room,
    name: () => name,
    prompt: () => (ctx.progress.hasNote(clueId) ? 'E — Tekrar oku' : 'E — İncele'),
    proxies,
    range,
    onInteract: () => ctx.hooks.onClue(clueId),
    tint: 0xffe08a,
  });
}

/** Salt atmosfer etkileşimi: kısa bir bilgi mesajı gösterir. */
export function addProp(ctx: BuildCtx, id: string, name: string, proxies: THREE.Object3D[], message: string, range = 3): void {
  ctx.interact.register({
    id: `prop_${id}`,
    room: ctx.room,
    name: () => name,
    prompt: () => 'E — İncele',
    proxies,
    range,
    onInteract: () => ctx.hooks.onProp(id, message),
    tint: 0xb8c4d6,
  });
}
