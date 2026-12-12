import { randomUUID } from "node:crypto";
export enum ServerSessionPhase {
  Connected = "connected",
  Authenticating = "authenticating",
  CharacterSelection = "character-selection",
  DungeonRecovery = "dungeon-recovery",
  DungeonActive = "dungeon-active",
  Authenticated = "authenticated",
  Closing = "closing",
  Closed = "closed",
}

/** Transport-agnostic session state. Timestamps are injected to avoid Date.now() on every hot-path packet. */
export class ServerSession {
  public phase = ServerSessionPhase.Connected;
  public playerId: number | null = null;
  public accountId: number | null = null;
  public lastPacketAtMs = 0;
  /** Per-connection opaque identity for service-to-service handoff checks. */
  public readonly attestationId = randomUUID();

  public constructor(
    public readonly id: number,
    public readonly remoteAddress: string,
  ) {}

  public markPacket(nowMs: number): void {
    this.lastPacketAtMs = nowMs;
  }

  /** Idle policy for authenticated world, Dungeon and pre-world recovery sockets. */
  public isIdleAt(nowMs: number, timeoutMs: number): boolean {
    return (this.phase === ServerSessionPhase.Authenticated ||
        this.phase === ServerSessionPhase.DungeonActive ||
        this.phase === ServerSessionPhase.DungeonRecovery) &&
      this.lastPacketAtMs > 0 &&
      Number.isFinite(nowMs) && Number.isFinite(timeoutMs) && timeoutMs > 0 &&
      nowMs - this.lastPacketAtMs >= timeoutMs;
  }

  public beginAuthentication(): boolean {
    if (this.phase !== ServerSessionPhase.Connected) return false;
    this.phase = ServerSessionPhase.Authenticating;
    return true;
  }

  public authenticationRejected(): void {
    if (this.phase === ServerSessionPhase.Authenticating) this.phase = ServerSessionPhase.Connected;
  }

  public authenticateAccount(accountId: number): void {
    if (this.phase !== ServerSessionPhase.Authenticating) {
      throw new Error(`Cannot authenticate account from phase ${this.phase}`);
    }
    this.accountId = accountId;
    this.playerId = null;
    this.phase = ServerSessionPhase.CharacterSelection;
  }

  public authenticate(playerId: number): void {
    if (
      this.phase !== ServerSessionPhase.Authenticating &&
      this.phase !== ServerSessionPhase.CharacterSelection &&
      this.phase !== ServerSessionPhase.DungeonRecovery
    ) {
      throw new Error(`Cannot authenticate session from phase ${this.phase}`);
    }
    this.playerId = playerId;
    this.phase = ServerSessionPhase.Authenticated;
  }

  /** Suspend character entry before a persisted expedition is resolved. */
  public requireDungeonRecovery(): void {
    if (this.playerId !== null ||
        (this.phase !== ServerSessionPhase.Authenticating &&
         this.phase !== ServerSessionPhase.CharacterSelection))
      throw new Error("dungeon-recovery-phase-invalid");
    this.phase = ServerSessionPhase.DungeonRecovery;
  }

  /** Authenticated Dungeon owns a character without attaching a world entity. */
  public enterDungeon(playerId: number): void {
    if (this.phase !== ServerSessionPhase.DungeonRecovery ||
        this.playerId !== null || !Number.isSafeInteger(playerId) || playerId < 1)
      throw new Error("dungeon-session-phase-invalid");
    this.playerId = playerId;
    this.phase = ServerSessionPhase.DungeonActive;
  }

  /** Move an already authenticated world character to its committed Dungeon run. */
  public transferWorldToDungeon(playerId: number): void {
    if (this.phase !== ServerSessionPhase.Authenticated ||
        this.playerId !== playerId || !Number.isSafeInteger(playerId) || playerId < 1)
      throw new Error("dungeon-world-transfer-phase-invalid");
    this.phase = ServerSessionPhase.DungeonActive;
  }

  public beginClose(): boolean {
    if (this.phase === ServerSessionPhase.Closing || this.phase === ServerSessionPhase.Closed) return false;
    this.phase = ServerSessionPhase.Closing;
    return true;
  }

  public close(): void {
    this.phase = ServerSessionPhase.Closed;
  }
}
