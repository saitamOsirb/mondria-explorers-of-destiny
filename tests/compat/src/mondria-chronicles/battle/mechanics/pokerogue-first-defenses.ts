/**
 * Verified source attributes for the eight first-wave defensive/accuracy
 * abilities (PokéRogue pagefaultgames/pokerogue,
 * b2c7c4d771d29efbf1f4f907db266946ca7fbc16;
 * src/data/abilities/init-abilities.ts).
 *
 * A pure lookup; only the actual live battle adapter can establish that
 * a holder's ability is effective. This never grants a passive, mutates
 * stats, consumes RNG or synthesizes an Ability Bar event.
 */
export type FirstWaveStatGuard =
  | "clear-body"
  | "white-smoke"
  | "hyper-cutter"
  | "big-pecks"
  | "full-metal-body";

type ProtectedStat = "all" | "attack" | "defense";
interface GuardRule {
  readonly protects: ProtectedStat;
  /** .ignorable() in original AbBuilder */
  readonly ignorable: boolean;
  readonly cue: FirstWaveStatGuard;
}
const PROTECT_STAT: Readonly<Record<string, GuardRule>> = {
  "clear body": { protects: "all", ignorable: true, cue: "clear-body" },
  "white smoke": { protects: "all", ignorable: true, cue: "white-smoke" },
  "hyper cutter": { protects: "attack", ignorable: true, cue: "hyper-cutter" },
  "big pecks": { protects: "defense", ignorable: true, cue: "big-pecks" },
  // Full Metal Body has NO .ignorable() modifier in this pinned source.
  "full metal body": { protects: "all", ignorable: false, cue: "full-metal-body" },
};

const CRITICAL_SHIELDS = new Set(["battle armor", "shell armor"]);
const MOLD_BREAKER_FAMILY = new Set(["mold breaker", "teravolt", "turboblaze"]);
const normalize = (value: string | null | undefined): string =>
  value?.trim().toLowerCase() ?? "";

/**
 * Call ONLY for an actual opponent-inflicted negative stage change.
 * Self-inflicted drops, Contrary-inverted increases and null/suppressed
 * abilities must already have been handled by the caller.
 */
export function firstWaveStatDropGuard(
  activeAbility: string | null | undefined,
  stat: string,
  ignoreIgnorableDefenses: boolean,
): FirstWaveStatGuard | null {
  const rule = PROTECT_STAT[normalize(activeAbility)];
  if (!rule || (rule.ignorable && ignoreIgnorableDefenses)) return null;
  return rule.protects === "all" || rule.protects === stat ? rule.cue : null;
}

/**
 * Source-pinned BlockCritAbAttr for Battle Armor and Shell Armor.
 * Both are ignorable, unlike unconditional critical immunity and Lucky Chant.
 */
export function firstWaveBlocksCritical(
  attackerAbility: string | null | undefined,
  defenderAbility: string | null | undefined,
  opposingBattlers = true,
): boolean {
  return opposingBattlers &&
    CRITICAL_SHIELDS.has(normalize(defenderAbility)) &&
    !MOLD_BREAKER_FAMILY.has(normalize(attackerAbility));
}

/** Compound Eyes StatMultiplierAbAttr: ACC x1.3, stackable with other
 * independent accuracy/item effects; the separate movegen AI attr is
 * not an additional battle hit-chance multiplier.
 */
export function firstWaveAccuracyMultiplier(
  activeAbility: string | null | undefined,
): number {
  return normalize(activeAbility) === "compound eyes" ? 1.3 : 1;
}
