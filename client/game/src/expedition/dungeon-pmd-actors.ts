import { ArenaDirectionalPokemon } from "../../../src/shared/graphics/directional-pokemon.js";
import type { DungeonActorFrame, DungeonActorMotion } from "./dungeon-actor-sprites.js";

/** Reuse the SAME PMDCollab atlases as Mondria's animated overworld follower.
 * Arena additionally provides genuine Attack/Hurt animations when available.
 * No sprite copying or alternative frame timing is introduced in this mode.
 */
export class DungeonPmdActorSprites {
  private readonly library = new ArenaDirectionalPokemon();

  frame(species: number | null | undefined, motion: DungeonActorMotion,
        directionRow: number, elapsedMs: number): DungeonActorFrame | null {
    if (species === null || species === undefined ||
        !Number.isInteger(species) || species < 1 || species > 2000) return null;
    return this.library.sourceFrame(species, motion === "Eat" ? "Idle" : motion,
      directionRow, elapsedMs);
  }

  status(species: number | null | undefined): "loading" | "ready" | "missing" {
    if (species === null || species === undefined ||
        !Number.isInteger(species) || species < 1 || species > 2000) return "missing";
    const status = this.library.status(species);
    return status === "failed" ? "missing" : status;
  }
}

const caches = new WeakMap<Document, DungeonPmdActorSprites>();
export function dungeonPmdActorCache(doc: Document): DungeonPmdActorSprites {
  let cache = caches.get(doc);
  if (!cache) {
    cache = new DungeonPmdActorSprites();
    caches.set(doc, cache);
  }
  return cache;
}
