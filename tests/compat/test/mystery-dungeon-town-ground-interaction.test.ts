import assert from "node:assert/strict";
import test from "node:test";
import { DungeonTownPresence, TOWN_TERRAIN, type TownSocket } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/town/town-presence.js";

const command = (action: string, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ version: 1, kind: "town-presence", action, ...extra });

function findRoad(from: readonly [number, number], to: readonly [number, number]): string[] {
  const directions = [[0, -1, "n"], [1, 0, "e"], [0, 1, "s"], [-1, 0, "w"]] as const;
  const queue: Array<{ x: number; y: number; steps: string[] }> =
    [{ x: from[0], y: from[1], steps: [] }];
  const visited = new Set([from.join(",")]);
  for (let index = 0; index < queue.length; index++) {
    const here = queue[index]!;
    if (here.x === to[0] && here.y === to[1]) return here.steps;
    for (const [dx, dy, direction] of directions) {
      const x = here.x + dx, y = here.y + dy, key = `${x},${y}`;
      if (visited.has(key) || TOWN_TERRAIN[y]?.[x] !== ".") continue;
      visited.add(key);
      queue.push({ x, y, steps: [...here.steps, direction] });
    }
  }
  throw new Error("The expedition entrance is unreachable");
}

test("ground interaction only opens nearby scripted events for the authenticated visitor", async () => {
  let now = 1_000;
  const events: Record<string, unknown>[] = [];
  const visitor: TownSocket = { owner: {}, playerId: 123, live: () => true,
    send: event => events.push(structuredClone(event)),
    loadAvatar: async () => ({ name: "Mi Pokémon", species: 25 }) };
  const town = new DungeonTownPresence(() => now);
  const send = (action: string, extra?: Record<string, unknown>) =>
    town.accept(command(action, extra), visitor);
  try {
    send("join");
    await Promise.resolve();
    assert.equal(events.at(-1)?.action, "welcome");
    send("interact", { place: "expeditions" }); // forged destination is ignored
    assert.equal(events.at(-1)?.action, "welcome");
    send("interact"); // no trigger at the central spawn point
    assert.equal(events.at(-1)?.action, "welcome");

    const path = findRoad([64, 40], [63, 64]);
    assert.ok(path.length > 15);
    for (const direction of path) {
      now += 150;
      send("move", { direction });
    }
    now += 500;
    send("interact");
    assert.equal(events.at(-1)?.action, "interaction");
    const interaction = events.at(-1)?.interaction as { kind: string; place: string };
    assert.ok(["npc", "portal"].includes(interaction.kind));
    assert.equal(interaction.place, "expeditions");
    const received = events.length;
    send("interact"); // per-visitor rate limiter
    assert.equal(events.length, received);
  } finally {
    send("leave");
  }
});
