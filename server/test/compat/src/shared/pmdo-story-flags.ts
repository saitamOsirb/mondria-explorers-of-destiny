import { PMDO_TOWN_MAIL_FLAGS } from "./pmdo-town-mail-flags.js";

/** Durable progression flag allowlist shared by Chronicles persistence and
 * Explorers' NPC projection. NPC positions and behavior stay in Explorers.
 */
export const PMDO_NPC_STORY_FLAGS: ReadonlySet<string> = new Set([
  "base.exposition", "base.ferry", "quest.unlucky", "quest.steel",
  "quest.steel.partner", "quest.catch", "hut.noctowl", "hut.sister",
  "hut.mother", "hut.father", "hut.brother", "hut.pet", "hut.grandma",
]);
/** One-time narrative presentation is stored with other authenticated
 * per-character flags; it never unlocks levels, items or expeditions.
 */
export const RESCUE_STORY_REUNION_FLAG = "rescue.caterpie.reunion" as const;
/** Ordered durable acknowledgments for the three authored reunion shots.
 * The existing reunion flag remains the final completion marker. */
export const RESCUE_REUNION_STEP_FLAGS = [
  "rescue.caterpie.reunion.step1",
  "rescue.caterpie.reunion.step2",
  RESCUE_STORY_REUNION_FLAG,
] as const;
export const RESCUE_BASE_ARRIVAL_STEP_FLAGS = [
  "rescue.base.arrival.step1",
  "rescue.base.arrival.step2",
  "rescue.base.arrival",
] as const;
export const MAGNEMITE_BRIEFING_FLAGS = [
  "rescue.magnemite.briefing.step1", "rescue.magnemite.briefing.step2",
  "rescue.magnemite.briefing",
] as const;
export const MAGNEMITE_RETURN_FLAGS = [
  "rescue.magnemite.return.step1", "rescue.magnemite.return.step2",
  "rescue.magnemite.return",
] as const;
export const DIGLETT_BRIEFING_FLAGS = [
  "rescue.diglett.briefing.step1", "rescue.diglett.briefing.step2",
  "rescue.diglett.briefing",
] as const;
export const DIGLETT_ASSIST_FLAGS = [
  "rescue.diglett.assist.step1", "rescue.diglett.assist.step2",
  "rescue.diglett.assist",
] as const;
export const DIGLETT_RETURN_FLAGS = [
  "rescue.diglett.return.step1", "rescue.diglett.return.step2",
  "rescue.diglett.return",
] as const;
export const METAPOD_BRIEFING_FLAGS = [
  "rescue.metapod.briefing.step1", "rescue.metapod.briefing.step2", "rescue.metapod.briefing",
] as const;
export const MEANIES_RIVALRY_FLAGS = [
  "rescue.meanies.rivalry.step1", "rescue.meanies.rivalry.step2", "rescue.meanies.rivalry",
] as const;
export const METAPOD_RETURN_FLAGS = [
  "rescue.metapod.return.step1", "rescue.metapod.return.step2", "rescue.metapod.return",
] as const;
/** Only characters who followed the ordered Diglett chapter join chapter four's new gates. */
export function metapodChapterEligible(flags: ReadonlySet<string>): boolean {
  return flags.has(RESCUE_STORY_REUNION_FLAG) &&
    [RESCUE_BASE_ARRIVAL_STEP_FLAGS, MAGNEMITE_RETURN_FLAGS, DIGLETT_BRIEFING_FLAGS,
      DIGLETT_ASSIST_FLAGS, DIGLETT_RETURN_FLAGS].every(steps => steps.every(flag => flags.has(flag)));
}
export const JUMPLUFF_BRIEFING_FLAGS = [
  "rescue.jumpluff.briefing.step1", "rescue.jumpluff.briefing.step2", "rescue.jumpluff.briefing",
] as const;
export const SHIFTRY_DEPARTURE_FLAGS = [
  "rescue.shiftry.departure.step1", "rescue.shiftry.departure.step2", "rescue.shiftry.departure",
] as const;
export const JUMPLUFF_RETURN_FLAGS = [
  "rescue.jumpluff.return.step1", "rescue.jumpluff.return.step2", "rescue.jumpluff.return",
] as const;
/** Historical clears without both chapter-four introductions are grandfathered. */
export function jumpluffChapterEligible(flags: ReadonlySet<string>): boolean {
  return metapodChapterEligible(flags) &&
    [METAPOD_BRIEFING_FLAGS, MEANIES_RIVALRY_FLAGS, METAPOD_RETURN_FLAGS]
      .every(steps => steps.every(flag => flags.has(flag)));
}
export const SHIFTRY_RETURN_FLAGS = [
  "rescue.shiftry.return.step1", "rescue.shiftry.return.step2", "rescue.shiftry.return",
] as const;
export const XATU_BRIEFING_FLAGS = [
  "rescue.xatu.briefing.step1", "rescue.xatu.briefing.step2", "rescue.xatu.briefing",
] as const;
/** Only the ordered Silent Chasm cohort receives the new mandatory homecoming. */
export function shiftryChapterEligible(flags: ReadonlySet<string>): boolean {
  return jumpluffChapterEligible(flags) &&
    [JUMPLUFF_BRIEFING_FLAGS, SHIFTRY_DEPARTURE_FLAGS, JUMPLUFF_RETURN_FLAGS]
      .every(steps => steps.every(flag => flags.has(flag)));
}
export const XATU_RETURN_FLAGS = ["rescue.xatu.return.step1", "rescue.xatu.return.step2", "rescue.xatu.return"] as const;
export const NINETALES_LEGEND_FLAGS = ["rescue.ninetales.legend.step1", "rescue.ninetales.legend.step2", "rescue.ninetales.legend"] as const;
export const GENGAR_ACCUSATION_FLAGS = ["rescue.gengar.accusation.step1", "rescue.gengar.accusation.step2", "rescue.gengar.accusation"] as const;
export const FUGITIVE_DEPARTURE_FLAGS = ["rescue.fugitive.departure.step1", "rescue.fugitive.departure.step2", "rescue.fugitive.departure"] as const;
/** Only the ordered Mt Thunder cohort receives the new fugitive prologue. */
export function xatuChapterEligible(flags: ReadonlySet<string>): boolean {
  return shiftryChapterEligible(flags) && [SHIFTRY_RETURN_FLAGS, XATU_BRIEFING_FLAGS]
    .every(steps => steps.every(flag => flags.has(flag)));
}
export const LAPIS_REFUGE_FLAGS = [
  "rescue.lapis.refuge.step1", "rescue.lapis.refuge.step2", "rescue.lapis.refuge",
] as const;
export const BLAZE_REFUGE_FLAGS = [
  "rescue.blaze.refuge.step1", "rescue.blaze.refuge.step2", "rescue.blaze.refuge",
] as const;
export const FROSTY_REFUGE_FLAGS = [
  "rescue.frosty.refuge.step1", "rescue.frosty.refuge.step2", "rescue.frosty.refuge",
] as const;
/** Ordered acknowledgements of the private, post-choice opening. */
export const RESCUE_PROLOGUE_FLAGS = [
  "rescue.prologue.arrival", "rescue.prologue.companion",
  "rescue.prologue.companion-story", "rescue.prologue.butterfree",
  "rescue.prologue.path",
] as const;
const VALID_STORY_FLAGS = new Set([
  ...RESCUE_PROLOGUE_FLAGS,
  ...PMDO_NPC_STORY_FLAGS, ...PMDO_TOWN_MAIL_FLAGS.values(),
  ...RESCUE_REUNION_STEP_FLAGS, ...RESCUE_BASE_ARRIVAL_STEP_FLAGS,
  ...MAGNEMITE_BRIEFING_FLAGS, ...MAGNEMITE_RETURN_FLAGS,
  ...DIGLETT_BRIEFING_FLAGS, ...DIGLETT_ASSIST_FLAGS, ...DIGLETT_RETURN_FLAGS,
  ...METAPOD_BRIEFING_FLAGS, ...MEANIES_RIVALRY_FLAGS, ...METAPOD_RETURN_FLAGS,
  ...JUMPLUFF_BRIEFING_FLAGS, ...SHIFTRY_DEPARTURE_FLAGS, ...JUMPLUFF_RETURN_FLAGS,
  ...SHIFTRY_RETURN_FLAGS, ...XATU_BRIEFING_FLAGS,
  ...XATU_RETURN_FLAGS, ...NINETALES_LEGEND_FLAGS, ...GENGAR_ACCUSATION_FLAGS, ...FUGITIVE_DEPARTURE_FLAGS, ...LAPIS_REFUGE_FLAGS, ...BLAZE_REFUGE_FLAGS, ...FROSTY_REFUGE_FLAGS,
]);
export function validPmdoStoryFlag(flag: string): boolean {
  return typeof flag === "string" && VALID_STORY_FLAGS.has(flag);
}
