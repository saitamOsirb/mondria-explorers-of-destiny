import type { PoolClient } from "pg";
import { ensurePokemonIndividualId } from "../../world/pokemon-individual-id.js";

interface PokemonWithIdentity { individualId?: string }
interface ProgressOwnerRow {
  readonly pokemon_individual_id: string;
  readonly owner_player_id: string | number;
}

/**
 * Conservative transfer rule until the game defines how Dungeon EXP moves:
 * once progression exists, its Pokémon must remain owned by that trainer.
 *
 * Called INSIDE the same PostgreSQL transaction as the world party/PC rewrite,
 * after the players row has been locked by the caller's UPDATE. Ordinary
 * party<->PC moves preserve the immutable UUID and therefore remain valid.
 */
export async function assertDungeonSnapshotOwnership(
  client: Pick<PoolClient, "query">,
  playerId: number,
  party: readonly (PokemonWithIdentity | null)[],
  pc: readonly (PokemonWithIdentity | null)[],
): Promise<void> {
  if (!Number.isSafeInteger(playerId) || playerId < 1)
    throw new RangeError("invalid-dungeon-owner");
  const ids = [...party.slice(0, 6), ...pc].filter((item): item is PokemonWithIdentity =>
    item !== null && item !== undefined).map(item => ensurePokemonIndividualId(item).toLowerCase());
  const unique = new Set(ids);
  if (unique.size !== ids.length)
    throw new Error("dungeon-snapshot-duplicate-individual-id");

  // Both directions are checked: losing one progressed individual, or receiving
  // one whose dungeon progress still belongs to a different trainer.
  const result = await client.query<ProgressOwnerRow>(
    `SELECT pokemon_individual_id::text AS pokemon_individual_id,
            owner_player_id
       FROM dungeon_pokemon_progress
      WHERE owner_player_id = $1
         OR pokemon_individual_id = ANY($2::uuid[])
      FOR SHARE`,
    [playerId, ids],
  );
  for (const row of result.rows) {
    const listed = unique.has(row.pokemon_individual_id);
    const ownsProgress = Number(row.owner_player_id) === playerId;
    if (listed !== ownsProgress)
      throw new Error("dungeon-pokemon-ownership-transfer-blocked");
  }
}
