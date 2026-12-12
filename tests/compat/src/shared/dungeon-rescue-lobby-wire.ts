import { dungeonStage } from "./dungeon-stages-catalog.js";
import { validDungeonRequestId } from "./request-id.js";
import { validPokemonIndividualId } from "./uuid.js";

type LobbyAction = "state" | "create" | "join" | "invite" | "accept" | "queue" | "confirm" | "leave";
export type DungeonRescueLobbyCommand = {
  readonly version: 1;
  readonly kind: "lobby";
  readonly requestId: string;
  readonly action: LobbyAction;
  readonly stageId?: string;
  readonly individualId?: string;
  readonly targetPlayerId?: number;
  readonly invitationId?: string;
};

const ACTION_FIELDS: Record<LobbyAction, readonly string[]> = {
  state: [], create: ["stageId", "individualId"],
  join: ["stageId", "individualId"], invite: ["targetPlayerId"],
  accept: ["invitationId", "individualId"], queue: [], confirm: [], leave: [],
};

/** Strictly bounded protocol; no client-owned trainer identity or party member list. */
export function decodeDungeonRescueLobbyCommand(raw: string): DungeonRescueLobbyCommand | null {
  if (raw.length > 360) return null;
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return null; }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  if (data.kind !== "lobby" || data.version !== 1 ||
      !validDungeonRequestId(data.requestId) ||
      typeof data.action !== "string" ||
      !Object.prototype.hasOwnProperty.call(ACTION_FIELDS, data.action)) return null;
  const action = data.action as LobbyAction;
  const fields = ACTION_FIELDS[action]!;
  if (!Object.keys(data).every(key =>
    key === "version" || key === "kind" || key === "requestId" ||
    key === "action" || fields.includes(key))) return null;
  if ((action === "create" || action === "join") &&
      (typeof data.stageId !== "string" || !dungeonStage(data.stageId) ||
       !validPokemonIndividualId(data.individualId))) return null;
  if (action === "accept" &&
      (typeof data.invitationId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(data.invitationId) &&
        !/^[0-9a-f-]{36}$/i.test(data.invitationId) ||
       !validPokemonIndividualId(data.individualId))) return null;
  if (action === "invite" &&
      (typeof data.targetPlayerId !== "number" ||
       !Number.isSafeInteger(data.targetPlayerId) || data.targetPlayerId < 1)) return null;
  return { version: 1, kind: "lobby", requestId: data.requestId, action,
    ...(typeof data.stageId === "string" ? { stageId: data.stageId } : {}),
    ...(typeof data.individualId === "string" ? { individualId: data.individualId } : {}),
    ...(typeof data.targetPlayerId === "number" ? { targetPlayerId: data.targetPlayerId } : {}),
    ...(typeof data.invitationId === "string" ? { invitationId: data.invitationId } : {}),
  };
}

export interface DungeonRescueLobbyContext {
  readonly playerId: number;
  readonly isLive: () => boolean;
  /** Verify world-idle, selected individual ownership and sequential stage unlock under the DB fence. */
  readonly verifySelection: (individualId: string, stageId: string) => Promise<
    "NOT_OWNED" | "WORLD_BUSY" | "STAGE_LOCKED" | "RUN_ACTIVE" |
    "PROGRESS_OWNER_MISMATCH" | "UNAVAILABLE" | null>;
  /** Reply only on the original authenticated connection. */
  readonly send: (payload: Record<string, unknown>) => void;
}
