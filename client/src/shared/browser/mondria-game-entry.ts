export const MONDRIA_GAMES = ["chronicles", "explorers", "arena"] as const;
export type MondriaGame = typeof MONDRIA_GAMES[number];
export const GAME_TITLES: Readonly<Record<MondriaGame,string>> = {
  chronicles:"Mondria Chronicles", explorers:"Mondria: Explorers of Destiny", arena:"Mondria Battle Arena",
};
export function parseGame(value: unknown): MondriaGame | null {
  return typeof value === "string" && (MONDRIA_GAMES as readonly string[]).includes(value) ? value as MondriaGame : null;
}
export function requestedGame(url: URL, buildDefault?: string): MondriaGame {
  return parseGame(url.searchParams.get("game")) ?? parseGame(buildDefault) ?? "chronicles";
}
/** A launch intent is never a credential. Only a server-authenticated, hydrated
 * character may consume it. Do not replay a mode opening on every packet. */
export class ModeLaunchIntent {
  private pending: MondriaGame | null;
  constructor(game: MondriaGame) { this.pending=game==="chronicles"?null:game; }
  request(game: MondriaGame): void { this.pending=game==="chronicles"?null:game; }
  get target(): MondriaGame | null { return this.pending; }
  consumeIfReady(authenticated: boolean, playerId: number | null, worldPlayerId: number | null, hasPlayerEntity: boolean): MondriaGame | null {
    return this.launchIfReady(authenticated,playerId,worldPlayerId,hasPlayerEntity,()=>true);
  }
  /** Commit the destination only after the presentation actually opens.
   * A failed or throwing launcher must not silently default to Chronicles. */
  launchIfReady(authenticated:boolean,playerId:number|null,worldPlayerId:number|null,hasPlayerEntity:boolean,open:(game:MondriaGame)=>boolean):MondriaGame|null {
    if(!authenticated || playerId===null || worldPlayerId!==playerId || !hasPlayerEntity || this.pending===null)return null;
    const game=this.pending;
    if(!open(game))return null;
    this.pending=null;return game;
  }
}
export function gameEntryUrl(current: URL, game: MondriaGame): URL {
  const url=new URL(current.href);
  url.searchParams.set("game",game);
  return url;
}
