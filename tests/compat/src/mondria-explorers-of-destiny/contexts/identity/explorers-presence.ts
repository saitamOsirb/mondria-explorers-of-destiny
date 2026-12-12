import { WebSocket } from "ws";
import type { ExplorersHandoffClaims } from "../../shared/handoff-ticket.js";

interface Presence {
  readonly sessionId: string;
  readonly issuedAt: number;
  readonly socket: WebSocket;
}

/** One live Explorers connection per Chronicles trainer, never browser-owned IDs. */
export class ExplorersSocketPresence {
  private readonly active = new Map<number, Presence>();

  public register(claims: ExplorersHandoffClaims, socket: WebSocket): void {
    if (socket.readyState !== WebSocket.OPEN) return;
    const previous = this.active.get(claims.playerId);
    if (previous && claims.issuedAt < previous.issuedAt) {
      socket.close(1008, "stale-explorers-handoff");
      return;
    }
    this.active.set(claims.playerId, {
      sessionId: claims.sessionId, issuedAt: claims.issuedAt, socket,
    });
    if (previous && previous.socket !== socket &&
        previous.socket.readyState === WebSocket.OPEN)
      previous.socket.close(1008, "explorers-session-replaced");
  }

  public disconnect(claims: ExplorersHandoffClaims, socket: WebSocket): void {
    const current = this.active.get(claims.playerId);
    if (current?.socket === socket && current.sessionId === claims.sessionId)
      this.active.delete(claims.playerId);
  }

  /** Prevent an older socket from finishing an in-flight operation after replacement. */
  public isCurrent(playerId: number, sessionId: string, socket: WebSocket): boolean {
    const current = this.active.get(playerId);
    return current?.sessionId === sessionId &&
      current.socket === socket && socket.readyState === WebSocket.OPEN;
  }

  public isConnected(playerId: number, sessionId: string): boolean {
    const current = this.active.get(playerId);
    return current?.sessionId === sessionId &&
      current.socket.readyState === WebSocket.OPEN;
  }

  public get count(): number { return this.active.size; }

  public closeAll(): void {
    for (const current of this.active.values()) {
      if (current.socket.readyState === WebSocket.OPEN)
        current.socket.close(1001, "explorers-service-stopping");
    }
    this.active.clear();
  }
}
