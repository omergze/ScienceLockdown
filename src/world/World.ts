import * as THREE from 'three';
import { CollisionWorld } from '../engine/collision';
import { InteractionSystem } from '../engine/Interaction';
import type { LightAnchor, GameRenderer } from '../engine/Renderer';
import type { Progress } from '../state/progress';
import { THEMES } from '../engine/materials';
import type { RoomId } from '../core/types';
import { ROOM_NAMES } from '../core/types';
import { Door } from './doors';
import type { Anim, BuildCtx, StationVisual, WorldHooks } from './kit';
import { CORRIDORS, DOOR_POS, RECTS, type LabRoom } from './layout';
import { buildHub } from './rooms/hub';
import { buildMath } from './rooms/math';
import { buildPhysics } from './rooms/physics';
import { buildBiology } from './rooms/biology';
import { buildChemistry } from './rooms/chemistry';
import { buildControl } from './rooms/control';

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
    return this.currentRoom;
  }

  /** Oyuncunun odasına ve açık kapılara göre görünürlük. */
  updateVisibility(room: RoomId): void {
    for (const [id, rt] of this.rooms) {
      let vis = id === room || id === 'hub';
      if (!vis && room === 'hub') vis = this.doors.get(`door_${id}`)?.t! > 0;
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
      } else {
        door.setState('ready');
      }
    }
    for (const fn of this.refreshers) fn();
  }

  /** Kapıları ilerlemeden yeniden kurar (yeni oyun / yükleme). */
  resetDoors(): void {
    for (const d of this.doors.values()) d.close(true);
    this.refresh();
  }

  renderHook(r: GameRenderer): void {
    r.setAnchors(this.anchors);
  }
}
