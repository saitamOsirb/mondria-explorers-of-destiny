import { DUNGEON_STAGES } from "./dungeon-stages-catalog.js";
import { RESCUE_PROLOGUE_FLAGS, RESCUE_REUNION_STEP_FLAGS, RESCUE_STORY_REUNION_FLAG, RESCUE_BASE_ARRIVAL_STEP_FLAGS, MAGNEMITE_BRIEFING_FLAGS, MAGNEMITE_RETURN_FLAGS, DIGLETT_BRIEFING_FLAGS, DIGLETT_ASSIST_FLAGS, DIGLETT_RETURN_FLAGS, METAPOD_BRIEFING_FLAGS, MEANIES_RIVALRY_FLAGS, METAPOD_RETURN_FLAGS, metapodChapterEligible, JUMPLUFF_BRIEFING_FLAGS, SHIFTRY_DEPARTURE_FLAGS, JUMPLUFF_RETURN_FLAGS, jumpluffChapterEligible, SHIFTRY_RETURN_FLAGS, XATU_BRIEFING_FLAGS, shiftryChapterEligible, xatuChapterEligible, XATU_RETURN_FLAGS, NINETALES_LEGEND_FLAGS, GENGAR_ACCUSATION_FLAGS, FUGITIVE_DEPARTURE_FLAGS, LAPIS_REFUGE_FLAGS, BLAZE_REFUGE_FLAGS, FROSTY_REFUGE_FLAGS } from "./pmdo-story-flags.js";

