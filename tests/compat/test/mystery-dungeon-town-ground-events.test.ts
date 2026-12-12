import assert from "node:assert/strict";
import test from "node:test";
import { nearestTownGroundInteraction, TOWN_GROUND_PORTALS } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/town/town-ground-events.js";
import { TOWN_SQUARE_TERRAIN } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/town/town-square-terrain.js";

test("the ground-map portals occupy walkable server tiles", () => {
  assert.equal(TOWN_GROUND_PORTALS.length, 6);
  assert.equal(new Set(TOWN_GROUND_PORTALS.map(x => x.place)).size, 6);
  for (const portal of TOWN_GROUND_PORTALS) {
    assert.equal(TOWN_SQUARE_TERRAIN[portal.y]?.[portal.x], ".", portal.place);
    assert.deepEqual(nearestTownGroundInteraction(portal.x, portal.y, []),
      { kind: "portal", id: portal.place, place: portal.place });
  }
});

test("interactions are proximity-limited and never use caller-supplied targets", () => {
  assert.equal(nearestTownGroundInteraction(64, 40, []), null);
  assert.equal(nearestTownGroundInteraction(-1, 40, []), null);
  assert.equal(nearestTownGroundInteraction(3.5, 41, []), null);
  assert.equal(nearestTownGroundInteraction(50, 50, [{ id: -1, x: 100, y: 50 }]), null);
  assert.deepEqual(nearestTownGroundInteraction(37, 36, [{ id: -1, x: 38, y: 36 }]),
    { kind: "npc", id: "kecleon", place: "shops" });
  assert.deepEqual(nearestTownGroundInteraction(37, 36, [{ id: -999, x: 37, y: 36 }]),
    { kind: "portal", id: "shops", place: "shops" });
});

test("Rescue Team Square keepers offer the correct service, not an unrelated screen", () => {
  const services = [
    [-1, "kecleon", "shops"],
    [-7, "kecleon-wares", "wares"],
    [-3, "kangaskhan", "storage"],
    [-4, "wigglytuff", "friend-areas"],
    [-5, "gulpin", "moves"],
    [-6, "persian", "bank"],
  ] as const;
  for (const [id,npc,place] of services) {
    const event=nearestTownGroundInteraction(60, 50, [{id,x:60,y:50}]);
    assert.deepEqual(event,{kind:"npc",id:npc,place});
  }
});
