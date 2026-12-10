import * as THREE from 'three';
import { GameRenderer } from '../engine/Renderer';
import { THEMES } from '../engine/materials';
import { DynamicResolution, FrameLimiter } from '../engine/frame';
import { Inspector } from '../engine/Inspector';
import { World } from '../world/World';
import type { Door } from '../world/doors';
import type { DeviceId, HideSpot } from '../world/kit';
import { isDangerZone, ROOM_SPAWN } from '../world/layout';
import { InputManager } from '../input/InputManager';
import { TouchControls } from '../input/TouchControls';
import { PlayerController } from '../player/PlayerController';
import { AudioManager, type SfxName } from '../audio/AudioManager';
import { EnemyManager } from '../enemy/EnemyManager';
import { Progress, START_CHECKPOINT, labCheckpoint, type Checkpoint, type LearningScope } from '../state/progress';
import { applyPreset, loadSettings, saveSettings, type Settings } from '../state/settings';
import { computeResults } from '../state/results';
import { UI, type HudState } from '../ui/UI';
import { PuzzleModal } from '../ui/PuzzleModal';
import { breakerPanel, cabinetKeypad, patternPanel, symbolPanel, type DeviceCtx } from '../ui/devicePanels';
import { h } from '../ui/dom';
import { ANNOUNCEMENTS, CAUGHT_LINES, CHIP_LINES, ENDING_LINES, INTRO_LINES, LAB_ANNOUNCEMENTS, POWER_LINES, SECRET_ENDING_LINE, WING_ENTRY_LINES } from '../content/story';
import { ALL_ITEMS, FINAL_CHALLENGES, getClue, getItem, getPuzzle, previousPuzzle } from '../content';
import { SECRET_IDS } from '../content/facility';
import { facilityStep } from '../facility/logic';
import type { PuzzleDef } from '../content/types';
import { isWingRoom, LAB_META, LAB_ORDER, ROOM_NAMES, type GameMode, type LabId, type RoomId } from './types';
import { fmtTime } from './math';

export type GameState = 'boot' | 'menu' | 'intro' | 'playing' | 'puzzle' | 'overlay' | 'paused' | 'cinematic' | 'caught' | 'ending' | 'results' | 'gameover';

const ROOM_LAB: Record<RoomId, LabId | null> = { hub: null, math: 'math', physics: 'physics', biology: 'biology', chemistry: 'chemistry', control: 'final', service: null, security: null, maintenance: null, archive: null };
const AUTOSAVE_EVERY = 8;
const LOCKDOWN_CAPTURE_PENALTY = 90;

/** Yakalanınca dönülen güvenli noktalar. */
const SAFE_SPOTS: Record<'connector' | 'security' | 'archive', Checkpoint> = {
  connector: { room: 'service', x: -15, z: -8.2, yaw: 0 },
  security: { room: 'security', x: -33.2, z: -15.5, yaw: -Math.PI / 2 },
  archive: { room: 'archive', x: -31.4, z: -25, yaw: -Math.PI / 2 },
};

export class Game {
  readonly host: HTMLElement;
  settings: Settings;
  readonly progress = new Progress();
  readonly audio: AudioManager;
  readonly gfx: GameRenderer;
  readonly world: World;
  readonly input: InputManager;
  readonly player: PlayerController;
  readonly touch: TouchControls;
  readonly ui: UI;
  readonly modal: PuzzleModal;
  readonly enemies: EnemyManager;
  readonly inspector = new Inspector();
  state: GameState = 'boot';
  room: RoomId = 'hub';
  private last = performance.now();
  private menuT = 0;
  private saveAcc = 0;
  private cineT = 0;
  private cineStartMs = 0;
  private lastPauseAt = 0;
  private warned = new Set<number>();
  private lastTickSec = -1;
  private fpsAcc = { t: 0, n: 0, fps: 0, frameMs: 0 };
  private cpuMs = 0;
  private perfAcc = 0;
  private invOpen = false;
  private frameNo = 0;
  private testMode: boolean;
  private ndc = new THREE.Vector2();
  private offscreen = new THREE.Vector2(9, 9);
  private limiter = new FrameLimiter();
  private dynRes = new DynamicResolution();
  private overrideCooldown = 0;
  private targetAt = 0;
  private chaseAcc = 0;
  private ambientAcc = 6;
  private closeCaught: (() => void) | null = null;
  private caughtTimer = 0;

  constructor(host: HTMLElement, uiParent: HTMLElement, opts: { quality?: string; test?: boolean; control?: string } = {}) {
    this.host = host;
    this.testMode = !!opts.test;
    this.settings = loadSettings();
    if (opts.quality && ['low', 'medium', 'high', 'ultra'].includes(opts.quality)) this.settings = applyPreset(this.settings, opts.quality as Settings['quality']);
    if (opts.control === 'fps' || opts.control === 'cursor') this.settings.controlMode = opts.control;
    this.audio = new AudioManager(this.settings);
    this.gfx = new GameRenderer(host, this.settings);
    this.gfx.overlay = (r, aspect) => this.inspector.render(r, aspect);
    this.world = new World(
      this.gfx.scene,
      this.progress,
      {
        onStation: (id) => this.useStation(id),
        onClue: (id) => this.readClue(id),
        onDoor: (id) => this.useDoor(id),
        onCardSlot: (lab) => this.useCardSlot(lab as LabId),
        onFinalTerminal: () => this.useFinalTerminal(),
        onFinalDoor: () => this.useFinalDoor(),
        onProp: (id, msg) => this.useProp(id, msg),
        sfx: (n, a) => this.audio.play(n as SfxName, a),
        notify: (m, k) => this.ui.toast(m, k ?? 'info', 4200),
        onLoot: (items, note) => this.takeLoot(items, note),
        onDevice: (id) => this.useDevice(id),
        onInspect: (id) => this.inspect(id),
        onHide: (spot) => this.hide(spot),
      },
      this.gfx.quality,
    );
    this.world.extra.lockdown = true;
    this.world.build();
    this.gfx.onWorldBuilt(this.world);
    // güç gelene kadar Servis Kanadı acil aydınlatmada kalır
    this.gfx.roomDim = (r) => (isWingRoom(r as RoomId) && !this.progress.has('power_restored') ? 0.62 : 1);
    this.enemies = new EnemyManager(this.gfx.scene, this.world.collision);
    this.world.extra.robots = () => this.enemies.snapshot();
    this.enemies.onCapture = () => this.capture();
    this.enemies.onState = (r, s, prev) => {
      if (s === 'suspicious') this.audio.playAt('suspicious', r.pos.x, r.pos.z);
      else if (s === 'investigate' || s === 'search') this.audio.playAt('search', r.pos.x, r.pos.z);
      else if (s === 'chase') {
        this.audio.play('alert');
        this.audio.setMusic('tense');
      }
      if (prev === 'chase' && !this.enemies.isChasing) this.audio.setMusic('game');
    };
    this.input = new InputManager(this.gfx.renderer.domElement, {
      onInteract: () => this.interact(),
      onInventory: () => this.toggleInventory(),
      onPause: () => this.onEscape(),
      onHint: () => this.requestHint(),
      onLockLost: () => {
        if (this.state === 'playing') {
          this.lastPauseAt = performance.now();
          this.pause();
        }
      },
      onClickAt: (x, y) => this.clickAt(x, y),
      onQuickTurn: (d) => this.state === 'playing' && this.player.quickTurn(d),
      onCrouch: () => this.state === 'playing' && this.player.toggleCrouch(),
      onCycleTarget: () => this.cycleTarget(),
    });
    this.player = new PlayerController(this.gfx.camera, this.world.collision, this.input, this.settings);
    this.player.onStep = (k) => this.audio.play('step', k === 'run' ? 1.35 : k === 'crouch' ? 0.3 : 0.8);
    this.ui = new UI(
      uiParent,
      {
        newGame: (m, s, t) => this.startGame(m, s, t),
        continueGame: () => this.continueGame(),
        resume: () => this.resume(),
        restart: () => this.startGame(this.progress.data.mode, this.progress.data.scope, this.progress.data.timePressure),
        toMenu: () => this.toMenu(),
        settingsChanged: (s) => this.applySettings(s),
        hint: () => this.requestHint(),
        openInventory: () => this.toggleInventory(),
        closeInventory: () => {
          this.invOpen = false;
          this.leaveOverlay();
        },
        pause: () => this.pause(),
        switchToLearning: () => this.switchToLearning(),
        nextHintFor: (id) => this.revealHint(id),
        uiClick: () => this.audio.play('click'),
        closeOverlay: () => this.leaveOverlay(),
        combine: (a, b) => this.combine(a, b),
      },
      this.settings,
      this.progress,
    );
    this.modal = new PuzzleModal(this.ui.root, this.progress);
    this.touch = new TouchControls(this.ui.root, this.input, {
      onInteract: () => this.interact(),
      onInventory: () => this.toggleInventory(),
      onHint: () => this.requestHint(),
      onPause: () => this.pause(),
      onCrouch: () => this.state === 'playing' && this.player.toggleCrouch(),
      onTap: (x, y) => this.clickAt(x, y),
    });
    window.addEventListener('resize', () => this.onResize());
    // Yakalama aşamasında çalışır: envanter açıkken Tab/I yalnızca kapatır (girdi yöneticisi yeniden açmasın).
    window.addEventListener(
      'keydown',
      (e) => {
        this.unlockAudio();
        if ((e.code === 'Tab' || e.code === 'KeyI') && this.invOpen) {
          e.preventDefault();
          e.stopPropagation();
          this.ui.closeTop();
        } else if (e.code === 'Tab' && this.state !== 'playing') e.preventDefault();
      },
      true,
    );
    window.addEventListener('pointerdown', () => this.unlockAudio(), { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.pause();
    });
    window.addEventListener('blur', () => {
      if (this.state === 'playing') this.pause();
    });
    this.applySettings(this.settings, false);
    this.boot();
    if (this.testMode) this.exposeTestHooks();
    requestAnimationFrame(() => this.loop());
  }

