import { ClientOpcode } from "../../protocol/index.js";

type AdmissionPhase = "pending" | "active";
interface Reservation {
  readonly session: object;
  phase: AdmissionPhase;
}

/**
 * Per-trainer lock held from the first asynchronous admission boundary until
 * expedition completion, cancellation or the authenticated socket disconnects.
 * Session objects act as unforgeable, connection-specific lease tokens.
 */
export class DungeonWorldActionFence {
  private readonly reservations = new Map<number, Reservation>();
  /** Retained across release to invalidate old asynchronous world callbacks. */
  private readonly worldGenerations = new Map<number, number>();
  private nextWorldGeneration = 0;

  /** Capture only while world actions are permitted for this trainer. */
  public snapshotWorldContinuation(playerId: number): number | null {
    if (this.isLocked(playerId)) return null;
    return this.worldGenerations.get(playerId) ?? 0;
  }

  /** An intervening Dungeon reservation invalidates a callback permanently. */
  public mayContinueWorld(playerId: number, captured: number | null): boolean {
    return captured !== null && !this.isLocked(playerId) &&
      (this.worldGenerations.get(playerId) ?? 0) === captured;
  }

  public reserve(playerId: number, session: object): boolean {
    if (!Number.isSafeInteger(playerId) || playerId < 1)
      throw new RangeError("invalid-dungeon-owner");
    if (this.reservations.has(playerId)) return false;
    // Old timers cannot resume if the brief read-only preflight finishes
    // before their deadline. The world generation is monotonic process-wide.
    this.worldGenerations.set(playerId, ++this.nextWorldGeneration);
    this.reservations.set(playerId, { session, phase: "pending" });
    return true;
  }

  public activate(playerId: number, session: object): boolean {
    const value = this.reservations.get(playerId);
    if (value?.session !== session || value.phase !== "pending") return false;
    value.phase = "active";
    return true;
  }

  public isOwner(playerId: number, session: object): boolean {
    return this.reservations.get(playerId)?.session === session;
  }

  public isLocked(playerId: number): boolean {
    return this.reservations.has(playerId);
  }

  public phase(playerId: number): AdmissionPhase | null {
    return this.reservations.get(playerId)?.phase ?? null;
  }

  /** A stale disconnect must never clear a newer connection's reservation. */
  public release(playerId: number, session: object): boolean {
    if (!this.isOwner(playerId, session)) return false;
    this.reservations.delete(playerId);
    return true;
  }
}

/**
 * Enforced before socket OpcodeRouter dispatch, like the Arena outer fence.
 * World tick movement and automatic NPC challenges also check isLocked;
 * ingress filtering alone cannot stop previously queued/server-driven actions.
 * Binary dungeon commands are still registered as read-only until admission
 * and turn protocols are explicitly enabled in a later stage.
 */
export function dungeonWorldOpcodeAllowed(locked: boolean, opcode: number): boolean {
  if (!locked) return true;
  return opcode === ClientOpcode.MysteryDungeonCommandV1 ||
    opcode === ClientOpcode.LogoutRequest;
}
