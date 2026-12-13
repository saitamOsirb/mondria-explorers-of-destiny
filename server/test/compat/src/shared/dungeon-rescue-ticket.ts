import type { DungeonStageId } from "./dungeon-stages-catalog.js";

/**
 * Server-only immutable rescue admission contract.
 * Chronicles verifies world ownership; Explorers owns queueing and matchmaking.
 * Never accept this ticket from a browser or expose its seed over public sockets.
 */
export interface VerifiedDungeonMember {
  readonly playerId: number;
  readonly individualId: string;
}

export interface DungeonRescueInstanceTicket {
  readonly instanceId: string;
  readonly stageId: DungeonStageId;
  readonly seed: number;
  readonly members: readonly VerifiedDungeonMember[];
}