  // ================================================================ başlangıç ve ayarlar
  private boot(): void {
    const pk = this.progress.peek();
    if (!pk.ok && pk.reason !== 'empty') {
      this.progress.clear();
      setTimeout(() => this.ui.toast(pk.reason === 'corrupt' ? 'Kayıtlı oyun bozuk olduğu için silindi. Yeni bir oyun başlatabilirsiniz.' : 'Kayıt eski bir sürümden; yeni oyun başlatın.', 'warn', 6000), 300);
    }
    this.toMenu(true);
  }

  private unlockAudio(): void {
    if (this.audio.unlocked) return;
    this.audio.unlock();
    this.audio.startAmbience();
    this.audio.setMusic(this.state === 'menu' ? 'menu' : 'game');
  }

  applySettings(s: Settings, persist = true): void {
    this.settings = s;
    this.ui.settings = s;
    this.audio.applySettings(s);
    this.gfx.applyQuality(s);
    this.player.setSettings(s);
    this.input.setMode(s.controlMode, s.dragStyle);
    this.limiter.limit = s.fpsLimit;
    if (!s.dynamicRes) {
      this.dynRes.reset();
      this.gfx.setDynamicScale(1);
    }
    this.ui.perf.setVisible(s.perfOverlay);
    const root = document.documentElement;
    root.dataset.control = s.controlMode;
    root.classList.toggle('reduced-motion', s.reducedMotion);
    root.classList.toggle('effects', s.effects);
    this.updateTouchVisibility();
    if (persist) saveSettings(s);
  }