export const RESCUE_CINEMATIC_ID = "caterpie-reunion" as const;
export const RESCUE_CINEMATIC_STEPS = [
  { place: "reunion", speaker: "caterpie", take: 0 },
  { place: "reunion", speaker: "butterfree", take: 1 },
  { place: "reunion", speaker: "guide", take: 2 },
] as const;
export const RESCUE_BASE_CINEMATIC_ID = "base-camp-arrival" as const;
export const RESCUE_BASE_CINEMATIC_STEPS = [
  { place: "camp", speaker: "guide", take: 0 },
  { place: "camp", speaker: "hero", take: 1 },
  { place: "camp", speaker: "pelipper", take: 2 },
] as const;
export const MAGNEMITE_BRIEFING_ID = "magnemite-briefing" as const;
export const MAGNEMITE_RETURN_ID = "magnemite-return" as const;
const MAGNEMITE_BRIEFING_SHOTS = [
  { place: "camp", speaker: "pelipper", take: 0 },
  { place: "camp", speaker: "guide", take: 1 },
  { place: "camp", speaker: "hero", take: 2 },
] as const;
const MAGNEMITE_RETURN_SHOTS = [
  { place: "camp", speaker: "magnemite", take: 0 },
  { place: "camp", speaker: "guide", take: 1 },
  { place: "camp", speaker: "hero", take: 2 },
] as const;
export const DIGLETT_BRIEFING_ID = "diglett-briefing" as const;
export const DIGLETT_ASSIST_ID = "diglett-assist" as const;
export const DIGLETT_RETURN_ID = "diglett-return" as const;
const DIGLETT_BRIEFING_SHOTS = [
  { place: "camp", speaker: "dugtrio", take: 0 },
  { place: "camp", speaker: "guide", take: 1 },
  { place: "camp", speaker: "hero", take: 2 },
] as const;
const DIGLETT_ASSIST_SHOTS = [
  { place: "camp", speaker: "magnemite", take: 0 },
  { place: "camp", speaker: "diglett", take: 1 },
  { place: "camp", speaker: "guide", take: 2 },
] as const;
const DIGLETT_RETURN_SHOTS = [
  { place: "camp", speaker: "dugtrio", take: 0 },
  { place: "camp", speaker: "diglett", take: 1 },
  { place: "camp", speaker: "hero", take: 2 },
] as const;
export const METAPOD_BRIEFING_ID = "metapod-briefing" as const;
export const MEANIES_RIVALRY_ID = "meanies-rivalry" as const;
export const METAPOD_RETURN_ID = "metapod-return" as const;
const METAPOD_BRIEFING_SHOTS = [
  { place: "camp", speaker: "caterpie", take: 0 },
  { place: "camp", speaker: "guide", take: 1 },
  { place: "camp", speaker: "hero", take: 2 },
] as const;
const MEANIES_RIVALRY_SHOTS = [
  { place: "camp", speaker: "gengar", take: 0 },
  { place: "camp", speaker: "ekans", take: 1 },
  { place: "camp", speaker: "medicham", take: 2 },
] as const;
const METAPOD_RETURN_SHOTS = [
  { place: "camp", speaker: "metapod", take: 0 },
  { place: "camp", speaker: "caterpie", take: 1 },
  { place: "camp", speaker: "guide", take: 2 },
] as const;
export const JUMPLUFF_BRIEFING_ID = "jumpluff-briefing" as const;
export const SHIFTRY_DEPARTURE_ID = "shiftry-departure" as const;
export const JUMPLUFF_RETURN_ID = "jumpluff-return" as const;
const JUMPLUFF_BRIEFING_SHOTS = [
  { place: "camp", speaker: "jumpluff", take: 0 },
  { place: "camp", speaker: "guide", take: 1 },
  { place: "camp", speaker: "hero", take: 2 },
] as const;
const SHIFTRY_DEPARTURE_SHOTS = [
  { place: "camp", speaker: "shiftry", take: 0 },
  { place: "camp", speaker: "jumpluff", take: 1 },
  { place: "camp", speaker: "shiftry", take: 2 },
] as const;
const JUMPLUFF_RETURN_SHOTS = [
  { place: "camp", speaker: "jumpluff", take: 0 },
  { place: "camp", speaker: "guide", take: 1 },
  { place: "camp", speaker: "hero", take: 2 },
] as const;
export const SHIFTRY_RETURN_ID = "shiftry-return" as const;
export const XATU_BRIEFING_ID = "xatu-briefing" as const;
const SHIFTRY_RETURN_SHOTS = [
  { place: "camp", speaker: "shiftry", take: 0 },
  { place: "camp", speaker: "guide", take: 1 },
  { place: "camp", speaker: "alakazam", take: 2 },
] as const;
const XATU_BRIEFING_SHOTS = [
  { place: "camp", speaker: "alakazam", take: 0 },
  { place: "camp", speaker: "guide", take: 1 },
  { place: "camp", speaker: "hero", take: 2 },
] as const;
export const XATU_RETURN_ID = "xatu-return" as const;
const XATU_RETURN_SHOTS = [
  { place: "square", speaker: "guide", take: 0 },
  { place: "square", speaker: "hero", take: 1 },
  { place: "square", speaker: "whiscash", take: 2 },
] as const;
export const NINETALES_LEGEND_ID = "ninetales-legend" as const;
const NINETALES_LEGEND_SHOTS = [
  { place: "square", speaker: "whiscash", take: 0 },
  { place: "square", speaker: "whiscash", take: 1 },
  { place: "square", speaker: "guide", take: 2 },
] as const;
export const GENGAR_ACCUSATION_ID = "gengar-accusation" as const;
const GENGAR_ACCUSATION_SHOTS = [
  { place: "square", speaker: "gengar", take: 0 },
  { place: "square", speaker: "alakazam", take: 1 },
  { place: "square", speaker: "guide", take: 2 },
] as const;
export const FUGITIVE_DEPARTURE_ID = "fugitive-departure" as const;
const FUGITIVE_DEPARTURE_SHOTS = [
  { place: "camp", speaker: "guide", take: 0 },
  { place: "camp", speaker: "caterpie", take: 1 },
  { place: "camp", speaker: "hero", take: 2 },
] as const;
const XATU_CHAPTER_SCENES = [XATU_RETURN_ID, NINETALES_LEGEND_ID, GENGAR_ACCUSATION_ID, FUGITIVE_DEPARTURE_ID] as const;
export const LAPIS_REFUGE_ID = "lapis-refuge" as const;
const LAPIS_REFUGE_SHOTS = [
  { place: "refuge", speaker: "guide", take: 0 },
  { place: "refuge", speaker: "hero", take: 1 },
  { place: "refuge", speaker: "guide", take: 2 },
] as const;
export const BLAZE_REFUGE_ID = "blaze-refuge" as const;
const BLAZE_REFUGE_SHOTS = [
  { place: "volcano-refuge", speaker: "guide", take: 0 },
  { place: "volcano-refuge", speaker: "hero", take: 1 },
  { place: "volcano-refuge", speaker: "guide", take: 2 },
] as const;
export const FROSTY_REFUGE_ID = "frosty-refuge" as const;
const FROSTY_REFUGE_SHOTS = [
  { place: "snow-refuge", speaker: "guide", take: 0 },
  { place: "snow-refuge", speaker: "absol", take: 1 },
  { place: "snow-refuge", speaker: "absol", take: 2 },
] as const;
/** Each entry represents an entire authored opening beat, not a dungeon clear. */
export const RESCUE_PROLOGUE_ID = "awakening-prologue" as const;
const RESCUE_PROLOGUE_SHOTS = [
  { place: "river", speaker: "hero", take: 0 },
  { place: "river", speaker: "guide", take: 1 },
  { place: "forest", speaker: "hero", take: 2 },
  { place: "forest", speaker: "butterfree", take: 3 },
  { place: "trail", speaker: "guide", take: 4 },
] as const;
const SCENES = {
  [RESCUE_PROLOGUE_ID]: { shots: RESCUE_PROLOGUE_SHOTS, flags: RESCUE_PROLOGUE_FLAGS },
  [RESCUE_CINEMATIC_ID]: { shots: RESCUE_CINEMATIC_STEPS, flags: RESCUE_REUNION_STEP_FLAGS },
  [RESCUE_BASE_CINEMATIC_ID]: { shots: RESCUE_BASE_CINEMATIC_STEPS, flags: RESCUE_BASE_ARRIVAL_STEP_FLAGS },
  [MAGNEMITE_BRIEFING_ID]: { shots: MAGNEMITE_BRIEFING_SHOTS, flags: MAGNEMITE_BRIEFING_FLAGS },
  [MAGNEMITE_RETURN_ID]: { shots: MAGNEMITE_RETURN_SHOTS, flags: MAGNEMITE_RETURN_FLAGS },
  [DIGLETT_BRIEFING_ID]: { shots: DIGLETT_BRIEFING_SHOTS, flags: DIGLETT_BRIEFING_FLAGS },
  [DIGLETT_ASSIST_ID]: { shots: DIGLETT_ASSIST_SHOTS, flags: DIGLETT_ASSIST_FLAGS },
  [DIGLETT_RETURN_ID]: { shots: DIGLETT_RETURN_SHOTS, flags: DIGLETT_RETURN_FLAGS },
  [METAPOD_BRIEFING_ID]: { shots: METAPOD_BRIEFING_SHOTS, flags: METAPOD_BRIEFING_FLAGS },
  [MEANIES_RIVALRY_ID]: { shots: MEANIES_RIVALRY_SHOTS, flags: MEANIES_RIVALRY_FLAGS },
  [METAPOD_RETURN_ID]: { shots: METAPOD_RETURN_SHOTS, flags: METAPOD_RETURN_FLAGS },
  [JUMPLUFF_BRIEFING_ID]: { shots: JUMPLUFF_BRIEFING_SHOTS, flags: JUMPLUFF_BRIEFING_FLAGS },
  [SHIFTRY_DEPARTURE_ID]: { shots: SHIFTRY_DEPARTURE_SHOTS, flags: SHIFTRY_DEPARTURE_FLAGS },
  [JUMPLUFF_RETURN_ID]: { shots: JUMPLUFF_RETURN_SHOTS, flags: JUMPLUFF_RETURN_FLAGS },
  [SHIFTRY_RETURN_ID]: { shots: SHIFTRY_RETURN_SHOTS, flags: SHIFTRY_RETURN_FLAGS },
  [XATU_BRIEFING_ID]: { shots: XATU_BRIEFING_SHOTS, flags: XATU_BRIEFING_FLAGS },
  [XATU_RETURN_ID]: { shots: XATU_RETURN_SHOTS, flags: XATU_RETURN_FLAGS },
  [NINETALES_LEGEND_ID]: { shots: NINETALES_LEGEND_SHOTS, flags: NINETALES_LEGEND_FLAGS },
  [GENGAR_ACCUSATION_ID]: { shots: GENGAR_ACCUSATION_SHOTS, flags: GENGAR_ACCUSATION_FLAGS },
  [FUGITIVE_DEPARTURE_ID]: { shots: FUGITIVE_DEPARTURE_SHOTS, flags: FUGITIVE_DEPARTURE_FLAGS },
  [LAPIS_REFUGE_ID]: { shots: LAPIS_REFUGE_SHOTS, flags: LAPIS_REFUGE_FLAGS },
  [BLAZE_REFUGE_ID]: { shots: BLAZE_REFUGE_SHOTS, flags: BLAZE_REFUGE_FLAGS },
  [FROSTY_REFUGE_ID]: { shots: FROSTY_REFUGE_SHOTS, flags: FROSTY_REFUGE_FLAGS },
} as const;
export type RescueCinematicId = keyof typeof SCENES;
export function isRescueCinematicId(value: unknown): value is RescueCinematicId {
  return typeof value === "string" && Object.hasOwn(SCENES, value);
}
export function rescueCinematicStepCount(sceneId: RescueCinematicId): number {
  return SCENES[sceneId].shots.length;
}
export type RescueCinematicCommand =
  | { readonly action: "resume" }
  | { readonly action: "advance"; readonly expectedStep: number };

