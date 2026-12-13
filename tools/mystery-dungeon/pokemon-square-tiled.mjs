#!/usr/bin/env node
/** Lossless, editable Tiled conversion of the user-supplied Pokémon Square rip.
 * No generic empty-template map and no baked image layer: Suelo is actual 8x8
 * tiles and the atlas is deduplicated from the visible city pixels. */
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { encodeGroundPng } from "./ground-background-renderer.mjs";
import { decodeSquarePng, SOURCE_RECT, MAP_WIDTH, MAP_HEIGHT, TILE,
  squareSheetMask, squareSheetEntrances, connectedWalkability } from "./pokemon-square-sheet.mjs";

const COLS = MAP_WIDTH / TILE;
const ROWS = MAP_HEIGHT / TILE;
const ATLAS_COLUMNS = 32;
const TILE_BYTES = TILE * TILE * 4;
const LAYERS = ["Suelo", "Detalles", "Primer plano"];
const ENTRANCE_NAMES = ["base", "mailbox", "kecleon-shop", "kecleon-wares",
  "pelipper", "dojo", "pond", "expeditions"];

function requireValue(ok, message) { if (!ok) throw new Error(message); }
const index = (x, y, width) => (y * width + x) * 4;

/** Normalize the 958x719 art rectangle into the same 960x720 pixel space
 * used by the multiplayer collision grid. Nearest-neighbour only. */
export function normalizeSquareImage(bytes) {
  const image = decodeSquarePng(bytes);
  requireValue(image.width === 1064 && image.height === 1007,
    "Se necesita la hoja original RGB de 1064 × 1007 píxeles.");
  const pixels = Buffer.alloc(MAP_WIDTH * MAP_HEIGHT * 4);
  for (let y = 0; y < MAP_HEIGHT; y++) {
    const sy = SOURCE_RECT.y + Math.floor(y * SOURCE_RECT.height / MAP_HEIGHT);
    for (let x = 0; x < MAP_WIDTH; x++) {
      const sx = SOURCE_RECT.x + Math.floor(x * SOURCE_RECT.width / MAP_WIDTH);
      const src = (sy * image.width + sx) * image.channels;
      const dest = index(x, y, MAP_WIDTH);
      image.pixels.copy(pixels, dest, src, src + 3);
      pixels[dest + 3] = 255;
    }
  }
  return { width: MAP_WIDTH, height: MAP_HEIGHT, pixels };
}

export function tileizeSquare(image) {
  requireValue(image.width === MAP_WIDTH && image.height === MAP_HEIGHT &&
    Buffer.isBuffer(image.pixels) && image.pixels.length === MAP_WIDTH * MAP_HEIGHT * 4,
  "La imagen normalizada debe tener 960 × 720 píxeles RGBA.");
  const tiles = [], unique = new Map(), data = [];
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
    const tile = Buffer.alloc(TILE_BYTES);
    for (let py = 0; py < TILE; py++) {
      const src = index(tx * TILE, ty * TILE + py, MAP_WIDTH);
      image.pixels.copy(tile, py * TILE * 4, src, src + TILE * 4);
    }
    const digest = createHash("sha256").update(tile).digest("hex");
    let gid = unique.get(digest);
    if (gid === undefined) {
      gid = tiles.length + 1;
      tiles.push(tile);
      unique.set(digest, gid);
    }
    data.push(gid);
  }
  const rows = Math.ceil(tiles.length / ATLAS_COLUMNS);
  const atlasWidth = ATLAS_COLUMNS * TILE, atlasHeight = rows * TILE;
  const rgba = Buffer.alloc(atlasWidth * atlasHeight * 4);
  tiles.forEach((tile, id) => {
    const x = (id % ATLAS_COLUMNS) * TILE;
    const y = Math.floor(id / ATLAS_COLUMNS) * TILE;
    for (let py = 0; py < TILE; py++) {
      const dest = index(x, y + py, atlasWidth);
      tile.copy(rgba, dest, py * TILE * 4, (py + 1) * TILE * 4);
    }
  });
  return { data, tileCount: tiles.length, atlasWidth, atlasHeight,
    atlas: encodeGroundPng(atlasWidth, atlasHeight, rgba) };
}

