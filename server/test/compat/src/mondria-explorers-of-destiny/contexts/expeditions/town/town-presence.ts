import { rescueStoryAdmission, isFugitiveCheckpoint } from "../../../../shared/rescue-story-admission.js";
import { TOWN_SQUARE_TERRAIN } from "./town-square-terrain.js";
import { DUNGEON_STAGES } from "../../../../shared/dungeon-stages-catalog.js";
import { createTownAmbientNpcs } from "./town-npc-patrol.js";
import { nearestTownGroundInteraction } from "./town-ground-events.js";

export const TOWN_TERRAIN = TOWN_SQUARE_TERRAIN;

const STEPS = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] } as const;
type Direction = keyof typeof STEPS;
interface Avatar { id: number; name: string; species: number; level?: number; x: number; y: number; facing: Direction }
import type { TownSocket } from "../../../../shared/dungeon-town-wire.js";

interface Visitor {
  socket: TownSocket;
  avatar: Avatar;
  expires: number;
  nextMove: number;
  nextInteract: number;
}
const CAPACITY = 48;
const LEASE_MS = 25_000;
const JOIN_COOLDOWN_MS = 4_000;
const CHAT_COOLDOWN_MS = 1_000;
const INTERACT_COOLDOWN_MS = 400;
/** Mondria-authored paths from the four open boundaries of Pokémon Square.
 * These are distinct from PMDO's verified INTERNAL portal graph. */
const GROUND_GATE = { x: 3, y: 41 } as const;
const SQUARE_EXITS = [
  { x: 3, y: 41, mapId: "base_camp" },
  { x: 0, y: 40, mapId: "base_camp" },
  { x: 119, y: 40, mapId: "base_camp_2" },

  // The south plaza connector may enter Base Town, not Pelipper's interior.
  // Pelipper is reached only through Base Town's Post_Office_Entrance.
  { x: 66, y: 89, mapId: "base_camp_2" },
] as const;

export class DungeonTownPresence {
  private readonly visitors = new Map<number, Visitor>();
  private readonly pending = new Map<number, TownSocket>();
  private readonly nextJoin = new WeakMap<object, number>();
  private readonly nextChat = new WeakMap<object, number>();
  private readonly groundEntries = new WeakMap<object, { playerId: number; expires: number; mapId: string }>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private readonly citizens = createTownAmbientNpcs(TOWN_TERRAIN);

  constructor(private readonly now = Date.now) {}

  /** Short-lived, server-issued admission for the PMDO connector. */
  public hasGroundEntry(owner: object, playerId: number): boolean {
    const entry = this.groundEntries.get(owner);
    return entry?.playerId === playerId && entry.expires > this.now();
  }

  /** Destination comes from server-side exit geometry, never a client map ID. */
  public groundEntryMap(owner: object, playerId: number): string | null {
    const entry = this.groundEntries.get(owner);
    return entry?.playerId === playerId && entry.expires > this.now() ? entry.mapId : null;
  }

  /** A durable departure revokes existing and pending public presence. */
  public revokePlayer(playerId: number, owner: object): void {
    const pending = this.pending.get(playerId);
    if (pending) { this.pending.delete(playerId); this.groundEntries.delete(pending.owner); }
    const visitor = this.visitors.get(playerId);
    if (visitor) { this.groundEntries.delete(visitor.socket.owner); this.remove(visitor); }
    this.groundEntries.delete(owner);
  }

