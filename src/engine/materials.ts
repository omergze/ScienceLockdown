import * as THREE from 'three';
import * as TEX from './textures';
import type { RoomId } from '../core/types';

export interface Theme {
  id: string;
  wallBase: string;
  accent: string;
  accentHex: number;
  floorBase: string;
  floorLine: string;
  light: number;
  fog: number;
  ambient: number;
}

export const THEMES: Record<RoomId, Theme> = {
  hub: { id: 'hub', wallBase: '#2b3340', accent: '#e8e8e8', accentHex: 0xdde6f0, floorBase: '#23292f', floorLine: '#10151a', light: 0xcfe0ff, fog: 0x0e1218, ambient: 0x8090a8 },
  math: { id: 'math', wallBase: '#1b2d4a', accent: '#3d9bff', accentHex: 0x3d9bff, floorBase: '#16233a', floorLine: '#0a1424', light: 0x7fb6ff, fog: 0x08111f, ambient: 0x5a7ab0 },
  physics: { id: 'physics', wallBase: '#3a3326', accent: '#ffb02e', accentHex: 0xffb02e, floorBase: '#2f2a22', floorLine: '#16130e', light: 0xffd08a, fog: 0x14100a, ambient: 0xa08a5a },
  biology: { id: 'biology', wallBase: '#233a2d', accent: '#4ad66d', accentHex: 0x4ad66d, floorBase: '#1e3026', floorLine: '#0d1a12', light: 0xc2ffd0, fog: 0x08140c, ambient: 0x6a9a78 },
  chemistry: { id: 'chemistry', wallBase: '#38304d', accent: '#b37bff', accentHex: 0xb37bff, floorBase: '#9b9cb8', floorLine: '#6e6f8c', light: 0xe2d2ff, fog: 0x120d1c, ambient: 0x9a88c0 },
  control: { id: 'control', wallBase: '#2a2f3a', accent: '#ff5a4a', accentHex: 0xff5a4a, floorBase: '#1c2027', floorLine: '#0b0d11', light: 0xff8a7a, fog: 0x100a0a, ambient: 0x8a6a6a },
  service: { id: 'service', wallBase: '#30343a', accent: '#d9722f', accentHex: 0xd9722f, floorBase: '#26282b', floorLine: '#111214', light: 0xffc9a0, fog: 0x0d0c0b, ambient: 0x8a8078 },
  security: { id: 'security', wallBase: '#25323b', accent: '#5fc6d8', accentHex: 0x5fc6d8, floorBase: '#1b252b', floorLine: '#0b1013', light: 0xbfe6f0, fog: 0x081014, ambient: 0x7a96a4 },
  maintenance: { id: 'maintenance', wallBase: '#3b362c', accent: '#d9b23a', accentHex: 0xd9b23a, floorBase: '#2b2a27', floorLine: '#121210', light: 0xffe2ae, fog: 0x100e0a, ambient: 0x948870 },
  archive: { id: 'archive', wallBase: '#38362f', accent: '#7fb89a', accentHex: 0x7fb89a, floorBase: '#4a3f31', floorLine: '#2a2219', light: 0xffe8c8, fog: 0x0f0d0a, ambient: 0xa49880 },
};

const cache = new Map<string, THREE.Material>();

function std(key: string, params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  let m = cache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    m = new THREE.MeshStandardMaterial(params);
    cache.set(key, m);
  }
  return m;
}

export function color(hex: number, rough = 0.6, metal = 0.1): THREE.MeshStandardMaterial {
  return std(`c:${hex}:${rough}:${metal}`, { color: hex, roughness: rough, metalness: metal });
}

export function emissive(hex: number, intensity = 1.6): THREE.MeshStandardMaterial {
  return std(`e:${hex}:${intensity}`, { color: 0x111111, emissive: hex, emissiveIntensity: intensity, roughness: 0.4, metalness: 0 });
}

export function glass(hex = 0x9fd8ff, opacity = 0.28): THREE.MeshPhysicalMaterial {
  const key = `g:${hex}:${opacity}`;
  let m = cache.get(key) as THREE.MeshPhysicalMaterial | undefined;
  if (!m) {
    m = new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.05, metalness: 0, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
    cache.set(key, m);
  }
  return m;
}

export function holo(hex: number, opacity = 0.35): THREE.MeshBasicMaterial {
  const key = `h:${hex}:${opacity}`;
  let m = cache.get(key) as THREE.MeshBasicMaterial | undefined;
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    cache.set(key, m);
  }
  return m;
}

export function metal(hex = 0x8d97a6, rough = 0.35): THREE.MeshStandardMaterial {
  return std(`m:${hex}:${rough}`, { color: hex, roughness: rough, metalness: 0.85, map: TEX.metalBrushed('#' + hex.toString(16).padStart(6, '0')) });
}

export function darkMetal(): THREE.MeshStandardMaterial {
  return std('dm', { color: 0x2a2f38, roughness: 0.5, metalness: 0.75 });
}

export function hazardMat(): THREE.MeshStandardMaterial {
  return std('hz', { map: TEX.hazard(), roughness: 0.6, metalness: 0.2 });
}

export function textured(map: THREE.Texture, rough = 0.7, metal_ = 0.15, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return std(`t:${map.uuid}:${rough}:${metal_}:${JSON.stringify(extra)}`, { map, roughness: rough, metalness: metal_, ...extra });
}

export function screenMat(tex: THREE.Texture, intensity = 1.1): THREE.MeshStandardMaterial {
  return std(`s:${tex.uuid}:${intensity}`, { color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: intensity, roughness: 0.3, metalness: 0 });
}

/** Duvar/zemin/tavan malzemeleri tek dokuyla paylaşılır; UV ölçeği geometri tarafında ayarlanır. */
export function wallMaterial(theme: Theme): THREE.MeshStandardMaterial {
  const key = `w:${theme.id}`;
  let m = cache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    const map = TEX.wallPanel(theme.wallBase, theme.accent, theme.id.length + 1);
    m = new THREE.MeshStandardMaterial({ map, normalMap: TEX.normalFrom(map, 2.6), roughness: 0.68, metalness: 0.32 });
    cache.set(key, m);
  }
  return m;
}

export function floorMaterial(theme: Theme): THREE.MeshStandardMaterial {
  const key = `f:${theme.id}`;
  let m = cache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    const map = TEX.floorTile(theme.floorBase, theme.floorLine, theme.id.length + 2);
    const gloss = theme.id === 'chemistry';
    m = new THREE.MeshStandardMaterial({ map, normalMap: TEX.normalFrom(map, 1.8), roughness: gloss ? 0.22 : 0.42, metalness: gloss ? 0.1 : 0.3 });
    cache.set(key, m);
  }
  return m;
}

export function ceilingMaterial(theme: Theme): THREE.MeshStandardMaterial {
  const key = `ce:${theme.id}`;
  let m = cache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: TEX.grate('#1c2128'), roughness: 0.8, metalness: 0.3, color: 0xbbbbbb });
    cache.set(key, m);
  }
  return m;
}

/** Köşe/temas karartması: ışık hesabı istemeyen, birleştirilebilen saydam malzeme. */
export function shadeMat(kind: 'edge' | 'blob'): THREE.MeshBasicMaterial {
  const key = `sh:${kind}`;
  let m = cache.get(key) as THREE.MeshBasicMaterial | undefined;
  if (!m) {
    m = new THREE.MeshBasicMaterial({ map: TEX.shade(kind), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    m.userData.mergeTransparent = true;
    cache.set(key, m);
  }
  return m;
}

export function disposeMaterials(): void {
  for (const m of cache.values()) m.dispose();
  cache.clear();
}
