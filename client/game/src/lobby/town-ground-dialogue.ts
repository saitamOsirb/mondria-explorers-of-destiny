import { DUNGEON_TOWN_PLACES, type DungeonTownLocale,
  type DungeonTownPage } from "./town-model.js";

type GroundPlace = DungeonTownPage | "expeditions";
type GroundService = "wares" | "bank" | "storage" | "moves" | "friend-areas" | "pond";
type GroundNpcPlace = GroundPlace | GroundService;
type GroundNpc = "kecleon" | "kecleon-wares" | "pelipper" | "kangaskhan" |
  "wigglytuff" | "gulpin" | "persian" | "makuhita" | "whiscash";
export type GroundInteraction =
  | { readonly kind: "npc"; readonly id: GroundNpc; readonly place: GroundNpcPlace }
  | { readonly kind: "portal"; readonly id: GroundPlace; readonly place: GroundPlace };

const NPC_PLACE: Readonly<Record<GroundNpc, GroundNpcPlace>> = {
  kecleon: "shops", "kecleon-wares": "wares",
  pelipper: "post", kangaskhan: "storage", wigglytuff: "friend-areas",
  gulpin: "moves", persian: "bank", makuhita: "dojo", whiscash: "pond",
};
const NPC_NAME: Readonly<Record<GroundNpc, string>> = {
  kecleon: "Kecleon", "kecleon-wares": "Kecleon (MT y orbes)",
  pelipper: "Pelipper", kangaskhan: "Kangaskhan", wigglytuff: "Wigglytuff",
  gulpin: "Gulpin", persian: "Persian", makuhita: "Makuhita", whiscash: "Whiscash",
};
const NPC_LINES: Readonly<Record<DungeonTownLocale, Readonly<Record<GroundNpc,string>>>> = {
  es: {
    kecleon: "Aquí encontrarás objetos para preparar tus rescates. La oferta depende del progreso de las misiones.",
    "kecleon-wares": "Este puesto ofrece MT y orbes. Es independiente de la tienda de objetos de mi hermano.",
    pelipper: "La Oficina de Correos Pelipper coordina peticiones y cartas de rescate.",
    kangaskhan: "Esta es la Consigna Kangaskhan: sirve para depositar y retirar objetos, no es la base del equipo.",
    wigglytuff: "En el Club Wigglytuff puedes conocer y adquirir zonas de recreo.",
    gulpin: "Aquí puedes recordar o enlazar movimientos. No es una salida a las mazmorras.",
    persian: "Bienvenido al Banco Fortuna. Aquí se guarda dinero, no correspondencia.",
    makuhita: "Este es el Dojo Makuhita, donde los equipos entrenan en desafíos por tipo.",
    whiscash: "El Estanque Whiscash guarda relatos y pistas que cobran sentido a medida que avanza la historia.",
  },
  en: {
    kecleon: "Prepare your rescue bag here. Shop inventory changes as missions progress.",
    "kecleon-wares": "This separate counter sells TMs and orbs, not the regular item stock.",
    pelipper: "Pelipper Post Office handles rescue requests and letters.",
    kangaskhan: "Kangaskhan Storage holds your items; it is not your team's base.",
    wigglytuff: "Wigglytuff Club introduces and sells Friend Areas.",
    gulpin: "I help Pokémon remember and link moves. This is not a dungeon exit.",
    persian: "Welcome to Felicity Bank. Your money is kept here, not mail.",
    makuhita: "Makuhita Dojo offers Pokémon-type training challenges.",
    whiscash: "Whiscash Pond holds stories and clues as your adventure unfolds.",
  },
  "pt-BR": {
    kecleon: "Prepare sua bolsa de resgate aqui. Os produtos mudam conforme as missões avançam.",
    "kecleon-wares": "Este balcão oferece MTs e orbes, separado da loja de itens.",
    pelipper: "Os Correios Pelipper recebem pedidos e cartas de resgate.",
    kangaskhan: "O Depósito Kangaskhan guarda itens. Não é a base da equipe.",
    wigglytuff: "O Clube Wigglytuff apresenta e vende áreas de amizade.",
    gulpin: "Aqui você pode lembrar e vincular movimentos. Não é saída para masmorras.",
    persian: "Bem-vindo ao Banco Fortuna, onde se guarda dinheiro, não correspondência.",
    makuhita: "O Dojo Makuhita oferece desafios de treinamento por tipo.",
    whiscash: "O Lago Whiscash traz histórias e pistas conforme sua jornada avança.",
  },
};
const WORDS = {
  es: { enter: "Abrir servicio", close: "Cerrar", portal: "¿Quieres entrar aquí?" },
  en: { enter: "Open service", close: "Close", portal: "Would you like to enter?" },
  "pt-BR": { enter: "Abrir serviço", close: "Fechar", portal: "Deseja entrar?" },
} as const;

const hasOwn = (obj: object, key: PropertyKey): boolean => Object.hasOwn(obj, key);

/** Do not accept arbitrary NPC dialogue, destinations or HTML from the socket. */
export function parseTownGroundInteraction(value: unknown): GroundInteraction | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const obj = value as Record<string, unknown>;
  if (Object.keys(obj).sort().join(",") !== "id,kind,place") return null;
  if (obj.kind === "npc" && typeof obj.id === "string" && hasOwn(NPC_PLACE, obj.id) &&
      NPC_PLACE[obj.id as GroundNpc] === obj.place)
    return { kind: "npc", id: obj.id as GroundNpc, place: obj.place as GroundNpcPlace };
  if (obj.kind === "portal" && typeof obj.id === "string" &&
      DUNGEON_TOWN_PLACES.some(place => place.id === obj.id) && obj.id === obj.place)
    return { kind: "portal", id: obj.id as GroundPlace, place: obj.id as GroundPlace };
  return null;
}

export function townGroundDialogue(
  language: DungeonTownLocale, value: GroundInteraction,
): { title: string; body: string; action: string; close: string; place: GroundPlace | null } {
  const words = WORDS[language];
  if (value.kind === "npc") {
    // Never open an unrelated page as a substitute for a missing original service.
    // Only the correctly mapped, already-present sections may be opened.
    const supported:GroundPlace|null =
      value.place === "shops" || value.place === "post" || value.place === "dojo"
        ? value.place : null;
    return {
      title:NPC_NAME[value.id],body:NPC_LINES[language][value.id],
      action:words.enter,close:words.close,place:supported,
    };
  }
  return {
    title: DUNGEON_TOWN_PLACES.find(place => place.id === value.place)!.label[language],
    body: words.portal, action: words.enter, close: words.close, place: value.place,
  };
}
