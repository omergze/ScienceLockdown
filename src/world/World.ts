import * as THREE from 'three';
import { CollisionWorld } from '../engine/collision';
import { InteractionSystem } from '../engine/Interaction';
import type { LightAnchor, GameRenderer } from '../engine/Renderer';
import type { Progress } from '../state/progress';
import { THEMES } from '../engine/materials';
import type { RoomId } from '../core/types';
import { isWingRoom, ROOM_NAMES } from '../core/types';
import { Door } from './doors';
import type { Anim, BuildCtx, StationVisual, WorldHooks } from './kit';
import { CONNECTOR, CORRIDORS, DOOR_POS, inRect, RECTS, type LabRoom } from './layout';
import { buildArchive, buildMaintenance, buildSecurity, buildService } from './rooms/wing';
import { buildHub } from './rooms/hub';
import { buildMath } from './rooms/math';
import { buildPhysics } from './rooms/physics';
import { buildBiology } from './rooms/biology';
import { buildChemistry } from './rooms/chemistry';
import { buildControl } from './rooms/control';
import { wallSign } from './props';

export interface RoomRuntime {
  id: RoomId;
  group: THREE.Group;
  key: { x: number; y: number; z: number; color: number; intensity: number };
  tone: number;
  fogDensity: number;
}

export class World {
  readonly group = new THREE.Group();
  readonly collision = new CollisionWorld();
  readonly interact: InteractionSystem;
  readonly rooms = new Map<RoomId, RoomRuntime>();
  readonly doors = new Map<string, Door>();
  readonly stations = new Map<string, StationVisual>();
  readonly anchors: LightAnchor[] = [];
  readonly anims: { fn: Anim; room: RoomId }[] = [];
  readonly refreshers: (() => void)[] = [];
  currentRoom: RoomId = 'hub';
  time = 0;
  extra: Record<string, unknown> = {};

  constructor(
    private scene: THREE.Scene,
    private progress: Progress,
    private hooks: WorldHooks,
    private quality: { particles: number },
  ) {
    this.scene.add(this.group);
    this.interact = new InteractionSystem(scene);
  }

  build(): void {
    const builders: Record<RoomId, (ctx: BuildCtx) => RoomRuntime> = {
      hub: buildHub,
      math: buildMath,
      physics: buildPhysics,
      biology: buildBiology,
      chemistry: buildChemistry,
      control: buildControl,
      service: buildService,
      security: buildSecurity,
      maintenance: buildMaintenance,
      archive: buildArchive,
    };
    (Object.keys(builders) as RoomId[]).forEach((id) => {
      const group = new THREE.Group();
      group.name = `room_${id}`;
      this.group.add(group);
      const ctx: BuildCtx = {
        room: id,
        group,
        theme: THEMES[id],
        collision: this.collision,
        interact: this.interact,
        anchors: this.anchors,
        anims: this.anims,
        progress: this.progress,
        hooks: this.hooks,
        stations: this.stations,
        quality: this.quality,
        onRefresh: this.refreshers,
        extra: this.extra,
      };
      const rt = builders[id](ctx);
      this.rooms.set(id, rt);
    });
    this.buildDoors();
    this.interact.setRoomVisibility((r) => this.rooms.get(r)?.group.visible ?? false);
    this.refresh();
    this.updateVisibility('hub');
  }

