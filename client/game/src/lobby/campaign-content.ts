import type { DungeonStagePreview } from "./stages.js";

/**
 * ORIGINAL, Spanish-language Mondria dialogue accompanying the 19 existing
 * Rescue Team-inspired stage objectives. Not transcribed Nintendo game script.
 * Other language entries are intentionally absent until authored and reviewed.
 * This is presentation content: it does not grant rewards or finish missions.
 */
export interface DungeonMissionBeat {
  readonly kind: "rescue" | "investigate" | "journey" | "escape" | "boss";
  readonly speakerName: string;
  /** National Pokédex ID, if the speaker is a specific Pokémon species. */
  readonly speakerSpeciesId: number | null;
  readonly introEs: string;
  readonly successEs: string;
}

export const DUNGEON_CAMPAIGN_BEATS = {
  "tiny-woods": { kind: "rescue", speakerName: "Butterfree", speakerSpeciesId: 12,
    introEs: "Mi pequeño Caterpie no ha regresado del bosque. ¿Podrías ayudarme a encontrarlo?",
    successEs: "¡Caterpie está a salvo! Nunca olvidaré la ayuda de tu equipo." },
  "thunderwave-cave": { kind: "rescue", speakerName: "Magnemite", speakerSpeciesId: 81,
    introEs: "¡Bzzzt... ayuda! Una descarga nos ha dejado atrapados en Cueva Onda Trueno. Intentamos salir, pero cada pasillo nos devuelve al mismo lugar. ¿Podéis venir a buscarnos?",
    successEs: "¡Bzzzt! ¡La señal ha vuelto! Gracias por llegar hasta nosotros. Sin vuestro equipo habríamos seguido perdidos entre las descargas." },
  "mt-steel": { kind: "rescue", speakerName: "Diglett", speakerSpeciesId: 50,
    introEs: "Quedé atrapado entre las rocas del Monte Acero. ¡Hay alguien vigilando el camino!",
    successEs: "¡Ya puedo volver a casa! No sabía que el monte fuera tan peligroso." },
  "sinister-woods": { kind: "rescue", speakerName: "Metapod", speakerSpeciesId: 11,
    introEs: "Perdí el sendero entre los árboles. Oigo pasos que no parecen amistosos.",
    successEs: "¡Tu equipo llegó justo a tiempo! El bosque ya no parece tan aterrador." },
  "silent-chasm": { kind: "rescue", speakerName: "Jumpluff", speakerSpeciesId: 189,
    introEs: "El viento separó a nuestro grupo sobre la sima. Buscamos un camino seguro.",
    successEs: "¡Estamos todos reunidos! Ahora sí podemos volver con tranquilidad." },
  "mt-thunder": { kind: "journey", speakerName: "Shiftry", speakerSpeciesId: 275,
    introEs: "Las tormentas no cesan. Si alcanzas la cima, quizá encuentres su causa.",
    successEs: "Has logrado atravesar la montaña. La tormenta aún guarda un secreto." },
  "mt-thunder-peak": { kind: "boss", speakerName: "Shiftry", speakerSpeciesId: 275,
    introEs: "La cima está cargada de electricidad. Avanza con cuidado ante Zapdos.",
    successEs: "¡La tensión por fin se disipa! Gracias por venir a buscarme." },
  "great-canyon": { kind: "investigate", speakerName: "Xatu", speakerSpeciesId: 178,
    introEs: "El viento del cañón trae preguntas antiguas. Observa antes de sacar conclusiones.",
    successEs: "Has escuchado al cañón. Quizá ahora entiendas mejor las señales." },
  "lapis-cave": { kind: "escape", speakerName: "Tu compañero", speakerSpeciesId: null,
    introEs: "La cueva es nuestra única salida. No perdamos de vista las escaleras.",
    successEs: "Conseguimos salir juntos. Sigamos avanzando sin perder la esperanza." },
  "mt-blaze": { kind: "journey", speakerName: "Tu compañero", speakerSpeciesId: null,
    introEs: "El suelo quema incluso a esta distancia. Tendremos que medir cada paso.",
    successEs: "¡Superamos las laderas de fuego! Aún falta el tramo más difícil." },
  "mt-blaze-peak": { kind: "boss", speakerName: "Tu compañero", speakerSpeciesId: null,
    introEs: "Moltres nos espera más arriba. Mantengámonos unidos en la cima.",
    successEs: "¡Resistimos el calor y seguimos adelante!" },
  "frosty-forest": { kind: "journey", speakerName: "Absol", speakerSpeciesId: 359,
    introEs: "La nieve esconde grietas bajo el sendero. Sigue las huellas con cuidado.",
    successEs: "El bosque ha quedado atrás. No os detengáis mientras dure la ventisca." },
  "frosty-grotto": { kind: "boss", speakerName: "Tu compañero", speakerSpeciesId: null,
    introEs: "El frío se vuelve más intenso. Tal vez Articuno proteja este lugar.",
    successEs: "El aire está más tranquilo. Ya podemos continuar." },
  "mt-freeze": { kind: "journey", speakerName: "Absol", speakerSpeciesId: 359,
    introEs: "Allá arriba conoceréis respuestas. La nieve os pondrá a prueba.",
    successEs: "Habéis llegado muy lejos. La cumbre está cerca." },
  "mt-freeze-peak": { kind: "investigate", speakerName: "Ninetales", speakerSpeciesId: 38,
    introEs: "La verdad no siempre se encuentra siguiendo rumores. Escucha con atención.",
    successEs: "Ahora conoces una parte de la historia. Decide qué harás con ella." },
  "magma-cavern": { kind: "journey", speakerName: "Alakazam", speakerSpeciesId: 65,
    introEs: "Las profundidades son inestables. El equipo de rescate debe actuar rápido.",
    successEs: "Habéis atravesado la caverna. La fuente del peligro está más abajo." },
  "magma-cavern-pit": { kind: "boss", speakerName: "Tu compañero", speakerSpeciesId: null,
    introEs: "Groudon está al fondo de la fosa. Preparémonos para el encuentro.",
    successEs: "La tierra se ha calmado. ¡Lo conseguimos!" },
  "sky-tower": { kind: "journey", speakerName: "Xatu", speakerSpeciesId: 178,
    introEs: "La torre se alza entre las nubes. Cada piso os acerca al cielo.",
    successEs: "Ya se divisa la cima. No queda tiempo que perder." },
  "sky-tower-summit": { kind: "boss", speakerName: "Tu compañero", speakerSpeciesId: null,
    introEs: "Rayquaza está aquí. Nuestro último paso será pedirle ayuda.",
    successEs: "Hemos llegado hasta el final juntos. Que el cielo escuche nuestra petición." },
} as const satisfies Record<DungeonStagePreview["id"], DungeonMissionBeat>;

export function dungeonCampaignBeat(stageId: string): DungeonMissionBeat | undefined {
  return (DUNGEON_CAMPAIGN_BEATS as Record<string, DungeonMissionBeat>)[stageId];
}
