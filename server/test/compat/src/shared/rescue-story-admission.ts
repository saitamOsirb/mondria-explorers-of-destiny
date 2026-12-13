import { DUNGEON_STAGES, dungeonStoryCheckpoint, canEnterDungeonStage } from "./dungeon-stages-catalog.js";
import { RESCUE_STORY_REUNION_FLAG, RESCUE_REUNION_STEP_FLAGS, RESCUE_BASE_ARRIVAL_STEP_FLAGS, MAGNEMITE_BRIEFING_FLAGS, MAGNEMITE_RETURN_FLAGS, DIGLETT_BRIEFING_FLAGS, DIGLETT_ASSIST_FLAGS, DIGLETT_RETURN_FLAGS, METAPOD_BRIEFING_FLAGS, MEANIES_RIVALRY_FLAGS, METAPOD_RETURN_FLAGS, metapodChapterEligible, JUMPLUFF_BRIEFING_FLAGS, SHIFTRY_DEPARTURE_FLAGS, JUMPLUFF_RETURN_FLAGS, jumpluffChapterEligible, SHIFTRY_RETURN_FLAGS, XATU_BRIEFING_FLAGS, shiftryChapterEligible, xatuChapterEligible, XATU_RETURN_FLAGS, NINETALES_LEGEND_FLAGS, GENGAR_ACCUSATION_FLAGS, FUGITIVE_DEPARTURE_FLAGS, LAPIS_REFUGE_FLAGS, BLAZE_REFUGE_FLAGS, FROSTY_REFUGE_FLAGS } from "./pmdo-story-flags.js";

export type RescueStoryAdmission =
  | "allowed"
  | "unavailable"
  | "rescue-required"
  | "reunion-required"
  | "base-arrival-required"
  | "fugitive-required";

/** Old clients persisted only the final reunion flag. Do not replay new
 * mandatory scenes for that historic cohort. Ordered reunion participants
 * must complete the ordered arrival before their first public admission.
 */
export function rescueBaseArrivalPending(flags: ReadonlySet<string>): boolean {
  return flags.has(RESCUE_STORY_REUNION_FLAG) &&
    (flags.has(RESCUE_REUNION_STEP_FLAGS[0]) || flags.has(RESCUE_REUNION_STEP_FLAGS[1])) &&
    !RESCUE_BASE_ARRIVAL_STEP_FLAGS.every(flag => flags.has(flag));
}

export type FugitiveStoryStatus = "inactive" | "active" | "unavailable";

/** Persisted departure acknowledgements identify enrolled fugitives.
 * Clear of Mt Freeze Peak is the provisional end of exile until the
 * authenticated innocence scene is authored.
 */
export function isFugitiveCheckpoint(checkpoint: number | null | undefined): boolean {
  return typeof checkpoint === "number" && Number.isSafeInteger(checkpoint) &&
    checkpoint >= 8 && checkpoint < 15;
}
export function fugitiveStoryStatus(checkpoint: number | null | undefined,
  flags: ReadonlySet<string> | null | undefined): FugitiveStoryStatus {
  if (!isFugitiveCheckpoint(checkpoint)) return "inactive";
  if (!flags) return "unavailable";
  return FUGITIVE_DEPARTURE_FLAGS.every(flag => flags.has(flag)) ? "active" : "inactive";
}

/** Pure policy for authenticated shared-ground admission.
 * Missing persisted flags cannot authorize a first-time visitor.
 * Veterans retain the established compatibility rule after checkpoint 1.
 * This policy neither grants flags nor executes native scene evidence.
 */
export function rescueStoryAdmission(
  checkpoint: number | null,
  persistedFlags: ReadonlySet<string> | null = null,
): RescueStoryAdmission {
  if (checkpoint === null || !Number.isSafeInteger(checkpoint) ||
      checkpoint < 0 || checkpoint > DUNGEON_STAGES.length) return "unavailable";
  if (checkpoint === 0) return "rescue-required";
  const fugitive = fugitiveStoryStatus(checkpoint, persistedFlags);
  if (fugitive === "unavailable") return "unavailable";
  if (fugitive === "active") return "fugitive-required";
  if (checkpoint === 1 && !persistedFlags?.has(RESCUE_STORY_REUNION_FLAG))
    return "reunion-required";
  if (checkpoint === 1 && persistedFlags && rescueBaseArrivalPending(persistedFlags))
    return "base-arrival-required";
  return "allowed";
}

/** Only the next story mission requires new scenes. Replays and later
 * chapters never regress an existing character's progression. */
export function requiresExpeditionStoryFlags(stageId: string, checkpoint: number): boolean {
  return (checkpoint === 1 && stageId === "thunderwave-cave") ||
    (checkpoint === 2 && stageId === "mt-steel") ||
    (checkpoint === 3 && stageId === "sinister-woods") ||
    (checkpoint === 4 && stageId === "silent-chasm") ||
    (checkpoint === 5 && stageId === "mt-thunder") ||
    (checkpoint === 7 && stageId === "great-canyon") ||
    (checkpoint === 8 && stageId === "lapis-cave") ||
    (checkpoint === 9 && stageId === "mt-blaze") ||
    (checkpoint === 11 && stageId === "frosty-forest") ||
    (checkpoint === 13 && stageId === "mt-freeze");
}