  private buildDoors(): void {
    const hub = this.rooms.get('hub')!.group;
    (Object.keys(DOOR_POS) as LabRoom[]).forEach((room) => {
      const p = DOOR_POS[room];
      const id = `door_${room}`;
      const isControl = room === 'control';
      const door: Door = new Door(
        hub,
        this.collision,
        this.interact,
        { id, wall: p.wall, x: p.x, z: p.z, width: 4, height: 3.7, room: 'hub', accent: THEMES[room].accentHex, nameText: ROOM_NAMES[room] },
        () => this.hooks.onDoor(id),
        {
          name: () => (isControl ? 'Merkez Kontrol Odası Kapısı' : `${ROOM_NAMES[room]} Güvenlik Kapısı`),
          prompt: (): string | null => (door.isOpen ? null : door.state === 'locked' ? 'E — Kapıyı dene (kilitli)' : 'E — Kapıyı aç'),
        },
      );
      door.onMoveStart = () => this.hooks.sfx('door');
      this.doors.set(id, door);
    });
    const service: Door = new Door(
      hub,
      this.collision,
      this.interact,
      { id: 'door_service', wall: 'z', x: -12.25, z: -4.3, width: 2.6, height: 3.4, room: 'hub', accent: THEMES.service.accentHex, nameText: 'Servis Kanadı' },
      () => this.hooks.onDoor('door_service'),
      {
        name: () => 'Servis Kanadı Güvenlik Kapısı',
        prompt: (): string | null => (service.isOpen ? null : this.progress.hasItem('item_service_pass') ? 'E — Kartı okut' : 'E — Kapıyı dene (kilitli)'),
      },
    );
    service.onMoveStart = () => this.hooks.sfx('door');
    this.doors.set('door_service', service);
    wallSign(hub, 'SERVİS KANADI', 'Geçiş kartı gerekli', -11.72, 4.15, -4.3, Math.PI / 2, '#d9722f', 2.3, 0.55);
    this.doors.set('door_archive', this.extra.archiveDoor as Door);
  }

  get(id: RoomId): RoomRuntime {
    return this.rooms.get(id)!;
  }

  roomAt(x: number, z: number): RoomId {
    for (const id of Object.keys(RECTS) as RoomId[]) {
      const r = RECTS[id];
      if (x >= r.x0 - 0.25 && x <= r.x1 + 0.25 && z >= r.z0 - 0.25 && z <= r.z1 + 0.25) return id;
    }
    for (const id of Object.keys(CORRIDORS) as LabRoom[]) {
      const r = CORRIDORS[id];
      if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return id;
    }
    if (CONNECTOR.some((r) => inRect(r, x, z))) return 'service';
    return this.currentRoom;
  }

  /** Oyuncunun odasına ve açık kapılara göre görünürlük. */
  updateVisibility(room: RoomId): void {
    const inWing = isWingRoom(room);
    const serviceOpen = (this.doors.get('door_service')?.t ?? 0) > 0;
    for (const [id, rt] of this.rooms) {
      let vis = id === room || id === 'hub';
      // Servis Kanadı odaları açık kapı boşluklarıyla birbirine bağlıdır: birlikte çizilir.
      if (isWingRoom(id)) vis = inWing || (room === 'hub' && serviceOpen);
      else if (!vis && room === 'hub') vis = (this.doors.get(`door_${id}`)?.t ?? 0) > 0;
      rt.group.visible = vis;
    }
  }

  setCurrentRoom(room: RoomId): void {
    this.currentRoom = room;
  }

  update(dt: number): void {
    this.time += dt;
    for (const d of this.doors.values()) d.update(dt);
    for (const a of this.anims) {
      const g = this.rooms.get(a.room)?.group;
      if (g && !g.visible) continue;
      a.fn(dt, this.time);
    }
    // kapı kısmen açıkken komşu oda görünür kalır
    if (this.currentRoom === 'hub') this.updateVisibility('hub');
  }

  /** İlerlemeye göre görsel durumları eşitler. */
  refresh(): void {
    for (const [id, vis] of this.stations) {
      const done = this.progress.isDone(id);
      vis.setState(done ? 'solved' : this.progress.isUnlocked(id) ? 'ready' : 'locked');
    }
    for (const [id, door] of this.doors) {
      if (this.progress.doorOpen(id)) {
        if (!door.isOpen) door.open(true);
        door.setState('open');
      } else if (id === 'door_control') {
        door.setState(this.progress.cards().length + this.progress.data.cardsInserted.length >= 4 ? 'ready' : 'locked');
      } else if (id === 'door_service') {
        door.setState(this.progress.hasItem('item_service_pass') ? 'ready' : 'locked');
      } else if (id === 'door_archive') {
        door.setState(this.progress.has('power_restored') ? 'ready' : 'locked');
      } else {
        door.setState('ready');
      }
    }
    for (const fn of this.refreshers) fn();
  }

  /** Kapıları ilerlemeden yeniden kurar (yeni oyun / yükleme). */
  resetDoors(): void {
    for (const d of this.doors.values()) d.close(true);
    for (const reset of (this.extra.resetters as (() => void)[] | undefined) ?? []) reset();
    this.refresh();
  }

  renderHook(r: GameRenderer): void {
    r.setAnchors(this.anchors);
  }
}
