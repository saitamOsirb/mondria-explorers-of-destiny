/** Compatibility API: implementation is now transport-neutral and shared. */
import type { DungeonRun } from "../contexts/expeditions/engine/types.js";
import {
  admissionSnapshotMatches as matchesSharedAdmissionSnapshot,
} from "../../shared/explorers-admission-permit.js";

export {
  EXPLORERS_ADMISSION_TTL_MS,
  EXPLORERS_ADMISSION_AUDIENCE,
  explorersAdmissionSnapshotDigest,
  signExplorersAdmission,
  verifyExplorersAdmission,
} from "../../shared/explorers-admission-permit.js";
export type { ExplorersAdmissionClaims } from "../../shared/explorers-admission-permit.js";

/** Preserve the historical DungeonRun narrowing for existing Explorers callers. */
export function admissionSnapshotMatches(
  claims: import("../../shared/explorers-admission-permit.js").ExplorersAdmissionClaims,
  snapshot: unknown,
): snapshot is DungeonRun {
  return matchesSharedAdmissionSnapshot(claims, snapshot);
}
