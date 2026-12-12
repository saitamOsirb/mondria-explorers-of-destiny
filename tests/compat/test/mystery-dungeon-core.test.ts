import assert from "node:assert/strict";
import test from "node:test";
import { beginSkyDungeon, stepSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { canWalk, generateRedRescueInspiredFloor, generateSkyInspiredFloor, isWalkable, roomAt } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/layout.js";
import { dungeonBagCount, generateDungeonFeatures } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/features.js";
import { canSeeDungeonPosition, visibleDungeonCells } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/vision.js";
import type { DungeonFloor } from "../src/mondria-chronicles/modes/mystery-dungeon/types.js";

const start = (seed = 7, floors = 3) => beginSkyDungeon({
  runId: "test-run", seed, floors,
  pokemon: { individualId: "capture-uid-123", speciesId: 25 },
});

test("GBA-inspired floors are repeatable, bounded and have reachable stairs", () => {
  for (const seed of [0, 1, 42, 32768, 999999]) {
    for (const number of [1, 2, 3]) {
      const floor = generateSkyInspiredFloor(seed, number);
      assert.deepEqual(floor, generateSkyInspiredFloor(seed, number));
      assert.equal(floor.rows.length, floor.height);
      assert.ok(floor.rows.every(row => row.length === floor.width));
      assert.equal(floor.rows[floor.stairs.y]?.[floor.stairs.x], ">");
      const seen = new Set<string>([floor.spawn.x + ":" + floor.spawn.y]);
      const queue = [floor.spawn];
      for (const p of queue) {
        for (const d of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const next = { x: p.x + d[0]!, y: p.y + d[1]! };
          const key = next.x + ":" + next.y;
          if (isWalkable(floor, next) && !seen.has(key)) {
            seen.add(key); queue.push(next);
          }
        }
      }
      assert.ok(seen.has(floor.stairs.x + ":" + floor.stairs.y), "Stairs must be reachable");
    }
  }
});

test("Dungeon floors vary chamber placement while keeping every chamber connected", () => {
  for (const seed of [0, 1, 7, 42, 1777, 987654321]) {
    const floor = generateSkyInspiredFloor(seed, 3);
    assert.equal(floor.width, 41);
    assert.equal(floor.height, 29);
    assert.ok(floor.rooms.length >= 3 && floor.rooms.length <= 12);
    assert.ok(floor.rooms.some(room => room.y >= 10), "The layout must span multiple grid rows");
    assert.notDeepEqual(floor.rows, generateSkyInspiredFloor(seed, 4).rows);
    const occupied = new Set<string>();
    for (const room of floor.rooms) {
      assert.ok(room.x >= 1 && room.y >= 1);
      assert.ok(room.x + room.width < floor.width && room.y + room.height < floor.height);
      for (let y = room.y; y < room.y + room.height; y++) {
        for (let x = room.x; x < room.x + room.width; x++) {
          const key = x + ":" + y;
          assert.equal(occupied.has(key), false, "Chambers must not overlap");
          occupied.add(key);
          assert.ok(isWalkable(floor, { x, y }));
        }
      }
    }
    const visited = new Set([floor.spawn.x + ":" + floor.spawn.y]);
    const queue = [floor.spawn];
    for (const point of queue) {
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const next = { x: point.x + dx!, y: point.y + dy! };
        const key = next.x + ":" + next.y;
        if (isWalkable(floor, next) && !visited.has(key)) {
          visited.add(key);
          queue.push(next);
        }
      }
    }
    assert.ok(visited.has(floor.stairs.x + ":" + floor.stairs.y));
    for (const room of floor.rooms) {
      const x = room.x + Math.floor(room.width / 2);
      const y = room.y + Math.floor(room.height / 2);
      assert.ok(visited.has(x + ":" + y), "Every chamber center must be reachable");
    }
    assert.ok(Math.abs(floor.spawn.x - floor.stairs.x) +
      Math.abs(floor.spawn.y - floor.stairs.y) >= 20, "Stairs must not be in the entry chamber");
  }
});

test("Red Rescue-inspired layouts vary their grid and preserve the old entry point", () => {
  const chamberCounts = new Set<number>();
  for (let seed = 0; seed < 64; seed++) {
    const floor = generateRedRescueInspiredFloor(seed, 1);
    chamberCounts.add(floor.rooms.length);
    assert.deepEqual(floor, generateSkyInspiredFloor(seed, 1),
      "The legacy function name is a compatibility alias, not a second generator");
  }
  assert.ok(chamberCounts.size >= 3, "Variable grid selection should change room counts");
});