export type ExpeditionStoryAdmission = "allowed" | "stage-locked" | "unavailable" |
  "reunion-required" | "base-arrival-required" | "magnemite-briefing-required" |
  "magnemite-return-required" | "diglett-briefing-required" | "diglett-assist-required" | "diglett-return-required" | "metapod-briefing-required" | "meanies-rivalry-required" | "metapod-return-required" | "jumpluff-briefing-required" | "shiftry-departure-required" | "jumpluff-return-required" | "shiftry-return-required" | "xatu-briefing-required" | "xatu-return-required" | "ninetales-legend-required" | "gengar-accusation-required" | "fugitive-departure-required" | "lapis-refuge-required" | "blaze-refuge-required" | "frosty-refuge-required";

export function expeditionStoryAdmission(stageId: string, clearedIds: Iterable<string>,
  flags: ReadonlySet<string> | null): ExpeditionStoryAdmission {
  const cleared = new Set(clearedIds);
  if (!canEnterDungeonStage(stageId, cleared)) return "stage-locked";
  const checkpoint = dungeonStoryCheckpoint(cleared);
  if (!requiresExpeditionStoryFlags(stageId, checkpoint)) return "allowed";
  if (!flags) return "unavailable";
  if (checkpoint === 1) {
    const ground = rescueStoryAdmission(checkpoint, flags);
    if (ground === "reunion-required" || ground === "base-arrival-required") return ground;
  }
  if (checkpoint === 9) {
    if (fugitiveStoryStatus(checkpoint, flags) !== "active") return "allowed";
    return LAPIS_REFUGE_FLAGS.every(flag => flags.has(flag)) ? "allowed" : "lapis-refuge-required";
  }
  if (checkpoint === 11) {
    if (fugitiveStoryStatus(checkpoint, flags) !== "active") return "allowed";
    return BLAZE_REFUGE_FLAGS.every(flag => flags.has(flag)) ? "allowed" : "blaze-refuge-required";
  }
  if (checkpoint === 13) {
    if (fugitiveStoryStatus(checkpoint, flags) !== "active") return "allowed";
    return FROSTY_REFUGE_FLAGS.every(flag => flags.has(flag)) ? "allowed" : "frosty-refuge-required";
  }
  // The ordered Base Camp arrival identifies the cohort receiving the new
  // scenes. Legacy characters lacking it keep their existing progression.
  if (!RESCUE_BASE_ARRIVAL_STEP_FLAGS.every(flag => flags.has(flag))) return "allowed";
  if (checkpoint === 8) {
    if (!xatuChapterEligible(flags)) return "allowed";
    if (!XATU_RETURN_FLAGS.every(flag => flags.has(flag))) return "xatu-return-required";
    if (!NINETALES_LEGEND_FLAGS.every(flag => flags.has(flag))) return "ninetales-legend-required";
    if (!GENGAR_ACCUSATION_FLAGS.every(flag => flags.has(flag))) return "gengar-accusation-required";
    if (!FUGITIVE_DEPARTURE_FLAGS.every(flag => flags.has(flag))) return "fugitive-departure-required";
    return "allowed";
  }
  if (checkpoint === 7) {
    if (!shiftryChapterEligible(flags)) return "allowed";
    if (!SHIFTRY_RETURN_FLAGS.every(flag => flags.has(flag))) return "shiftry-return-required";
    return XATU_BRIEFING_FLAGS.every(flag => flags.has(flag)) ? "allowed" : "xatu-briefing-required";
  }
  if (checkpoint === 5) {
    if (!jumpluffChapterEligible(flags) || !JUMPLUFF_BRIEFING_FLAGS.every(flag => flags.has(flag)) ||
        !SHIFTRY_DEPARTURE_FLAGS.every(flag => flags.has(flag))) return "allowed";
    return JUMPLUFF_RETURN_FLAGS.every(flag => flags.has(flag)) ? "allowed" : "jumpluff-return-required";
  }
  if (checkpoint === 4) {
    if (!metapodChapterEligible(flags) || !METAPOD_BRIEFING_FLAGS.every(flag => flags.has(flag)) ||
        !MEANIES_RIVALRY_FLAGS.every(flag => flags.has(flag))) return "allowed";
    if (!METAPOD_RETURN_FLAGS.every(flag => flags.has(flag))) return "metapod-return-required";
    if (!JUMPLUFF_BRIEFING_FLAGS.every(flag => flags.has(flag))) return "jumpluff-briefing-required";
    return SHIFTRY_DEPARTURE_FLAGS.every(flag => flags.has(flag)) ? "allowed" : "shiftry-departure-required";
  }
  if (checkpoint === 3) {
    if (!DIGLETT_BRIEFING_FLAGS.every(flag => flags.has(flag))) return "allowed";
    if (!DIGLETT_ASSIST_FLAGS.every(flag => flags.has(flag))) return "diglett-assist-required";
    if (!DIGLETT_RETURN_FLAGS.every(flag => flags.has(flag))) return "diglett-return-required";
    if (!metapodChapterEligible(flags)) return "allowed";
    if (!METAPOD_BRIEFING_FLAGS.every(flag => flags.has(flag))) return "metapod-briefing-required";
    return MEANIES_RIVALRY_FLAGS.every(flag => flags.has(flag)) ? "allowed" : "meanies-rivalry-required";
  }
  const required = checkpoint === 1 ? MAGNEMITE_BRIEFING_FLAGS : MAGNEMITE_RETURN_FLAGS;
  if (!required.every(flag => flags.has(flag)))
    return checkpoint === 1 ? "magnemite-briefing-required" : "magnemite-return-required";
  if (checkpoint === 2 && !DIGLETT_BRIEFING_FLAGS.every(flag => flags.has(flag))) return "diglett-briefing-required";
  return "allowed";
}
