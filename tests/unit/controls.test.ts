import { describe, expect, it } from 'vitest';
import { PointerGesture } from '../../src/input/gesture';
import { LookSmoother, TurnTween, wrapAngle } from '../../src/player/look';
import { Stamina } from '../../src/player/stamina';
import { DynamicResolution, FrameLimiter } from '../../src/engine/frame';
import { applyPreset, defaultSettings, PRESETS, sanitizeSettings } from '../../src/state/settings';

describe('tıklama / sürükleme ayrımı', () => {
  it('küçük titreme tıklama sayılır', () => {
    const g = new PointerGesture();
    g.down(100, 100, 0);
    expect(g.move(104, 103)).toBeNull();
    expect(g.up(120)).toBe('click');
  });
  it('eşiği aşan hareket sürüklemedir; ilk adım kamerayı sıçratmaz', () => {
    const g = new PointerGesture();
    g.down(100, 100, 0);
    expect(g.move(120, 100)).toEqual({ dx: 0, dy: 0 });
    expect(g.move(130, 105)).toEqual({ dx: 10, dy: 5 });
    expect(g.up(200)).toBe('drag');
  });
  it('geri başlangıca dönülse de sürükleme tıklamaya dönüşmez', () => {
    const g = new PointerGesture();
    g.down(0, 0, 0);
    g.move(50, 0);
    g.move(0, 0);
    expect(g.up(100)).toBe('drag');
  });
  it('uzun basılı tutma tıklama değildir', () => {
    const g = new PointerGesture();
    g.down(0, 0, 0);
    expect(g.up(2000)).toBe('hold');
  });
});

describe('kamera', () => {
  it('yumuşatma toplam dönüşü değiştirmez', () => {
    for (const smoothing of [0, 0.35, 1]) {
      const s = new LookSmoother();
      s.add(1, -0.5);
      let yaw = 0;
      let pitch = 0;
      for (let i = 0; i < 300; i++) {
        const d = s.step(1 / 60, smoothing);
        yaw += d.yaw;
        pitch += d.pitch;
      }
      expect(yaw).toBeCloseTo(1, 5);
      expect(pitch).toBeCloseTo(-0.5, 5);
    }
  });
  it('yumuşatma kapalıyken dönüş anında uygulanır', () => {
    const s = new LookSmoother();
    s.add(0.7, 0);
    expect(s.step(1 / 60, 0).yaw).toBeCloseTo(0.7);
  });
  it('hızlı dönüş tam 90° döner; art arda basış birikir', () => {
    const t = new TurnTween();
    t.start(Math.PI / 2, 0.28);
    let a = t.step(0.1);
    t.start(Math.PI / 2, 0.28);
    for (let i = 0; i < 60; i++) a += t.step(1 / 60);
    expect(a).toBeCloseTo(Math.PI, 5);
    expect(t.active).toBe(false);
  });
  it('wrapAngle açıyı −π…π aralığına getirir', () => {
    expect(wrapAngle(Math.PI * 2 + 0.2)).toBeCloseTo(0.2);
  });
});

describe('dayanıklılık', () => {
  it('yaklaşık 6 saniyede tükenir, toparlanana kadar koşulmaz', () => {
    const s = new Stamina();
    let t = 0;
    while (s.update(0.1, true, true)) t += 0.1;
    expect(t).toBeGreaterThan(5.5);
    expect(t).toBeLessThan(6.5);
    expect(s.exhausted).toBe(true);
    for (let i = 0; i < 40; i++) s.update(0.1, false, false);
    expect(s.exhausted).toBe(false);
    expect(s.update(0.1, true, true)).toBe(true);
  });
  it('Öğrenme Modu’nda sınırsızdır', () => {
    const s = new Stamina();
    for (let i = 0; i < 500; i++) s.update(0.1, true, true, true);
    expect(s.value).toBe(1);
  });
});

describe('kare hızı', () => {
  it('30 FPS sınırı 120 Hz ekranda kareleri atlar', () => {
    const l = new FrameLimiter();
    l.limit = 30;
    let run = 0;
    for (let i = 0; i < 120; i++) if (l.shouldRun(i * (1000 / 120))) run++;
    expect(run).toBeGreaterThanOrEqual(29);
    expect(run).toBeLessThanOrEqual(31);
  });
  it('sınırsızda her kare çalışır', () => {
    const l = new FrameLimiter();
    expect([0, 1, 2, 3].every((t) => l.shouldRun(t))).toBe(true);
  });
  it('dinamik çözünürlük yavaşken düşer, hızlanınca geri yükselir', () => {
    const d = new DynamicResolution();
    for (let i = 0; i < 400; i++) d.sample(1 / 30, 60);
    expect(d.scale).toBe(DynamicResolution.MIN);
    for (let i = 0; i < 1500; i++) d.sample(1 / 60, 60);
    expect(d.scale).toBe(1);
  });
});

describe('ayarlar', () => {
  it('eski (v1.0) ayar kaydı korunur ve yeni alanlar ön ayardan doldurulur', () => {
    const s = sanitizeSettings({ master: 0.3, sensitivity: 1.8, quality: 'low', invertY: true });
    expect(s.master).toBe(0.3);
    expect(s.sensitivity).toBe(1.8);
    expect(s.invertY).toBe(true);
    expect(s.shadows).toBe(PRESETS.low.shadows);
    expect(s.controlMode).toBe(defaultSettings().controlMode);
  });
  it('ön ayar tek tek grafik alanlarını yazar', () => {
    const s = applyPreset(defaultSettings(), 'ultra');
    expect(s).toMatchObject({ quality: 'ultra', ...PRESETS.ultra });
  });
  it('geçersiz değerler reddedilir', () => {
    const s = sanitizeSettings({ fpsLimit: 47, shadows: 'max', brightness: 9, controlMode: 'vr' });
    expect(s.fpsLimit).toBe(0);
    expect(['off', 'low', 'high']).toContain(s.shadows);
    expect(s.brightness).toBe(1.6);
    expect(s.controlMode).toBe('cursor');
  });
});
