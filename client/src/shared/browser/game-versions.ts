import versions from "./game-versions.json" with { type: "json" };

/** Player-facing release versions, independent of transport and package revisions. */
export const GAME_VERSIONS: Readonly<Record<"explorers", string>> = Object.freeze(versions);

export function gameVersion(game: "explorers"): string {
  return GAME_VERSIONS[game];
}
