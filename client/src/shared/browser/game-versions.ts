import versions from "./game-versions.json" with { type: "json" };
import type { MondriaGame } from "./mondria-game-entry.js";

/** Player-facing release versions, independent of transport and package revisions. */
export const GAME_VERSIONS: Readonly<Record<MondriaGame, string>> = Object.freeze(versions);

export function gameVersion(game: MondriaGame): string {
  return GAME_VERSIONS[game];
}
