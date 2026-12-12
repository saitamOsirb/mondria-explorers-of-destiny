import type { ArenaInput } from "../shared/battle-arena-contracts.js";
import type { ArenaRevisionPokemon } from "../shared/battle-arena-party-revision.js";
import type { ArenaPreparedFighter } from "../shared/battle-arena-roster-contract.js";
import type { DungeonRescueLobbyContext } from "../shared/dungeon-rescue-lobby-wire.js";
import type { PmdoPresenceSocket, TownSocket } from "../shared/dungeon-town-wire.js";
import type { DungeonComputePort } from "./modes/mystery-dungeon/dungeon-compute-port.js";

type ArenaParty = readonly (ArenaRevisionPokemon | null)[];
interface ArenaParticipant {
  readonly playerId: number;
  readonly party: ArenaParty;
}

export interface LocalArenaRooms {
  hasPlayer(playerId: number): boolean;
  roomFor(playerId: number): number | null;
  advance(now: number): void;
  closePlayer(playerId: number, reason: string): void;
  awaitingReconnect(playerId: number, now: number): boolean;
  reconnect(playerId: number, party: ArenaParty, now: number): boolean;
  input(playerId: number, roomId: number, seq: number, input: ArenaInput, now: number, fighterEpoch: number): boolean;
  switch(playerId: number, roomId: number, slot: number, now: number, fighterEpoch: number): boolean;
  resumeLoaded(playerId: number, roomId: number, now: number): boolean;
  ensureRosterUnchanged(roomId: number): boolean;
  start(roomId: number, now: number): boolean;
  abort(roomId: number, reason: string): void;
  prepare(roomId: number, first: ArenaParticipant, second: ArenaParticipant, now: number): { ok: true } | { ok: false; reason: string };
  preview(roomId: number): boolean;
  disconnect(playerId: number, now: number): boolean;
}

export interface DungeonPresence {
  readonly town: {
    hasGroundEntry(owner: object, playerId: number): boolean;
    groundEntryMap(owner: object, playerId: number): string | null;
    revokePlayer(playerId: number, owner: object): void;
    accept(raw: string, socket: TownSocket): boolean;
  };
  readonly ground: {
    hasSession(owner: object, playerId: number): boolean;
    revokePlayer(playerId: number): void;
    accept(raw: string, socket: PmdoPresenceSocket): boolean;
  };
}

export interface ChroniclesIntegrations {
  createArena?(
    send: (playerId: number, event: Record<string, unknown>) => void,
    onClosed: (roomId: number, participants: readonly [number, number]) => void,
    getLiveParty: (playerId: number) => ArenaParty | null,
    compileRoster: (source: ArenaParticipant, revision: string) => ArenaPreparedFighter[],
  ): LocalArenaRooms;
  createDungeonLobby?(
    isOnline: (playerId: number) => boolean,
    publish: (playerId: number, event: Record<string, unknown>) => void,
  ): {
    accept(raw: string, context: DungeonRescueLobbyContext): boolean;
    disconnect(playerId: number): void;
  };
  readonly dungeonPresence?: DungeonPresence;
  readonly dungeonCompute?: DungeonComputePort;
}
