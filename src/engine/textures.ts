import * as THREE from 'three';

/** Prosedürel canvas dokuları. Aynı parametreler için önbellekten döner. */
const cache = new Map<string, THREE.CanvasTexture>();
let anisotropy = 4;
export function setAnisotropy(n: number): void {
  anisotropy = n;
}

function make(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number], srgb = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = anisotropy;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

function cached(key: string, fn: () => THREE.CanvasTexture): THREE.CanvasTexture {
  let t = cache.get(key);
  if (!t) {
    t = fn();
    cache.set(key, t);
  }
  return t;
}

// deterministik rastgele
function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function speckle(g: CanvasRenderingContext2D, w: number, h: number, amount: number, seed: number, alpha = 0.06): void {
  const r = rng(seed);
  for (let i = 0; i < amount; i++) {
    const v = r() > 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${alpha * r()})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

export function noiseBump(): THREE.CanvasTexture {
  return cached('bump', () =>
    make(
      128,
      128,
      (g, w, h) => {
        g.fillStyle = '#808080';
        g.fillRect(0, 0, w, h);
        speckle(g, w, h, 2500, 7, 0.5);
      },
      [4, 4],
      false,
    ),
  );
}

export function wallPanel(base: string, accent: string, seed = 1): THREE.CanvasTexture {
  return cached(`wall:${base}:${accent}:${seed}`, () =>
    make(512, 512, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      const r = rng(seed);
      // paneller
      for (let y = 0; y < 2; y++) {
        for (let x = 0; x < 2; x++) {
          const px = x * 256;
          const py = y * 256;
          const shade = 0.04 * (r() - 0.5);
          g.fillStyle = `rgba(255,255,255,${0.04 + shade})`;
          g.fillRect(px + 6, py + 6, 244, 244);
          g.strokeStyle = 'rgba(0,0,0,0.55)';
          g.lineWidth = 3;
          g.strokeRect(px + 3, py + 3, 250, 250);
          g.strokeStyle = 'rgba(255,255,255,0.10)';
          g.lineWidth = 1;
          g.strokeRect(px + 7, py + 7, 242, 242);
          // perçinler
          g.fillStyle = 'rgba(0,0,0,0.5)';
          for (const [cx, cy] of [[16, 16], [240, 16], [16, 240], [240, 240]]) {
            g.beginPath();
            g.arc(px + cx, py + cy, 3, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = 'rgba(255,255,255,0.22)';
            g.beginPath();
            g.arc(px + cx - 1, py + cy - 1, 1.2, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = 'rgba(0,0,0,0.5)';
          }
        }
      }
      // vurgu çizgisi
      g.fillStyle = accent;
      g.globalAlpha = 0.9;
      g.fillRect(0, 248, w, 6);
      g.globalAlpha = 0.3;
      g.fillRect(0, 258, w, 2);
      g.globalAlpha = 1;
      speckle(g, w, h, 1800, seed + 3);
    }),
  );
}

export function floorTile(base: string, line: string, seed = 2): THREE.CanvasTexture {
  return cached(`floor:${base}:${line}:${seed}`, () =>
    make(512, 512, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      const r = rng(seed);
      for (let y = 0; y < 2; y++)
        for (let x = 0; x < 2; x++) {
          g.fillStyle = `rgba(255,255,255,${0.025 + r() * 0.05})`;
          g.fillRect(x * 256 + 4, y * 256 + 4, 248, 248);
        }
      g.strokeStyle = line;
      g.lineWidth = 4;
      g.globalAlpha = 0.9;
      g.strokeRect(0, 0, w, h);
      g.beginPath();
      g.moveTo(256, 0);
      g.lineTo(256, h);
      g.moveTo(0, 256);
      g.lineTo(w, 256);
      g.stroke();
      g.globalAlpha = 1;
      speckle(g, w, h, 3200, seed + 5, 0.08);
    }),
  );
}

export function grate(base: string, seed = 3): THREE.CanvasTexture {
  return cached(`grate:${base}`, () =>
    make(256, 256, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,0.55)';
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          g.beginPath();
          g.ellipse(x * 32 + 16, y * 32 + 16, 9, 9, 0, 0, Math.PI * 2);
          g.fill();
        }
      g.strokeStyle = 'rgba(255,255,255,0.07)';
      g.lineWidth = 2;
      g.strokeRect(1, 1, w - 2, h - 2);
      speckle(g, w, h, 900, seed);
    }),
  );
}

