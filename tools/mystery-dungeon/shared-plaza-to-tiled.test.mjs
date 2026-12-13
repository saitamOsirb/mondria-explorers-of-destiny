import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { buildSharedPlazaTiled, collisionRectangles, terrainRows } from "./shared-plaza-to-tiled.mjs";

const SOURCE = new URL("../../server/test/compat/src/mondria-explorers-of-destiny/contexts/expeditions/town/town-square-terrain.ts", import.meta.url);

test("Tiled city exports the same obstacles as authoritative server terrain", () => {
  const rows = terrainRows(readFileSync(SOURCE, "utf8"));
  const rects = collisionRectangles(rows);
  const blocked = [...rows.join("")].filter(tile => tile === "#").length;
  const represented = rects.reduce((total, rect) =>
    total + rect.width / 8 * (rect.height / 8), 0);
  assert.equal(represented, blocked);
  assert.ok(rects.length < blocked);
  const map = buildSharedPlazaTiled(rows);
  assert.equal(map.width, 120);
  assert.equal(map.height, 90);
  assert.equal(map.layers[2].objects.length, 6);
  assert.equal(map.layers[3].objects.length, 1);
  assert.equal(map.layers[4].name, "Eventos de NPC");
  assert.equal(map.layers[4].objects.length, 6);
  const npcEvents = map.layers[4].objects.map(actor =>
    Object.fromEntries(actor.properties.map(property => [property.name, property.value])));
  assert.deepEqual(npcEvents.map(actor => actor.evento).sort(),
    ["kecleon", "pelipper", "kangaskhan", "wigglytuff", "gulpin", "persian"].sort());
});

test("refuses malformed masks and blocked travel entrances", () => {
  assert.throws(() => terrainRows(""), /120×90/);
  const rows = terrainRows(readFileSync(SOURCE, "utf8"));
  rows[40] = rows[40].slice(0, 64) + "#" + rows[40].slice(65);
  assert.throws(() => terrainRows(rows.map(row => JSON.stringify(row)).join(",\n")), /Entrada bloqueada/);
});
