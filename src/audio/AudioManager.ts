import type { Settings } from '../state/settings';

export type SfxName =
  | 'click' | 'beep' | 'success' | 'error' | 'pickup' | 'card' | 'door' | 'doorLock' | 'alarm' | 'step' | 'note' | 'power' | 'escape' | 'select' | 'drop' | 'tick' | 'bond'
  | 'drawer' | 'cabinet' | 'unlock' | 'button' | 'switch' | 'beepKey' | 'fuse' | 'uv' | 'announce' | 'hide' | 'suspicious' | 'alert' | 'chasePulse' | 'search' | 'caught' | 'stun' | 'ambient';

interface Hum {
  osc: OscillatorNode;
  noise: AudioBufferSourceNode;
  gain: GainNode;
  filter: BiquadFilterNode;
  panner: PannerNode;
}

/** Web Audio API ile tamamen prosedürel ses üretimi. Dış ses dosyası kullanılmaz. */
export class AudioManager {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private ambBus!: GainNode;
  private noise: AudioBuffer | null = null;
  private ambNodes: { stop: () => void } | null = null;
  private musicTimer: number | null = null;
  private musicMood: 'off' | 'menu' | 'game' | 'tense' | 'victory' = 'off';
  private settings: Settings;
  private ambFilter: BiquadFilterNode | null = null;
  private lastSfx = new Map<string, number>();
  alarmOn = false;
  private alarmTimer: number | null = null;
  private hums: Hum[] = [];
  /** playAt sırasında efektlerin yönlendirileceği geçici çıkış */
  private route: AudioNode | null = null;

  constructor(settings: Settings) {
    this.settings = settings;
  }

  get unlocked(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  /** Tarayıcı otomatik oynatma kısıtı: kullanıcı etkileşiminden sonra çağrılır. */
  unlock(): void {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.musicBus = this.ctx.createGain();
        this.sfxBus = this.ctx.createGain();
        this.ambBus = this.ctx.createGain();
        const comp = this.ctx.createDynamicsCompressor();
        this.musicBus.connect(this.master);
        this.sfxBus.connect(this.master);
        this.ambBus.connect(this.musicBus);
        this.master.connect(comp);
        comp.connect(this.ctx.destination);
        this.noise = this.makeNoise();
        this.applySettings(this.settings);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      /* ses desteklenmiyor */
    }
  }