test("Dungeon enemies never spawn on stairs or on the entry tile", () => {
  for (let seed = 0; seed < 64; seed++) {
    const run = start(seed);
    const forbidden = new Set([
      run.floor.spawn.x + ":" + run.floor.spawn.y,
      run.floor.stairs.x + ":" + run.floor.stairs.y,
    ]);
    const locations = new Set<string>();
    const features = generateDungeonFeatures(run.floor, seed);
    const featureCells = new Set(
      [...features.groundItems, ...features.traps].map(p => p.x + ":" + p.y),
    );
    for (const enemy of run.enemies) {
      const key = enemy.x + ":" + enemy.y;
      assert.ok(isWalkable(run.floor, enemy));
      assert.ok(!forbidden.has(key), "Enemies must not block a staircase spawn");
      assert.ok(!locations.has(key), "Enemies must not overlap on admission");
      assert.ok(!featureCells.has(key), "Supplies and traps must not occupy enemy spawn tiles");
      locations.add(key);
    }
  }
});

test("GBA two-step corridor sight checks intermediate tiles in both directions", () => {
  const template = generateRedRescueInspiredFloor(9, 1);
  const floor: DungeonFloor = {
    ...template, width: 5, height: 5,
    rows: ["#####", "#...#", "##..#", "#...#", "#####"],
    rooms: [], spawn: { x: 1, y: 1 }, stairs: { x: 2, y: 3 },
  };
  assert.equal(canSeeDungeonPosition(floor, { x: 1, y: 1 }, { x: 2, y: 3 }), false);
  const open = { ...floor, rows: ["#####", "#...#", "#...#", "#...#", "#####"] };
  assert.equal(canSeeDungeonPosition(open, { x: 1, y: 1 }, { x: 2, y: 3 }), true);
  assert.equal(canSeeDungeonPosition(open, { x: 1, y: 1 }, { x: 3, y: 3 }), true);
  assert.equal(canSeeDungeonPosition(open, { x: 1, y: 1 }, { x: 4, y: 3 }), false);
});

test("Diagonal movement cannot cut through wall corners", () => {
  const base = generateSkyInspiredFloor(7, 1);
  const synthetic: DungeonFloor = {
    ...base, width: 5, height: 4,
    rows: ["#####", "#.###", "##.##", "#####"],
    rooms: [], spawn: { x: 1, y: 1 }, stairs: { x: 2, y: 2 },
  };
  assert.equal(canWalk(synthetic, { x: 1, y: 1 }, 1, 1), false);
  assert.equal(canWalk(synthetic, { x: 1, y: 1 }, 0, 0), false);
  assert.equal(canWalk(synthetic, { x: 1, y: 1 }, 2, 0), false);
});

test("Same-room visibility extends beyond corridor sight", () => {
  const floor = generateSkyInspiredFloor(3, 1);
  const room = floor.rooms[0]!;
  const a = { x: room.x, y: room.y };
  const b = { x: room.x + room.width - 1, y: room.y + room.height - 1 };
  assert.equal(roomAt(floor, a)?.id, roomAt(floor, b)?.id);
  assert.equal(canSeeDungeonPosition(floor, a, b), true);
  assert.ok(visibleDungeonCells(floor, a).some(p => p.x === b.x && p.y === b.y));
  assert.equal(canSeeDungeonPosition(floor, a, { x: -1, y: -1 }), false);
});

test("Dungeon Pokémon begins at zero and world stats are never accepted", () => {
  const mainWorld = Object.freeze({ level: 94, exp: 120304, hp: 205, moves: ["Thunderbolt"] });
  const before = JSON.stringify(mainWorld);
  const run = start();
  assert.equal(run.hero.dungeonLevel, 0);
  assert.equal(run.hero.dungeonExperience, 0);
  assert.equal(run.hero.individualId, "capture-uid-123");
  assert.equal(run.hero.hp, 20);
  assert.equal(JSON.stringify(mainWorld), before);
  assert.equal(Object.hasOwn(run.hero, "worldLevel"), false);
});

test("Reject stale commands and blocked stair actions without consuming a turn", () => {
  const run = start();
  const stale = stepSkyDungeon(run, { type: "wait", expectedRevision: 1 });
  assert.equal(stale.accepted, false);
  assert.equal(stale.run, run);
  assert.equal(stale.run.revision, 0);
  const stairs = stepSkyDungeon(run, { type: "stairs", expectedRevision: 0 });
  assert.equal(stairs.accepted, false);
  assert.equal(stairs.run, run);
});

