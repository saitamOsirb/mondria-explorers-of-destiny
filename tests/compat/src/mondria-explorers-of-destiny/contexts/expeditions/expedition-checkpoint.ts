import type { DungeonRun, DungeonStatus } from "./engine/types.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STATUSES: readonly DungeonStatus[] = ["active", "cleared", "fainted", "abandoned"];

/** Basic checkpoint identity and revision invariants before any SQL mutation. */
export function validateExplorersCheckpoint(run: DungeonRun): void {
  if (!run || typeof run !== "object" ||
      typeof run.runId !== "string" || !UUID.test(run.runId) ||
      !Number.isSafeInteger(run.revision) ||
      run.revision < 0 || run.revision > 1_999_999_999 ||
      !STATUSES.includes(run.status) ||
      typeof run.dungeonId !== "string" || run.dungeonId.length < 1 ||
      !Number.isSafeInteger(run.seed) || !Number.isSafeInteger(run.totalFloors) ||
      run.totalFloors < 1 || !run.hero ||
      typeof run.hero.individualId !== "string" ||
      !UUID.test(run.hero.individualId))
    throw new RangeError("invalid-explorers-run-checkpoint");
}