  public accept(raw: string, socket: TownSocket): boolean {
    if (raw.length > 640) return false;
    let command: Record<string, unknown>;
    try { command = JSON.parse(raw); } catch { return false; }
    if (!command || command.kind !== "town-presence") return false;
    if (command.version !== 1 || !socket.live()) return true;

    const keys = Object.keys(command);
    const { action, direction, message } = command;
    const extras = action === "move" ? "direction" : action === "chat" ? "message" : "";
    if (keys.some(key => !["version", "kind", "action", extras].includes(key))) return true;

    const now = this.now();
    this.sweep(now);
    const visitor = this.visitors.get(socket.playerId);
    const joined = visitor?.socket.owner === socket.owner ? visitor : undefined;
    if (action === "leave") {
      if (this.pending.get(socket.playerId)?.owner === socket.owner) this.pending.delete(socket.playerId);
      if (joined) this.remove(joined);
    } else if (action === "join") {
      if (joined) {
        joined.expires = now + LEASE_MS;
        this.welcome(joined);
        void this.sendStoryProgress(joined);
      } else {
        this.join(socket, now);
      }
    } else if (action === "ping") {
      if (joined) joined.expires = now + LEASE_MS;
      socket.send({ action: joined ? "pong" : "reset" });
    } else if (joined && action === "move" && typeof direction === "string" &&
        Object.hasOwn(STEPS, direction) && now >= joined.nextMove) {
      joined.nextMove = now + 138;
      const facing = direction as Direction;
      const [dx, dy] = STEPS[facing];
      const x = joined.avatar.x + dx, y = joined.avatar.y + dy;
      const tile = TOWN_TERRAIN[y]?.[x];
      if (tile === "." || tile === "=" || tile === "E") {
        joined.avatar.x = x;
        joined.avatar.y = y;
      }
      if (joined.avatar.facing !== facing || joined.avatar.x === x && joined.avatar.y === y) {
        joined.avatar.facing = facing;
        this.broadcast({ action: "avatar", avatar: joined.avatar });
      }
      // Only a successful step onto an authored, walkable boundary can change maps.
      const exit = joined.avatar.x === x && joined.avatar.y === y
        ? SQUARE_EXITS.find(gate => gate.x === x && gate.y === y) : undefined;
      if (exit) {
        this.groundEntries.set(socket.owner,
          { playerId: socket.playerId, expires: now + 20_000, mapId: exit.mapId });
        joined.socket.send({ action: "ground-entry", mapId: exit.mapId });
      } else if (x === 64 && y === 0 && joined.avatar.x === x && joined.avatar.y === y) {
        // Square's northern route leads to expeditions, not Guildmaster Path.
        // The client can open the existing lobby, but no server dungeon run
        // or reward is created by stepping on this threshold.
        this.groundEntries.delete(socket.owner);
        joined.socket.send({ action: "expedition-entry" });
      }
    } else if (joined && action === "chat" && typeof message === "string" &&
        now >= (this.nextChat.get(socket.owner) ?? 0)) {
      const body = message.replace(/[\p{Cc}\p{Cf}]/gu, "").trim();
      if (!body || body.length > 160) return true;
      this.nextChat.set(socket.owner, now + CHAT_COOLDOWN_MS);
      const { id, x, y, name } = joined.avatar;
      this.broadcast({ action: "chat", id, name, message: body }, avatar =>
        Math.max(Math.abs(avatar.x - x), Math.abs(avatar.y - y)) <= 8);
    } else if (joined && action === "enter-ground" && now >= joined.nextInteract) {
      joined.nextInteract = now + INTERACT_COOLDOWN_MS;
      const { x, y } = joined.avatar;
      if (Math.max(Math.abs(x - GROUND_GATE.x), Math.abs(y - GROUND_GATE.y)) <= 2) {
        this.groundEntries.set(socket.owner, { playerId: socket.playerId, expires: now + 20_000, mapId: "base_camp" });
        joined.socket.send({ action: "ground-entry", mapId: "base_camp" });
      }
    } else if (joined && action === "interact" && now >= joined.nextInteract) {
      joined.nextInteract = now + INTERACT_COOLDOWN_MS;
      const interaction = nearestTownGroundInteraction(
        joined.avatar.x, joined.avatar.y, this.citizens);
      if (interaction) joined.socket.send({ action: "interaction", interaction });
    }
    return true;
  }

  private join(socket: TownSocket, now: number): void {
    if (now < (this.nextJoin.get(socket.owner) ?? 0) ||
        this.pending.get(socket.playerId)?.owner === socket.owner) return;
    this.nextJoin.set(socket.owner, now + JOIN_COOLDOWN_MS);
    if (this.pending.size + this.visitors.size >= CAPACITY) {
      socket.send({ action: "unavailable" });
      return;
    }
    this.pending.set(socket.playerId, socket);
    void this.finishJoin(socket);
  }

