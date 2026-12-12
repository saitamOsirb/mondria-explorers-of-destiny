import { randomUUID } from "node:crypto";
import { validPokemonIndividualId } from "../../shared/uuid.js";

export { validPokemonIndividualId } from "../../shared/uuid.js";

/**
 * Immutable identity of a captured Pokémon across party, PC, daycare and trades.
 * This identifier is never inferred from species, trainer, slot or game level.
 * It is server-assigned and must not be accepted from unauthenticated packets.
 */

export function newPokemonIndividualId(): string {
  return randomUUID();
}

/**
 * Repairs old in-memory captures once, at the server-owned persistence edge.
 * A malformed supplied ID is rejected, not silently reassigned.
 * Mutating only this optional identity prevents a subsequent snapshot from
 * generating a different identifier for the same live Pokémon.
 */
export function ensurePokemonIndividualId<T extends { readonly individualId?: string }>(
  pokemon: T,
): string {
  if (pokemon.individualId !== undefined) {
    if (!validPokemonIndividualId(pokemon.individualId)) {
      throw new Error("invalid-pokemon-individual-id");
    }
    return pokemon.individualId;
  }
  const id = newPokemonIndividualId();
  Object.assign(pokemon, { individualId: id });
  return id;
}
