import type { DungeonAction } from "./engine/types.js";

export type ExplorersExpeditionCommand =
  | { readonly version: 1; readonly kind: "expedition"; readonly requestId: string;
      readonly action: "state" }
  | { readonly version: 1; readonly kind: "expedition"; readonly requestId: string;
      readonly action: "turn"; readonly turn: DungeonAction }
  | { readonly version: 1; readonly kind: "expedition"; readonly requestId: string;
      readonly action: "abandon"; readonly expectedRevision: number };

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}

function keysExactly(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length &&
    keys.every(key => Object.hasOwn(value, key));
}

function revision(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) &&
    value >= 0 && value < 1_999_999_999;
}

function direction(dx: unknown, dy: unknown): dx is number {
  return typeof dx === "number" && typeof dy === "number" &&
    Number.isInteger(dx) && Number.isInteger(dy) &&
    Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && (dx !== 0 || dy !== 0);
}

/** Exact shape and bounded input; identity, run and seed never come from the browser. */
export function decodeExplorersExpeditionCommand(raw: string): ExplorersExpeditionCommand | null {
  if (raw.length > 360) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  const value = object(parsed);
  if (!value || value.version !== 1 || value.kind !== "expedition" ||
      typeof value.requestId !== "string" ||
      !/^[A-Za-z0-9_-]{1,48}$/.test(value.requestId)) return null;

  if (value.action === "state") {
    return keysExactly(value, ["version", "kind", "requestId", "action"])
      ? value as unknown as ExplorersExpeditionCommand : null;
  }
  if (value.action === "abandon") {
    return keysExactly(value, ["version", "kind", "requestId", "action", "expectedRevision"]) &&
      revision(value.expectedRevision)
      ? value as unknown as ExplorersExpeditionCommand : null;
  }
  if (value.action !== "turn" ||
      !keysExactly(value, ["version", "kind", "requestId", "action", "turn"]))
    return null;
  const turn = object(value.turn);
  if (!turn || !revision(turn.expectedRevision)) return null;
  if (turn.type === "wait" || turn.type === "stairs") {
    if (!keysExactly(turn, ["type", "expectedRevision"])) return null;
  } else if (turn.type === "scene-next") {
    if (!keysExactly(turn, ["type", "expectedRevision", "expectedStep"]) ||
        !Number.isInteger(turn.expectedStep) || (turn.expectedStep as number) < 0 ||
        (turn.expectedStep as number) >= 3) return null;
  } else if (turn.type === "use-item") {
    if (!keysExactly(turn, ["type", "kind", "expectedRevision"]) ||
        !["ration", "healing-herb", "pp-tonic"].includes(String(turn.kind))) return null;
  } else if (turn.type === "walk" || turn.type === "attack") {
    if (!keysExactly(turn, ["type", "dx", "dy", "expectedRevision"]) ||
        !direction(turn.dx, turn.dy)) return null;
  } else if (turn.type === "move") {
    if (!keysExactly(turn, ["type", "slot", "dx", "dy", "expectedRevision"]) ||
        !direction(turn.dx, turn.dy) ||
        !Number.isSafeInteger(turn.slot) || (turn.slot as number) < 0 ||
        (turn.slot as number) > 3) return null;
  } else return null;

  return value as unknown as ExplorersExpeditionCommand;
}