export interface RescueCinematicState {
  readonly sceneId: RescueCinematicId;
  /** Number of acknowledged shots; also the index of the next shot. */
  readonly step: number;
  readonly totalSteps: number;
  readonly completed: boolean;
  readonly shot: (typeof SCENES)[RescueCinematicId]["shots"][number] | null;
}

export interface RescueCinematicStore {
  getStoryUnlockedIndex(playerId: number): Promise<number>;
  getGroundStoryFlags(playerId: number): Promise<ReadonlySet<string>>;
  grantGroundStoryFlag(playerId: number, flag: string): Promise<boolean>;
}

export type RescueCinematicResult =
  | { readonly ok: true; readonly state: RescueCinematicState }
  | { readonly ok: false; readonly error: "STORY_LOCKED" | "UNAVAILABLE" | "STEP_CONFLICT"; readonly state?: RescueCinematicState };

export function rescueCinematicState(flags: ReadonlySet<string>,
  sceneId: RescueCinematicId = RESCUE_CINEMATIC_ID): RescueCinematicState {
  const scene = SCENES[sceneId];
  const totalSteps = scene.shots.length;
  let step = 0;
  // Preserve the historic one-shot completion only for the reunion.
  if (sceneId === RESCUE_CINEMATIC_ID && flags.has(RESCUE_STORY_REUNION_FLAG)) step = totalSteps;
  else {
    for (const flag of scene.flags) {
      if (!flags.has(flag)) break;
      step++;
    }
  }
  return { sceneId, step, totalSteps,
    completed: step === totalSteps, shot: scene.shots[step] ?? null };
}

