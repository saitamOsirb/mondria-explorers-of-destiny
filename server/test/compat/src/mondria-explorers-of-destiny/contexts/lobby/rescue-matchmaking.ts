import { randomBytes, randomUUID } from "node:crypto";
import type { VerifiedDungeonMember, DungeonRescueInstanceTicket } from "../../../shared/dungeon-rescue-ticket.js";
export type { VerifiedDungeonMember, DungeonRescueInstanceTicket } from "../../../shared/dungeon-rescue-ticket.js";
import { validPokemonIndividualId } from "../../../shared/uuid.js";
import { dungeonStage, type DungeonStageId } from "../expeditions/engine/stages.js";

/**
 * Server-authoritative rescue lobby, not yet connected to live dungeon
 * admission. The socket caller must verify each trainer's identity and
 * ownership of their chosen Pokémon before invoking these synchronous methods.
 * A ready ticket must be revalidated under world/DB leases before creating
 * persistent co-op gameplay state.
 */
export const MAX_DUNGEON_PARTY_MEMBERS = 3;
export const DUNGEON_INVITATION_TTL_MS = 60_000;

export interface DungeonRescueParty {
  readonly partyId: string;
  readonly stageId: DungeonStageId;
  readonly leaderId: number;
  readonly memberIds: readonly number[];
  readonly queued: boolean;
}
export interface DungeonRescueInvitation {
  readonly invitationId: string;
  readonly partyId: string;
  readonly stageId: DungeonStageId;
  readonly fromPlayerId: number;
  readonly toPlayerId: number;
  readonly expiresAt: number;
}
interface MutableParty {
  id: string;
  stageId: DungeonStageId;
  leaderId: number;
  members: VerifiedDungeonMember[];
  queued: boolean;
}

function memberGuard(member: VerifiedDungeonMember): void {
  if (!Number.isSafeInteger(member.playerId) || member.playerId < 1 ||
      !validPokemonIndividualId(member.individualId))
    throw new RangeError("invalid-rescue-party-member");
}
function stageGuard(stageId: string): DungeonStageId {
  if (!dungeonStage(stageId)) throw new RangeError("invalid-rescue-party-stage");
  return stageId as DungeonStageId;
}

/** FIFO matching by authored stage, with a distinct instance/seed per trio. */
export class DungeonRescueMatchmaker {
  private readonly parties = new Map<string, MutableParty>();
  private readonly membership = new Map<number, string>();
  private readonly invitations = new Map<string, DungeonRescueInvitation>();
  private readonly readyInstances: DungeonRescueInstanceTicket[] = [];

  constructor(
    private readonly createId: () => string = randomUUID,
    private readonly createSeed: () => number = () => randomBytes(4).readUInt32LE(0),
  ) {}

  private assertAvailable(member: VerifiedDungeonMember): void {
    memberGuard(member);
    if (this.membership.has(member.playerId))
      throw new Error("rescue-player-already-queued");
  }

  private snapshot(party: MutableParty): DungeonRescueParty {
    return {
      partyId: party.id, stageId: party.stageId, leaderId: party.leaderId,
      memberIds: party.members.map(member => member.playerId), queued: party.queued,
    };
  }

  private newParty(member: VerifiedDungeonMember, stageId: DungeonStageId,
                   queued: boolean): MutableParty {
    const party: MutableParty = {
      id: this.createId(), stageId, leaderId: member.playerId,
      members: [{ ...member }], queued,
    };
    this.parties.set(party.id, party);
    this.membership.set(member.playerId, party.id);
    return party;
  }

  createPrivateParty(member: VerifiedDungeonMember, stageId: string): DungeonRescueParty {
    this.assertAvailable(member);
    return this.snapshot(this.newParty(member, stageGuard(stageId), false));
  }

  invite(leaderId: number, targetId: number, now = Date.now()): DungeonRescueInvitation {
    this.pruneInvitations(now);
    const party = this.parties.get(this.membership.get(leaderId) ?? "");
    if (!party || party.leaderId !== leaderId || party.queued ||
        party.members.length >= MAX_DUNGEON_PARTY_MEMBERS ||
        !Number.isSafeInteger(targetId) || targetId < 1 || targetId === leaderId ||
        this.membership.has(targetId))
      throw new Error("rescue-invitation-not-allowed");
    const outstanding = [...this.invitations.values()].filter(invitation =>
      invitation.partyId === party.id).length;
    if (party.members.length + outstanding >= MAX_DUNGEON_PARTY_MEMBERS)
      throw new Error("rescue-invitation-capacity-reserved");
    // A target may not accumulate an unbounded inbox from different leaders.
    if ([...this.invitations.values()].filter(entry =>
      entry.toPlayerId === targetId).length >= MAX_DUNGEON_PARTY_MEMBERS)
      throw new Error("rescue-invitation-inbox-full");
    const invitation: DungeonRescueInvitation = {
      invitationId: this.createId(), partyId: party.id, stageId: party.stageId,
      fromPlayerId: leaderId, toPlayerId: targetId,
      expiresAt: now + DUNGEON_INVITATION_TTL_MS,
    };
    this.invitations.set(invitation.invitationId, invitation);
    return invitation;
  }

