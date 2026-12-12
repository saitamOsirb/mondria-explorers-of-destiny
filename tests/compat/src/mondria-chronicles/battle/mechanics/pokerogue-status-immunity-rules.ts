import type { MajorStatus } from "./status-engine.js";

/** PokéRogue@b2c7c4d771d29efbf1f4f907db266946ca7fbc16
 * src/data/abilities/init-abilities.ts.
 *
 * The source distinguishes StatusEffectImmunityAbAttr (prevent status),
 * PostSummonHealStatusAbAttr (cure on summon/gain),
 * UserFieldStatusEffectImmunityAbAttr (also allies), and
 * BattlerTagImmunityAbAttr(DROWSY). Do not infer a cure for Purifying Salt,
 * Leaf Guard or Comatose, which have no PostSummonHealStatusAbAttr.
 * This registry covers only abilities individually audited below.
 */
type RealStatus = Exclude<MajorStatus, "none">;

interface ImmunityRule {
  readonly immune: readonly RealStatus[] | "all";
  readonly summonCures?: readonly RealStatus[];
  readonly blocksDrowsy?: boolean;
  /** Leaf Guard's StatusEffectImmunityAbAttr is conditional on sunlight. */
  readonly sunOnly?: boolean;
  /** Mold Breaker cannot bypass Comatose's immunity. */
  readonly nonIgnorable?: boolean;
  /** Protects both the holder and its field in the pinned source. */
  readonly userField?: boolean;
}

const ALL_BURN: readonly RealStatus[] = ["burn"];
const ALL_SLEEP: readonly RealStatus[] = ["sleep"];
const ALL_POISON: readonly RealStatus[] = ["poison", "toxic"];
const STATUS_RULES: Readonly<Record<string, ImmunityRule>> = {
  "limber": {immune:["paralysis"],summonCures:["paralysis"]},
  "insomnia": {immune:ALL_SLEEP,summonCures:ALL_SLEEP,blocksDrowsy:true},
  "vital spirit": {immune:ALL_SLEEP,summonCures:ALL_SLEEP,blocksDrowsy:true},
  "immunity": {immune:ALL_POISON,summonCures:ALL_POISON},
  "magma armor": {immune:["freeze"],summonCures:["freeze"]},
  "water veil": {immune:ALL_BURN,summonCures:ALL_BURN},
  "water bubble": {immune:ALL_BURN,summonCures:ALL_BURN},
  "thermal exchange": {immune:ALL_BURN,summonCures:ALL_BURN},
  "pastel veil": {immune:ALL_POISON,summonCures:ALL_POISON,userField:true},
  "sweet veil": {immune:ALL_SLEEP,summonCures:ALL_SLEEP,blocksDrowsy:true,userField:true},
  "purifying salt": {immune:"all"},
  "leaf guard": {immune:"all",sunOnly:true},
  "comatose": {immune:"all",blocksDrowsy:true,nonIgnorable:true},
};

export function statusAbilityRule(ability: string | null | undefined): ImmunityRule | null {
  const key=ability?.trim().toLowerCase() ?? "";
  return STATUS_RULES[key] ?? null;
}

export function statusProtectedByAbility(
  status: MajorStatus,
  ability: string | null | undefined,
  weather?: string,
): boolean {
  if (status === "none") return false;
  const rule=statusAbilityRule(ability);
  return rule !== null && (!rule.sunOnly || weather === "sun") &&
    (rule.immune === "all" || rule.immune.includes(status));
}

/** Only explicit PokéRogue PostSummon... cure attrs, never immunity alone. */
export function curedStatusesOnAbilityGain(
  ability: string | null | undefined,
): readonly RealStatus[] {
  return statusAbilityRule(ability)?.summonCures ?? [];
}

export function abilityBlocksDrowsy(ability: string | null | undefined): boolean {
  return statusAbilityRule(ability)?.blocksDrowsy === true;
}

export function abilityStatusImmunityIgnoresBreaker(
  ability: string | null | undefined,
): boolean {
  return statusAbilityRule(ability)?.nonIgnorable === true;
}

export function providesUserFieldStatusProtection(
  ability: string | null | undefined,
  status: RealStatus,
): boolean {
  const rule=statusAbilityRule(ability);
  return rule?.userField === true &&
    (rule.immune === "all" || rule.immune.includes(status));
}
