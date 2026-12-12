export { validDungeonRequestId } from "../../../shared/request-id.js";
import { validDungeonRequestId } from "../../../shared/request-id.js";
import {
  ServerOpcode, LegacyPacketWriter, frameLegacyBody,
} from "../../protocol/index.js";
import { validPokemonIndividualId } from "../../world/pokemon-individual-id.js";
import type { DungeonLoginVerdict } from "./login-gate.js";

/** Same bounded request identity for roster, recovery and active Dungeon commands. */

/** One revision ceiling throughout the public Dungeon wire protocol. */
export function validDungeonRevision(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) &&
    value >= 0 && value < 2_000_000_000;
}

/** Only a decision, not a trainer ID, run ID, Pokémon ID or client revision. */
export interface DungeonRecoveryChoicePacket {
  readonly version: 1;
  readonly kind: "recovery-choice";
  readonly requestId: string;
  readonly choice: "resume" | "abandon";
}

/**
 * Strict pre-world wire contract. The matching client UI exists, but the
 * server route remains gated until dedicated Dungeon gameplay is available.
 */
export function decodeDungeonRecoveryChoice(raw: string): DungeonRecoveryChoicePacket | null {
  if (raw.length > 192) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const data = parsed as Record<string, unknown>;
  if (data.version !== 1 || data.kind !== "recovery-choice" ||
      !validDungeonRequestId(data.requestId) ||
      (data.choice !== "resume" && data.choice !== "abandon") ||
      Object.keys(data).some(key => ![
        "version", "kind", "requestId", "choice",
      ].includes(key))) return null;
  return {
    version: 1, kind: "recovery-choice",
    requestId: data.requestId, choice: data.choice,
  };
}

/** Shared bounded Dungeon frame builder for read-only and recovery events. */
export function dungeonEventFrame(
  kind: string, payload: Record<string, unknown>,
): Uint8Array | null {
  const json = JSON.stringify({ version: 1, ...payload, kind });
  if (json.length > 62_000) return null;
  return frameLegacyBody(
    new LegacyPacketWriter(ServerOpcode.MysteryDungeonEventV1)
      .writeString(json).finishBody(),
  );
}

/** A pre-world prompt cannot expose hidden seed, traps or floor geometry. */
export function dungeonRecoveryRequiredFrame(
  verdict: DungeonLoginVerdict,
): Uint8Array | null {
  if (verdict.allowed) return null;
  if (!validPokemonIndividualId(verdict.runId) ||
      !validDungeonRevision(verdict.revision))
    throw new Error("dungeon-recovery-verdict-invalid");
  return dungeonEventFrame("recovery-required", {
    reason: verdict.reason, runId: verdict.runId, revision: verdict.revision,
  });
}
