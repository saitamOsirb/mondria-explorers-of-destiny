import { PokemonTypeId } from "./type-system.js";
import { statusProtectedByAbility } from "./pokerogue-status-immunity-rules.js";

export type MajorStatus =
  | "none"
  | "burn"
  | "paralysis"
  | "poison"
  | "toxic"
  | "sleep"
  | "freeze";

export interface MajorStatusState {
  kind: MajorStatus;
  sleepTurns: number;
  toxicTurns: number;
  /** Rule provenance persists with the ailment until it is cured. */
  statusRulesProfile?: "fire-red";
}

export interface StatusPokemonView {
  readonly maxHp: number;
  /** Current HP is optional for status-gate-only consumers. */
  readonly currentHp?: number;
  readonly types: readonly PokemonTypeId[];
  readonly ability: string | null;
  /** Authoritative field weather when resolving a status move. */
  readonly weather?: string;
  /** A distinct Pokémon actually inflicted the status (Flower Veil condition). */
  readonly fromOtherPokemon?: boolean;
  /** Active attacker Corrosion permits Poison/Steel targets to be poisoned. */
  readonly corrosion?: boolean;
  /** FixedAttackEffect("Uproar") blocks Sleep in the recovered Java. */
  readonly uproarActive?: boolean;
  /** Opt-in source rules; defaults to Mondria modern immunities. */
  readonly statusRulesProfile?: "fire-red";
}

export interface StatusTickResult {
  readonly hpDelta: number;
  readonly message:
    | "burn"
    | "poison"
    | "poison-heal"
    | null;
}

export interface StatusRandom {
  readonly nextInt: (maxExclusive: number) => number;
  readonly nextDouble: () => number;
}

export function createEmptyMajorStatus(): MajorStatusState {
  return {
    kind: "none",
    sleepTurns: 0,
    toxicTurns: 0,
  };
}

/** Clear the ailment and its attached historical rule provenance together. */
export function clearMajorStatusState(state: MajorStatusState): void {
  state.kind = "none";
  state.sleepTurns = 0;
  state.toxicTurns = 0;
  delete state.statusRulesProfile;
}

function abilityEquals(value: string | null, expected: string): boolean {
  return value?.toLowerCase() === expected.toLowerCase();
}

function hasType(view: StatusPokemonView, type: PokemonTypeId): boolean {
  return view.types.includes(type);
}

export function canApplyMajorStatus(
  status: MajorStatus,
  target: StatusPokemonView,
): boolean {
  if (status === "none") return true;
  // Source-pinned ConditionalUserFieldStatusEffectImmunityAbAttr:
  // Grass holder protection requires an actual distinct Pokemon source.
  // Environmental poison, burn or self-status is not a hostile source.
  if (target.fromOtherPokemon === true &&
      hasType(target, PokemonTypeId.Grass) &&
      abilityEquals(target.ability, "Flower Veil")) return false;

  // Central source registry: no false PostSummon cures for Comatose,
  // Purifying Salt or Leaf Guard. Caller supplies effective ability/weather.
  if (statusProtectedByAbility(status, target.ability, target.weather)) return false;
  switch (status) {
    case "burn":
      return !hasType(target, PokemonTypeId.Fire);
    case "paralysis":
      // PokéRogue Pokemon.canSetStatus: Electric typing prevents paralysis
      // independently of Limber, and ignores ability suppression/breakers.
      return target.statusRulesProfile === "fire-red" ||
        !hasType(target, PokemonTypeId.Electric);
    case "poison":
    case "toxic":
      return target.corrosion === true ||
        (!hasType(target, PokemonTypeId.Poison) &&
         !hasType(target, PokemonTypeId.Steel));
    case "sleep":
      return true;
    case "freeze":
      // Source blocks natural freezing under SUNNY/HARSH_SUN, unless a
      // deliberate field-ignoring source supplies different conditions.
      return !hasType(target, PokemonTypeId.Ice) &&
        target.weather !== "sun";
  }
}

