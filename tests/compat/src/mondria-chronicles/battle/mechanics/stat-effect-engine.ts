import type {
  BattlePokemonMechanicsState,
  BattleSideFieldState,
} from "../battle-types.js";
import { clampStatStage } from "./stat-stage.js";
import { PokemonTypeId } from "./type-system.js";
import { firstWaveStatDropGuard } from "./pokerogue-first-defenses.js";
import { ensureVolatileState } from "./volatile-status-engine.js";

export type BattleStatName =
  | "attack"
  | "defense"
  | "specialAttack"
  | "specialDefense"
  | "speed"
  | "accuracy"
  | "evasion";

export interface StatChangeResult {
  readonly changedStages: number;
  readonly blockedBy:
    | "clear-body"
    | "white-smoke"
    | "mist"
    | "hyper-cutter"
    | "big-pecks"
    | "full-metal-body"
    | "flower-veil"
    | "keen-eye"
    | "illuminate"
    | "minds-eye"
    | null;
}

function abilityEquals(
  value: string | null | undefined,
  expected: string,
): boolean {
  return value?.toLowerCase() === expected.toLowerCase();
}

function readStage(
  mechanics: BattlePokemonMechanicsState,
  stat: BattleStatName,
): number {
  switch (stat) {
    case "attack": return mechanics.attackStage;
    case "defense": return mechanics.defenseStage;
    case "specialAttack": return mechanics.specialAttackStage;
    case "specialDefense": return mechanics.specialDefenseStage;
    case "speed": return mechanics.speedStage;
    case "accuracy": return mechanics.accuracyStage;
    case "evasion": return mechanics.evasionStage;
  }
}

function writeStage(
  mechanics: BattlePokemonMechanicsState,
  stat: BattleStatName,
  value: number,
): void {
  switch (stat) {
    case "attack": mechanics.attackStage = value; break;
    case "defense": mechanics.defenseStage = value; break;
    case "specialAttack": mechanics.specialAttackStage = value; break;
    case "specialDefense": mechanics.specialDefenseStage = value; break;
    case "speed": mechanics.speedStage = value; break;
    case "accuracy": mechanics.accuracyStage = value; break;
    case "evasion": mechanics.evasionStage = value; break;
  }
}

export function applyStatChange(
  mechanics: BattlePokemonMechanicsState,
  stat: BattleStatName,
  stages: number,
  selfInduced: boolean,
  side?: BattleSideFieldState,
  /** Mold Breaker/Teravolt/Turboblaze skip ignorable stat guards only. */
  ignoreDefensiveAbility = false,
  /** Caller-provided field-effective ability (including Neutralizing Gas). */
  fieldAbility?: string | null,
): StatChangeResult {
  const requestedDelta = Math.trunc(stages);
  if (requestedDelta === 0) {
    return {
      changedStages: 0,
      blockedBy: null,
    };
  }

  // PokéRogue StatStageChangeMultiplierAbAttr: Contrary reverses the
  // requested change; Simple doubles it BEFORE the ordinary -6/+6 cap.
  // Both attrs are ignorable by Mold Breaker/Teravolt/Turboblaze on a
  // hostile target. Gastro Acid suppresses the attrs altogether.
  const activeAbility = fieldAbility === undefined
    ? (mechanics.volatile?.gastroAcid === true ? null : mechanics.ability)
    : fieldAbility;
  const guardingAbility = ignoreDefensiveAbility ? null : activeAbility;
  const delta = abilityEquals(guardingAbility, "Contrary")
    ? -requestedDelta
    : abilityEquals(guardingAbility, "Simple")
      ? requestedDelta * 2
      : requestedDelta;
  // Full Metal Body is non-ignorable: check its pinned ProtectStat attr
  // independently of the Mold Breaker guard used for other abilities.
  const pinnedGuard = delta < 0 && !selfInduced
    ? firstWaveStatDropGuard(activeAbility, stat, ignoreDefensiveAbility)
    : null;
  if (pinnedGuard === "full-metal-body") {
    return { changedStages: 0, blockedBy: pinnedGuard };
  }
  // Reactive Defiant/Competitive themselves are not ignorable.
  if (delta < 0 && !selfInduced) {
    // Singles holder protection: allied Grass-type support is a separate
    // partner-context rule, not inferred from the target's own ability.
    if (abilityEquals(guardingAbility, "Flower Veil") &&
        mechanics.types.includes(PokemonTypeId.Grass)) {
      return { changedStages: 0, blockedBy: "flower-veil" };
    }
    if (pinnedGuard === "clear-body" || pinnedGuard === "white-smoke") {
      return { changedStages: 0, blockedBy: pinnedGuard };
    }
    if ((side?.mistTurns ?? 0) > 0) {
      return { changedStages: 0, blockedBy: "mist" };
    }
    // Hyper Cutter only covers Attack; Big Pecks only Defense. The
    // source registry handles both ignorable attribute guards.
    if (pinnedGuard === "hyper-cutter" || pinnedGuard === "big-pecks") {
      return { changedStages: 0, blockedBy: pinnedGuard };
    }
    if (stat === "accuracy" && (
      abilityEquals(guardingAbility, "Mind's Eye") ||
      abilityEquals(guardingAbility, "Minds Eye")
    )) {
      return { changedStages: 0, blockedBy: "minds-eye" };
    }
    if (stat === "accuracy" && abilityEquals(guardingAbility, "Illuminate")) {
      return { changedStages: 0, blockedBy: "illuminate" };
    }
    if (
      stat === "accuracy" &&
      abilityEquals(guardingAbility, "Keen Eye")
    ) {
      return { changedStages: 0, blockedBy: "keen-eye" };
    }
  }

  const before = readStage(mechanics, stat);
  const after = clampStatStage(before + delta);
  writeStage(mechanics, stat, after);

  // Trigger once for each effective opponent-caused stat drop.
  if (after < before && !selfInduced) {
    if (abilityEquals(activeAbility, "Defiant")) {
      applyStatChange(mechanics, "attack", 2, true);
    } else if (abilityEquals(activeAbility, "Competitive")) {
      applyStatChange(mechanics, "specialAttack", 2, true);
    }
  }

  if (after !== before && delta > 0) {
    const volatile =
      ensureVolatileState(
        mechanics,
      );
    volatile.positiveStatEffectInstances += 1;
    volatile.positiveStatEffectInstancesByStat[
      stat
    ] += 1;
  }

  return {
    changedStages: after - before,
    blockedBy: null,
  };
}

export function resetStatStages(
  mechanics: BattlePokemonMechanicsState,
): void {
  mechanics.attackStage = 0;
  mechanics.defenseStage = 0;
  mechanics.specialAttackStage = 0;
  mechanics.specialDefenseStage = 0;
  mechanics.speedStage = 0;
  mechanics.accuracyStage = 0;
  mechanics.evasionStage = 0;
  const volatile =
    ensureVolatileState(
      mechanics,
    );
  volatile.positiveStatEffectInstances = 0;
  volatile.positiveStatEffectInstancesByStat = {
    attack: 0,
    defense: 0,
    specialAttack: 0,
    specialDefense: 0,
    speed: 0,
    accuracy: 0,
    evasion: 0,
  };
}
