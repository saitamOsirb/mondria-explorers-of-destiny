import assert from "node:assert/strict";
import test from "node:test";
import {
  DUNGEON_ENEMY_MEMORY_TURNS, dungeonStepHeading,
  planDungeonEnemyInvestigation, planDungeonEnemyMovement,
  planDungeonEnemyPatrol, planDungeonEnemyPursuit,
} from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/ai-movement.js";
import { beginSkyDungeon, stepSkyDungeon } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { generateSkyInspiredFloor } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/layout.js";
import type { DungeonFloor } from "../src/mondria-chronicles/modes/mystery-dungeon/types.js";

const maze: DungeonFloor = {
  ...generateSkyInspiredFloor(7, 1),
  width: 9, height: 7,
  rows: [
    "#########",
    "#.......#",
    "#...#...#",
    "#...#...#",
    "#.......#",
    "#.......#",
    "#########",
  ],
  rooms: [{ id: 0, x: 1, y: 1, width: 7, height: 5 }],
  spawn: { x: 5, y: 2 },
  stairs: { x: 7, y: 5 },
};

test("GBA-style corridor patrol retains direction until a junction or obstruction", () => {
  const corridor: DungeonFloor = {
    ...maze, width: 9, height: 3,
    rows: ["#########", "#.......#", "#########"],
    rooms: [], spawn: { x: 7, y: 1 }, stairs: { x: 1, y: 1 },
  };
  const monster = { x: 3, y: 1 };
  const hero = { x: 7, y: 1 };
  for (const turn of [0, 1, 4, 7]) {
    assert.deepEqual(planDungeonEnemyPatrol(
      corridor, monster, hero, new Set(), 7, turn, 0, 2,
    ), { x: 4, y: 1 }, "Existing eastward heading should not change each turn");
  }
  assert.deepEqual(planDungeonEnemyPatrol(
    corridor, monster, hero, new Set(["4:1"]), 7, 0, 0, 2,
  ), { x: 2, y: 1 }, "Reversal is permitted only when the way ahead is sealed");
  assert.equal(dungeonStepHeading(monster, { x: 4, y: 1 }), 2);
  assert.equal(dungeonStepHeading(monster, { x: 5, y: 1 }), null);
});

test("An occupied junction permits a safe turn rather than a needless reversal", () => {
  const cross: DungeonFloor = {
    ...maze, width: 9, height: 5,
    rows: ["#########", "####.####", "#.......#", "####.####", "#########"],
    rooms: [], spawn: { x: 7, y: 2 }, stairs: { x: 1, y: 2 },
  };
  const monster = { x: 4, y: 2 };
  const step = planDungeonEnemyPatrol(
    cross, monster, { x: 7, y: 2 }, new Set(["5:2"]), 0, 0, 0, 2,
  );
  assert.ok(step !== null);
  assert.ok(step.x === 4 && (step.y === 1 || step.y === 3),
    "At a junction the monster must choose a free branch before reversing");
});

test("A visible target that is enclosed by other enemies makes the pursuer wait", () => {
  const open: DungeonFloor = {
    ...maze, width: 7, height: 5,
    rows: ["#######", "#.....#", "#.....#", "#.....#", "#######"],
    rooms: [{ id: 0, x: 1, y: 1, width: 5, height: 3 }],
    spawn: { x: 5, y: 2 }, stairs: { x: 1, y: 3 },
  };
  const enemy = {
    id: "blocked", x: 2, y: 2, hp: 10, maxHp: 10, attack: 3, defense: 1,
  };
  const occupied = new Set(["4:1", "5:1", "4:2", "4:3", "5:3"]);
  assert.equal(planDungeonEnemyPursuit(open, enemy, { x: 5, y: 2 }, occupied), null);
  const plan = planDungeonEnemyMovement(
    open, enemy, { x: 5, y: 2 }, occupied, 0, 0, 0,
  );
  assert.equal(plan.step, null, "Do not abandon a visible pursuit for random patrol");
  assert.deepEqual(plan.lastSeen, { x: 5, y: 2, turn: 0 });
});

