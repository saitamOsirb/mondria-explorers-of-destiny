import type { BattleFieldMechanicsState } from "../battle-types.js";
import { applyPokerogueTerrain } from "./field-hazard-engine.js";

/** PostSummonTerrainChangeAbAttr in fixed PokéRogue beta
 * pagefaultgames/pokerogue@b2c7c4d771d29efbf1f4f907db266946ca7fbc16.
 * Only a real terrain transition may emit an ability animation.
 * The caller already guarantees a living, unsuppressed ability holder.
 */
export type EntryTerrain = "electric" | "grassy" | "misty" | "psychic";

const ENTRY_TERRAIN_ABILITIES: Readonly<Record<string, EntryTerrain>> = {
  "electric surge": "electric",
  "grassy surge": "grassy",
  "misty surge": "misty",
  "psychic surge": "psychic",
  "hadron engine": "electric",
};

export interface EntryTerrainChange {
  readonly ability: string;
  readonly terrain: EntryTerrain;
}

export function applyEntryTerrainAbility(
  field: BattleFieldMechanicsState | undefined,
  ability: string | null | undefined,
  heldItem: string | null | undefined,
): EntryTerrainChange | null {
  const name = ability?.trim() ?? "";
  const terrain = ENTRY_TERRAIN_ABILITIES[name.toLowerCase()];
  if (!field || !terrain) return null;
  if (field.terrain === terrain && (field.terrainTurns ?? 0) > 0) return null;
  applyPokerogueTerrain(field, terrain, heldItem);
  return { ability: name, terrain };
}
