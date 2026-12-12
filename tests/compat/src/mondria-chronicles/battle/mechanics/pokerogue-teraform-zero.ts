import type { BattleFieldMechanicsState } from "../battle-types.js";

/** Teraform Zero: PostSummonWeatherChangeAbAttr(NONE) and
 * PostSummonTerrainChangeAbAttr(NONE) at PokéRogue@b2c7c4d771d29efbf1f4f907db266946ca7fbc16.
 * The caller supplies field-effective ability (Neutralizing Gas included).
 * Do not report an ability event if the field did not change.
 */
export interface TeraformZeroClearedField {
  readonly weather: boolean;
  readonly terrain: boolean;
}

export function clearFieldOnTeraformZeroEntry(
  field: BattleFieldMechanicsState | undefined,
  effectiveAbility: string | null | undefined,
): TeraformZeroClearedField | null {
  if (!field || effectiveAbility?.trim().toLowerCase() !== "teraform zero") return null;
  const weather = field.extremeWeather !== undefined ||
    (field.weather !== "normal" && field.weatherTurns > 0);
  const terrain = field.terrain !== undefined && field.terrain !== "none" &&
    (field.terrainTurns ?? 0) > 0;
  if (!weather && !terrain) return null;
  if (weather) {
    field.weather = "normal";
    field.weatherTurns = 0;
    delete field.extremeWeather;
    field.extremeWeatherSourcePokemonId = null;
  }
  if (terrain) {
    field.terrain = "none";
    field.terrainTurns = 0;
  }
  return { weather, terrain };
}
