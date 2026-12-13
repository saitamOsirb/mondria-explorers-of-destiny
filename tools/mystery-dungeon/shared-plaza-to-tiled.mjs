#!/usr/bin/env node
/** Exports the existing authoritative Pokémon Square mask as editable Tiled JSON. */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_SOURCE = resolve(HERE, "../../server/test/compat/src/mondria-explorers-of-destiny/contexts/expeditions/town/town-square-terrain.ts");
const DEFAULT_OUTPUT = resolve(HERE, "shared-plaza.tmj");
const IMAGE = "../../client/public/ui/mystery-dungeon/official-square/square-sheet.png";
const WIDTH = 120, HEIGHT = 90, TILE = 8;
const ENTRANCES = [
  { name: "Base del equipo", kind: "base", x: 3, y: 41 },
  { name: "Mercado", kind: "shops", x: 37, y: 36 },
  { name: "Buzón", kind: "mailbox", x: 10, y: 41 },
  { name: "Correos", kind: "post", x: 115, y: 41 },
  { name: "Dojo", kind: "dojo", x: 65, y: 86 },
  { name: "Mazmorras", kind: "expeditions", x: 63, y: 64 },
];
// The server spawns these citizens on walkable cells near these anchors.
// Their wandering positions remain authoritative on the server.
const NPC_EVENTS = [
  { name: "Kecleon", event: "kecleon", destination: "shops", x: 37, y: 36 },
  { name: "Pelipper", event: "pelipper", destination: "post", x: 115, y: 41 },
  { name: "Kangaskhan", event: "kangaskhan", destination: "base", x: 3, y: 41 },
  { name: "Wigglytuff", event: "wigglytuff", destination: "dojo", x: 65, y: 86 },
  { name: "Gulpin", event: "gulpin", destination: "expeditions", x: 63, y: 64 },
  { name: "Persian", event: "persian", destination: "mailbox", x: 10, y: 41 },
];

export function terrainRows(source) {
  const rows = [...source.matchAll(/"([.#]{120})"/g)].map(match => match[1]);
  if (rows.length !== HEIGHT || rows.some(row => row.length !== WIDTH))
    throw new Error("El terreno de la plaza debe contener exactamente 120×90 casillas");
  for (const point of [{ x: 64, y: 40 }, ...ENTRANCES])
    if (rows[point.y]?.[point.x] !== ".")
      throw new Error("Entrada bloqueada: " + point.x + "," + point.y);
  return rows;
}

/** Merge contiguous blocked cells into Tiled rectangles, without altering gameplay data. */
export function collisionRectangles(rows) {
  const rectangles = [];
  let active = new Map();
  for (let y = 0; y < HEIGHT; y++) {
    const next = new Map();
    for (let x = 0; x < WIDTH;) {
      if (rows[y][x] !== "#") { x++; continue; }
      const start = x;
      while (x < WIDTH && rows[y][x] === "#") x++;
      const key = start + ":" + x;
      const prior = active.get(key);
      const box = prior ?? { x: start * TILE, y: y * TILE,
        width: (x - start) * TILE, height: 0 };
      box.height += TILE;
      next.set(key, box);
    }
    for (const [key, box] of active)
      if (!next.has(key)) rectangles.push(box);
    active = next;
  }
  rectangles.push(...active.values());
  return rectangles;
}

export function buildSharedPlazaTiled(rows) {
  let nextObjectId = 1;
  const object = (name, type, x, y, width = 0, height = 0) => ({
    id: nextObjectId++, name, type, x, y, width, height,
    point: width === 0 && height === 0, rotation: 0, visible: true,
  });
  const collisionObjects = collisionRectangles(rows).map(box =>
    object("Colisión", "solid", box.x, box.y, box.width, box.height));
  const entryObjects = ENTRANCES.map(entry => ({
    ...object(entry.name, "entrance", entry.x * TILE + TILE / 2,
      entry.y * TILE + TILE / 2),
    properties: [{ name: "destino", type: "string", value: entry.kind }],
  }));
  const npcObjects = NPC_EVENTS.map(npc => ({
    ...object(npc.name, "npc-event", npc.x * TILE + TILE / 2,
      npc.y * TILE + TILE / 2),
    properties: [
      { name: "evento", type: "string", value: npc.event },
      { name: "destino", type: "string", value: npc.destination },
    ],
  }));
  const spawn = object("Inicio del jugador", "spawn", 64 * TILE + TILE / 2,
    40 * TILE + TILE / 2);
  const layer = (id, name, objects, visible) => ({
    id, name, type: "objectgroup", draworder: "topdown", opacity: 1,
    visible, x: 0, y: 0, objects,
  });
  return {
    type: "map", version: "1.10", tiledversion: "1.10.2", orientation: "orthogonal",
    renderorder: "right-down", width: WIDTH, height: HEIGHT,
    tilewidth: TILE, tileheight: TILE, infinite: false,
    compressionlevel: -1, nextlayerid: 6, nextobjectid: nextObjectId,
    properties: [
      { name: "idMapa", type: "string", value: "mondria-pokemon-square" },
      { name: "soloReferencia", type: "bool", value: true },
    ],
    layers: [
      { id: 1, name: "Escenario actual", type: "imagelayer", image: IMAGE,
        offsetx: -45, offsety: -24, opacity: 1, visible: true, x: 0, y: 0 },
      layer(2, "Colisiones del servidor", collisionObjects, false),
      layer(3, "Accesos", entryObjects, true),
      layer(4, "Aparición", [spawn], true),
      layer(5, "Eventos de NPC", npcObjects, true),
    ],
    tilesets: [],
  };
}

function main(args) {
  const command = args[0];
  if (command !== "--write" && command !== "--check")
    throw new Error("Uso: node shared-plaza-to-tiled.mjs --write|--check [origen.ts] [destino.tmj]");
  const source = resolve(args[1] ?? DEFAULT_SOURCE);
  const destination = resolve(args[2] ?? DEFAULT_OUTPUT);
  const rows = terrainRows(readFileSync(source, "utf8"));
  const content = JSON.stringify(buildSharedPlazaTiled(rows), null, 2) + "\n";
  if (command === "--check") {
    if (readFileSync(destination, "utf8") !== content)
      throw new Error("Tiled está desactualizado: regenera con --write");
    process.stdout.write("Tiled correcto: 120×90, accesos, NPC y colisiones sincronizados\n");
  } else {
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, content, "utf8");
    process.stdout.write("Mapa Tiled generado: " + destination + "\n");
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); }
  catch (error) { process.stderr.write(String(error) + "\n"); process.exitCode = 1; }
}
