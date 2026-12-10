import * as THREE from 'three';
import { GameRenderer } from '../engine/Renderer';
import { THEMES } from '../engine/materials';
import { World } from '../world/World';
import type { Door } from '../world/doors';
import { ROOM_SPAWN } from '../world/layout';
import { InputManager } from '../input/InputManager';
import { TouchControls } from '../input/TouchControls';
import { PlayerController } from '../player/PlayerController';
import { AudioManager } from '../audio/AudioManager';
import { Progress, labCheckpoint, type LearningScope } from '../state/progress';
import { loadSettings, saveSettings, type Settings } from '../state/settings';
import { computeResults } from '../state/results';
import { UI, type HudState } from '../ui/UI';
import { PuzzleModal } from '../ui/PuzzleModal';
import { ANNOUNCEMENTS, ENDING_LINES, INTRO_LINES } from '../content/story';
import { ALL_ITEMS, FINAL_CHALLENGES, getClue, getItem, getPuzzle, previousPuzzle } from '../content';
import type { PuzzleDef } from '../content/types';
import { LAB_META, LAB_ORDER, ROOM_NAMES, type GameMode, type LabId, type RoomId } from './types';
import { fmtTime } from './math';
import { ESCAPE_SECONDS } from '../puzzles/logic/scoring';

export type GameState = 'boot' | 'menu' | 'intro' | 'playing' | 'puzzle' | 'overlay' | 'paused' | 'cinematic' | 'ending' | 'results' | 'gameover';

