/** Shared stage-bound narrative metadata for reducer and snapshot validation.
 * No dialogue, combat logic, or transport dependencies belong here. */
export const DUNGEON_BOSS_ENCOUNTERS = [
  { stageId: "mt-steel", floor: 9, id: "skarmory-intro", speciesIds: [227], totalSteps: 3 },
  { stageId: "sinister-woods", floor: 13, id: "meanies-intro", speciesIds: [94, 23, 308], totalSteps: 3 },
  { stageId: "mt-thunder-peak", floor: 3, id: "zapdos-intro", speciesIds: [145], totalSteps: 3 },
  { stageId: "mt-blaze-peak", floor: 3, id: "moltres-intro", speciesIds: [146], totalSteps: 3 },
  { stageId: "frosty-grotto", floor: 5, id: "articuno-intro", speciesIds: [144], totalSteps: 3 },
] as const;

export type DungeonBossEncounterId = typeof DUNGEON_BOSS_ENCOUNTERS[number]["id"];

export function dungeonBossEncounter(stageId: string, floor: number, totalFloors: number) {
  return floor === totalFloors
    ? DUNGEON_BOSS_ENCOUNTERS.find(scene => scene.stageId === stageId && scene.floor === floor) ?? null
    : null;
}
