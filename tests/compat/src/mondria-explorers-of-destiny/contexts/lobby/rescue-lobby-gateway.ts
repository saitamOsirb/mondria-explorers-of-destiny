import { dungeonStage } from "../expeditions/engine/stages.js";
import { decodeDungeonRescueLobbyCommand, type DungeonRescueLobbyContext } from "../../../shared/dungeon-rescue-lobby-wire.js";
export { decodeDungeonRescueLobbyCommand } from "../../../shared/dungeon-rescue-lobby-wire.js";
export type { DungeonRescueLobbyCommand, DungeonRescueLobbyContext } from "../../../shared/dungeon-rescue-lobby-wire.js";
import { validPokemonIndividualId } from "../../../shared/uuid.js";
import { DungeonRescueMatchmaker, type DungeonRescueInstanceTicket } from "./rescue-matchmaking.js";

const RESPONSE_LIMIT = 350;

interface LobbyReadyState {
  readonly instanceId: string;
  readonly stageId: string;
  readonly memberIds: readonly number[];
  readonly confirmedIds: readonly number[];
}

/**
 * Shared in-memory WebSocket lobby. Does NOT transfer world ownership or start
 * a DungeonRun: a matched trio waits for a future atomic co-op admission.
 * No seed, Pokémon ID or private invitation is broadcast to other parties.
 */
export class DungeonRescueLobbyGateway {
  private readonly matchmaker: DungeonRescueMatchmaker;
  private readonly pending = new Set<number>();
  private readonly nextAllowedAt = new Map<number, number>();
  private readonly matched = new Map<number, LobbyReadyState>();
  /** Explicit acceptance per player; not a substitute for atomic DB admission. */
  private readonly confirmed = new Map<string, Set<number>>();
  /** The server retains each secret seed until a future three-way admission or cancellation. */
  private readonly readyTickets = new Map<string, DungeonRescueInstanceTicket>();
  private readonly inviteRecipients = new Set<number>();

  constructor(
    private readonly isOnline: (playerId: number) => boolean,
    private readonly notify: (playerId: number, payload: Record<string, unknown>) => void,
    private readonly clock: () => number = Date.now,
    matchmaker?: DungeonRescueMatchmaker,
  ) {
    this.matchmaker = matchmaker ?? new DungeonRescueMatchmaker();
  }

  private snapshot(playerId: number): Record<string, unknown> {
    return {
      party: this.matchmaker.getPlayerParty(playerId),
      invitations: this.matchmaker.getInvitationsForPlayer(playerId, this.clock()),
      ready: this.matched.get(playerId) ?? null,
    };
  }

  /** Public snapshot for an already authenticated lobby socket. */
  public snapshotFor(playerId: number): Record<string, unknown> {
    return this.snapshot(playerId);
  }

  /** Only invitations addressed to this authenticated player are eligible. */
  public invitationStageFor(playerId: number, invitationId: string): string | null {
    return this.matchmaker.getInvitationsForPlayer(playerId, this.clock())
      .find(invitation => invitation.invitationId === invitationId)?.stageId ?? null;
  }

  private update(ids: Iterable<number>): void {
    for (const id of new Set(ids)) {
      if (this.isOnline(id)) this.notify(id, {
        version: 1, kind: "lobby-update", ok: true, ...this.snapshot(id),
      });
    }
  }

  private flushReady(): number[] {
    const updated: number[] = [];
    let ticket: DungeonRescueInstanceTicket | null;
    while ((ticket = this.matchmaker.takeReadyInstance()) !== null) {
      this.readyTickets.set(ticket.instanceId, ticket);
      this.confirmed.set(ticket.instanceId, new Set());
      const ready: LobbyReadyState = {
        instanceId: ticket.instanceId, stageId: ticket.stageId,
        memberIds: ticket.members.map(member => member.playerId),
        confirmedIds: [],
      };
      for (const id of ready.memberIds) {
        this.matched.set(id, ready);
        updated.push(id);
      }
    }
    return updated;
  }

  private releaseMatched(playerId: number): number[] {
    const ready = this.matched.get(playerId);
    if (!ready) return [];
    this.readyTickets.delete(ready.instanceId);
    this.confirmed.delete(ready.instanceId);
    for (const id of ready.memberIds) this.matched.delete(id);
    return [...ready.memberIds];
  }

  /** Every player must explicitly consent; even then admission is separately gated. */
  public confirmedTicket(instanceId: string): DungeonRescueInstanceTicket | null {
    const ticket = this.readyTickets.get(instanceId);
    const accepted = this.confirmed.get(instanceId);
    return ticket && accepted && ticket.members.every(member => accepted.has(member.playerId))
      ? ticket : null;
  }

  /** Server-only admission handoff: never serialize this ticket to the client. */
  public readyTicket(instanceId: string): DungeonRescueInstanceTicket | null {
    return this.readyTickets.get(instanceId) ?? null;
  }

