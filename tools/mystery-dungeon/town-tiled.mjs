import { constants } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const WIDTH = 36;
const HEIGHT = 22;
const VISUAL_LAYERS = ["Suelo", "Detalles", "Primer plano"];
const POINTS = {
  inicio: [18, 15], base: [8, 8], shops: [27, 8], post: [14, 7],
  mailbox: [7, 18], dojo: [27, 15], expeditions: [18, 19],
};
const INITIAL_TERRAIN = [
  "####################################",
  "####################################",
  "##................................##",
  "##.#........PPPP=====..........##.##",
  "##.#.BBBBBB.PPPP=====.#.SSSSSSS##.##",
  "##.#.BBBBBB.PPPP=====.#.SSSSSSS##.##",
  "##.#.BBBBBB.PPPP=====.#.SSSSSSS##.##",
  "##...BBBBBB.....=====...SSSSSSS...##",
  "##...===........=====.....===.....##",
  "##...===........=====.....===.....##",
  "##.==============~~~=============.##",
  "##.==============~~~=============.##",
  "##.==============================.##",
  "##......===.....=====.....===.###.##",
  "##......===.....=====.....===.###.##",
  "##..#MMMM==.....=====.....===.....##",
  "##..#MMMM==..##.=====...DDDDDDD...##",
  "##..#MMMM==..##.=====...DDDDDDD...##",
  "##...........##.=====...DDDDDDD...##",
  "##..............=EEE=...DDDDDDD...##",
  "####################################",
  "####################################",
];

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function pngSize(bytes) {
  requireValue(bytes.length >= 33 && bytes.subarray(0, 8).equals(
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
    bytes.readUInt32BE(8) === 13 && bytes.toString("ascii", 12, 16) === "IHDR",
  "El atlas debe ser un archivo PNG con cabecera IHDR válida.");
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  requireValue(width > 0 && height > 0 && width <= 4096 && height <= 4096,
    "El atlas debe medir como máximo 4096 × 4096 píxeles.");
  return { width, height };
}

const objectLayer = (id, name, objects) => ({
  id, name, type: "objectgroup", draworder: "topdown", opacity: 1, visible: true,
  x: 0, y: 0, objects,
});

export function createTownMap(image, atlas, size = 16) {
  requireValue([8, 16, 24, 32].includes(size), "Usa tiles de 8, 16, 24 o 32 píxeles.");
  requireValue(atlas.width % size === 0 && atlas.height % size === 0,
    "El ancho y el alto del atlas deben ser múltiplos del tamaño del tile.");
  let id = 1;
  const blocks = INITIAL_TERRAIN.flatMap((line, y) => {
    const objects = [];
    for (let x = 0; x < line.length;) {
      if (".=E".includes(line[x])) { x++; continue; }
      const start = x++;
      while (x < line.length && !".=E".includes(line[x])) x++;
      objects.push({ id: id++, x: start * size, y: y * size,
        width: (x - start) * size, height: size, rotation: 0, visible: true });
    }
    return objects;
  });
  const points = Object.entries(POINTS).map(([name, [x, y]]) => ({
    id: id++, name, point: true, x: x * size, y: y * size, width: 0, height: 0,
    rotation: 0, visible: true,
  }));
  const layers = VISUAL_LAYERS.map((name, index) => ({
    id: index + 1, name, type: "tilelayer", opacity: 1, visible: true,
    x: 0, y: 0, width: WIDTH, height: HEIGHT, data: Array(WIDTH * HEIGHT).fill(0),
  }));
  const columns = atlas.width / size;
  return {
    type: "map", version: "1.10", orientation: "orthogonal", renderorder: "right-down",
    infinite: false, width: WIDTH, height: HEIGHT, tilewidth: size, tileheight: size,
    nextlayerid: 6, nextobjectid: id,
    layers: [...layers, objectLayer(4, "Colisiones", blocks), objectLayer(5, "Entradas", points)],
    tilesets: [{
      firstgid: 1, name: "Atlas de la ciudad", image, imagewidth: atlas.width,
      imageheight: atlas.height, columns, tilecount: columns * (atlas.height / size),
      tilewidth: size, tileheight: size, margin: 0, spacing: 0,
    }],
  };
}

function findLayer(map, name, type) {
  const matches = map.layers.filter(layer => layer?.name === name);
  requireValue(matches.length === 1 && matches[0].type === type,
    "El mapa necesita una capa «" + name + "» de tipo " + type + ".");
  const layer = matches[0];
  requireValue([layer.x, layer.y, layer.offsetx, layer.offsety].every(value => (value ?? 0) === 0),
    "Mantén la capa «" + name + "» sin desplazamiento.");
  return layer;
}

export function prepareTownPack(map, atlas) {
  requireValue(map?.orientation === "orthogonal" && map.infinite === false &&
    map.width === WIDTH && map.height === HEIGHT && Array.isArray(map.layers),
  "Usa un mapa ortogonal finito de 36 × 22 casillas.");
  const size = map.tilewidth;
  requireValue([8, 16, 24, 32].includes(size) && map.tileheight === size,
    "El mapa debe usar tiles cuadrados de 8, 16, 24 o 32 píxeles.");
  const tileset = map.tilesets?.[0];
  const columns = atlas.width / size;
  const tileCount = columns * (atlas.height / size);
  requireValue(map.tilesets?.length === 1 && tileset.firstgid === 1 && !tileset.source &&
    tileset.imagewidth === atlas.width && tileset.imageheight === atlas.height &&
    tileset.columns === columns && tileset.tilecount === tileCount &&
    Number.isInteger(columns) && Number.isInteger(atlas.height / size) &&
    tileset.tilewidth === size && tileset.tileheight === size &&
    !tileset.spacing && !tileset.margin && !tileset.tileoffset,
  "El mapa debe incluir un único tileset embebido, compacto y del mismo tamaño que su PNG.");

  const layers = VISUAL_LAYERS.map(name => {
    const layer = findLayer(map, name, "tilelayer");
    requireValue(layer.width === WIDTH && layer.height === HEIGHT &&
      Array.isArray(layer.data) && layer.data.length === WIDTH * HEIGHT &&
      layer.data.every(gid => Number.isInteger(gid) && gid >= 0 && gid <= 0xffffffff &&
        (gid === 0 || ((gid & 0x10000000) === 0 && (gid & 0x0fffffff) > 0 &&
          (gid & 0x0fffffff) <= tileCount))),
    "La capa «" + name + "» debe contener IDs de tiles válidos en JSON sin compresión.");
    const opacity = layer.opacity ?? 1;
    requireValue(Number.isFinite(opacity) && opacity >= 0 && opacity <= 1,
      "La capa «" + name + "» tiene una opacidad inválida.");
    return { name, visible: layer.visible !== false, opacity, data: layer.data };
  });

  const collision = Array.from({ length: HEIGHT }, () => Array(WIDTH).fill("."));
  const gridValue = value => Number.isInteger(value) && value >= 0 && value % size === 0;
  const blocks = findLayer(map, "Colisiones", "objectgroup").objects;
  requireValue(Array.isArray(blocks), "La capa Colisiones debe contener objetos.");
  for (const block of blocks) {
    requireValue(!block.point && !block.ellipse && !block.polygon && !block.polyline &&
      !block.gid && !block.text && !block.template && !block.rotation &&
      [block.x, block.y, block.width, block.height].every(gridValue) &&
      block.width > 0 && block.height > 0 &&
      block.x + block.width <= WIDTH * size && block.y + block.height <= HEIGHT * size,
    "Las colisiones deben ser rectángulos sin giro, alineados a la cuadrícula y dentro del mapa.");
    for (let y = block.y / size; y < (block.y + block.height) / size; y++) {
      for (let x = block.x / size; x < (block.x + block.width) / size; x++) collision[y][x] = "#";
    }
  }

  const entrances = Object.create(null);
  const objects = findLayer(map, "Entradas", "objectgroup").objects;
  requireValue(Array.isArray(objects), "La capa Entradas debe contener objetos.");
  for (const object of objects) {
    requireValue(Object.hasOwn(POINTS, object.name) && !Object.hasOwn(entrances, object.name) &&
      object.point === true && !object.rotation && gridValue(object.x) && gridValue(object.y),
    "Usa un punto alineado por destino con los nombres de la plantilla.");
    const x = object.x / size;
    const y = object.y / size;
    requireValue(collision[y]?.[x] === ".", "La entrada «" + object.name + "» debe estar en una casilla transitable.");
    entrances[object.name] = { x, y };
  }
  requireValue(Object.keys(entrances).length === Object.keys(POINTS).length,
    "Faltan uno o más puntos de entrada.");
  const spawn = entrances.inicio;
  delete entrances.inicio;
  const queue = [[spawn.x, spawn.y]];
  const seen = new Set([spawn.y * WIDTH + spawn.x]);
  for (const [x, y] of queue) {
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = x + dx, ny = y + dy, key = ny * WIDTH + nx;
      if (collision[ny]?.[nx] !== "." || seen.has(key)) continue;
      queue.push([nx, ny]);
      seen.add(key);
    }
  }
  for (const [name, { x, y }] of Object.entries(entrances)) {
    requireValue(seen.has(y * WIDTH + x), "No se puede caminar desde Inicio hasta «" + name + "».");
  }
  return {
    version: 1, width: WIDTH, height: HEIGHT, tileSize: size,
    tileset: { image: "tileset.png", columns, tileCount, ...atlas },
    layers, collision: collision.map(row => row.join("")), spawn, entrances,
  };
}