/** RLE across x followed by merging identical runs vertically. This reduces
 * the many solid tiles to editable collision rectangles in Tiled. */
export function maskRectangles(rows) {
  requireValue(rows.length === ROWS && rows.every(row => /^[01]{120}$/.test(row)),
    "Máscara inválida: se requieren 120 × 90 bits.");
  const completed = [], active = new Map();
  for (let y = 0; y < ROWS; y++) {
    const next = new Map();
    for (let x = 0; x < COLS;) {
      if (rows[y][x] === "0") { x++; continue; }
      const begin = x++;
      while (x < COLS && rows[y][x] === "1") x++;
      const key = `${begin}:${x}`;
      const old = active.get(key);
      next.set(key, old ? { ...old, height: old.height + TILE } :
        { x: begin * TILE, y: y * TILE, width: (x - begin) * TILE, height: TILE });
    }
    for (const [key, rect] of active) if (!next.has(key)) completed.push(rect);
    active.clear();
    for (const [key, rect] of next) active.set(key, rect);
  }
  completed.push(...active.values());
  return completed;
}

/** Keep the painted entrance markers on the connected road network.
 * The art-derived conservative mask can mark some thresholds as solid. */
export function walkableEntrancePoints(mask, entryData) {
  const reachable = connectedWalkability(mask.rows, entryData.spawn);
  requireValue(mask.rows[Math.floor(entryData.spawn[1] / TILE)]?.[
    Math.floor(entryData.spawn[0] / TILE)] === "0", "El inicio debe ser transitable.");
  const snap = entry => {
    const tx = Math.floor(entry.x / TILE), ty = Math.floor(entry.y / TILE);
    let closest;
    for (const key of reachable) {
      const x = key % COLS, y = Math.floor(key / COLS);
      if (mask.rows[y]?.[x] !== "0") continue;
      const distance = (x - tx) ** 2 + (y - ty) ** 2;
      if (!closest || distance < closest.distance)
        closest = { x: x * TILE, y: y * TILE, distance };
    }
    requireValue(closest, `No hay entrada transitable para ${entry.name}.`);
    return { ...entry, x: closest.x, y: closest.y };
  };
  return [snap({ name: "inicio", x: entryData.spawn[0], y: entryData.spawn[1] }),
    ...entryData.entrances.map(item => snap({ ...item, name: item.id }))];
}

const tileLayer = (name, id, data) => ({
  id, name, type: "tilelayer", width: COLS, height: ROWS, x: 0, y: 0,
  opacity: 1, visible: true, data,
});
const objectLayer = (name, id, objects) => ({
  id, name, type: "objectgroup", draworder: "topdown",
  x: 0, y: 0, opacity: 1, visible: true, objects,
});

