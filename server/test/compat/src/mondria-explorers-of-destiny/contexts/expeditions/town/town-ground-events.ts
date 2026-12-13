import { TOWN_SQUARE_SERVICE_POSTS } from "./town-square-service-posts.js";

/** Mondria ground-map interaction schema, based on the event/marker model used
 * by exploration maps. All positions are authoritative server tile cells.
 * No third-party PMDO scripts or audiovisual content is embedded here. */
export type TownGroundPlace = "base" | "mailbox" | "shops" | "post" | "dojo" | "expeditions";
export type TownGroundService = "wares" | "bank" | "storage" |
  "moves" | "friend-areas" | "pond";
export type TownGroundNpcPlace = TownGroundPlace | TownGroundService;
export type TownGroundNpc = "kecleon" | "kecleon-wares" | "pelipper" |
  "kangaskhan" | "wigglytuff" | "gulpin" | "persian" | "makuhita" | "whiscash";

export interface TownGroundPortal {
  readonly place: TownGroundPlace;
  readonly x: number;
  readonly y: number;
}

export const TOWN_GROUND_PORTALS: readonly TownGroundPortal[] = [
  { place: "base", x: 3, y: 41 },
  { place: "shops", x: 37, y: 36 },
  { place: "mailbox", x: 10, y: 41 },
  { place: "post", x: 115, y: 41 },
  { place: "dojo", x: 65, y: 86 },
  { place: "expeditions", x: 63, y: 64 },
] as const;

const CITIZEN_EVENTS: Readonly<Record<number,{id:TownGroundNpc;place:TownGroundNpcPlace}>> =
  Object.fromEntries(TOWN_SQUARE_SERVICE_POSTS.map(post =>
    [post.id,{id:post.npc,place:post.service}]));

export type TownGroundInteraction =
  | { readonly kind: "npc"; readonly id: TownGroundNpc; readonly place: TownGroundNpcPlace }
  | { readonly kind: "portal"; readonly id: TownGroundPlace; readonly place: TownGroundPlace };

type CitizenPosition = { readonly id: number; readonly x: number; readonly y: number };
const range = (ax: number, ay: number, bx: number, by: number): number =>
  Math.max(Math.abs(ax - bx), Math.abs(ay - by));

/** Target selection is independent of client-provided IDs or coordinates.
 * NPCs take priority over a nearby door, as in a PMD ground-map conversation. */
export function nearestTownGroundInteraction(
  x: number, y: number, citizens: readonly CitizenPosition[],
): TownGroundInteraction | null {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= 120 || y < 0 || y >= 90)
    return null;
  const nearby = citizens
    .filter(citizen => CITIZEN_EVENTS[citizen.id] && range(x, y, citizen.x, citizen.y) <= 2)
    .sort((a, b) => range(x, y, a.x, a.y) - range(x, y, b.x, b.y) || a.id - b.id);
  if (nearby[0]) {
    const event = CITIZEN_EVENTS[nearby[0].id]!;
    return { kind: "npc", id: event.id, place: event.place };
  }
  const portal = TOWN_GROUND_PORTALS
    .filter(entry => range(x, y, entry.x, entry.y) <= 2)
    .sort((a, b) => range(x, y, a.x, a.y) - range(x, y, b.x, b.y) ||
      a.place.localeCompare(b.place))[0];
  return portal ? { kind: "portal", id: portal.place, place: portal.place } : null;
}