test("Accepted turns advance exactly one revision and do not mutate prior run", () => {
  const run = start();
  const original = JSON.stringify(run);
  const moved = stepSkyDungeon(run, { type: "walk", dx: 1, dy: 0, expectedRevision: 0 });
  assert.equal(moved.accepted, true);
  assert.equal(moved.run.revision, 1);
  assert.equal(moved.run.turn, 1);
  assert.equal(moved.run.belly, 99);
  assert.equal(JSON.stringify(run), original);
  const replay = stepSkyDungeon(moved.run, { type: "walk", dx: 1, dy: 0, expectedRevision: 0 });
  assert.equal(replay.accepted, false);
});

test("Dungeon attacks award mode-only experience; PP is also mode-only", () => {
  const run = start();
  const foe = { ...run.enemies[0]!, x: run.hero.x + 1, y: run.hero.y, hp: 1 };
  const adjacent = { ...run, enemies: [foe] };
  const result = stepSkyDungeon(adjacent, { type: "attack", dx: 1, dy: 0, expectedRevision: 0 });
  assert.equal(result.accepted, true);
  assert.equal(result.run.hero.dungeonExperience, 5);
  assert.equal(result.run.enemies.length, 0);
  assert.equal(run.hero.dungeonExperience, 0);
  const skillTarget = { ...foe, hp: 50 };
  const attackRun = { ...run, enemies: [skillTarget] };
  const used = stepSkyDungeon(attackRun, { type: "move", slot: 0, dx: 1, dy: 0, expectedRevision: 0 });
  assert.equal(used.accepted, true);
  assert.equal(used.run.hero.moves[0]?.pp, 9);
  assert.equal(run.hero.moves[0]?.pp, 10);
});

test("Stairs preserve dungeon-only progression and finish on the last floor", () => {
  const initial = start(42, 2);
  const onStairs = { ...initial, hero: { ...initial.hero, ...initial.floor.stairs, dungeonExperience: 5 }, enemies: [] };
  const descended = stepSkyDungeon(onStairs, { type: "stairs", expectedRevision: 0 });
  assert.equal(descended.accepted, true);
  assert.equal(descended.run.floorNumber, 2);
  assert.equal(descended.run.hero.dungeonExperience, 5);
  const final = { ...descended.run, hero: { ...descended.run.hero, ...descended.run.floor.stairs }, enemies: [] };
  const done = stepSkyDungeon(final, { type: "stairs", expectedRevision: 1 });
  assert.equal(done.accepted, true);
  assert.equal(done.run.status, "cleared");
  assert.equal(done.run.revision, 2);
  assert.equal(stepSkyDungeon(done.run, { type: "wait", expectedRevision: 2 }).accepted, false);
});

test("Enemy cannot attack diagonally through a sealed corner", () => {
  const base = start(12);
  const floor: DungeonFloor = {
    ...base.floor, width: 5, height: 4,
    rows: ["#####", "#.###", "##.##", "#####"],
    rooms: [], spawn: { x: 1, y: 1 }, stairs: { x: 2, y: 2 },
  };
  const hero = { ...base.hero, x: 1, y: 1 };
  const enemy = { ...base.enemies[0]!, x: 2, y: 2 };
  const run = { ...base, floor, hero, enemies: [enemy] };
  const result = stepSkyDungeon(run, { type: "wait", expectedRevision: 0 });
  assert.equal(result.accepted, true);
  assert.equal(result.run.hero.hp, hero.hp);
});

test("Loot and traps are repeatable, bounded and never cover hero, stairs or spawn enemies", () => {
  for (const seed of [0, 17, 50001]) {
    const run = start(seed);
    const features = generateDungeonFeatures(run.floor, seed);
    assert.deepEqual(features, generateDungeonFeatures(run.floor, seed));
    assert.deepEqual(run.groundItems, features.groundItems);
    assert.deepEqual(run.traps, features.traps);
    const blocked = new Set([
      run.floor.spawn.x + ":" + run.floor.spawn.y,
      run.floor.stairs.x + ":" + run.floor.stairs.y,
      ...run.enemies.map(enemy => enemy.x + ":" + enemy.y),
    ]);
    const keys = [...features.groundItems, ...features.traps].map(feature => feature.x + ":" + feature.y);
    assert.equal(new Set(keys).size, keys.length);
    for (const key of keys) assert.equal(blocked.has(key), false);
    for (const point of [...features.groundItems, ...features.traps]) {
      assert.equal(isWalkable(run.floor, point), true);
    }
    assert.equal(run.bag.length, 0);
  }
});