test("Authoritative turns persist patrol heading and keep replays deterministic", () => {
  const base = beginSkyDungeon({
    runId: "heading-run", seed: 7,
    pokemon: { individualId: "heading-pokemon", speciesId: 25 },
  });
  const corridor: DungeonFloor = {
    ...base.floor, width: 9, height: 3,
    rows: ["#########", "#.......#", "#########"],
    rooms: [], spawn: { x: 7, y: 1 }, stairs: { x: 1, y: 1 },
  };
  const run = {
    ...base, floor: corridor,
    hero: { ...base.hero, x: 7, y: 1 },
    enemies: [{ ...base.enemies[0]!, x: 3, y: 1, patrolHeading: 2 }],
    groundItems: [], traps: [],
  };
  const action = { type: "wait" as const, expectedRevision: 0 };
  const first = stepSkyDungeon(run, action);
  assert.equal(first.accepted, true);
  assert.deepEqual(first.run.enemies[0] && {
    x: first.run.enemies[0].x, y: first.run.enemies[0].y,
    patrolHeading: first.run.enemies[0].patrolHeading,
  }, { x: 4, y: 1, patrolHeading: 2 });
  assert.deepEqual(stepSkyDungeon(run, action), first);
  const next = stepSkyDungeon(first.run, { type: "wait", expectedRevision: 1 });
  assert.equal(next.accepted, true);
  assert.equal(next.run.enemies[0]?.x, 5);
  assert.equal(next.run.enemies[0]?.patrolHeading, 2);
  assert.equal(stepSkyDungeon(next.run, action).accepted, false);
});

test("Sky-inspired enemy pursuit detours when greedy distance cannot decrease", () => {
  const enemy = { x: 3, y: 2 };
  const hero = { x: 5, y: 2 };
  const first = planDungeonEnemyPursuit(maze, enemy, hero, new Set());
  assert.deepEqual(first, { x: 3, y: 1 });
  assert.deepEqual(planDungeonEnemyPursuit(maze, enemy, hero, new Set()), first);
  assert.notDeepEqual(first, hero);
});

test("Pursuit respects occupied tiles and never crosses sealed corners", () => {
  const enemy = { x: 3, y: 2 };
  const hero = { x: 5, y: 2 };
  const occupied = new Set(["3:1"]);
  const alternate = planDungeonEnemyPursuit(maze, enemy, hero, occupied);
  assert.notEqual(alternate, null);
  assert.notEqual(occupied.has(alternate!.x + ":" + alternate!.y), true);
  assert.notDeepEqual(alternate, hero);

  const sealed: DungeonFloor = {
    ...maze, width: 5, height: 4,
    rows: ["#####", "#.###", "##.##", "#####"],
    rooms: [], spawn: { x: 1, y: 1 }, stairs: { x: 2, y: 2 },
  };
  assert.equal(planDungeonEnemyPursuit(
    sealed, { x: 1, y: 1 }, { x: 2, y: 2 }, new Set(),
  ), null);
});

test("Enemies do not locate an unseen player through a sealed wall", () => {
  const split: DungeonFloor = {
    ...maze, width: 8, height: 5,
    rows: ["########", "#..#...#", "#..#...#", "#..#...#", "########"],
    rooms: [], spawn: { x: 5, y: 2 }, stairs: { x: 6, y: 2 },
  };
  const enemy = { x: 2, y: 2 };
  const hero = { x: 5, y: 2 };
  assert.equal(planDungeonEnemyPursuit(split, enemy, hero, new Set()), null);
  assert.deepEqual(planDungeonEnemyPatrol(split, enemy, hero, new Set(), 0, 0, 0),
    { x: 2, y: 1 });
});

test("One wait commits at most one deterministic enemy step, without world writes", () => {
  const base = beginSkyDungeon({
    runId: "pathfinding-run", seed: 12,
    pokemon: { individualId: "pokemon-unique-1", speciesId: 25 },
  });
  const run = {
    ...base, floor: maze, enemies: [{ ...base.enemies[0]!, x: 3, y: 2 }],
    hero: { ...base.hero, x: 5, y: 2 }, groundItems: [], traps: [],
  };
  const unchanged = JSON.stringify(run);
  const action = { type: "wait" as const, expectedRevision: 0 };
  const result = stepSkyDungeon(run, action);
  assert.equal(result.accepted, true);
  assert.deepEqual(result.run.enemies[0] && {
    x: result.run.enemies[0].x, y: result.run.enemies[0].y,
  }, { x: 3, y: 1 });
  assert.equal(result.run.hero.hp, run.hero.hp);
  assert.equal(result.run.revision, 1);
  assert.equal(JSON.stringify(run), unchanged);
  assert.deepEqual(stepSkyDungeon(run, action), result);
  assert.equal(stepSkyDungeon(result.run, action).accepted, false);
});

