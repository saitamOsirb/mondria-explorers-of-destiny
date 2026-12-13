import { decodeDungeonRescueLobbyCommand } from "./rescue-lobby-gateway.js";

export interface LobbyServiceNotification {
  readonly playerId: number;
  readonly payload: Record<string, unknown>;
}
export interface LobbyServiceRequest {
  readonly operation: "command" | "disconnect" | "invitation-stage";
  readonly playerId: number;
  readonly onlineIds: readonly number[];
  readonly raw?: string;
  readonly invitationId?: string;
  /** An authority assertion from Chronicles after verifying Pokémon ownership. */
  readonly selectionVerified?: true;
}
export interface LobbyServiceResponse {
  readonly accepted: boolean;
  readonly stageId?: string | null;
  readonly responses: readonly Record<string, unknown>[];
  readonly notifications: readonly LobbyServiceNotification[];
}

export function requiresLobbySelectionVerification(raw: string): boolean {
  const command = decodeDungeonRescueLobbyCommand(raw);
  return !!command && ["create", "join", "accept"].includes(command.action);
}

export function validLobbyServiceRequest(value: unknown): value is LobbyServiceRequest {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Partial<LobbyServiceRequest>;
  if (!["command", "disconnect", "invitation-stage"].includes(v.operation ?? "")) return false;
  if (v.operation === "invitation-stage" &&
      (typeof v.invitationId !== "string" || v.invitationId.length > 80)) return false;
  if (!Number.isSafeInteger(v.playerId) || (v.playerId ?? 0) < 1 ||
      !Array.isArray(v.onlineIds) || v.onlineIds.length > 2000 ||
      !v.onlineIds.every(id => Number.isSafeInteger(id) && id > 0)) return false;
  if (v.operation === "command") {
    if (typeof v.raw !== "string" || !decodeDungeonRescueLobbyCommand(v.raw)) return false;
    if (requiresLobbySelectionVerification(v.raw) && v.selectionVerified !== true) return false;
  }
  return true;
}

