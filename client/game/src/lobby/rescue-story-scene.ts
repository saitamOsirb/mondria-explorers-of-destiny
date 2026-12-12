import { currentRescueStoryChapter, previousRescueStoryChapter,
  rescueStoryCompleted } from "./rescue-story-sequence.js";

/** Read-only ground dialogue: only a server-confirmed checkpoint can select a scene.
 * Running a scene is never equivalent to clearing a dungeon or claiming a reward.
 */
export interface RescueStoryScene {
  readonly id: string;
  readonly speaker: string;
  readonly speciesId: number | null;
  readonly lines: readonly string[];
  readonly epilogue: boolean;
}

export function rescueStoryScene(checkpoint: number): RescueStoryScene | null {
  if (!Number.isSafeInteger(checkpoint) || checkpoint < 0 || checkpoint > 19) return null;
  const previous = previousRescueStoryChapter(checkpoint);
  if (rescueStoryCompleted(checkpoint)) {
    return previous ? {
      id: "rescue-epilogue", speaker: previous.speakerName,
      speciesId: previous.speakerSpeciesId, epilogue: true,
      lines: [previous.conclusionEs,
        "La amenaza ha pasado. El equipo puede regresar a la plaza y seguir ayudando a quienes lo necesitan."],
    } : null;
  }
  const current = currentRescueStoryChapter(checkpoint);
  if (!current) return null;
  return {
    id: "rescue-" + current.id, speaker: current.speakerName,
    speciesId: current.speakerSpeciesId, epilogue: false,
    lines: [
      ...(previous ? ["Antes de partir: " + previous.conclusionEs] : []),
      current.introductionEs,
      current.objectiveEs,
    ],
  };
}

/** Safe, bounded line progression. No network calls or side effects. */
export function rescueStorySceneLine(scene: RescueStoryScene, index: number): string | null {
  return Number.isSafeInteger(index) && index >= 0 ? scene.lines[index] ?? null : null;
}
