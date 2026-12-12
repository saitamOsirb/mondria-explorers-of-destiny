import { DungeonWorldActionFence } from "./world-action-fence.js";
import type { DungeonCoopClientView, DungeonCoopExpedition, DungeonCoopStep,
  TrustedDungeonCoopPokemon } from "../../../shared/dungeon-compute-contract.js";
import type { DungeonAction } from "./types.js";
import type { DungeonRescueInstanceTicket } from "../../../shared/dungeon-rescue-ticket.js";

export interface DungeonCoopSocketIdentity {
  readonly playerId: number;
  /** Opaque object from the authenticated socket, never from JSON. */
  readonly session: object;
  readonly isLive: () => boolean;
}
export interface DungeonCoopTrustedParticipant extends DungeonCoopSocketIdentity {
  /** Must come from the freshly revalidated PostgreSQL-owned collection. */
  readonly pokemon: TrustedDungeonCoopPokemon;
}

export interface DungeonCoopSessionTurn {
  readonly step: DungeonCoopStep;
  readonly views: ReadonlyMap<number, DungeonCoopClientView>;
  readonly closed: boolean;
}

interface RunningParty {
  readonly ticket: DungeonRescueInstanceTicket;
  readonly sessions: readonly DungeonCoopTrustedParticipant[];
  expedition: DungeonCoopExpedition;
}

/**
 * One synchronous authoritative turn stream per unique Dungeon instance.
 * The caller must FIRST atomically reserve the three world-action fences,
 * sync all world saves, revalidate every Pokémon and stage under PostgreSQL,
 * and activate all fences. No public socket route calls this directly yet.
 */
export class DungeonCoopSessionCoordinator {
  private readonly rooms = new Map<string, RunningParty>();
  private readonly playerRooms = new Map<number, string>();

  constructor(
    private readonly fence: DungeonWorldActionFence,
    private readonly compute: {
      begin(instanceId: string, seed: number, stageId: string, members: readonly TrustedDungeonCoopPokemon[]): DungeonCoopExpedition;
      project(expedition: DungeonCoopExpedition, playerId: number): DungeonCoopClientView;
      step(expedition: DungeonCoopExpedition, playerId: number, action: DungeonAction): DungeonCoopStep;
    },
  ) {}

  private owned(context: DungeonCoopSocketIdentity): RunningParty {
    const room = this.rooms.get(this.playerRooms.get(context.playerId) ?? "");
    if (!room || !room.sessions.some(member =>
      member.playerId === context.playerId && member.session === context.session) ||
      !context.isLive() || !room.sessions.every(member => member.isLive() &&
        this.fence.isOwner(member.playerId, member.session) &&
        this.fence.phase(member.playerId) === "active"))
      throw new Error("dungeon-coop-socket-stale");
    return room;
  }

  public adopt(
    ticket: DungeonRescueInstanceTicket,
    participants: readonly DungeonCoopTrustedParticipant[],
  ): ReadonlyMap<number, DungeonCoopClientView> {
    if (participants.length !== 3 || ticket.members.length !== 3 ||
        this.rooms.has(ticket.instanceId) ||
        new Set(participants.map(member => member.playerId)).size !== 3 ||
        participants.some(member =>
          this.playerRooms.has(member.playerId) || !member.isLive() ||
          !this.fence.isOwner(member.playerId, member.session) ||
          this.fence.phase(member.playerId) !== "active"))
      throw new Error("dungeon-coop-handoff-invalid");
    // Exact match also rejects switching Pokémon after lobby validation.
    const pokemons = ticket.members.map(member => {
      const participant = participants.find(item => item.playerId === member.playerId);
      if (!participant || participant.pokemon.playerId !== member.playerId ||
          participant.pokemon.individualId !== member.individualId)
        throw new Error("dungeon-coop-ticket-ownership-drift");
      return participant.pokemon;
    });
    const expedition = this.compute.begin(
      ticket.instanceId, ticket.seed, ticket.stageId, pokemons,
    );
    const room: RunningParty = { ticket, sessions: [...participants], expedition };
    this.rooms.set(ticket.instanceId, room);
    for (const member of participants) this.playerRooms.set(member.playerId, ticket.instanceId);
    return this.views(room);
  }

  private views(room: RunningParty): ReadonlyMap<number, DungeonCoopClientView> {
    return new Map(room.sessions.map(member => [
      member.playerId, this.compute.project(room.expedition, member.playerId),
    ]));
  }

  public view(context: DungeonCoopSocketIdentity): DungeonCoopClientView {
    const room = this.owned(context);
    return this.compute.project(room.expedition, context.playerId);
  }

  public turn(context: DungeonCoopSocketIdentity, action: DungeonAction): DungeonCoopSessionTurn {
    const room = this.owned(context);
    const step = this.compute.step(room.expedition, context.playerId, action);
    if (step.accepted) room.expedition = step.expedition;
    const views = this.views(room);
    const closed = room.expedition.dungeon.status !== "active";
    if (closed) this.close(context);
    return { step, views, closed };
  }

  /** Quarantine an entire party after any member leaves; never keep partial tickets alive. */
  public close(context: Pick<DungeonCoopSocketIdentity, "playerId" | "session">): readonly number[] {
    const instanceId = this.playerRooms.get(context.playerId);
    const room = instanceId ? this.rooms.get(instanceId) : undefined;
    if (!room || !room.sessions.some(member =>
      member.playerId === context.playerId && member.session === context.session)) return [];
    this.rooms.delete(room.ticket.instanceId);
    for (const member of room.sessions) {
      this.playerRooms.delete(member.playerId);
      this.fence.release(member.playerId, member.session);
    }
    return room.sessions.map(member => member.playerId);
  }

  public hasPlayer(playerId: number): boolean {
    return this.playerRooms.has(playerId);
  }
}
