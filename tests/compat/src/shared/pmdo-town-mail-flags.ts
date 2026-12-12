import { DUNGEON_STAGES } from "./dungeon-stages-catalog.js";

/** Stable, serializable mail-id to story-flag mapping shared at the WS boundary. */
export const PMDO_TOWN_MAIL_FLAGS: ReadonlyMap<string, string> =
  new Map(DUNGEON_STAGES.map(stage =>
    [`campaign-${stage.id}`, `mail.${stage.id.replaceAll("-", "_")}`] as const));
