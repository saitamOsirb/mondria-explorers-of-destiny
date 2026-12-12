import assert from "node:assert/strict";
import test from "node:test";
import { createTownAmbientNpcs, advanceTownAmbientNpc } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/town/town-npc-patrol.js";
import { TOWN_SQUARE_TERRAIN } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/town/town-square-terrain.js";

test("six Square service citizens spawn on legal walkable tiles without player IDs", () => {
  const citizens = createTownAmbientNpcs(TOWN_SQUARE_TERRAIN);
  assert.equal(citizens.length, 6);
  assert.equal(new Set(citizens.map(citizen => citizen.id)).size, 6);
  for (const citizen of citizens) {
    assert.ok(citizen.id < 0 && citizen.npc);
    assert.equal(TOWN_SQUARE_TERRAIN[citizen.y]?.[citizen.x], ".");
  }
});

test("ambient citizens patrol deterministically within three tiles of their post", () => {
  const terrain = Array.from({ length: 90 }, () => ".".repeat(120));
  for (const citizen of createTownAmbientNpcs(terrain)) {
    let current = citizen;
    for (let turn = 0; turn < 100; turn++) {
      const step = advanceTownAmbientNpc(current, terrain, turn);
      assert.deepEqual(advanceTownAmbientNpc(current, terrain, turn), step);
      assert.equal(terrain[step.y]?.[step.x], ".");
      assert.ok(Math.abs(step.x - citizen.homeX) <= 3);
      assert.ok(Math.abs(step.y - citizen.homeY) <= 3);
      current = step;
    }
  }
});

test("blocked terrain never spawns ambient citizens", () => {
  const terrain = Array.from({ length: 90 }, () => "#".repeat(120));
  assert.deepEqual(createTownAmbientNpcs(terrain), []);
});

test("service citizens remain beside their matching landmark, not in a random ring", () => {
  const expected = new Map([
    [-1, [37, 35]], [-7, [50, 34]], [-3, [42, 65]],
    [-4, [97, 34]], [-5, [79, 63]], [-6, [80, 34]],
  ]);
  const citizens = createTownAmbientNpcs(TOWN_SQUARE_TERRAIN);
  for (const citizen of citizens) {
    assert.deepEqual([citizen.x, citizen.y], expected.get(citizen.id));
    assert.equal(citizen.x, citizen.homeX);
    assert.equal(citizen.y, citizen.homeY);
  }
});
