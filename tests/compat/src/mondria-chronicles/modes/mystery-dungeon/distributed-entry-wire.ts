import { validPokemonIndividualId } from "../../world/pokemon-individual-id.js";
import { validDungeonRequestId } from "./recovery-protocol.js";

export interface DistributedDungeonEntryRequest {
  readonly version: 1;
  readonly kind: "distributed-entry";
  readonly requestId: string;
  readonly individualId: string;
  readonly stageId?: string;
}

/** Client selects a Pokémon and stage only; player/run/seed are never accepted. */
export function decodeDistributedDungeonEntry(raw: string): DistributedDungeonEntryRequest | null {
  if (raw.length > 280) return null;
  let value: unknown;
  try { value = JSON.parse(raw) as unknown; }
  catch { return null; }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (v.version !== 1 || v.kind !== "distributed-entry" ||
      !validDungeonRequestId(v.requestId) ||
      typeof v.individualId !== "string" || !validPokemonIndividualId(v.individualId) ||
      (v.stageId !== undefined &&
        (typeof v.stageId !== "string" || v.stageId.length < 1 ||
         v.stageId.length > 64 || !/^[a-z0-9-]+$/.test(v.stageId))) ||
      Object.keys(v).some(key => ![
        "version", "kind", "requestId", "individualId", "stageId",
      ].includes(key))) return null;
  return { version: 1, kind: "distributed-entry",
    requestId: v.requestId, individualId: v.individualId,
    ...(typeof v.stageId === "string" ? { stageId: v.stageId } : {}) };
}
