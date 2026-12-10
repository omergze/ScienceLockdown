/** Nesneyi ele alıp her açıdan inceleme: ana sahnenin üzerine ayrı küçük bir sahne çizer. */
import * as THREE from 'three';
import { MUG_DIGITS } from '../facility/logic';

export interface InspectInfo {
  title: string;
  hint: string;
}

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const std = (c: number, rough = 0.4, metal = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });

function mug(): THREE.Group {
  const g = new THREE.Group();
  const red = std(0xb8473a, 0.35);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.145, 0.34, 40), red));
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.14, 32), std(0x2a1608, 0.25));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.1705;
  g.add(coffee);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.01, 10, 40), red);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.172;
  g.add(rim);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 12, 28, Math.PI * 1.2), red);
  handle.position.set(0.17, 0, 0);
  handle.rotation.z = -Math.PI * 0.6;
  g.add(handle);
  const front = canvasTex(256, 128, (c) => {
    c.fillStyle = '#f2ead8';
    c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#5a2018';
    c.textAlign = 'center';
    c.font = '700 44px sans-serif';
    c.fillText('KEREM', 128, 56);
    c.font = '24px sans-serif';
    c.fillText('gece vardiyası', 128, 96);
  });
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.157, 0.152, 0.14, 40, 1, true, -0.7, 1.4), new THREE.MeshStandardMaterial({ map: front, roughness: 0.4 }));
  g.add(label);
  const under = canvasTex(256, 256, (c) => {
    c.fillStyle = '#d9d2c2';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#1a1a1a';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 54px "Comic Sans MS", cursive, sans-serif';
    c.fillText(MUG_DIGITS.split('').join(' '), 128, 120);
    c.fillRect(48, 156, 160, 5);
    c.font = '22px sans-serif';
    c.fillText('(unutma!)', 128, 188);
  });
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.144, 40), new THREE.MeshStandardMaterial({ map: under, roughness: 0.7 }));
  bottom.rotation.x = Math.PI / 2;
  bottom.position.y = -0.1712;
  g.add(bottom);
  return g;
}

function photo(): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.04), std(0xb89a5a, 0.3, 0.7)));
  const front = canvasTex(320, 400, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 400);
    sky.addColorStop(0, '#8ab4d8');
    sky.addColorStop(1, '#e8d8b0');
    c.fillStyle = sky;
    c.fillRect(0, 0, 320, 400);
    c.fillStyle = '#4a6a4a';
    c.fillRect(0, 290, 320, 110);
    for (const [x, coat] of [[110, '#f2f2f2'], [212, '#31415a']] as const) {
      c.fillStyle = coat;
      c.beginPath();
      c.ellipse(x, 300, 48, 90, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#c89a78';
      c.beginPath();
      c.arc(x, 178, 36, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#20180c';
    c.font = 'italic 26px serif';
    c.textAlign = 'center';
    c.fillText('ARGE-9 · açılış günü', 160, 384);
  });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.45), new THREE.MeshStandardMaterial({ map: front, roughness: 0.5 }));
  f.position.z = 0.021;
  g.add(f);
  const back = canvasTex(320, 400, (c) => {
    c.fillStyle = '#d8c8a0';
    c.fillRect(0, 0, 320, 400);
    c.fillStyle = '#2a2010';
    c.textAlign = 'center';
    c.font = 'italic 27px serif';
    ['Kerem,', '', 'işler kötüye giderse', 'doğu tünelinden çık.', 'Çipi yanına alma;', 'onu izliyor.', '', 'İki yere sakladım.', '', '— Elif'].forEach((l, i) => c.fillText(l, 160, 60 + i * 33));
  });
  const b = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.48), new THREE.MeshStandardMaterial({ map: back, roughness: 0.8 }));
  b.position.z = -0.021;
  b.rotation.y = Math.PI;
  g.add(b);
  return g;
}

const OBJECTS: Record<string, { make: () => THREE.Group; info: InspectInfo; distance: number }> = {
  mug: { make: mug, distance: 1.25, info: { title: 'Kerem\'in Kupası', hint: 'Sürükleyerek her yönden bakın.' } },
  photo: { make: photo, distance: 1.45, info: { title: 'Çerçeveli Fotoğraf', hint: 'Fotoğrafların arkasına da bakılır.' } },
};

export class Inspector {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.05, 20);
  private pivot = new THREE.Group();
  private cache = new Map<string, THREE.Group>();
  private distance = 1.2;
  private zoomF = 1;
  active: string | null = null;

  constructor() {
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x404858, 1.6));
    const d = new THREE.DirectionalLight(0xffffff, 1.8);
    d.position.set(1, 1.5, 2);
    this.scene.add(d);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: 0x05080d, transparent: true, opacity: 0.82, depthWrite: false }));
    back.position.z = -4;
    back.renderOrder = -1;
    this.scene.add(back, this.pivot);
  }

  open(id: string): InspectInfo | null {
    const def = OBJECTS[id];
    if (!def) return null;
    let obj = this.cache.get(id);
    if (!obj) {
      obj = def.make();
      this.cache.set(id, obj);
    }
    this.pivot.clear();
    this.pivot.add(obj);
    this.pivot.rotation.set(0.25, -0.4, 0);
    this.distance = def.distance;
    this.zoomF = 1;
    this.active = id;
    return def.info;
  }

  /** Piksel cinsinden sürükleme. */
  rotate(dx: number, dy: number): void {
    this.pivot.rotation.y += dx * 0.011;
    this.pivot.rotation.x = Math.max(-1.75, Math.min(1.75, this.pivot.rotation.x + dy * 0.011));
  }

  zoom(delta: number): void {
    this.zoomF = Math.max(0.65, Math.min(1.5, this.zoomF * (1 + delta)));
  }

  get rotation(): { x: number; y: number } {
    return { x: this.pivot.rotation.x, y: this.pivot.rotation.y };
  }

  close(): void {
    this.active = null;
    this.pivot.clear();
  }

  render(renderer: THREE.WebGLRenderer, aspect: number): void {
    if (!this.active) return;
    this.camera.aspect = aspect;
    // dar (dikey) ekranlarda nesne taşmasın diye uzaklaş
    this.camera.position.z = this.distance * this.zoomF * Math.max(1, 1.1 / aspect);
    this.camera.updateProjectionMatrix();
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = auto;
  }
}