async function saveJson(path, body, flag = "w") {
  await writeFile(path, JSON.stringify(body, null, 2) + "\n", { encoding: "utf8", flag });
}

async function main([command, input, output, size, ...extra]) {
  requireValue(input && output && !extra.length &&
    (command === "crear" || (command === "exportar" && size === undefined)),
  "Uso:\n  node town-tiled.mjs crear <tileset.png> <ciudad.tmj> [tamaño]\n" +
    "  node town-tiled.mjs exportar <ciudad.tmj> <directorio>");
  const target = resolve(output);
  if (command === "crear") {
    requireValue(target.toLowerCase().endsWith(".tmj"), "La salida de Tiled debe terminar en .tmj.");
    const source = resolve(input);
    const image = basename(target, ".tmj") + "-tileset.png";
    const map = createTownMap(image, pngSize(await readFile(source)), size ? Number(size) : 16);
    await mkdir(dirname(target), { recursive: true });
    if (source !== join(dirname(target), image)) {
      await copyFile(source, join(dirname(target), image), constants.COPYFILE_EXCL);
    }
    await saveJson(target, map, "wx");
    return;
  }
  const source = resolve(input);
  const map = JSON.parse(await readFile(source, "utf8"));
  const image = map?.tilesets?.[0]?.image;
  requireValue(typeof image === "string" && /^[^/\\:\u0000]+\.png$/iu.test(image),
    "El PNG del tileset debe estar al lado del archivo TMJ.");
  const atlas = join(dirname(source), image);
  const pack = prepareTownPack(map, pngSize(await readFile(atlas)));
  await mkdir(target, { recursive: true });
  if (atlas !== join(target, "tileset.png")) await copyFile(atlas, join(target, "tileset.png"));
  await saveJson(join(target, "town-pack.json"), pack);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
