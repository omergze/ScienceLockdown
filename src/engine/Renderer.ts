import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { QualityPreset } from '../core/types';
import type { Settings } from '../state/settings';
import { setAnisotropy } from './textures';

export interface QualityConfig {
  pixelRatioCap: number;
  shadows: boolean;
  shadowSize: number;
  poolLights: number;
  antialias: boolean;
  envIntensity: number;
  particles: number;
}

export const QUALITY: Record<QualityPreset, QualityConfig> = {
  low: { pixelRatioCap: 0.85, shadows: false, shadowSize: 512, poolLights: 2, antialias: false, envIntensity: 0.25, particles: 0.3 },
  medium: { pixelRatioCap: 1, shadows: false, shadowSize: 1024, poolLights: 3, antialias: true, envIntensity: 0.35, particles: 0.6 },
  high: { pixelRatioCap: 1.5, shadows: true, shadowSize: 1024, poolLights: 4, antialias: true, envIntensity: 0.4, particles: 1 },
  ultra: { pixelRatioCap: 2, shadows: true, shadowSize: 2048, poolLights: 6, antialias: true, envIntensity: 0.45, particles: 1.5 },
};

export interface LightAnchor {
  pos: THREE.Vector3;
  color: number;
  intensity: number;
  distance: number;
  room: string;
}

interface Slot {
  light: THREE.PointLight;
  anchor: LightAnchor | null;
  level: number; // 0..1 sönme/yanma
}

