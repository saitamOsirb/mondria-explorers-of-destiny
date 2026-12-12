import { beginSkyDungeon, stepSkyDungeon } from "./engine/engine.js";
import { projectDungeonClientView } from "./engine/client-projection.js";
import { beginDungeonCoopExpedition, stepDungeonCoopExpedition } from "./engine/coop-expedition-engine.js";
import type {
  DungeonComputeRequest, DungeonComputeResult,
} from "./compute-protocol.js";

export function isDungeonComputeRequest(value: unknown): value is DungeonComputeRequest {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const request = value as Record<string, unknown>;
  switch (request.operation) {
    case "solo.begin": return !!request.input && typeof request.input === "object";
    case "solo.project": return !!request.run && typeof request.run === "object";
    case "solo.step": return !!request.run && typeof request.run === "object" &&
      !!request.action && typeof request.action === "object";
    case "coop.begin": return typeof request.instanceId === "string" &&
      Number.isSafeInteger(request.seed) && typeof request.stageId === "string" &&
      Array.isArray(request.members);
    case "coop.step": return !!request.expedition && typeof request.expedition === "object" &&
      Number.isSafeInteger(request.playerId) &&
      !!request.action && typeof request.action === "object";
    default: return false;
  }
}

/** Pure compute layer. DB writes and identity checks stay in the owning service. */
export function computeDungeonRequest(request: DungeonComputeRequest): DungeonComputeResult {
  switch (request.operation) {
    case "solo.begin": return beginSkyDungeon(request.input);
    case "solo.project": return projectDungeonClientView(request.run);
    case "solo.step": return stepSkyDungeon(request.run, request.action,
      { ...(request.occupiedAllies === undefined ? {} : { occupiedAllies: request.occupiedAllies }) });
    case "coop.begin": return beginDungeonCoopExpedition(
      request.instanceId, request.seed, request.stageId, request.members);
    case "coop.step": return stepDungeonCoopExpedition(
      request.expedition, request.playerId, request.action);
  }
}
