import type { DungeonFloor, DungeonPoint } from "./mystery-dungeon-contract.js";

/** Canonical noncombatant objective tile, usable by both engine and restore. */
export function dungeonRescueTile(floor: Pick<DungeonFloor,"rows"|"stairs"|"spawn">): DungeonPoint | null {
  const directions: readonly (readonly [number, number])[] =
    [[0, 1], [1, 0], [0, -1], [-1, 0]];
  for (const [dx, dy] of directions) {
    const x = floor.stairs.x + dx;
    const y = floor.stairs.y + dy;
    if (floor.rows[y]?.[x] === "." &&
        (x !== floor.spawn.x || y !== floor.spawn.y)) return { x, y };
  }
  return null;
}
