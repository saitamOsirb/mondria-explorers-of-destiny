import { DUNGEON_STAGE_PREVIEWS } from "./stages.js";
import { dungeonCampaignBeat } from "./campaign-content.js";

/** Independent of the MMO world map, inventory and authoritative dungeon runs. */
export type DungeonTownPage =
  | "town" | "base" | "mailbox" | "post" | "shops" | "dojo";

export type DungeonTownLocale = "es" | "en" | "pt-BR";

export interface DungeonTownPlace {
  readonly id: DungeonTownPage | "expeditions";
  readonly label: Readonly<Record<DungeonTownLocale, string>>;
  readonly keeper: string;
  readonly speciesId: number | null;
  readonly x: number;
  readonly y: number;
}

/** Map positions are layout hotspots, not claimed historical GBA coordinates. */
export const DUNGEON_TOWN_PLACES: readonly DungeonTownPlace[] = [
  { id: "base", label: { es: "Base del equipo", en: "Team Base", "pt-BR": "Base da equipe" },
    keeper: "", speciesId: null, x: 3, y: 41 },
  { id: "mailbox", label: { es: "Buzón", en: "Mailbox", "pt-BR": "Caixa postal" },
    keeper: "", speciesId: null, x: 10, y: 41 },
  { id: "shops", label: { es: "Tiendas Kecleon", en: "Kecleon Shops", "pt-BR": "Lojas Kecleon" },
    keeper: "Hermanos Kecleon", speciesId: 352, x: 37, y: 35 },
  { id: "post", label: { es: "Correos Pelipper", en: "Pelipper Post Office", "pt-BR": "Correios Pelipper" },
    keeper: "Pelipper", speciesId: 279, x: 115, y: 41 },
  { id: "dojo", label: { es: "Dojo Makuhita", en: "Makuhita Dojo", "pt-BR": "Dojo Makuhita" },
    keeper: "Makuhita", speciesId: 296, x: 65, y: 86 },
  { id: "expeditions", label: { es: "A las mazmorras", en: "To Dungeons", "pt-BR": "Às masmorras" },
    keeper: "", speciesId: null, x: 63, y: 64 },
] as const;

export interface DungeonTownLetter {
  readonly id: string;
  readonly stageId: string;
  readonly from: string;
  readonly subjectEs: string;
  readonly bodyEs: string;
}

/**
 * Only the existing local-preview unlock prefix is represented. These letters
 * are original Mondria mission notices, not server mail or original GBA text.
 * They cannot grant rewards, unlock stages or change Pokémon ownership.
 */
export function dungeonTownLetters(unlockedStageIndex: number): readonly DungeonTownLetter[] {
  if (!Number.isInteger(unlockedStageIndex) || unlockedStageIndex < 0) return [];
  return DUNGEON_STAGE_PREVIEWS.slice(0, Math.min(unlockedStageIndex + 1, 19))
    .flatMap(stage => {
      const beat = dungeonCampaignBeat(stage.id);
      if (!beat) return [];
      return [{ id: `campaign-${stage.id}`, stageId: stage.id,
        from: beat.speakerName, subjectEs: stage.nameEs,
        bodyEs: beat.introEs }];
    });
}

export function validDungeonTownReadIds(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 19) return [];
  const valid = new Set(DUNGEON_STAGE_PREVIEWS.map(stage => `campaign-${stage.id}`));
  return [...new Set(value.filter((id): id is string =>
    typeof id === "string" && valid.has(id)))];
}
