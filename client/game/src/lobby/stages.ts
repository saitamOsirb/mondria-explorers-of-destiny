/**
 * Main-story GBA Rescue Team order and playable floor counts.
 * Mirrors server/mondria-chronicles/src/game/modes/mystery-dungeon/stages.ts.
 * Trial previews are session-only and never persisted in the browser; the server validates completed runs.
 */
export const DUNGEON_STAGE_PREVIEWS = [
  { id: "tiny-woods", enemies: [16, 10, 43, 69], bosses: [], tint: "#7a9f51", roomChance: 0.76, objectiveEs: "Encuentra a Caterpie.", name: "Tiny Woods", nameEs: "Bosque Pequeño", floors: 3, biome: "overgrown" },
  { id: "thunderwave-cave", enemies: [19, 100, 125, 29, 32], bosses: [], tint: "#668fcc", roomChance: 0.67, objectiveEs: "Rescata a Magnemite.", name: "Thunderwave Cave", nameEs: "Cueva Onda Trueno", floors: 5, biome: "moonstone" },
  { id: "mt-steel", enemies: [74, 304, 66, 95, 337], bosses: [227], tint: "#a6aeb6", roomChance: 0.66, objectiveEs: "Rescata a Diglett y derrota a Skarmory.", name: "Mt. Steel", nameEs: "Monte Acero", floors: 9, biome: "moonstone" },
  { id: "sinister-woods", enemies: [43, 69, 46, 48, 102], bosses: [94, 23, 308], tint: "#7968aa", roomChance: 0.87, objectiveEs: "Busca a Metapod y enfrenta al Equipo Meanies.", name: "Sinister Woods", nameEs: "Bosque Siniestro", floors: 13, biome: "overgrown" },
  { id: "silent-chasm", enemies: [193, 41, 102, 48, 46], bosses: [], tint: "#5a8873", roomChance: 0.59, objectiveEs: "Atraviesa la sima para ayudar a Jumpluff.", name: "Silent Chasm", nameEs: "Sima Silenciosa", floors: 9, biome: "overgrown" },
  { id: "mt-thunder", enemies: [100, 81, 239, 309, 25], bosses: [], tint: "#6b81d3", roomChance: 0.61, objectiveEs: "Llega hasta la cima del Monte Trueno.", name: "Mt. Thunder", nameEs: "Monte Trueno", floors: 10, biome: "moonstone" },
  { id: "mt-thunder-peak", enemies: [82, 125, 309], bosses: [145], tint: "#a99cde", roomChance: 0.68, objectiveEs: "Vence a Zapdos y ayuda a Shiftry.", name: "Mt. Thunder Peak", nameEs: "Cima del Monte Trueno", floors: 3, biome: "moonstone" },
  { id: "great-canyon", enemies: [207, 231, 66, 322, 84], bosses: [], tint: "#cd9261", roomChance: 0.58, objectiveEs: "Explora el Gran Cañón buscando pistas.", name: "Great Canyon", nameEs: "Gran Cañón", floors: 12, biome: "ember" },
  { id: "lapis-cave", enemies: [41, 42, 304, 95, 109], bosses: [], tint: "#537eb3", roomChance: 0.73, objectiveEs: "Escapa a través de Cueva Lapislázuli.", name: "Lapis Cave", nameEs: "Cueva Lapislázuli", floors: 14, biome: "moonstone" },
  { id: "mt-blaze", enemies: [218, 126, 58, 77, 322], bosses: [], tint: "#d27949", roomChance: 0.64, objectiveEs: "Asciende por el volcán.", name: "Mt. Blaze", nameEs: "Monte Ígneo", floors: 12, biome: "ember" },
  { id: "mt-blaze-peak", enemies: [218, 126, 240], bosses: [146], tint: "#eb9968", roomChance: 0.61, objectiveEs: "Derrota a Moltres para continuar.", name: "Mt. Blaze Peak", nameEs: "Cima del Monte Ígneo", floors: 3, biome: "ember" },
  { id: "frosty-forest", enemies: [220, 225, 215, 216, 221], bosses: [], tint: "#9cbed0", roomChance: 0.82, objectiveEs: "Cruza el bosque nevado.", name: "Frosty Forest", nameEs: "Bosque Helado", floors: 9, biome: "overgrown" },
  { id: "frosty-grotto", enemies: [220, 221, 215], bosses: [144], tint: "#a3d2ea", roomChance: 0.65, objectiveEs: "Calma a Articuno y continúa.", name: "Frosty Grotto", nameEs: "Gruta Helada", floors: 5, biome: "moonstone" },
  { id: "mt-freeze", enemies: [361, 364, 333, 334, 361], bosses: [], tint: "#8ea9d3", roomChance: 0.55, objectiveEs: "Alcanza la cumbre del Monte Hielo.", name: "Mt. Freeze", nameEs: "Monte Hielo", floors: 15, biome: "moonstone" },
  { id: "mt-freeze-peak", enemies: [362, 365, 225], bosses: [], tint: "#c3d5e4", roomChance: 0.62, objectiveEs: "Encuentra a Ninetales.", name: "Mt. Freeze Peak", nameEs: "Cima del Monte Hielo", floors: 5, biome: "moonstone" },
  { id: "magma-cavern", enemies: [218, 219, 75, 76, 112], bosses: [], tint: "#c75c4b", roomChance: 0.54, objectiveEs: "Baja hasta las profundidades de la caverna.", name: "Magma Cavern", nameEs: "Caverna Magma", floors: 23, biome: "ember" },
  { id: "magma-cavern-pit", enemies: [219, 112, 126], bosses: [383], tint: "#f4774e", roomChance: 0.63, objectiveEs: "Enfrenta a Groudon.", name: "Magma Cavern Pit", nameEs: "Fosa Magma", floors: 3, biome: "ember" },
  { id: "sky-tower", enemies: [84, 333, 334, 344, 354], bosses: [], tint: "#a6b7e1", roomChance: 0.65, objectiveEs: "Asciende hacia la Torre del Cielo.", name: "Sky Tower", nameEs: "Torre del Cielo", floors: 25, biome: "moonstone" },
  { id: "sky-tower-summit", enemies: [334, 344, 356], bosses: [384], tint: "#c6c6ef", roomChance: 0.7, objectiveEs: "Pide la ayuda de Rayquaza.", name: "Sky Tower Summit", nameEs: "Cima de la Torre del Cielo", floors: 9, biome: "moonstone" },
] as const;

export type DungeonStagePreview = typeof DUNGEON_STAGE_PREVIEWS[number];

/** Resolve only authored story stages; unknown/legacy IDs retain generic terrain. */
export function dungeonStagePreview(id: string): DungeonStagePreview | undefined {
  return DUNGEON_STAGE_PREVIEWS.find(stage => stage.id === id);
}