export function buildSquareTiledMap(tiles, mask, entryData) {
  const rectangles = maskRectangles(mask.rows);
  let objectId = 1;
  const collisionObjects = rectangles.map(rect => ({ id: objectId++, name: "Bloqueado",
    rotation: 0, visible: true, ...rect }));
  const objects = walkableEntrancePoints(mask, entryData)
    .map(entry => ({ id: objectId++, name: entry.name, point: true,
      x: Math.floor(entry.x / TILE) * TILE, y: Math.floor(entry.y / TILE) * TILE,
      width: 0, height: 0, rotation: 0, visible: true,
      properties: entry.radius ? [{ name: "radio", type: "int", value: entry.radius }] : [] }));
  return {
    type: "map", version: "1.10", tiledversion: "1.11.2", orientation: "orthogonal",
    renderorder: "right-down", infinite: false, width: COLS, height: ROWS,
    tilewidth: TILE, tileheight: TILE, nextlayerid: 6, nextobjectid: objectId,
    properties: [{ name: "origen", type: "string", value: "Hoja de Pokémon Square aportada por el usuario" },
      { name: "colisiones", type: "string", value: "Estimadas visualmente; no oficiales del ROM" }],
    layers: [tileLayer("Suelo", 1, tiles.data),
      tileLayer("Detalles", 2, Array(COLS * ROWS).fill(0)),
      tileLayer("Primer plano", 3, Array(COLS * ROWS).fill(0)),
      objectLayer("Colisiones", 4, collisionObjects), objectLayer("Entradas", 5, objects)],
    tilesets: [{ firstgid: 1, name: "Pokémon Square — tiles editables",
      image: "pokemon-square-tileset.png", imagewidth: tiles.atlasWidth,
      imageheight: tiles.atlasHeight, columns: ATLAS_COLUMNS,
      tilecount: tiles.tileCount, tilewidth: TILE, tileheight: TILE,
      margin: 0, spacing: 0 }],
  };
}

function layer(map, name, type) {
  const matches = map.layers?.filter(item => item.name === name);
  requireValue(matches?.length === 1 && matches[0].type === type,
    `Falta la capa «${name}» de tipo ${type}.`);
  return matches[0];
}

function decodeRGBA(bytes) {
  const image = decodeSquarePng(bytes);
  const rgba = Buffer.alloc(image.width * image.height * 4);
  for (let n = 0; n < image.width * image.height; n++) {
    const from = n * image.channels, to = n * 4;
    rgba[to] = image.pixels[from]; rgba[to + 1] = image.pixels[from + 1];
    rgba[to + 2] = image.pixels[from + 2];
    rgba[to + 3] = image.channels === 4 ? image.pixels[from + 3] : 255;
  }
  return { width: image.width, height: image.height, rgba };
}

/** Composite Tiled tile layers into a runtime-ready 960x720 PNG. Horizontal,
 * vertical and diagonal Tiled tile flip flags are supported. */
export function renderTiledLayers(map, tilesetBytes) {
  const atlas = decodeRGBA(tilesetBytes);
  const tileset = map.tilesets?.[0];
  requireValue(map.width === COLS && map.height === ROWS && map.tilewidth === TILE &&
    map.tileheight === TILE && !map.infinite && map.orientation === "orthogonal",
    "El proyecto Tiled debe seguir siendo ortogonal de 120 × 90, con tiles de 8 × 8.");
  requireValue(map.tilesets?.length === 1 && tileset.firstgid === 1 &&
    !tileset.source && tileset.columns === ATLAS_COLUMNS &&
    tileset.imagewidth === atlas.width && tileset.imageheight === atlas.height &&
    tileset.tilewidth === TILE && tileset.tileheight === TILE &&
    Number.isInteger(tileset.tilecount) && tileset.tilecount > 0 &&
    tileset.tilecount <= ATLAS_COLUMNS * atlas.height / TILE,
    "Tileset incorrecto: conserva pokemon-square-tileset.png al lado del TMJ.");
  const out = Buffer.alloc(MAP_WIDTH * MAP_HEIGHT * 4);
  for (const name of LAYERS) {
    const item = layer(map, name, "tilelayer");
    requireValue(item.width === COLS && item.height === ROWS &&
      Array.isArray(item.data) && item.data.length === COLS * ROWS &&
      item.data.every(gid => Number.isInteger(gid) && gid >= 0 && gid <= 0xffffffff),
      `La capa ${name} debe usar IDs numéricos sin compresión.`);
    if (item.visible === false) continue;
    const opacity = item.opacity ?? 1;
    requireValue(Number.isFinite(opacity) && opacity >= 0 && opacity <= 1,
      `Opacidad no válida en ${name}.`);
    for (let tileY = 0; tileY < ROWS; tileY++) for (let tileX = 0; tileX < COLS; tileX++) {
      const rawGid = item.data[tileY * COLS + tileX] >>> 0;
      const gid = rawGid & 0x0fffffff;
      if (!gid) continue;
      requireValue(!(rawGid & 0x10000000) && gid <= tileset.tilecount,
        `Tile fuera del atlas en ${name}.`);
      const flipH = !!(rawGid & 0x80000000);
      const flipV = !!(rawGid & 0x40000000);
      const diagonal = !!(rawGid & 0x20000000);
      const aX = ((gid - 1) % ATLAS_COLUMNS) * TILE;
      const aY = Math.floor((gid - 1) / ATLAS_COLUMNS) * TILE;
      for (let py = 0; py < TILE; py++) for (let px = 0; px < TILE; px++) {
        let sx = px, sy = py;
        if (diagonal) [sx, sy] = [sy, sx];
        if (flipH) sx = TILE - 1 - sx;
        if (flipV) sy = TILE - 1 - sy;
        const src = index(aX + sx, aY + sy, atlas.width);
        const dst = index(tileX * TILE + px, tileY * TILE + py, MAP_WIDTH);
        const alpha = atlas.rgba[src + 3] / 255 * opacity;
        if (alpha <= 0) continue;
        const previous = out[dst + 3] / 255;
        const total = alpha + previous * (1 - alpha);
        if (total <= 0) continue;
        for (let c = 0; c < 3; c++) out[dst + c] = Math.round(
          (atlas.rgba[src + c] * alpha + out[dst + c] * previous * (1 - alpha)) / total);
        out[dst + 3] = Math.round(total * 255);
      }
    }
  }
  return encodeGroundPng(MAP_WIDTH, MAP_HEIGHT, out);
}

