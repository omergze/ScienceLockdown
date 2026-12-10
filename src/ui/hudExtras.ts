/** Gizlilik göstergeleri (dayanıklılık, duruş, tehdit), yakalanma geçişi ve performans paneli. */
import { h } from './dom';
import type { Threat } from '../enemy/EnemyManager';
import type { EnemyState } from '../enemy/brain';

const THREAT_TEXT: Record<EnemyState, string> = {
  idle: 'Devriye yakında',
  patrol: 'Devriye yakında',
  return: 'Robot devriyeye dönüyor',
  suspicious: 'ŞÜPHELENDİ — saklanın',
  investigate: 'SESİ ARAŞTIRIYOR',
  chase: 'FARK EDİLDİNİZ — KOŞUN',
  search: 'SİZİ ARIYOR',
};

export interface StealthState {
  stamina: number;
  exhausted: boolean;
  crouching: boolean;
  hidden: boolean;
  /** Tehlikeli bölgede mi? (null: robot yok) */
  zone: 'danger' | 'safe' | null;
  threat: Threat | null;
}

export class StealthHud {
  readonly el: HTMLElement;
  private stamina: HTMLElement;
  private staminaFill: HTMLElement;
  private stance: HTMLElement;
  private zone: HTMLElement;
  private threat: HTMLElement;
  private threatText: HTMLElement;
  private threatFill: HTMLElement;
  private arrow: HTMLElement;
  private vignette: HTMLElement;
  private locker: HTMLElement;
  private last = '';

  constructor() {
    this.staminaFill = h('i');
    this.stamina = h('div', { class: 'stamina hidden', 'data-testid': 'stamina', title: 'Dayanıklılık' }, this.staminaFill);
    this.stance = h('div', { class: 'stance hidden', 'data-testid': 'stance' });
    this.zone = h('div', { class: 'zone hidden', 'data-testid': 'zone' });
    this.threatText = h('span');
    this.threatFill = h('i');
    this.threat = h('div', { class: 'threat hidden', 'data-testid': 'threat', role: 'status' }, h('b', { class: 'threat-eye' }, '◉'), this.threatText, h('div', { class: 'threat-bar' }, this.threatFill));
    this.arrow = h('div', { class: 'threat-arrow hidden', 'data-testid': 'threat-arrow' }, h('i'));
    this.vignette = h('div', { class: 'danger-vignette' });
    this.locker = h('div', { class: 'locker-view hidden', 'data-testid': 'locker-view' }, h('span', null, 'Saklanıyorsunuz · E ile çıkın'));
    this.el = h('div', { class: 'stealth-hud' }, this.vignette, this.locker, this.arrow, this.threat, h('div', { class: 'stance-row' }, this.zone, this.stance), this.stamina);
  }

  update(s: StealthState): void {
    const t = s.threat;
    const key = `${Math.round(s.stamina * 50)}|${s.exhausted}|${s.crouching}|${s.hidden}|${s.zone}|${t ? `${t.state}|${Math.round(t.level * 40)}|${Math.round(t.bearing * 20)}` : ''}`;
    if (key === this.last) return;
    this.last = key;
    this.stamina.classList.toggle('hidden', s.stamina > 0.995);
    this.stamina.classList.toggle('exhausted', s.exhausted);
    this.staminaFill.style.width = `${Math.round(s.stamina * 100)}%`;
    this.stance.classList.toggle('hidden', !s.crouching && !s.hidden);
    this.stance.textContent = s.hidden ? 'SAKLI' : 'ÇÖMELMİŞ · sessiz';
    this.zone.classList.toggle('hidden', !s.zone);
    if (s.zone) {
      this.zone.textContent = s.zone === 'danger' ? '⚠ DEVRİYE BÖLGESİ' : '✓ GÜVENLİ BÖLGE';
      this.zone.className = `zone ${s.zone}`;
    }
    this.locker.classList.toggle('hidden', !s.hidden);
    const show = !!t && (t.level > 0.04 || t.state === 'chase' || t.state === 'search' || t.state === 'investigate');
    this.threat.classList.toggle('hidden', !show);
    this.arrow.classList.toggle('hidden', !show);
    this.vignette.classList.toggle('on', t?.state === 'chase');
    if (show && t) {
      const tone = t.state === 'chase' ? 'chase' : t.state === 'suspicious' || t.state === 'investigate' || t.state === 'search' ? 'warn' : 'calm';
      this.threat.className = `threat ${tone}`;
      this.threat.dataset.state = t.state;
      this.threatText.textContent = THREAT_TEXT[t.state];
      this.threatFill.style.width = `${Math.round(t.level * 100)}%`;
      this.arrow.className = `threat-arrow ${tone}`;
      this.arrow.style.transform = `rotate(${t.bearing}rad)`;
    }
  }

  clear(): void {
    this.update({ stamina: 1, exhausted: false, crouching: false, hidden: false, zone: null, threat: null });
  }
}

export interface PerfSample {
  fps: number;
  frameMs: number;
  cpuMs: number;
  calls: number;
  triangles: number;
  objects: number;
  resolution: string;
  limit: number;
}

export class PerfOverlay {
  readonly el = h('pre', { class: 'perf-overlay hidden', 'data-testid': 'perf-overlay' });

  setVisible(v: boolean): void {
    this.el.classList.toggle('hidden', !v);
  }

  get visible(): boolean {
    return !this.el.classList.contains('hidden');
  }

  update(s: PerfSample): void {
    this.el.textContent = [
      `FPS        ${s.fps.toFixed(0)}${s.limit ? ` / sınır ${s.limit}` : ''}`,
      `Kare       ${s.frameMs.toFixed(1)} ms`,
      `CPU        ${s.cpuMs.toFixed(2)} ms`,
      `Çizim      ${s.calls} çağrı`,
      `Üçgen      ${s.triangles.toLocaleString('tr-TR')}`,
      `Nesne      ${s.objects}`,
      `Çözünürlük ${s.resolution}`,
    ].join('\n');
  }
}
