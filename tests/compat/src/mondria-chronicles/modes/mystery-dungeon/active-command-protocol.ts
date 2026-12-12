import { validPokemonIndividualId } from "../../world/pokemon-individual-id.js";
import { validDungeonRequestId, validDungeonRevision } from "./recovery-protocol.js";
import type { DungeonAction, DungeonSupplyKind } from "./types.js";
import { dungeonStage, type DungeonStageId } from "./stages.js";

const SUPPLY_KINDS: ReadonlySet<string> = new Set(["ration", "healing-herb", "pp-tonic"]);
const ACTION_FIELDS: Record<DungeonAction["type"], readonly string[]> = {
  walk: ["type", "dx", "dy", "expectedRevision"],
  attack: ["type", "dx", "dy", "expectedRevision"],
  move: ["type", "slot", "dx", "dy", "expectedRevision"],
  "use-item": ["type", "kind", "expectedRevision"],
  "scene-next": ["type", "expectedStep", "expectedRevision"],
  wait: ["type", "expectedRevision"],
  stairs: ["type", "expectedRevision"],
};

export type DungeonActiveCommand =
  | { readonly version: 1; readonly kind: "start"; readonly requestId: string;
      readonly individualId: string; readonly stageId?: DungeonStageId }
  | { readonly version: 1; readonly kind: "turn"; readonly requestId: string;
      readonly action: DungeonAction }
  | { readonly version: 1; readonly kind: "abandon"; readonly requestId: string;
      readonly expectedRevision: number };

/** A client never supplies a trainer identity or an internal Dungeon run ID. */
function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}
function onlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every(key => allowed.includes(key));
}
function direction(value: Record<string, unknown>): value is Record<string, unknown> & { dx: number; dy: number } {
  const { dx, dy } = value;
  return typeof dx === "number" && typeof dy === "number" &&
    Number.isInteger(dx) && Number.isInteger(dy) &&
    dx >= -1 && dx <= 1 && dy >= -1 && dy <= 1 &&
    (dx !== 0 || dy !== 0);
}

function actionFrom(value: unknown): DungeonAction | null {
  const data = record(value);
  if (!data || typeof data.type !== "string" ||
      !Object.prototype.hasOwnProperty.call(ACTION_FIELDS, data.type) ||
      !onlyKeys(data, ACTION_FIELDS[data.type as DungeonAction["type"]]!) ||
      !validDungeonRevision(data.expectedRevision)) return null;

  const expectedRevision = data.expectedRevision;
  switch (data.type) {
    case "walk":
    case "attack":
      return direction(data)
        ? { type: data.type, dx: data.dx, dy: data.dy, expectedRevision } : null;
    case "move":
      return direction(data) && typeof data.slot === "number" &&
        Number.isInteger(data.slot) && data.slot >= 0 && data.slot <= 3
        ? { type: "move", slot: data.slot, dx: data.dx, dy: data.dy,
            expectedRevision } : null;
    case "use-item":
      return typeof data.kind === "string" && SUPPLY_KINDS.has(data.kind)
        ? { type: "use-item", kind: data.kind as DungeonSupplyKind,
            expectedRevision } : null;
    case "scene-next":
      return typeof data.expectedStep === "number" && Number.isInteger(data.expectedStep) &&
        data.expectedStep >= 0 && data.expectedStep < 3
        ? { type: "scene-next", expectedRevision, expectedStep: data.expectedStep } : null;
    case "wait":
      return { type: "wait", expectedRevision };
    case "stairs":
      return { type: "stairs", expectedRevision };
    default:
      return null;
  }
}

/** Exact versioned JSON contract, bounded before decoding/untrusted dispatch. */
export function decodeDungeonActiveCommand(raw: string): DungeonActiveCommand | null {
  if (raw.length > 512) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  const data = record(parsed);
  if (!data || data.version !== 1 || !validDungeonRequestId(data.requestId)) return null;
  if (data.kind === "start" &&
      typeof data.individualId === "string" &&
      validPokemonIndividualId(data.individualId) &&
      (data.stageId === undefined ||
        typeof data.stageId === "string" && dungeonStage(data.stageId) !== undefined) &&
      onlyKeys(data, ["version", "kind", "requestId", "individualId", "stageId"]))
    return { version: 1, kind: "start", requestId: data.requestId,
      individualId: data.individualId,
      ...(typeof data.stageId === "string" ? { stageId: data.stageId as DungeonStageId } : {}) };
  if (data.kind === "turn" &&
      onlyKeys(data, ["version", "kind", "requestId", "action"])) {
    const action = actionFrom(data.action);
    return action ? { version: 1, kind: "turn", requestId: data.requestId,
      action } : null;
  }
  if (data.kind === "abandon" && validDungeonRevision(data.expectedRevision) &&
      onlyKeys(data, ["version", "kind", "requestId", "expectedRevision"]))
    return { version: 1, kind: "abandon", requestId: data.requestId,
      expectedRevision: data.expectedRevision };
  return null;
}