export function applyMajorStatus(
  state: MajorStatusState,
  status: MajorStatus,
  target: StatusPokemonView,
  random: StatusRandom,
): boolean {
  if (state.kind !== "none" || status === "none") return false;
  if (!canApplyMajorStatus(status, target)) return false;

  state.kind = status;
  if (target.statusRulesProfile === "fire-red") {
    state.statusRulesProfile = "fire-red";
  } else {
    delete state.statusRulesProfile;
  }
  state.toxicTurns = status === "toxic" ? 1 : 0;

  if (status === "sleep") {
    // Pinned Pokemon.doSetStatus: 1/3 chance of two ticks, 2/3 of
    // three. Early Bird reduces this initial counter by one.
    let turns = random.nextInt(3) === 0 ? 2 : 3;
    if (abilityEquals(target.ability, "Early Bird")) {
      // Pinned ReduceStatusEffectDurationAbAttr subtracts one turn,
      // rather than halving the initial duration (older approximation).
      turns = Math.max(1, turns - 1);
    }
    state.sleepTurns = turns;
  } else {
    state.sleepTurns = 0;
  }

  return true;
}

export function getStatusAttackMultiplier(
  state: MajorStatusState,
  target: StatusPokemonView,
): number {
  if (state.kind !== "burn" || abilityEquals(target.ability, "Guts")) return 1;
  return 0.5;
}

export function getStatusSpeedMultiplier(
  state: MajorStatusState,
  target: StatusPokemonView,
): number {
  if (state.kind !== "paralysis" || abilityEquals(target.ability, "Quick Feet")) return 1;
  // In Gen III paralysis quartered Speed; modern Mondria keeps halving it.
  return state.statusRulesProfile === "fire-red" ? 0.25 : 0.5;
}

/** Returns true when the Pokemon may continue with the selected move. */
export function canActThroughMajorStatus(
  state: MajorStatusState,
  random: StatusRandom,
): boolean {
  switch (state.kind) {
    case "paralysis":
      return random.nextDouble() >= 0.25;
    case "freeze":
      if (random.nextDouble() < 0.2) {
        clearMajorStatusState(state);
        return true;
      }
      return false;
    case "sleep":
      state.sleepTurns -= 1;
      if (state.sleepTurns <= 0) {
        clearMajorStatusState(state);
        return true;
      }
      return false;
    default:
      return true;
  }
}

export function tickMajorStatus(
  state: MajorStatusState,
  target: StatusPokemonView,
): StatusTickResult {
  if (state.kind === "burn") {
    if (abilityEquals(target.ability, "Magic Guard")) return { hpDelta: 0, message: null };
    const fraction = abilityEquals(target.ability, "Heatproof") ? 32 : 16;
    const damage = Math.max(1, Math.trunc(target.maxHp / fraction));
    return { hpDelta: -damage, message: "burn" };
  }

  if (state.kind === "poison" || state.kind === "toxic") {
    // Source: Status.incrementTurn runs BEFORE the ability's damage block.
    // Toxic continues escalating under Poison Heal/Magic Guard and recovers
    // its accumulated counter when an ability is suppressed or replaced.
    const toxicTurn = state.kind === "toxic" ? Math.max(1, state.toxicTurns) : 0;
    if (state.kind === "toxic") state.toxicTurns = toxicTurn + 1;
    if (abilityEquals(target.ability, "Magic Guard")) return { hpDelta: 0, message: null };
    if (abilityEquals(target.ability, "Poison Heal")) {
      // PostTurnStatusHealAbAttr cannot heal a Pokémon already at full HP.
      if (target.currentHp !== undefined && target.currentHp >= target.maxHp)
        return { hpDelta: 0, message: null };
      return {
        hpDelta: Math.max(1, Math.trunc(target.maxHp / 8)),
        message: "poison-heal",
      };
    }

    if (state.kind === "toxic") {
      const damage = Math.max(1, Math.trunc(target.maxHp * toxicTurn / 16));
      return { hpDelta: -damage, message: "poison" };
    }

    return {
      hpDelta: -Math.max(1, Math.trunc(target.maxHp / 8)),
      message: "poison",
    };
  }

  return { hpDelta: 0, message: null };
}

export function resetToxicOnSwitch(state: MajorStatusState): void {
  if (state.kind === "toxic") state.toxicTurns = 1;
}