/** Only the current chapter is automatically presented. Historic characters
 * without ordered base arrival are not forced to replay earlier scenes. */
export function pendingMagnemiteCinematic(checkpoint: number | undefined,
  flags: ReadonlySet<string>): typeof MAGNEMITE_BRIEFING_ID | typeof MAGNEMITE_RETURN_ID | null {
  if (!rescueCinematicState(flags, RESCUE_BASE_CINEMATIC_ID).completed ||
      !rescueCinematicState(flags).completed) return null;
  if (checkpoint === 1 && !rescueCinematicState(flags, MAGNEMITE_BRIEFING_ID).completed)
    return MAGNEMITE_BRIEFING_ID;
  if (checkpoint === 2 && !rescueCinematicState(flags, MAGNEMITE_RETURN_ID).completed)
    return MAGNEMITE_RETURN_ID;
  return null;
}

export type DiglettCinematicId = typeof DIGLETT_BRIEFING_ID | typeof DIGLETT_ASSIST_ID | typeof DIGLETT_RETURN_ID;

/** New chapter participants have completed the preceding ordered scene.
 * Already-cleared legacy runs are not forced into newly authored cutscenes. */
export function pendingDiglettCinematic(checkpoint: number | undefined,
  flags: ReadonlySet<string>): DiglettCinematicId | null {
  if (!rescueCinematicState(flags).completed ||
      !rescueCinematicState(flags, RESCUE_BASE_CINEMATIC_ID).completed ||
      !rescueCinematicState(flags, MAGNEMITE_RETURN_ID).completed) return null;
  if (checkpoint === 2 && !rescueCinematicState(flags, DIGLETT_BRIEFING_ID).completed)
    return DIGLETT_BRIEFING_ID;
  if (checkpoint === 3 && rescueCinematicState(flags, DIGLETT_BRIEFING_ID).completed) {
    if (!rescueCinematicState(flags, DIGLETT_ASSIST_ID).completed) return DIGLETT_ASSIST_ID;
    if (!rescueCinematicState(flags, DIGLETT_RETURN_ID).completed) return DIGLETT_RETURN_ID;
  }
  return null;
}

