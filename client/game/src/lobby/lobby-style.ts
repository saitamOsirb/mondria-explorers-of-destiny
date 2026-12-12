/**
 * Mystery Dungeon rescue lobby skin entrypoint.
 * Layout and decoration are isolated from the tactical dungeon stylesheet.
 * Ordering is intentional: base -> missions -> roster -> responsive -> base art -> expedition art.
 */
import { DUNGEON_LOBBY_SHELL_STYLE } from "./lobby-shell-style.js";
import { DUNGEON_LOBBY_MISSIONS_STYLE } from "./lobby-missions-style.js";
import { DUNGEON_LOBBY_ROSTER_STYLE } from "./lobby-roster-style.js";
import { DUNGEON_LOBBY_RESPONSIVE_STYLE } from "./lobby-responsive-style.js";
import { DUNGEON_LOBBY_ASSET_STYLE } from "./lobby-assets-style.js";

import { DUNGEON_LOBBY_EXPEDITION_STYLE } from "./lobby-expedition-style.js";

export const DUNGEON_LOBBY_STYLE = [
  DUNGEON_LOBBY_SHELL_STYLE,
  DUNGEON_LOBBY_MISSIONS_STYLE,
  DUNGEON_LOBBY_ROSTER_STYLE,
  DUNGEON_LOBBY_RESPONSIVE_STYLE,
  DUNGEON_LOBBY_ASSET_STYLE,
  DUNGEON_LOBBY_EXPEDITION_STYLE,
].join("\n");
