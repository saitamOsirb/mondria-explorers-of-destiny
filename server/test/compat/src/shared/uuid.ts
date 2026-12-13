/**
 * Pure wire-format contract for UUID identifiers shared by both Mondria games.
 * Does not create identities or grant ownership; each backend authenticates and
 * authorizes the identifier independently.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validMondriaUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/** Backward compatible name for the Chronicles validator. */
export const validPokemonIndividualId = validMondriaUuid;