  public disconnect(playerId: number): void {
    const previous = this.matchmaker.getPlayerParty(playerId);
    const changed = this.releaseMatched(playerId);
    this.matchmaker.leave(playerId);
    this.pending.delete(playerId);
    this.nextAllowedAt.delete(playerId);
    this.inviteRecipients.delete(playerId);
    const recipients = [...this.inviteRecipients];
    this.update([...(previous?.memberIds ?? []), ...changed, ...recipients]);
    for (const recipient of recipients)
      if (!this.matchmaker.getInvitationsForPlayer(recipient, this.clock()).length)
        this.inviteRecipients.delete(recipient);
  }

  /** Returns true only for the versioned rescue-lobby request family. */
  public accept(raw: string, context: DungeonRescueLobbyContext): boolean {
    const command = decodeDungeonRescueLobbyCommand(raw);
    if (!command) return false;
    const id = context.playerId;
    if (!context.isLive() || !this.isOnline(id)) return true;
    const send = (ok: boolean, error?: string): void => {
      if (context.isLive()) context.send({
        version: 1, kind: "lobby", requestId: command.requestId, ok,
        ...(error ? { error } : {}), ...this.snapshot(id),
      });
    };
    const now = this.clock();
    if (this.pending.has(id)) { send(false, "BUSY"); return true; }
    if ((this.nextAllowedAt.get(id) ?? 0) > now) {
      send(false, "RATE_LIMITED"); return true;
    }
    this.nextAllowedAt.set(id, now + RESPONSE_LIMIT);
    if (command.action === "state") { send(true); return true; }
    const before = this.matchmaker.getPlayerParty(id);
    const changed = new Set<number>([id, ...(before?.memberIds ?? [])]);
    const finish = (ok: boolean, error?: string): void => {
      if (!context.isLive() || !this.isOnline(id)) return;
      for (const member of this.matchmaker.getPlayerParty(id)?.memberIds ?? [])
        changed.add(member);
      for (const member of this.flushReady()) changed.add(member);
      for (const target of this.inviteRecipients) changed.add(target);
      send(ok, error);
      this.update(changed);
      for (const target of [...this.inviteRecipients])
        if (!this.matchmaker.getInvitationsForPlayer(target, this.clock()).length)
          this.inviteRecipients.delete(target);
    };
    try {
      if (command.action === "create" || command.action === "join" ||
          command.action === "accept") {
        if (this.matched.has(id) || this.matchmaker.getPlayerParty(id)) {
          send(false, "ALREADY_WAITING"); return true;
        }
        const invitation = command.action === "accept" ?
          this.matchmaker.getInvitationsForPlayer(id, now)
            .find(entry => entry.invitationId === command.invitationId) : undefined;
        if (command.action === "accept" && !invitation) {
          send(false, "INVITATION_EXPIRED"); return true;
        }
        const stageId = invitation?.stageId ?? command.stageId!;
        this.pending.add(id);
        void (async () => {
          try {
            const error = await context.verifySelection(command.individualId!, stageId);
            if (!context.isLive() || !this.isOnline(id)) return;
            if (error) { send(false, error); return; }
            if (this.matched.has(id) || this.matchmaker.getPlayerParty(id)) {
              send(false, "ALREADY_WAITING"); return;
            }
            if (command.action === "accept") {
              const party = this.matchmaker.acceptInvitation(command.invitationId!, {
                playerId: id, individualId: command.individualId!,
              }, this.clock());
              for (const member of party.memberIds) changed.add(member);
            } else if (command.action === "create") {
              this.matchmaker.createPrivateParty({
                playerId: id, individualId: command.individualId!,
              }, stageId);
            } else {
              this.matchmaker.joinQueue({
                playerId: id, individualId: command.individualId!,
              }, stageId);
            }
            finish(true);
          } catch { finish(false, "UNAVAILABLE"); }
          finally { this.pending.delete(id); }
        })();
        return true;
      }
      if (command.action === "confirm") {
        const ready = this.matched.get(id);
        if (!ready) { send(false, "NOT_MATCHED"); return true; }
        const accepted = this.confirmed.get(ready.instanceId);
        if (!accepted) { send(false, "UNAVAILABLE"); return true; }
        accepted.add(id);
        const members = [...accepted].sort((a, b) => a - b);
        for (const memberId of ready.memberIds) {
          this.matched.set(memberId, { ...ready, confirmedIds: members });
          changed.add(memberId);
        }
        finish(true);
        return true;
      }
      if (command.action === "leave") {
        for (const member of this.releaseMatched(id)) changed.add(member);
        this.matchmaker.leave(id);
        finish(true);
        return true;
      }
      if (this.matched.has(id)) { send(false, "ALREADY_MATCHED"); return true; }
      if (command.action === "invite") {
        if (!this.isOnline(command.targetPlayerId!)) {
          send(false, "TARGET_OFFLINE"); return true;
        }
        this.matchmaker.invite(id, command.targetPlayerId!, now);
        this.inviteRecipients.add(command.targetPlayerId!);
        changed.add(command.targetPlayerId!);
      } else if (command.action === "queue") {
        this.matchmaker.queueParty(id, now);
      }
      finish(true);
    } catch (error) {
      send(false, error instanceof Error &&
        error.message === "rescue-party-invitations-pending"
        ? "INVITATIONS_PENDING" : "ACTION_DENIED");
    }
    return true;
  }
}