  applySettings(s: Settings): void {
    this.settings = s;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const m = s.muted ? 0 : s.master;
    this.master.gain.setTargetAtTime(m, t, 0.05);
    this.musicBus.gain.setTargetAtTime(s.music, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(s.sfx, t, 0.05);
  }

  private makeNoise(): AudioBuffer {
    const ctx = this.ctx!;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  private noiseSrc(loop = false): AudioBufferSourceNode {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    src.loop = loop;
    return src;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, slideTo?: number, bus?: GainNode): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(bus ?? this.route ?? this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private burst(dur: number, freq: number, q: number, vol: number, when = 0, type: BiquadFilterType = 'bandpass', sweepTo?: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise) return;
    const t = ctx.currentTime + when;
    const src = this.noiseSrc();
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.route ?? this.sfxBus);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  play(name: SfxName, arg = 0): void {
    if (!this.unlocked) return;
    const now = performance.now();
    const last = this.lastSfx.get(name) ?? 0;
    if (name !== 'step' && now - last < 40) return;
    this.lastSfx.set(name, now);
    switch (name) {
      case 'click': this.tone(880, 0.06, 'square', 0.08); break;
      case 'select': this.tone(620, 0.07, 'triangle', 0.12); this.tone(930, 0.07, 'triangle', 0.08, 0.05); break;
      case 'drop': this.tone(300, 0.1, 'sine', 0.2, 0, 180); break;
      case 'tick': this.tone(1500, 0.03, 'square', 0.04); break;
      case 'beep': this.tone(1040 + arg * 120, 0.09, 'sine', 0.16); this.tone(1560 + arg * 120, 0.08, 'sine', 0.08, 0.07); break;
      case 'note': this.tone(440 * Math.pow(2, arg / 12), 0.35, 'triangle', 0.14); break;
      case 'bond': this.tone(220, 0.15, 'sawtooth', 0.07, 0, 440); this.burst(0.25, 3000, 2, 0.08); break;
      case 'success': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.16, i * 0.09)); break;
      case 'error': this.tone(180, 0.22, 'sawtooth', 0.14, 0, 110); this.tone(150, 0.25, 'square', 0.07, 0.04, 90); break;
      case 'pickup': this.tone(700, 0.1, 'sine', 0.15); this.tone(1050, 0.16, 'sine', 0.15, 0.08); break;
      case 'card': this.burst(0.18, 5000, 1.5, 0.12, 0, 'highpass'); this.tone(1200, 0.12, 'sine', 0.12, 0.12); break;
      case 'door':
        this.burst(1.3, 220, 1.2, 0.25, 0, 'bandpass', 90);
        this.tone(70, 1.3, 'sawtooth', 0.09, 0, 40);
        this.burst(0.15, 1800, 3, 0.2, 1.25);
        break;
      case 'doorLock': this.tone(120, 0.18, 'square', 0.18, 0, 80); this.tone(90, 0.2, 'square', 0.12, 0.12, 60); break;
      case 'step': this.burst(0.09, 180 + Math.random() * 60, 0.9, 0.22 * (arg || 1), 0, 'lowpass'); break;
      case 'power': this.tone(80, 1.2, 'sawtooth', 0.12, 0, 320); this.burst(1.0, 400, 1, 0.12, 0, 'bandpass', 3000); break;
      case 'alarm': this.tone(740, 0.35, 'square', 0.07, 0, 600); this.tone(740, 0.35, 'square', 0.07, 0.4, 600); break;
      case 'escape': [392, 523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.9, 'triangle', 0.14, i * 0.22)); this.burst(2.2, 300, 0.7, 0.12, 0, 'bandpass', 2400); break;
      case 'drawer': this.burst(0.32, 700, 1.1, 0.16, 0, 'bandpass', 380); this.burst(0.07, 2200, 3, 0.14, 0.3); break;
      case 'cabinet': this.tone(190, 0.35, 'sawtooth', 0.05, 0, 120); this.burst(0.4, 900, 4, 0.1, 0, 'bandpass', 1500); this.burst(0.09, 300, 1, 0.22, 0.38, 'lowpass'); break;
      case 'unlock': this.burst(0.05, 3200, 6, 0.22); this.burst(0.07, 1800, 5, 0.22, 0.11); this.tone(520, 0.1, 'triangle', 0.08, 0.2); break;
      case 'button': this.burst(0.05, 1400, 4, 0.24); this.tone(330, 0.12, 'square', 0.07, 0.03, 220); break;
      case 'switch': this.burst(0.04, 2400, 5, 0.26); this.tone(140, 0.08, 'square', 0.08); break;
      case 'beepKey': this.tone(1180, 0.06, 'sine', 0.12); break;
      case 'fuse': this.burst(0.1, 500, 2, 0.28, 0, 'lowpass'); this.tone(60, 0.6, 'sawtooth', 0.09, 0.12, 100); break;
      case 'uv': this.tone(1800, 0.7, 'sine', 0.05, 0, 2600); this.tone(900, 0.7, 'triangle', 0.04, 0, 1300); break;
      case 'announce': this.tone(660, 0.22, 'sine', 0.12); this.tone(520, 0.34, 'sine', 0.12, 0.22); break;
      case 'hide': this.burst(0.25, 260, 1, 0.2, 0, 'lowpass'); this.burst(0.08, 1500, 4, 0.12, 0.2); break;
      case 'suspicious': this.tone(520, 0.14, 'triangle', 0.16); this.tone(780, 0.18, 'triangle', 0.16, 0.16); break;
      case 'alert': for (let i = 0; i < 3; i++) this.tone(940, 0.16, 'square', 0.1, i * 0.19, 620); this.tone(110, 0.7, 'sawtooth', 0.09); break;
      case 'chasePulse': this.tone(720, 0.1, 'square', 0.05, 0, 520); this.tone(65, 0.16, 'sine', 0.22); break;
      case 'search': this.tone(1320, 0.07, 'sine', 0.1); this.tone(990, 0.12, 'sine', 0.08, 0.1); break;
      case 'caught': this.tone(300, 0.9, 'sawtooth', 0.14, 0, 45); this.burst(0.8, 1200, 0.8, 0.12, 0, 'bandpass', 150); break;
      case 'stun': this.tone(800, 0.8, 'sawtooth', 0.08, 0, 60); break;
      case 'ambient':
        // uzaktan metal gıcırtısı, damla veya havalandırma nefesi
        if (arg < 0.34) this.tone(130 + arg * 200, 0.9, 'sawtooth', 0.018, 0, 90);
        else if (arg < 0.67) this.tone(1900, 0.05, 'sine', 0.035, 0, 900);
        else this.burst(1.8, 380, 0.6, 0.04, 0, 'bandpass', 700);
        break;
    }
  }

  /** Efekti dünyadaki bir noktadan (stereo yön ve uzaklıkla) çalar. */
  playAt(name: SfxName, x: number, z: number): void {
    if (!this.unlocked) return;
    const p = this.makePanner(x, z);
    p.connect(this.sfxBus);
    this.route = p;
    this.play(name);
    this.route = null;
    setTimeout(() => p.disconnect(), 3000);
  }

  private makePanner(x: number, z: number): PannerNode {
    const p = this.ctx!.createPanner();
    p.panningModel = 'equalpower';
    p.distanceModel = 'inverse';
    p.refDistance = 2.5;
    p.rolloffFactor = 1.15;
    p.maxDistance = 40;
    this.setPos(p, x, 1.2, z);
    return p;
  }

  private setPos(p: PannerNode, x: number, y: number, z: number): void {
    if (p.positionX) {
      p.positionX.value = x;
      p.positionY.value = y;
      p.positionZ.value = z;
    } else (p as unknown as { setPosition(a: number, b: number, c: number): void }).setPosition(x, y, z);
  }

  setListener(x: number, z: number, yaw: number): void {
    const l = this.ctx?.listener;
    if (!l) return;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    if (l.positionX) {
      l.positionX.value = x;
      l.positionY.value = 1.6;
      l.positionZ.value = z;
      l.forwardX.value = fx;
      l.forwardY.value = 0;
      l.forwardZ.value = fz;
      l.upX.value = 0;
      l.upY.value = 1;
      l.upZ.value = 0;
    } else {
      const legacy = l as unknown as { setPosition(a: number, b: number, c: number): void; setOrientation(...n: number[]): void };
      legacy.setPosition(x, 1.6, z);
      legacy.setOrientation(fx, 0, fz, 0, 1, 0);
    }
  }

  /** Robot motor sesleri: her robot için konumlu, hıza göre değişen sürekli ses. */
  updateRobots(robots: { x: number; z: number; speed: number; asleep: boolean }[]): void {
    const ctx = this.ctx;
    if (!ctx || !this.unlocked || !this.noise) return;
    while (this.hums.length < robots.length) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 70;
      const noise = this.noiseSrc(true);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 320;
      filter.Q.value = 1.5;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const panner = this.makePanner(0, 0);
      osc.connect(gain);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(panner);
      panner.connect(this.sfxBus);
      osc.start();
      noise.start();
      this.hums.push({ osc, noise, gain, filter, panner });
    }
    this.hums.forEach((h, i) => {
      const r = robots[i];
      const t = ctx.currentTime;
      if (!r) {
        h.gain.gain.setTargetAtTime(0, t, 0.1);
        return;
      }
      this.setPos(h.panner, r.x, 0.6, r.z);
      h.gain.gain.setTargetAtTime(r.asleep ? 0 : 0.07 + Math.min(0.2, r.speed * 0.055), t, 0.1);
      h.osc.frequency.setTargetAtTime(55 + r.speed * 28, t, 0.1);
      h.filter.frequency.setTargetAtTime(260 + r.speed * 180, t, 0.1);
    });
  }

  silenceRobots(): void {
    if (!this.ctx) return;
    for (const h of this.hums) h.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
  }

  // ---------- Ortam ve müzik ----------
  startAmbience(): void {
    const ctx = this.ctx;
    if (!ctx || this.ambNodes || !this.noise) return;
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o2.type = 'sawtooth';
    o1.frequency.value = 55;
    o2.frequency.value = 55.7;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 180;
    this.ambFilter = f;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    o1.connect(f);
    o2.connect(f);
    f.connect(g);
    g.connect(this.ambBus);
    const n = this.noiseSrc(true);
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 600;
    nf.Q.value = 0.5;
    const ng = ctx.createGain();
    ng.gain.value = 0.018;
    n.connect(nf);
    nf.connect(ng);
    ng.connect(this.ambBus);
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = 0.12;
    lg.gain.value = 60;
    lfo.connect(lg);
    lg.connect(f.frequency);
    o1.start();
    o2.start();
    n.start();
    lfo.start();
    this.ambNodes = {
      stop: () => {
        [o1, o2, n, lfo].forEach((x) => {
          try { x.stop(); } catch { /* */ }
        });
      },
    };
  }

  setRoomTone(hz: number): void {
    if (this.ambFilter && this.ctx) this.ambFilter.frequency.setTargetAtTime(hz, this.ctx.currentTime, 0.8);
  }

  setMusic(mood: 'off' | 'menu' | 'game' | 'tense' | 'victory'): void {
    this.musicMood = mood;
    if (!this.ctx) return;
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (mood === 'off') return;
    const prog: Record<string, number[][]> = {
      menu: [[0, 7, 12, 16], [-4, 3, 8, 12], [-2, 5, 10, 14], [-5, 2, 7, 12]],
      game: [[0, 7, 10, 15], [-4, 3, 7, 12], [-2, 5, 9, 14], [-7, 0, 5, 9]],
      tense: [[0, 6, 10, 15], [-1, 5, 10, 14], [0, 6, 10, 15], [-3, 3, 8, 12]],
      victory: [[0, 4, 7, 12], [5, 9, 12, 17], [7, 11, 14, 19], [0, 4, 7, 12]],
    };
    let step = 0;
    const play = () => {
      if (!this.ctx || this.musicMood !== mood) return;
      const chord = prog[mood][step % 4];
      step++;
      const base = mood === 'victory' ? 196 : 110;
      chord.forEach((semi, i) => {
        this.tone(base * Math.pow(2, semi / 12), 7.5, i === 0 ? 'sine' : 'triangle', mood === 'tense' ? 0.05 : 0.035, i * 0.15, undefined, this.musicBus);
      });
      if (mood !== 'tense') {
        const sc = [0, 3, 7, 10, 12, 15, 19];
        for (let k = 0; k < 3; k++) this.tone(base * 4 * Math.pow(2, sc[(Math.random() * sc.length) | 0] / 12), 1.8, 'sine', 0.018, 1.5 + k * 1.9, undefined, this.musicBus);
      }
    };
    play();
    this.musicTimer = window.setInterval(play, 7400);
  }

  startAlarm(): void {
    if (this.alarmTimer !== null) return;
    this.alarmOn = true;
    this.play('alarm');
    this.alarmTimer = window.setInterval(() => {
      if (this.alarmOn) this.play('alarm');
    }, 3200);
  }

  stopAlarm(): void {
    this.alarmOn = false;
    if (this.alarmTimer !== null) clearInterval(this.alarmTimer);
    this.alarmTimer = null;
  }

  dispose(): void {
    this.stopAlarm();
    if (this.musicTimer !== null) clearInterval(this.musicTimer);
    this.ambNodes?.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}