export function extractTiledGameplay(map) {
  const rectangles = layer(map, "Colisiones", "objectgroup").objects;
  requireValue(Array.isArray(rectangles), "Colisiones debe contener objetos rectangulares.");
  const cells = Array.from({ length: ROWS }, () => Array(COLS).fill("0"));
  const grid = value => Number.isInteger(value) && value >= 0 && value % TILE === 0;
  for (const rect of rectangles) {
    requireValue(!rect.point && !rect.ellipse && !rect.polyline && !rect.polygon &&
      !rect.gid && !rect.rotation && [rect.x, rect.y, rect.width, rect.height].every(grid) &&
      rect.width > 0 && rect.height > 0 && rect.x + rect.width <= MAP_WIDTH &&
      rect.y + rect.height <= MAP_HEIGHT, "Colisión inválida; usa rectángulos de 8 px sin rotación.");
    for (let y = rect.y / TILE; y < (rect.y + rect.height) / TILE; y++)
      for (let x = rect.x / TILE; x < (rect.x + rect.width) / TILE; x++) cells[y][x] = "1";
  }
  const rows = cells.map(row => row.join(""));
  const points = layer(map, "Entradas", "objectgroup").objects;
  requireValue(Array.isArray(points), "Entradas debe contener puntos.");
  const names = [...ENTRANCE_NAMES, "inicio"];
  const found = new Map();
  for (const object of points) {
    requireValue(names.includes(object.name) && !found.has(object.name) &&
      object.point === true && !object.rotation && grid(object.x) && grid(object.y) &&
      object.x < MAP_WIDTH && object.y < MAP_HEIGHT,
      "Los puntos de Entradas deben tener nombres únicos y alinearse a 8 px.");
    const x = object.x + TILE / 2, y = object.y + TILE / 2;
    requireValue(rows[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] === "0",
      `La entrada ${object.name} está bloqueada.`);
    const rad = object.properties?.find(p => p.name === "radio")?.value ?? 36;
    requireValue(Number.isInteger(rad) && rad >= 5 && rad <= 100,
      `Radio inválido en ${object.name}.`);
    found.set(object.name, { id: object.name, x, y, radius: rad });
  }
  requireValue(found.size === names.length, "Faltan puntos; se requiere inicio y las ocho entradas.");
  const spawn = found.get("inicio");
  const connected = connectedWalkability(rows, [spawn.x, spawn.y]);
  for (const [name, location] of found) {
    requireValue(connected.has(Math.floor(location.y / TILE) * COLS + Math.floor(location.x / TILE)),
      `La entrada ${name} no tiene un camino desde Inicio.`);
  }
  const blockedCount = rows.join("").replaceAll("0", "").length;
  return { mask: { widthTiles: COLS, heightTiles: ROWS,
      source: "Tiled editable; visual approximation, not ROM BMA",
      blockedCount, walkableCount: COLS * ROWS - blockedCount, rows },
    entrances: { schemaVersion: 2, source: "Tiled user-edited positions",
      spawn: [spawn.x, spawn.y], entrances: ENTRANCE_NAMES.map(name => found.get(name)) },
    terrain: rows.map(row => row.replaceAll("0", ".").replaceAll("1", "#")) };
}