  acceptInvitation(invitationId: string, member: VerifiedDungeonMember,
                   now = Date.now()): DungeonRescueParty {
    this.assertAvailable(member);
    this.pruneInvitations(now);
    const invitation = this.invitations.get(invitationId);
    if (!invitation || invitation.toPlayerId !== member.playerId ||
        invitation.expiresAt <= now)
      throw new Error("rescue-invitation-expired-or-wrong-recipient");
    const party = this.parties.get(invitation.partyId);
    if (!party || party.leaderId !== invitation.fromPlayerId ||
        party.stageId !== invitation.stageId ||
        party.members.length >= MAX_DUNGEON_PARTY_MEMBERS)
      throw new Error("rescue-party-full-or-missing");
    this.invitations.delete(invitationId);
    party.members.push({ ...member });
    this.membership.set(member.playerId, party.id);
    if (party.queued) this.matchStage(party.stageId);
    return this.snapshot(party);
  }

  private pruneInvitations(now: number): void {
    for (const [id, invitation] of this.invitations)
      if (invitation.expiresAt <= now) this.invitations.delete(id);
  }

  /** Join the public queue after an ownership-verified Pokémon selection. */
  joinQueue(member: VerifiedDungeonMember, stageId: string): DungeonRescueParty | null {
    this.assertAvailable(member);
    const stage = stageGuard(stageId);
    this.newParty(member, stage, true);
    this.matchStage(stage);
    const current = this.parties.get(this.membership.get(member.playerId) ?? "");
    return current ? this.snapshot(current) : null;
  }

  /** Invite-first parties enter the same stage queue together. */
  queueParty(leaderId: number, now = Date.now()): DungeonRescueParty | null {
    this.pruneInvitations(now);
    const party = this.parties.get(this.membership.get(leaderId) ?? "");
    if (!party || party.leaderId !== leaderId || party.queued)
      throw new Error("rescue-party-queue-not-allowed");
    if ([...this.invitations.values()].some(invitation => invitation.partyId === party.id))
      throw new Error("rescue-party-invitations-pending");
    party.queued = true;
    this.matchStage(party.stageId);
    const current = this.parties.get(this.membership.get(leaderId) ?? "");
    return current ? this.snapshot(current) : null;
  }

  private matchStage(stageId: DungeonStageId): void {
    const waiting = [...this.parties.values()].filter(party =>
      party.queued && party.stageId === stageId);
    for (const party of waiting) {
      if (!this.parties.has(party.id)) continue;
      for (const next of waiting) {
        if (next === party || !this.parties.has(next.id) ||
            party.members.length + next.members.length > MAX_DUNGEON_PARTY_MEMBERS) continue;
        for (const member of next.members) {
          party.members.push(member);
          this.membership.set(member.playerId, party.id);
        }
        this.parties.delete(next.id);
        for (const [id, invitation] of this.invitations)
          if (invitation.partyId === next.id) this.invitations.delete(id);
      }
      if (party.members.length !== MAX_DUNGEON_PARTY_MEMBERS) continue;
      this.readyInstances.push({
        instanceId: this.createId(), stageId, seed: this.createSeed(),
        members: party.members.map(member => ({ ...member })),
      });
      this.parties.delete(party.id);
      for (const member of party.members) this.membership.delete(member.playerId);
      for (const [id, invitation] of this.invitations)
        if (invitation.partyId === party.id) this.invitations.delete(id);
    }
  }

  /** Consume only by a separately guarded, co-op admission coordinator. */
  takeReadyInstance(): DungeonRescueInstanceTicket | null {
    return this.readyInstances.shift() ?? null;
  }

  /** Cancel a waiting member, promoting the next leader if necessary. */
  leave(playerId: number): boolean {
    const party = this.parties.get(this.membership.get(playerId) ?? "");
    if (!party) return false;
    this.membership.delete(playerId);
    party.members = party.members.filter(member => member.playerId !== playerId);
    if (!party.members.length) this.parties.delete(party.id);
    else if (party.leaderId === playerId) party.leaderId = party.members[0]!.playerId;
    for (const [id, invitation] of this.invitations)
      if (invitation.partyId === party.id || invitation.toPlayerId === playerId)
        this.invitations.delete(id);
    return true;
  }

  /** Only the addressed trainer can discover their unexpired invitations. */
  getInvitationsForPlayer(playerId: number, now = Date.now()): readonly DungeonRescueInvitation[] {
    this.pruneInvitations(now);
    return [...this.invitations.values()].filter(invitation =>
      invitation.toPlayerId === playerId);
  }

  getPlayerParty(playerId: number): DungeonRescueParty | null {
    const party = this.parties.get(this.membership.get(playerId) ?? "");
    return party ? this.snapshot(party) : null;
  }
}
