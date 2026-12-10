import type { QualityPreset } from '../core/types';

export type ControlMode = 'cursor' | 'fps';
export type DragStyle = 'grab' | 'camera';
export type ShadowQuality = 'off' | 'low' | 'high';
export type TextureQuality = 'low' | 'medium' | 'high';
export type LightingQuality = 'low' | 'medium' | 'high' | 'ultra';
export const FPS_LIMITS = [30, 60, 120, 144, 240, 0] as const;
export type FpsLimit = (typeof FPS_LIMITS)[number];

export interface Settings {
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
  // ---------- kontrol ----------
  controlMode: ControlMode;
  sensitivity: number; // 0.3 - 2.5
  smoothing: number; // 0 (anında) - 1 (çok yumuşak)
  dragStyle: DragStyle;
  invertY: boolean;
  quickTurnAnim: boolean;
  interactAssist: boolean;
  focusAssist: boolean;
  reducedMotion: boolean;
  touch: 'auto' | 'on' | 'off';
  fov: number;
  // ---------- grafik ----------
  quality: QualityPreset;
  renderScale: number; // 0.5 - 1
  shadows: ShadowQuality;
  textures: TextureQuality;
  lighting: LightingQuality;
  antialias: boolean;
  effects: boolean;
  dynamicRes: boolean;
  fpsLimit: FpsLimit;
  perfOverlay: boolean;
  brightness: number; // 0.7 - 1.6
}

export const SETTINGS_KEY = 'sciencelockdown.settings.v1';

type PresetValues = Pick<Settings, 'shadows' | 'textures' | 'lighting' | 'antialias' | 'effects'>;

/** Kalite ön ayarı seçildiğinde tek tek ayarlara yazılan değerler. */
export const PRESETS: Record<QualityPreset, PresetValues> = {
  low: { shadows: 'off', textures: 'low', lighting: 'low', antialias: false, effects: false },
  medium: { shadows: 'off', textures: 'medium', lighting: 'medium', antialias: true, effects: true },
  high: { shadows: 'low', textures: 'high', lighting: 'high', antialias: true, effects: true },
  ultra: { shadows: 'high', textures: 'high', lighting: 'ultra', antialias: true, effects: true },
};

export function applyPreset(s: Settings, q: QualityPreset): Settings {
  return { ...s, quality: q, ...PRESETS[q] };
}

export function defaultSettings(): Settings {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const quality: QualityPreset = coarse ? 'medium' : 'high';
  return {
    master: 0.8,
    music: 0.5,
    sfx: 0.8,
    muted: false,
    controlMode: 'cursor',
    sensitivity: 1,
    smoothing: 0.35,
    dragStyle: 'grab',
    invertY: false,
    quickTurnAnim: true,
    interactAssist: true,
    focusAssist: true,
    reducedMotion: reduce,
    touch: 'auto',
    fov: 72,
    quality,
    renderScale: 1,
    ...PRESETS[quality],
    dynamicRes: false,
    fpsLimit: 0,
    perfOverlay: false,
    brightness: 1,
  };
}

const clamp = (v: unknown, lo: number, hi: number, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const oneOf = <T,>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);

export function sanitizeSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  const quality = oneOf(r.quality, ['low', 'medium', 'high', 'ultra'] as const, d.quality);
  // Eski (v1.0) ayar kayıtlarında ayrıntılı grafik alanları yoktur: ön ayardan türetilir.
  const p = PRESETS[quality];
  return {
    master: clamp(r.master, 0, 1, d.master),
    music: clamp(r.music, 0, 1, d.music),
    sfx: clamp(r.sfx, 0, 1, d.sfx),
    muted: bool(r.muted, d.muted),
    controlMode: oneOf(r.controlMode, ['cursor', 'fps'] as const, d.controlMode),
    sensitivity: clamp(r.sensitivity, 0.3, 2.5, d.sensitivity),
    smoothing: clamp(r.smoothing, 0, 1, d.smoothing),
    dragStyle: oneOf(r.dragStyle, ['grab', 'camera'] as const, d.dragStyle),
    invertY: bool(r.invertY, d.invertY),
    quickTurnAnim: bool(r.quickTurnAnim, d.quickTurnAnim),
    interactAssist: bool(r.interactAssist, d.interactAssist),
    focusAssist: bool(r.focusAssist, d.focusAssist),
    reducedMotion: bool(r.reducedMotion, d.reducedMotion),
    touch: oneOf(r.touch, ['auto', 'on', 'off'] as const, d.touch),
    fov: clamp(r.fov, 60, 95, d.fov),
    quality,
    renderScale: clamp(r.renderScale, 0.5, 1, d.renderScale),
    shadows: oneOf(r.shadows, ['off', 'low', 'high'] as const, p.shadows),
    textures: oneOf(r.textures, ['low', 'medium', 'high'] as const, p.textures),
    lighting: oneOf(r.lighting, ['low', 'medium', 'high', 'ultra'] as const, p.lighting),
    antialias: bool(r.antialias, p.antialias),
    effects: bool(r.effects, p.effects),
    dynamicRes: bool(r.dynamicRes, d.dynamicRes),
    fpsLimit: oneOf(r.fpsLimit, FPS_LIMITS, d.fpsLimit),
    perfOverlay: bool(r.perfOverlay, d.perfOverlay),
    brightness: clamp(r.brightness, 0.7, 1.6, d.brightness),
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