export function hazard(a = '#e8b100', b = '#16181c'): THREE.CanvasTexture {
  return cached(`hazard:${a}:${b}`, () =>
    make(128, 128, (g, w, h) => {
      g.fillStyle = b;
      g.fillRect(0, 0, w, h);
      g.fillStyle = a;
      for (let i = -2; i < 6; i++) {
        g.beginPath();
        g.moveTo(i * 32, h);
        g.lineTo(i * 32 + 16, h);
        g.lineTo(i * 32 + 16 + h, 0);
        g.lineTo(i * 32 + h, 0);
        g.closePath();
        g.fill();
      }
    }),
  );
}

export function metalBrushed(base: string): THREE.CanvasTexture {
  return cached(`metal:${base}`, () =>
    make(256, 256, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      const r = rng(11);
      for (let i = 0; i < 500; i++) {
        g.strokeStyle = `rgba(255,255,255,${r() * 0.06})`;
        g.beginPath();
        const y = r() * h;
        g.moveTo(0, y);
        g.lineTo(w, y + (r() - 0.5) * 3);
        g.stroke();
      }
      speckle(g, w, h, 600, 12);
    }),
  );
}

export function label(text: string, opts: { w?: number; h?: number; fg?: string; bg?: string; sub?: string; font?: number; border?: string } = {}): THREE.CanvasTexture {
  const w = opts.w ?? 512;
  const h = opts.h ?? 128;
  const key = `label:${text}:${w}:${h}:${opts.fg}:${opts.bg}:${opts.sub}:${opts.font}:${opts.border}`;
  return cached(key, () =>
    make(
      w,
      h,
      (g) => {
        g.fillStyle = opts.bg ?? '#0b1320';
        g.fillRect(0, 0, w, h);
        if (opts.border) {
          g.strokeStyle = opts.border;
          g.lineWidth = 6;
          g.strokeRect(4, 4, w - 8, h - 8);
        }
        g.fillStyle = opts.fg ?? '#cfe8ff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const fs = opts.font ?? Math.floor(h * (opts.sub ? 0.42 : 0.5));
        g.font = `700 ${fs}px "Segoe UI", system-ui, sans-serif`;
        g.fillText(text, w / 2, opts.sub ? h * 0.38 : h / 2, w - 24);
        if (opts.sub) {
          g.font = `500 ${Math.floor(fs * 0.5)}px "Segoe UI", system-ui, sans-serif`;
          g.globalAlpha = 0.75;
          g.fillText(opts.sub, w / 2, h * 0.78, w - 24);
        }
      },
      undefined,
    ),
  );
}

/** Çok satırlı metin içeren pano dokusu (beyaz tahta, poster, ekran). */
export function board(lines: string[], opts: { w?: number; h?: number; fg?: string; bg?: string; title?: string; accent?: string; font?: number; align?: CanvasTextAlign } = {}): THREE.CanvasTexture {
  const w = opts.w ?? 512;
  const h = opts.h ?? 512;
  const key = `board:${lines.join('|')}:${w}:${h}:${opts.fg}:${opts.bg}:${opts.title}:${opts.accent}:${opts.font}:${opts.align}`;
  return cached(key, () =>
    make(w, h, (g) => {
      g.fillStyle = opts.bg ?? '#0d1824';
      g.fillRect(0, 0, w, h);
      const accent = opts.accent ?? '#4aa8ff';
      g.fillStyle = accent;
      g.globalAlpha = 0.18;
      g.fillRect(0, 0, w, h * 0.14);
      g.globalAlpha = 1;
      g.fillRect(0, h * 0.14, w, 3);
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      if (opts.title) {
        g.fillStyle = accent;
        g.font = `700 ${Math.floor(h * 0.075)}px "Segoe UI", system-ui, sans-serif`;
        g.fillText(opts.title, 20, h * 0.07, w - 40);
      }
      g.fillStyle = opts.fg ?? '#dff1ff';
      const fs = opts.font ?? Math.floor(h * 0.062);
      g.font = `600 ${fs}px "Segoe UI", system-ui, sans-serif`;
      g.textAlign = opts.align ?? 'left';
      const x = opts.align === 'center' ? w / 2 : 22;
      lines.forEach((ln, i) => g.fillText(ln, x, h * 0.2 + fs * 1.35 * (i + 0.6), w - 40));
      g.strokeStyle = accent;
      g.globalAlpha = 0.5;
      g.lineWidth = 4;
      g.strokeRect(2, 2, w - 4, h - 4);
    }),
  );
}

