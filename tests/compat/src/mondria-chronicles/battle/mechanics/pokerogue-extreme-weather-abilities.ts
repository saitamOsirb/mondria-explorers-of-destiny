import type { BattleFieldMechanicsState, BattlePokemonState, BattleState } from "../battle-types.js";
import { getTypeMultiplier, PokemonTypeId } from "./type-system.js";

/**
 * PokéRogue pinned b2c7c4d771d29efbf1f4f907db266946ca7fbc16,
 * init-abilities.ts:1292-1325. Extreme weather is a persistent field
 * source, NOT five turns of Rain/Sun; move-specific rules are separate.
 */
export type ExtremeWeather = NonNullable<BattleFieldMechanicsState["extremeWeather"]>;
const SOURCE_ABILITIES: Readonly<Record<string, ExtremeWeather>> = {
  "primordial sea": "heavy-rain",
  "desolate land": "harsh-sun",
  "delta stream": "strong-winds",
};
export function setExtremeWeatherOnEntry(
  field: BattleFieldMechanicsState | undefined,
  ability: string | null | undefined,
  pokemonId: number,
): ExtremeWeather | null {
  const kind = SOURCE_ABILITIES[ability?.trim().toLowerCase() ?? ""];
  if (!field || !kind) return null;
  if (field.extremeWeather === kind && field.extremeWeatherSourcePokemonId === pokemonId)
    return null;
  field.extremeWeather = kind;
  field.extremeWeatherSourcePokemonId = pokemonId;
  field.weather = kind === "heavy-rain" ? "rain" : kind === "harsh-sun" ? "sun" : "normal";
  field.weatherTurns = 0;
  return kind;
}
export function clearExtremeWeatherOnHolderExit(
  field: BattleFieldMechanicsState | undefined,
  pokemonId: number,
): boolean {
  if (!field?.extremeWeather || field.extremeWeatherSourcePokemonId !== pokemonId)
    return false;
  delete field.extremeWeather;
  field.extremeWeatherSourcePokemonId = null;
  field.weather = "normal";
  field.weatherTurns = 0;
  return true;
}
/** Field resolver must be supplied by caller to avoid an ability-event import cycle. */
export function effectiveExtremeWeather(
  state: BattleState,
  resolveAbility: (state: BattleState, holder: BattlePokemonState) => string | null,
): ExtremeWeather | null {
  const field = state.field;
  if (!field?.extremeWeather) return null;
  let sourceActive = false;
  for (const party of state.parties) {
    const holder = party.pokemon[party.activeIndex];
    if (!holder || holder.fainted || holder.hp <= 0) continue;
    const ability = resolveAbility(state, holder)?.trim().toLowerCase() ?? "";
    if (ability === "air lock" || ability === "cloud nine") return null;
    if (holder.id === field.extremeWeatherSourcePokemonId &&
        SOURCE_ABILITIES[ability] === field.extremeWeather) sourceActive = true;
  }
  return sourceActive ? field.extremeWeather : null;
}
export function extremeWeatherBlocksMove(
  weather: ExtremeWeather | null, moveType: PokemonTypeId, damaging: boolean,
): boolean {
  return damaging && (
    (weather === "heavy-rain" && moveType === PokemonTypeId.Fire) ||
    (weather === "harsh-sun" && moveType === PokemonTypeId.Water)
  );
}
export function strongWindsEffectiveness(
  weather: ExtremeWeather | null, moveType: PokemonTypeId,
  defenderTypes: readonly PokemonTypeId[], effectiveness: number,
): number {
  if (weather !== "strong-winds" || effectiveness === 0 ||
      !defenderTypes.includes(PokemonTypeId.Flying)) return effectiveness;
  const flyingFactor = getTypeMultiplier(moveType, PokemonTypeId.Flying);
  return flyingFactor > 1 ? effectiveness / flyingFactor : effectiveness;
}