export class GameRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly hemi: THREE.HemisphereLight;
  readonly key: THREE.SpotLight;
  private slots: Slot[] = [];
  private anchors: LightAnchor[] = [];
  quality: QualityConfig;
  private presetName: QualityPreset;
  private settings: Settings;
  private host: HTMLElement;
  private pmrem: THREE.PMREMGenerator;
  private envTex: THREE.Texture | null = null;
  private fogColor = new THREE.Color(0x0e1218);
  private fogTarget = new THREE.Color(0x0e1218);
  private hemiTarget = new THREE.Color(0x8090a8);
  frameTimes: number[] = [];

  constructor(host: HTMLElement, settings: Settings) {
    this.host = host;
    this.settings = settings;
    this.presetName = settings.quality;
    this.quality = QUALITY[settings.quality];
    this.renderer = new THREE.WebGLRenderer({ antialias: this.quality.antialias, powerPreference: 'high-performance', alpha: false, stencil: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.className = 'game-canvas';
    this.renderer.domElement.tabIndex = -1;
    host.appendChild(this.renderer.domElement);
    setAnisotropy(Math.min(4, this.renderer.capabilities.getMaxAnisotropy()));

    this.camera = new THREE.PerspectiveCamera(settings.fov, 1, 0.08, 120);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.scene.fog = new THREE.FogExp2(0x0e1218, 0.018);
    this.scene.background = new THREE.Color(0x05070a);

    this.hemi = new THREE.HemisphereLight(0x8090a8, 0x181a20, 0.75);
    this.scene.add(this.hemi);

    this.key = new THREE.SpotLight(0xffffff, 120, 40, 1.15, 0.7, 1.4);
    this.key.position.set(0, 4, 0);
    this.key.target.position.set(0, 0, 0);
    this.scene.add(this.key, this.key.target);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;

    this.buildPool();
    this.applyQuality(settings);
    this.resize();
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onResize);
  }

  private onResize = (): void => {
    this.resize();
    // Mobil tarayıcılarda yönelim değişimi gecikmeli bildirilir
    setTimeout(() => this.resize(), 250);
  };

  private buildPool(): void {
    for (const s of this.slots) {
      this.scene.remove(s.light);
      s.light.dispose();
    }
    this.slots = [];
    for (let i = 0; i < this.quality.poolLights; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 16, 1.6);
      this.scene.add(light);
      this.slots.push({ light, anchor: null, level: 0 });
    }
  }

  applyQuality(settings: Settings): void {
    this.settings = settings;
    const changed = this.presetName !== settings.quality;
    this.presetName = settings.quality;
    this.quality = QUALITY[settings.quality];
    if (changed || this.slots.length !== this.quality.poolLights) this.buildPool();
    this.renderer.shadowMap.enabled = this.quality.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.key.castShadow = this.quality.shadows;
    if (this.quality.shadows) {
      this.key.shadow.mapSize.set(this.quality.shadowSize, this.quality.shadowSize);
      this.key.shadow.bias = -0.0004;
      this.key.shadow.normalBias = 0.03;
      this.key.shadow.camera.near = 0.5;
      this.key.shadow.camera.far = 40;
      this.key.shadow.map?.dispose();
      this.key.shadow.map = null;
    }
    this.scene.environmentIntensity = this.quality.envIntensity;
    this.camera.fov = settings.fov;
    this.camera.updateProjectionMatrix();
    this.resize();
    // gölge/shader değişimi
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!m) return;
      (Array.isArray(m) ? m : [m]).forEach((mm) => (mm.needsUpdate = true));
    });
  }

  resize(): void {
    const w = Math.max(1, this.host.clientWidth || window.innerWidth);
    const h = Math.max(1, this.host.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality.pixelRatioCap) * this.settings.renderScale;
    this.renderer.setPixelRatio(Math.max(0.4, dpr));
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setAnchors(a: LightAnchor[]): void {
    this.anchors = a;
  }

  setRoomAmbience(fog: number, ambient: number, fogDensity = 0.018): void {
    this.fogTarget.setHex(fog);
    this.hemiTarget.setHex(ambient);
    (this.scene.fog as THREE.FogExp2).density = fogDensity;
  }

  setKeyLight(x: number, y: number, z: number, color: number, intensity: number, tx = x, tz = z): void {
    this.key.position.set(x, y, z);
    this.key.target.position.set(tx, 0, tz);
    this.key.color.setHex(color);
    this.key.intensity = intensity;
  }

  update(dt: number): void {
    // ortam rengi geçişi
    const k = 1 - Math.exp(-dt * 2.2);
    this.fogColor.lerp(this.fogTarget, k);
    (this.scene.fog as THREE.FogExp2).color.copy(this.fogColor);
    (this.scene.background as THREE.Color).copy(this.fogColor).multiplyScalar(0.5);
    this.hemi.color.lerp(this.hemiTarget, k);

    // ışık havuzu: kameraya en yakın çapaları seç
    const cam = this.camera.position;
    const scored = this.anchors.map((a) => ({ a, d: a.pos.distanceToSquared(cam) })).sort((x, y) => x.d - y.d);
    const want = scored.slice(0, this.slots.length).map((s) => s.a);
    // kullanılan çapalar tutulur
    for (const s of this.slots) {
      if (s.anchor && !want.includes(s.anchor)) {
        s.level = Math.max(0, s.level - dt * 4);
        if (s.level <= 0) s.anchor = null;
      }
    }
    for (const a of want) {
      if (this.slots.some((s) => s.anchor === a)) continue;
      const free = this.slots.find((s) => !s.anchor);
      if (free) {
        free.anchor = a;
        free.level = 0;
        free.light.position.copy(a.pos);
        free.light.color.setHex(a.color);
        free.light.distance = a.distance;
      }
    }
    for (const s of this.slots) {
      if (!s.anchor) {
        s.light.intensity = 0;
        continue;
      }
      if (want.includes(s.anchor)) s.level = Math.min(1, s.level + dt * 4);
      s.light.intensity = s.anchor.intensity * s.level;
      s.light.color.setHex(s.anchor.color);
    }
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  get info(): { calls: number; triangles: number; geometries: number; textures: number } {
    const i = this.renderer.info;
    return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures };
  }

  dispose(): void {
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onResize);
    this.envTex?.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
