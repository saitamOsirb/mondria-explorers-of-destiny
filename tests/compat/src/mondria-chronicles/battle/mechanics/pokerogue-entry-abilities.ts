import type { BattlePokemonState, BattleState } from "../battle-types.js";
import { applyStatChange, type BattleStatName } from "./stat-effect-engine.js";

/** PokéRogue pinned PostSummonStatStageChangeAbAttr definitions (Gen 8–9).
 * These are actual battle stage changes, not display-only banners.
 * The name mapping accepts canonical prose, enum-key and mask variants
 * without guessing a generic Embody Aspect form when no form is specified.
 */
const SELF_ENTRY_BOOSTS: Readonly<Record<string, { readonly stat: BattleStatName; readonly stages: number }>> = {
  "intrepid sword": { stat: "attack", stages: 1 },
  "dauntless shield": { stat: "defense", stages: 1 },
  "embody aspect teal": { stat: "speed", stages: 1 },
  "embody aspect wellspring": { stat: "specialDefense", stages: 1 },
  "embody aspect hearthflame": { stat: "attack", stages: 1 },
  "embody aspect cornerstone": { stat: "defense", stages: 1 },
};

export interface ConfirmedEntryStatEffect {
  /** Ability holder, not necessarily the Pokemon whose stages changed. */
  readonly ability: string;
  readonly stat: BattleStatName;
  readonly delta: number;
  readonly recipient: "source" | "target";
}

export interface ConfirmedEntryAbilityEffects {
  readonly statChanges: readonly ConfirmedEntryStatEffect[];
  /** The number of REAL reflect and light-screen instances cleared. */
  readonly screensRemoved: number;
  /** A real opposing Defiant/Competitive reaction triggered by the drop. */
  readonly opponentCounter?: {
    readonly ability: "Defiant" | "Competitive";
    readonly detail: string;
  };
}

function normalizedAbility(abilityName: string | null | undefined): string {
  return (abilityName ?? "")
    .trim().toLowerCase().replace(/[_-]/g, " ")
    .replace(/[()]/g, " ").replace(/\bmask\b/g, "")
    .replace(/\s+/g, " ").trim();
}

/** Called from the same entry hook used by Intimidate, Trace and Download.
 * All effects are resolved before the presentation journal is written.
 *
 * Screen Cleaner removes the implemented Light Screen and Reflect counters
 * from BOTH sides, mirroring upstream's arena-wide tag removal.
 * Aurora Veil is not modelled by this legacy singles field state and
 * must not be falsely reported as cleared.
 */
export function applyAdditionalSwitchInAbilities(
  state: BattleState,
  partyIndex: 0 | 1,
  pokemon: BattlePokemonState,
  opponent: BattlePokemonState,
  /** Effective opponent ability supplied by the entry event resolver. */
  opponentFieldAbility?: string | null,
  /** Effective holder ability; explicit null suppresses all entry effects. */
  pokemonFieldAbility?: string | null,
): ConfirmedEntryAbilityEffects {
  const noEffect: ConfirmedEntryAbilityEffects = { statChanges: [], screensRemoved: 0 };
  if (!pokemon.mechanics || pokemon.fainted || pokemon.hp <= 0 ||
      pokemon.mechanics.volatile?.gastroAcid === true ||
      pokemonFieldAbility === null) return noEffect;

  // Isolated legacy callers without a field resolver retain nominal fallback.
  // The production switch-in pipeline always supplies field-effective ability,
  // so opposing Neutralizing Gas never fires a nominal entry boost.
  const ability = normalizedAbility(pokemonFieldAbility === undefined
    ? pokemon.mechanics.ability : pokemonFieldAbility);
  const config = SELF_ENTRY_BOOSTS[ability];
  if (config) {
    const gained = applyStatChange(
      pokemon.mechanics, config.stat, config.stages, true,
      state.field?.sides[partyIndex],
    ).changedStages;
    return gained > 0
      ? { statChanges: [{ ability: pokemon.mechanics.ability ?? ability, stat: config.stat,
          delta: gained, recipient: "source" }], screensRemoved: 0 }
      : noEffect;
  }

  // Pinned Wind Rider PostSummonStatStageChangeOnArenaAbAttr:
  // this is a genuine Attack stage only when its OWN side has Tailwind
  // at the moment the Pokemon is summoned.
  if (ability === "wind rider" &&
      (state.field?.sides[partyIndex].tailwindTurns ?? 0) > 0) {
    const gained = applyStatChange(
      pokemon.mechanics, "attack", 1, true,
      state.field?.sides[partyIndex],
    ).changedStages;
    return gained > 0
      ? { statChanges: [{ ability: pokemon.mechanics.ability ?? "Wind Rider",
          stat: "attack", delta: gained, recipient: "source" }],
          screensRemoved: 0 }
      : noEffect;
  }

  if (ability === "supersweet syrup" && opponent.id !== pokemon.id &&
      opponent.mechanics && !opponent.fainted && opponent.hp > 0) {
    const opposingParty: 0 | 1 = partyIndex === 0 ? 1 : 0;
    const beforeAttack = opponent.mechanics.attackStage;
    const beforeSpAttack = opponent.mechanics.specialAttackStage;
    const opponentAbility = opponentFieldAbility === undefined
      ? (opponent.mechanics.volatile?.gastroAcid === true ? null : opponent.mechanics.ability)
      : opponentFieldAbility;
    const lowered = applyStatChange(
      opponent.mechanics, "evasion", -1, false,
      state.field?.sides[opposingParty], false, opponentAbility,
    ).changedStages;
    if (lowered >= 0) return noEffect;
    // applyStatChange implements real post-drop Defiant/Competitive.
    // Surface that mutation on the actual opponent, not the
    // Supersweet Syrup owner, through existing opponent reaction cues.
    const effectiveOpponentKey = opponentAbility?.trim().toLowerCase();
    const attackDelta = opponent.mechanics.attackStage - beforeAttack;
    const specialDelta = opponent.mechanics.specialAttackStage - beforeSpAttack;
    const opponentCounter = effectiveOpponentKey === "defiant" && attackDelta > 0
      ? { ability: "Defiant" as const, detail: `attack:+${attackDelta}` }
      : effectiveOpponentKey === "competitive" && specialDelta > 0
        ? { ability: "Competitive" as const, detail: `specialAttack:+${specialDelta}` }
        : undefined;
    return { statChanges: [{ ability: pokemon.mechanics.ability ?? "Supersweet Syrup",
        stat: "evasion", delta: lowered, recipient: "target" }],
      screensRemoved: 0, ...(opponentCounter ? { opponentCounter } : {}) };
  }

  if (ability === "screen cleaner" && state.field) {
    let removed = 0;
    for (const side of state.field.sides) {
      if (side.reflectTurns > 0) { side.reflectTurns = 0; removed++; }
      if (side.lightScreenTurns > 0) { side.lightScreenTurns = 0; removed++; }
    }
    return removed > 0 ? { statChanges: [], screensRemoved: removed } : noEffect;
  }
  return noEffect;
}
