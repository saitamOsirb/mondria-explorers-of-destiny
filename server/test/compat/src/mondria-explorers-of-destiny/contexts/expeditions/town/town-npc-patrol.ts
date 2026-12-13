import { TOWN_SQUARE_SERVICE_POSTS } from "./town-square-service-posts.js";

/** Ambient citizens for the shared Mondria rescue town. No player identity or save state. */
export type TownFacing = "n" | "e" | "s" | "w";

export interface TownAmbientNpc {
  readonly id: number;
  readonly name: string;
  readonly species: number;
  readonly x: number;
  readonly y: number;
  readonly facing: TownFacing;
  readonly npc: true;
  readonly homeX: number;
  readonly homeY: number;
}

const CITIZENS = TOWN_SQUARE_SERVICE_POSTS;


const DIRECTIONS = [
  { facing: "n", dx: 0, dy: -1 },
  { facing: "e", dx: 1, dy: 0 },
  { facing: "s", dx: 0, dy: 1 },
  { facing: "w", dx: -1, dy: 0 },
] as const;

const open = (terrain: readonly string[], x: number, y: number): boolean =>
  terrain[y]?.[x] === "." || terrain[y]?.[x] === "=" || terrain[y]?.[x] === "E";

/** Fixed service occupants use authoritative walkable locations. Reject invalid
 * placements rather than silently drifting them toward an unrelated service.
 */
export function createTownAmbientNpcs(terrain: readonly string[]): TownAmbientNpc[] {
  return CITIZENS.filter(citizen => open(terrain, citizen.x, citizen.y))
    .map(citizen => ({ ...citizen, homeX: citizen.x, homeY: citizen.y,
      facing: "s" as const, npc: true as const }));
}

/** A bounded, deterministic stroll; citizens never enter inaccessible tiles. */
export function advanceTownAmbientNpc(
  npc: TownAmbientNpc, terrain: readonly string[], turn: number,
): TownAmbientNpc {
  if (!Number.isSafeInteger(turn) || turn < 0) return npc;
  const start = (turn + Math.abs(npc.id)) % DIRECTIONS.length;
  for (let offset = 0; offset < DIRECTIONS.length; offset++) {
    const direction = DIRECTIONS[(start + offset) % DIRECTIONS.length]!;
    const x = npc.x + direction.dx, y = npc.y + direction.dy;
    if (Math.abs(x - npc.homeX) > 3 || Math.abs(y - npc.homeY) > 3 ||
        !open(terrain, x, y)) continue;
    return { ...npc, x, y, facing: direction.facing };
  }
  return npc;
}
