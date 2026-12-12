const ACCURACY_MULTIPLIERS = [
  3, 8/3, 7/3, 2, 5/3, 4/3, 1, 0.75, 0.6, 0.5, 3/7, 3/8, 1/3,
] as const;

const STAT_MULTIPLIERS = [
  4, 3.5, 3, 2.5, 2, 1.5, 1, 2/3, 0.5, 0.4, 1/3, 2/7, 0.25,
] as const;

/**
 * Legacy stages use index 6 as neutral. Positive Pokemon stages therefore
 * move the backing index to the left, negative stages to the right.
 */
export function clampStatStage(stage: number): number {
  if (!Number.isFinite(stage)) return 0;
  return Math.max(-6, Math.min(6, Math.trunc(stage)));
}

export function getStatStageMultiplier(stage: number): number {
  return STAT_MULTIPLIERS[6 - clampStatStage(stage)]!;
}

export function getAccuracyStageMultiplier(stage: number): number {
  return ACCURACY_MULTIPLIERS[6 - clampStatStage(stage)]!;
}
