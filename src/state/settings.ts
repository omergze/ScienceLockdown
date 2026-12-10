import type { QualityPreset } from '../core/types';

export interface Settings {
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
  quality: QualityPreset;
  renderScale: number; // 0.5 - 1
  sensitivity: number; // 0.3 - 2.5
  invertY: boolean;
  reducedMotion: boolean;
  touch: 'auto' | 'on' | 'off';
  fov: number;
}

export const SETTINGS_KEY = 'sciencelockdown.settings.v1';

export function defaultSettings(): Settings {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  return {
    master: 0.8,
    music: 0.5,
    sfx: 0.8,
    muted: false,
    quality: coarse ? 'medium' : 'high',
    renderScale: 1,
    sensitivity: 1,
    invertY: false,
    reducedMotion: reduce,
    touch: 'auto',
    fov: 72,
  };
}

const clamp = (v: unknown, lo: number, hi: number, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

export function sanitizeSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  const q = r.quality;
  const t = r.touch;
  return {
    master: clamp(r.master, 0, 1, d.master),
    music: clamp(r.music, 0, 1, d.music),
    sfx: clamp(r.sfx, 0, 1, d.sfx),
    muted: typeof r.muted === 'boolean' ? r.muted : d.muted,
    quality: q === 'low' || q === 'medium' || q === 'high' || q === 'ultra' ? q : d.quality,
    renderScale: clamp(r.renderScale, 0.5, 1, d.renderScale),
    sensitivity: clamp(r.sensitivity, 0.3, 2.5, d.sensitivity),
    invertY: typeof r.invertY === 'boolean' ? r.invertY : d.invertY,
    reducedMotion: typeof r.reducedMotion === 'boolean' ? r.reducedMotion : d.reducedMotion,
    touch: t === 'on' || t === 'off' || t === 'auto' ? t : d.touch,
    fov: clamp(r.fov, 60, 95, d.fov),
  };
}

export function loadSettings(storage: Storage | undefined = safeStorage()): Settings {
  try {
    const raw = storage?.getItem(SETTINGS_KEY);
    return sanitizeSettings(raw ? JSON.parse(raw) : null);
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(s: Settings, storage: Storage | undefined = safeStorage()): void {
  try {
    storage?.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* depolama dolu veya kapalı */
  }
}

export function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined;
  } catch {
    return undefined;
  }
}
