/** Real PostSummonMessageAbAttr abilities at pinned
 * pagefaultgames/pokerogue@b2c7c4d771d29efbf1f4f907db266946ca7fbc16.
 * A switch-in banner is NOT a claim that the bearer changed a stat stage.
 * Suppressed/fainted abilities are excluded by the switch-in event caller.
 */
const ANNOUNCED: ReadonlySet<string> = new Set([
  "pressure",
  "mold breaker", "teravolt", "turboblaze",
  // These have a source PostSummonUnnamedMessageAbAttr in addition to
  // SuppressWeatherEffectAbAttr; the passive suppressor never generates a
  // fabricated stat effect or weather-replacement animation.
  "cloud nine", "air lock",
  "tablets of ruin", "sword of ruin", "vessel of ruin", "beads of ruin",
  "as one (glastrier)", "as one (spectrier)",
]);
export function switchInAbilityAnnouncement(ability: string | null | undefined): string | null {
  const label = ability?.trim() ?? "";
  return ANNOUNCED.has(label.toLowerCase()) ? label : null;
}