test("Walking picks up dungeon supplies, then using them consumes mode-only turns", () => {
  const run = start();
  assert.equal(canWalk(run.floor, run.hero, 1, 0), true);
  const item = { id: "supply", kind: "healing-herb" as const, x: run.hero.x + 1, y: run.hero.y };
  const custom = {
    ...run, enemies: [], groundItems: [item], traps: [],
    hero: { ...run.hero, hp: 8 },
  };
  const picked = stepSkyDungeon(custom, { type: "walk", dx: 1, dy: 0, expectedRevision: 0 });
  assert.equal(picked.accepted, true);
  assert.equal(dungeonBagCount(picked.run.bag), 1);
  assert.equal(picked.run.groundItems.length, 0);
  assert.equal(picked.events.some(event => event.type === "item-picked"), true);
  assert.equal(custom.groundItems.length, 1);
  assert.equal(custom.hero.hp, 8);
  const used = stepSkyDungeon(picked.run, {
    type: "use-item", kind: "healing-herb", expectedRevision: 1,
  });
  assert.equal(used.accepted, true);
  assert.equal(used.run.hero.hp, 20);
  assert.equal(dungeonBagCount(used.run.bag), 0);
  assert.equal(used.run.revision, 2);
  assert.equal(used.events.some(event => event.type === "item-used"), true);
  assert.equal(picked.run.hero.hp, 8);
  assert.equal(stepSkyDungeon(used.run, {
    type: "use-item", kind: "healing-herb", expectedRevision: 2,
  }).accepted, false);
});

test("Traps trigger once, damage or drain dungeon hunger, and never mutate the input", () => {
  const run = start();
  const trap = { id: "spikes", kind: "spikes" as const, x: run.hero.x + 1, y: run.hero.y };
  const custom = { ...run, enemies: [], groundItems: [], traps: [trap] };
  const first = stepSkyDungeon(custom, { type: "walk", dx: 1, dy: 0, expectedRevision: 0 });
  assert.equal(first.accepted, true);
  assert.equal(first.run.hero.hp, custom.hero.hp - 4);
  assert.equal(first.run.traps.length, 0);
  assert.equal(first.events.some(event => event.type === "trap-triggered"), true);
  assert.equal(custom.traps.length, 1);
  const hungry = {
    ...run, enemies: [], groundItems: [], traps: [{ ...trap, kind: "empty-belly" as const }],
  };
  const drained = stepSkyDungeon(hungry, { type: "walk", dx: 1, dy: 0, expectedRevision: 0 });
  assert.equal(drained.accepted, true);
  assert.equal(drained.run.belly, 79);
});

test("Dungeon item commands reject missing supplies, full-stat waste and stale replay", () => {
  const run = { ...start(), enemies: [], bag: [{ kind: "ration" as const, quantity: 1 }] };
  const unused = stepSkyDungeon(run, { type: "use-item", kind: "ration", expectedRevision: 0 });
  assert.equal(unused.accepted, false);
  if (!unused.accepted) assert.equal(unused.reason, "not-needed");
  assert.equal(unused.run, run);
  const missing = stepSkyDungeon(run, { type: "use-item", kind: "pp-tonic", expectedRevision: 0 });
  assert.equal(missing.accepted, false);
  if (!missing.accepted) assert.equal(missing.reason, "no-item");
  const hungry = { ...run, belly: 40 };
  const eaten = stepSkyDungeon(hungry, { type: "use-item", kind: "ration", expectedRevision: 0 });
  assert.equal(eaten.accepted, true);
  assert.equal(eaten.run.belly, 69);
  assert.equal(stepSkyDungeon(eaten.run, { type: "use-item", kind: "ration", expectedRevision: 0 }).accepted, false);
});

test("PP tonics restore local PP only; supplies persist across generated floors", () => {
  const base = start(56, 2);
  const used = { ...base, enemies: [], bag: [{ kind: "pp-tonic" as const, quantity: 2 }],
    hero: { ...base.hero, moves: [{ ...base.hero.moves[0]!, pp: 2 }] } };
  const recovered = stepSkyDungeon(used, { type: "use-item", kind: "pp-tonic", expectedRevision: 0 });
  assert.equal(recovered.accepted, true);
  assert.equal(recovered.run.hero.moves[0]?.pp, 6);
  assert.equal(used.hero.moves[0]?.pp, 2);
  const onStairs = {
    ...recovered.run, hero: { ...recovered.run.hero, ...recovered.run.floor.stairs },
  };
  const downstairs = stepSkyDungeon(onStairs, { type: "stairs", expectedRevision: 1 });
  assert.equal(downstairs.accepted, true);
  assert.equal(downstairs.run.floorNumber, 2);
  assert.equal(downstairs.run.bag[0]?.quantity, 1);
  assert.deepEqual(downstairs.run.groundItems,
    generateDungeonFeatures(downstairs.run.floor, downstairs.run.seed).groundItems);
});