  private async finishJoin(socket: TownSocket): Promise<void> {
    const { playerId } = socket;
    try {
      const identity = await socket.loadAvatar();
      if (this.pending.get(playerId) !== socket || !socket.live()) return;
      if (!identity) {
        socket.send({ action: "unavailable" });
        return;
      }
      // The shared plaza is the post-rescue hub. Production sockets supply
      // an authenticated cleared-run checkpoint; chapter zero stays private.
      // Clients cannot force a shared join before Caterpie is rescued.
      if (socket.loadStoryProgress) {
        const checkpoint = await socket.loadStoryProgress();
        if (this.pending.get(playerId) !== socket || !socket.live()) return;
        const flags = (checkpoint === 1 || isFugitiveCheckpoint(checkpoint)) && socket.loadStoryFlags
          ? await socket.loadStoryFlags() : null;
        if (this.pending.get(playerId) !== socket || !socket.live()) return;
        const admission = rescueStoryAdmission(checkpoint, flags);
        if (admission !== "allowed") {
          socket.send(admission === "unavailable" || admission === "fugitive-required" ? { action: "unavailable" }
            : admission === "rescue-required"
              ? { action: "story-prerequisite", stageId: DUNGEON_STAGES[0]!.id }
              : { action: "story-prerequisite", sceneId: admission === "base-arrival-required"
                ? "base-camp-arrival" : "caterpie-reunion" });
          return;
        }
      }
      const previous = this.visitors.get(playerId);
      if (previous) this.remove(previous);
      const visitor: Visitor = {
        socket, avatar: { ...identity, id: playerId, x: 64, y: 40, facing: "s" },
        expires: this.now() + LEASE_MS, nextMove: 0, nextInteract: 0,
      };
      this.visitors.set(playerId, visitor);
      this.timer ??= setInterval(() => {
        this.sweep(this.now());
      }, 2_000);
      this.welcome(visitor);
      void this.sendStoryProgress(visitor);
      this.broadcast({ action: "avatar", avatar: visitor.avatar }, avatar => avatar.id !== playerId);
    } catch {
      if (this.pending.get(playerId) === socket && socket.live()) socket.send({ action: "unavailable" });
    } finally {
      if (this.pending.get(playerId) === socket) this.pending.delete(playerId);
    }
  }

  private async sendStoryProgress(visitor:Visitor):Promise<void> {
    if(!visitor.socket.loadStoryProgress)return;
    let index:number|null=null;
    try{index=await visitor.socket.loadStoryProgress();}catch{return;}
    // Never emit success/progress if the player moved to a different session.
    if(this.visitors.get(visitor.avatar.id)!==visitor||!visitor.socket.live()||
       !Number.isSafeInteger(index)||index===null||index<0||
       index>DUNGEON_STAGES.length)return;
    const completed=index===DUNGEON_STAGES.length;
    visitor.socket.send({action:"story-progress",unlockedStageIndex:index,
      stageId:completed?DUNGEON_STAGES.at(-1)!.id:DUNGEON_STAGES[index]!.id,
      completed});
  }

  private welcome(visitor: Visitor): void {
    visitor.socket.send({ action: "welcome", self: visitor.avatar.id, terrain: TOWN_TERRAIN,
      avatars: [...this.visitors.values()].map(member => member.avatar).concat(this.citizens) });
  }

  private broadcast(event: Record<string, unknown>, includes = (_avatar: Avatar) => true): void {
    for (const { socket, avatar } of this.visitors.values()) {
      if (includes(avatar) && socket.live()) socket.send(event);
    }
  }

  private remove(visitor: Visitor): void {
    this.visitors.delete(visitor.avatar.id);
    this.broadcast({ action: "leave", id: visitor.avatar.id });
    if (!this.visitors.size && this.timer !== undefined) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  private sweep(now: number): void {
    for (const visitor of this.visitors.values()) {
      if (!visitor.socket.live() || now >= visitor.expires) this.remove(visitor);
    }
    for (const [id, socket] of this.pending) {
      if (!socket.live()) this.pending.delete(id);
    }
  }
}