test("A spotted enemy investigates the last visible tile, not the hidden hero", () => {
  const boundedRoom: DungeonFloor = {
    ...maze, rooms: [{ id: 0, x: 1, y: 1, width: 7, height: 3 }],
  };
  const enemy = {
    id: "observer", x: 3, y: 2, hp: 10, maxHp: 10,
    attack: 3, defense: 2,
  };
  const visibleHero = { x: 5, y: 2 };
  const observed = planDungeonEnemyMovement(
    boundedRoom, enemy, visibleHero, new Set(), 0, 0, 0,
  );
  assert.deepEqual(observed.lastSeen, { x: 5, y: 2, turn: 0 });
  assert.deepEqual(observed.step, { x: 3, y: 1 });

  const afterSight = {
    ...enemy, x: observed.step!.x, y: observed.step!.y, lastSeen: observed.lastSeen,
  };
  const hiddenHero = { x: 7, y: 5 };
  const pursuit = planDungeonEnemyMovement(
    boundedRoom, afterSight, hiddenHero, new Set(), 0, 1, 0,
  );
  assert.deepEqual(pursuit.step, { x: 4, y: 1 });
  assert.deepEqual(pursuit.lastSeen, observed.lastSeen);
  assert.deepEqual(planDungeonEnemyInvestigation(
    boundedRoom, { x: 3, y: 1 }, visibleHero, visibleHero, new Set(),
  ), { x: 4, y: 1 }, "an occupied remembered tile can be approached safely");
  assert.deepEqual(planDungeonEnemyMovement(
    boundedRoom, afterSight, { x: 6, y: 5 }, new Set(), 0, 1, 0,
  ).step, pursuit.step, "hidden real coordinates do not redirect the search");
  assert.deepEqual(planDungeonEnemyMovement(
    boundedRoom, afterSight, hiddenHero, new Set(), 0, 1, 0,
  ), pursuit, "turn planning is deterministic");
});

test("Last-seen memory clears on arrival or after a bounded number of turns", () => {
  const boundedRoom: DungeonFloor = {
    ...maze, rooms: [{ id: 0, x: 1, y: 1, width: 7, height: 3 }],
  };
  const enemy = {
    id: "searcher", x: 5, y: 1, hp: 10, maxHp: 10,
    attack: 3, defense: 2,
    lastSeen: { x: 5, y: 2, turn: 0 },
  };
  const hiddenHero = { x: 7, y: 5 };
  const reached = planDungeonEnemyMovement(
    boundedRoom, enemy, hiddenHero, new Set(), 0, 2, 0,
  );
  assert.deepEqual(reached.step, { x: 5, y: 2 });
  assert.equal(reached.lastSeen, null);

  const expired = planDungeonEnemyMovement(
    boundedRoom, { ...enemy, x: 4 }, hiddenHero, new Set(),
    0, DUNGEON_ENEMY_MEMORY_TURNS, 0,
  );
  assert.equal(expired.lastSeen, null);
  assert.notDeepEqual(expired.step, { x: 5, y: 1 },
    "expired pursuit must not take a fresh shortest-path step");
});

test("Invalid or replayed turns do not refresh an enemy's memory", () => {
  const base = beginSkyDungeon({
    runId: "memory-run", seed: 17,
    pokemon: { individualId: "memory-pokemon", speciesId: 25 },
  });
  const run = {
    ...base, floor: maze,
    hero: { ...base.hero, x: 5, y: 2 },
    enemies: [{ ...base.enemies[0]!, x: 3, y: 2 }],
    groundItems: [], traps: [],
  };
  const first = stepSkyDungeon(run, { type: "wait", expectedRevision: 0 });
  assert.equal(first.accepted, true);
  assert.deepEqual(first.run.enemies[0]?.lastSeen, { x: 5, y: 2, turn: 0 });
  const stale = stepSkyDungeon(first.run, { type: "wait", expectedRevision: 0 });
  assert.equal(stale.accepted, false);
  assert.equal(stale.run, first.run);
  assert.equal(run.enemies[0]?.lastSeen, undefined);
});
