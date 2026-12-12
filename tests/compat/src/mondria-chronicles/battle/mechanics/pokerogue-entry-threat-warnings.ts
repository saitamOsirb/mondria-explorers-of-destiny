import type { BattleMoveDefinition, BattlePokemonState } from "../battle-types.js";
import { getCombinedTypeEffectiveness, PokemonTypeId } from "./type-system.js";

/** Source: pagefaultgames/pokerogue@b2c7c4d771d29efbf1f4f907db266946ca7fbc16
 * init-abilities.ts:2241-2267 (Anticipation) and
 * ab-attrs.ts:3730-3808 (Forewarn ranking and randomized ties).
 * Adapts the opponent's visible battle moveset. Source Hidden Power type
 * exceptions and full ability-aware effectiveness are still parity gaps.
 */
export interface EntryThreatWarning {
  readonly ability: "Anticipation" | "Forewarn";
  readonly detail: string;
}

function isAttack(move: BattleMoveDefinition): boolean {
  return move.oneHitKnockout === true || move.damaging === true || move.attack === true ||
    (move.attack !== false && (move.power ?? 0) > 0);
}

export function forewarnEstimatedPower(move: BattleMoveDefinition): number {
  if (!isAttack(move) && move.counterMode === undefined) return 1;
  if (move.oneHitKnockout === true) return 150;
  if (move.counterMode !== undefined) return 120;
  if (move.power === -1) return 80;
  return move.power ?? 0;
}

export function hasAnticipationThreat(
  opponent: BattlePokemonState,
  defender: BattlePokemonState,
): boolean {
  const targetTypes = defender.mechanics?.types;
  if (!targetTypes || targetTypes.length === 0) return false;
  return opponent.moves.some(slot => {
    const move = slot?.definition;
    if (!move || !isAttack(move)) return false;
    if (move.oneHitKnockout === true) return true;
    if (move.typeId === undefined ||
        move.typeId < PokemonTypeId.Normal || move.typeId > PokemonTypeId.Fairy) return false;
    return getCombinedTypeEffectiveness(
      move.typeId as PokemonTypeId, targetTypes as readonly PokemonTypeId[],
    ) >= 2;
  });
}

export function entryThreatWarning(
  effectiveAbility: string | null | undefined,
  pokemon: BattlePokemonState,
  opponent: BattlePokemonState,
  drawRandom: () => number,
): EntryThreatWarning | null {
  if (!effectiveAbility || pokemon.fainted || pokemon.hp <= 0 ||
      opponent.fainted || opponent.hp <= 0) return null;
  const ability = effectiveAbility.trim().toLowerCase();
  if (ability === "anticipation") {
    return hasAnticipationThreat(opponent, pokemon)
      ? { ability: "Anticipation", detail: "dangerous-move" } : null;
  }
  if (ability !== "forewarn") return null;
  let max = Number.NEGATIVE_INFINITY;
  const eligible: string[] = [];
  for (const slot of opponent.moves) {
    if (!slot) continue;
    const score = forewarnEstimatedPower(slot.definition);
    if (score < max) continue;
    if (score > max) { max = score; eligible.length = 0; }
    eligible.push(slot.definition.name);
  }
  if (eligible.length === 0) return null;
  const roll = drawRandom();
  const index = Math.min(eligible.length - 1, Math.max(0,
    Math.floor((Number.isFinite(roll) ? roll : 0) * eligible.length)));
  return { ability: "Forewarn", detail: eligible[index]! };
}
