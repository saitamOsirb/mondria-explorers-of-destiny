import assert from "node:assert/strict";
import test from "node:test";
import { beginSkyDungeon, stepSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { projectDungeonClientView } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";

const start = () => beginSkyDungeon({
  runId: "projection-check", seed: 42, floors: 3,
  pokemon: { individualId: "85a84b74-7223-4053-844d-8c320cd16d3e", speciesId: 25 },
});

test("Dungeon client projection does not leak room layouts, RNG seeds or hidden traps", () => {
  const source = start();
  const secret = source.floor.rooms[3]!;
  const hidden = { x: secret.x + 2, y: secret.y + 2 };
  const run = {
    ...source,
    enemies: [{ ...source.enemies[0]!, ...hidden, id: "secret-enemy" }],
    traps: [{ ...hidden, id: "secret-trap", kind: "spikes" as const }],
    groundItems: [{ ...hidden, id: "secret-item", kind: "ration" as const }],
  };
  const view = projectDungeonClientView(run);
  const payload = JSON.stringify(view);
  assert.equal(view.version, 1);
  assert.equal(view.floor.rows.length, run.floor.height);
  assert.ok(view.floor.rows.every(row => row.length === run.floor.width));
  assert.equal(view.floor.rows[hidden.y]?.[hidden.x], "?");
  assert.equal(view.visibleEnemies.length, 0);
  assert.equal(view.visibleItems.length, 0);
  for (const forbidden of ["secret-enemy", "secret-trap", "secret-item", "rooms", "seed", "traps", "groundItems"]) {
    assert.equal(payload.includes(forbidden), false, forbidden);
  }
  assert.equal(Object.hasOwn(view, "enemies"), false);
  assert.equal(Object.hasOwn(view, "floorSeed"), false);
});

test("Nearby visible entities and supplies appear only when within current sight", () => {
  const source = start();
  const close = { x: source.hero.x + 1, y: source.hero.y };
  const run = {
    ...source,
    enemies: [{ ...source.enemies[0]!, ...close, id: "nearby-enemy", speciesId: 25 }],
    groundItems: [{ ...close, id: "nearby-item", kind: "healing-herb" as const }],
  };
  const view = projectDungeonClientView(run);
  assert.equal(view.visibleEnemies[0]?.id, "nearby-enemy");
  assert.equal(view.visibleEnemies[0]?.speciesId, 25,
    "A visible enemy carries its PokéRogue sprite identity");
  assert.equal(view.visibleItems[0]?.id, "nearby-item");
  assert.equal(view.floor.rows[close.y]?.[close.x], ".");
});

test("A new view follows the server's accepted revision and copies mutable-looking data", () => {
  const source = { ...start(), enemies: [] };
  const acted = stepSkyDungeon(source, { type: "wait", expectedRevision: 0 });
  assert.equal(acted.accepted, true);
  const view = projectDungeonClientView(acted.run);
  assert.equal(view.revision, acted.run.revision);
  assert.equal(view.turn, acted.run.turn);
  const worldLevelField = Object.hasOwn(view.hero, "worldLevel");
  assert.equal(worldLevelField, false);
  assert.notEqual(view.hero, acted.run.hero);
  assert.notEqual(view.hero.moves, acted.run.hero.moves);
});

test("Visible enemies never expose their private last-seen AI coordinates", () => {
  const source = start();
  const near = { x: source.hero.x + 1, y: source.hero.y };
  const secret = source.floor.stairs;
  const run = {
    ...source,
    enemies: [{
      ...source.enemies[0]!, ...near,
      lastSeen: { x: secret.x, y: secret.y, turn: 0 },
    }],
  };
  const view = projectDungeonClientView(run);
  assert.equal(view.visibleEnemies.length, 1);
  assert.deepEqual(Object.keys(view.visibleEnemies[0]!).sort(),
    ["attack", "defense", "hp", "id", "maxHp", "x", "y"].sort());
  assert.equal(JSON.stringify(view).includes("lastSeen"), false);
  assert.equal(Object.hasOwn(view.visibleEnemies[0]!, "lastSeen"), false);
  assert.equal(run.enemies[0]?.lastSeen?.x, secret.x,
    "projection did not change authoritative enemy memory");
});
