import type { BattleMajorStatusKind, BattlePokemonState } from "../battle-types.js";

import { curedStatusesOnAbilityGain } from "./pokerogue-status-immunity-rules.js";

/** Source-pinned PostSummon cure attrs. Pastel Veil/Sweet Veil extend the
 * same cure to active allies only through the isolated doubles field.
 */

export interface ConfirmedEntryCure {
  readonly ability: string;
  readonly condition: Exclude<BattleMajorStatusKind, "none">;
}
export function applyMajorStatusEntryCure(
  pokemon: BattlePokemonState,
  activeAbility: string | null,
): ConfirmedEntryCure | null {
  const mechanics = pokemon.mechanics;
  if (!mechanics || pokemon.fainted || pokemon.hp <= 0) return null;
  const ability = activeAbility;
  if (!ability) return null;
  const allowed = curedStatusesOnAbilityGain(ability);
  if (mechanics.status.kind === "none" ||
      !allowed.includes(mechanics.status.kind)) return null;
  const condition = mechanics.status.kind;
  mechanics.status.kind = "none";
  mechanics.status.sleepTurns = 0;
  mechanics.status.toxicTurns = 0;
  return { ability, condition };
}