export type MetapodCinematicId = typeof METAPOD_BRIEFING_ID | typeof MEANIES_RIVALRY_ID | typeof METAPOD_RETURN_ID;

export function pendingMetapodCinematic(checkpoint: number | undefined,
  flags: ReadonlySet<string>): MetapodCinematicId | null {
  if (!metapodChapterEligible(flags)) return null;
  if (checkpoint === 3) {
    if (!rescueCinematicState(flags, METAPOD_BRIEFING_ID).completed) return METAPOD_BRIEFING_ID;
    if (!rescueCinematicState(flags, MEANIES_RIVALRY_ID).completed) return MEANIES_RIVALRY_ID;
  }
  if (checkpoint === 4 && rescueCinematicState(flags, METAPOD_BRIEFING_ID).completed &&
      rescueCinematicState(flags, MEANIES_RIVALRY_ID).completed &&
      !rescueCinematicState(flags, METAPOD_RETURN_ID).completed) return METAPOD_RETURN_ID;
  return null;
}

export type JumpluffCinematicId = typeof JUMPLUFF_BRIEFING_ID | typeof SHIFTRY_DEPARTURE_ID | typeof JUMPLUFF_RETURN_ID;

export function pendingJumpluffCinematic(checkpoint: number | undefined,
  flags: ReadonlySet<string>): JumpluffCinematicId | null {
  if (!jumpluffChapterEligible(flags)) return null;
  if (checkpoint === 4) {
    if (!rescueCinematicState(flags, JUMPLUFF_BRIEFING_ID).completed) return JUMPLUFF_BRIEFING_ID;
    if (!rescueCinematicState(flags, SHIFTRY_DEPARTURE_ID).completed) return SHIFTRY_DEPARTURE_ID;
  }
  if (checkpoint === 5 && rescueCinematicState(flags, JUMPLUFF_BRIEFING_ID).completed &&
      rescueCinematicState(flags, SHIFTRY_DEPARTURE_ID).completed &&
      !rescueCinematicState(flags, JUMPLUFF_RETURN_ID).completed) return JUMPLUFF_RETURN_ID;
  return null;
}

export type ShiftryCinematicId = typeof SHIFTRY_RETURN_ID | typeof XATU_BRIEFING_ID;
export function pendingShiftryCinematic(checkpoint: number | undefined,
  flags: ReadonlySet<string>): ShiftryCinematicId | null {
  if (checkpoint !== 7 || !shiftryChapterEligible(flags)) return null;
  if (!rescueCinematicState(flags, SHIFTRY_RETURN_ID).completed) return SHIFTRY_RETURN_ID;
  if (!rescueCinematicState(flags, XATU_BRIEFING_ID).completed) return XATU_BRIEFING_ID;
  return null;
}

export type XatuCinematicId = typeof XATU_CHAPTER_SCENES[number];
export function pendingXatuCinematic(checkpoint: number | undefined,
  flags: ReadonlySet<string>): XatuCinematicId | null {
  if (checkpoint !== 8 || !xatuChapterEligible(flags)) return null;
  return XATU_CHAPTER_SCENES.find(id => !rescueCinematicState(flags, id).completed) ?? null;
}

export function pendingLapisCinematic(checkpoint: number | undefined,
  flags: ReadonlySet<string>): typeof LAPIS_REFUGE_ID | null {
  return checkpoint === 9 && FUGITIVE_DEPARTURE_FLAGS.every(flag => flags.has(flag)) &&
    !rescueCinematicState(flags, LAPIS_REFUGE_ID).completed ? LAPIS_REFUGE_ID : null;
}

