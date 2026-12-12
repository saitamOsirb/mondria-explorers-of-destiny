/** Cosmetic rarity. Variant zero is the historical/default shiny palette. */
export type ShinyVariant = 0 | 1 | 2;

/** Missing legacy data and non-shiny Pokémon always resolve to zero. */
export function canonicalShinyVariant(shiny: boolean, variant: unknown): ShinyVariant {
  return shiny && (variant === 1 || variant === 2) ? variant : 0;
}

/** Preserve legacy object shapes when no special palette was generated. */
export function shinyVariantFields(shiny: boolean, variant: unknown): { readonly shinyVariant?: ShinyVariant } {
  const value = canonicalShinyVariant(shiny, variant);
  return value === 0 ? {} : { shinyVariant: value };
}


/** Shared authoritative rarity roll for wild and eligible acquisition paths. */
export const DEFAULT_SHINY_ODDS = 1024;
export type ShinyRandomInt = (maxExclusive: number) => number;
export function rollShinyVariant(randomInt: ShinyRandomInt): ShinyVariant {
  const roll = randomInt(10);
  return roll < 6 ? 0 : roll < 9 ? 1 : 2;
}
export function rollShiny(randomInt: ShinyRandomInt, odds = DEFAULT_SHINY_ODDS): boolean {
  if (!Number.isSafeInteger(odds) || odds < 1) throw new RangeError("Invalid shiny odds");
  return randomInt(odds) === 0;
}
export function rollShinyIdentity(randomInt: ShinyRandomInt, odds = DEFAULT_SHINY_ODDS):
  { readonly shiny: boolean; readonly shinyVariant: ShinyVariant } {
  const shiny = rollShiny(randomInt, odds);
  return { shiny, shinyVariant: shiny ? rollShinyVariant(randomInt) : 0 };
}

export interface AcquisitionShinyRoll {
  readonly randomInt: ShinyRandomInt;
  readonly odds?: number;
}
/** Explicit server opt-in, verified region, and original Kanto catalogue only.
 * No RNG is consumed for protected, unknown or other-regional acquisitions. */
export function rollKantoAcquisitionShiny(region: unknown, speciesId: number, policy?: AcquisitionShinyRoll):
  { readonly shiny: boolean; readonly shinyVariant?: ShinyVariant } {
  if (region !== "kanto" || !Number.isSafeInteger(speciesId) || speciesId < 1 || speciesId > 151 || !policy)
    return { shiny: false };
  const identity = rollShinyIdentity(policy.randomInt, policy.odds);
  return { shiny: identity.shiny, ...shinyVariantFields(identity.shiny, identity.shinyVariant) };
}