  private get touchActive(): boolean {
    return this.settings.touch === 'on' || (this.settings.touch === 'auto' && typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
  }

  private updateTouchVisibility(): void {
    this.touch.setVisible(this.state === 'playing' && this.touchActive);
    document.documentElement.classList.toggle('touch-ui', this.touchActive);
  }

  private onResize(): void {
    this.gfx.resize();
  }

  // ================================================================ durum yönetimi
  private setState(s: GameState): void {
    const prev = this.state;
    this.state = s;
    const playing = s === 'playing';
    this.input.setEnabled(playing);
    this.updateTouchVisibility();
    const hudStates: GameState[] = ['playing', 'puzzle', 'overlay', 'paused', 'cinematic', 'caught'];
    if (hudStates.includes(s)) this.ui.showHud();
    else this.ui.hideHud();
    document.documentElement.dataset.state = s;
    if (!playing) {
      this.input.releaseLock();
      this.ui.setPrompt(null);
      this.audio.silenceRobots();
      if (this.gfx) this.gfx.alarm = false;
    } else if (prev === 'puzzle' || prev === 'overlay') {
      // paneli kapatan oyuncuya toparlanma süresi (takip sırasında panel zaten açılamaz)
      this.enemies.grace = Math.max(this.enemies.grace, 1.5);
    }
  }

  private lockPointer(): void {
    if (!this.touchActive) this.input.requestLock();
  }

  private toMenu(initial = false): void {
    if (!initial && (this.state === 'playing' || this.state === 'paused' || this.state === 'puzzle' || this.state === 'overlay')) this.save();
    this.modal.close();
    this.ui.closeAll();
    this.clearRunEffects();
    this.setState('menu');
    this.player.frozen = false;
    this.enemies.configure('learning');
    this.world.extra.lockdown = true;
    this.world.extra.instantLock = true;
    this.world.resetDoors();
    this.syncFinal(true);
    this.applyRoom('hub', true);
    this.audio.stopAlarm();
    this.audio.setMusic('menu');
    this.ui.showMenu(this.progress.hasSave());
  }

  private clearRunEffects(): void {
    clearTimeout(this.caughtTimer);
    this.closeCaught?.();
    this.closeCaught = null;
    this.inspector.close();
    this.invOpen = false;
    this.overrideCooldown = 0;
    this.player.crouching = false;
    this.player.hidden = null;
    this.player.stamina.reset();
    this.ui.stealth.clear();
  }

  private save(): void {
    if (this.progress.data.escaped) return;
    const p = this.player;
    const at = p.hidden ? p.hidden.exit : p.pos;
    this.progress.data.checkpoint = { room: this.room, x: at.x, z: at.z, yaw: p.yaw };
    this.progress.save();
  }

  // ================================================================ oyun başlatma
  startGame(mode: GameMode, scope: LearningScope, timePressure = true): void {
    this.ui.closeAll();
    this.ui.hideMenu();
    this.clearRunEffects();
    this.progress.start(mode, scope, timePressure);
    this.warned.clear();
    this.world.extra.lockdown = true;
    this.world.extra.instantLock = true;
    this.world.resetDoors();
    this.syncFinal(true);
    this.enemies.configure(mode, 0);
    this.placePlayer();
    this.setState('intro');
    this.ui.showIntro(INTRO_LINES, () => {
      this.progress.data.introSeen = true;
      this.beginPlay(true);
    });
  }

  continueGame(): void {
    const r = this.progress.load();
    if (!r.ok) {
      this.ui.toast('Kayıt yüklenemedi; yeni oyun başlatın.', 'warn');
      this.progress.clear();
      this.ui.showMenu(false);
      return;
    }
    this.ui.closeAll();
    this.ui.hideMenu();
    this.clearRunEffects();
    this.warned.clear();
    const d = this.progress.data;
    this.world.extra.lockdown = !d.finalOpen;
    this.world.extra.instantLock = true;
    this.world.resetDoors();
    this.syncFinal(true);
    this.enemies.configure(d.mode, d.captures);
    this.placePlayer();
    this.beginPlay(false);
  }

  private placePlayer(): void {
    const d = this.progress.data;
    let cp: Checkpoint = { ...d.checkpoint };
    // kapısı açılmamış odaya yerleşme yok
    const need = cp.room === 'hub' ? null : cp.room === 'archive' ? 'door_archive' : isWingRoom(cp.room) ? 'door_service' : `door_${cp.room}`;
    if (need && !d.doors.includes(need)) cp = { ...START_CHECKPOINT };
    // tehlikeli bölgede kaydedildiyse son güvenli noktadan devam
    if (d.mode !== 'learning' && isDangerZone(cp.x, cp.z)) cp = { ...d.safeSpot };
    this.player.teleport(cp.x, cp.z, cp.yaw);
    this.applyRoom(this.world.roomAt(cp.x, cp.z), true);
  }

  private beginPlay(fresh: boolean): void {
    this.setState('playing');
    this.audio.setMusic('game');
    this.refreshWorld();
    this.syncFinal(true);
    this.lockPointer();
    if (fresh) {
      ANNOUNCEMENTS.forEach((t, i) => setTimeout(() => this.state !== 'menu' && this.ui.announce(t), 600 + i * 2200));
      this.audio.play('announce');
      if (this.progress.isLearning) this.ui.toast('Öğrenme Modu: robot ve süre yok, ipucu sınırsız.', 'ok', 4500);
      else if (this.settings.controlMode === 'cursor' && !this.touchActive) this.ui.toast('Tıklayarak kullanın · sürükleyerek bakın · WASD ile yürüyün', 'info', 6500);
    } else this.ui.toast('Oyun yüklendi. İyi şanslar!', 'ok');
    this.save();
  }

  private refreshWorld(): void {
    this.world.refresh();
  }

  /** Final kapısı, güneş ışığı ve kilitlenme durumunu ilerlemeye göre eşitler. */
  private syncFinal(instant: boolean): void {
    const fd = this.world.extra.finalDoor as Door | undefined;
    const out = this.world.extra.outside as { group: THREE.Group; light: THREE.PointLight } | undefined;
    const open = this.progress.data.finalOpen;
    this.world.extra.lockdown = !open;
    this.world.extra.instantLock = instant;
    if (fd) {
      if (open) {
        if (!fd.isOpen) fd.open(instant);
        fd.setState('open');
      } else {
        fd.close(true);
        fd.setState('locked');
      }
    }
    if (out) {
      out.group.visible = open;
      out.light.intensity = open ? 120 : 0;
    }
    this.world.refresh();
  }

  // ================================================================ oda değişimi
  private applyRoom(room: RoomId, silent = false): void {
    const changed = room !== this.room;
    this.room = room;
    this.world.setCurrentRoom(room);
    this.world.updateVisibility(room);
    const rt = this.world.get(room);
    const th = THEMES[room];
    this.gfx.setRoomAmbience(th.fog, th.ambient, rt.fogDensity);
    this.gfx.setKeyLight(rt.key.x, rt.key.y, rt.key.z, rt.key.color, rt.key.intensity * this.gfx.roomDim(room));
    this.audio.setRoomTone(rt.tone);
    // Servis Kanadı'ndan çıkan oyuncunun izi kaybedilir (robot kovalama durumunda donup kalmasın)
    if (changed && !isWingRoom(room)) for (const r of this.enemies?.robots ?? []) r.brain.loseAtBoundary();
    this.enemies?.group && (this.enemies.group.visible = this.world.get('service').group.visible);
    if (changed && !silent && this.state === 'playing') {
      this.ui.toast(ROOM_NAMES[room], 'info', 2000);
      this.save();
    }
  }

  // ================================================================ ana döngü
  private loop(): void {
    requestAnimationFrame(() => this.loop());
    const now = performance.now();
    if (!this.limiter.shouldRun(now)) return;
    const raw = Math.max(0, (now - this.last) / 1000);
    const dt = Math.min(0.05, raw);
    this.last = now;
    this.fpsAcc.t += raw;
    this.fpsAcc.n++;
    if (this.fpsAcc.t >= 0.5) {
      this.fpsAcc.fps = this.fpsAcc.n / this.fpsAcc.t;
      this.fpsAcc.frameMs = (this.fpsAcc.t / this.fpsAcc.n) * 1000;
      this.fpsAcc.t = 0;
      this.fpsAcc.n = 0;
    }
    const t0 = performance.now();
    this.tick(dt);
    this.frameNo++;
    // Bulmaca penceresi ekranı kapladığında 3D sahne seyrek çizilir (pil ve CPU tasarrufu)
    const covered = this.state === 'puzzle';
    if (!covered || this.frameNo % 12 === 0) {
      this.gfx.update(dt);
      this.gfx.render();
    }
    this.cpuMs += (performance.now() - t0 - this.cpuMs) * 0.1;
    if (this.settings.dynamicRes && this.state === 'playing' && raw < 0.25 && this.dynRes.sample(raw, this.settings.fpsLimit || 60)) this.gfx.setDynamicScale(this.dynRes.scale);
    if (this.ui.perf.visible) {
      this.perfAcc += raw;
      if (this.perfAcc > 0.25) {
        this.perfAcc = 0;
        const i = this.gfx.info;
        this.ui.perf.update({ fps: this.fpsAcc.fps, frameMs: this.fpsAcc.frameMs, cpuMs: this.cpuMs, calls: i.calls, triangles: i.triangles, objects: this.gfx.activeObjects(), resolution: this.gfx.resolution, limit: this.settings.fpsLimit });
      }
    }
  }

  private tick(dt: number): void {
    const st = this.state;
    if (st === 'menu' || st === 'intro' || st === 'boot') {
      this.menuT += dt;
      const t = this.menuT * 0.12;
      const cam = this.gfx.camera;
      cam.position.set(Math.sin(t) * 7.5, 1.85 + Math.sin(t * 1.7) * 0.15, 3.6);
      cam.lookAt(Math.sin(t) * 3, 2.0 + Math.sin(t * 0.9) * 0.2, -6);
      this.world.update(dt);
      return;
    }
    if (st === 'playing' || st === 'cinematic') {
      this.progress.tick(dt);
      if (st === 'playing') {
        this.player.unlimitedStamina = this.progress.isLearning;
        this.player.update(dt);
      }
      this.world.update(dt);
      const r = this.world.roomAt(this.player.pos.x, this.player.pos.z);
      if (r !== this.room) this.applyRoom(r);
      this.enemies.group.visible = this.world.get('service').group.visible;
      if (st === 'cinematic') this.cineTick(dt);
      else {
        this.wingTick(dt);
        if (this.state !== 'playing') return;
        this.updateTarget();
        this.saveAcc += dt;
        if (this.saveAcc >= AUTOSAVE_EVERY) {
          this.saveAcc = 0;
          this.save();
        }
        this.checkExit();
      }
      this.timerTick();
      this.updateHud();
      return;
    }
    // bulmaca / envanter / duraklatma / yakalanma: dünya yavaşlar, robotlar tamamen durur
    this.world.interact.update(this.gfx.camera, false);
    if (st === 'puzzle' || st === 'overlay') {
      this.world.update(dt * 0.5);
      this.progress.tick(dt);
      this.timerTick();
      this.updateHud();
    } else if (st === 'paused') this.updateHud();
  }

  /** Servis Kanadı: robotlar, kontrol noktaları, gizlilik göstergeleri ve sesler. */
  private wingTick(dt: number): void {
    const p = this.player;
    const prog = this.progress;
    const inWing = isWingRoom(this.room);
    const hostile = !prog.isLearning && !prog.data.finalOpen && this.enemies.robots.length > 0;
    this.overrideCooldown = Math.max(0, this.overrideCooldown - dt);
    this.ambientAcc -= dt;
    if (this.ambientAcc <= 0) {
      this.ambientAcc = inWing ? 5 + Math.random() * 7 : 14 + Math.random() * 14;
      this.audio.play('ambient', Math.random());
    }
    if (inWing) this.updateSafeSpot();
    const danger = inWing && isDangerZone(p.pos.x, p.pos.z);
    if (hostile && inWing) {
      if (prog.setFlag('wing_entered')) {
        this.enemies.grace = 6;
        this.audio.play('announce');
        this.ui.announce(WING_ENTRY_LINES[0]);
        this.ui.toast('Devriye robotu aktif! C ile çömelin, görüş hattını kesin veya dolaba saklanın.', 'warn', 7000);
      }
      this.enemies.update(dt, { x: p.pos.x, z: p.pos.z, yaw: p.yaw, crouching: p.crouching, hidden: p.hidden ? 'locker' : null, noise: p.noise }, this.settings.effects);
      if (this.state !== 'playing') return; // yakalandı
      this.audio.setListener(p.pos.x, p.pos.z, p.yaw);
      this.audio.updateRobots(this.enemies.robots.map((r) => ({ x: r.pos.x, z: r.pos.z, speed: r.speed, asleep: r.brain.asleep })));
      if (this.enemies.isChasing) {
        this.chaseAcc -= dt;
        if (this.chaseAcc <= 0) {
          this.chaseAcc = 0.48;
          this.audio.play('chasePulse');
        }
      }
    } else {
      this.enemies.threat = null;
      this.audio.silenceRobots();
    }
    this.gfx.alarm = inWing && this.enemies.isChasing;
    this.ui.stealth.update({
      stamina: p.stamina.value,
      exhausted: p.stamina.exhausted,
      crouching: p.crouching,
      hidden: !!p.hidden,
      zone: hostile && inWing ? (danger ? 'danger' : 'safe') : null,
      threat: this.enemies.threat,
    });
  }

  private updateSafeSpot(): void {
    const p = this.player.pos;
    if (isDangerZone(p.x, p.z)) return;
    const spot = this.room === 'security' && p.x < -31.8 ? SAFE_SPOTS.security : this.room === 'archive' && p.x < -29.8 ? SAFE_SPOTS.archive : this.room === 'service' && p.z > -11.8 ? SAFE_SPOTS.connector : null;
    if (!spot) return;
    const cur = this.progress.data.safeSpot;
    if (cur.x === spot.x && cur.z === spot.z) return;
    this.progress.data.safeSpot = { ...spot };
    this.save();
    if (!this.progress.isLearning && this.progress.has('wing_entered')) this.ui.toast('✓ Kontrol noktası kaydedildi', 'ok', 2200);
  }

  /** Robot yakaladı: kısa geçiş, son güvenli noktaya dönüş. İlerleme ve eşyalar korunur. */
  capture(): void {
    if (this.state !== 'playing') return;
    const d = this.progress.data;
    d.captures++;
    const penalty = d.mode === 'lockdown' && d.timePressure ? LOCKDOWN_CAPTURE_PENALTY : 0;
    d.elapsed += penalty;
    this.setState('caught');
    this.progress.save();
    this.audio.play('caught');
    this.audio.setMusic('game');
    this.ui.stealth.clear();
    const lines = [`NÖBETÇİ: “${CAUGHT_LINES[(d.captures - 1) % CAUGHT_LINES.length]}”`, 'Son güvenli noktaya döndürülüyorsunuz. Eşyalarınız ve ilerlemeniz korundu.'];
    if (penalty) lines.push(`Süre cezası: −${penalty} saniye`);
    if (d.mode === 'escape' && d.captures === 3) lines.push('Devriyenin sensörleri ısındı: artık sizi daha geç fark edecek.');
    this.closeCaught = this.ui.showCaught(lines);
    this.caughtTimer = window.setTimeout(() => {
      if (this.state !== 'caught') return;
      const s = d.safeSpot;
      this.player.crouching = false;
      this.player.stamina.reset();
      this.player.teleport(s.x, s.z, s.yaw);
      this.enemies.reset(d.captures, d.mode);
      this.applyRoom(this.world.roomAt(s.x, s.z), true);
      this.closeCaught?.();
      this.closeCaught = null;
      this.setState('playing');
      this.save();
      this.lockPointer();
    }, 2400);
  }

  private timerTick(): void {
    const p = this.progress;
    if (!p.isTimed || p.data.escaped) return;
    const rem = p.remaining();
    for (const w of [600, 300, 60]) {
      if (rem <= w && !this.warned.has(w)) {
        this.warned.add(w);
        this.ui.toast(`⏱ Kalan süre: ${w / 60} dakika!`, 'warn', 4500);
        this.audio.play('alarm');
      }
    }
    const sec = Math.ceil(rem);
    if (rem <= 10 && sec !== this.lastTickSec) {
      this.lastTickSec = sec;
      this.audio.play('tick');
    }
    if (rem <= 0 && this.state !== 'gameover') this.timeUp();
  }

  private timeUp(): void {
    this.modal.close();
    this.ui.closeAll();
    this.clearRunEffects();
    this.setState('gameover');
    this.audio.stopAlarm();
    const { mode, timePressure } = this.progress.data;
    const r = computeResults(this.progress);
    this.progress.clear();
    this.ui.showGameOver(
      () => this.startGame(mode, 'all', timePressure),
      () => this.switchToLearning(),
      () => this.toMenu(),
      `${r.solved}/${r.totalPuzzles} bulmaca çözüldü · ${r.wrong} yanlış deneme · ${r.hints} ipucu.`,
    );
  }

  switchToLearning(): void {
    this.ui.closeAll();
    const d = this.progress.data;
    d.mode = 'learning';
    d.elapsed = Math.min(d.elapsed, 3600);
    this.warned.clear();
    this.enemies.configure('learning');
    this.progress.save();
    this.refreshWorld();
    this.setState('playing');
    this.updateHud();
    this.ui.toast('Öğrenme Moduna geçildi: robot ve süre yok, sınırsız ipucu.', 'ok', 4500);
    this.lockPointer();
  }

  // ================================================================ duraklatma / örtüler
  private onEscape(): void {
    const now = performance.now();
    if (now - this.lastPauseAt < 250) return;
    switch (this.state) {
      case 'playing':
        this.pause();
        break;
      case 'paused':
        if (this.ui.hasPanel && this.ui.top()?.dataset.testid !== 'pause') this.ui.closeTop();
        else this.resume();
        break;
      case 'puzzle':
        this.modal.close();
        break;
      case 'overlay':
        if (this.ui.hasPanel) this.ui.closeTop();
        else this.leaveOverlay();
        break;
      default:
        break;
    }
  }

  pause(): void {
    if (this.state !== 'playing') return;
    this.save();
    this.setState('paused');
    this.ui.showPause();
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.ui.closeAll();
    this.setState('playing');
    this.lockPointer();
  }

  private enterOverlay(): boolean {
    if (this.state !== 'playing') return false;
    this.setState('overlay');
    return true;
  }

  private leaveOverlay(): void {
    if (this.state !== 'overlay' || this.ui.hasPanel) return;
    this.setState('playing');
    this.lockPointer();
  }

  /** Takip sırasında panel açıp zamanı durdurmak engellenir. */
  private blockedByChase(): boolean {
    if (!this.enemies.isChasing || !isDangerZone(this.player.pos.x, this.player.pos.z)) return false;
    this.audio.play('doorLock');
    this.ui.toast('Robot peşinizde! Önce izinizi kaybettirin.', 'bad', 2400);
    return true;
  }

  private toggleInventory(): void {
    if (this.invOpen) {
      this.ui.closeTop();
      return;
    }
    if (this.state !== 'playing' || this.blockedByChase() || !this.enterOverlay()) return;
    this.invOpen = true;
    this.audio.play('select');
    this.ui.showInventory();
  }

  private combine(a: string, b: string): string | null {
    const msg = this.progress.combine(a, b);
    if (msg) {
      this.audio.play('unlock');
      this.refreshWorld();
      this.save();
    } else this.audio.play('error');
    return msg;
  }

  // ================================================================ etkileşim
  interact(): void {
    if (this.state !== 'playing') return;
    if (this.player.hidden) {
      this.player.unhide();
      this.audio.play('hide');
      return;
    }
    const t = this.world.interact.current;
    if (!t) return;
    this.world.interact.clearCycle();
    t.item.onInteract();
  }

  private toNdc(x: number, y: number): THREE.Vector2 {
    const r = this.gfx.renderer.domElement.getBoundingClientRect();
    return this.ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  }

  /** Serbest imleç modunda tıklama veya dokunmatik ekranda dokunma: ışın o noktadan atılır. */
  clickAt(x: number, y: number): void {
    if (this.state !== 'playing') return;
    if (this.player.hidden) {
      this.interact();
      return;
    }
    const t = this.world.interact.pick(this.gfx.camera, this.toNdc(x, y));
    if (!t) return;
    if (!t.inRange) {
      this.ui.toast(`${t.item.name()} için biraz daha yaklaşın.`, 'info', 1800);
      return;
    }
    this.world.interact.clearCycle();
    t.item.onInteract();
  }

  /** F: yakındaki etkileşilebilir nesneler arasında gez; istenirse kamerayı ona çevir. */
  cycleTarget(): void {
    if (this.state !== 'playing' || this.player.hidden) return;
    const t = this.world.interact.cycle(this.gfx.camera);
    if (!t) {
      this.ui.toast('Yakında etkileşilebilir nesne yok.', 'info', 1600);
      return;
    }
    this.audio.play('tick');
    if (this.settings.focusAssist) {
      const c = this.world.interact.centerOf(t.item);
      this.player.focusOn(c.x, c.y, c.z);
    }
  }

  private updateTarget(): void {
    // ışın testi saniyede en çok ~30 kez yapılır (tıklama anında ayrıca atılır)
    const now = performance.now();
    if (now - this.targetAt < 30) return;
    this.targetAt = now;
    const canvas = this.gfx.renderer.domElement;
    if (this.player.hidden) {
      this.world.interact.update(this.gfx.camera, false);
      canvas.classList.remove('hovering');
      this.ui.setPrompt(null);
      this.touch.setInteractLabel('Çık');
      return;
    }
    const cursorMode = this.input.mode === 'cursor' && !this.touchActive;
    let pointer: THREE.Vector2 | null = null;
    // imleç modunda imleç sahnenin dışındaysa (HUD üzerinde) yalnız yardım hedefi önerilir
    if (cursorMode) pointer = this.input.cursor && !this.input.gesture.dragging ? this.toNdc(this.input.cursor.x, this.input.cursor.y) : this.offscreen;
    const t = this.world.interact.update(this.gfx.camera, true, { pointer, assist: this.settings.interactAssist });
    const far = this.world.interact.far;
    canvas.classList.toggle('hovering', cursorMode && t?.source === 'pointer');
    if (t) {
      const verb = t.item.prompt()?.replace(/^E — /, '') ?? '';
      const atCursor = cursorMode && t.source === 'pointer';
      this.ui.setPrompt(atCursor ? `Tıkla · ${verb}` : `[E] ${verb}`, t.item.name(), atCursor ? this.input.cursor : null);
      this.touch.setInteractLabel(verb || null);
    } else if (far && cursorMode) {
      this.ui.setPrompt('Yaklaşın', far.item.name(), this.input.cursor, true);
      this.touch.setInteractLabel(null);
    } else {
      this.ui.setPrompt(null);
      this.touch.setInteractLabel(null);
    }
  }

  private readClue(id: string): void {
    const c = getClue(id);
    if (!c || this.blockedByChase() || !this.enterOverlay()) return;
    const isNew = this.progress.addNote(id);
    this.audio.play(isNew ? 'note' : 'select', isNew ? 3 : 0);
    if (isNew) {
      this.progress.save();
      this.refreshWorld();
      if (SECRET_IDS.includes(id)) this.ui.toast(`Gizli kayıt bulundu (${SECRET_IDS.filter((s) => this.progress.hasNote(s)).length}/3)`, 'ok', 3600);
    }
    this.ui.showClue(c, isNew);
  }

  private useProp(id: string, msg: string): void {
    if (id === 'ptable') {
      if (!this.enterOverlay()) return;
      if (this.progress.addNote('c_c_table')) this.ui.toast('Periyodik sistem notu eklendi.', 'ok');
      this.ui.showPeriodicRef();
      return;
    }
    if (msg) this.ui.toast(msg, 'info', 3600);
    this.audio.play('select');
  }

  private takeLoot(items: string[], noteId?: string): void {
    for (const id of items) {
      this.progress.addItem(id);
      const it = getItem(id);
      if (it) this.ui.toast(`${it.glyph} ${it.name} alındı.`, 'ok', 3600);
    }
    if (items.length) this.audio.play('pickup');
    if (noteId && this.progress.addNote(noteId)) {
      const c = getClue(noteId);
      if (c) this.ui.toast(`📄 Not eklendi: ${c.title} (Tab)`, 'info', 4200);
    }
    this.refreshWorld();
    this.save();
  }

  private useDevice(id: DeviceId): void {
    if (id === 'robot_override') {
      this.overrideRobots();
      return;
    }
    if (this.blockedByChase() || !this.enterOverlay()) return;
    const solved = (flag: string, message: string, after?: () => void) => (): void => {
      this.progress.setFlag(flag);
      this.audio.play('success');
      this.refreshWorld();
      this.ui.toast(message, 'ok', 4200);
      after?.();
      this.save();
      setTimeout(() => {
        if (this.state === 'overlay' && this.ui.top()?.dataset.testid === 'device') this.ui.closeTop();
      }, 900);
    };
    const ctx = (done: () => void): DeviceCtx => ({ solved: done, sfx: (n) => this.audio.play(n as SfxName) });
    switch (id) {
      case 'cabinet_code':
        this.ui.showDevice('Dolap Şifre Paneli', cabinetKeypad(ctx(solved('cabinet_open', 'Dolap açıldı.'))));
        break;
      case 'breaker':
        this.ui.showDevice('Ana Dağıtım Panosu', breakerPanel(ctx(solved('power_restored', 'Güç geri geldi! Arşiv kapısı ve elektronik kilitler çalışıyor.', () => {
          this.audio.play('power');
          this.applyRoom(this.room, true);
          setTimeout(() => this.state !== 'menu' && this.ui.announce(POWER_LINES[0]), 1400);
        }))));
        break;
      case 'symbols':
        this.ui.showDevice('Sembol Kilidi', symbolPanel(ctx(solved('symbol_open', 'Sembol kasası açıldı.'))));
        break;
      case 'pattern':
        this.ui.showDevice('Desen Kilidi', patternPanel(ctx(solved('safe_open', 'Zemin kasası açıldı.'))));
        break;
    }
  }

  private overrideRobots(): void {
    if (this.progress.isLearning || !this.enemies.robots.length) {
      this.ui.toast('Öğrenme Modu\'nda devriye zaten kapalı.', 'info');
      return;
    }
    if (this.overrideCooldown > 0) {
      this.ui.toast(`Düğme yeniden şarj oluyor (${Math.ceil(this.overrideCooldown)} sn).`, 'warn', 2600);
      return;
    }
    this.overrideCooldown = 90;
    this.enemies.sleepAll(30);
    this.audio.play('stun');
    this.ui.toast('Devriye 30 saniyeliğine bekleme moduna alındı.', 'ok', 4500);
  }

  private inspect(id: string): void {
    if (this.blockedByChase() || !this.enterOverlay()) return;
    const info = this.inspector.open(id);
    if (!info) {
      this.leaveOverlay();
      return;
    }
    this.audio.play('pickup');
    this.ui.showInspector(
      info.title,
      info.hint,
      (dx, dy) => this.inspector.rotate(dx, dy),
      (d) => this.inspector.zoom(d),
      () => this.inspector.close(),
    );
  }

  private hide(spot: HideSpot): void {
    if (this.state !== 'playing') return;
    this.player.hide(spot);
    this.audio.play('hide');
  }

  private useDoor(doorId: string): void {
    if (this.progress.doorOpen(doorId)) return;
    const refuse = (msg: string) => {
      this.audio.play('doorLock');
      this.ui.toast(msg, 'warn', 4200);
    };
    if (doorId === 'door_service' && !this.progress.hasItem('item_service_pass')) {
      refuse('Servis Kanadı kilitli. Geçiş kartı güvenlik masasında tutulur.');
      return;
    }
    if (doorId === 'door_archive' && !this.progress.has('power_restored')) {
      refuse('Elektronik kilit ölü. Önce Bakım Bölümü\'ndeki ana panodan güç gelmeli.');
      return;
    }
    if (doorId === 'door_control') {
      const n = this.progress.cards().length + this.progress.data.cardsInserted.length;
      if (n < 4) {
        this.audio.play('doorLock');
        if (!this.enterOverlay()) return;
        const rows = LAB_ORDER.map((l) => {
          const have = this.progress.hasItem(LAB_META[l].cardId) || this.progress.data.cardsInserted.includes(LAB_META[l].cardId);
          return `${have ? '✔' : '✘'} ${LAB_META[l].cardName}`;
        });
        this.ui.showMessage('Kontrol Odası Kilitli', ['Bu kapı yalnızca dört bölümün erişim kartlarıyla açılır.', ...rows, `Toplanan kart: ${n} / 4`], 'door-locked');
        return;
      }
    }
    this.progress.openDoor(doorId);
    this.world.doors.get(doorId)?.open(false);
    this.world.refresh();
    const name = doorId === 'door_service' ? 'Servis Kanadı' : ROOM_NAMES[doorId.replace('door_', '') as RoomId];
    this.ui.toast(`${name} kapısı açıldı.`, 'ok');
  }

  private useStation(id: string): void {
    if (this.blockedByChase()) return;
    const def = getPuzzle(id);
    const done = this.progress.isDone(id);
    if (!done && !this.progress.isUnlocked(id)) {
      if (this.progress.canUnlock(id)) {
        const it = getItem(def.requiresItem!);
        this.progress.unlock(id);
        this.audio.play('power');
        this.refreshWorld();
        this.ui.toast(`${it?.name ?? 'Parça'} kullanıldı: ${def.stationName} etkinleşti.`, 'ok', 3600);
      } else {
        const need = getItem(def.requiresItem!);
        const prev = previousPuzzle(def);
        this.audio.play('doorLock');
        if (!this.enterOverlay()) return;
        this.ui.lockedStation(def, need?.name ?? 'gerekli parça', prev?.stationName ?? 'önceki istasyon');
        return;
      }
    }
    this.openPuzzle(def, done);
  }

  private useCardSlot(lab: LabId): void {
    const meta = LAB_META[lab];
    if (this.progress.data.cardsInserted.includes(meta.cardId)) return;
    if (this.progress.hasItem(meta.cardId)) {
      this.progress.insertCard(meta.cardId);
      this.audio.play('card');
      this.world.refresh();
      const n = this.progress.data.cardsInserted.length;
      this.ui.toast(`${meta.cardName} yerleştirildi (${n}/4).`, 'ok');
      if (n >= 4) {
        this.audio.play('power');
        this.ui.toast(this.progress.needsAdminChip ? 'Terminal uyandı, ama NÖBETÇİ onu kilitledi: Yönetici Çipi gerekli.' : 'Merkez güvenlik terminali etkinleşti! Protokolleri çalıştırın.', this.progress.needsAdminChip ? 'warn' : 'ok', 5000);
      }
    } else {
      this.audio.play('doorLock');
      this.ui.toast(`${meta.short} kartınız yok. ${meta.name} içindeki bulmacaları çözerek kartı kazanın.`, 'warn', 4200);
    }
  }

  private useFinalTerminal(): void {
    const p = this.progress;
    if (!p.allCardsInserted()) {
      this.audio.play('doorLock');
      this.ui.toast(`Terminal kilitli: önce dört kartı yuvalara yerleştirin (${p.data.cardsInserted.length}/4).`, 'warn');
      return;
    }
    if (p.data.finalOpen) {
      this.ui.toast('Kilit açık. Ana güvenlik kapısından çıkabilirsiniz.', 'ok');
      return;
    }
    if (p.needsAdminChip) {
      if (!p.hasItem('item_admin_chip')) {
        this.audio.play('doorLock');
        this.ui.toast('NÖBETÇİ terminali kilitledi: Yönetici Çipi gerekli. Dr. Aras\'ın izini Servis Kanadı\'nda sürün.', 'warn', 5500);
        return;
      }
      p.useItem('item_admin_chip');
      p.setFlag('chip_installed');
      this.audio.play('unlock');
      this.audio.play('power');
      this.refreshWorld();
      this.ui.announce(CHIP_LINES[0]);
      this.ui.toast('Yönetici yetkisi alındı. Protokoller etkin.', 'ok', 4500);
      return;
    }
    const id = p.activePuzzleFor(null);
    if (!id) return;
    this.openPuzzle(getPuzzle(id), false);
  }

  private useFinalDoor(): void {
    if (this.progress.data.finalOpen) return;
    this.audio.play('doorLock');
    this.ui.toast('Ana kapı mühürlü. Merkez terminaldeki protokolleri tamamlayın.', 'warn');
  }

  // ================================================================ bulmacalar
  openPuzzle(def: PuzzleDef, practice: boolean): void {
    if (this.state !== 'playing' || this.blockedByChase()) return;
    this.setState('puzzle');
    this.audio.play('select');
    this.modal.open(def, {
      practice,
      sfx: (n) => this.audio.play(n as SfxName),
      onComplete: (first) => this.onPuzzleComplete(def, first),
      onClose: () => this.onPuzzleClosed(),
    });
  }

  private pendingAfterClose: (() => void) | null = null;

  private onPuzzleComplete(def: PuzzleDef, first: boolean): void {
    this.refreshWorld();
    if (!first) return;
    const item = def.grantsItem ? getItem(def.grantsItem) : undefined;
    if (item) {
      this.audio.play(item.card ? 'card' : 'pickup');
      this.ui.toast(`${item.glyph} ${item.name} kazandınız!`, 'ok', 4200);
    }
    if (item?.card && def.lab !== 'final') {
      const a = LAB_ANNOUNCEMENTS[def.lab];
      this.ui.toast(a.system, 'ok', 5000);
      if (!this.progress.isLearning) setTimeout(() => this.state !== 'menu' && this.ui.announce(a.ai), 1600);
    }
    if (def.lab === 'final') {
      const ch = FINAL_CHALLENGES.find((c) => c.id === def.id);
      if (ch) this.ui.toast(`Protokol rakamı kaydedildi: ${ch.digit}`, 'ok', 4500);
      if (def.id === 'f5') this.pendingAfterClose = () => this.finalSequence();
    }
    const d = this.progress.data;
    if (def.lab !== 'final' && d.mode === 'learning' && d.scope !== 'all' && d.scope === def.lab && this.progress.labDone(def.lab)) {
      this.pendingAfterClose = () => this.labComplete(def.lab);
    }
    this.save();
  }

  private onPuzzleClosed(): void {
    this.setState('playing');
    this.lockPointer();
    const fn = this.pendingAfterClose;
    this.pendingAfterClose = null;
    fn?.();
  }

  private labComplete(lab: LabId): void {
    this.setState('results');
    const r = computeResults(this.progress);
    this.ui.showResults(r, () => { this.ui.closeAll(); this.toMenu(); }, () => { this.ui.closeAll(); this.startGame('learning', lab); }, { title: `${LAB_META[lab].name} tamamlandı!` });
  }

  // ================================================================ final
  private finalSequence(): void {
    this.progress.data.finalOpen = true;
    this.progress.save();
    this.audio.play('power');
    this.audio.stopAlarm();
    this.audio.setMusic('victory');
    this.world.extra.lockdown = false;
    this.world.extra.instantLock = false;
    this.syncFinal(false);
    this.audio.play('door');
    this.setState('cinematic');
    this.cineT = 0;
    this.cineStartMs = performance.now();
    this.player.frozen = true;
    this.ui.flashScreen('#ffffff');
    ENDING_LINES.forEach((t, i) => setTimeout(() => (this.state === 'cinematic' || this.state === 'playing') && this.ui.toast(t, 'ok', 5000), 300 + i * 1800));
  }

  private cineTick(dt: number): void {
    this.cineT += dt;
    const p = this.player;
    const targetYaw = Math.atan2(-(0 - p.pos.x), -(-34 - p.pos.z));
    const dy = Math.atan2(Math.sin(targetYaw - p.yaw), Math.cos(targetYaw - p.yaw));
    p.yaw += dy * Math.min(1, dt * 2.2);
    p.pitch += (0.05 - p.pitch) * Math.min(1, dt * 2);
    p.applyCamera();
    // yavaş cihazlarda kare süresi sınırlandığı için gerçek süre de dikkate alınır
    if (this.cineT > 5.2 || performance.now() - this.cineStartMs > 7000) {
      p.frozen = false;
      this.setState('playing');
      this.lockPointer();
    }
  }

  private checkExit(): void {
    const d = this.progress.data;
    if (d.finalOpen && !d.escaped && this.player.pos.z < -34.8 && this.room === 'control') this.escape();
  }

  escape(): void {
    const d = this.progress.data;
    if (d.escaped) return;
    d.escaped = true;
    d.escapedAt = Math.min(d.elapsed, this.progress.timeLimit);
    this.progress.clear();
    this.audio.play('escape');
    this.ui.flashScreen('#ffffff');
    this.setState('ending');
    const secrets = SECRET_IDS.filter((s) => this.progress.hasNote(s)).length;
    const lines = secrets === SECRET_IDS.length ? [...ENDING_LINES, SECRET_ENDING_LINE] : ENDING_LINES;
    this.ui.showEnding(lines, () => {
      this.setState('results');
      const r = computeResults(this.progress);
      const extra = h('p', { class: 'dim', 'data-testid': 'res-story' }, `Gizli kayıt: ${secrets}/${SECRET_IDS.length}${d.mode !== 'learning' ? ` · Yakalanma: ${d.captures}` : ''}`);
      this.ui.showResults(r, () => { this.ui.closeAll(); this.toMenu(); }, () => { this.ui.closeAll(); this.startGame(d.mode, 'all', d.timePressure); }, { extra: [extra] });
    });
  }

  // ================================================================ ipuçları
  requestHint(): void {
    if (this.state !== 'playing') return;
    const room = this.room;
    const lab = ROOM_LAB[room];
    const p = this.progress;
    if (isWingRoom(room)) {
      const s = facilityStep(this.facilityView);
      this.ui.toast(s ? `${s.objective}. İpucu: ${s.hint}` : this.objective(), 'info', 7000);
      return;
    }
    if (room === 'hub') {
      const s = p.needsAdminChip ? facilityStep(this.facilityView) : null;
      this.ui.toast(s ? `${this.objective()} · Servis Kanadı: ${s.hint}` : this.objective(), 'info', 6000);
      return;
    }
    const id = p.activePuzzleFor(lab);
    if (!id) {
      this.ui.toast(this.objective(), 'info', 4500);
      return;
    }
    const def = getPuzzle(id);
    if (lab === 'final' && (!p.allCardsInserted() || p.needsAdminChip)) {
      this.ui.toast(this.objective(), 'info', 4500);
      return;
    }
    if (!p.isUnlocked(id)) {
      const it = getItem(def.requiresItem!);
      this.ui.toast(`Sıradaki hedef: ${def.stationName}. "${it?.name ?? 'parça'}" eşyasını istasyona götürüp kullanın.`, 'info', 5200);
      return;
    }
    if (this.blockedByChase() || !this.enterOverlay()) return;
    this.ui.showHintPanel(def, p.data.mode);
  }

  private revealHint(id: string): void {
    const r = this.progress.revealHint(id);
    if (r === 0) this.ui.toast('İpucu hakkınız kalmadı.', 'warn');
    else {
      this.audio.play('select');
      this.progress.save();
    }
  }

  // ================================================================ HUD
  private get facilityView() {
    const p = this.progress;
    return {
      has: (f: string) => p.has(f),
      hasItem: (i: string) => p.hasItem(i),
      hasNote: (n: string) => p.hasNote(n),
      doorOpen: (d: string) => p.doorOpen(d),
    };
  }

  objective(): string {
    const p = this.progress;
    const d = p.data;
    const room = this.room;
    const cardN = p.cards().length + d.cardsInserted.length;
    if (isWingRoom(room)) return facilityStep(this.facilityView)?.objective ?? 'Servis Kanadı tamam. Ana koridora dönün.';
    if (room === 'control') {
      if (d.finalOpen) return 'Ana güvenlik kapısından çıkın!';
      if (d.cardsInserted.length < 4) return p.cards().length ? `Kartları yuvalara yerleştirin (${d.cardsInserted.length}/4)` : 'Dört erişim kartını yuvalara yerleştirin';
      if (p.needsAdminChip) return p.hasItem('item_admin_chip') ? 'Yönetici Çipi\'ni merkez terminale takın' : 'Terminal Yönetici Çipi istiyor: Servis Kanadı\'nı araştırın';
      const done = ['f1', 'f2', 'f3', 'f4', 'f5'].filter((x) => p.isDone(x)).length;
      return `Merkez terminalde protokolleri çalıştırın (${done}/5)`;
    }
    if (room === 'hub') {
      if (cardN >= 4) {
        const s = p.needsAdminChip && !p.hasItem('item_admin_chip') ? facilityStep(this.facilityView) : null;
        return s ? s.objective : 'Merkez Kontrol Odası kapısına gidin (güney)';
      }
      const need = LAB_ORDER.filter((l) => !p.hasItem(LAB_META[l].cardId) && !d.cardsInserted.includes(LAB_META[l].cardId));
      return `Erişim kartı kazanın: ${need.map((l) => LAB_META[l].short).join(', ')}`;
    }
    const lab = ROOM_LAB[room]!;
    const id = p.activePuzzleFor(lab);
    if (!id) return 'Bölüm tamamlandı! Ana koridora dönün.';
    const def = getPuzzle(id);
    if (!p.isUnlocked(id)) return `Hedef: ${def.stationName} — "${getItem(def.requiresItem!)?.name ?? 'parça'}" eşyasını kullanın`;
    return `Hedef: ${def.stationName} — ${def.title}`;
  }

  private updateHud(): void {
    const p = this.progress;
    const d = p.data;
    const lab = ROOM_LAB[this.room];
    const cardN = p.cards().length + d.cardsInserted.length;
    let progressText = `Kartlar ${cardN}/4${p.needsAdminChip ? ` · Yönetici Çipi ${p.hasItem('item_admin_chip') ? '✔' : '✘'}` : ''}`;
    if (lab && lab !== 'final') progressText = `${LAB_META[lab].short}: ${[1, 2, 3, 4, 5].filter((o) => p.isDone(`${lab[0]}${o}`)).length}/5 bulmaca`;
    else if (isWingRoom(this.room)) progressText = `Gizli kayıt ${SECRET_IDS.filter((s) => p.hasNote(s)).length}/3`;
    const rem = p.remaining();
    const s: HudState = {
      room: this.room,
      objective: this.objective(),
      timeText: p.isTimed ? fmtTime(rem) : null,
      timeWarn: !p.isTimed ? 'none' : rem < 60 ? 'critical' : rem < 300 ? 'low' : 'none',
      cardsHave: LAB_ORDER.map((l) => p.hasItem(LAB_META[l].cardId) || d.cardsInserted.includes(LAB_META[l].cardId)),
      cardsIn: LAB_ORDER.map((l) => d.cardsInserted.includes(LAB_META[l].cardId)),
      hintsText: p.isLearning ? 'İpucu: sınırsız' : `İpucu: ${p.hintsLeft()} hak`,
      progressText,
      mode: d.mode,
    };
    this.ui.updateHud(s);
  }

  // ================================================================ test kancaları
  private exposeTestHooks(): void {
    const w = window as unknown as { __SL: unknown; __frames: number };
    const self = this;
    const findInteractable = (id: string) => self.world.interact.get(id);
    const api = {
      get state() { return self.state; },
      get room() { return self.room; },
      get fps() { return self.fpsAcc.fps; },
      progress: self.progress,
      game: self,
      pos: () => ({ x: self.player.pos.x, z: self.player.pos.z, yaw: self.player.yaw, pitch: self.player.pitch }),
      targetId: () => self.world.interact.currentId(),
      /** Bir etkileşilebilirin merkezinin ekrandaki (istemci) koordinatı. */
      screenPos(id: string): { x: number; y: number } | null {
        const it = findInteractable(id);
        if (!it) return null;
        self.gfx.camera.updateMatrixWorld(true);
        const v = self.world.interact.centerOf(it).project(self.gfx.camera);
        const r = self.gfx.renderer.domElement.getBoundingClientRect();
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
      },
      look(yaw: number, pitch = 0) {
        self.player.yaw = yaw;
        self.player.pitch = pitch;
        self.player.applyCamera();
      },
      /** Gerçek bir etkileşimci için erişilebilir, görüş hattı açık bir duruş noktası bulup oyuncuyu oraya koyar. */
      standNear(id: string): boolean {
        const it = findInteractable(id);
        if (!it) return false;
        const box = new THREE.Box3();
        for (const p of it.proxies) box.expandByObject(p);
        const c = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const base = Math.max(size.x, size.z) / 2;
        for (const rad of [base + 0.9, base + 1.3, base + 1.8, base + 2.4, 0.9, 1.4]) {
          for (let k = 0; k < 24; k++) {
            const a = (k / 24) * Math.PI * 2;
            const x = c.x + Math.cos(a) * rad;
            const z = c.z + Math.sin(a) * rad;
            if (self.world.collision.overlaps(x, z, 0.36)) continue;
            // duruş noktası nesneyle aynı odada olmalı
            if (self.world.roomAt(x, z) !== it.room) continue;
            self.player.teleport(x, z, 0);
            self.player.lookAt(c.x, c.y, c.z);
            self.world.updateVisibility(it.room);
            self.gfx.camera.updateMatrixWorld(true);
            self.world.interact.update(self.gfx.camera, true);
            if (self.world.interact.currentId() === id && self.world.interact.current?.source === 'pointer') {
              self.applyRoom(self.world.roomAt(x, z), true);
              return true;
            }
          }
        }
        return false;
      },
      teleport(x: number, z: number, yaw = 0) {
        self.player.teleport(x, z, yaw);
        self.applyRoom(self.world.roomAt(x, z), true);
      },
      spawn(room: RoomId) {
        const s = ROOM_SPAWN[room];
        this.teleport(s.x, s.z, s.yaw);
      },
      checkpoint: (lab: LabId) => labCheckpoint(lab),
      addTime(sec: number) { self.progress.data.elapsed += sec; },
      items: () => ALL_ITEMS.map((i) => i.id),
      perf: () => ({ fps: self.fpsAcc.fps, cpuMs: self.cpuMs, ...self.gfx.info }),
      objective: () => self.objective(),
      solveInfo: (id: string) => getPuzzle(id).data,
      puzzle: (id: string) => getPuzzle(id),
      robots: () => self.enemies.robots.map((r) => ({ x: r.pos.x, z: r.pos.z, heading: r.heading, state: r.brain.state, alert: r.brain.alert, asleep: r.brain.asleep })),
      /** Robotu belirli bir yere koyar (gizlilik testleri için). */
      placeRobot(i: number, x: number, z: number, heading: number) {
        const r = self.enemies.robots[i];
        r.pos = { x, z };
        r.heading = heading;
        r.brain.reset(r.brain.waypoint);
      },
      setGrace: (s: number) => (self.enemies.grace = s),
      inspectorRotation: () => self.inspector.rotation,
    };
    w.__SL = api;
    Object.defineProperty(w, '__frames', { get: () => Math.round(performance.now() / 16), configurable: true });
  }
}