async function createFromRip(inputPath, outputDir) {
  const bytes = await readFile(inputPath);
  const image = normalizeSquareImage(bytes);
  const tiles = tileizeSquare(image);
  const map = buildSquareTiledMap(tiles, squareSheetMask(bytes), squareSheetEntrances());
  await mkdir(outputDir, { recursive: true });
  // Never silently overwrite an edited Tiled project.
  await writeFile(join(outputDir, "pokemon-square-tileset.png"), tiles.atlas, { flag: "wx" });
  await writeFile(join(outputDir, "PokemonSquare.tmj"), JSON.stringify(map, null, 2) + "\n", { flag: "wx" });
  console.log(`Mapa Tiled: ${COLS}×${ROWS}, ${tiles.tileCount} tiles únicos, ` +
    `${map.layers[3].objects.length} rectángulos de colisión`);
}

async function exportEdited(mapPath, outputDir) {
  const map = JSON.parse(await readFile(mapPath, "utf8"));
  const tilesetName = map.tilesets?.[0]?.image;
  requireValue(tilesetName === "pokemon-square-tileset.png",
    "Conserva pokemon-square-tileset.png junto al TMJ.");
  const atlas = await readFile(join(dirname(mapPath), tilesetName));
  const png = renderTiledLayers(map, atlas);
  const game = extractTiledGameplay(map);
  await mkdir(outputDir, { recursive: true });
  await writeFile(join(outputDir, "square-tiled.png"), png);
  await writeFile(join(outputDir, "collision-mask-tiled.json"), JSON.stringify(game.mask, null, 2) + "\n");
  await writeFile(join(outputDir, "entrances-tiled.json"), JSON.stringify(game.entrances, null, 2) + "\n");
  await writeFile(join(outputDir, "town-square-terrain.ts"),
    "// Exported from Tiled; synchronize with the client PNG and collision JSON.\n" +
    "export const TOWN_SQUARE_TERRAIN = [\n" +
    game.terrain.map(row => `  ${JSON.stringify(row)},`).join("\n") + "\n] as const;\n");
  console.log(`Exported ${basename(mapPath)}: ${game.mask.walkableCount} walkable tiles`);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [, , action, rawInput, rawOutput, ...extra] = process.argv;
  if (!rawInput || !rawOutput || extra.length || !["importar", "exportar"].includes(action)) {
    console.error("Uso: node pokemon-square-tiled.mjs importar <hoja.png> <carpeta-salida>\n" +
      "     node pokemon-square-tiled.mjs exportar <PokemonSquare.tmj> <carpeta-salida>");
    process.exitCode = 1;
  } else {
    const input = resolve(rawInput), output = resolve(rawOutput);
    const fn = action === "importar" ? createFromRip : exportEdited;
    fn(input, output).catch(err => { console.error(err.message); process.exitCode = 1; });
  }
}