const ROOM_LAB: Record<RoomId, LabId | null> = { hub: null, math: 'math', physics: 'physics', biology: 'biology', chemistry: 'chemistry', control: 'final' };
const AUTOSAVE_EVERY = 8;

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
  private fpsAcc = { t: 0, n: 0, fps: 0 };
  private invOpen = false;
  private frameNo = 0;
  private testMode: boolean;

  constructor(host: HTMLElement, uiParent: HTMLElement, opts: { quality?: string; test?: boolean } = {}) {
    this.host = host;
    this.testMode = !!opts.test;
    this.settings = loadSettings();
    if (opts.quality && ['low', 'medium', 'high', 'ultra'].includes(opts.quality)) this.settings.quality = opts.quality as Settings['quality'];
    this.audio = new AudioManager(this.settings);
    this.gfx = new GameRenderer(host, this.settings);
    this.gfx.applyQuality(this.settings);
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
        sfx: (n, a) => this.audio.play(n as never, a),
      },
      this.gfx.quality,
    );
    this.world.extra.lockdown = true;
    this.world.build();
    this.gfx.setAnchors(this.world.anchors);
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
    });
    this.player = new PlayerController(this.gfx.camera, this.world.collision, this.input, this.settings);
    this.player.onStep = (s) => this.audio.play('step', s ? 1.3 : 0.8);
    this.ui = new UI(
      uiParent,
      {
        newGame: (m, s) => this.startGame(m, s),
        continueGame: () => this.continueGame(),
        resume: () => this.resume(),
        restart: () => this.startGame(this.progress.data.mode, this.progress.data.scope),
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
    this.updateTouchVisibility();
    if (persist) saveSettings(s);
    document.documentElement.classList.toggle('reduced-motion', s.reducedMotion);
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
    this.state = s;
    const playing = s === 'playing';
    this.input.setEnabled(playing);
    this.updateTouchVisibility();
    const hudStates: GameState[] = ['playing', 'puzzle', 'overlay', 'paused', 'cinematic'];
    if (hudStates.includes(s)) this.ui.showHud();
    else this.ui.hideHud();
    document.documentElement.dataset.state = s;
    if (!playing) {
      this.input.releaseLock();
      this.ui.setPrompt(null);
    }
  }

  private toMenu(initial = false): void {
    if (!initial && (this.state === 'playing' || this.state === 'paused' || this.state === 'puzzle' || this.state === 'overlay')) this.save();
    this.modal.close();
    this.ui.closeAll();
    this.setState('menu');
    this.player.frozen = false;
    this.world.extra.lockdown = true;
    this.world.extra.instantLock = true;
    this.world.resetDoors();
    this.syncFinal(true);
    this.applyRoom('hub', true);
    this.audio.stopAlarm();
    this.audio.setMusic('menu');
    this.ui.showMenu(this.progress.hasSave());
  }

  private save(): void {
    if (this.progress.data.escaped) return;
    this.progress.data.checkpoint = { room: this.room, x: this.player.pos.x, z: this.player.pos.z, yaw: this.player.yaw };
    this.progress.save();
  }

  // ================================================================ oyun başlatma
  startGame(mode: GameMode, scope: LearningScope): void {
    this.ui.closeAll();
    this.ui.hideMenu();
    this.progress.start(mode, scope);
    this.warned.clear();
    this.world.extra.lockdown = true;
    this.world.extra.instantLock = true;
    this.world.resetDoors();
    this.syncFinal(true);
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
    this.warned.clear();
    const d = this.progress.data;
    this.world.extra.lockdown = !d.finalOpen;
    this.world.extra.instantLock = true;
    this.world.resetDoors();
    this.syncFinal(true);
    this.placePlayer();
    this.beginPlay(false);
  }

  private placePlayer(): void {
    const cp = { ...this.progress.data.checkpoint };
    const d = this.progress.data;
    // kapısı açılmamış odaya yerleşme yok: güvenli noktaya dön
    if (cp.room !== 'hub' && !d.doors.includes(`door_${cp.room}`)) {
      cp.room = 'hub';
      cp.x = 0;
      cp.z = 4.4;
      cp.yaw = 0;
    }
    this.player.teleport(cp.x, cp.z, cp.yaw);
    this.player.pos.x = cp.x;
    this.applyRoom(this.world.roomAt(cp.x, cp.z), true);
  }

  private beginPlay(fresh: boolean): void {
    this.setState('playing');
    this.audio.setMusic('game');
    this.refreshWorld();
    this.syncFinal(true);
    if (!this.touchActive) this.input.requestLock();
    if (fresh) {
      ANNOUNCEMENTS.forEach((t, i) => setTimeout(() => this.state !== 'menu' && this.ui.toast(t, i === 0 ? 'warn' : 'info', 5200), 600 + i * 1800));
      if (this.progress.data.mode === 'learning') this.ui.toast('Öğrenme Modu: süre yok, ipucu sınırsız.', 'ok', 4500);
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
    this.gfx.setKeyLight(rt.key.x, rt.key.y, rt.key.z, rt.key.color, rt.key.intensity);
    this.audio.setRoomTone(rt.tone);
    if (changed && !silent && this.state === 'playing') {
      this.ui.toast(ROOM_NAMES[room], 'info', 2400);
      this.save();
    }
  }

  // ================================================================ ana döngü
  private loop(): void {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.fpsAcc.t += dt;
    this.fpsAcc.n++;
    if (this.fpsAcc.t >= 1) {
      this.fpsAcc.fps = this.fpsAcc.n / this.fpsAcc.t;
      this.fpsAcc.t = 0;
      this.fpsAcc.n = 0;
    }
    this.tick(dt);
    this.frameNo++;
    // Bulmaca penceresi ekranı kapladığında 3D sahne seyrek çizilir (pil ve CPU tasarrufu)
    const covered = this.state === 'puzzle';
    if (!covered || this.frameNo % 12 === 0) {
      this.gfx.update(dt);
      this.gfx.render();
    }
    requestAnimationFrame(() => this.loop());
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
      if (st === 'playing') this.player.update(dt);
      this.world.update(dt);
      const r = this.world.roomAt(this.player.pos.x, this.player.pos.z);
      if (r !== this.room) this.applyRoom(r);
      if (st === 'cinematic') this.cineTick(dt);
      else {
        const target = this.world.interact.update(this.gfx.camera, true);
        if (target) this.ui.setPrompt(`[E] ${target.item.prompt()?.replace(/^E — /, '') ?? ''}`, target.item.name());
        else this.ui.setPrompt(null);
        this.touch.setInteractLabel(target ? target.item.prompt()?.replace(/^E — /, '') ?? null : null);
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
    // bulmaca / envanter / duraklatma: dünya donar, yalnız zaman akışı yok
    this.world.interact.update(this.gfx.camera, false);
    if (st === 'puzzle' || st === 'overlay') {
      this.world.update(dt * 0.5);
      this.progress.tick(dt);
      this.timerTick();
      this.updateHud();
    } else if (st === 'paused') this.updateHud();
  }

  private timerTick(): void {
    const p = this.progress;
    if (!p.isEscape || p.data.escaped) return;
    const rem = p.remaining();
    for (const w of [600, 300, 60]) {
      if (rem <= w && !this.warned.has(w)) {
        this.warned.add(w);
        this.ui.toast(`⏱ Kalan süre: ${w >= 60 ? `${w / 60} dakika` : '1 dakika'}!`, 'warn', 4500);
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
    this.setState('gameover');
    this.audio.stopAlarm();
    this.progress.clear();
    const r = computeResults(this.progress);
    this.ui.showGameOver(
      () => this.startGame('escape', 'all'),
      () => this.switchToLearning(),
      () => this.toMenu(),
      `${r.solved}/${r.totalPuzzles} bulmaca çözüldü · ${r.wrong} yanlış deneme · ${r.hints} ipucu.`,
    );
  }

  switchToLearning(): void {
    this.ui.closeAll();
    const d = this.progress.data;
    d.mode = 'learning';
    d.elapsed = Math.min(d.elapsed, ESCAPE_SECONDS);
    this.warned.clear();
    this.progress.save();
    this.setState('playing');
    this.updateHud();
    this.ui.toast('Öğrenme Moduna geçildi: süre yok, sınırsız ipucu.', 'ok', 4500);
    if (!this.touchActive) this.input.requestLock();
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
    if (!this.touchActive) this.input.requestLock();
  }

  private enterOverlay(): boolean {
    if (this.state !== 'playing') return false;
    this.setState('overlay');
    return true;
  }

  private leaveOverlay(): void {
    if (this.state !== 'overlay' || this.ui.hasPanel) return;
    this.setState('playing');
    if (!this.touchActive) this.input.requestLock();
  }

  private toggleInventory(): void {
    if (this.invOpen) {
      this.ui.closeTop();
      return;
    }
    if (!this.enterOverlay()) return;
    this.invOpen = true;
    this.audio.play('select');
    this.ui.showInventory();
  }

  // ================================================================ etkileşim
  interact(): void {
    if (this.state !== 'playing') return;
    const t = this.world.interact.current;
    if (!t) return;
    t.item.onInteract();
  }

  private readClue(id: string): void {
    const c = getClue(id);
    if (!c || !this.enterOverlay()) return;
    const isNew = this.progress.addNote(id);
    this.audio.play(isNew ? 'note' : 'select', isNew ? 3 : 0);
    if (isNew) this.progress.save();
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

  private useDoor(doorId: string): void {
    if (this.progress.doorOpen(doorId)) return;
    const room = doorId.replace('door_', '') as RoomId;
    if (room === 'control') {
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
    this.ui.toast(`${ROOM_NAMES[room]} kapısı açıldı.`, 'ok');
  }

  private useStation(id: string): void {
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
        this.ui.toast('Merkez güvenlik terminali etkinleşti! Protokolleri çalıştırın.', 'ok', 5000);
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
  private openPuzzle(def: PuzzleDef, practice: boolean): void {
    if (this.state !== 'playing') return;
    this.setState('puzzle');
    this.audio.play('select');
    this.modal.open(def, {
      practice,
      sfx: (n) => this.audio.play(n as never),
      onComplete: (first) => this.onPuzzleComplete(def, first),
      onClose: () => this.onPuzzleClosed(def),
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

  private onPuzzleClosed(_def: PuzzleDef): void {
    this.setState('playing');
    if (!this.touchActive) this.input.requestLock();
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
    p.frozen = false;
    // kamerayı uygula (frozen iken update çalışmaz)
    this.gfx.camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
    p.frozen = true;
    // yavaş cihazlarda kare süresi sınırlandığı için gerçek süre de dikkate alınır
    if (this.cineT > 5.2 || performance.now() - this.cineStartMs > 7000) {
      p.frozen = false;
      this.setState('playing');
      if (!this.touchActive) this.input.requestLock();
    }
  }

  private checkExit(): void {
    const d = this.progress.data;
    if (d.finalOpen && !d.escaped && this.player.pos.z < -34.8) this.escape();
  }

  escape(): void {
    const d = this.progress.data;
    if (d.escaped) return;
    d.escaped = true;
    d.escapedAt = Math.min(d.elapsed, ESCAPE_SECONDS);
    this.progress.clear();
    this.audio.play('escape');
    this.ui.flashScreen('#ffffff');
    this.setState('ending');
    this.ui.showEnding(ENDING_LINES, () => {
      this.setState('results');
      const r = computeResults(this.progress);
      this.ui.showResults(r, () => { this.ui.closeAll(); this.toMenu(); }, () => { this.ui.closeAll(); this.startGame(d.mode, d.mode === 'learning' ? 'all' : 'all'); });
    });
  }

  // ================================================================ ipuçları
  requestHint(): void {
    if (this.state !== 'playing') return;
    const room = this.room;
    const lab = ROOM_LAB[room];
    const p = this.progress;
    if (room === 'hub') {
      this.ui.toast(this.objective(), 'info', 5000);
      return;
    }
    const id = p.activePuzzleFor(lab);
    if (!id) {
      this.ui.toast(this.objective(), 'info', 4500);
      return;
    }
    const def = getPuzzle(id);
    if (lab === 'final' && !p.allCardsInserted()) {
      this.ui.toast(this.objective(), 'info', 4500);
      return;
    }
    if (!p.isUnlocked(id)) {
      const it = getItem(def.requiresItem!);
      this.ui.toast(`Sıradaki hedef: ${def.stationName}. "${it?.name ?? 'parça'}" eşyasını istasyona götürüp E ile kullanın.`, 'info', 5200);
      return;
    }
    if (!this.enterOverlay()) return;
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
  objective(): string {
    const p = this.progress;
    const d = p.data;
    const room = this.room;
    const cardN = p.cards().length + d.cardsInserted.length;
    if (room === 'control') {
      if (d.finalOpen) return 'Ana güvenlik kapısından çıkın!';
      if (d.cardsInserted.length < 4) return p.cards().length ? `Kartları yuvalara yerleştirin (${d.cardsInserted.length}/4)` : 'Dört erişim kartını yuvalara yerleştirin';
      const done = ['f1', 'f2', 'f3', 'f4', 'f5'].filter((x) => p.isDone(x)).length;
      return `Merkez terminalde protokolleri çalıştırın (${done}/5)`;
    }
    if (room === 'hub') {
      if (cardN >= 4) return 'Merkez Kontrol Odası kapısına gidin (güney)';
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
    let progressText = `Kartlar ${p.cards().length + d.cardsInserted.length}/4`;
    if (lab && lab !== 'final') progressText = `${LAB_META[lab].short}: ${[1, 2, 3, 4, 5].filter((o) => p.isDone(`${lab[0]}${o}`)).length}/5 bulmaca`;
    const rem = p.remaining();
    const s: HudState = {
      room: this.room,
      objective: this.objective(),
      timeText: p.isEscape ? fmtTime(rem) : null,
      timeWarn: !p.isEscape ? 'none' : rem < 60 ? 'critical' : rem < 300 ? 'low' : 'none',
      cardsHave: LAB_ORDER.map((l) => p.hasItem(LAB_META[l].cardId) || d.cardsInserted.includes(LAB_META[l].cardId)),
      cardsIn: LAB_ORDER.map((l) => d.cardsInserted.includes(LAB_META[l].cardId)),
      hintsText: p.isEscape ? `İpucu: ${p.hintsLeft()} hak` : 'İpucu: sınırsız',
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
      /** Gerçek bir etkileşimci için erişilebilir, görüş hattı açık bir duruş noktası bulup oyuncuyu oraya koyar. */
      standNear(id: string): boolean {
        const it = findInteractable(id);
        if (!it) return false;
        const box = new THREE.Box3();
        for (const p of it.proxies) box.expandByObject(p);
        const c = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const base = Math.max(size.x, size.z) / 2;
        self.world.updateVisibility(self.world.roomAt(c.x, c.z));
        for (const rad of [base + 0.9, base + 1.3, base + 1.8, base + 2.4]) {
          for (let k = 0; k < 24; k++) {
            const a = (k / 24) * Math.PI * 2;
            const x = c.x + Math.cos(a) * rad;
            const z = c.z + Math.sin(a) * rad;
            if (self.world.collision.overlaps(x, z, 0.4)) continue;
            self.player.teleport(x, z, 0);
            self.player.lookAt(c.x, c.y, c.z);
            self.world.updateVisibility(self.world.roomAt(x, z));
            self.gfx.camera.updateMatrixWorld(true);
            self.world.interact.update(self.gfx.camera, true);
            if (self.world.interact.currentId() === id) {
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
      perf: () => ({ fps: self.fpsAcc.fps, ...self.gfx.info }),
      objective: () => self.objective(),
      solveInfo: (id: string) => getPuzzle(id).data,
      puzzle: (id: string) => getPuzzle(id),
    };
    w.__SL = api;
    Object.defineProperty(w, '__frames', { get: () => Math.round(performance.now() / 16), configurable: true });
  }
}