export function pendingBlazeCinematic(checkpoint: number | undefined,
  flags: ReadonlySet<string>): typeof BLAZE_REFUGE_ID | null {
  return checkpoint === 11 && FUGITIVE_DEPARTURE_FLAGS.every(flag => flags.has(flag)) &&
    !rescueCinematicState(flags, BLAZE_REFUGE_ID).completed ? BLAZE_REFUGE_ID : null;
}

export function pendingFrostyCinematic(checkpoint: number | undefined,
  flags: ReadonlySet<string>): typeof FROSTY_REFUGE_ID | null {
  return checkpoint === 13 && FUGITIVE_DEPARTURE_FLAGS.every(flag => flags.has(flag)) &&
    !rescueCinematicState(flags, FROSTY_REFUGE_ID).completed ? FROSTY_REFUGE_ID : null;
}

/** Per-character, restart-safe, monotonic presentation state.
 * Caller supplies authenticated identity and holds the world-action fence.
 * No client actor IDs, flags, rewards or dungeon clears are accepted.
 * Null means the caller lost its session while awaiting persistence.
 */
export async function handleRescueCinematic(
  store: RescueCinematicStore, playerId: number, command: RescueCinematicCommand,
  active: () => boolean,
  sceneId: RescueCinematicId = RESCUE_CINEMATIC_ID,
): Promise<RescueCinematicResult | null> {
  if (!active()) return null;
  const checkpoint = await store.getStoryUnlockedIndex(playerId);
  if (!active()) return null;
  if (!Number.isSafeInteger(checkpoint) || checkpoint < 0 || checkpoint > DUNGEON_STAGES.length)
    return { ok: false, error: "UNAVAILABLE" };
  if (sceneId === RESCUE_PROLOGUE_ID ? checkpoint !== 0 : checkpoint === 0)
    return { ok: false, error: "STORY_LOCKED" };
  const flags = await store.getGroundStoryFlags(playerId);
  if (!active()) return null;
  if (sceneId === RESCUE_BASE_CINEMATIC_ID && !rescueCinematicState(flags).completed)
    return { ok: false, error: "STORY_LOCKED" };
  if (sceneId === MAGNEMITE_BRIEFING_ID || sceneId === MAGNEMITE_RETURN_ID) {
    if (!rescueCinematicState(flags).completed ||
        !rescueCinematicState(flags, RESCUE_BASE_CINEMATIC_ID).completed ||
        (sceneId === MAGNEMITE_RETURN_ID && checkpoint < 2))
      return { ok: false, error: "STORY_LOCKED" };
  }
  if (sceneId === DIGLETT_BRIEFING_ID || sceneId === DIGLETT_ASSIST_ID || sceneId === DIGLETT_RETURN_ID) {
    if (checkpoint < 2 || !rescueCinematicState(flags).completed ||
        !rescueCinematicState(flags, RESCUE_BASE_CINEMATIC_ID).completed ||
        !rescueCinematicState(flags, MAGNEMITE_RETURN_ID).completed ||
        (sceneId !== DIGLETT_BRIEFING_ID &&
          (checkpoint < 3 || !rescueCinematicState(flags, DIGLETT_BRIEFING_ID).completed)) ||
        (sceneId === DIGLETT_RETURN_ID && !rescueCinematicState(flags, DIGLETT_ASSIST_ID).completed))
      return { ok: false, error: "STORY_LOCKED" };
    // Do not enroll a veteran retroactively by requesting a new briefing after Mt. Steel.
    if (sceneId === DIGLETT_BRIEFING_ID && checkpoint > 2 &&
        !rescueCinematicState(flags, DIGLETT_BRIEFING_ID).completed)
      return { ok: false, error: "STORY_LOCKED" };
  }
  if (sceneId === METAPOD_BRIEFING_ID || sceneId === MEANIES_RIVALRY_ID || sceneId === METAPOD_RETURN_ID) {
    if (!metapodChapterEligible(flags) || checkpoint < 3 ||
        (sceneId !== METAPOD_BRIEFING_ID && !rescueCinematicState(flags, METAPOD_BRIEFING_ID).completed) ||
        (sceneId === METAPOD_RETURN_ID &&
          (checkpoint < 4 || !rescueCinematicState(flags, MEANIES_RIVALRY_ID).completed)) ||
        (sceneId !== METAPOD_RETURN_ID && checkpoint > 3 &&
          !rescueCinematicState(flags, sceneId).completed))
      return { ok: false, error: "STORY_LOCKED" };
  }
  if (sceneId === JUMPLUFF_BRIEFING_ID || sceneId === SHIFTRY_DEPARTURE_ID || sceneId === JUMPLUFF_RETURN_ID) {
    if (!jumpluffChapterEligible(flags) || checkpoint < 4 ||
        (sceneId !== JUMPLUFF_BRIEFING_ID && !rescueCinematicState(flags, JUMPLUFF_BRIEFING_ID).completed) ||
        (sceneId === JUMPLUFF_RETURN_ID &&
          (checkpoint < 5 || !rescueCinematicState(flags, SHIFTRY_DEPARTURE_ID).completed)) ||
        (sceneId !== JUMPLUFF_RETURN_ID && checkpoint > 4 && !rescueCinematicState(flags, sceneId).completed))
      return { ok: false, error: "STORY_LOCKED" };
  }
  if (sceneId === SHIFTRY_RETURN_ID || sceneId === XATU_BRIEFING_ID) {
    if (checkpoint < 7 || !shiftryChapterEligible(flags) ||
        (sceneId === XATU_BRIEFING_ID && !rescueCinematicState(flags, SHIFTRY_RETURN_ID).completed) ||
        (checkpoint > 7 && !rescueCinematicState(flags, sceneId).completed))
      return { ok: false, error: "STORY_LOCKED" };
  }
  const xatuSceneIndex = XATU_CHAPTER_SCENES.findIndex(id => id === sceneId);
  if (xatuSceneIndex !== -1 && (checkpoint < 8 || !xatuChapterEligible(flags) ||
      XATU_CHAPTER_SCENES.slice(0, xatuSceneIndex).some(id => !rescueCinematicState(flags, id).completed) ||
      (checkpoint > 8 && !rescueCinematicState(flags, sceneId).completed)))
    return { ok: false, error: "STORY_LOCKED" };
  if (sceneId === LAPIS_REFUGE_ID && (checkpoint < 9 ||
      !FUGITIVE_DEPARTURE_FLAGS.every(flag => flags.has(flag)) ||
      (checkpoint > 9 && !rescueCinematicState(flags, sceneId).completed)))
    return { ok: false, error: "STORY_LOCKED" };
  if (sceneId === BLAZE_REFUGE_ID && (checkpoint < 11 ||
      !FUGITIVE_DEPARTURE_FLAGS.every(flag => flags.has(flag)) ||
      (checkpoint > 11 && !rescueCinematicState(flags, sceneId).completed)))
    return { ok: false, error: "STORY_LOCKED" };
  if (sceneId === FROSTY_REFUGE_ID && (checkpoint < 13 ||
      !FUGITIVE_DEPARTURE_FLAGS.every(flag => flags.has(flag)) ||
      (checkpoint > 13 && !rescueCinematicState(flags, sceneId).completed)))
    return { ok: false, error: "STORY_LOCKED" };
  const state = rescueCinematicState(flags, sceneId);
  if (command.action === "resume") return { ok: true, state };
  const expected = command.expectedStep;
  if (!Number.isSafeInteger(expected) || expected < 0 || expected >= state.totalSteps ||
      expected > state.step)
    return { ok: false, error: "STEP_CONFLICT", state };
  // Retransmissions return the persisted state without consuming another shot.
  if (expected < state.step) return { ok: true, state };
  const flag = SCENES[sceneId].flags[expected];
  if (!flag || !active()) return null;
  await store.grantGroundStoryFlag(playerId, flag);
  if (!active()) return null;
  const persisted = await store.getGroundStoryFlags(playerId);
  if (!active()) return null;
  const updated = rescueCinematicState(persisted, sceneId);
  if (!persisted.has(flag) || updated.step <= expected)
    return { ok: false, error: "UNAVAILABLE" };
  return { ok: true, state: updated };
}
