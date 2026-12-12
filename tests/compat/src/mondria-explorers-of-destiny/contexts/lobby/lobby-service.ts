import {
  DungeonRescueLobbyGateway,
  type DungeonRescueLobbyContext,
} from "./rescue-lobby-gateway.js";
import type {
  LobbyServiceNotification, LobbyServiceRequest, LobbyServiceResponse,
} from "./lobby-protocol.js";

/** Owned by one Explorers process. Only the authenticated world service may call it. */
export class ExplorersRemoteLobby {
  private online = new Set<number>();
  private pendingNotifications: LobbyServiceNotification[] = [];
  private readonly gateway = new DungeonRescueLobbyGateway(
    id => this.online.has(id),
    (playerId, payload) => this.pendingNotifications.push({ playerId, payload }),
  );

  /** Direct microfrontend read; the gateway supplies a verified player identity. */
  public readState(playerId: number, requestId: string): Record<string, unknown> {
    return {
      version: 1, kind: "lobby", requestId, ok: true,
      ...this.gateway.snapshotFor(playerId),
    };
  }

  public async execute(request: LobbyServiceRequest): Promise<LobbyServiceResponse> {
    this.online = new Set(request.onlineIds);
    this.pendingNotifications = [];
    if (request.operation === "invitation-stage") {
      return {
        accepted: true,
        stageId: this.gateway.invitationStageFor(request.playerId, request.invitationId!),
        responses: [], notifications: [],
      };
    }
    if (request.operation === "disconnect") {
      this.online.delete(request.playerId);
      this.gateway.disconnect(request.playerId);
      return { accepted: true, responses: [], notifications: this.pendingNotifications };
    }
    const responses: Record<string, unknown>[] = [];
    const context: DungeonRescueLobbyContext = {
      playerId: request.playerId,
      isLive: () => this.online.has(request.playerId),
      // Ownership was verified by Chronicles before this trusted RPC.
      verifySelection: async () => null,
      send: payload => responses.push(payload),
    };
    const accepted = this.gateway.accept(request.raw!, context);
    // The gateway completes an asynchronous verified-selection callback.
    await new Promise<void>(resolve => setImmediate(resolve));
    return { accepted, responses, notifications: this.pendingNotifications };
  }
}
