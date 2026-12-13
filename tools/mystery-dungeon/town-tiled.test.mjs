import assert from "node:assert/strict";
import { test } from "node:test";
import { createTownMap, prepareTownPack } from "./town-tiled.mjs";

const atlas = { width: 64, height: 32 };
const template = () => createTownMap("atlas.png", atlas, 16);
const layer = (map, name) => map.layers.find(entry => entry.name === name);

test("a Tiled round trip retains painting, transforms, collision and entrance positions", () => {
  const map = template();
  layer(map, "Suelo").data[0] = 1;
  layer(map, "Detalles").data[25] = 0x80000008;
  layer(map, "Primer plano").opacity = 0.5;
  const pack = prepareTownPack(JSON.parse(JSON.stringify(map)), atlas);
  assert.deepEqual(pack.spawn, { x: 18, y: 15 });
  assert.deepEqual(pack.entrances.expeditions, { x: 18, y: 19 });
  assert.equal(Object.keys(pack.entrances).length, 6);
  assert.equal(pack.collision[10][18], "#");
  assert.equal(pack.collision[12][18], ".");
  assert.equal(pack.layers[0].data[0], 1);
  assert.equal(pack.layers[1].data[25], 0x80000008);
  assert.equal(pack.layers[2].opacity, 0.5);
});

test("rejects missing tiles and collision shapes that are not aligned to the map", () => {
  const invalidTile = template();
  layer(invalidTile, "Suelo").data[0] = 9;
  assert.throws(() => prepareTownPack(invalidTile, atlas), /IDs de tiles/);

  const invalidCollision = template();
  layer(invalidCollision, "Colisiones").objects[0].x++;
  assert.throws(() => prepareTownPack(invalidCollision, atlas), /alineados/);
});

test("rejects an entrance cut off from the spawn by collision", () => {
  const map = template();
  const blocks = layer(map, "Colisiones").objects;
  for (const [x, y] of [[18, 14], [18, 16], [17, 15], [19, 15]]) {
    blocks.push({ x: x * 16, y: y * 16, width: 16, height: 16 });
  }
  assert.throws(() => prepareTownPack(map, atlas), /No se puede caminar/);
});
