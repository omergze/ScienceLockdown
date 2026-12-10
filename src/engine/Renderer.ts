import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { QualityPreset } from '../core/types';
import type { Settings } from '../state/settings';
import { setAnisotropy } from './textures';
import { mergeStatic, type MergeStats } from './merge';
import type { World } from '../world/World';

export interface QualityConfig {
  pixelRatioCap: number;
  /** Oda kurulurken üretilen parçacık sayısı çarpanı */
  particles: number;
}

export const QUALITY: Record<QualityPreset, QualityConfig> = {
  low: { pixelRatioCap: 0.85, particles: 0.3 },
  medium: { pixelRatioCap: 1, particles: 0.6 },
  high: { pixelRatioCap: 1.5, particles: 1 },
  ultra: { pixelRatioCap: 2, particles: 1.5 },
};

/** Gölge haritası boyutu ve kaç karede bir yenilendiği. */
const SHADOWS = { off: { size: 0, every: 1 }, low: { size: 1024, every: 3 }, high: { size: 2048, every: 1 } } as const;
const LIGHTING = { low: { lights: 2, env: 0.25 }, medium: { lights: 3, env: 0.35 }, high: { lights: 4, env: 0.4 }, ultra: { lights: 6, env: 0.45 } } as const;
const ANISOTROPY = { low: 1, medium: 4, high: 8 } as const;
const BASE_EXPOSURE = 1.2;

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
  private settings: Settings;
  private host: HTMLElement;
  private pmrem: THREE.PMREMGenerator;
  private envTex: THREE.Texture | null = null;
  private fogColor = new THREE.Color(0x0e1218);
  private fogTarget = new THREE.Color(0x0e1218);
  private hemiTarget = new THREE.Color(0x8090a8);
  private wanted: LightAnchor[] = [];
  private wantedDist: number[] = [];
  private lightTimer = 0;
  private lightPos = new THREE.Vector3(1e9, 0, 0);
  private roomVisible: (room: string) => boolean = () => true;
  private applied = { shadows: '', textures: '', effects: '' as '' | 'on' | 'off' };
  private shadowFrame = 0;
  private dynamicScale = 1;
  private size = '';
  /** Ana sahneden sonra çizilen katman (nesne inceleme). */
  overlay: ((r: THREE.WebGLRenderer, aspect: number) => void) | null = null;
  mergeStats: MergeStats = { source: 0, merged: 0 };
  /** Oda ışıklarının güç durumu çarpanı (ör. elektrik kesikken Servis Kanadı loş). */
  roomDim: (room: string) => number = () => 1;
  /** Takip alarmı: ortam ışığı kırmızıya döner. */
  alarm = false;
  private alarmLevel = 0;
  private alarmTime = 0;
  private hemiBase = new THREE.Color(0x8090a8);
  private alarmColor = new THREE.Color(0xff3020);

  constructor(host: HTMLElement, settings: Settings) {
    this.host = host;
    this.settings = settings;
    this.quality = QUALITY[settings.quality];
    this.renderer = new THREE.WebGLRenderer({ antialias: settings.antialias, powerPreference: 'high-performance', alpha: false, stencil: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.info.autoReset = false;
    this.renderer.domElement.className = 'game-canvas';
    this.renderer.domElement.tabIndex = -1;
    host.appendChild(this.renderer.domElement);
    setAnisotropy(this.anisotropy(settings));

    this.camera = new THREE.PerspectiveCamera(settings.fov, 1, 0.08, 120);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.scene.fog = new THREE.FogExp2(0x0e1218, 0.018);
    this.scene.background = new THREE.Color(0x05070a);

    this.hemi = new THREE.HemisphereLight(0x8090a8, 0x242830, 1.15);
    this.scene.add(this.hemi);

    this.key = new THREE.SpotLight(0xffffff, 120, 40, 1.15, 0.7, 1.4);
    this.key.position.set(0, 4, 0);
    this.key.target.position.set(0, 0, 0);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.03;
    this.key.shadow.camera.near = 0.5;
    this.key.shadow.camera.far = 40;
    this.scene.add(this.key, this.key.target);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;

    this.applyQuality(settings);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onResize);
  }

  private onResize = (): void => {
    this.resize();
    // Mobil tarayıcılarda yönelim değişimi gecikmeli bildirilir
    setTimeout(() => this.resize(), 250);
  };

  private anisotropy(s: Settings): number {
    return Math.min(ANISOTROPY[s.textures], this.renderer.capabilities.getMaxAnisotropy());
  }

  private buildPool(count: number): void {
    for (const s of this.slots) {
      this.scene.remove(s.light);
      s.light.dispose();
    }
    this.slots = [];
    for (let i = 0; i < count; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 16, 1.6);
      this.scene.add(light);
      this.slots.push({ light, anchor: null, level: 0 });
    }
    this.lightTimer = 0;
  }

  /** Dünya kurulduktan sonra: ışık çapaları, statik geometri birleştirme ve doku/efekt ayarları. */
  onWorldBuilt(world: World): void {
    this.setAnchors(world.anchors);
    this.roomVisible = (id) => world.rooms.get(id as never)?.group.visible ?? true;
    const total: MergeStats = { source: 0, merged: 0 };
    for (const rt of world.rooms.values()) {
      const s = mergeStatic(rt.group);
      total.source += s.source;
      total.merged += s.merged;
    }
    this.mergeStats = total;
    this.applyTextures();
    this.applyEffects();
  }

  applyQuality(settings: Settings): void {
    this.settings = settings;
    this.quality = QUALITY[settings.quality];
    const light = LIGHTING[settings.lighting];
    if (this.slots.length !== light.lights) this.buildPool(light.lights);
    this.scene.environmentIntensity = light.env;
    this.renderer.toneMappingExposure = BASE_EXPOSURE * settings.brightness;

    if (this.applied.shadows !== settings.shadows) {
      this.applied.shadows = settings.shadows;
      const { size } = SHADOWS[settings.shadows];
      const on = size > 0;
      const toggled = this.renderer.shadowMap.enabled !== on;
      this.renderer.shadowMap.enabled = on;
      this.key.castShadow = on;
      if (on) {
        this.key.shadow.mapSize.set(size, size);
        this.key.shadow.map?.dispose();
        this.key.shadow.map = null;
        this.renderer.shadowMap.needsUpdate = true;
      }
      // gölge açılıp kapanınca shader'lar yeniden derlenmeli
      if (toggled) this.eachMaterial((m) => (m.needsUpdate = true));
    }
    if (this.applied.textures !== settings.textures) this.applyTextures();
    if (this.applied.effects !== (settings.effects ? 'on' : 'off')) this.applyEffects();
    if (this.camera.fov !== settings.fov) this.camera.fov = settings.fov;
    this.camera.updateProjectionMatrix();
    this.resize();
  }

  private eachMaterial(fn: (m: THREE.Material) => void): void {
    const seen = new Set<THREE.Material>();
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!m) return;
      for (const mm of Array.isArray(m) ? m : [m]) {
        if (seen.has(mm)) continue;
        seen.add(mm);
        fn(mm);
      }
    });
  }

  /** Doku kalitesi: eğik açı süzgeci; "Düşük"te yüzey kabartma haritaları da kapatılır. */
  private applyTextures(): void {
    this.applied.textures = this.settings.textures;
    const aniso = this.anisotropy(this.settings);
    setAnisotropy(aniso);
    const detail = this.settings.textures !== 'low';
    this.eachMaterial((mat) => {
      const m = mat as THREE.MeshStandardMaterial;
      if (m.map && m.map.anisotropy !== aniso) {
        m.map.anisotropy = aniso;
        m.map.needsUpdate = true;
      }
      const normal = (m.userData.normal as THREE.Texture | undefined) ?? m.normalMap ?? undefined;
      if (!normal) return;
      m.userData.normal = normal;
      if (normal.anisotropy !== aniso) {
        normal.anisotropy = aniso;
        normal.needsUpdate = true;
      }
      const want = detail ? normal : null;
      if (m.normalMap !== want) {
        m.normalMap = want;
        m.needsUpdate = true;
      }
    });
  }

  /** Ortam efektleri: toz parçacıkları ve parıltı sprite'ları. */
  private applyEffects(): void {
    const on = this.settings.effects;
    this.applied.effects = on ? 'on' : 'off';
    this.scene.traverse((o) => {
      if ((o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite) {
        // görünürlüğü oyun mantığının yönettiği nesnelere dokunmamak için katman kullanılır
        o.layers.set(on ? 0 : 1);
      }
    });
  }

  setDynamicScale(s: number): void {
    if (s === this.dynamicScale) return;
    this.dynamicScale = s;
    this.resize();
  }

  resize(): void {
    const w = Math.max(1, this.host.clientWidth || window.innerWidth);
    const h = Math.max(1, this.host.clientHeight || window.innerHeight);
    const dpr = Math.max(0.4, Math.min(window.devicePixelRatio || 1, this.quality.pixelRatioCap) * this.settings.renderScale * this.dynamicScale);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const key = `${w}x${h}@${dpr.toFixed(3)}`;
    if (key === this.size) return;
    this.size = key;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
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
    this.hemiBase.lerp(this.hemiTarget, k);
    this.alarmLevel += ((this.alarm ? 1 : 0) - this.alarmLevel) * Math.min(1, dt * 5);
    this.alarmTime += dt;
    // azaltılmış hareket seçiliyse nabız yerine sabit ton
    const pulse = this.settings.reducedMotion ? 0.45 : 0.35 + 0.3 * Math.sin(this.alarmTime * 6);
    this.hemi.color.copy(this.hemiBase).lerp(this.alarmColor, Math.max(0, this.alarmLevel * pulse));

    // ışık havuzu: kameraya en yakın çapalar (her karede değil, aralıklarla seçilir)
    const cam = this.camera.position;
    this.lightTimer -= dt;
    if (this.lightTimer <= 0 || cam.distanceToSquared(this.lightPos) > 1) {
      this.lightTimer = 0.2;
      this.lightPos.copy(cam);
      this.selectLights(cam);
    }
    const want = this.wanted;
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
      s.light.intensity = s.anchor.intensity * s.level * this.roomDim(s.anchor.room);
      s.light.color.setHex(s.anchor.color);
    }
  }

  /** Görünür odalardaki en yakın N çapayı, bellek ayırmadan seçer. */
  private selectLights(cam: THREE.Vector3): void {
    const n = this.slots.length;
    const out = this.wanted;
    const dist = this.wantedDist;
    out.length = 0;
    dist.length = 0;
    for (const a of this.anchors) {
      if (!this.roomVisible(a.room)) continue;
      const d = a.pos.distanceToSquared(cam);
      if (out.length === n && d >= dist[n - 1]) continue;
      let i = out.length < n ? out.length : n - 1;
      for (; i > 0 && dist[i - 1] > d; i--) {
        out[i] = out[i - 1];
        dist[i] = dist[i - 1];
      }
      out[i] = a;
      dist[i] = d;
    }
  }

  render(): void {
    const shadow = SHADOWS[this.settings.shadows];
    if (shadow.size && this.shadowFrame++ % shadow.every === 0) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.info.reset();
    this.renderer.render(this.scene, this.camera);
    this.overlay?.(this.renderer, this.camera.aspect);
  }

  /** Performans göstergesi için: şu an çizime aday nesne sayısı. */
  activeObjects(): number {
    let n = 0;
    this.scene.traverseVisible((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !Array.isArray(m.material) && m.material.visible) n++;
    });
    return n;
  }

  get resolution(): string {
    return `${this.renderer.domElement.width}×${this.renderer.domElement.height}`;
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