export function gridTexture(color: string, bg = 'rgba(0,0,0,0)', cells = 8): THREE.CanvasTexture {
  return cached(`grid:${color}:${bg}:${cells}`, () =>
    make(256, 256, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = color;
      g.lineWidth = 2;
      const s = w / cells;
      for (let i = 0; i <= cells; i++) {
        g.beginPath();
        g.moveTo(i * s, 0);
        g.lineTo(i * s, h);
        g.moveTo(0, i * s);
        g.lineTo(w, i * s);
        g.stroke();
      }
    }),
  );
}

/** Zeminde yön okları / çizgiler için şerit dokusu. */
export function arrowStrip(color: string): THREE.CanvasTexture {
  return cached(`arrows:${color}`, () =>
    make(128, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = color;
      for (let i = 0; i < 2; i++) {
        const y = i * 128;
        g.beginPath();
        g.moveTo(64, y + 14);
        g.lineTo(112, y + 70);
        g.lineTo(80, y + 70);
        g.lineTo(80, y + 112);
        g.lineTo(48, y + 112);
        g.lineTo(48, y + 70);
        g.lineTo(16, y + 70);
        g.closePath();
        g.fill();
      }
    }),
  );
}

export function leafTexture(c1: string, c2: string): THREE.CanvasTexture {
  return cached(`leaf:${c1}:${c2}`, () =>
    make(128, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const grd = g.createLinearGradient(0, 0, w, 0);
      grd.addColorStop(0, c1);
      grd.addColorStop(0.5, c2);
      grd.addColorStop(1, c1);
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(64, 4);
      g.bezierCurveTo(130, 70, 120, 190, 64, 252);
      g.bezierCurveTo(8, 190, -2, 70, 64, 4);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(64, 10);
      g.lineTo(64, 245);
      for (let i = 1; i < 7; i++) {
        g.moveTo(64, 20 + i * 32);
        g.lineTo(100, 4 + i * 32);
        g.moveTo(64, 20 + i * 32);
        g.lineTo(28, 4 + i * 32);
      }
      g.stroke();
    }, undefined),
  );
}

/** Yüzey desenindeki koyu derzleri girinti sayarak normal haritası üretir (ek dosya indirmeden kabartma). */
export function normalFrom(source: THREE.CanvasTexture, strength = 2): THREE.CanvasTexture {
  return cached(`normal:${source.uuid}:${strength}`, () => {
    const S = 256;
    const t = make(
      S,
      S,
      (g) => {
        g.drawImage(source.image as HTMLCanvasElement, 0, 0, S, S);
        const src = g.getImageData(0, 0, S, S).data;
        const out = g.createImageData(S, S);
        const at = (x: number, y: number) => {
          const i = (((y + S) % S) * S + ((x + S) % S)) * 4;
          return (src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11) / 255;
        };
        for (let y = 0; y < S; y++)
          for (let x = 0; x < S; x++) {
            const nx = -(at(x + 1, y) - at(x - 1, y)) * strength;
            const ny = -(at(x, y - 1) - at(x, y + 1)) * strength;
            const len = Math.hypot(nx, ny, 1);
            const i = (y * S + x) * 4;
            out.data[i] = ((nx / len) * 0.5 + 0.5) * 255;
            out.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
            out.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
            out.data[i + 3] = 255;
          }
        g.putImageData(out, 0, 0);
      },
      undefined,
      false,
    );
    t.repeat.copy(source.repeat);
    return t;
  });
}

/** Köşe ve temas karartması: 'edge' bir kenardan solan şerit, 'blob' yumuşak daire. */
export function shade(kind: 'edge' | 'blob'): THREE.CanvasTexture {
  return cached(`shade:${kind}`, () =>
    make(64, 64, (g, w, h) => {
      const gr = kind === 'edge' ? g.createLinearGradient(0, 0, 0, h) : g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(0,0,0,0.62)');
      gr.addColorStop(kind === 'edge' ? 0.35 : 0.55, 'rgba(0,0,0,0.3)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }),
  );
}

export function disposeTextures(): void {
  for (const t of cache.values()) t.dispose();
  cache.clear();
}
