var rules = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target2, all) => {
    for (var name in all)
      __defProp(target2, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key4 of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key4) && key4 !== except)
          __defProp(to, key4, { get: () => from[key4], enumerable: !(desc = __getOwnPropDesc(from, key4)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // <stdin>
  var stdin_exports = {};
  __export(stdin_exports, {
    applyCampaignExpedition: () => applyCampaignExpedition,
    beginCampaignExpedition: () => beginCampaignExpedition,
    beginCampaignRevisit: () => beginCampaignRevisit,
    beginThunderwaveExpedition: () => beginThunderwaveExpedition,
    beginMtSteelExpedition: () => beginMtSteelExpedition,
    campaignExpeditionView: () => campaignExpeditionView,
    campaignRevisitStages: () => campaignRevisitStages,
    finishCampaignRevisit: () => finishCampaignRevisit,
    normalizeCampaignRevisit: () => normalizeCampaignRevisit,
    withStoryCompanion: () => withStoryCompanion
  });

  // ../../shared/dungeon-stages-catalog.js
  var DUNGEON_STAGES = [
    { id: "tiny-woods", enemies: [16, 10, 43, 69], bosses: [], tint: "#7a9f51", roomChance: 0.76, objectiveEs: "Encuentra a Caterpie.", name: "Tiny Woods", nameEs: "Bosque Peque\xF1o", floors: 3, biome: "overgrown" },
    { id: "thunderwave-cave", enemies: [19, 100, 125, 29, 32], bosses: [], tint: "#668fcc", roomChance: 0.67, objectiveEs: "Rescata a Magnemite.", name: "Thunderwave Cave", nameEs: "Cueva Onda Trueno", floors: 5, biome: "moonstone" },
    { id: "mt-steel", enemies: [74, 304, 66, 95, 337], bosses: [227], tint: "#a6aeb6", roomChance: 0.66, objectiveEs: "Rescata a Diglett y derrota a Skarmory.", name: "Mt. Steel", nameEs: "Monte Acero", floors: 9, biome: "moonstone" },
    { id: "sinister-woods", enemies: [43, 69, 46, 48, 102], bosses: [94, 23, 308], tint: "#7968aa", roomChance: 0.87, objectiveEs: "Busca a Metapod y enfrenta al Equipo Meanies.", name: "Sinister Woods", nameEs: "Bosque Siniestro", floors: 13, biome: "overgrown" },
    { id: "silent-chasm", enemies: [193, 41, 102, 48, 46], bosses: [], tint: "#5a8873", roomChance: 0.59, objectiveEs: "Atraviesa la sima para ayudar a Jumpluff.", name: "Silent Chasm", nameEs: "Sima Silenciosa", floors: 9, biome: "overgrown" },
    { id: "mt-thunder", enemies: [100, 81, 239, 309, 25], bosses: [], tint: "#6b81d3", roomChance: 0.61, objectiveEs: "Llega hasta la cima del Monte Trueno.", name: "Mt. Thunder", nameEs: "Monte Trueno", floors: 10, biome: "moonstone" },
    { id: "mt-thunder-peak", enemies: [82, 125, 309], bosses: [145], tint: "#a99cde", roomChance: 0.68, objectiveEs: "Vence a Zapdos y ayuda a Shiftry.", name: "Mt. Thunder Peak", nameEs: "Cima del Monte Trueno", floors: 3, biome: "moonstone" },
    { id: "great-canyon", enemies: [207, 231, 66, 322, 84], bosses: [], tint: "#cd9261", roomChance: 0.58, objectiveEs: "Explora el Gran Ca\xF1\xF3n buscando pistas.", name: "Great Canyon", nameEs: "Gran Ca\xF1\xF3n", floors: 12, biome: "ember" },
    { id: "lapis-cave", enemies: [41, 42, 304, 95, 109], bosses: [], tint: "#537eb3", roomChance: 0.73, objectiveEs: "Escapa a trav\xE9s de Cueva Lapisl\xE1zuli.", name: "Lapis Cave", nameEs: "Cueva Lapisl\xE1zuli", floors: 14, biome: "moonstone" },
    { id: "mt-blaze", enemies: [218, 126, 58, 77, 322], bosses: [], tint: "#d27949", roomChance: 0.64, objectiveEs: "Asciende por el volc\xE1n.", name: "Mt. Blaze", nameEs: "Monte \xCDgneo", floors: 12, biome: "ember" },
    { id: "mt-blaze-peak", enemies: [218, 126, 240], bosses: [146], tint: "#eb9968", roomChance: 0.61, objectiveEs: "Derrota a Moltres para continuar.", name: "Mt. Blaze Peak", nameEs: "Cima del Monte \xCDgneo", floors: 3, biome: "ember" },
    { id: "frosty-forest", enemies: [220, 225, 215, 216, 221], bosses: [], tint: "#9cbed0", roomChance: 0.82, objectiveEs: "Cruza el bosque nevado.", name: "Frosty Forest", nameEs: "Bosque Helado", floors: 9, biome: "overgrown" },
    { id: "frosty-grotto", enemies: [220, 221, 215], bosses: [144], tint: "#a3d2ea", roomChance: 0.65, objectiveEs: "Calma a Articuno y contin\xFAa.", name: "Frosty Grotto", nameEs: "Gruta Helada", floors: 5, biome: "moonstone" },
    { id: "mt-freeze", enemies: [361, 364, 333, 334, 361], bosses: [], tint: "#8ea9d3", roomChance: 0.55, objectiveEs: "Alcanza la cumbre del Monte Hielo.", name: "Mt. Freeze", nameEs: "Monte Hielo", floors: 15, biome: "moonstone" },
    { id: "mt-freeze-peak", enemies: [362, 365, 225], bosses: [], tint: "#c3d5e4", roomChance: 0.62, objectiveEs: "Encuentra a Ninetales.", name: "Mt. Freeze Peak", nameEs: "Cima del Monte Hielo", floors: 5, biome: "moonstone" },
    { id: "magma-cavern", enemies: [218, 219, 75, 76, 112], bosses: [], tint: "#c75c4b", roomChance: 0.54, objectiveEs: "Baja hasta las profundidades de la caverna.", name: "Magma Cavern", nameEs: "Caverna Magma", floors: 23, biome: "ember" },
    { id: "magma-cavern-pit", enemies: [219, 112, 126], bosses: [383], tint: "#f4774e", roomChance: 0.63, objectiveEs: "Enfrenta a Groudon.", name: "Magma Cavern Pit", nameEs: "Fosa Magma", floors: 3, biome: "ember" },
    { id: "sky-tower", enemies: [84, 333, 334, 344, 354], bosses: [], tint: "#a6b7e1", roomChance: 0.65, objectiveEs: "Asciende hacia la Torre del Cielo.", name: "Sky Tower", nameEs: "Torre del Cielo", floors: 25, biome: "moonstone" },
    { id: "sky-tower-summit", enemies: [334, 344, 356], bosses: [384], tint: "#c6c6ef", roomChance: 0.7, objectiveEs: "Pide la ayuda de Rayquaza.", name: "Sky Tower Summit", nameEs: "Cima de la Torre del Cielo", floors: 9, biome: "moonstone" }
  ];
  function dungeonStage(id) {
    return DUNGEON_STAGES.find((stage) => stage.id === id);
  }

  // ../../shared/dungeon-layout-constants.js
  var SKY_DUNGEON_ID = "mondria-deepwood";

  // expeditions/engine/layout.js
  function seededRandom(seed) {
    let state = seed >>> 0;
    return () => {
      state = Math.imul(state, 1664525) + 1013904223 >>> 0;
      return state / 4294967296;
    };
  }
  function floorCell(floor, point) {
    var _a, _b;
    return (_b = (_a = floor.rows[point.y]) == null ? void 0 : _a[point.x]) != null ? _b : "#";
  }
  function isWalkable(floor, point) {
    var _a;
    return point.x >= 0 && point.x < floor.width && point.y >= 0 && point.y < floor.height && (floorCell(floor, point) !== "#" || ((_a = floor.redSecondaryTerrain) == null ? void 0 : _a.waterTraversal) === true && floor.redSecondaryTerrain.cells.some((c) => {
      var _a2;
      return (c.kind === "water" || ((_a2 = floor.redSecondaryTerrain) == null ? void 0 : _a2.lavaTraversal) === true) && c.x === point.x && c.y === point.y;
    }));
  }
  function canWalk(floor, from, dx, dy) {
    if (!Number.isInteger(dx) || !Number.isInteger(dy) || Math.abs(dx) > 1 || Math.abs(dy) > 1 || dx === 0 && dy === 0)
      return false;
    if (!isWalkable(floor, from))
      return false;
    const to = { x: from.x + dx, y: from.y + dy };
    if (!isWalkable(floor, to))
      return false;
    return dx === 0 || dy === 0 || isWalkable(floor, { x: from.x + dx, y: from.y }) && isWalkable(floor, { x: from.x, y: from.y + dy });
  }
  function roomAt(floor, point) {
    var _a;
    return (_a = floor.rooms.find((room) => point.x >= room.x && point.y >= room.y && point.x < room.x + room.width && point.y < room.y + room.height)) != null ? _a : null;
  }
  function generateRedRescueInspiredFloor(seed, number, dungeonId = SKY_DUNGEON_ID) {
    if (!Number.isSafeInteger(seed) || !Number.isInteger(number) || number < 1 || number > 100)
      throw new RangeError("invalid-dungeon-seed-or-floor");
    const stage = dungeonId === SKY_DUNGEON_ID ? void 0 : dungeonStage(dungeonId);
    if (dungeonId !== SKY_DUNGEON_ID && !stage)
      throw new RangeError("invalid-dungeon-stage");
    return JSON.parse(nativeDungeonLayout(seed, number, dungeonId, stage?.roomChance ?? 0.73));
  }
  function initialDungeonEnemyPositions(floor) {
    const reserved = /* @__PURE__ */ new Set([
      floor.spawn.x + ":" + floor.spawn.y,
      floor.stairs.x + ":" + floor.stairs.y
    ]);
    return [floor.rooms[1], floor.rooms[2]].filter((room) => room !== void 0).map((room) => {
      let point = {
        x: room.x + Math.floor(room.width / 2),
        y: room.y + Math.floor(room.height / 2)
      };
      if (reserved.has(point.x + ":" + point.y)) {
        for (let y = room.y; y < room.y + room.height; y++) {
          for (let x = room.x; x < room.x + room.width; x++) {
            if (!reserved.has(x + ":" + y)) {
              point = { x, y };
              break;
            }
          }
          if (!reserved.has(point.x + ":" + point.y))
            break;
        }
      }
      reserved.add(point.x + ":" + point.y);
      return point;
    });
  }
  function generateTinyWoodsRescueChamber() {
    return JSON.parse(nativeTinyWoodsRescueLayout());
  }
  function withDungeonExitTile(floor) {
    const { x, y } = floor.stairs;
    const row = floor.rows[y];
    if (!row || row[x] !== "." && row[x] !== ">")
      throw Error("invalid-dungeon-exit");
    if (row[x] === ">")
      return floor;
    return { ...floor, rows: floor.rows.map((line3, i) => i === y ? line3.slice(0, x) + ">" + line3.slice(x + 1) : line3) };
  }

  // expeditions/engine/red-floor-environment.js
  var spans = {
    "tiny-woods": [[3, 14, 0, 0, 0]],
    "thunderwave-cave": [[5, 50, 0, 0, 0]],
    "mt-steel": [[5, 39, 0, 0, 0], [8, 40, 0, 0, 0], [9, 64, 0, 0, 1]],
    "sinister-woods": [[4, 41, 0, 0, 0], [7, 41, 0, 2, 0], [10, 41, 0, 0, 0], [12, 41, 0, 2, 0], [13, 65, 0, 0, 2]],
    "silent-chasm": [[9, 2, 0, 0, 0]],
    "mt-thunder": [[10, 42, 0, 0, 0]],
    "mt-thunder-peak": [[2, 43, 0, 0, 0], [3, 66, 0, 0, 3]],
    "great-canyon": [[12, 44, 0, 0, 0]],
    "lapis-cave": [[4, 45, 0, 2, 0], [8, 45, 0, 0, 0], [14, 45, 0, 2, 0]],
    "mt-blaze": [[12, 46, 0, 0, 0]],
    "mt-blaze-peak": [[2, 46, 0, 0, 0], [3, 67, 0, 0, 4]],
    "frosty-forest": [[9, 36, 0, 0, 0]],
    "frosty-grotto": [[4, 36, 7, 0, 0], [5, 68, 0, 0, 5]],
    "mt-freeze": [[8, 47, 0, 0, 0], [15, 47, 7, 0, 0]],
    "mt-freeze-peak": [[4, 47, 0, 0, 0], [5, 69, 0, 0, 6]],
    "magma-cavern": [[7, 46, 0, 2, 0], [17, 59, 0, 2, 0], [23, 48, 0, 2, 0]],
    "magma-cavern-pit": [[1, 48, 0, 2, 0], [2, 48, 0, 0, 20], [3, 70, 0, 0, 7]],
    "sky-tower": [[6, 35, 0, 0, 0], [7, 35, 4, 0, 0], [10, 35, 0, 0, 0], [11, 35, 5, 0, 0], [12, 35, 3, 0, 0], [14, 35, 0, 0, 0], [15, 35, 5, 0, 0], [17, 35, 0, 0, 0], [18, 35, 5, 0, 0], [20, 35, 0, 0, 0], [21, 35, 3, 0, 0], [23, 35, 0, 0, 0], [24, 35, 1, 0, 0], [25, 35, 0, 0, 0]],
    "sky-tower-summit": [[1, 35, 0, 0, 0], [2, 35, 1, 0, 0], [3, 35, 0, 0, 0], [4, 35, 3, 0, 0], [5, 35, 0, 0, 0], [6, 35, 4, 0, 0], [8, 35, 0, 0, 0], [9, 71, 0, 0, 8]]
  };
  function redOriginalFloorEnvironment(dungeonId, number) {
    var _a;
    if (!Number.isSafeInteger(number) || number < 1 || !Object.prototype.hasOwnProperty.call(spans, dungeonId))
      return;
    const span = (_a = spans[dungeonId]) == null ? void 0 : _a.find((s) => number <= s[0]);
    if (!span)
      return;
    return { tilesetId: span[1], weatherId: span[2], visibilityRange: span[3], fixedRoomNumber: span[4] };
  }
  function redFloorChargeTerrain(floor, point) {
    var _a;
    if (!Number.isInteger(point.x) || !Number.isInteger(point.y) || point.x < 0 || point.y < 0 || point.x >= floor.width || point.y >= floor.height)
      return;
    const cell = floorCell(floor, point);
    if (cell === "." || cell === ">")
      return { isGround: true, isNormalTerrain: true };
    if (cell === "#" && ((_a = floor.redSecondaryTerrain) == null ? void 0 : _a.waterTraversal) && floor.redSecondaryTerrain.cells.some((c) => c.kind === "water" && c.x === point.x && c.y === point.y))
      return { isGround: false, isNormalTerrain: false };
    return void 0;
  }
  function redIsTileGround(tileset, terrain, isLava) {
    return [0, 49, 32, 33, 54].includes(tileset) ? terrain === 0 : terrain !== 2 || isLava;
  }
  function redOriginalChargeTerrain(floor, point) {
    const env = redOriginalFloorEnvironment(floor.dungeonId, floor.number);
    if (!env || env.fixedRoomNumber !== 0 || !Number.isInteger(point.x) || !Number.isInteger(point.y) || point.x <= 0 || point.y <= 0 || point.x >= floor.width - 1 || point.y >= floor.height - 1)
      return;
    const cell = floorCell(floor, point);
    if (cell === "." || cell === ">")
      return { isGround: redIsTileGround(env.tilesetId, 1, false), isNormalTerrain: true };
    if (cell !== "#")
      return;
    const overlay = floor.redSecondaryTerrain;
    const liquid = overlay == null ? void 0 : overlay.cells.find((c) => c.x === point.x && c.y === point.y);
    if (!(overlay == null ? void 0 : overlay.waterTraversal) || !liquid || liquid.kind === "lava" && !overlay.lavaTraversal)
      return;
    return { isGround: redIsTileGround(env.tilesetId, 2, liquid.kind === "lava"), isNormalTerrain: false };
  }

  // expeditions/engine/red-secondary-terrain.js
  var spans2 = {
    "tiny-woods": [[3, 1, 0, 0]],
    "thunderwave-cave": [[5, 11, 0, 10]],
    "mt-steel": [[3, 11, 0, 11], [8, 8, 0, 11], [9, 0, 0, 11]],
    "sinister-woods": [[4, 11, 0, 12], [6, 0, 0, 12], [7, 11, 0, 12], [8, 1, 1, 12], [9, 11, 1, 12], [10, 0, 1, 12], [13, 0, 0, 12]],
    "silent-chasm": [[4, 13, 0, 25], [5, 13, 1, 25], [9, 0, 1, 25]],
    "mt-thunder": [[2, 11, 0, 10], [6, 0, 0, 10], [7, 3, 0, 10], [8, 4, 0, 10], [9, 3, 0, 10], [10, 4, 0, 10]],
    "mt-thunder-peak": [[3, 0, 1, 10]],
    "great-canyon": [[4, 11, 1, 10], [7, 0, 1, 10], [9, 13, 1, 10], [12, 0, 1, 10]],
    "lapis-cave": [[4, 1, 0, 10], [7, 1, 1, 10], [8, 1, 1, 20], [10, 1, 0, 20], [12, 1, 0, 30], [13, 1, 0, 40], [14, 1, 1, 40]],
    "mt-blaze": [[3, 11, 0, 40], [12, 11, 1, 40]],
    "mt-blaze-peak": [[3, 0, 0, 40]],
    "frosty-forest": [[3, 11, 0, 40], [4, 11, 1, 40], [6, 0, 1, 40], [9, 11, 0, 40]],
    "frosty-grotto": [[2, 11, 1, 10], [5, 0, 0, 10]],
    "mt-freeze": [[2, 11, 1, 20], [8, 11, 1, 10], [10, 0, 1, 10], [15, 11, 1, 10]],
    "mt-freeze-peak": [[1, 11, 1, 30], [2, 11, 1, 20], [3, 0, 1, 20], [5, 0, 1, 10]],
    "magma-cavern": [[2, 0, 0, 0], [4, 11, 0, 0], [8, 0, 1, 0], [10, 11, 1, 0], [12, 0, 1, 0], [13, 0, 0, 0], [15, 11, 0, 0], [17, 0, 0, 0], [18, 11, 0, 0], [19, 11, 1, 0], [23, 0, 1, 0]],
    "magma-cavern-pit": [[2, 15, 0, 0], [3, 15, 0, 20]],
    "sky-tower": [[2, 11, 1, 0], [3, 0, 1, 0], [5, 11, 1, 0], [6, 0, 1, 0], [8, 11, 1, 0], [9, 0, 1, 0], [11, 11, 1, 0], [12, 0, 1, 0], [13, 11, 1, 0], [17, 0, 1, 0], [20, 7, 1, 0], [25, 0, 1, 0]],
    "sky-tower-summit": [[1, 6, 1, 0], [3, 4, 1, 0], [4, 6, 1, 0], [6, 4, 1, 0], [7, 6, 1, 0], [9, 4, 1, 0]]
  };
  function redTilesetLiquid(tileset) {
    if (!Number.isInteger(tileset) || tileset < 0 || tileset >= 76)
      return;
    if (tileset === 9 || tileset === 35)
      return "water";
    if (tileset === 46 || tileset === 48 || tileset === 59 || tileset === 70)
      return "lava";
    return "none";
  }
  function redOriginalSecondaryEnvironment(dungeonId, number) {
    var _a;
    const floor = redOriginalFloorEnvironment(dungeonId, number);
    if (!floor || !Object.prototype.hasOwnProperty.call(spans2, dungeonId))
      return;
    const span = (_a = spans2[dungeonId]) == null ? void 0 : _a.find((s) => number <= s[0]);
    if (!span)
      return;
    const [, layout, roomFlags, standaloneLakeDensity] = span;
    const formationsAllowed = floor.fixedRoomNumber === 0 && (roomFlags & 1) !== 0 && ![2, 5, 7, 9].includes(layout);
    return {
      ...floor,
      layout,
      roomFlags,
      standaloneLakeDensity,
      secondaryStructuresBudget: 0,
      liquid: redTilesetLiquid(floor.tilesetId),
      formationsAllowed
    };
  }
  function planRedSecondaryTerrain(floor, seed) {
    if (!Number.isSafeInteger(seed))
      throw RangeError("invalid-red-terrain-seed");
    const env = redOriginalSecondaryEnvironment(floor.dungeonId, floor.number);
    if (!(env == null ? void 0 : env.formationsAllowed) || env.liquid === "none")
      return [];
    return JSON.parse(nativeDungeonLiquid(JSON.stringify(floor), seed, env.tilesetId, env.standaloneLakeDensity, env.liquid));
  }

  // expeditions/engine/red-movement-rules.js
  var isRedMovementType = (n) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 5;
  function redCrossableTerrain(movementType, isLavaTileset) {
    if (!isRedMovementType(movementType) || typeof isLavaTileset !== "boolean")
      throw RangeError("invalid-red-movement-type");
    return nativeCrossableTerrain(movementType, isLavaTileset);
  }
  function redAutonomousMovementAllowed(profile2, role) {
    if (!isRedMovementType(profile2.movementType) || typeof profile2.canMove !== "boolean" || !["leader", "companion", "enemy"].includes(role))
      return false;
    return nativeAutonomousMovement(role, profile2.canMove);
  }
  var valid = (tile) => !!tile && Number.isInteger(tile.terrain) && tile.terrain >= 0 && tile.terrain <= 3;
  function redCanOccupyTerrain(crossable, tile) {
    if (!Number.isInteger(crossable) || crossable < 0 || crossable > 3 || !valid(tile) || tile.impassable || tile.occupied)
      return false;
    return nativeCanOccupyTerrain(crossable, tile.terrain);
  }
  function redCanStepTerrain(input) {
    const { crossable, from, dx, dy, tileAt } = input;
    if (!Number.isSafeInteger(from.x) || !Number.isSafeInteger(from.y) || !Number.isInteger(dx) || !Number.isInteger(dy) || Math.abs(dx) > 1 || Math.abs(dy) > 1 || !dx && !dy)
      return false;
    const origin = tileAt(from.x, from.y);
    if (!valid(origin) || origin.impassable || !redCanOccupyTerrain(crossable, tileAt(from.x + dx, from.y + dy)))
      return false;
    if (!dx || !dy || crossable === 3)
      return true;
    const a = tileAt(from.x + dx, from.y), b = tileAt(from.x, from.y + dy);
    return valid(a) && valid(b) && a.terrain !== 0 && b.terrain !== 0;
  }

  // expeditions/engine/red-terrain-persistence.js
  function attachRedTerrain(floor, seed, waterTraversal = false, lavaTraversal = false, leaderWallTraversal = false, wallCombat = false, wallActors = false) {
    if (floor.redSecondaryTerrain !== void 0)
      throw Error("red-terrain-already-attached");
    if (lavaTraversal && !waterTraversal)
      throw Error("red-lava-requires-water");
    if (leaderWallTraversal && !lavaTraversal)
      throw Error("red-wall-requires-liquid");
    if (wallCombat && !leaderWallTraversal)
      throw Error("red-wall-combat-requires-leader");
    if (wallActors && !wallCombat)
      throw Error("red-wall-actors-require-combat");
    return { ...floor, redSecondaryTerrain: { version: 1, ...waterTraversal ? { waterTraversal: true } : {}, ...lavaTraversal ? { lavaTraversal: true } : {}, ...leaderWallTraversal ? { leaderWallTraversal: true } : {}, ...wallCombat ? { wallCombat: true } : {}, ...wallActors ? { wallActors: true } : {}, cells: planRedSecondaryTerrain(floor, seed) } };
  }
  function requireRedTerrain(run) {
    var _a, _b, _c, _d, _e, _f;
    const overlay = run.floor.redSecondaryTerrain;
    if (((_a = run.redMovePilot) == null ? void 0 : _a.terrainMovementDigest) === void 0) {
      if (overlay !== void 0 || ((_b = run.redMovePilot) == null ? void 0 : _b.waterTraversalEnabled) !== void 0 || ((_c = run.redMovePilot) == null ? void 0 : _c.lavaTraversalEnabled) !== void 0 || ((_d = run.redMovePilot) == null ? void 0 : _d.leaderWallTraversalEnabled) !== void 0 || ((_e = run.redMovePilot) == null ? void 0 : _e.wallCombatEnabled) !== void 0 || ((_f = run.redMovePilot) == null ? void 0 : _f.wallActorsEnabled) !== void 0)
        throw Error("red-terrain-without-pilot");
      return;
    }
    if (run.floor.dungeonId !== run.dungeonId || run.floor.number !== run.floorNumber || !overlay || overlay.version !== 1 || overlay.waterTraversal !== run.redMovePilot.waterTraversalEnabled || overlay.waterTraversal !== void 0 && overlay.waterTraversal !== true || overlay.lavaTraversal !== run.redMovePilot.lavaTraversalEnabled || overlay.lavaTraversal !== void 0 && (overlay.lavaTraversal !== true || !overlay.waterTraversal || !run.redMovePilot.enemyMovesEnabled) || overlay.leaderWallTraversal !== run.redMovePilot.leaderWallTraversalEnabled || overlay.leaderWallTraversal !== void 0 && (overlay.leaderWallTraversal !== true || !overlay.lavaTraversal) || overlay.wallCombat !== run.redMovePilot.wallCombatEnabled || overlay.wallCombat !== void 0 && (overlay.wallCombat !== true || !overlay.leaderWallTraversal) || overlay.wallActors !== run.redMovePilot.wallActorsEnabled || overlay.wallActors !== void 0 && (overlay.wallActors !== true || !overlay.wallCombat) || !Array.isArray(overlay.cells))
      throw Error("invalid-red-terrain-snapshot");
    const expected = planRedSecondaryTerrain(run.floor, run.seed);
    if (overlay.cells.length !== expected.length || !expected.every((cell, i) => {
      const actual = overlay.cells[i];
      return actual && actual.x === cell.x && actual.y === cell.y && actual.kind === cell.kind;
    }))
      throw Error("invalid-red-terrain-snapshot");
  }
  function redTerrainTileAt(floor, x, y, occupied = []) {
    var _a, _b;
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || x < 0 || y < 0 || x >= floor.width || y >= floor.height)
      return;
    const cell = (_a = floor.rows[y]) == null ? void 0 : _a[x];
    const impassable = x === 0 || y === 0 || x === floor.width - 1 || y === floor.height - 1;
    const liquid = (_b = floor.redSecondaryTerrain) == null ? void 0 : _b.cells.some((c) => c.x === x && c.y === y);
    const terrain = cell === "." || cell === ">" ? 1 : cell === "#" ? liquid && !impassable ? 2 : 0 : void 0;
    if (terrain === void 0)
      return;
    return { terrain, impassable, occupied: occupied.some((p) => p.x === x && p.y === y) };
  }
  function redCanActorStepOnFloor(floor, profile2, role, from, dx, dy, occupied = []) {
    if (!floor.redSecondaryTerrain || !redAutonomousMovementAllowed(profile2, role))
      return false;
    const env = redOriginalSecondaryEnvironment(floor.dungeonId, floor.number);
    if (!env || env.fixedRoomNumber !== 0)
      return false;
    return redCanStepTerrain({
      crossable: redCrossableTerrain(profile2.movementType, env.liquid === "lava"),
      from,
      dx,
      dy,
      tileAt: (x, y) => redTerrainTileAt(floor, x, y, occupied)
    });
  }
  function redWaterMovementPolicy(profile2, role) {
    return (floor, from, dx, dy) => {
      var _a;
      if (!((_a = floor.redSecondaryTerrain) == null ? void 0 : _a.waterTraversal))
        return canWalk(floor, from, dx, dy);
      if (!profile2 || !redAutonomousMovementAllowed(profile2, role))
        return false;
      if ((role === "leader" || floor.redSecondaryTerrain.wallActors) && redLeaderWallStepAllowed(floor, profile2, from, dx, dy))
        return true;
      if (!canWalk(floor, from, dx, dy))
        return false;
      const to = { x: from.x + dx, y: from.y + dy };
      if (!isWalkable(floor, to))
        return false;
      const tile = redTerrainTileAt(floor, to.x, to.y);
      if ((tile == null ? void 0 : tile.terrain) === 2)
        return redCanActorStepOnFloor(floor, profile2, role, from, dx, dy);
      return (tile == null ? void 0 : tile.terrain) === 1 && !tile.impassable;
    };
  }
  function redLeaderWallTile(floor, point) {
    var _a;
    const tile = redTerrainTileAt(floor, point.x, point.y);
    return !!((_a = floor.redSecondaryTerrain) == null ? void 0 : _a.leaderWallTraversal) && (tile == null ? void 0 : tile.terrain) === 0 && !tile.impassable;
  }
  function redLeaderWallStepAllowed(floor, profile2, from, dx, dy) {
    var _a;
    return !!((_a = floor.redSecondaryTerrain) == null ? void 0 : _a.leaderWallTraversal) && (profile2 == null ? void 0 : profile2.movementType) === 3 && redCanActorStepOnFloor(floor, profile2, "leader", from, dx, dy);
  }
  var RED_LEADER_WALL_BELLY_COST = 5;
  function redWallCombatAllowed(floor, profile2) {
    var _a;
    if (!((_a = floor.redSecondaryTerrain) == null ? void 0 : _a.wallCombat) || (profile2 == null ? void 0 : profile2.movementType) !== 3)
      return false;
    const env = redOriginalSecondaryEnvironment(floor.dungeonId, floor.number);
    return !!env && env.fixedRoomNumber === 0;
  }
  function redAttackStep(floor, from, dx, dy, wallAttacker = false, cutsCorners = false) {
    var _a;
    if (!Number.isInteger(dx) || !Number.isInteger(dy) || Math.abs(dx) > 1 || Math.abs(dy) > 1 || !dx && !dy)
      return false;
    const to = { x: from.x + dx, y: from.y + dy };
    if (wallAttacker && ((_a = floor.redSecondaryTerrain) == null ? void 0 : _a.wallCombat)) {
      const a = redTerrainTileAt(floor, from.x, from.y), b = redTerrainTileAt(floor, to.x, to.y);
      return !!a && !a.impassable && !!b && !b.impassable;
    }
    return cutsCorners ? isWalkable(floor, to) : canWalk(floor, from, dx, dy);
  }
  function redWallActorTile(floor, point) {
    var _a;
    const env = redOriginalSecondaryEnvironment(floor.dungeonId, floor.number);
    return ((_a = floor.redSecondaryTerrain) == null ? void 0 : _a.wallActors) === true && !!env && env.fixedRoomNumber === 0 && redLeaderWallTile(floor, point);
  }

  // expeditions/engine/vision.js
  function canSeeDungeonPosition(floor, observer, target2) {
    var _a, _b, _c;
    if (redWallActorTile(floor, observer) || redWallActorTile(floor, target2)) {
      return (isWalkable(floor, observer) || redWallActorTile(floor, observer)) && (isWalkable(floor, target2) || redWallActorTile(floor, target2)) && Math.max(Math.abs(observer.x - target2.x), Math.abs(observer.y - target2.y)) <= 1;
    }
    if (!isWalkable(floor, observer)) {
      if (!((_a = floor.redSecondaryTerrain) == null ? void 0 : _a.leaderWallTraversal) || observer.x <= 0 || observer.y <= 0 || observer.x >= floor.width - 1 || observer.y >= floor.height - 1 || ((_b = floor.rows[observer.y]) == null ? void 0 : _b[observer.x]) !== "#" || floor.redSecondaryTerrain.cells.some((c) => c.x === observer.x && c.y === observer.y))
        return false;
      const distance3 = Math.max(Math.abs(observer.x - target2.x), Math.abs(observer.y - target2.y));
      return distance3 === 0 || distance3 === 1 && isWalkable(floor, target2);
    }
    if (!isWalkable(floor, target2))
      return false;
    const room = roomAt(floor, observer);
    if (room !== null && ((_c = roomAt(floor, target2)) == null ? void 0 : _c.id) === room.id)
      return true;
    const dx = target2.x - observer.x;
    const dy = target2.y - observer.y;
    const distance2 = Math.max(Math.abs(dx), Math.abs(dy));
    if (distance2 > 2)
      return false;
    if (distance2 <= 1)
      return true;
    const first = { x: observer.x + Math.sign(dx), y: observer.y + Math.sign(dy) };
    const last = { x: target2.x - Math.sign(dx), y: target2.y - Math.sign(dy) };
    return isWalkable(floor, first) && isWalkable(floor, last);
  }
  function visibleDungeonCells(floor, observer) {
    const room = roomAt(floor, observer);
    const minX = room === null ? observer.x - 2 : Math.min(room.x, observer.x - 2);
    const maxX = room === null ? observer.x + 2 : Math.max(room.x + room.width - 1, observer.x + 2);
    const minY = room === null ? observer.y - 2 : Math.min(room.y, observer.y - 2);
    const maxY = room === null ? observer.y + 2 : Math.max(room.y + room.height - 1, observer.y + 2);
    const found = [];
    for (let y = Math.max(0, minY); y <= Math.min(floor.height - 1, maxY); y++) {
      for (let x = Math.max(0, minX); x <= Math.min(floor.width - 1, maxX); x++) {
        const point = { x, y };
        if (canSeeDungeonPosition(floor, observer, point) && (!redWallActorTile(floor, point) || point.x === observer.x && point.y === observer.y))
          found.push(point);
      }
    }
    return found;
  }

  // native:node:fs
  var randomUUID = makeUUID;
  var randomInt = randomSeed;
  var readFileSync = readCatalog;

  // native:node:crypto
  var randomUUID2 = makeUUID;
  var randomInt2 = randomSeed;
  var readFileSync2 = readCatalog;
  function createHash() {
    let input = "";
    return { update(data) {
      input += data;
      return this;
    }, digest(format) {
      return format === "hex" ? digestHex(input) : { readUInt32LE: () => digestNumber(input) };
    } };
  }

  // expeditions/engine/red-rescue-rules.js
  var RED_EXP_CAP = 9999999;
  function checkLevel(level) {
    if (!Number.isInteger(level) || level < 1 || level > 100)
      throw new RangeError("invalid-red-level");
  }
  function redEnemyExperience(baseYield, level, multiplier) {
    return nativeRedEnemyExperience(baseYield, level, multiplier);
  }
  function advanceRedProgress(current, profile, gained) {
    return JSON.parse(nativeRedAward(profile.pmdId, JSON.stringify(current), gained));
  }
  // Native Go owns catalog validation, digest and progression. Cache only the
  // read-only profile projection inside this transitional reducer.
  var cache;
  function configuredRedCatalog(expected) {
    const path = process.env.MONDRIA_PMD_SPECIES_JSON;
    if (!path) {
      if (expected)
        throw Error("missing-red-catalog");
      return void 0;
    }
    if (!cache) {
      const pmd = new Map(), dex = new Map();
      const lookup = (id, byDex) => {
        const entries = byDex ? dex : pmd;
        if (!entries.has(id)) {
          const p = JSON.parse(nativeRedSpecies(id, byDex));
          Object.freeze(p);
          entries.set(id, p);
        }
        return entries.get(id);
      };
      cache = { digest: nativeRedCatalogDigest(), byDex: id => lookup(id, true), byPmd: id => lookup(id, false) };
    }
    if (expected && cache.digest !== expected)
      throw Error("red-catalog-digest-mismatch");
    return cache;
  }
  function requireRedCatalog(digest) {
    const c = configuredRedCatalog(digest);
    if (!c)
      throw Error("missing-red-catalog");
    return c;
  }
  function redProgressAt(p, level) {
    return JSON.parse(nativeRedProgressAt(p.pmdId, level));
  }
  function redExpBounds(p, level) {
    return JSON.parse(nativeRedExpBounds(p.pmdId, level));
  }
  function redActorFields(p, progress) {
    const { level, experience, ...stats } = progress;
    return { ...stats, dungeonLevel: level, dungeonExperience: experience, ...redExpBounds(p, level) };
  }
  function redAwardCompanion(p, level, experience, gained) {
    const next = advanceRedProgress({ ...redProgressAt(p, level), experience }, p, gained);
    return { dungeonLevel: next.level, dungeonExperience: next.experience, ...redExpBounds(p, next.level) };
  }

  // ../../shared/dungeon-rescue-placement.js
  function dungeonRescueTile(floor) {
    var _a;
    const directions2 = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    for (const [dx, dy] of directions2) {
      const x = floor.stairs.x + dx;
      const y = floor.stairs.y + dy;
      if (((_a = floor.rows[y]) == null ? void 0 : _a[x]) === "." && (x !== floor.spawn.x || y !== floor.spawn.y))
        return { x, y };
    }
    return null;
  }

  // expeditions/engine/rescue-objectives.js
  var RESCUE_ACTORS = {
    "tiny-woods": { id: "caterpie", speciesId: 10 },
    "thunderwave-cave": { id: "magnemite", speciesId: 81 },
    "mt-steel": { id: "diglett", speciesId: 50 },
    "sinister-woods": { id: "metapod", speciesId: 11 },
    "silent-chasm": { id: "jumpluff", speciesId: 189 },
    "mt-thunder-peak": { id: "shiftry", speciesId: 275 },
    "great-canyon": { id: "xatu", speciesId: 178 }
  };
  function isDungeonRescueStage(dungeonId) {
    return Object.hasOwn(RESCUE_ACTORS, dungeonId);
  }
  function dungeonRescueTarget(run) {
    if (run.campaignRevisit || run.status !== "active" || run.floorNumber !== run.totalFloors)
      return null;
    if (!isDungeonRescueStage(run.dungeonId))
      return null;
    const actor = RESCUE_ACTORS[run.dungeonId];
    const tile = dungeonRescueTile(run.floor);
    return tile ? { ...actor, ...tile } : null;
  }
  function canRescueDungeonTarget(run) {
    const target2 = dungeonRescueTarget(run);
    return target2 !== null && run.hero.x === run.floor.stairs.x && run.hero.y === run.floor.stairs.y && Math.max(Math.abs(run.hero.x - target2.x), Math.abs(run.hero.y - target2.y)) === 1;
  }
  function canSpeakToCaterpie(run) {
    const target2 = dungeonRescueTarget(run);
    if ((target2 == null ? void 0 : target2.id) !== "caterpie" && !(run.dungeonId === "thunderwave-cave" && run.totalFloors === 6 && (target2 == null ? void 0 : target2.id) === "magnemite"))
      return false;
    return canWalk(run.floor, run.hero, target2.x - run.hero.x, target2.y - run.hero.y);
  }

  // ../../shared/dungeon-boss-encounters.js
  var DUNGEON_BOSS_ENCOUNTERS = [
    { stageId: "mt-steel", floor: 9, id: "skarmory-intro", speciesIds: [227], totalSteps: 3 },
    { stageId: "sinister-woods", floor: 13, id: "meanies-intro", speciesIds: [94, 23, 308], totalSteps: 3 },
    { stageId: "mt-thunder-peak", floor: 3, id: "zapdos-intro", speciesIds: [145], totalSteps: 3 },
    { stageId: "mt-blaze-peak", floor: 3, id: "moltres-intro", speciesIds: [146], totalSteps: 3 },
    { stageId: "frosty-grotto", floor: 5, id: "articuno-intro", speciesIds: [144], totalSteps: 3 }
  ];
  function dungeonBossEncounter(stageId, floor, totalFloors) {
    var _a;
    return floor === totalFloors ? (_a = DUNGEON_BOSS_ENCOUNTERS.find((scene) => scene.stageId === stageId && scene.floor === floor)) != null ? _a : null : null;
  }

  // expeditions/engine/narrative-encounter.js
  function dungeonEncounterDefinition(run) {
    return run.campaignRevisit ? null : dungeonBossEncounter(run.dungeonId, run.floorNumber, run.totalFloors);
  }
  function isNarrativeGuardian(run, enemy) {
    const definition = dungeonEncounterDefinition(run);
    return definition !== null && enemy.boss === true && definition.speciesIds.some((id) => id === enemy.speciesId);
  }
  function pendingDungeonEncounter(run, observers = [run.hero]) {
    const definition = dungeonEncounterDefinition(run);
    if (run.status !== "active")
      return null;
    if (run.encounter)
      return run.encounter.step < 3 ? run.encounter : null;
    if (!definition)
      return null;
    const visibleGuardian = run.enemies.some((enemy) => isNarrativeGuardian(run, enemy) && enemy.hp > 0 && observers.some((observer) => canSeeDungeonPosition(run.floor, observer, enemy)));
    return visibleGuardian ? { id: definition.id, step: 0 } : null;
  }
  function projectDungeonEncounter(run, observers) {
    const pending = pendingDungeonEncounter(run, observers);
    return pending ? { id: pending.id, step: pending.step, totalSteps: 3 } : void 0;
  }
  function dungeonRescueAssistant(run) {
    var _a, _b, _c, _d;
    if (run.status !== "active")
      return null;
    if (((_a = run.encounter) == null ? void 0 : _a.id) === "magnemite-assist")
      return { id: "magnemite", speciesId: 81, ...run.encounter.actor };
    if (((_b = run.encounter) == null ? void 0 : _b.id) === "moltres-truce" && run.encounter.step < 3)
      return { id: "moltres", speciesId: 146, ...run.encounter.actor };
    if (((_c = run.encounter) == null ? void 0 : _c.id) === "articuno-truce" && run.encounter.step < 3)
      return { id: "articuno", speciesId: 144, ...run.encounter.actor };
    if (((_d = run.encounter) == null ? void 0 : _d.id) === "zapdos-abduction" && run.encounter.step < 3)
      return { id: "zapdos", speciesId: 145, ...run.encounter.actor };
    return null;
  }
  function dungeonRescueCaptive(run) {
    const scene = run.encounter;
    if (run.status !== "active" || (scene == null ? void 0 : scene.id) !== "zapdos-abduction" || scene.step >= 3 || !scene.captive)
      return null;
    return { id: "shiftry", speciesId: 275, ...scene.captive };
  }
  var ALAKAZAM_TEAM = [
    { id: "alakazam", speciesId: 65 },
    { id: "charizard", speciesId: 6 },
    { id: "tyranitar", speciesId: 248 }
  ];
  function dungeonRescueVisitors(run) {
    const scene = run.encounter;
    if (run.status !== "active" || (scene == null ? void 0 : scene.id) !== "alakazam-intervention" || scene.step >= 3)
      return [];
    return ALAKAZAM_TEAM.flatMap((actor, index) => {
      const point = scene.actors[index];
      return point ? [{ ...actor, ...point }] : [];
    });
  }
  function beginRescueExitEncounter(run, allies = []) {
    var _a, _b;
    const id = run.dungeonId === "mt-steel" ? "magnemite-assist" : run.dungeonId === "silent-chasm" ? "zapdos-abduction" : run.dungeonId === "mt-thunder-peak" ? "alakazam-intervention" : run.dungeonId === "great-canyon" ? "xatu-revelation" : run.dungeonId === "mt-blaze-peak" ? "moltres-truce" : run.dungeonId === "frosty-grotto" ? "articuno-truce" : null;
    const floors = id === "articuno-truce" ? 5 : id === "xatu-revelation" ? 12 : id === "alakazam-intervention" || id === "moltres-truce" ? 3 : 9;
    if (!id || run.floorNumber !== floors || run.totalFloors !== floors || run.status !== "active" || ((_a = run.encounter) == null ? void 0 : _a.id) === id || run.enemies.some((enemy) => enemy.boss && enemy.hp > 0))
      return null;
    const exit = run.floor.stairs;
    const guardianTruce = id === "moltres-truce" || id === "articuno-truce";
    const target2 = guardianTruce ? exit : dungeonRescueTarget(run);
    if (!target2 || run.hero.x !== exit.x || run.hero.y !== exit.y)
      return null;
    if (id === "xatu-revelation")
      return { id, step: 0 };
    const occupied = [
      target2,
      run.hero,
      run.floor.spawn,
      ...allies,
      ...run.enemies,
      ...run.groundItems,
      ...run.traps,
      ...run.storyCompanionPosition ? [run.storyCompanionPosition] : []
    ];
    const candidates = [];
    const radius = id === "alakazam-intervention" || guardianTruce ? 4 : 2;
    for (let dy = -radius; dy <= radius; dy++)
      for (let dx = -radius; dx <= radius; dx++) {
        const point = { x: exit.x + dx, y: exit.y + dy };
        if (((_b = run.floor.rows[point.y]) == null ? void 0 : _b[point.x]) !== "." || !canSeeDungeonPosition(run.floor, exit, point) || occupied.some((other) => other.x === point.x && other.y === point.y))
          continue;
        candidates.push(point);
      }
    candidates.sort((a, b) => Math.abs(a.x - target2.x) + Math.abs(a.y - target2.y) - Math.abs(b.x - target2.x) - Math.abs(b.y - target2.y) || a.y - b.y || a.x - b.x);
    if (id === "alakazam-intervention")
      return candidates.length >= ALAKAZAM_TEAM.length ? { id, step: 0, actors: candidates.slice(0, ALAKAZAM_TEAM.length) } : null;
    const actor = candidates[0];
    if (!actor)
      return null;
    if (id === "magnemite-assist" || id === "moltres-truce" || id === "articuno-truce")
      return { id, step: 0, actor };
    const captive = candidates.slice(1).sort((a, b) => Math.abs(a.x - actor.x) + Math.abs(a.y - actor.y) - Math.abs(b.x - actor.x) - Math.abs(b.y - actor.y) || a.y - b.y || a.x - b.x)[0];
    return captive ? { id, step: 0, actor, captive } : null;
  }

  // expeditions/engine/story-companion-movement.js
  var directions = [{ x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 1 }, { x: 1, y: 1 }, { x: -1, y: -1 }, { x: 1, y: -1 }];
  var sameCompanionTile = (a, b) => a.x === b.x && a.y === b.y;
  var key = (p) => p.x + ":" + p.y;
  var adjacent = (floor, a, b) => canWalk(floor, a, b.x - a.x, b.y - a.y);
  function companionObstacles(run, others = []) {
    const target2 = dungeonRescueTarget(run), assistant = dungeonRescueAssistant(run);
    return [...run.enemies.filter((e) => e.hp > 0), ...others, ...target2 ? [target2] : [], ...assistant ? [assistant] : []];
  }
  function placeStoryCompanion(run, others = []) {
    var _a;
    const blocked = new Set(companionObstacles(run, others).map(key));
    blocked.add(key(run.floor.stairs));
    for (const d of directions) {
      const p = { x: run.hero.x + d.x, y: run.hero.y + d.y };
      if (adjacent(run.floor, run.hero, p) && ((_a = run.floor.rows[p.y]) == null ? void 0 : _a[p.x]) === "." && !blocked.has(key(p)))
        return p;
    }
    return null;
  }
  function followStoryLeader(floor, from, leader, obstacles, stepAllowed = canWalk) {
    const near = (a, b) => adjacent(floor, a, b) || (redWallActorTile(floor, a) || redWallActorTile(floor, b)) && Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) === 1;
    if (near(from, leader))
      return from;
    if (!isWalkable(floor, from) && !redWallActorTile(floor, from) || !isWalkable(floor, leader) && !redWallActorTile(floor, leader))
      return from;
    const blocked = new Set(obstacles.map(key));
    blocked.add(key(leader));
    const seen = /* @__PURE__ */ new Set([key(from)]);
    const queue2 = [{ at: from, first: null }];
    for (let i = 0; i < queue2.length && i < floor.width * floor.height; i++) {
      const { at, first } = queue2[i];
      if (first && near(at, leader))
        return first;
      for (const d of directions) {
        if (!stepAllowed(floor, at, d.x, d.y))
          continue;
        const next = { x: at.x + d.x, y: at.y + d.y }, id = key(next);
        if (blocked.has(id) || seen.has(id))
          continue;
        seen.add(id);
        queue2.push({ at: next, first: first != null ? first : next });
      }
    }
    return from;
  }
  // The native policy recovers tactic gates; pathfinding here remains a
  // deterministic Mondria projection of the cartridge's local AI search.
  function campaignGummiCatalogs(){
    return !!(process.env.MONDRIA_PMD_MOVES_JSON&&process.env.MONDRIA_PMD_COMBAT_TYPES_JSON&&process.env.MONDRIA_PMD_COMBAT_WEIGHTS_JSON);
  }
  function campaignIQ(run,role){
    const saved=run.redIQ?.[role];
    return saved===undefined?JSON.parse(nativeRedIQDefault()):saved;
  }
  function iqEnabled(state,id){return !!(state.flags&(1<<id));}
  function carryCampaignIQ(run,prior){
    return run.redProgression&&prior?.redIQ?{...run,redIQ:prior.redIQ}:run;
  }
  function starterHeldSeeds(run){
    const saved=run.redHeldSeeds??{};
    if(!saved||typeof saved!=="object"||Array.isArray(saved)||Object.keys(saved).some(k=>!["hero","companion"].includes(k))||Object.values(saved).some(v=>!["","reviver-seed","plain-seed"].includes(v)))throw Error("invalid-starter-held-seeds");
    return {hero:saved.hero??"",companion:saved.companion??""};
  }
  function carryStarterHeldSeeds(run,prior){
    return run.redProgression&&prior?.redHeldSeeds?{...run,redHeldSeeds:starterHeldSeeds(prior)}:run;
  }
  function campaignTactic(run) {
    const id=run.redCompanionTactic??0;
    if(!Number.isInteger(id)||!run.companionProgress||!nativeRedTacticAllowed(id,run.companionProgress.dungeonLevel))
      throw Error("invalid-red-companion-tactic");
    return id;
  }
  function carryCampaignTactic(run,prior) {
    if(!run.redProgression||!prior||prior.redCompanionTactic===void 0)return run;
    return nativeRedTacticAllowed(prior.redCompanionTactic,run.companionProgress.dungeonLevel)?
      {...run,redCompanionTactic:prior.redCompanionTactic}:run;
  }
  function companionGuardianReleased(run,enemy) {
    const d=dungeonEncounterDefinition(run);
    return !!d&&isNarrativeGuardian(run,enemy)&&run.encounter?.id===d.id&&run.encounter.step>=3;
  }
  function tacticCompanionStep(run,from,hero,obstacles,stepAllowed,mode,actorId="story-companion") {
    if(mode==="stay")return from;
    if(mode==="follow")return followStoryLeader(run.floor,from,hero,obstacles,stepAllowed);
    const floor=run.floor, dist=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
    const foes=run.enemies.filter(e=>e.hp>0&&(!e.boss||companionGuardianReleased(run,e))&&canSeeDungeonPosition(floor,from,e));
    foes.sort((a,b)=>dist(from,a)-dist(from,b));
    const blocked=[...obstacles,hero];
    const legal=directions.flatMap(d=>{
      const to={x:from.x+d.x,y:from.y+d.y};
      return stepAllowed(floor,from,d.x,d.y)&&!blocked.some(p=>samePoint(p,to))?[to]:[];
    });
    const retreat=threats=>{
      if(!threats.length)return from;
      const score=p=>Math.min(...threats.map(t=>dist(p,t)));
      let best=from;
      for(const p of legal)if(score(p)>score(best))best=p;
      return best;
    };
    if(mode==="flee")return retreat([...run.enemies.filter(e=>e.hp>0&&canSeeDungeonPosition(floor,from,e)),...canSeeDungeonPosition(floor,from,hero)?[hero]:[]]);
    if(mode==="distance"&&foes.length&&dist(from,foes[0])<=2)return retreat(foes);
    if((mode==="chase"||mode==="avoid-first-hit"||mode==="other-way")&&foes.length){
      const target=foes[0],distance=dist(from,target);
      if(mode==="avoid-first-hit"&&distance<=2)return distance===2?from:retreat([target]);
      return followStoryLeader(floor,from,target,blocked,stepAllowed);
    }
    if(mode==="other-way"){
      if(!legal.length)return from;
      const best=Math.max(...legal.map(p=>dist(p,hero)));
      const choices=legal.filter(p=>dist(p,hero)===best);
      return choices[redPilotRoll(run,"tactic-wander",actorId,choices.length)];
    }
    return followStoryLeader(floor,from,hero,obstacles,stepAllowed);
  }
  function ensureStoryCompanionPosition(run) {
    if (!run.redProgression || !run.companionProgress || run.status !== "active" || run.storyCompanionPosition !== void 0)
      return run;
    return { ...run, storyCompanionPosition: placeStoryCompanion(run) };
  }

  // expeditions/engine/story-companion-combat.js
  function ensureStoryCompanionCombat(run, red) {
    const positioned = ensureStoryCompanionPosition(run);
    if (!run.redProgression || !run.companionProgress || run.status !== "active" || run.storyCompanionVitals)
      return positioned;
    if (!red || red.digest !== run.redProgression)
      throw Error("red-catalog-digest-mismatch");
    const stats = redProgressAt(red.byDex(run.companionProgress.speciesId), run.companionProgress.dungeonLevel);
    return { ...positioned, storyCompanionVitals: { hp: stats.maxHp, maxHp: stats.maxHp } };
  }
  function dungeonBasicDamage(attack, defense) {
    return nativeBasicDamage(attack, defense);
  }
  function chooseCompanionMelee(floor, position, enemies, wallAttacker = false, released = [], statusChecker = false) {
    return enemies.findIndex((e) => e.hp > 0 && (!statusChecker || !redIsFrozen(e)) && (!e.boss||released.includes(e.id)) && canSeeDungeonPosition(floor, position, e) && redAttackStep(floor, position, e.x - position.x, e.y - position.y, wallAttacker));
  }
  function growCompanionVitals(vitals, maximum) {
    return { ...vitals, maxHp: maximum, hp: nativeGrowVitals(vitals.hp, vitals.maxHp, maximum) };
  }
  function healCompanionTurn(vitals) {
    var _a;
    if (vitals.hp === 0 || vitals.hp >= vitals.maxHp)
      return { ...vitals, recoveryCarry: 0 };
    return { ...vitals, ...nativeCompanionRecovery(vitals.hp, vitals.maxHp, (_a = vitals.recoveryCarry) != null ? _a : 0) };
  }
  function enemyTargetsCompanion(floor, enemy, hero, partner, attackAllowed = canWalk) {
    const distance2 = (p) => Math.max(Math.abs(enemy.x - p.x), Math.abs(enemy.y - p.y));
    const melee = (p) => attackAllowed(floor, enemy, p.x - enemy.x, p.y - enemy.y);
    if (!canSeeDungeonPosition(floor, enemy, partner))
      return false;
    if (melee(partner) && !melee(hero))
      return true;
    if (melee(hero))
      return false;
    return !canSeeDungeonPosition(floor, enemy, hero) || distance2(partner) < distance2(hero);
  }

  // expeditions/engine/rescue-team-progress.js
  function withStoryCompanion(run, speciesId) {
    if (!Number.isSafeInteger(speciesId) || speciesId < 1 || speciesId > 2e3)
      throw Error("invalid-story-companion");
    if (run.companionProgress) {
      if (run.companionProgress.speciesId !== speciesId)
        throw Error("story-companion-mismatch");
      return ensureStoryCompanionCombat(run, run.redProgression && run.status === "active" ? requireRedCatalog(run.redProgression) : void 0);
    }
    if (run.redProgression) {
      const red = requireRedCatalog(run.redProgression), profile2 = red.byDex(speciesId), progress = redProgressAt(profile2, 5);
      return ensureStoryCompanionCombat({ ...run, companionProgress: { speciesId, dungeonLevel: 5, dungeonExperience: progress.experience, ...redExpBounds(profile2, 5) } }, red);
    }
    return { ...run, companionProgress: { speciesId, dungeonLevel: run.hero.dungeonLevel, dungeonExperience: run.hero.dungeonExperience } };
  }
  function shareStoryExperience(before, result) {
    const member = before.companionProgress;
    if (before.redProgression || !result.accepted || !member)
      return result;
    const gained = Math.max(0, result.run.hero.dungeonExperience - before.hero.dungeonExperience);
    if (!gained)
      return result;
    const dungeonExperience = member.dungeonExperience + gained;
    const dungeonLevel = Math.min(100, Math.max(member.dungeonLevel, Math.floor(dungeonExperience / 10)));
    return { ...result, run: { ...result.run, companionProgress: { ...member, dungeonLevel, dungeonExperience } } };
  }

  // expeditions/engine/red-frozen-links.js
  function redClearFrozenLinks(state) {
    return { ...state.wrap !== void 0 ? { wrap: null } : {}, ...state.ingrain !== void 0 ? { ingrain: null } : {} };
  }
  function redFrozenFields(state) {
    return { ...state.wrap !== void 0 ? { wrap: state.wrap } : {}, ...state.ingrain !== void 0 ? { ingrain: state.ingrain } : {} };
  }
  function redFrozenClassPatch(state) {
    return { ...redClearFrozenLinks(state), frozenTurns: 0, immobilizedTurns: 0, constrictionTurns: 0, constrictionCountdown: 0 };
  }
  function redWrapLocked(id, state, peers) {
    const link = state == null ? void 0 : state.wrap;
    return !!link && peers.some((p) => p.id === link.peerId && p.hp > 0 && p.id !== id && !!p.wrap && p.wrap.peerId === id && p.wrap.role !== link.role);
  }
  function redWrapPair(source, target2, sourceId, targetId, roll) {
    if (!sourceId || !targetId || sourceId === targetId || source.wrap || target2.wrap)
      return;
    const n = roll();
    if (!Number.isInteger(n) || n < 0 || n >= 3)
      throw Error("invalid-red-wrap-duration");
    const turns = 3 + n;
    return {
      source: { ...redFrozenClassPatch(source), wrap: { peerId: targetId, role: "source", turns: 127, countdown: 0 } },
      target: { ...redFrozenClassPatch(target2), wrap: { peerId: sourceId, role: "target", turns, countdown: 0 } },
      turns
    };
  }
  function redApplyIngrain(state, roll) {
    if (state.ingrain)
      return;
    const n = roll();
    if (!Number.isInteger(n) || n < 0 || n >= 15)
      throw Error("invalid-red-ingrain-duration");
    return { ...redFrozenClassPatch(state), ingrain: { turns: 16 + n, countdown: 0 } };
  }
  function redFrozenPhase(actors) {
    if (new Set(actors.map((a) => a.id)).size !== actors.length)
      throw Error("duplicate-red-frozen-actor");
    const next = actors.map((a) => ({ ...a })), events = [];
    const release = (actor) => {
      if (!actor.state.wrap)
        return;
      actor.state = { ...actor.state, wrap: null };
      events.push({ type: "status-ended", entityId: actor.id, status: "wrap" });
    };
    const cleanup = () => {
      const peers = next.map((a) => ({ id: a.id, hp: a.hp, wrap: a.state.wrap }));
      for (const actor of next)
        if (actor.state.wrap && (!actor.hp || !redWrapLocked(actor.id, actor.state, peers)))
          release(actor);
    };
    cleanup();
    for (const actor of next) {
      const link = actor.state.wrap;
      if ((link == null ? void 0 : link.role) === "target" && actor.active && actor.hp > 0) {
        if (!Number.isInteger(link.turns) || link.turns < 1 || link.turns > 5 || !Number.isInteger(link.countdown) || link.countdown < 0 || link.countdown > 2)
          throw Error("invalid-red-wrap-state");
        const peer = next.find((a) => a.id === link.peerId);
        if (link.turns === 1) {
          release(actor);
          release(peer);
        } else {
          const tick2 = link.countdown <= 1;
          actor.state = { ...actor.state, wrap: { ...link, turns: link.turns - 1, countdown: tick2 ? 2 : link.countdown - 1 } };
          if (tick2) {
            const damage = Math.min(actor.hp, 6);
            actor.hp -= damage;
            events.push({ type: "residual-damage", entityId: actor.id, status: "wrap", amount: damage });
            if (actor.hp === 0) {
              release(actor);
              release(peer);
            }
          }
        }
      }
      const root = actor.state.ingrain;
      if (!root || !actor.active || actor.hp <= 0)
        continue;
      if (!Number.isInteger(root.turns) || root.turns < 1 || root.turns > 30 || !Number.isInteger(root.countdown) || root.countdown < 0 || root.countdown > 5)
        throw Error("invalid-red-ingrain-state");
      if (root.turns === 1) {
        actor.state = { ...actor.state, ingrain: null };
        events.push({ type: "status-ended", entityId: actor.id, status: "ingrain" });
        continue;
      }
      const tick = root.countdown <= 1;
      actor.state = { ...actor.state, ingrain: { turns: root.turns - 1, countdown: tick ? 5 : root.countdown - 1 } };
      if (tick) {
        const amount = Math.min(actor.maxHp - actor.hp, 10);
        actor.hp += amount;
        if (amount > 0)
          events.push({ type: "move-heal", entityId: actor.id, moveId: 233, amount });
      }
    }
    cleanup();
    return { actors: next, events };
  }

  // expeditions/engine/red-status.js
  var redIsFrozen = (state) => {
    var _a;
    return ((_a = state.frozenTurns) != null ? _a : 0) > 0;
  };
  var redIsPoisoned = (state) => (state == null ? void 0 : state.residualStatus) === "poison" || (state == null ? void 0 : state.residualStatus) === "bad-poison";
  var redStatusRollUpper = (status) => status === "freeze" ? 2 : status === "confusion" ? 6 : status === "constriction" ? 3 : status === "flinch" ? 1 : 4;
  function redAbilityBlocksStatus(target2, status) {
    return nativeAbilityBlocksStatus(target2.abilityPmdId ?? 0, status);
  }
  function redCanInflict(status, target2) {
    if (target2.hp <= 0 || redAbilityBlocksStatus(target2,status)) return false;
    const active = status === "flinch" ? Boolean(target2.flinchTurns) :
      status === "constriction" ? Boolean(target2.constrictionTurns) :
      status === "confusion" ? Boolean(target2.confusionTurns) :
      status === "freeze" ? redIsFrozen(target2) :
      status === "sleep" ? Boolean(target2.sleepTurns) : false;
    return nativeCanApplyStatus(status, target2.residualStatus ?? "", target2.hp, active,
      Boolean(target2.iqFlags & (1 << 17)), target2.types ?? []);
  }
  function iqCurableTurns(target,rolled){
    return target.iqFlags&(1<<18)?nativeRedIQDuration(rolled,true,true)+1:rolled+1;
  }
  function redInflictStatus(target2, status, roll) {
    if (!redCanInflict(status, target2))
      return target2;
    if (status === "flinch")
      return { ...target2, flinchTurns: 2, confusionTurns: 0 };
    if (status === "constriction") {
      const n = roll();
      if (!Number.isInteger(n) || n < 0 || n >= 3)
        throw Error("invalid-red-constriction-roll");
      return { ...target2, ...redClearFrozenLinks(target2), constrictionTurns: iqCurableTurns(target2,nativeStatusDuration("constriction",n)), constrictionCountdown: 0, frozenTurns: 0, ...target2.immobilizedTurns !== void 0 ? { immobilizedTurns: 0 } : {} };
    }
    if (status === "confusion") {
      const n = roll();
      if (!Number.isInteger(n) || n < 0 || n >= 6)
        throw Error("invalid-red-confusion-roll");
      return { ...target2, confusionTurns: iqCurableTurns(target2,nativeStatusDuration("confusion",n)), flinchTurns: 0 };
    }
    if (status === "freeze") {
      const n = roll();
      if (!Number.isInteger(n) || n < 0 || n >= 2)
        throw Error("invalid-red-freeze-roll");
      return { ...target2, ...redClearFrozenLinks(target2), frozenTurns: iqCurableTurns(target2,nativeStatusDuration("freeze",n)), ...target2.immobilizedTurns !== void 0 ? { immobilizedTurns: 0 } : {}, constrictionTurns: 0, constrictionCountdown: 0 };
    }
    if (status === "sleep") {
      const n = roll();
      if (!Number.isInteger(n) || n < 0 || n >= 4)
        throw Error("invalid-red-sleep-roll");
      return { ...target2, sleepTurns: nativeEarlyBirdSleepTurns(target2.abilityPmdId ?? 0, nativeStatusDuration("sleep",n)) };
    }
    return { ...target2, residualStatus: status, residualCountdown: 0, paralysisTurns: 0 };
  }
  function redStatusBoundary(state) {
    var _a, _b, _c, _d, _e, _f;
    const sleep = (_a = state.sleepTurns) != null ? _a : 0;
    if (!Number.isInteger(sleep) || sleep < 0 || sleep > 6)
      throw Error("invalid-red-sleep-turns");
    const frozen = (_b = state.frozenTurns) != null ? _b : 0;
    if (!Number.isInteger(frozen) || frozen < 0 || frozen > 5)
      throw Error("invalid-red-freeze-turns");
    const confused = (_c = state.confusionTurns) != null ? _c : 0;
    if (!Number.isInteger(confused) || confused < 0 || confused > 12)
      throw Error("invalid-red-confusion-turns");
    const infatuated = state.infatuatedTurns ?? 0;
    if (!Number.isInteger(infatuated) || infatuated < 0 || infatuated > 7) throw Error("invalid-red-infatuation-turns");
    const flinch = (_d = state.flinchTurns) != null ? _d : 0, constriction = (_e = state.constrictionTurns) != null ? _e : 0;
    if (!Number.isInteger(flinch) || flinch < 0 || flinch > 2 || !Number.isInteger(constriction) || constriction < 0 || constriction > 6)
      throw Error("invalid-red-action-status");
    const immobilized = (_f = state.immobilizedTurns) != null ? _f : 0;
    if (!Number.isInteger(immobilized) || immobilized < 0 || immobilized > 5)
      throw Error("invalid-red-immobilized-turns");
    const next = sleep || frozen || confused || flinch || constriction || immobilized || infatuated ? { ...state, ...infatuated ? { infatuatedTurns: nativeStatusRemaining(infatuated) } : {}, ...immobilized ? { immobilizedTurns: nativeStatusRemaining(immobilized) } : {}, ...sleep ? { sleepTurns: nativeStatusRemaining(sleep) } : {}, ...frozen ? { frozenTurns: nativeStatusRemaining(frozen) } : {}, ...confused ? { confusionTurns: nativeStatusRemaining(confused) } : {}, ...flinch ? { flinchTurns: nativeStatusRemaining(flinch) } : {}, ...constriction ? { constrictionTurns: nativeStatusRemaining(constriction), ...constriction === 1 ? { constrictionCountdown: 0 } : {} } : {} } : state;
    return { state: next, asleep: sleep > 0, woke: sleep === 1, frozen: frozen > 0, thawed: frozen === 1, confused: confused > 0, clearheaded: confused === 1, flinched: flinch > 0 || infatuated > 0, flinchEnded: flinch === 1, infatuationEnded: infatuated === 1, immobilized: immobilized > 0, immobilizeEnded: immobilized === 1, constricted: constriction > 0, constrictionEnded: constriction === 1 };
  }
  function redShedSkin(run,state,pmd,id,events) {
    if(state.hp<=0||!nativeShedSkinTriggers(pmd,redPilotRoll(run,"shed-skin",id,100)))return state;
    const next={...state};
    for(const [key,status] of [["sleepTurns","sleep"],["confusionTurns","confusion"],["flinchTurns","flinch"],["infatuatedTurns","infatuation"],["paralysisTurns","paralysis"]]){
      if(next[key]>0){next[key]=0;events.push({type:"status-ended",entityId:id,status});}
    }
    if(next.residualStatus){events.push({type:"status-ended",entityId:id,status:next.residualStatus});next.residualStatus=null;next.residualCountdown=0;}
    return next;
  }
  function redResidualTick(target2) {
    var _a;
    const status = target2.residualStatus;
    if (!status || target2.hp <= 0)
      return { target: target2, damage: 0 };
    const interval = nativeResidualInterval(status);
    const countdown = (_a = target2.residualCountdown) != null ? _a : 0;
    if (!Number.isInteger(countdown) || countdown < 0 || countdown > interval)
      throw Error("invalid-red-residual-countdown");
    if (countdown > 1)
      return { target: { ...target2, residualCountdown: countdown - 1 }, damage: 0 };
    const tick = nativeDamageTick(target2.hp, countdown, interval, nativeResidualDamage(status), redIsFrozen(target2));
    return { target: { ...target2, hp: target2.hp - tick.damage, residualCountdown: tick.next }, damage: tick.damage, status };
  }
  function redConstrictionTick(target2) {
    var _a, _b;
    if (!((_a = target2.constrictionTurns) != null ? _a : 0) || target2.hp <= 0 || redIsFrozen(target2))
      return { target: target2, damage: 0 };
    const countdown = (_b = target2.constrictionCountdown) != null ? _b : 0;
    if (!Number.isInteger(countdown) || countdown < 0 || countdown > 2)
      throw Error("invalid-red-constriction-countdown");
    if (countdown > 1)
      return { target: { ...target2, constrictionCountdown: countdown - 1 }, damage: 0 };
    const tick = nativeDamageTick(target2.hp, countdown, 2, 5, false);
    return { target: { ...target2, hp: target2.hp - tick.damage, constrictionCountdown: tick.next }, damage: tick.damage };
  }

  // expeditions/engine/red-liquid-contact.js
  function redLiquidContact(floor, point, state, entityId, pmdId, profile2, types, events) {
    var _a, _b, _c;
    if (!((_a = floor.redSecondaryTerrain) == null ? void 0 : _a.lavaTraversal) || state.hp <= 0)
      return state;
    const kind = (_b = floor.redSecondaryTerrain.cells.find((c) => c.x === point.x && c.y === point.y)) == null ? void 0 : _b.kind;
    if (kind === "water") {
      if (state.residualStatus !== "burn")
        return state;
      events.push({ type: "status-ended", entityId, status: "burn" });
      return { ...state, residualStatus: null, residualCountdown: 0 };
    }
    if (kind !== "lava")
      return state;
    let next = state;
    if (((_c = next.frozenTurns) != null ? _c : 0) > 0) {
      next = { ...next, frozenTurns: 0 };
      events.push({ type: "status-ended", entityId, status: "freeze" });
    }
    if (profile2.movementType === 4 || pmdId === 146 || pmdId === 275)
      return next;
    const target2 = { ...next, types, abilityPmdId: pmdId };
    const burned = redInflictStatus(target2, "burn", () => 0);
    if (burned === target2)
      return next;
    events.push({ type: "status-applied", entityId, status: "burn", turns: 127 });
    return { ...next, residualStatus: burned.residualStatus, residualCountdown: burned.residualCountdown, paralysisTurns: burned.paralysisTurns };
  }

  // expeditions/engine/red-charge-rules.js
  var profile = (moveId, kind, basePp, secondary2 = null) => Object.freeze({ moveId, kind, basePp, secondary: secondary2 ? Object.freeze(secondary2) : null });
  var RED_CHARGE_PROFILES = Object.freeze([
    profile(151, "solar-beam", 9),
    profile(100, "sky-attack", 9, { status: "flinch", chance: 25 }),
    profile(60, "razor-wind", 13),
    profile(75, "focus-punch", 10),
    profile(348, "skull-bash", 15),
    profile(153, "flying", 12),
    profile(205, "bouncing", 11, { status: "paralysis", chance: 30 }),
    profile(156, "diving", 12),
    profile(8, "digging", 12)
  ]);
  var profilesById = new Map(RED_CHARGE_PROFILES.map((p) => [p.moveId, p]));
  function redChargeProfile(moveId) {
    return profilesById.get(moveId);
  }
  function redTerrainChargeMove(moveId) {
    return moveId === 8 || moveId === 156;
  }
  function redLeaderChargeSupported(moveId, hasTerrainCharge = false) {
    return !!redChargeProfile(moveId) && (!redTerrainChargeMove(moveId) || hasTerrainCharge);
  }
  function redChargeTerrainAllowed(kind, terrain) {
    return nativeChargeTerrainAllowed(kind, !!terrain.isGround, !!terrain.isNormalTerrain);
  }
  function redChargeImmediate(kind, weather) {
    return nativeChargeImmediate(kind, weather);
  }
  function redChargeReleaseMultiplierQ8(kind, weather) {
    return nativeChargeReleaseMultiplier(kind, weather);
  }
  function redChargeHitPolicy(kind, moveId, naturePowerCalledMoveId) {
    return nativeChargeHitPolicy(kind ?? "", moveId, naturePowerCalledMoveId ?? 0);
  }
  function redIncomingChargePolicy(activeMoveId, incomingMoveId) {
    var _a, _b;
    return redChargeHitPolicy(activeMoveId === void 0 ? null : (_b = (_a = redChargeProfile(activeMoveId)) == null ? void 0 : _a.kind) != null ? _b : null, incomingMoveId);
  }

  // expeditions/engine/red-projectile.js
  var RED_PROJECTILE_RANGE = 10;
  var RED_DIRECTIONS = [[0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1]];
  function redDirection(index) {
    if (!Number.isInteger(index) || index < 0 || index >= RED_DIRECTIONS.length)
      throw RangeError("invalid-red-direction");
    return nativeDirection(index);
  }
  function traceRedProjectile(floor, origin, dx, dy, targets, obstacles) {
    var _a;
    if (!Number.isInteger(dx) || !Number.isInteger(dy) || Math.abs(dx) > 1 || Math.abs(dy) > 1 || !dx && !dy || !isWalkable(floor, origin) && !(((_a = floor.redSecondaryTerrain) == null ? void 0 : _a.wallCombat) && redLeaderWallTile(floor, origin)))
      throw RangeError("invalid-red-projectile");
    const cells = [];
    for (let distance2 = 1; distance2 <= RED_PROJECTILE_RANGE; distance2++) {
      const point = { x: origin.x + dx * distance2, y: origin.y + dy * distance2 };
      if (!isWalkable(floor, point))
        break;
      cells.push(point);
      if (obstacles.some((o) => o.x === point.x && o.y === point.y))
        break;
      const target2 = targets.find((t) => t.x === point.x && t.y === point.y);
      if (target2)
        return { cells, target: target2 };
    }
    return { cells, target: void 0 };
  }

  // expeditions/engine/red-confusion.js
  function redConfusedStep(floor, from, start, blocked, stepAllowed = canWalk) {
    redDirection(start);
    for (let i = 0; i < 8; i++) {
      const { dx, dy } = redDirection((start + i) % 8);
      const point = { x: from.x + dx, y: from.y + dy };
      if (stepAllowed(floor, from, dx, dy) && !blocked.some((o) => o.x === point.x && o.y === point.y))
        return point;
    }
    return from;
  }
  function redConfusionSkipsAttack(roll) {
    if (!Number.isInteger(roll) || roll < 0 || roll >= 100)
      throw RangeError("invalid-red-confusion-ai-roll");
    return nativeConfusionSkipsAttack(roll);
  }

  // expeditions/engine/red-stat-multipliers.js
  var RED_MULTIPLIER_MIN_Q8 = 2;
  var RED_MULTIPLIER_MAX_Q8 = 25597;
  function redValidateMultiplier(value) {
    if (!Number.isInteger(value) || value < RED_MULTIPLIER_MIN_Q8 || value > RED_MULTIPLIER_MAX_Q8)
      throw new RangeError("invalid-red-stat-multiplier");
    return value;
  }
  function redMultiplyQ8(a, b) {
    return nativeMultiplyQ8(a, b);
  }
  function redMultiplierPolicy(move) {
    if (move.numberOfChainedHits !== 1)
      return;
    if (move.symbol === "MOVE_CHARM" && move.effectKey === "MoveDescriptionCharm" && move.rangeID === "MOVE_RANGE_FRONT_FOE")
      return { stat: "attack", factorQ8: 128 };
    if (move.symbol === "MOVE_SCREECH" && move.effectKey === "MoveDescriptionScreech" && move.rangeID === "MOVE_RANGE_CUTS_CORNERS_FOE")
      return { stat: "defense", factorQ8: 64 };
    if (move.symbol === "MOVE_AURORA_BEAM" && move.effectKey === "MoveDescriptionAuroraBeam" && move.rangeID === "MOVE_RANGE_STRAIGHT_LINE")
      return { stat: "attack", factorQ8: 128, chance: 60 };
  }
  function redMultiplierChange(state, stat, factorQ8) {
    var _a;
    const key4 = stat + "MultiplierQ8", previous = redValidateMultiplier((_a = state[key4]) != null ? _a : 256);
    const next = Math.max(RED_MULTIPLIER_MIN_Q8, Math.min(RED_MULTIPLIER_MAX_Q8, redMultiplyQ8(previous, redValidateMultiplier(factorQ8))));
    return { stat, previous, next, patch: { [key4]: next } };
  }
  function redMultiplierFields(state) {
    const result = {};
    for (const key4 of ["attackMultiplierQ8", "defenseMultiplierQ8", "specialAttackMultiplierQ8", "specialDefenseMultiplierQ8"]) {
      if (state[key4] !== void 0)
        result[key4] = state[key4];
    }
    return result;
  }

  // expeditions/engine/red-damage-rules.js
  var Q8 = 256;
  var Q16 = 65536;
  function integer2(value, min, max, label) {
    if (!Number.isInteger(value) || value < min || value > max)
      throw new RangeError("invalid-red-" + label);
    return value;
  }
  function redStageMultiplierQ8(kind, stage) {
    return nativeStageMultiplier(kind, integer2(stage, 0, 20, "stage"));
  }
  function redLowerStage(stage, amount = 1) {
    return nativeClampStage(integer2(stage, 0, 20, "stage"), -integer2(amount, 1, 20, "stage-drop"));
  }
  var RED_TYPES = ["TYPE_NONE", "TYPE_NORMAL", "TYPE_FIRE", "TYPE_WATER", "TYPE_GRASS", "TYPE_ELECTRIC", "TYPE_ICE", "TYPE_FIGHTING", "TYPE_POISON", "TYPE_GROUND", "TYPE_FLYING", "TYPE_PSYCHIC", "TYPE_BUG", "TYPE_ROCK", "TYPE_GHOST", "TYPE_DRAGON", "TYPE_DARK", "TYPE_STEEL"];
  function typeIndex(type) {
    const index = RED_TYPES.indexOf(type);
    if (index < 0)
      throw new RangeError("invalid-red-type");
    return index;
  }
  function redIsPhysical(type) {
    typeIndex(type);
    return nativeIsPhysical(type);
  }
  function redTypeEffect(move, target2, exposed = false) {
    typeIndex(move);
    typeIndex(target2[0]);
    typeIndex(target2[1]);
    return nativeTypeEffect(move, target2[0], target2[1], Boolean(exposed));
  }
  function validateActor(actor) {
    integer2(actor.level, 1, 100, "level");
    for (const v of [actor.attack, actor.specialAttack, actor.defense, actor.specialDefense])
      integer2(v, 0, 255, "stat");
    for (const v of [actor.attackStage, actor.specialAttackStage, actor.defenseStage, actor.specialDefenseStage])
      integer2(v != null ? v : 10, 0, 20, "stage");
    for (const v of [actor.attackMultiplierQ8, actor.defenseMultiplierQ8, actor.specialAttackMultiplierQ8, actor.specialDefenseMultiplierQ8])
      redValidateMultiplier(v != null ? v : 256);
    if (actor.types.length !== 2)
      throw new RangeError("invalid-red-types");
    actor.types.forEach(typeIndex);
  }
  function redCalculateDamage(input) {
    var _a, _b, _c, _d, _e;
    const { attacker, target: target2, moveType } = input;
    validateActor(attacker);
    validateActor(target2);
    const power = integer2(input.power, 0, 200, "power");
    const critChance = integer2(input.critChance, 0, 100, "crit-chance");
    const critRoll = integer2(input.critRoll, 0, 99, "crit-roll");
    const varianceRoll = integer2(input.varianceRoll, 0, 16383, "variance-roll");
    const physical = redIsPhysical(moveType);
    const rawAtk = physical ? attacker.attack : attacker.specialAttack;
    const rawDef = physical ? target2.defense : target2.specialDefense;
    const atkStage = nativeFlashFireAttackStage(attacker.abilityPmdId ?? 0, moveType, (_a = physical ? attacker.attackStage : attacker.specialAttackStage) != null ? _a : 10, attacker.flashFireBoost ?? 0);
    const defStage = (_b = physical ? target2.defenseStage : target2.specialDefenseStage) != null ? _b : 10;
    const scaledAtk = Math.min(999, redScaledStat(rawAtk + power, "attack", atkStage, (_c = physical ? attacker.attackMultiplierQ8 : attacker.specialAttackMultiplierQ8) != null ? _c : 256));
    const negative = Boolean(attacker.residualStatus || attacker.paralysisTurns || attacker.sleepTurns || attacker.frozenTurns || attacker.confusionTurns || attacker.flinchTurns || attacker.constrictionTurns || attacker.immobilizedTurns || attacker.leechSeed || attacker.exposed || attacker.redSpeed?.down?.some?.(n=>n>0));
    const atk = nativeOffensiveStat(attacker.abilityPmdId ?? 0, scaledAtk, physical, negative, input.abilityRoll ?? 99);
    const def = redScaledStat(rawDef, "defense", defStage, (_d = physical ? target2.defenseMultiplierQ8 : target2.specialDefenseMultiplierQ8) != null ? _d : 256);
    const type = redTypeEffect(moveType, target2.types, input.targetExposed);
    const stab = moveType !== "TYPE_NONE" && attacker.types.includes(moveType);
    const critical = attacker.teamMember && critRoll < critChance && !nativePreventsCritical(target2.abilityPmdId ?? 0);
    const modifier = integer2((_e = input.moveModifierQ8) != null ? _e : 256, 0, 65535, "move-modifier");
    const result = nativeDungeonDamage(rawAtk, atk, def, attacker.level, nativeDefensiveTypeMultiplier(target2.abilityPmdId ?? 0, moveType, type.multiplierQ16), modifier,
      varianceRoll, Boolean(attacker.teamMember), stab, Boolean(input.waterSport && moveType === "TYPE_FIRE"), Boolean(critical),
      nativeLowHPTypeBoost(attacker.abilityPmdId ?? 0, moveType, attacker.hp ?? 0, attacker.maxHp ?? 0));
    if (result.overflow)
      throw new RangeError("red-fixed-overflow");
    const immune = nativeBlocksGroundDamage(target2.abilityPmdId ?? 0, moveType) || nativeFlashFireImmune(target2.abilityPmdId ?? 0, moveType);
    const guarded = nativeWonderGuardBlocks(target2.abilityPmdId ?? 0, moveType, type.effectiveness);
    const damage = immune || guarded ? 0 : result.damage, baseQ16 = result.baseQ16;
    return { damage, critical: critical && damage !== 0, stab, physical, effectiveness: immune ? 0 : type.effectiveness, baseQ16, attack: atk, defense: def };
  }
  function redAccuracyCheck(input) {
    const baseAccuracy = integer2(input.accuracy, 0, 125, "accuracy");
    const accuracy=input.quickDodger?nativeRedIQAccuracy(baseAccuracy,true):baseAccuracy;
    const roll = integer2(input.roll, 0, 99, "accuracy-roll");
    const a = redStageMultiplierQ8("accuracy", input.accuracyStage);
    integer2(input.evasionStage, 0, 20, "stage");
    const e = redStageMultiplierQ8("evasion", nativeHustleEvasion(input.attackerPmdId ?? 0, input.targetExposed ? 10 : input.evasionStage, Boolean(input.physical)));
    return nativeAccuracyCheck(accuracy, roll, a, e);
  }
  function redScaledStat(value, kind, stage = 10, multiplierQ8 = 256) {
    return Math.floor(redMultiplyQ8(value * redStageMultiplierQ8(kind, stage), redValidateMultiplier(multiplierQ8)) / 256);
  }

  // expeditions/engine/red-room-rules.js
  var RED_MAGNITUDE_DAMAGE = Object.freeze([5, 10, 15, 25, 30, 35, 40]);
  function redNaturePowerMoveId(tileset) {
    if (!Number.isSafeInteger(tileset))
      throw RangeError("invalid-red-original-tileset");
    return nativeNaturePowerMove(tileset);
  }
  function redMagnitudeSample(index) {
    if (!Number.isInteger(index) || index < 0 || index >= RED_MAGNITUDE_DAMAGE.length)
      throw RangeError("invalid-red-magnitude-roll");
    return nativeMagnitudeSample(index);
  }
  function redMagnitudeDamage(baseDamage, actor, target2, multiplierQ8, exposed = false) {
    if (nativeBlocksGroundDamage(target2.abilityPmdId ?? 0, "TYPE_GROUND")) return {damage:0,effectiveness:0,critical:false};
    const type = redTypeEffect("TYPE_GROUND", target2.types, exposed);
    if (nativeWonderGuardBlocks(target2.abilityPmdId ?? 0, "TYPE_GROUND", type.effectiveness)) return {damage:0,effectiveness:type.effectiveness,critical:false};
    const stab = actor.types.includes("TYPE_GROUND") ? Math.floor(type.multiplierQ16 * 3 / 2) : type.multiplierQ16;
    return { damage: Math.floor(baseDamage * multiplierQ8 / 256 * stab / 65536), effectiveness: type.effectiveness, critical: false };
  }
  function redNaturePowerSupported(selected) {
    return selected.id === 119 && selected.symbol === "MOVE_NATURE_POWER" && selected.rangeID === "MOVE_RANGE_SPECIAL" && selected.numberOfChainedHits === 1 && selected.basePP === 27;
  }
  function redNaturePowerDefinition(catalog, selected, context) {
    if (!redNaturePowerSupported(selected) || context.originalTilesetId === void 0)
      return;
    return catalog.move(redNaturePowerMoveId(context.originalTilesetId));
  }
  function redRoomDefinition(catalog, selected, context) {
    const move = selected.id === 119 ? redNaturePowerDefinition(catalog, selected, context) : selected;
    if (!move)
      return;
    if (move.numberOfChainedHits !== 1 || move.rangeID !== "MOVE_RANGE_ROOM_EXCEPT_USER" || move.targetingFlags !== 53 || move.type !== "TYPE_GROUND")
      return;
    if (move.id === 118 && move.symbol === "MOVE_EARTHQUAKE" || move.id === 296 && move.symbol === "MOVE_MAGNITUDE")
      return move;
  }
  function redLeaderRoomSupported(catalog, id) {
    return (id === 118 || id === 296) && !!redRoomDefinition(catalog, catalog.move(id), { actorId: "validation", protectedIds: [] });
  }
  function redRoomTargetIds(floor, actor, targets, context) {
    const room = roomAt(floor, actor);
    return targets.filter((t) => t.hp > 0 && t.id !== context.actorId && !(t.x === actor.x && t.y === actor.y) && !t.boss && !context.protectedIds.includes(t.id) && isWalkable(floor, t) && (room !== null ? t.x >= room.x - 1 && t.x <= room.x + room.width && t.y >= room.y - 1 && t.y <= room.y + room.height : Math.max(Math.abs(t.x - actor.x), Math.abs(t.y - actor.y)) <= 2)).map((t) => t.id);
  }

  // expeditions/engine/red-linked-effects.js
  function redLinkedPolicy(move) {
    if (move.numberOfChainedHits !== 1)
      return;
    if (move.symbol === "MOVE_WRAP" && move.effectKey === "MoveDescriptionWrap" && move.rangeID === "MOVE_RANGE_FRONT_FOE")
      return "wrap";
    if (move.symbol === "MOVE_INGRAIN" && move.effectKey === "MoveDescriptionIngrain" && move.rangeID === "MOVE_RANGE_USER")
      return "ingrain";
    if (move.symbol === "MOVE_LEECH_SEED" && move.effectKey === "MoveDescriptionLeechSeed" && move.rangeID === "MOVE_RANGE_CUTS_CORNERS_FOE")
      return "leech-seed";
    if (move.symbol === "MOVE_SPIDER_WEB" && move.effectKey === "MoveDescriptionLegHolder" && move.rangeID === "MOVE_RANGE_CUTS_CORNERS_FOE")
      return "immobilize";
    if (move.symbol === "MOVE_MEAN_LOOK" && move.effectKey === "MoveDescriptionLegHolder" && move.rangeID === "MOVE_RANGE_FRONT_FOE")
      return "immobilize";
    if (move.symbol === "MOVE_BLOCK" && move.effectKey === "MoveDescriptionBlock" && move.rangeID === "MOVE_RANGE_FRONT_FOE")
      return "immobilize";
  }
  function redCanSeed(target2) {
    return nativeCanApplyStatus("leech-seed", "", target2.hp, Boolean(target2.leechSeed), false, target2.types ?? []);
  }
  function redApplySeed(target2, sourceId, roll) {
    if (!redCanSeed(target2))
      return target2;
    if (!sourceId)
      throw Error("missing-red-seed-source");
    const n = roll();
    if (!Number.isInteger(n) || n < 0 || n >= 2)
      throw Error("invalid-red-seed-duration");
    return { ...target2, leechSeed: { sourceId, turns: nativeStatusDuration("leech-seed",n), countdown: 0 } };
  }
  function redApplyImmobilize(target2, roll) {
    if (target2.immobilizedTurns)
      return target2;
    const n = roll();
    if (!Number.isInteger(n) || n < 0 || n >= 3)
      throw Error("invalid-red-immobilize-duration");
    return { ...target2, ...redClearFrozenLinks(target2), immobilizedTurns: nativeStatusDuration("immobilize",n), constrictionTurns: 0, constrictionCountdown: 0, frozenTurns: 0 };
  }
  function redSeedPhase(actors) {
    var _a;
    if (new Set(actors.map((a) => a.id)).size !== actors.length)
      throw Error("duplicate-red-seed-actor");
    const next = actors.map((a) => ({ ...a })), events = [];
    for (const target2 of next) {
      const seed = target2.state.leechSeed;
      if (!seed)
        continue;
      if (!Number.isInteger(seed.turns) || seed.turns < 1 || seed.turns > 12 || !Number.isInteger(seed.countdown) || seed.countdown < 0 || seed.countdown > 2)
        throw Error("invalid-red-seed-state");
      const source = next.find((a) => a.id === seed.sourceId && a.hp > 0 && a.id !== target2.id);
      if (!source || target2.hp <= 0) {
        target2.state = { ...target2.state, leechSeed: null };
        events.push({ type: "status-ended", entityId: target2.id, status: "leech-seed" });
        continue;
      }
      if (!target2.active)
        continue;
      const turns = seed.turns - 1;
      if (turns === 0) {
        target2.state = { ...target2.state, leechSeed: null };
        events.push({ type: "status-ended", entityId: target2.id, status: "leech-seed" });
        continue;
      }
      const tick = seed.countdown <= 1;
      target2.state = { ...target2.state, leechSeed: { ...seed, turns, countdown: tick ? 2 : seed.countdown - 1 } };
      if (!tick || ((_a = target2.state.frozenTurns) != null ? _a : 0) > 0)
        continue;
      const damage = Math.min(target2.hp, 10), healing = Math.min(source.maxHp - source.hp, 10);
      target2.hp -= damage;
      source.hp += healing;
      events.push({ type: "residual-damage", entityId: target2.id, status: "leech-seed", amount: damage });
      if (healing > 0)
        events.push({ type: "move-heal", entityId: source.id, moveId: 329, amount: healing });
    }
    for (const target2 of next)
      if (target2.state.leechSeed && !next.some((a) => a.id === target2.state.leechSeed.sourceId && a.hp > 0)) {
        target2.state = { ...target2.state, leechSeed: null };
        events.push({ type: "status-ended", entityId: target2.id, status: "leech-seed" });
      }
    return { actors: next, events };
  }

  // expeditions/engine/red-speed-clock.js
  var RED_SPEED_COUNTERS = 5;
  var RED_SPEED_PHASES = 24;
  var redInitialSpeed = () => ({ up: Array(5).fill(0), down: Array(5).fill(0) });
  var validate = (state) => {
    for (const counters of [state.up, state.down]) {
      if (counters.length !== RED_SPEED_COUNTERS || counters.some((n) => !Number.isInteger(n) || n < 0 || n > 255))
        throw new RangeError("invalid-red-speed-counters");
    }
  };
  function redSpeedStage(state, baseSpeed = 1, paralyzed = false) {
    validate(state);
    if (!Number.isInteger(baseSpeed) || baseSpeed < 0 || baseSpeed > 4)
      throw new RangeError("invalid-red-base-speed");
    return nativeSpeedStage(state.up, state.down, baseSpeed, paralyzed);
  }
  function redApplySpeed(state, direction2, roll, baseSpeed = 1, paralyzed = false) {
    const stage = redSpeedStage(state, baseSpeed, paralyzed);
    if (direction2 === "up" ? stage === 4 : stage === 0)
      return state;
    const index = state[direction2].indexOf(0);
    if (index < 0)
      return state;
    const n = roll();
    if (!Number.isInteger(n) || n < 0 || n >= 2)
      throw new RangeError("invalid-red-speed-roll");
    return { ...state, [direction2]: state[direction2].map((v, i) => i === index ? nativeSpeedDuration(direction2, n) : v) };
  }
  function redTickSpeed(state) {
    validate(state);
    return { up: nativeTickSpeed(state.up), down: nativeTickSpeed(state.down) };
  }
  var activePhases = [
    [7, 15, 23],
    [3, 7, 11, 15, 19, 23],
    [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23],
    [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15, 17, 18, 19, 21, 22, 23],
    Array.from({ length: 24 }, (_, i) => i)
  ];
  function redSpeedCanAct(stage, phase) {
    if (!Number.isInteger(stage) || stage < 0 || stage > 4 || !Number.isInteger(phase) || phase < 0 || phase >= RED_SPEED_PHASES)
      throw new RangeError("invalid-red-speed-phase");
    return nativeSpeedCanAct(stage, phase);
  }
  function redNextSpeedPhase(phase) {
    if (!Number.isInteger(phase) || phase < 0 || phase >= RED_SPEED_PHASES)
      throw new RangeError("invalid-red-speed-phase");
    return nativeNextSpeedPhase(phase);
  }
  function redActorCanAct(state, phase) {
    var _a, _b;
    if (phase === void 0)
      return true;
    return redSpeedCanAct(redSpeedStage((_a = state == null ? void 0 : state.redSpeed) != null ? _a : redInitialSpeed(), 1, ((_b = state == null ? void 0 : state.paralysisTurns) != null ? _b : 0) > 0), phase);
  }
  function redTickActorSpeed(state) {
    return state.redSpeed ? { ...state, redSpeed: redTickSpeed(state.redSpeed) } : state;
  }
  function redNextActorPhase(state, phase) {
    for (let n = 0; n < 24; n++) {
      phase = redNextSpeedPhase(phase);
      if (redActorCanAct(state, phase))
        return phase;
    }
    throw Error("red-speed-no-action-phase");
  }

  // expeditions/engine/red-speed-effects.js
  var front = "MOVE_RANGE_FRONT_FOE";
  var line = "MOVE_RANGE_STRAIGHT_LINE";
  var policies = {
    MOVE_AGILITY: ["MoveDescriptionAgility", "MOVE_RANGE_ROOM_ALLIES", { mode: "team" }],
    MOVE_DRAGON_DANCE: ["MoveDescriptionDragonDance", "MOVE_RANGE_USER", { mode: "self" }],
    MOVE_SCARY_FACE: ["MoveDescriptionLowerSpeed", front, { mode: "target" }],
    MOVE_COTTON_SPORE: ["MoveDescriptionLowerSpeed", front, { mode: "target" }],
    MOVE_STRING_SHOT: ["MoveDescriptionStringShot", line, { mode: "target" }],
    MOVE_BUBBLE: ["MoveDescriptionLowerSpeedChanceDistance", line, { mode: "damage", chance: 10 }],
    MOVE_BUBBLEBEAM: ["MoveDescriptionLowerSpeedChanceDistance", line, { mode: "damage", chance: 10 }],
    MOVE_CONSTRICT: ["MoveDescriptionConstrict", front, { mode: "damage", chance: 10 }],
    MOVE_ICY_WIND: ["MoveDescriptionIcyWind", line, { mode: "damage", chance: 100 }],
    MOVE_ROCK_TOMB: ["MoveDescriptionDamageLowerSpeed", front, { mode: "damage", chance: 100 }],
    MOVE_MUD_SHOT: ["MoveDescriptionDamageLowerSpeed", "MOVE_RANGE_CUTS_CORNERS_FOE", { mode: "damage", chance: 100 }]
  };
  function redSpeedPolicy(move) {
    const p = move.symbol ? policies[move.symbol] : void 0;
    return p && move.numberOfChainedHits === 1 && move.effectKey === p[0] && move.rangeID === p[1] ? p[2] : void 0;
  }
  function redSpeedAllies(floor, actor, allies) {
    const room = roomAt(floor, actor);
    return allies.filter((a) => {
      var _a;
      return a.hp > 0 && (a.x !== actor.x || a.y !== actor.y) && (room !== null ? ((_a = roomAt(floor, a)) == null ? void 0 : _a.id) === room.id : canSeeDungeonPosition(floor, actor, a));
    });
  }
  function redSpeedChange(state, direction2, roll) {
    var _a, _b;
    const original = (_a = state.redSpeed) != null ? _a : redInitialSpeed(), paralyzed = ((_b = state.paralysisTurns) != null ? _b : 0) > 0;
    const updated = redApplySpeed(original, direction2, roll, 1, paralyzed);
    return { changed: updated !== original, speed: updated, previous: redSpeedStage(original, 1, paralyzed), next: redSpeedStage(updated, 1, paralyzed) };
  }
  function redCanChangeSpeed(state, direction2) {
    return redSpeedChange(state, direction2, () => 0).changed;
  }

  // expeditions/engine/red-stat-effects.js
  var self = (...deltas) => ({ mode: "self", deltas });
  var target = (...deltas) => ({ mode: "target", deltas });
  var secondary = (chance, ...deltas) => ({ mode: "secondary", chance, deltas });
  var user = "MOVE_RANGE_USER";
  var front2 = "MOVE_RANGE_FRONT_FOE";
  var corner = "MOVE_RANGE_CUTS_CORNERS_FOE";
  var line2 = "MOVE_RANGE_STRAIGHT_LINE";
  var policies2 = {
    MOVE_SHARPEN: ["MoveDescriptionBoostAttack", user, self(["attack", 1])],
    MOVE_HOWL: ["MoveDescriptionBoostAttack", user, self(["attack", 1])],
    MOVE_MEDITATE: ["MoveDescriptionBoostAttack", user, self(["attack", 1])],
    MOVE_SWORDS_DANCE: ["MoveDescriptionSwordsDance", user, self(["attack", 2])],
    MOVE_HARDEN: ["MoveDescriptionBoostDefense", user, self(["defense", 1])],
    MOVE_WITHDRAW: ["MoveDescriptionBoostDefense", user, self(["defense", 1])],
    MOVE_DEFENSE_CURL: ["MoveDescriptionBoostDefense", user, self(["defense", 1])],
    MOVE_IRON_DEFENSE: ["MoveDescriptionBoostDefenseTwo", user, self(["defense", 2])],
    MOVE_ACID_ARMOR: ["MoveDescriptionBoostDefenseTwo", user, self(["defense", 2])],
    MOVE_BARRIER: ["MoveDescriptionBoostDefenseTwo", user, self(["defense", 2])],
    MOVE_DOUBLE_TEAM: ["MoveDescriptionBoostEvasion", user, self(["evasion", 1])],
    MOVE_MINIMIZE: ["MoveDescriptionBoostEvasion", user, self(["evasion", 1])],
    MOVE_GROWTH: ["MoveDescriptionGrowth", user, self(["specialAttack", 1])],
    MOVE_TAIL_GLOW: ["MoveDescriptionTailGlow", user, self(["specialAttack", 2])],
    MOVE_AMNESIA: ["MoveDescriptionAmnesia", user, self(["specialDefense", 2])],
    MOVE_COSMIC_POWER: ["MoveDescriptionCosmicPower", user, self(["defense", 1], ["specialDefense", 1])],
    MOVE_BULK_UP: ["MoveDescriptionBulkUp", user, self(["attack", 1], ["defense", 1])],
    MOVE_CALM_MIND: ["MoveDescriptionCalmMind", user, self(["specialAttack", 1], ["specialDefense", 1])],
    MOVE_FAKE_TEARS: ["MoveDescriptionFakeTears", front2, target(["specialDefense", -2])],
    MOVE_METAL_SOUND: ["MoveDescriptionMetalSound", corner, target(["specialDefense", -3])],
    MOVE_SAND_ATTACK: ["MoveDescriptionLowerAccuracy", corner, target(["accuracy", -1])],
    MOVE_KINESIS: ["MoveDescriptionLowerAccuracy", front2, target(["accuracy", -1])],
    MOVE_FLASH: ["MoveDescriptionLowerAccuracy", front2, target(["accuracy", -1])],
    MOVE_IRON_TAIL: ["MoveDescriptionLowerDefenseChance", front2, secondary(30, ["defense", -1])],
    MOVE_CRUSH_CLAW: ["MoveDescriptionLowerDefenseChance", front2, secondary(50, ["defense", -1])],
    MOVE_CRUNCH: ["MoveDescriptionLowerSpecialDefenseChance", front2, secondary(20, ["specialDefense", -1])],
    MOVE_PSYCHIC: ["MoveDescriptionLowerSpecialDefenseChance", front2, secondary(10, ["specialDefense", -1])],
    MOVE_LUSTER_PURGE: ["MoveDescriptionLowerSpecialDefenseChance", front2, secondary(50, ["specialDefense", -1])],
    MOVE_SHADOW_BALL: ["MoveDescriptionShadowBall", line2, secondary(20, ["specialDefense", -1])]
  };
  function redStagePolicy(move) {
    if (!move.symbol)
      return void 0;
    const entry = policies2[move.symbol];
    return entry && move.numberOfChainedHits === 1 && move.effectKey === entry[0] && move.rangeID === entry[1] ? entry[2] : void 0;
  }
  function redStageChange(state, stat, delta) {
    var _a;
    const key4 = stat + "Stage", previous = (_a = state[key4]) != null ? _a : 10;
    if (!Number.isInteger(previous) || previous < 0 || previous > 20 || !Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 20)
      throw new RangeError("invalid-red-stage-change");
    const next = nativeClampStage(previous, delta);
    return { stat, previous, next, patch: { [key4]: next } };
  }
  function redStageFields(state) {
    const result = {};
    for (const key4 of ["attackStage", "specialAttackStage", "defenseStage", "specialDefenseStage", "accuracyStage", "evasionStage"]) {
      if (state[key4] !== void 0)
        result[key4] = state[key4];
    }
    return result;
  }
  function redDefensiveStages(state) {
    const { attackStage, specialAttackStage, ...rest } = redStageFields(state);
    return rest;
  }

  // expeditions/engine/red-multi-hit.js
  function redChainKind(move) {
    const { symbol, effectKey, rangeID, numberOfChainedHits: hits } = move;
    const front3 = rangeID === "MOVE_RANGE_FRONT_FOE", corner2 = rangeID === "MOVE_RANGE_CUTS_CORNERS_FOE", line3 = rangeID === "MOVE_RANGE_STRAIGHT_LINE";
    switch (symbol) {
      case "MOVE_DOUBLESLAP":
      case "MOVE_ARM_THRUST":
      case "MOVE_FURY_ATTACK":
      case "MOVE_FURY_SWIPES":
      case "MOVE_COMET_PUNCH":
        return hits === 0 && front3 && effectKey === "MoveDescriptionMultiHit" ? "random" : void 0;
      case "MOVE_BARRAGE":
      case "MOVE_ICICLE_SPEAR":
      case "MOVE_BONE_RUSH":
      case "MOVE_ROCK_BLAST":
        return hits === 0 && corner2 && effectKey === "MoveDescriptionMultiHit" ? "random" : void 0;
      case "MOVE_BULLET_SEED":
      case "MOVE_SPIKE_CANNON":
      case "MOVE_PIN_MISSILE":
        return hits === 0 && line3 && effectKey === "MoveDescriptionMultiHitDistance" ? "random" : void 0;
      case "MOVE_DOUBLE_KICK":
      case "MOVE_FURY_CUTTER":
        return hits === 2 && front3 && effectKey === "MoveDescriptionHitTwice" ? "double" : void 0;
      case "MOVE_BONEMERANG":
        return hits === 2 && line3 && effectKey === "MoveDescriptionBonemerang" ? "double" : void 0;
      case "MOVE_TRIPLE_KICK":
        return hits === 3 && front3 && effectKey === "MoveDescriptionTripleKick" ? "triple-kick" : void 0;
      case "MOVE_TWINEEDLE":
        return hits === 2 && line3 && effectKey === "MoveDescriptionTwineedle" ? "twineedle" : void 0;
      case "MOVE_ICE_BALL":
      case "MOVE_ROLLOUT":
        return hits === 5 && (symbol === "MOVE_ICE_BALL" ? corner2 : front3) && effectKey === "MoveDescriptionMultiHitUntilMiss" ? "rolling" : void 0;
      default:
        return void 0;
    }
  }
  function redChainCount(kind, roll) {
    if (kind === "random") {
      const n = roll();
      if (!Number.isInteger(n) || n < 0 || n >= 4)
        throw new RangeError("invalid-red-chain-count");
      return nativeChainCount(kind, n);
    }
    return nativeChainCount(kind, 0);
  }
  function redChainModifierQ8(kind, index) {
    const max = kind === "random" || kind === "rolling" ? 5 : kind === "triple-kick" ? 3 : 2;
    if (!Number.isInteger(index) || index < 0 || index >= max)
      throw new RangeError("invalid-red-chain-index");
    return nativeChainModifier(kind, index);
  }

  // expeditions/engine/red-paralysis.js
  var RED_PARALYSIS_TURNS = 2;
  function redSecondaryParalysis(roll) {
    if (!Number.isInteger(roll) || roll < 0 || roll >= 100)
      throw new RangeError("invalid-red-secondary-roll");
    return nativeSecondaryParalysis(roll);
  }
  function redApplyParalysis(target2) {
    var _a;
    if (target2.hp <= 0 || redAbilityBlocksStatus(target2,"paralysis") || ((_a = target2.paralysisTurns) != null ? _a : 0) > 0)
      return target2;
    return { ...target2, paralysisTurns: iqCurableTurns(target2,RED_PARALYSIS_TURNS-1), ...target2.residualStatus ? { residualStatus: null, residualCountdown: 0 } : {} };
  }
  function redParalysisTurn(target2) {
    var _a;
    const turns = (_a = target2.paralysisTurns) != null ? _a : 0;
    if (!Number.isInteger(turns) || turns < 0 || turns > RED_PARALYSIS_TURNS)
      throw new RangeError("invalid-red-paralysis-turns");
    if (!turns)
      return { enemy: target2, blocksAttack: false, blocksMovement: false, ended: false };
    const tick = nativeParalysisCounter(turns);
    return { enemy: { ...target2, paralysisTurns: tick.remaining }, blocksAttack: tick.attack, blocksMovement: tick.movement, ended: tick.ended };
  }

  // expeditions/engine/red-move-planner.js
  function redMoveEffect(move, hasSpeed = false) {
    if (move.numberOfChainedHits !== 1)
      return redChainKind(move) ? "multi-hit" : void 0;
    const linked = redLinkedPolicy(move);
    if (linked)
      return linked;
    const speed = redSpeedPolicy(move);
    if (speed)
      return hasSpeed ? speed.mode === "self" ? "self-speed" : speed.mode === "team" ? "team-speed" : speed.mode === "target" ? "target-speed" : "damage-speed" : void 0;
    const multiplier = redMultiplierPolicy(move);
    if (multiplier)
      return multiplier.chance === void 0 ? "target-multiplier" : "damage-multiplier";
    const stages = redStagePolicy(move);
    if (stages)
      return stages.mode === "self" ? "self-stage" : stages.mode === "target" ? "target-stage" : "damage-stage";
    switch (move.symbol) {
      case "MOVE_FISSURE":
      case "MOVE_HORN_DRILL":
      case "MOVE_GUILLOTINE":
      case "MOVE_SHEER_COLD":
        return move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "direct-ko" : void 0;
      case "MOVE_BITE":
      case "MOVE_STOMP":
      case "MOVE_NEEDLE_ARM":
      case "MOVE_ROLLING_KICK":
      case "MOVE_HEADBUTT":
      case "MOVE_ASTONISH":
      case "MOVE_HYPER_FANG":
      case "MOVE_BONE_CLUB":
        return move.effectKey === "MoveDescriptionCringe" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "damage-flinch" : void 0;
      case "MOVE_ROCK_SLIDE":
        return move.effectKey === "MoveDescriptionRockSlide" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "damage-flinch" : void 0;
      case "MOVE_FAKE_OUT":
        return move.effectKey === "MoveDescriptionFakeOut" && move.rangeID === "MOVE_RANGE_TWO_TILES_FOE" ? "damage-flinch" : void 0;
      case "MOVE_CLAMP":
      case "MOVE_BIND":
      case "MOVE_SAND_TOMB":
        return move.effectKey === "MoveDescriptionConstriction" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "damage-constriction" : void 0;
      case "MOVE_FIRE_SPIN":
        return move.effectKey === "MoveDescriptionFireSpin" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "damage-constriction" : void 0;
      // Source move_orb_actions_1/2/3.c: aerial exceptions and Surf.
      case "MOVE_STUN_SPORE":
        return move.type === "TYPE_GRASS" && move.effectKey === "MoveDescriptionStunSpore" && move.rangeID === "MOVE_RANGE_ONE_TILE_FOE" && move.targetingFlags === 32 ? "paralysis" : void 0;
      case "MOVE_SWIFT":
        return move.type === "TYPE_NORMAL" && move.effectKey === "MoveDescriptionNeverMiss" && move.rangeID === "MOVE_RANGE_CUTS_CORNERS_FOE" && move.targetingFlags === 128 ? "damage" : void 0;
      case "MOVE_GUST":
      case "MOVE_SKY_UPPERCUT":
      case "MOVE_SURF":
        return move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "damage" : void 0;
      case "MOVE_TWISTER":
        return move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "damage-flinch" : void 0;
      case "MOVE_THUNDER":
        return move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "damage-paralysis" : void 0;
      case "MOVE_WHIRLPOOL":
        return move.effectKey === "MoveDescriptionWhirlpool" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "damage-constriction" : void 0;
      case "MOVE_ABSORB":
      case "MOVE_MEGA_DRAIN":
      case "MOVE_GIGA_DRAIN":
      case "MOVE_LEECH_LIFE":
        return move.effectKey === "MoveDescriptionDrain" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "drain" : void 0;
      case "MOVE_CONFUSE_RAY":
        return move.type === "TYPE_GHOST" && move.effectKey === "MoveDescriptionConfuseRay" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "confusion" : void 0;
      case "MOVE_SUPERSONIC":
        return move.type === "TYPE_NORMAL" && move.effectKey === "MoveDescriptionConfuse" && move.rangeID === "MOVE_RANGE_CUTS_CORNERS_FOE" ? "confusion" : void 0;
      case "MOVE_CONFUSION":
        return move.type === "TYPE_PSYCHIC" && move.effectKey === "MoveDescriptionConfuseChance" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "damage-confusion" : void 0;
      case "MOVE_PSYBEAM":
      case "MOVE_SIGNAL_BEAM":
        return move.effectKey === "MoveDescriptionConfuseChanceDistance" && move.rangeID === "MOVE_RANGE_STRAIGHT_LINE" ? "damage-confusion" : void 0;
      case "MOVE_WATER_PULSE":
        return move.type === "TYPE_WATER" && move.effectKey === "MoveDescriptionWaterPulse" && move.rangeID === "MOVE_RANGE_STRAIGHT_LINE" ? "damage-confusion" : void 0;
      case "MOVE_ICE_BEAM":
        return move.type === "TYPE_ICE" && move.effectKey === "MoveDescriptionIceBeam" && move.rangeID === "MOVE_RANGE_STRAIGHT_LINE" ? "damage-freeze" : void 0;
      case "MOVE_FLAMETHROWER":
        return move.type === "TYPE_FIRE" && move.effectKey === "MoveDescriptionFlamethrower" && move.rangeID === "MOVE_RANGE_STRAIGHT_LINE" ? "damage-burn" : void 0;
      case "MOVE_RAZOR_LEAF":
      case "MOVE_AEROBLAST":
        return move.effectKey === "MoveDescriptionHighCriticalDistance" && move.rangeID === "MOVE_RANGE_STRAIGHT_LINE" ? "damage" : void 0;
      case "MOVE_TOXIC":
        return move.type === "TYPE_POISON" && move.effectKey === "MoveDescriptionToxic" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "bad-poison" : void 0;
      case "MOVE_POISON_FANG":
        return move.type === "TYPE_POISON" && move.effectKey === "MoveDescriptionPoisonFang" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "damage-bad-poison" : void 0;
      case "MOVE_POWDER_SNOW":
        return move.type === "TYPE_ICE" && move.effectKey === "MoveDescriptionFreezeChanceRoom" && move.rangeID === "MOVE_RANGE_ROOM_FOES" ? "damage-freeze" : void 0;
      case "MOVE_BLIZZARD":
        return move.type === "TYPE_ICE" && move.effectKey === "MoveDescriptionFreezeChanceRoom" && move.rangeID === "MOVE_RANGE_CUTS_CORNERS_FOE" ? "damage-freeze" : void 0;
      case "MOVE_ICE_PUNCH":
        return move.type === "TYPE_ICE" && move.effectKey === "MoveDescriptionFreezeChanceRoom" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "damage-freeze" : void 0;
      case "MOVE_EMBER":
      case "MOVE_FIRE_BLAST":
        return move.type === "TYPE_FIRE" && move.effectKey === "MoveDescriptionBurnChance" && move.rangeID === "MOVE_RANGE_CUTS_CORNERS_FOE" ? "damage-burn" : void 0;
      case "MOVE_FIRE_PUNCH":
        return move.type === "TYPE_FIRE" && move.effectKey === "MoveDescriptionBurnChance" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "damage-burn" : void 0;
      case "MOVE_WILL_O_WISP":
        return move.type === "TYPE_FIRE" && move.effectKey === "MoveDescriptionWillOWisp" && move.rangeID === "MOVE_RANGE_CUTS_CORNERS_FOE" ? "burn" : void 0;
      case "MOVE_POISON_GAS":
      case "MOVE_POISONPOWDER":
        return move.type === "TYPE_POISON" && move.effectKey === "MoveDescriptionPoison" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "poison" : void 0;
      case "MOVE_POISON_STING":
        return move.type === "TYPE_POISON" && move.effectKey === "MoveDescriptionPoisonChance" && move.rangeID === "MOVE_RANGE_CUTS_CORNERS_FOE" ? "damage-poison" : void 0;
      case "MOVE_SMOG":
        return move.type === "TYPE_POISON" && move.effectKey === "MoveDescriptionPoisonChance" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "damage-poison" : void 0;
      case "MOVE_HYPNOSIS":
      case "MOVE_GRASSWHISTLE":
        return move.effectKey === "MoveDescriptionSleep" && move.rangeID === "MOVE_RANGE_CUTS_CORNERS_FOE" ? "sleep" : void 0;
      case "MOVE_SLEEP_POWDER":
        return move.type === "TYPE_GRASS" && move.effectKey === "MoveDescriptionSleepPowder" && move.rangeID === "MOVE_RANGE_ONE_TILE_FOE" ? "sleep" : void 0;
      case "MOVE_SPORE":
        return move.type === "TYPE_GRASS" && move.effectKey === "MoveDescriptionSpore" && move.rangeID === "MOVE_RANGE_ROOM_FOES" ? "sleep" : void 0;
      case "MOVE_TACKLE":
      case "MOVE_SCRATCH":
      case "MOVE_POUND":
      case "MOVE_VINE_WHIP":
        return move.effectKey === "MoveDescriptionDamage" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "damage" : void 0;
      case "MOVE_QUICK_ATTACK":
        return move.effectKey === "MoveDescriptionTwoTilesAhead" && move.rangeID === "MOVE_RANGE_TWO_TILES_FOE" ? "damage" : void 0;
      case "MOVE_THUNDERSHOCK":
        return move.type === "TYPE_ELECTRIC" && move.effectKey === "MoveDescriptionParalyzeChance" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "damage-paralysis" : void 0;
      case "MOVE_THUNDER_WAVE":
        return move.type === "TYPE_ELECTRIC" && move.effectKey === "MoveDescriptionParalyze" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "paralysis" : void 0;
      case "MOVE_LOW_KICK":
        return move.type === "TYPE_FIGHTING" && move.effectKey === "MoveDescriptionLowKick" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "weight-damage" : void 0;
      case "MOVE_WATER_SPORT":
        return move.type === "TYPE_WATER" && move.effectKey === "MoveDescriptionWaterSport" && move.rangeID === "MOVE_RANGE_FLOOR_POKEMON" ? "water-sport" : void 0;
      case "MOVE_HELPING_HAND":
        return move.type === "TYPE_NORMAL" && move.effectKey === "MoveDescriptionHelpingHand" && move.rangeID === "MOVE_RANGE_ROOM_ONLY" ? "helping-hand" : void 0;
      case "MOVE_GROWL":
        return move.effectKey === "MoveDescriptionGrowl" && move.rangeID === "MOVE_RANGE_ROOM_FOES" ? "lower-attack" : void 0;
      case "MOVE_TAIL_WHIP":
      case "MOVE_LEER":
        return move.effectKey === "MoveDescriptionLowerDefense" && move.rangeID === "MOVE_RANGE_FRONT_FOE" ? "lower-defense" : void 0;
      default:
        return void 0;
    }
  }
  var same = (a, b) => a.x === b.x && a.y === b.y;
  var validDirection = (dx, dy) => Number.isInteger(dx) && Number.isInteger(dy) && Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && (dx !== 0 || dy !== 0);
  function planRedMove(input) {
    var _a, _b, _c;
    const { catalog, slots, slot, floor, actor, dx, dy, enemies, allies = [] } = input;
    if (!Number.isInteger(slot) || slot < 0 || slot >= slots.length || slots.length > 4 || !validDirection(dx, dy) || !isWalkable(floor, actor) && !(input.wallAttacker && ((_a = floor.redSecondaryTerrain) == null ? void 0 : _a.wallCombat) && redLeaderWallTile(floor, actor)) || new Set(slots.map((s) => s.moveId)).size !== slots.length)
      return { accepted: false, reason: "invalid" };
    for (const s of slots) {
      if (!Number.isInteger(s.moveId) || s.moveId < 1 || s.moveId > 412 || !Number.isInteger(s.pp) || s.pp < 0 || s.pp > s.maxPp || s.maxPp !== catalog.move(s.moveId).basePP)
        return { accepted: false, reason: "invalid" };
    }
    const selected = slots[slot];
    if (selected.pp === 0 && input.chargeMode !== "release")
      return { accepted: false, reason: "no-pp" };
    const selectedDefinition = catalog.move(selected.moveId);
    if (!isWalkable(floor, actor) && (selectedDefinition.id === 119 || [118, 296].includes(selectedDefinition.id) || selectedDefinition.rangeID.startsWith("MOVE_RANGE_ROOM") || selectedDefinition.rangeID === "MOVE_RANGE_ONE_TILE_FOE" || selectedDefinition.rangeID === "MOVE_RANGE_FLOOR_POKEMON" || input.chargeMode))
      return { accepted: false, reason: "unsupported" };
    const nature = selectedDefinition.id === 119;
    if (nature && (!input.roomCombat || input.chargeMode))
      return { accepted: false, reason: "unsupported" };
    const definition = nature ? redNaturePowerDefinition(catalog, selectedDefinition, input.roomCombat) : selectedDefinition;
    if (!definition)
      return { accepted: false, reason: "unsupported" };
    if (input.roomCombat && [118, 296].includes(definition.id)) {
      if (input.chargeMode || !input.roomCombat.actorId)
        return { accepted: false, reason: "invalid" };
      if (!redRoomDefinition(catalog, definition, input.roomCombat))
        return { accepted: false, reason: "unsupported" };
      return {
        accepted: true,
        definition,
        effect: definition.id === 296 ? "room-magnitude" : "room-earthquake",
        targetIds: redRoomTargetIds(floor, actor, enemies, input.roomCombat),
        nextSlots: slots.map((s, i) => i === slot ? { ...s, pp: s.pp - 1 } : s)
      };
    }
    if (nature && !input.roomCombat.actorId)
      return { accepted: false, reason: "invalid" };
    const charge = input.chargeMode ? redChargeProfile(definition.id) : void 0;
    if (input.chargeMode && (!charge || charge.basePp !== definition.basePP || definition.numberOfChainedHits !== 1 || definition.targetingFlags !== 116))
      return { accepted: false, reason: "unsupported" };
    const effect = charge ? input.chargeMode === "start" ? "charge-start" : "charge-release" : redMoveEffect(definition, input.hasSpeed);
    if (!effect)
      return { accepted: false, reason: "unsupported" };
    const living = enemies.filter((e) => e.hp > 0 && (isWalkable(floor, e) || input.wallAttacker && redWallActorTile(floor, e)) && !same(actor, e) && !allies.some((a) => same(a, e)));
    const natureProtected = (e) => !!e.boss || input.roomCombat.protectedIds.includes(e.id);
    const natureLine = nature && definition.rangeID === "MOVE_RANGE_STRAIGHT_LINE" && (definition.targetingFlags & 15) === 2;
    const eligible = nature ? living.filter((e) => !natureProtected(e) && !e.teamMember) : living;
    if (natureLine) {
      const bodies = enemies.filter((e) => e.hp > 0 && isWalkable(floor, e) && !same(actor, e) && redIncomingChargePolicy(e.activeChargeMoveId, definition.id).allowed);
      const registered = (p) => enemies.some((e) => e.hp > 0 && same(e, p));
      const obstacles = [...allies.filter((a) => !registered(a)), ...bodies.filter(natureProtected)];
      const ray = traceRedProjectile(floor, actor, dx, dy, bodies.filter((e) => !natureProtected(e)), obstacles);
      return { accepted: true, definition, effect, targetIds: ray.target ? [ray.target.id] : [], nextSlots: slots.map((s, i) => i === slot ? { ...s, pp: s.pp - 1 } : s) };
    }
    let targetIds = [];
    if (effect === "charge-start" || effect === "ingrain" || effect === "water-sport" || effect === "self-stage" || effect === "self-speed" || effect === "team-speed") {
    } else if (effect === "helping-hand") {
      const room = roomAt(floor, actor), partner = input.companion;
      if (partner && partner.hp > 0 && isWalkable(floor, partner) && !same(actor, partner) && (room !== null ? ((_b = roomAt(floor, partner)) == null ? void 0 : _b.id) === room.id : canSeeDungeonPosition(floor, actor, partner)))
        targetIds = [(_c = partner.id) != null ? _c : "story-companion"];
    } else if (definition.rangeID === "MOVE_RANGE_ONE_TILE_FOE") {
      targetIds = eligible.filter((e) => isWalkable(floor, e) && Math.max(Math.abs(e.x - actor.x), Math.abs(e.y - actor.y)) === 1).map((e) => e.id);
    } else if (definition.rangeID === "MOVE_RANGE_ROOM_FOES") {
      const room = roomAt(floor, actor);
      targetIds = eligible.filter((e) => {
        var _a2;
        return isWalkable(floor, e) && (room !== null ? ((_a2 = roomAt(floor, e)) == null ? void 0 : _a2.id) === room.id : canSeeDungeonPosition(floor, actor, e));
      }).map((e) => e.id);
    } else if (definition.rangeID === "MOVE_RANGE_STRAIGHT_LINE") {
      const ray = traceRedProjectile(floor, actor, dx, dy, eligible, allies);
      if (ray.target)
        targetIds = [ray.target.id];
    } else {
      let point = actor;
      const range2 = definition.rangeID === "MOVE_RANGE_TWO_TILES_FOE" ? 2 : 1;
      for (let step = 0; step < range2; step++) {
        const cuts = definition.rangeID === "MOVE_RANGE_CUTS_CORNERS_FOE" || effect === "charge-release" && definition.rangeID === "MOVE_RANGE_CUTS_CORNERS";
        if (step > 0 && !isWalkable(floor, point))
          break;
        if (!redAttackStep(floor, point, dx, dy, !!input.wallAttacker, cuts))
          break;
        point = { x: point.x + dx, y: point.y + dy };
        if (allies.some((a) => same(a, point)))
          break;
        const target2 = eligible.find((e) => same(e, point));
        if (target2) {
          targetIds = [target2.id];
          break;
        }
      }
    }
    if (!nature && !targetIds.length && effect !== "charge-start" && effect !== "charge-release" && effect !== "ingrain" && effect !== "self-stage" && effect !== "self-speed" && effect !== "team-speed" && effect !== "water-sport" && (!input.allowEmptyTarget || effect === "helping-hand"))
      return { accepted: false, reason: "no-target" };
    return {
      accepted: true,
      definition,
      effect,
      targetIds,
      nextSlots: input.chargeMode === "release" ? slots : slots.map((s, i) => i === slot ? { ...s, pp: s.pp - 1 } : s)
    };
  }

  // expeditions/engine/red-move-execution.js
  function executeRedMove(input) {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    const { actor, targets, roll } = input;
    const secondary = (target, chance, n) => nativeSecondaryEffect(actor.abilityPmdId ?? 0, target.abilityPmdId ?? 0, chance, n);
    if (new Set(targets.map((t) => t.id)).size !== targets.length)
      return { accepted: false, reason: "invalid" };
    const plan = planRedMove({ ...input, enemies: targets });
    if (!plan.accepted)
      return plan;
    const move = plan.definition;
    if (!RED_TYPES.includes(move.type))
      return { accepted: false, reason: "unsupported" };
    const outcomes = [];
    if(move.type==="TYPE_ELECTRIC" && plan.effect!=="charge-start" && plan.targetIds.length){
      const rod=targets.filter(t=>t.hp>0&&Boolean(t.teamMember)!==Boolean(actor.teamMember)&&nativeHasLightningRod(t.abilityPmdId??0)).slice(-1)[0];
      if(rod)plan.targetIds=plan.targetIds.map(id=>id===rod.id||(!targets.find(t=>t.id===id)?.activeChargeMoveId&&!rod.activeChargeMoveId)?rod.id:id);
    }
    if(input.chargeMode!=="release" && plan.effect!=="charge-start" && move.symbol!=="MOVE_REGULAR_ATTACK" && move.symbol!=="MOVE_STRUGGLE"){
      const pressure=targets.some(t=>plan.targetIds.includes(t.id)&&t.hp>0&&Boolean(t.teamMember)!==Boolean(actor.teamMember)&&nativeHasPressure(t.abilityPmdId??0));
      if(pressure)plan.nextSlots=plan.nextSlots.map((slot,i)=>i===input.slot?{...slot,pp:nativePressureRemainingPP(slot.pp,true)}:slot);
    }
    if (plan.effect === "charge-start")
      return { accepted: true, moveId: move.id, slots: plan.nextSlots, targets, outcomes };
    const charge = plan.effect === "charge-release" ? redChargeProfile(move.id) : void 0;
    const next = /* @__PURE__ */ new Map();
    const stages = redStagePolicy(move), multiplier = redMultiplierPolicy(move), speed = redSpeedPolicy(move);
    const applySpeed = (t, recipient, id, direction2) => {
      const change = redSpeedChange(t, direction2, () => roll("speed-duration", id, 2));
      if (change.changed)
        outcomes.push({ kind: "speed-change", recipient, targetId: id, speed: change.speed, previous: change.previous, next: change.next });
      return change;
    };
    if (plan.effect === "ingrain") {
      const patch = redApplyIngrain(actor, () => roll("status-duration", "self", 15));
      if (patch)
        outcomes.push({ kind: "self-condition", patch, status: "ingrain", turns: patch.ingrain.turns });
      return { accepted: true, moveId: move.id, slots: plan.nextSlots, targets, outcomes };
    }
    if ((speed == null ? void 0 : speed.mode) === "self" || (speed == null ? void 0 : speed.mode) === "team") {
      if (speed.mode === "self") {
        const change = redStageChange(actor, "attack", 1);
        outcomes.push({ kind: "self-stat-change", stat: "attack", previous: change.previous, next: change.next });
      }
      applySpeed(actor, "self", "self", "up");
      if (speed.mode === "team")
        for (const ally of redSpeedAllies(input.floor, actor, (_a = input.speedAllies) != null ? _a : []))
          applySpeed(ally, "ally", ally.id, "up");
      return { accepted: true, moveId: move.id, slots: plan.nextSlots, targets, outcomes };
    }
    if ((stages == null ? void 0 : stages.mode) === "self") {
      let state = actor;
      for (const [stat, delta] of stages.deltas) {
        const change = redStageChange(state, stat, delta);
        state = { ...state, ...change.patch };
        outcomes.push({ kind: "self-stat-change", stat, previous: change.previous, next: change.next });
      }
      return { accepted: true, moveId: move.id, slots: plan.nextSlots, targets, outcomes };
    }
    if (plan.effect === "water-sport") {
      const duration = roll("floor-duration", "floor", 2);
      if (!Number.isInteger(duration) || duration < 0 || duration >= 2)
        throw new RangeError("invalid-red-floor-roll");
      outcomes.push({ kind: "floor-effect", effect: "water-sport", turns: 10 + duration });
      return { accepted: true, moveId: move.id, slots: plan.nextSlots, targets, outcomes };
    }
    if (plan.effect === "helping-hand") {
      const partner = input.companion;
      const boost = (stage) => {
        if (!Number.isInteger(stage) || stage < 0 || stage > 20)
          throw new RangeError("invalid-red-stage");
        return Math.min(20, stage + 1);
      };
      outcomes.push({ kind: "ally-boost", targetId: (_b = partner.id) != null ? _b : "story-companion", attackStage: boost((_c = partner.attackStage) != null ? _c : 10), specialAttackStage: boost((_d = partner.specialAttackStage) != null ? _d : 10) });
      return { accepted: true, moveId: move.id, slots: plan.nextSlots, targets, outcomes };
    }
    if (plan.effect === "weight-damage" && plan.targetIds.some((id) => {
      var _a2;
      return ((_a2 = targets.find((t) => t.id === id)) == null ? void 0 : _a2.weightQ8) === void 0;
    }))
      return { accepted: false, reason: "unsupported" };
    const chain = redChainKind(move);
    const count = chain ? redChainCount(chain, () => roll("chain-count", JSON.stringify(["chain", move.id]), 4)) : 1;
    const magnitude = plan.effect === "room-magnitude" ? redMagnitudeSample(roll("magnitude", input.roomCombat.actorId, 7)) : void 0;
    let chainLanded = false, contactFlags=0;
    const hit = (t, check, rollId) => {
      var _a2, _b2;
      return redAccuracyCheck({
        accuracy: check === 1 ? move.accuracy1 : move.accuracy2,
        attackerPmdId: actor.abilityPmdId ?? 0, physical: redIsPhysical(move.type),
        quickDodger:!!t.iqFlags&&!!(t.iqFlags&(1<<5)),
        accuracyStage: (_a2 = actor.accuracyStage) != null ? _a2 : 10,
        evasionStage: (_b2 = t.evasionStage) != null ? _b2 : 10,
        roll: roll(check === 1 ? "accuracy1" : "accuracy2", rollId, 100),
        ...t.exposed !== void 0 ? { targetExposed: t.exposed } : {}
      }).hit;
    };
    chainLoop: for (let index = 0; index < count; index++) {
      for (const id of plan.targetIds) {
        if(actor.hp+redMoveHealing({outcomes},actor.hp,actor.maxHp)<=0)break chainLoop;
        let target2 = (_e = next.get(id)) != null ? _e : targets.find((t) => t.id === id);
        if (target2.hp <= 0)
          break chainLoop;
        const rollId = chain ? JSON.stringify(["hit", index, id]) : id;
        if (!hit(target2, 1, rollId)) {
          outcomes.push({ kind: "miss", targetId: id, check: 1 });
          if (chain === "rolling")
            break chainLoop;
          continue;
        }
        if (nativeBlocksSoundMove(target2.abilityPmdId ?? 0, move.symbol ?? "")) {
          outcomes.push({ kind: "miss", targetId: id, check: 1 });
          continue;
        }
        const incomingCharge = redIncomingChargePolicy(target2.activeChargeMoveId, move.id);
        if (!incomingCharge.allowed) {
          outcomes.push({ kind: "status-blocked", targetId: id, status: "charge" });
          if (chain === "rolling")
            break chainLoop;
          continue;
        }
        if (redIsFrozen(target2)) {
          if (plan.effect !== "damage-burn" && move.symbol !== "MOVE_FIRE_SPIN") {
            outcomes.push({ kind: "status-blocked", targetId: id, status: "freeze" });
            if (chain === "rolling")
              break chainLoop;
            continue;
          }
          target2 = { ...target2, frozenTurns: 0 };
          next.set(id, target2);
          outcomes.push({ kind: "status-ended", targetId: id, status: "freeze" });
        }
        const applyParalysis = (t) => {
          if (redAbilityBlocksStatus(t,"paralysis")) { outcomes.push({kind:"status-blocked",targetId:id,status:"paralysis"}); return; }
          const updated = redApplyParalysis(t);
          if (updated !== t) {
            next.set(id, updated);
            outcomes.push({ kind: "status-applied", targetId: id, status: "paralysis", turns: updated.paralysisTurns });
          }
        };
        const applyExtra = (t, status) => {
          if(redAbilityBlocksStatus(t,status) || (status==="sleep"&&(t.iqFlags&(1<<17)))){outcomes.push({kind:"status-blocked",targetId:id,status});return;}
          const updated = redInflictStatus(t, status, () => roll("status-duration", rollId, redStatusRollUpper(status)));
          if (updated !== t) {
            next.set(id, updated);
            outcomes.push({ kind: "status-applied", targetId: id, status, turns: status === "sleep" ? updated.sleepTurns : status === "freeze" ? updated.frozenTurns : status === "confusion" ? updated.confusionTurns : status === "flinch" ? updated.flinchTurns : status === "constriction" ? updated.constrictionTurns : 127 });
          }
        };
        if (plan.effect === "burn" || plan.effect === "poison" || plan.effect === "sleep" || plan.effect === "bad-poison" || plan.effect === "confusion") {
          applyExtra(target2, plan.effect);
          continue;
        }
        if (plan.effect === "paralysis") {
          applyParalysis(target2);
          continue;
        }
        const applyStages = (t) => {
          let updated = t;
          for (const [stat, delta] of stages.deltas) {
            if (delta < 0 && nativeProtectsStats(updated.abilityPmdId ?? 0)) continue;
            const change = redStageChange(updated, stat, delta);
            updated = { ...updated, ...change.patch };
            outcomes.push({ kind: "stat-change", targetId: id, stat, previous: change.previous, next: change.next });
          }
          next.set(id, updated);
        };
        const applyMultiplier = (t) => {
          if (multiplier.factorQ8 < 256 && nativeProtectsStats(t.abilityPmdId ?? 0)) return;
          const change = redMultiplierChange(t, multiplier.stat, multiplier.factorQ8);
          next.set(id, { ...t, ...change.patch });
          outcomes.push({ kind: "multiplier-change", targetId: id, stat: change.stat, previousQ8: change.previous, nextQ8: change.next });
        };
        if (plan.effect === "wrap") {
          if (!input.actorId)
            return { accepted: false, reason: "unsupported" };
          const pair = redWrapPair(actor, target2, input.actorId, id, () => roll("status-duration", rollId, 3));
          if (pair) {
            next.set(id, { ...target2, ...pair.target });
            outcomes.push({ kind: "self-condition", patch: pair.source, status: "wrap", turns: 127 }, { kind: "status-applied", targetId: id, status: "wrap", turns: pair.turns });
          }
          continue;
        }
        if (plan.effect === "leech-seed" || plan.effect === "immobilize") {
          if (plan.effect === "leech-seed" && !input.actorId)
            return { accepted: false, reason: "unsupported" };
          const updated = plan.effect === "leech-seed" ? redApplySeed(target2, input.actorId, () => roll("status-duration", rollId, 2)) : redApplyImmobilize(target2, () => roll("status-duration", rollId, 3));
          if (updated !== target2) {
            next.set(id, updated);
            outcomes.push({ kind: "status-applied", targetId: id, status: plan.effect, turns: plan.effect === "leech-seed" ? updated.leechSeed.turns : updated.immobilizedTurns });
          }
          continue;
        }
        if ((speed == null ? void 0 : speed.mode) === "target") {
          const change = applySpeed(target2, "target", id, "down");
          if (change.changed)
            next.set(id, { ...target2, redSpeed: change.speed });
          continue;
        }
        if (multiplier && multiplier.chance === void 0) {
          applyMultiplier(target2);
          continue;
        }
        if ((stages == null ? void 0 : stages.mode) === "target") {
          applyStages(target2);
          continue;
        }
        if (plan.effect === "lower-attack" || plan.effect === "lower-defense") {
          if (nativeProtectsStats(target2.abilityPmdId ?? 0)) continue;
          const stat = plan.effect === "lower-attack" ? "attack" : "defense";
          const previous = (_f = stat === "attack" ? target2.attackStage : target2.defenseStage) != null ? _f : 10;
          const stage = redLowerStage(previous);
          next.set(id, { ...target2, ...stat === "attack" ? { attackStage: stage } : { defenseStage: stage } });
          outcomes.push({ kind: "stat-change", targetId: id, stat, previous, next: stage });
          continue;
        }
        if (plan.effect === "direct-ko") {
          // Red Rescue Team applies a 9999-point OHKO sentinel after accuracy.
          const blocked = nativeBlocksDirectKO(target2.abilityPmdId ?? 0, 9999, false);
          const immune = redTypeEffect(move.type, target2.types, target2.exposed).multiplierQ16 === 0
            || (move.symbol === "MOVE_FISSURE" && nativeBlocksGroundDamage(target2.abilityPmdId ?? 0, move.type));
          if (blocked || immune) {
            outcomes.push({ kind: "status-blocked", targetId: id, status: blocked ? "sturdy" : "immunity" });
          } else {
            const damage = Math.min(target2.hp, 9999);
            next.set(id, { ...target2, hp: target2.hp - damage, ...damage > 0 ? { redMoveHit: true } : {} });
            outcomes.push({ kind: "damage", targetId: id, damage, critical: false, effectiveness: 2 });
          }
          continue;
        }
        const result = magnitude ? redMagnitudeDamage(magnitude.baseDamage, actor, target2, incomingCharge.multiplierQ8, target2.exposed) : redCalculateDamage({
          attacker: actor,
          target: target2,
          moveType: move.type,
          power: move.basePower,
          critChance: (_g = move.critChance) != null ? _g : 0,
          critRoll: roll("critical", rollId, 100),
          abilityRoll: nativeHasPowerAbility(actor.abilityPmdId ?? 0) && redIsPhysical(move.type) ? roll("ability-power", rollId, 100) : 99,
          varianceRoll: roll("variance", rollId, 16384),
          ...target2.exposed !== void 0 ? { targetExposed: target2.exposed } : {},
          moveModifierQ8: Math.floor((charge ? redChargeReleaseMultiplierQ8(charge.kind, (_h = input.chargeWeather) != null ? _h : "clear") : chain ? redChainModifierQ8(chain, index) : plan.effect === "weight-damage" ? target2.weightQ8 : 256) * incomingCharge.multiplierQ8 / 256),
          ...input.waterSport ? { waterSport: true } : {}
        });
        const twineedlePoison = (t) => {
          if (chain !== "twineedle" || index !== 1 || !chainLanded || t.hp <= 0)
            return;
          const n = roll("secondary", rollId, 100);
          if (!Number.isInteger(n) || n < 0 || n >= 100)
            throw Error("invalid-red-secondary-roll");
          if (secondary(t,20,n))
            applyExtra(t, "poison");
        };
        if (!magnitude && !hit(target2, 2, rollId)) {
          outcomes.push({ kind: "miss", targetId: id, check: 2 });
          twineedlePoison(target2);
          if (chain === "rolling")
            break chainLoop;
          continue;
        }
        if (nativeFlashFireImmune(target2.abilityPmdId ?? 0, move.type)) {
          const boosted = nativeFlashFireNextBoost(target2.abilityPmdId ?? 0, target2.flashFireBoost ?? 0);
          next.set(id, { ...target2, flashFireBoost: boosted });
          if (boosted !== (target2.flashFireBoost ?? 0)) outcomes.push({ kind: "flash-fire-boost", targetId: id, next: boosted });
          else outcomes.push({ kind: "status-blocked", targetId: id, status: "flash-fire" });
          if (chain === "rolling") break chainLoop;
          continue;
        }
        if (nativeAbsorbsElement(target2.abilityPmdId ?? 0, move.type)) {
          const healing = nativeBoundedHealing(target2.hp, target2.maxHp ?? target2.hp, result.damage);
          next.set(id, { ...target2, hp: target2.hp + healing });
          outcomes.push({ kind: "target-heal", targetId: id, amount: healing });
          if (chain === "rolling") break chainLoop;
          continue;
        }
        const damage = Math.min(target2.hp, result.damage);
        const damaged = { ...target2, hp: target2.hp - damage, ...damage > 0 && (!input.roomCombat || !target2.teamMember) ? { redMoveHit: true } : {} };
        next.set(id, damaged);
        outcomes.push({ kind: "damage", targetId: id, damage, critical: result.critical, effectiveness: result.effectiveness });
        // Native damage handler: only a surviving, responsive adjacent target
        // retaliates; range and the damage type are separate predicates.
        const contact=nativeContactEligible(damage,damaged.hp,actor.x-target2.x,actor.y-target2.y,!!target2.sleepTurns,!!redIsFrozen(target2),!!target2.activeChargeMoveId);
        if(contact){
          const pmd=target2.abilityPmdId??0;
          const recoil=Math.min(actor.hp+redMoveHealing({outcomes},actor.hp,actor.maxHp),nativeRoughSkinDamage(pmd,result.damage,true));
          if(recoil>0)outcomes.push({kind:"self-damage",amount:recoil,status:"rough-skin"});
          if(actor.hp+redMoveHealing({outcomes},actor.hp,actor.maxHp)<=0)break chainLoop;
          if(nativeTrappingContact(pmd,actor.abilityPmdId??0,actor.types??[],roll("contact-trap",rollId,100),roll("contact-magnet",rollId,100),roll("contact-shadow",rollId,100)))contactFlags|=32;
          contactFlags|=nativeContactReactionFlags(pmd,true,redIsPhysical(move.type),roll("contact-static",rollId,100),roll("contact-poison",rollId,100),roll("contact-spore",rollId,100),roll("contact-spore-kind",rollId,3),roll("contact-flame",rollId,100),roll("contact-charm",rollId,100));
        }
        if (chain) {
          chainLanded || (chainLanded = damage > 0);
          twineedlePoison(damaged);
          if (damaged.hp <= 0 || chain === "rolling" && damage === 0)
            break chainLoop;
          continue;
        }
        if ((speed == null ? void 0 : speed.mode) === "damage" && damage > 0 && damaged.hp > 0) {
          const chance = speed.chance;
          const n = chance === 100 ? 0 : roll("secondary", rollId, 100);
          if (!Number.isInteger(n) || n < 0 || n >= 100)
            throw Error("invalid-red-secondary-roll");
          if (secondary(damaged,chance,n)) {
            const change = applySpeed(damaged, "target", id, "down");
            if (change.changed)
              next.set(id, { ...damaged, redSpeed: change.speed });
          }
        }
        if ((multiplier == null ? void 0 : multiplier.chance) !== void 0 && damage > 0 && damaged.hp > 0) {
          const n = roll("secondary", rollId, 100);
          if (!Number.isInteger(n) || n < 0 || n >= 100)
            throw Error("invalid-red-secondary-roll");
          if (secondary(damaged,multiplier.chance,n))
            applyMultiplier(damaged);
        }
        if ((stages == null ? void 0 : stages.mode) === "secondary" && damage > 0 && damaged.hp > 0) {
          const n = roll("secondary", rollId, 100);
          if (!Number.isInteger(n) || n < 0 || n >= 100)
            throw Error("invalid-red-secondary-roll");
          if (secondary(damaged,stages.chance,n))
            applyStages(damaged);
        }
        if ((charge == null ? void 0 : charge.secondary) && damage > 0 && damaged.hp > 0) {
          const n = roll("secondary", rollId, 100);
          if (!Number.isInteger(n) || n < 0 || n >= 100)
            throw Error("invalid-red-secondary-roll");
          if (secondary(damaged,charge.secondary.chance,n)) {
            if (charge.secondary.status === "paralysis")
              applyParalysis(damaged);
            else
              applyExtra(damaged, "flinch");
          }
        }
        if (plan.effect === "drain" && damage > 0) {
          const amount = Math.max(1, Math.floor(result.damage / 2));
          outcomes.push(nativeHasLiquidOoze(target2.abilityPmdId ?? 0)?{kind:"self-damage",amount:Math.min(amount,actor.hp+redMoveHealing({outcomes},actor.hp,actor.maxHp)),status:"liquid-ooze"}:{kind:"heal",amount});
        }
        if ((plan.effect === "damage-flinch" || plan.effect === "damage-constriction") && damage > 0 && damaged.hp > 0) {
          const chance = plan.effect === "damage-constriction" ? 10 : move.symbol === "MOVE_FAKE_OUT" ? 35 : move.symbol === "MOVE_TWISTER" ? 15 : move.symbol === "MOVE_HEADBUTT" ? 25 : move.symbol === "MOVE_ROCK_SLIDE" || move.symbol === "MOVE_ASTONISH" ? 30 : move.symbol === "MOVE_HYPER_FANG" || move.symbol === "MOVE_BONE_CLUB" ? 10 : 20;
          const n = roll("secondary", rollId, 100);
          if (!Number.isInteger(n) || n < 0 || n >= 100)
            throw Error("invalid-red-secondary-roll");
          if (secondary(damaged,chance,n))
            applyExtra(damaged, plan.effect === "damage-flinch" ? "flinch" : "constriction");
        }
        if (plan.effect === "damage-paralysis" && damage > 0 && damaged.hp > 0) {
          const n = roll("secondary", rollId, 100);
          if (move.symbol === "MOVE_THUNDER") {
            if (!Number.isInteger(n) || n < 0 || n >= 100)
              throw Error("invalid-red-secondary-roll");
            if (secondary(damaged,20,n))
              applyParalysis(damaged);
          } else if ((redSecondaryParalysis(n), secondary(damaged,10,n)))
            applyParalysis(damaged);
        }
        if ((plan.effect === "damage-burn" || plan.effect === "damage-poison" || plan.effect === "damage-bad-poison" || plan.effect === "damage-freeze" || plan.effect === "damage-confusion") && damage > 0 && damaged.hp > 0) {
          const chance = plan.effect === "damage-burn" || plan.effect === "damage-freeze" || plan.effect === "damage-confusion" ? 10 : plan.effect === "damage-bad-poison" ? 30 : move.symbol === "MOVE_SMOG" ? 40 : 18;
          const n = roll("secondary", rollId, 100);
          if (!Number.isInteger(n) || n < 0 || n >= 100)
            throw Error("invalid-red-secondary-roll");
          if (secondary(damaged,chance,n))
            applyExtra(damaged, plan.effect === "damage-burn" ? "burn" : plan.effect === "damage-freeze" ? "freeze" : plan.effect === "damage-confusion" ? "confusion" : plan.effect === "damage-bad-poison" ? "bad-poison" : "poison");
        }
      }
    }
    // Native TriggerTargetAbilityEffect applies accumulated flags after the
    // move, rather than making each hit independently interrupt its own move.
    let reacting={...actor,hp:actor.hp+redMoveHealing({outcomes},actor.hp,actor.maxHp)};
    if(reacting.hp>0)for(const [bit,status] of [[1,"paralysis"],[2,"poison"],[4,"sleep"],[8,"burn"]]){
      if(!(contactFlags&bit))continue;
      const updated=status==="paralysis"?redApplyParalysis(reacting):redInflictStatus(reacting,status,()=>roll("contact-duration",status,redStatusRollUpper(status)));
      if(updated===reacting)continue;
      const patch={};
      for(const key of ["paralysisTurns","residualStatus","residualCountdown","sleepTurns"])if(updated[key]!==reacting[key])patch[key]=updated[key];
      reacting=updated;
      outcomes.push({kind:"self-condition",patch,status,turns:status==="paralysis"?updated.paralysisTurns:status==="sleep"?updated.sleepTurns:127});
    }
    if(reacting.hp>0&&(contactFlags&32)){
      const updated=redApplyImmobilize(reacting,()=>roll("contact-trap-duration","self",3));
      if(updated!==reacting){const patch={};for(const k of Object.keys(updated))if(updated[k]!==reacting[k])patch[k]=updated[k];reacting=updated;outcomes.push({kind:"self-condition",patch,status:"immobilize",turns:updated.immobilizedTurns});}
    }
    // Process newly applied statuses only; the visited key prevents recursive cycles.
    const syncQueue=outcomes.filter(o=>o.kind==="status-applied"||o.kind==="self-condition").map(o=>({id:o.kind==="self-condition"?null:o.targetId,status:o.status}));
    const seenSync=new Set();
    while(syncQueue.length){
      const {id,status}=syncQueue.shift(),key=JSON.stringify([id,status]);
      if(seenSync.has(key))continue;
      seenSync.add(key);
      const source=id===null?reacting:next.get(id)??targets.find(t=>t.id===id);
      if(!source||!nativeSynchronizeSourceActive(source.hp,status,source.residualStatus??"",source.paralysisTurns??0))continue;
      const candidates=[{id:null,actor:reacting},...targets.map(t=>({id:t.id,actor:next.get(t.id)??t}))];
      for(const entry of candidates){
        const t=entry.actor;
        if(entry.id===id||t.hp<=0||!nativeSynchronizeEligible(source.abilityPmdId??0,status,t.x-source.x,t.y-source.y,Boolean(source.teamMember)!==Boolean(t.teamMember)))continue;
        if(status==="paralysis"?t.paralysisTurns:t.residualStatus===status)continue;
        const updated=status==="paralysis"?redApplyParalysis(t):redInflictStatus(t,status,()=>0);
        if(updated===t)continue;
        const turns=status==="paralysis"?updated.paralysisTurns:127;
        if(entry.id===null){
          const patch={};
          for(const k of ["paralysisTurns","residualStatus","residualCountdown"])if(updated[k]!==reacting[k])patch[k]=updated[k];
          reacting=updated;
          outcomes.push({kind:"self-condition",patch,status,turns});
        }else{
          next.set(entry.id,updated);
          outcomes.push({kind:"status-applied",targetId:entry.id,status,turns});
        }
        syncQueue.push({id:entry.id,status});
      }
    }
    if(reacting.hp>0 && (contactFlags&16) && !reacting.infatuatedTurns && !nativeBlocksInfatuation(reacting.abilityPmdId??0)) {
      const turns=iqCurableTurns(reacting,4+roll("contact-charm-duration","self",3));
      outcomes.push({kind:"self-condition",patch:{infatuatedTurns:turns,confusionTurns:0,flinchTurns:0},status:"infatuation",turns});
    }
    return { accepted: true, moveId: input.slots[input.slot].moveId, slots: plan.nextSlots, targets: targets.map((t) => {
      var _a2;
      return (_a2 = next.get(t.id)) != null ? _a2 : t;
    }), outcomes };
  }
  function redMoveHealing(execution, hp, maxHp) {
    let current = hp;
    for (const o of execution.outcomes) {
      if (o.kind === "heal" && current > 0) current += nativeBoundedHealing(current, maxHp, o.amount);
      if (o.kind === "self-damage") current = Math.max(0, current - o.amount);
    }
    return current - hp;
  }
  function redSelfStagePatch(execution) {
    const patch = {};
    for (const o of execution.outcomes)
      if (o.kind === "self-stat-change")
        patch[o.stat + "Stage"] = o.next;
    return patch;
  }
  function redSpeedPatches(execution) {
    const self2 = execution.outcomes.find((o) => o.kind === "speed-change" && o.recipient === "self");
    const allies = execution.outcomes.flatMap((o) => o.kind === "speed-change" && o.recipient === "ally" ? [{ id: o.targetId, speed: o.speed }] : []);
    return { self: (self2 == null ? void 0 : self2.kind) === "speed-change" ? self2.speed : void 0, allies };
  }
  function redSelfConditionPatch(execution) {
    return Object.assign({},...execution.outcomes.filter(o=>o.kind==="self-condition").map(o=>o.patch));
  }

  // expeditions/engine/red-charge-turn.js
  function executeRedChargeTurn(input) {
    var _a;
    const { pending, eligible, interrupted, terrain, weather } = input;
    if (!eligible)
      return { kind: "skipped", pending };
    if (interrupted)
      return { kind: "cancelled", pending: null };
    const slot = (_a = pending == null ? void 0 : pending.slot) != null ? _a : input.slot;
    const selected = Number.isInteger(slot) && slot >= 0 ? input.slots[slot] : void 0;
    if (pending && (!selected || selected.moveId !== pending.moveId || !redChargeProfile(pending.moveId)))
      return { kind: "cancelled", pending: null };
    if (!selected)
      return { kind: "rejected", pending, reason: "invalid" };
    const profile2 = redChargeProfile(selected.moveId);
    if (!profile2)
      return { kind: "rejected", pending, reason: "unsupported" };
    if (!redChargeTerrainAllowed(profile2.kind, terrain))
      return pending ? { kind: "cancelled", pending: null } : { kind: "rejected", pending, reason: "invalid" };
    const mode = pending ? "release" : redChargeImmediate(profile2.kind, weather) ? "immediate" : "start";
    const execution = executeRedMove({ ...input, slot, chargeMode: mode, chargeWeather: weather });
    if (!execution.accepted)
      return { kind: "rejected", pending, reason: execution.reason };
    if (mode === "start")
      return { kind: "started", pending: { moveId: selected.moveId, slot }, execution };
    return { kind: mode === "release" ? "released" : "immediate", pending: null, execution };
  }

  // expeditions/engine/red-move-catalog.js
  var int = (v, min, max) => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
  var IQ_MOVES = /* @__PURE__ */ new Set(["MOVE_FRENZY_PLANT", "MOVE_HYDRO_CANNON", "MOVE_BLAST_BURN", "MOVE_VOLT_TACKLE"]);
  var canLearn = (catalog, id, iq) => {
    var _a;
    return !IQ_MOVES.has((_a = catalog.move(id).symbol) != null ? _a : "") || iq >= 333;
  };
  function redLearnedBetween(catalog, pmdId, fromLevel, toLevel, iq) {
    if (!int(fromLevel, 0, 100) || !int(toLevel, fromLevel, 100) || !int(iq, 0, 999))
      throw Error("invalid-red-learn-range");
    return JSON.parse(nativeRedLearnedBetween(pmdId, fromLevel, toLevel, iq));
  }

  // expeditions/engine/red-move-learning.js
  var RED_PILOT_IQ = 1;
  function redCanEquip(catalog, id, hasWeights, hasSpeed = false, hasLeaderCharge = false, hasLeaderRoom = false, hasLeaderNature = false, hasTerrainCharge = false) {
    const move = catalog.move(id);
    return (!!redMoveEffect(move, hasSpeed) || hasLeaderCharge && redLeaderChargeSupported(id, hasTerrainCharge) && move.targetingFlags === 116 && move.numberOfChainedHits === 1 || hasLeaderRoom && redLeaderRoomSupported(catalog, id) || hasSpeed && hasLeaderRoom && hasLeaderNature && redNaturePowerSupported(move)) && (id !== 92 || hasWeights);
  }
  function validId(id) {
    return Number.isInteger(id) && id >= 1 && id <= 412;
  }
  function makeSlot(catalog, id) {
    const maxPp = catalog.move(id).basePP;
    return { moveId: id, pp: maxPp, maxPp };
  }
  function validateRedLearning(catalog, state, hasWeights, hasSpeed = false, hasLeaderCharge = false, hasLeaderRoom = false, hasLeaderNature = false, hasTerrainCharge = false, allowUnsupportedExisting = false) {
    const ids = [...state.slots.map((s) => s.moveId), ...state.pending, ...state.deferred];
    if (state.slots.length > 4 || new Set(ids).size !== ids.length || ids.some((id) => !validId(id)) || state.slots.some((s) => s.maxPp !== catalog.move(s.moveId).basePP || !Number.isInteger(s.pp) || s.pp < 0 || s.pp > s.maxPp || !allowUnsupportedExisting && !redCanEquip(catalog, s.moveId, hasWeights, hasSpeed, hasLeaderCharge, hasLeaderRoom, hasLeaderNature, hasTerrainCharge)))
      throw Error("invalid-red-learning-state");
  }
  function advanceRedMoveLearning(input) {
    const { catalog, pmdId, state, fromLevel, toLevel, hasWeights } = input;
    validateRedLearning(catalog, state, hasWeights, input.hasSpeed, input.hasLeaderCharge, input.hasLeaderRoom, input.hasLeaderNature, input.hasTerrainCharge, input.allowUnsupportedExisting);
    const slots = [...state.slots], pending = [...state.pending], deferred = [...state.deferred], changes = [];
    const seen = /* @__PURE__ */ new Set([...slots.map((s) => s.moveId), ...pending, ...deferred]);
    for (const entry of redLearnedBetween(catalog, pmdId, fromLevel, toLevel, input.iq??RED_PILOT_IQ)) {
      const id = entry.moveId;
      if (seen.has(id))
        continue;
      seen.add(id);
      if (!redCanEquip(catalog, id, hasWeights, input.hasSpeed, input.hasLeaderCharge, input.hasLeaderRoom, input.hasLeaderNature, input.hasTerrainCharge)) {
        deferred.push(id);
        changes.push({ moveId: id, outcome: "deferred" });
      } else if (slots.length < 4) {
        slots.push(makeSlot(catalog, id));
        changes.push({ moveId: id, outcome: "learned" });
      } else {
        pending.push(id);
        changes.push({ moveId: id, outcome: "pending" });
      }
    }
    return { state: { slots, pending, deferred }, changes };
  }

  // expeditions/engine/red-companion-ai.js
  function aiLinkMask(learning){
    const mask=learning.linkMask??0;
    if(!Number.isInteger(mask)||mask<0||mask>14||!nativeRedValidLinks(JSON.stringify(learning.slots.map(s=>s.moveId)),mask))throw Error("invalid-ai-link-mask");
    return mask;
  }
  function linkHead(mask,slot){while(slot>0&&(mask&(1<<slot)))slot--;return slot;}
  function aiLinkedSlots(slots,mask,slot){
    return JSON.parse(nativeRedLinkChain(JSON.stringify(slots.map(s=>s.moveId)),mask,linkHead(mask,slot)));
  }
  function retainedAILinks(learning,slots){
    const mask=aiLinkMask(learning);
    let next=mask;
    for(let head=0;head<learning.slots.length;){
      const chain=aiLinkedSlots(learning.slots,mask,head);
      if(chain.some(i=>slots[i]?.moveId!==learning.slots[i].moveId))for(const i of chain)next&=~(1<<i);
      head+=chain.length;
    }
    return next;
  }
  function chooseRedCompanionMove(input) {
    var _a, _b, _c, _d, _e;
    const visible = input.targets.filter((t) => t.hp > 0 && !input.protectedIds.includes(t.id) && canSeeDungeonPosition(input.floor, input.actor, t));
    if (!visible.length)
      return;
    const ids = new Set(visible.map((t) => t.id)), candidates = [];
    for (let slot = 0; slot < input.slots.length; slot++) {
      const moveSlot = input.slots[slot];
      const chain=input.linkMask?aiLinkedSlots(input.slots,input.linkMask,slot):[slot];
      if(chain.some(i=>input.disabledMoveIds?.includes(input.slots[i].moveId))||input.ppChecker&&chain.length>1&&chain.some(i=>input.slots[i].pp<=1))continue;
      if (moveSlot.pp <= 0 || input.disabledMoveIds?.includes(moveSlot.moveId))
        continue;
      const charge = redChargeProfile(moveSlot.moveId);
      const terrain = charge ? (_a = input.chargeTerrainFor) == null ? void 0 : _a.call(input, moveSlot.moveId) : void 0;
      if (charge && (!terrain || !redChargeTerrainAllowed(charge.kind, terrain)))
        continue;
      let best;
      for (const [dx, dy] of RED_DIRECTIONS) {
        if (input.forcedDirection && (dx !== input.forcedDirection.dx || dy !== input.forcedDirection.dy))
          continue;
        const plan = planRedMove({ ...input, slot, dx, dy, enemies: input.targets, ...charge ? { chargeMode: "release" } : {} });
        if (!plan.accepted || plan.definition.aiWeight <= 0 || charge && !plan.targetIds.length)
          continue;
        if (plan.effect !== "water-sport" && plan.effect !== "helping-hand" && plan.effect !== "self-stage" && plan.targetIds.some((id) => !ids.has(id)))
          continue;
        const targets = visible.filter((t) => plan.targetIds.includes(t.id));
        if (plan.effect !== "damage-burn" && plan.definition.symbol !== "MOVE_FIRE_SPIN" && input.statusChecker !== false && targets.some(redIsFrozen))
          continue;
        let preference = 2;
        switch (plan.effect) {
          case "wrap":
            if (input.actor.wrap || !targets.some((t) => !t.wrap))
              continue;
            break;
          case "ingrain":
            if (input.actor.ingrain)
              continue;
            break;
          case "leech-seed":
            if (!targets.some(redCanSeed))
              continue;
            break;
          case "immobilize":
            if (!targets.some((t) => !t.immobilizedTurns))
              continue;
            break;
          case "self-speed":
            if (!redCanChangeSpeed(input.actor, "up") && ((_b = input.actor.attackStage) != null ? _b : 10) >= 20)
              continue;
            break;
          case "team-speed":
            if (!redCanChangeSpeed(input.actor, "up") && !redSpeedAllies(input.floor, input.actor, (_c = input.speedAllies) != null ? _c : []).some((a) => redCanChangeSpeed(a, "up")))
              continue;
            break;
          case "target-speed":
            if (!targets.some((t) => redCanChangeSpeed(t, "down")))
              continue;
            break;
          case "target-multiplier": {
            const p = redMultiplierPolicy(plan.definition);
            if (!targets.some((t) => {
              const c = redMultiplierChange(t, p.stat, p.factorQ8);
              return c.next !== c.previous;
            }))
              continue;
            break;
          }
          case "self-stage":
            if (!redStagePolicy(plan.definition).deltas.some(([stat, delta]) => {
              const c = redStageChange(input.actor, stat, delta);
              return c.next !== c.previous;
            }))
              continue;
            break;
          case "target-stage":
            if (!targets.some((t) => redStagePolicy(plan.definition).deltas.some(([stat, delta]) => {
              const c = redStageChange(t, stat, delta);
              return c.next !== c.previous;
            })))
              continue;
            break;
          case "water-sport":
            if (input.waterSport || !visible.some((t) => t.types.includes("TYPE_FIRE")))
              continue;
            break;
          case "helping-hand":
            if (!input.companion)
              continue;
            if (((_d = input.companion.attackStage) != null ? _d : 10) >= 20 && ((_e = input.companion.specialAttackStage) != null ? _e : 10) >= 20)
              continue;
            break;
          case "lower-attack":
            if (!targets.some((t) => {
              var _a2;
              return ((_a2 = t.attackStage) != null ? _a2 : 10) > 0;
            }))
              continue;
            break;
          case "lower-defense":
            if (!targets.some((t) => {
              var _a2;
              return ((_a2 = t.defenseStage) != null ? _a2 : 10) > 0;
            }))
              continue;
            break;
          case "burn":
          case "poison":
          case "sleep":
          case "bad-poison":
          case "confusion": {
            const status = plan.effect;
            if (input.statusChecker !== false && !targets.some((t) => redCanInflict(status, t)))
              continue;
            break;
          }
          case "paralysis":
            if (input.statusChecker !== false && !targets.some((t) => {
              var _a2;
              return !redAbilityBlocksStatus(t,"paralysis") && !((_a2 = t.paralysisTurns) != null ? _a2 : 0);
            }))
              continue;
            break;
          default:
            if (plan.effect === "weight-damage" && targets.some((t) => t.weightQ8 === void 0))
              continue;
            preference = input.elementalPreference === false ? 2 : Math.max(...targets.map((t) => {
              const effect = redTypeEffect(plan.definition.type, t.types, t.exposed).multiplierQ16;
              return effect > 65536 ? 3 : effect < 65536 ? 1 : 2;
            }));
        }
        const weight = plan.definition.aiWeight * preference;
        if (!best || weight > best.weight)
          best = { slot, dx, dy, plan, weight };
      }
      if (best)
        candidates.push(best);
    }
    const total = candidates.reduce((sum, c) => sum + c.weight, 0);
    if (!total)
      return;
    let roll = input.roll(total);
    if (!Number.isInteger(roll) || roll < 0 || roll >= total)
      throw new RangeError("invalid-red-companion-ai-roll");
    for (const candidate of candidates) {
      if (roll < candidate.weight)
        return candidate;
      roll -= candidate.weight;
    }
    throw Error("invalid-red-companion-ai-selection");
  }

  // expeditions/engine/red-enemy-ai.js
  function redEnemyInitialSlots(catalog, pmdId, level, hasWeights, roll, hasSpeed = false, hasCharge = false, hasTerrainCharge = false) {
    if (!Number.isInteger(level) || level < 1 || level > 100)
      throw Error("invalid-red-enemy-level");
    const ids = [];
    for (const [index, entry] of catalog.learnset(pmdId).levelUp.entries()) {
      if (entry.level > level)
        break;
      if (ids.length < 4)
        ids.push(entry.moveId);
      else {
        const slot = roll(index);
        if (!Number.isInteger(slot) || slot < 0 || slot > 3)
          throw Error("invalid-red-enemy-slot-roll");
        ids[slot] = entry.moveId;
      }
    }
    return [...new Set(ids)].filter((id) => redCanEquip(catalog, id, hasWeights, hasSpeed, hasCharge, false, false, hasTerrainCharge)).map((moveId) => {
      const maxPp = catalog.move(moveId).basePP;
      return { moveId, pp: maxPp, maxPp };
    });
  }
  function resolveRedEnemyMove(input) {
    var _a, _b, _c;
    const { enemy, enemies, floor, team, red, context, waterSport, roll } = input;
    if (enemy.boss || enemy.redPmdId === void 0 || enemy.redLevel === void 0 || !((_a = enemy.redMoves) == null ? void 0 : _a.length))
      return void 0;
    const stats = redProgressAt(red.byPmd(enemy.redPmdId), enemy.redLevel);
    const actor = { ...stats, ...enemy, level: enemy.redLevel, teamMember: false, types: context.types.byPmd(enemy.redPmdId), abilityPmdId: enemy.redPmdId };
    const allies = enemies.filter((e) => e.id !== enemy.id && e.hp > 0);
    const possibleAllies = allies.filter((e) => {
      var _a2, _b2;
      return !e.boss && (((_a2 = e.attackStage) != null ? _a2 : 10) < 20 || ((_b2 = e.specialAttackStage) != null ? _b2 : 10) < 20);
    });
    const partner = (_b = possibleAllies.find((e) => Math.max(Math.abs(e.x - enemy.x), Math.abs(e.y - enemy.y)) <= 2)) != null ? _b : possibleAllies[0];
    const selection = {
      actorId: enemy.id,
      catalog: context.moves,
      slots: enemy.redMoves,
      floor,
      actor,
      wallAttacker: !!context.wallActorsEnabled && redWallCombatAllowed(floor, (_c = context.terrainMovement) == null ? void 0 : _c.byPmd(enemy.redPmdId)),
      targets: team,
      allies: [...allies, ...input.obstacles],
      protectedIds: [],
      hasSpeed: !!context.speedClockEnabled,
      speedAllies: allies.filter((e) => !e.boss),
      ...partner ? { companion: partner } : {},
      waterSport,
      elementalPreference: false,
      ...input.forcedDirection ? { forcedDirection: input.forcedDirection } : {}
    };
    const chargeTerrainFor = (moveId) => context.enemyChargeEnabled && redLeaderChargeSupported(moveId, !!context.heroTerrainChargeEnabled) ? redTerrainChargeMove(moveId) ? redOriginalChargeTerrain(floor, enemy) : redFloorChargeTerrain(floor, enemy) : void 0;
    const pending = context.enemyChargeEnabled ? enemy.redCharge : void 0;
    const choice = pending ? { slot: pending.slot, dx: pending.dx, dy: pending.dy } : chooseRedCompanionMove({ ...selection, chargeTerrainFor, roll: (upper) => roll("ai-choice", enemy.id, upper) });
    if (!choice)
      return void 0;
    const dispatch = { ...selection, slot: choice.slot, dx: choice.dx, dy: choice.dy, roll: (kind, id, upper) => roll(kind, JSON.stringify([enemy.id, id]), upper) };
    const selected = enemy.redMoves[choice.slot];
    const charge = selected && redChargeProfile(selected.moveId);
    let result;
    let nextCharge = void 0;
    if (charge || pending) {
      const terrain = selected ? chargeTerrainFor(selected.moveId) : void 0;
      if (!terrain)
        return void 0;
      const step = executeRedChargeTurn({ ...dispatch, pending: pending != null ? pending : null, eligible: true, interrupted: false, terrain, weather: "clear" });
      if (step.kind !== "started" && step.kind !== "released" && step.kind !== "immediate")
        return void 0;
      result = step.execution;
      nextCharge = step.kind === "started" ? { ...step.pending, dx: choice.dx, dy: choice.dy } : null;
    } else {
      const ordinary = executeRedMove(dispatch);
      if (!ordinary.accepted)
        throw Error("red-enemy-plan-execution-mismatch");
      result = ordinary;
    }
    const healing = redMoveHealing(result, enemy.hp, enemy.maxHp);
    const events = [{ type: "enemy-move", entityId: enemy.id, moveId: result.moveId, slot: choice.slot, targetIds: nextCharge ? [] : pending ? [...new Set(result.outcomes.flatMap((o) => "targetId" in o ? [o.targetId] : []))] : "plan" in choice ? choice.plan.targetIds : [] }];
    for (const o of result.outcomes) {
      if (o.kind === "self-damage") {
        events.push({type:"residual-damage",entityId:enemy.id,status:o.status??"liquid-ooze",amount:o.amount});
      } else if (o.kind === "flash-fire-boost") {
        events.push({ type: "stat-changed", entityId: o.targetId, moveId: result.moveId, stat: "flash-fire", next: o.next });
      } else if (o.kind === "target-heal") {
        if (o.amount > 0) events.push({ type: "move-heal", entityId: o.targetId, moveId: result.moveId, amount: o.amount });
      } else if (o.kind === "heal") {
        if (healing > 0)
          events.push({ type: "move-heal", entityId: enemy.id, moveId: result.moveId, amount: healing });
      } else if (o.kind === "self-condition")
        events.push({ type: "status-applied", entityId: enemy.id, status: o.status, turns: o.turns });
      else if (o.kind === "speed-change")
        events.push({ type: "speed-changed", entityId: o.recipient === "self" ? enemy.id : o.targetId, moveId: result.moveId, previous: o.previous, next: o.next });
      else if (o.kind === "damage")
        events.push({ type: o.targetId === "story-companion" ? "enemy-hit-companion" : o.targetId===team[0].id?"enemy-hit":"enemy-hit-reserve", entityId: enemy.id, ...(o.targetId!=="story-companion"&&o.targetId!==team[0].id?{targetId:o.targetId}:{}), attackerSpeciesId: enemy.speciesId, amount: o.damage });
      else if (o.kind === "miss")
        events.push({ type: "move-missed", entityId: o.targetId, moveId: result.moveId, check: o.check });
      else if (o.kind === "status-blocked")
        events.push({ type: "status-blocked", entityId: o.targetId, status: o.status, moveId: result.moveId });
      else if (o.kind === "status-ended")
        events.push({ type: "status-ended", entityId: o.targetId, status: o.status });
      else if (o.kind === "status-applied")
        events.push({ type: "status-applied", entityId: o.targetId, status: o.status, turns: o.turns });
      else if (o.kind === "self-stat-change")
        events.push({ type: "stat-changed", entityId: enemy.id, moveId: result.moveId, stat: o.stat, previous: o.previous, next: o.next });
      else if (o.kind === "multiplier-change")
        events.push({ type: "stat-multiplier-changed", entityId: o.targetId, moveId: result.moveId, stat: o.stat, previousQ8: o.previousQ8, nextQ8: o.nextQ8 });
      else if (o.kind === "stat-change")
        events.push({ type: "stat-changed", entityId: o.targetId, moveId: result.moveId, stat: o.stat, previous: o.previous, next: o.next });
      else if (o.kind === "ally-boost")
        events.push({ type: "ally-boost", entityId: o.targetId, attackStage: o.attackStage, specialAttackStage: o.specialAttackStage });
      else
        events.push({ type: "floor-effect", effect: o.effect, turns: o.turns });
    }
    const floorEffect = result.outcomes.find((o) => o.kind === "floor-effect"), boost = result.outcomes.find((o) => o.kind === "ally-boost");
    const speedPatches = redSpeedPatches(result);
    return {
      speedPatches,
      enemy: { ...enemy, ...nextCharge !== void 0 ? { redCharge: nextCharge } : {}, ...redSelfStagePatch(result), ...redSelfConditionPatch(result), ...speedPatches.self ? { redSpeed: speedPatches.self } : {}, hp: enemy.hp + healing, redMoves: result.slots },
      team: result.targets,
      events,
      ...floorEffect ? { waterSportTurns: floorEffect.turns } : {},
      ...boost ? { boost: { id: boost.targetId, attackStage: boost.attackStage, specialAttackStage: boost.specialAttackStage } } : {}
    };
  }

  // expeditions/engine/red-move-pilot.js
  var LABELS = { 154: "Tackle", 260: "Scratch", 250: "Pound", 182: "Vine Whip", 190: "Quick Attack", 217: "Growl", 122: "Tail Whip", 224: "Leer", 188: "Thundershock", 192: "Thunder Wave", 92: "Low Kick", 307: "Water Sport", 185: "Helping Hand", 262: "Ember", 157: "Fire Blast", 292: "Fire Punch", 47: "Will-O-Wisp", 196: "Poison Gas", 199: "Poisonpowder", 200: "Poison Sting", 147: "Smog", 111: "Hypnosis", 84: "Grasswhistle", 231: "Sleep Powder", 79: "Spore", 197: "Toxic", 198: "Poison Fang", 101: "Powder Snow", 270: "Blizzard", 344: "Ice Punch", 13: "Confuse Ray", 171: "Supersonic", 234: "Confusion", 107: "Psybeam", 114: "Signal Beam", 310: "Water Pulse", 345: "Ice Beam", 53: "Flamethrower", 251: "Razor Leaf", 353: "Aeroblast", 30: "Rock Slide", 32: "Whirlpool", 46: "Astonish", 63: "Bite", 69: "Clamp", 76: "Giga Drain", 80: "Leech Life", 125: "Bind", 135: "Absorb", 139: "Headbutt", 143: "Sand Tomb", 221: "Needle Arm", 226: "Fake Out", 261: "Hyper Fang", 271: "Stomp", 289: "Bone Club", 291: "Fire Spin", 303: "Rolling Kick", 320: "Mega Drain", 2: "Ice Ball", 39: "Doubleslap", 105: "Rollout", 163: "Bullet Seed", 164: "Twineedle", 168: "Barrage", 175: "Arm Thrust", 180: "Icicle Spear", 201: "Spike Cannon", 210: "Triple Kick", 222: "Double Kick", 285: "Bone Rush", 290: "Bonemerang", 306: "Pin Missile", 311: "Fury Attack", 312: "Fury Swipes", 346: "Fury Cutter", 347: "Comet Punch", 350: "Rock Blast", 55: "Sharpen", 56: "Double Team", 58: "Harden", 70: "Withdraw", 99: "Cosmic Power", 148: "Growth", 169: "Minimize", 181: "Swords Dance", 186: "Iron Defense", 195: "Howl", 202: "Acid Armor", 215: "Amnesia", 258: "Barrier", 265: "Bulk Up", 288: "Tail Glow", 302: "Defense Curl", 319: "Calm Mind", 333: "Meditate", 33: "Fake Tears", 83: "Metal Sound", 142: "Sand Attack", 146: "Kinesis", 273: "Flash", 1: "Iron Tail", 62: "Crunch", 109: "Psychic", 127: "Shadow Ball", 275: "Crush Claw", 335: "Luster Purge", 11: "Charm", 27: "Screech", 42: "Aurora Beam", 16: "Bubble", 23: "String Shot", 71: "Constrict", 73: "Rock Tomb", 95: "Agility", 97: "Icy Wind", 106: "Scary Face", 255: "Bubblebeam", 299: "Mud Shot", 343: "Dragon Dance", 351: "Cotton Spore", 86: "Spider Web", 89: "Mean Look", 194: "Block", 329: "Leech Seed", 294: "Wrap", 233: "Ingrain", 60: "Razor Wind", 75: "Focus Punch", 100: "Sky Attack", 151: "SolarBeam", 348: "Skull Bash", 153: "Fly", 205: "Bounce", 8: "Dig", 156: "Dive", 57: "Gust", 64: "Thunder", 136: "Sky Uppercut", 162: "Twister", 219: "Surf", 118: "Earthquake", 296: "Magnitude", 124: "Stun Spore", 145: "Swift", 119: "Nature Power" };
  function verify(run, red, context) {
    var _a, _b, _c, _d;
    if (context.enemyChargeEnabled !== void 0 && (context.enemyChargeEnabled !== true || !context.heroChargeEnabled || !context.speedClockEnabled || !context.enemyMovesEnabled))
      throw Error("red-enemy-charge-requires-temporal-pilot");
    if (run.redMovePilot && run.redMovePilot.enemyChargeEnabled !== context.enemyChargeEnabled)
      throw Error("red-enemy-charge-context-mismatch");
    if (!((_a = run.redMovePilot) == null ? void 0 : _a.enemyChargeEnabled) && run.enemies.some((e) => e.redCharge !== void 0))
      throw Error("red-enemy-charge-state-without-pilot");
    if (context.heroTerrainChargeEnabled !== void 0 && (context.heroTerrainChargeEnabled !== true || !context.heroChargeEnabled || !context.heroRoomEnabled || !context.heroNatureEnabled || !context.lavaTraversalEnabled))
      throw Error("red-terrain-charge-requires-combat-and-terrain-pilots");
    if (run.redMovePilot && run.redMovePilot.heroTerrainChargeEnabled !== context.heroTerrainChargeEnabled)
      throw Error("red-terrain-charge-context-mismatch");
    if (run.redHeroCharge && redTerrainChargeMove(run.redHeroCharge.moveId) && !context.heroTerrainChargeEnabled)
      throw Error("red-terrain-charge-state-without-pilot");
    if (context.wallActorsEnabled && !context.wallCombatEnabled)
      throw Error("red-wall-actors-require-combat");
    if (run.redMovePilot && run.redMovePilot.wallActorsEnabled !== context.wallActorsEnabled)
      throw Error("red-wall-actors-context-mismatch");
    if (context.wallCombatEnabled && !context.leaderWallTraversalEnabled)
      throw Error("red-wall-combat-requires-leader");
    if (run.redMovePilot && run.redMovePilot.wallCombatEnabled !== context.wallCombatEnabled)
      throw Error("red-wall-combat-context-mismatch");
    if (context.leaderWallTraversalEnabled && !context.lavaTraversalEnabled)
      throw Error("red-wall-requires-liquid-pilot");
    if (run.redMovePilot && run.redMovePilot.leaderWallTraversalEnabled !== context.leaderWallTraversalEnabled)
      throw Error("red-wall-context-mismatch");
    if (context.lavaTraversalEnabled && (!context.waterTraversalEnabled || !context.enemyMovesEnabled))
      throw Error("red-lava-requires-water-and-status-pilot");
    if (run.redMovePilot && run.redMovePilot.lavaTraversalEnabled !== context.lavaTraversalEnabled)
      throw Error("red-lava-context-mismatch");
    if (context.waterTraversalEnabled && !context.terrainMovement)
      throw Error("red-water-requires-terrain-pilot");
    if (run.redMovePilot && run.redMovePilot.waterTraversalEnabled !== context.waterTraversalEnabled)
      throw Error("red-water-context-mismatch");
    if (context.terrainMovement && context.terrainMovement.speciesDigest !== red.digest)
      throw Error("red-terrain-movement-species-mismatch");
    if (run.redMovePilot && run.redMovePilot.terrainMovementDigest !== ((_b = context.terrainMovement) == null ? void 0 : _b.digest))
      throw Error("red-terrain-context-mismatch");
    requireRedTerrain(run);
    if (context.heroNatureEnabled && !context.heroRoomEnabled)
      throw Error("red-nature-requires-room-pilot");
    if (run.redMovePilot && !!run.redMovePilot.heroNatureEnabled !== !!context.heroNatureEnabled)
      throw Error("red-nature-context-mismatch");
    if (context.heroRoomEnabled && !context.speedClockEnabled)
      throw Error("red-room-requires-speed-pilot");
    if (run.redMovePilot && !!run.redMovePilot.heroRoomEnabled !== !!context.heroRoomEnabled)
      throw Error("red-room-context-mismatch");
    if (context.heroChargeEnabled && !context.speedClockEnabled)
      throw Error("red-charge-requires-speed-pilot");
    if (run.redMovePilot && !!run.redMovePilot.heroChargeEnabled !== !!context.heroChargeEnabled)
      throw Error("red-charge-context-mismatch");
    if (run.redHeroCharge && !((_c = run.redMovePilot) == null ? void 0 : _c.heroChargeEnabled))
      throw Error("red-charge-state-without-pilot");
    if (context.speedClockEnabled && !context.enemyMovesEnabled)
      throw Error("red-speed-requires-hostile-pilot");
    if (run.redMovePilot && run.redSpeedPhase !== void 0 !== !!context.speedClockEnabled)
      throw Error("red-speed-context-mismatch");
    if (run.redProgression !== red.digest || context.types.speciesDigest !== red.digest)
      throw Error("red-move-pilot-species-mismatch");
    if (context.weights && context.weights.speciesDigest !== red.digest)
      throw Error("red-move-pilot-weight-species-mismatch");
    if (run.redMovePilot && (run.redMovePilot.moveDigest !== context.moves.digest || run.redMovePilot.typeDigest !== context.types.digest || run.redMovePilot.weightDigest !== void 0 && run.redMovePilot.weightDigest !== ((_d = context.weights) == null ? void 0 : _d.digest)))
      throw Error("red-move-pilot-catalog-mismatch");
  }
  function displayMove(context, id, pp, maxPp) {
    const def = context.moves.move(id), name = LABELS[id];
    if (!name || !redCanEquip(context.moves, id, !!context.weights, !!context.speedClockEnabled, !!context.heroChargeEnabled, !!context.heroRoomEnabled, !!context.heroNatureEnabled, !!context.heroTerrainChargeEnabled))
      throw Error("unsupported-red-pilot-starter-move-" + id);
    return { name, pp, maxPp, power: def.rangeID === "MOVE_RANGE_USER" || [124, 233, 294, 86, 89, 194, 329, 23, 95, 106, 351, 11, 27, 33, 83, 142, 146, 273, 217, 122, 224, 192, 307, 185, 47, 196, 199, 111, 84, 231, 79, 197, 13, 171].includes(id) ? 0 : def.basePower, range: def.rangeID === "MOVE_RANGE_STRAIGHT_LINE" ? RED_PROJECTILE_RANGE : def.rangeID === "MOVE_RANGE_TWO_TILES_FOE" ? 2 : 1 };
  }
  function heroLinkMask(pilot){
    const mask=pilot?.heroLinkMask??0;
    if(!Number.isInteger(mask)||mask<0||mask>14||mask!==0&&!nativeRedValidLinks(JSON.stringify(pilot.heroMoveIds),mask))throw Error("invalid-hero-link-mask");
    return mask;
  }
  function requireRedMovePilot(run, red, context) {
    if (!run.redMovePilot) {
      requireRedTerrain(run);
      if (run.enemies.some((e) => e.redCharge !== void 0))
        throw Error("red-enemy-charge-state-without-pilot");
      return;
    }
    if (!red || !context)
      throw Error("missing-red-move-pilot-context");
    verify(run, red, context);
    heroLinkMask(run.redMovePilot);
  }
  function targetFrom(enemy, red, context) {
    if (enemy.redPmdId === void 0 || enemy.redLevel === void 0)
      throw Error("missing-red-enemy-profile");
    const stats = redProgressAt(red.byPmd(enemy.redPmdId), enemy.redLevel);
    return { ...enemy, ...enemy.redCharge ? { activeChargeMoveId: enemy.redCharge.moveId } : {}, level: enemy.redLevel, teamMember: false, specialAttack: stats.specialAttack, specialDefense: stats.specialDefense, types: context.types.byPmd(enemy.redPmdId), abilityPmdId: enemy.redPmdId, ...context.weights ? { weightQ8: context.weights.byPmd(enemy.redPmdId) } : {} };
  }
  function redPilotRoll(run, kind, id, upper) {
    return createHash("sha256").update(JSON.stringify([run.runId, run.seed, run.floorNumber, run.turn, run.revision, kind, id, ...run.redSpeedPhase !== void 0 ? [run.redSpeedPhase] : []])).digest().readUInt32LE(0) % upper;
  }
  // Basic strikes use the same Go contact policy as techniques. Return only
  // HP and condition fields to avoid leaking combat metadata into save data.
  function redBasicContact(run, actor, defender, damage, events) {
    const patch = {};
    if (!nativeContactEligible(damage, defender.hp, actor.x-defender.x, actor.y-defender.y, !!defender.sleepTurns, !!redIsFrozen(defender), !!defender.activeChargeMoveId))
      return { hp:actor.hp, patch };
    const id=JSON.stringify([actor.id,defender.id]);
    const roll=(kind,upper)=>redPilotRoll(run,"basic-contact-"+kind,id,upper);
    const pmd=defender.abilityPmdId??0;
    const recoil=Math.min(actor.hp,nativeRoughSkinDamage(pmd,damage,true));
    let reacting={...actor,hp:actor.hp-recoil};
    if(recoil>0)events.push({type:"residual-damage",entityId:actor.id,status:"rough-skin",amount:recoil});
    if(reacting.hp===0)return {hp:0,patch};
    const flags=nativeContactReactionFlags(pmd,true,true,roll("static",100),roll("poison",100),roll("spore",100),roll("spore-kind",3),roll("flame",100),roll("charm",100));
    for(const [bit,status] of [[1,"paralysis"],[2,"poison"],[4,"sleep"],[8,"burn"]]){
      if(!(flags&bit))continue;
      const updated=status==="paralysis"?redApplyParalysis(reacting):redInflictStatus(reacting,status,()=>roll("duration-"+status,redStatusRollUpper(status)));
      if(updated===reacting)continue;
      for(const key of ["paralysisTurns","residualStatus","residualCountdown","sleepTurns"])
        if(updated[key]!==reacting[key])patch[key]=updated[key];
      reacting=updated;
      events.push({type:"status-applied",entityId:actor.id,status,turns:status==="paralysis"?updated.paralysisTurns:status==="sleep"?updated.sleepTurns:127});
    }
    if(nativeTrappingContact(pmd,actor.abilityPmdId??0,actor.types??[],roll("trap",100),roll("magnet",100),roll("shadow",100))){
      const updated=redApplyImmobilize(reacting,()=>roll("trap-duration",3));
      if(updated!==reacting){for(const k of Object.keys(updated))if(updated[k]!==reacting[k])patch[k]=updated[k];reacting=updated;events.push({type:"status-applied",entityId:actor.id,status:"immobilize",turns:updated.immobilizedTurns});}
    }
    if((flags&16)&&!reacting.infatuatedTurns&&!nativeBlocksInfatuation(reacting.abilityPmdId??0)){
      const turns=iqCurableTurns(reacting,4+roll("charm-duration",3));
      Object.assign(patch,{infatuatedTurns:turns,confusionTurns:0,flinchTurns:0});
      events.push({type:"status-applied",entityId:actor.id,status:"infatuation",turns});
    }
    return {hp:reacting.hp,patch};
  }
  function redContactDefender(enemy) {
    return {...enemy,abilityPmdId:enemy.redPmdId??0,activeChargeMoveId:enemy.redCharge?.moveId};
  }
  function resolveRedPilotHeroMove(run, hero, enemies, slot, dx, dy, allies, red, context, allowEmptyTarget = false, roomProtectedIds, linked=false) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l;
    verify(run, red, context);
    const pilot = run.redMovePilot;
    if (!pilot || pilot.heroMoveIds.length !== hero.moves.length)
      throw Error("invalid-red-move-pilot-state");
    const slots = hero.moves.map((s, i) => ({ moveId: pilot.heroMoveIds[i], pp: s.pp, maxPp: s.maxPp }));
    const profile2 = red.byDex(hero.speciesId);
    if (hero.specialAttack === void 0 || hero.specialDefense === void 0)
      throw Error("missing-red-hero-stats");
    const natureMove = !!context.heroNatureEnabled && ((_a = slots[slot]) == null ? void 0 : _a.moveId) === 119 && redNaturePowerSupported(context.moves.move(119));
    const environment = natureMove && run.dungeonId === run.floor.dungeonId && run.floorNumber === run.floor.number ? redOriginalFloorEnvironment(run.dungeonId, run.floorNumber) : void 0;
    if (natureMove && !environment)
      return { accepted: false, reason: "invalid" };
    const roomMove = natureMove || !!context.heroRoomEnabled && redLeaderRoomSupported(context.moves, (_c = (_b = slots[slot]) == null ? void 0 : _b.moveId) != null ? _c : 0);
    if (roomMove && roomProtectedIds === void 0)
      return { accepted: false, reason: "invalid" };
    const partner = run.companionProgress, position = run.storyCompanionPosition, vitals = run.storyCompanionVitals;
    if (roomMove && position && (!partner || !vitals))
      return { accepted: false, reason: "invalid" };
    const roomPartner = roomMove && partner && position && vitals ? {
      ...redProgressAt(red.byDex(partner.speciesId), partner.dungeonLevel),
      ...position,
      ...run.redCompanionOffense,
      ...run.redCompanionConditions,
      id: "story-companion",
      hp: vitals.hp,
      maxHp: vitals.maxHp,
      level: partner.dungeonLevel,
      teamMember: true,
      types: context.types.byPmd(red.byDex(partner.speciesId).pmdId), abilityPmdId: red.byDex(partner.speciesId).pmdId
    } : void 0;
    const input = {
      catalog: context.moves,
      slots,
      slot,
      floor: run.floor,
      dx,
      dy,
      allies,
      allowEmptyTarget,
      wallAttacker: redWallCombatAllowed(run.floor, (_d = context.terrainMovement) == null ? void 0 : _d.byPmd(profile2.pmdId)),
      actorId: hero.individualId,
      hasSpeed: !!context.speedClockEnabled,
      speedAllies: run.storyCompanionPosition && run.storyCompanionVitals ? [{ ...run.storyCompanionPosition, ...run.redCompanionConditions, id: "story-companion", hp: run.storyCompanionVitals.hp }] : [],
      actor: { ...hero, ...run.redHeroOffense, ...run.redHeroConditions, level: hero.dungeonLevel, teamMember: true, specialAttack: hero.specialAttack, specialDefense: hero.specialDefense, types: context.types.byPmd(profile2.pmdId), abilityPmdId: profile2.pmdId,iqFlags:run.redIQ?.hero?.flags??0 },
      targets: [...enemies.map((e) => targetFrom(e, red, context)), ...roomPartner ? [roomPartner] : []],
      ...roomMove ? { roomCombat: { actorId: hero.individualId, protectedIds: roomProtectedIds, ...environment ? { originalTilesetId: environment.tilesetId } : {} } } : {},
      ...run.storyCompanionPosition && run.storyCompanionVitals ? { companion: { ...run.storyCompanionPosition, hp: run.storyCompanionVitals.hp, ...run.redCompanionOffense } } : {},
      waterSport: ((_e = run.redWaterSportTurns) != null ? _e : 0) > 0,
      roll: (kind, id, upper) => redPilotRoll(run, kind, linked?JSON.stringify(["linked",slot,id]):id, upper)
    };
    let execution;
    let pendingCharge = void 0;
    if (context.heroChargeEnabled && (run.redHeroCharge || redLeaderChargeSupported((_g = (_f = slots[slot]) == null ? void 0 : _f.moveId) != null ? _g : 0, !!context.heroTerrainChargeEnabled))) {
      const terrain = redTerrainChargeMove((_k = (_j = (_h = run.redHeroCharge) == null ? void 0 : _h.moveId) != null ? _j : (_i = slots[slot]) == null ? void 0 : _i.moveId) != null ? _k : 0) ? redOriginalChargeTerrain(run.floor, hero) : redFloorChargeTerrain(run.floor, hero);
      if (!terrain)
        return { accepted: false, reason: "invalid" };
      const charge = executeRedChargeTurn({ ...input, pending: (_l = run.redHeroCharge) != null ? _l : null, eligible: true, interrupted: false, terrain, weather: "clear" });
      if (charge.kind === "rejected")
        return { accepted: false, reason: charge.reason };
      if (charge.kind === "cancelled" || charge.kind === "skipped")
        return { accepted: false, reason: "invalid" };
      execution = charge.execution;
      pendingCharge = charge.kind === "started" ? { ...charge.pending, dx, dy } : null;
    } else
      execution = executeRedMove(input);
    if (!execution.accepted)
      return execution;
    const nextEnemies = mergeRedMoveTargets(enemies, execution).map(e=>linked&&execution.outcomes.some(o=>o.targetId===e.id&&o.kind!=="miss"&&o.kind!=="status-blocked")?{...e,redLinkedHit:true}:e);
    const updatedPartner = roomPartner ? execution.targets.find((t) => t.id === roomPartner.id) : void 0;
    const partnerHp = updatedPartner == null ? void 0 : updatedPartner.hp;
    const partnerConditions = natureMove && updatedPartner ? redNaturePartnerConditions(updatedPartner) : void 0;
    const healing = redMoveHealing(execution, hero.hp, hero.maxHp);
    const events = redExecutionEvents(execution, "hero", hero.individualId, healing);
    const floor = execution.outcomes.find((o) => o.kind === "floor-effect"), boost = execution.outcomes.find((o) => o.kind === "ally-boost");
    return { accepted: true, ...partnerHp !== void 0 ? { partnerHp } : {}, ...partnerConditions ? { partnerConditions } : {}, ...pendingCharge !== void 0 ? { pendingCharge } : {}, selfStages: redSelfStagePatch(execution), selfConditions: redSelfConditionPatch(execution), speedPatches: redSpeedPatches(execution), ...floor ? { waterSportTurns: floor.turns } : {}, ...boost ? { companionOffense: { attackStage: boost.attackStage, specialAttackStage: boost.specialAttackStage } } : {}, hero: { ...hero, hp: hero.hp + healing, moves: hero.moves.map((m, i) => ({ ...m, pp: execution.slots[i].pp })) }, enemies: nextEnemies, events, targetIds: [...new Set(execution.outcomes.flatMap((o) => "targetId" in o ? [o.targetId] : []))] };
  }
  function redNaturePartnerConditions(target2) {
    return { ...redDefensiveStages(target2), ...target2.flashFireBoost !== void 0 ? { flashFireBoost: target2.flashFireBoost } : {}, ...target2.redSpeed ? { redSpeed: target2.redSpeed } : {} };
  }
  function mergeRedMoveTargets(enemies, execution) {
    return enemies.map((e, i) => {
      var _a, _b;
      const t = execution.targets[i];
      return {
        ...e,
        hp: t.hp,
        ...t.redMoveHit ? { redMoveHit: true } : {},
        ...redStageFields(t),
        ...t.flashFireBoost !== void 0 ? { flashFireBoost: t.flashFireBoost } : {},
        ...redMultiplierFields(t),
        ...redFrozenFields(t),
        ...t.immobilizedTurns !== void 0 ? { immobilizedTurns: t.immobilizedTurns } : {},
        ...t.leechSeed !== void 0 ? { leechSeed: t.leechSeed } : {},
        ...t.redSpeed ? { redSpeed: t.redSpeed } : {},
        ...t.paralysisTurns !== void 0 ? { paralysisTurns: t.paralysisTurns } : {},
        ...t.sleepTurns !== void 0 ? { sleepTurns: t.sleepTurns } : {},
        ...t.frozenTurns !== void 0 ? { frozenTurns: t.frozenTurns } : {},
        ...t.confusionTurns !== void 0 ? { confusionTurns: t.confusionTurns } : {},
        ...t.flinchTurns !== void 0 ? { flinchTurns: t.flinchTurns } : {}, ...t.infatuatedTurns !== void 0 ? { infatuatedTurns: t.infatuatedTurns } : {},
        ...t.constrictionTurns !== void 0 ? { constrictionTurns: t.constrictionTurns, constrictionCountdown: (_a = t.constrictionCountdown) != null ? _a : 0 } : {},
        ...t.residualStatus !== void 0 ? { residualStatus: t.residualStatus, residualCountdown: (_b = t.residualCountdown) != null ? _b : 0 } : {}
      };
    });
  }
  function redExecutionEvents(execution, role, actorId, healing) {
    return execution.outcomes.flatMap((o) => {
      if (o.kind === "self-damage") return [{type:"residual-damage",entityId:actorId,status:o.status??"liquid-ooze",amount:o.amount}];
      if (o.kind === "flash-fire-boost") return [{ type: "stat-changed", entityId: o.targetId, moveId: execution.moveId, stat: "flash-fire", next: o.next }];
      if (o.kind === "target-heal")
        return o.amount > 0 ? [{ type: "move-heal", entityId: o.targetId, moveId: execution.moveId, amount: o.amount }] : [];
      if (o.kind === "heal")
        return healing > 0 ? [{ type: "move-heal", entityId: actorId, moveId: execution.moveId, amount: healing }] : [];
      if (o.kind === "self-condition")
        return [{ type: "status-applied", entityId: actorId, status: o.status, turns: o.turns }];
      if (o.kind === "speed-change")
        return [{ type: "speed-changed", entityId: o.recipient === "self" ? actorId : o.targetId, moveId: execution.moveId, previous: o.previous, next: o.next }];
      if (o.kind === "self-stat-change")
        return [{ type: "stat-changed", entityId: actorId, moveId: execution.moveId, stat: o.stat, previous: o.previous, next: o.next }];
      return [redExecutionEvent(o, execution, role)];
    });
  }
  function redExecutionEvent(o, execution, role) {
    if (o.kind === "multiplier-change")
      return { type: "stat-multiplier-changed", entityId: o.targetId, moveId: execution.moveId, stat: o.stat, previousQ8: o.previousQ8, nextQ8: o.nextQ8 };
    if (o.kind === "floor-effect")
      return { type: "floor-effect", effect: o.effect, turns: o.turns };
    if (o.kind === "ally-boost")
      return { type: "ally-boost", entityId: o.targetId, attackStage: o.attackStage, specialAttackStage: o.specialAttackStage };
    if (o.kind === "damage")
      return { type: role === "hero" ? "hit" : "companion-hit", entityId: o.targetId, amount: o.damage };
    if (o.kind === "miss")
      return { type: "move-missed", entityId: o.targetId, moveId: execution.moveId, check: o.check };
    if (o.kind === "status-blocked")
      return { type: "status-blocked", entityId: o.targetId, status: o.status, moveId: execution.moveId };
    if (o.kind === "status-ended")
      return { type: "status-ended", entityId: o.targetId, status: o.status };
    if (o.kind === "status-applied")
      return { type: "status-applied", entityId: o.targetId, status: o.status, turns: o.turns };
    return { type: "stat-changed", entityId: o.targetId, moveId: execution.moveId, stat: o.stat, previous: o.previous, next: o.next };
  }
  function resolveRedPilotCompanionMove(run, hero, position, enemies, allies, protectedIds, red, context, offense, waterSport, forcedDirection, companionIQ) {
    var _a;
    verify(run, red, context);
    const pilot = run.redMovePilot, learning = pilot == null ? void 0 : pilot.companionLearning, partner = run.companionProgress;
    if (!pilot || !learning || !partner)
      return void 0;
    if (learning.speciesId !== partner.speciesId)
      throw Error("red-companion-learning-species-mismatch");
    validateRedLearning(context.moves, learning, !!pilot.weightDigest && !!context.weights, !!context.speedClockEnabled);
    const profile2 = red.byDex(partner.speciesId), stats = redProgressAt(profile2, partner.dungeonLevel);
    const actor = { ...position, ...stats, ...offense, ...run.redCompanionConditions, hp: run.storyCompanionVitals?.hp ?? stats.hp, maxHp: run.storyCompanionVitals?.maxHp ?? stats.maxHp, level: partner.dungeonLevel, teamMember: true, types: context.types.byPmd(profile2.pmdId), abilityPmdId: profile2.pmdId,iqFlags:companionIQ?.flags??0 };
    const targets = enemies.map((e) => targetFrom(e, red, context));
    const input = { actorId: "story-companion", catalog: context.moves, slots: learning.slots, floor: run.floor, actor, targets, wallAttacker: !!context.wallActorsEnabled && redWallCombatAllowed(run.floor, (_a = context.terrainMovement) == null ? void 0 : _a.byPmd(profile2.pmdId)), allies: [hero, ...allies], protectedIds, ...forcedDirection ? { forcedDirection } : {}, companion: { ...hero, ...run.redHeroOffense, id: hero.individualId }, hasSpeed: !!context.speedClockEnabled, speedAllies: [{ ...hero, ...run.redHeroConditions, id: hero.individualId }], waterSport };
    const mask=aiLinkMask(learning);
    const choice = chooseRedCompanionMove({ ...input, linkMask:mask, ppChecker:!!companionIQ&&iqEnabled(companionIQ,6), disabledMoveIds: companionDisabledMoves(learning), ...(companionIQ ? { elementalPreference: iqEnabled(companionIQ,11), statusChecker: iqEnabled(companionIQ,8) } : {}), roll: (upper) => redPilotRoll(run, "ai-choice", "story-companion", upper) });
    if (!choice)
      return void 0;
    const chain=aiLinkedSlots(learning.slots,mask,choice.slot), linked=chain.length>1;
    let current=actor, slots=learning.slots, nextEnemies=enemies, healing=0, selfStages={},selfConditions={},speedPatches={allies:[]},floor,boost;
    const events=[];
    for(const slot of chain){
      if(current.hp<=0||current.sleepTurns||current.paralysisTurns)break;
      if(slots[slot].pp<=0)continue;
      const stepInput={...input,actor:current,slots,targets:nextEnemies.map(e=>targetFrom(e,red,context)),slot,dx:choice.dx,dy:choice.dy,allowEmptyTarget:linked,waterSport:floor?true:waterSport};
      const plan=planRedMove({...stepInput,enemies:stepInput.targets});
      if(!plan.accepted||plan.targetIds.some(id=>protectedIds.includes(id)))continue;
      const execution=executeRedMove({...stepInput,roll:(kind,id,upper)=>redPilotRoll(run,kind,JSON.stringify(linked?["story-companion",slot,id]:["story-companion",id]),upper)});
      if(!execution.accepted)continue;
      slots=execution.slots;
      const delta=redMoveHealing(execution,current.hp,current.maxHp);
      healing+=delta;
      const stages=redSelfStagePatch(execution),conditions=redSelfConditionPatch(execution),speed=redSpeedPatches(execution);
      selfStages={...selfStages,...stages};selfConditions={...selfConditions,...conditions};
      speedPatches={self:speed.self??speedPatches.self,allies:[...speedPatches.allies,...speed.allies]};
      current={...current,...stages,...conditions,...speed.self?{redSpeed:speed.self}:{},hp:current.hp+delta};
      nextEnemies=mergeRedMoveTargets(nextEnemies,execution).map(e=>linked&&execution.outcomes.some(o=>o.targetId===e.id&&o.kind!=="miss"&&o.kind!=="status-blocked")?{...e,redLinkedHit:true}:e);
      floor=execution.outcomes.find(o=>o.kind==="floor-effect")??floor;
      boost=execution.outcomes.find(o=>o.kind==="ally-boost")??boost;
      events.push({type:"companion-move",moveId:execution.moveId,slot,targetIds:plan.targetIds},...redExecutionEvents(execution,"companion","story-companion",delta));
    }
    if(!events.length)return;
    return {healing,selfStages,selfConditions,speedPatches,
      pilot:{...pilot,companionLearning:{...learning,slots,...learning.linkMask!==undefined?{linkMask:nativeRedPruneLinks(JSON.stringify(slots),mask)}:{}}},
      enemies:nextEnemies,events,
      ...floor?{waterSportTurns:floor.turns}:{},
      ...boost?{heroOffense:{attackStage:boost.attackStage,specialAttackStage:boost.specialAttackStage}}:{}};
  }
  var emptyQueue = () => ({ pending: [], deferred: [] });
  function heroLearningState(pilot, hero) {
    var _a;
    if (pilot.heroMoveIds.length !== hero.moves.length)
      throw Error("invalid-red-move-pilot-state");
    return { ...(_a = pilot.heroLearning) != null ? _a : emptyQueue(), slots: hero.moves.map((m, i) => ({ moveId: pilot.heroMoveIds[i], pp: m.pp, maxPp: m.maxPp })) };
  }
  var queue = (s) => ({ pending: s.pending, deferred: s.deferred });
  function applyHeroLearning(hero, pilot, state, context) {
    const ids=state.slots.map(s=>s.moveId);
    let mask=heroLinkMask(pilot);
    if(mask){
      for(let head=0;head<pilot.heroMoveIds.length;){
        const chain=JSON.parse(nativeRedLinkChain(JSON.stringify(pilot.heroMoveIds),mask,head));
        if(chain.some(i=>ids[i]!==pilot.heroMoveIds[i]))for(const i of chain)mask&=~(1<<i);
        head+=chain.length;
      }
    }
    return {
      hero: { ...hero, moves: state.slots.map((s) => displayMove(context, s.moveId, s.pp, s.maxPp)) },
      pilot: { ...pilot, heroMoveIds: ids, heroLearning: queue(state), ...pilot.heroLinkMask!==undefined?{heroLinkMask:mask}:{} }
    };
  }
  function learningEvent(role, change) {
    return { type: "move-learning", role, ...change };
  }
  function progressRedPilotLearning(run, hero, companion, red, context) {
    var _a, _b;
    verify(run, red, context);
    let pilot = run.redMovePilot;
    if (!pilot)
      throw Error("missing-red-move-pilot");
    const hasWeights = !!pilot.weightDigest && !!context.weights;
    const events = [];
    if (hero.dungeonLevel > run.hero.dungeonLevel) {
      const learned = advanceRedMoveLearning({ catalog: context.moves, pmdId: red.byDex(hero.speciesId).pmdId, state: heroLearningState(pilot, hero), iq:run.redIQ?.hero?.points??1, fromLevel: run.hero.dungeonLevel, toLevel: hero.dungeonLevel, hasWeights, hasSpeed: !!context.speedClockEnabled, hasLeaderCharge: !!context.heroChargeEnabled, hasLeaderRoom: !!context.heroRoomEnabled, hasLeaderNature: !!context.heroNatureEnabled, hasTerrainCharge: !!context.heroTerrainChargeEnabled });
      const updated = applyHeroLearning(hero, pilot, learned.state, context);
      hero = updated.hero;
      pilot = updated.pilot;
      events.push(...learned.changes.map((c) => learningEvent("hero", c)));
    }
    if (companion) {
      const old = pilot.companionLearning;
      if (old && old.speciesId !== companion.speciesId)
        throw Error("red-companion-learning-species-mismatch");
      const previous = old ? (_b = (_a = run.companionProgress) == null ? void 0 : _a.dungeonLevel) != null ? _b : companion.dungeonLevel : 0;
      if (!old || companion.dungeonLevel > previous) {
        const learned = advanceRedMoveLearning({
          catalog: context.moves,
          pmdId: red.byDex(companion.speciesId).pmdId,
          state: old != null ? old : { slots: [], pending: [], deferred: [] },
          iq:run.redIQ?.companion?.points??1,
          fromLevel: previous,
          toLevel: companion.dungeonLevel,
          hasWeights,
          hasSpeed: !!context.speedClockEnabled
        });
        pilot = { ...pilot, companionLearning: { speciesId: companion.speciesId, ...learned.state, ...old?.linkMask!==undefined?{linkMask:retainedAILinks(old,learned.state.slots)}:{}, disabledMoveIds: old ? companionDisabledMoves(old).filter(id=>learned.state.slots.some(s=>s.moveId===id)) : [] } };
        events.push(...learned.changes.map((c) => learningEvent("companion", c)));
      }
    }
    return { hero, pilot, events };
  }
  function initializeRedEnemySlots(run, context) {
    var _a;
    if (!((_a = run.redMovePilot) == null ? void 0 : _a.enemyMovesEnabled))
      return run;
    const hasWeights = !!run.redMovePilot.weightDigest && !!context.weights;
    return { ...run, enemies: run.enemies.map((enemy) => {
      if (enemy.redMoves !== void 0 || enemy.boss || enemy.redPmdId === void 0 || enemy.redLevel === void 0)
        return enemy;
      const slots = redEnemyInitialSlots(context.moves, enemy.redPmdId, enemy.redLevel, hasWeights, (index) => redPilotRoll({ ...run, turn: 0, revision: 0 }, "enemy-spawn", JSON.stringify([enemy.redPmdId, enemy.redLevel, index]), 4), !!context.speedClockEnabled, !!context.enemyChargeEnabled, !!context.heroTerrainChargeEnabled);
      return { ...enemy, redMoves: slots };
    }) };
  }

  // expeditions/engine/red-rescue-encounter-reference.js
  var spawn = (dexId, pmdId, level, weight) => ({ dexId, pmdId, level, weight });
  var tinyEarly = [spawn(16, 16, 1, 3333), spawn(191, 191, 1, 3334), spawn(265, 290, 1, 3333)];
  var tinyLate = [spawn(16, 16, 1, 2857), spawn(102, 102, 1, 1429), spawn(191, 191, 1, 2857), spawn(265, 290, 1, 2857)];
  var caveEarly = [spawn(19, 19, 3, 5e3), spawn(29, 29, 4, 2500), spawn(261, 286, 3, 2500)];
  var caveMid = [spawn(19, 19, 3, 4167), spawn(29, 29, 4, 2083), spawn(100, 100, 3, 1667), spawn(261, 286, 3, 2083)];
  var caveLate = [spawn(100, 100, 3, 3846), spawn(239, 264, 4, 3077), spawn(311, 336, 3, 1539), spawn(312, 337, 3, 1538)];
  var skyTower = [
    [5, [spawn(205, 230, 23, 2581), spawn(284, 309, 27, 1290), spawn(292, 317, 5, 968), spawn(337, 362, 24, 2580), spawn(353, 381, 28, 2581)]],
    [6, [spawn(205, 230, 23, 2857), spawn(284, 309, 27, 1429), spawn(337, 362, 24, 2857), spawn(353, 381, 28, 2857)]],
    [8, [spawn(284, 309, 27, 2e3), spawn(337, 362, 24, 4e3), spawn(355, 383, 27, 4e3)]],
    [9, [spawn(109, 109, 24, 3333), spawn(337, 362, 24, 3334), spawn(355, 383, 27, 3333)]],
    [11, [spawn(109, 109, 24, 2581), spawn(166, 166, 24, 2258), spawn(337, 362, 24, 2580), spawn(355, 383, 27, 2581)]],
    [14, [spawn(109, 109, 24, 2051), spawn(166, 166, 24, 1795), spawn(334, 359, 24, 2051), spawn(338, 363, 24, 2052), spawn(355, 383, 27, 2051)]],
    [16, [spawn(109, 109, 24, 2051), spawn(166, 166, 24, 1795), spawn(212, 237, 24, 2051), spawn(334, 359, 24, 2052), spawn(338, 363, 24, 2051)]],
    [17, [spawn(166, 166, 24, 1795), spawn(212, 237, 24, 2051), spawn(334, 359, 24, 2051), spawn(338, 363, 24, 2052), spawn(356, 384, 24, 2051)]],
    [19, [spawn(212, 237, 24, 2500), spawn(334, 359, 24, 2500), spawn(338, 363, 24, 2500), spawn(356, 384, 24, 2500)]],
    [20, [spawn(49, 49, 18, 2500), spawn(212, 237, 24, 2500), spawn(338, 363, 24, 2500), spawn(356, 384, 24, 2500)]],
    [21, [spawn(49, 49, 18, 2222), spawn(142, 142, 25, 2222), spawn(212, 237, 24, 2223), spawn(330, 355, 27, 1111), spawn(356, 384, 24, 2222)]],
    [23, [spawn(49, 49, 18, 2500), spawn(142, 142, 25, 2500), spawn(330, 355, 27, 1250), spawn(356, 384, 24, 2500), spawn(357, 385, 27, 1250)]],
    [25, [spawn(49, 49, 18, 3333), spawn(142, 142, 25, 3334), spawn(330, 355, 27, 1666), spawn(357, 385, 27, 1667)]]
  ];
  // pret/pmd-red@69fd3c1 data/dungeon/MtSteel/{pokemon_found,floor_id}.json,
  // include/constants/monster.h. Ordinary weighted rows exclude zero-rate guests.
  const steelSpawns = [
    [4,[spawn(21,21,4,2353),spawn(263,288,5,2353),spawn(304,329,6,2941),spawn(343,368,5,2353)]],
    [5,[spawn(74,74,5,1905),spawn(236,261,6,1905),spawn(263,288,5,1904),spawn(304,329,6,2381),spawn(307,332,6,1905)]],
    [6,[spawn(74,74,5,2051),spawn(236,261,6,2052),spawn(304,329,6,2564),spawn(307,332,6,2051),spawn(374,402,5,1282)]],
    [8,[spawn(74,74,5,1633),spawn(127,127,6,2040),spawn(236,261,6,1633),spawn(304,329,6,2041),spawn(307,332,6,1633),spawn(374,402,5,1020)]],
    [9,[spawn(304,329,6,6667),spawn(374,402,5,3333)]]
  ];
  function redOriginalSpawns(stage, floor) {
    var _a, _b;
    if (!Number.isInteger(floor) || floor < 1)
      return [];
    if (stage === "mt-steel") return steelSpawns.find(([last])=>floor<=last)?.[1] ?? [];
    if (stage === "tiny-woods")
      return floor <= 2 ? tinyEarly : floor === 3 ? tinyLate : [];
    if (stage === "sky-tower")
      return (_b = (_a = skyTower.find(([last]) => floor <= last)) == null ? void 0 : _a[1]) != null ? _b : [];
    if (stage === "thunderwave-cave")
      return floor <= 2 ? caveEarly : floor === 3 ? caveMid : floor <= 5 ? caveLate : [];
    return [];
  }

  // expeditions/engine/ai-movement.js
  var DIRECTIONS = [
    { x: 0, y: -1 },
    { x: 1, y: -1 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
    { x: -1, y: 1 },
    { x: -1, y: 0 },
    { x: -1, y: -1 }
  ];
  var key2 = (point) => point.x + ":" + point.y;
  var same2 = (a, b) => a.x === b.x && a.y === b.y;
  var distance = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  function dungeonStepHeading(from, to) {
    const index = DIRECTIONS.findIndex((direction2) => direction2.x === to.x - from.x && direction2.y === to.y - from.y);
    return index < 0 ? null : index;
  }
  function shortestDungeonStep(floor, from, actualHero, occupied, destinationReached, stepAllowed = canWalk) {
    const seen = /* @__PURE__ */ new Set([key2(from)]);
    const queue2 = [
      { at: from, first: null }
    ];
    const limit = floor.width * floor.height;
    for (let head = 0; head < queue2.length && head < limit; head++) {
      const { at, first } = queue2[head];
      if (first && destinationReached(at))
        return first;
      for (const direction2 of DIRECTIONS) {
        if (!stepAllowed(floor, at, direction2.x, direction2.y))
          continue;
        const next = { x: at.x + direction2.x, y: at.y + direction2.y };
        const nextKey = key2(next);
        if (same2(next, actualHero) || occupied.has(nextKey) || seen.has(nextKey))
          continue;
        seen.add(nextKey);
        queue2.push({ at: next, first: first != null ? first : next });
      }
    }
    return null;
  }
  var DUNGEON_ENEMY_MEMORY_TURNS = 6;
  function planDungeonEnemyInvestigation(floor, enemy, lastSeen, actualHero, occupied, stepAllowed = canWalk, attackAllowed = canWalk) {
    if (same2(enemy, lastSeen) || !isWalkable(floor, lastSeen) && !redWallActorTile(floor, lastSeen))
      return null;
    const targetOccupied = same2(lastSeen, actualHero) || occupied.has(key2(lastSeen));
    if (targetOccupied && distance(enemy, lastSeen) === 1 && attackAllowed(floor, enemy, lastSeen.x - enemy.x, lastSeen.y - enemy.y))
      return null;
    return shortestDungeonStep(floor, enemy, actualHero, occupied, (point) => same2(point, lastSeen) || targetOccupied && distance(point, lastSeen) === 1 && attackAllowed(floor, point, lastSeen.x - point.x, lastSeen.y - point.y), stepAllowed);
  }
  function planDungeonEnemyMovement(floor, enemy, hero, occupied, seed, turn, index, stepAllowed = canWalk, attackAllowed = canWalk) {
    const patrol = () => planDungeonEnemyPatrol(floor, enemy, hero, occupied, seed, turn, index, enemy.patrolHeading, stepAllowed);
    if (canSeeDungeonPosition(floor, enemy, hero)) {
      return {
        step: planDungeonEnemyPursuit(floor, enemy, hero, occupied, stepAllowed, attackAllowed),
        lastSeen: { x: hero.x, y: hero.y, turn }
      };
    }
    const previous = enemy.lastSeen;
    const fresh = previous && Number.isSafeInteger(previous.turn) && previous.turn <= turn && turn - previous.turn < DUNGEON_ENEMY_MEMORY_TURNS;
    if (previous && fresh && !same2(enemy, previous)) {
      const step = planDungeonEnemyInvestigation(floor, enemy, previous, hero, occupied, stepAllowed, attackAllowed);
      if (step)
        return {
          step,
          lastSeen: same2(step, previous) ? null : previous
        };
      return { step: null, lastSeen: previous };
    }
    return { step: patrol(), lastSeen: null };
  }
  function planDungeonEnemyPursuit(floor, enemy, hero, occupied, stepAllowed = canWalk, attackAllowed = canWalk) {
    if (!canSeeDungeonPosition(floor, enemy, hero))
      return null;
    if (distance(enemy, hero) === 1 && attackAllowed(floor, enemy, hero.x - enemy.x, hero.y - enemy.y))
      return null;
    return shortestDungeonStep(floor, enemy, hero, occupied, (point) => distance(point, hero) === 1 && attackAllowed(floor, point, hero.x - point.x, hero.y - point.y), stepAllowed);
  }
  function planDungeonEnemyPatrol(floor, enemy, hero, occupied, seed, turn, index, heading, stepAllowed = canWalk) {
    const legal = (directionIndex) => {
      const direction2 = DIRECTIONS[directionIndex];
      if (!stepAllowed(floor, enemy, direction2.x, direction2.y))
        return null;
      const next = { x: enemy.x + direction2.x, y: enemy.y + direction2.y };
      return !same2(next, hero) && !occupied.has(key2(next)) ? next : null;
    };
    const remembered = Number.isInteger(heading) && heading !== void 0 && heading >= 0 && heading < DIRECTIONS.length;
    if (roomAt(floor, enemy) === null && remembered) {
      const initial = heading;
      const exits = [0, 2, 4, 6].filter((directionIndex) => {
        const direction2 = DIRECTIONS[directionIndex];
        return stepAllowed(floor, enemy, direction2.x, direction2.y);
      }).length;
      const junction = exits >= 3;
      if (!junction) {
        const ahead = legal(initial);
        if (ahead)
          return ahead;
      }
      const clockwise = ((seed ^ turn ^ index) & 1) === 0;
      const offsets = junction ? clockwise ? [1, -1, 0, 2, -2, 3, -3, 4] : [-1, 1, 0, -2, 2, -3, 3, 4] : [1, -1, 2, -2, 3, -3, 4];
      for (const offset of offsets) {
        const step = legal(initial + offset + 8 & 7);
        if (step)
          return step;
      }
      return null;
    }
    for (let offset = 0; offset < DIRECTIONS.length; offset++) {
      const step = legal(seed + turn + index + offset & 7);
      if (step)
        return step;
    }
    return null;
  }

  // expeditions/engine/features.js
  function featureRandom(seed, floorNumber) {
    let state = (seed ^ Math.imul(floorNumber, 2246822507)) >>> 0;
    return () => {
      state = Math.imul(state, 1664525) + 1013904223 >>> 0;
      return state / 4294967296;
    };
  }
  var positionKey = (point) => point.x + ":" + point.y;
  var samePosition = (a, b) => a.x === b.x && a.y === b.y;
  function generateDungeonFeatures(floor, seed, gummiEnabled = false) {
    const random = featureRandom(seed, floor.number);
    const reserved = /* @__PURE__ */ new Set([positionKey(floor.spawn), positionKey(floor.stairs)]);
    for (const point of initialDungeonEnemyPositions(floor))
      reserved.add(positionKey(point));
    const rooms = floor.rooms.slice(1);
    const choose = (roomIndex) => {
      var _a;
      const room = rooms[roomIndex % rooms.length];
      if (!room)
        return null;
      const candidates = [];
      for (let y = room.y; y < room.y + room.height; y++) {
        for (let x = room.x; x < room.x + room.width; x++) {
          if (((_a = floor.rows[y]) == null ? void 0 : _a[x]) === ".")
            candidates.push({ x, y });
        }
      }
      if (!candidates.length)
        return null;
      const offset = Math.floor(random() * candidates.length);
      for (let attempt = 0; attempt < candidates.length; attempt++) {
        const point = candidates[(offset + attempt) % candidates.length];
        if (!reserved.has(positionKey(point))) {
          reserved.add(positionKey(point));
          return point;
        }
      }
      return null;
    };
    const groundItems = [];
    ["ration", "healing-herb", "pp-tonic"].forEach((kind, index) => {
      if(gummiEnabled&&floor.dungeonId==="mt-steel"){
        // Preserve the pilot slot count. Non-gummi loot is not yet native.
        const id=nativeRedFloorGummi(floor.dungeonId,floor.number,Math.floor(random()*10001),Math.floor(random()*10001));
        if(id)kind="gummi-"+id;
      }
      const point = choose(index);
      if (point)
        groundItems.push({ ...point, id: "item-" + floor.number + "-" + index, kind });
    });
    const traps = [];
    // Early campaign dungeons: disable unverified synthetic traps.
    if (!["tiny-woods", "thunderwave-cave", "mt-steel"].includes(floor.dungeonId)) ["spikes", "empty-belly"].forEach((kind, index) => {
      const point = choose(index + 1);
      if (point)
        traps.push({ ...point, id: "trap-" + floor.number + "-" + index, kind });
    });
    return { groundItems, traps };
  }
  var BAG_CAPACITY = nativeRedInventorySize();
  var dungeonBagCount = (bag) => bag.reduce((total, entry) => total + entry.quantity, 0);
  function isDungeonSupply(value) {
    return ["ration", "healing-herb", "pp-tonic", "oran-berry", "pecha-berry", "rawst-berry", "reviver-seed", "plain-seed"].includes(value);
  }
  function stepOnDungeonTile(point, hero, belly, bag, groundItems, traps) {
    const events = [];
    let nextHero = hero;
    let nextBelly = belly;
    let nextBag = [...bag];
    let nextGroundItems = groundItems;
    const item = groundItems.find((entry) => samePosition(point, entry));
    if (item && dungeonBagCount(nextBag) < BAG_CAPACITY) {
      const transfer=JSON.parse(nativeRedGroundExchange(JSON.stringify(nextBag),item.kind,"pickup-item","",BAG_CAPACITY));
      if(transfer.accepted){
        nextBag=transfer.bag;
        nextGroundItems=groundItems.filter(entry=>entry.id!==item.id);
        events.push({type:"item-picked",entityId:item.id,kind:item.kind});
      }
    }
    const trap = traps.find((entry) => samePosition(point, entry));
    if (trap) {
      const damage = trap.kind === "spikes" ? 4 : 0;
      if (damage)
        nextHero = { ...nextHero, hp: Math.max(0, nextHero.hp - damage) };
      else
        nextBelly = Math.max(0, nextBelly - 20);
      events.push({ type: "trap-triggered", entityId: trap.id, kind: trap.kind, amount: damage || 20 });
    }
    return {
      hero: nextHero,
      belly: nextBelly,
      bag: nextBag,
      groundItems: nextGroundItems,
      traps: trap ? traps.filter((entry) => entry.id !== trap.id) : traps,
      events
    };
  }
  // End-of-turn revival projection: native seed replacement, HP and leader
  // belly restoration. Held/sticky items and IQ toggles are not modeled here.
  function spendReviverSeed(bag) {
    const seed = bag.find(entry => entry.kind === "reviver-seed" && entry.quantity > 0);
    if (!seed) return null;
    const remaining = seed.quantity === 1 ? bag.filter(entry => entry.kind !== "reviver-seed") : bag.map(entry => entry.kind === "reviver-seed" ? { ...entry, quantity: entry.quantity - 1 } : entry);
    return remaining.some(entry => entry.kind === "plain-seed") ? remaining.map(entry => entry.kind === "plain-seed" ? { ...entry, quantity: entry.quantity + 1 } : entry) : [...remaining, { kind: "plain-seed", quantity: 1 }];
  }
  function consumeDungeonSupply(kind, hero, belly, bag, conditions) {
    if (kind === "reviver-seed" || kind === "plain-seed") return null;
    let nextConditions = conditions;
    let nextHero = hero;
    let nextBelly = belly;
    let amount = 0;
    if (kind === "ration") {
      amount = Math.min(30, 100 - belly);
      if (amount <= 0)
        return null;
      nextBelly += amount;
    } else if (kind === "healing-herb" || kind === "oran-berry") {
      amount = Math.min(kind === "oran-berry" ? 100 : 12, hero.maxHp - hero.hp);
      if (amount <= 0)
        return null;
      nextHero = { ...hero, hp: hero.hp + amount };
    } else if (kind === "pecha-berry" || kind === "rawst-berry") {
      const status = conditions && conditions.residualStatus;
      if (kind === "pecha-berry" ? status !== "poison" && status !== "bad-poison" : status !== "burn") return null;
      nextConditions = { ...conditions, residualStatus: null, residualCountdown: 0 };
      amount = 1;
    } else {
      const missing = hero.moves.reduce((total, move) => total + Math.max(0, move.maxPp - move.pp), 0);
      amount = Math.min(4, missing);
      if (amount <= 0)
        return null;
      let remaining = amount;
      nextHero = { ...hero, moves: hero.moves.map((move) => {
        const grant = Math.min(remaining, Math.max(0, move.maxPp - move.pp));
        remaining -= grant;
        return grant > 0 ? { ...move, pp: move.pp + grant } : move;
      }) };
    }
    const bagEntry = bag.find((entry) => entry.kind === kind);
    const nextBag = bagEntry.quantity === 1 ? bag.filter((entry) => entry.kind !== kind) : bag.map((entry) => entry.kind === kind ? { ...entry, quantity: entry.quantity - 1 } : entry);
    return {
      hero: nextHero,
      belly: nextBelly,
      bag: nextBag,
      conditions: nextConditions,
      event: { type: "item-used", entityId: hero.individualId, kind, amount }
    };
  }

  // expeditions/engine/engine.js
  var stagedEnemyStat = (value, stage, kind, multiplier) => stage === void 0 && multiplier === void 0 ? value : redScaledStat(value, kind, stage != null ? stage : 10, multiplier != null ? multiplier : 256);
  var positionKey2 = (p) => p.x + ":" + p.y;
  var samePoint = (a, b) => a.x === b.x && a.y === b.y;
  var insideDirection = (dx, dy) => Number.isInteger(dx) && Number.isInteger(dy) && Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && (dx !== 0 || dy !== 0);
  function safeDungeonFeatures(floor, seed, totalFloors, gummiEnabled = false) {
    var _a;
    const features = generateDungeonFeatures(floor, seed,gummiEnabled);
    const stage = dungeonStage(floor.dungeonId);
    const target2 = dungeonRescueTarget({
      dungeonId: floor.dungeonId,
      floorNumber: floor.number,
      totalFloors: (_a = totalFloors != null ? totalFloors : stage == null ? void 0 : stage.floors) != null ? _a : 0,
      status: "active",
      floor
    });
    if (!target2)
      return features;
    return {
      groundItems: features.groundItems.filter((item) => !samePoint(item, target2)),
      traps: features.traps.filter((trap) => !samePoint(trap, target2))
    };
  }
  function spawnEnemies(floor, totalFloors, red, seed = 0) {
    var _a;
    const stage = dungeonStage(floor.dungeonId);
    const mission = dungeonRescueTarget({
      dungeonId: floor.dungeonId,
      floorNumber: floor.number,
      totalFloors: (_a = totalFloors != null ? totalFloors : stage == null ? void 0 : stage.floors) != null ? _a : 0,
      status: "active",
      floor
    });
    let enemies;
    if (red) {
      const table = redOriginalSpawns(floor.dungeonId, floor.number);
      if (!table.length)
        throw Error("missing-original-red-spawn-table");
      enemies = initialDungeonEnemyPositions(floor).filter((point) => !mission || !samePoint(point, mission)).map((point, index) => {
        let hash = (seed ^ Math.imul(floor.number, 2654435761) ^ Math.imul(index + 1, 2246822507)) >>> 0;
        hash = Math.imul(hash ^ hash >>> 16, 2146121005) >>> 0;
        hash = Math.imul(hash ^ hash >>> 15, 2221713035) >>> 0;
        let roll = ((hash ^ hash >>> 16) >>> 0) % 1e4;
        const selected = table.find((row) => {
          roll -= row.weight;
          return roll < 0;
        });
        if (!selected)
          throw Error("invalid-original-red-spawn-weights");
        const stats = redProgressAt(red.byPmd(selected.pmdId), selected.level);
        return {
          id: "enemy-" + floor.number + "-" + index,
          ...point,
          speciesId: selected.dexId,
          redPmdId: selected.pmdId,
          redLevel: selected.level,
          hp: stats.hp,
          maxHp: stats.maxHp,
          attack: stats.attack,
          defense: stats.defense
        };
      });
    } else enemies = initialDungeonEnemyPositions(floor).filter((point) => !mission || !samePoint(point, mission)).map((point, index) => ({
      id: "enemy-" + floor.number + "-" + index,
      ...point,
      ...stage ? { speciesId: stage.enemies[(floor.number + index - 1) % stage.enemies.length] } : {},
      hp: 7 + floor.number * 2,
      maxHp: 7 + floor.number * 2,
      attack: 2 + Math.floor(floor.number / 3),
      defense: 1 + Math.floor(floor.number / 4)
    }));
    if (stage && floor.number === stage.floors && stage.bosses.length > 0) {
      const used = new Set(enemies.map(positionKey2));
      used.add(positionKey2(floor.spawn));
      used.add(positionKey2(floor.stairs));
      if (mission)
        used.add(positionKey2(mission));
      const exit = floor.stairs;
      const candidates = [
        { x: exit.x + 1, y: exit.y },
        { x: exit.x - 1, y: exit.y },
        { x: exit.x, y: exit.y + 1 },
        { x: exit.x, y: exit.y - 1 },
        ...floor.rooms.slice(1).reverse().map((room) => ({
          x: room.x + Math.floor(room.width / 2),
          y: room.y + Math.floor(room.height / 2)
        }))
      ];
      if (stage.bosses.length > 1) {
        const chamber = floor.rooms.find((room) => exit.x >= room.x && exit.x < room.x + room.width && exit.y >= room.y && exit.y < room.y + room.height);
        if (chamber) {
          const nearby = [];
          for (let y = chamber.y; y < chamber.y + chamber.height; y++)
            for (let x = chamber.x; x < chamber.x + chamber.width; x++)
              nearby.push({ x, y });
          nearby.sort((a, b) => Math.abs(a.x - exit.x) + Math.abs(a.y - exit.y) - Math.abs(b.x - exit.x) - Math.abs(b.y - exit.y) || a.y - b.y || a.x - b.x);
          candidates.push(...nearby);
        }
      }
      stage.bosses.forEach((speciesId, index) => {
        const point = candidates.find((candidate) => {
          var _a2;
          return ((_a2 = floor.rows[candidate.y]) == null ? void 0 : _a2[candidate.x]) === "." && !used.has(positionKey2(candidate));
        });
        if (!point)
          throw new Error("dungeon-boss-position-unavailable");
        used.add(positionKey2(point));
        const bossProfile = red && floor.dungeonId==="mt-steel" && speciesId===227 ? redProgressAt(red.byPmd(252),10) : void 0;
        enemies.push({
          id: "guardian-" + floor.number + "-" + index,
          ...point,
          speciesId,
          boss: true,
          hp: 14,
          maxHp: 14,
          attack: 3,
          defense: 2,
          ...bossProfile ? {redPmdId:252,redLevel:10,hp:bossProfile.hp,maxHp:bossProfile.maxHp,attack:bossProfile.attack,defense:bossProfile.defense} : {}
        });
      });
    }
    return enemies;
  }
  function beginSkyDungeon(input, red) {
    var _a, _b;
    if (!input.runId.trim() || input.runId.length > 128 || !input.pokemon.individualId.trim() || input.pokemon.individualId.length > 128 || !Number.isInteger(input.pokemon.speciesId) || input.pokemon.speciesId < 1 || input.pokemon.speciesId > 2e3 || !Number.isSafeInteger(input.seed))
      throw new RangeError("invalid-dungeon-admission");
    const stage = input.stageId === void 0 ? void 0 : dungeonStage(input.stageId);
    if (input.stageId !== void 0 && !stage)
      throw new RangeError("invalid-dungeon-stage");
    if (stage && input.floors !== void 0 && input.floors !== stage.floors)
      throw new RangeError("dungeon-stage-floor-count-mismatch");
    const totalFloors = (_b = (_a = stage == null ? void 0 : stage.floors) != null ? _a : input.floors) != null ? _b : 3;
    if (!Number.isInteger(totalFloors) || totalFloors < 1 || totalFloors > 100)
      throw new RangeError("invalid-dungeon-floor-count");
    const floor = generateRedRescueInspiredFloor(input.seed, 1, stage == null ? void 0 : stage.id);
    const features = safeDungeonFeatures(floor, input.seed,undefined,!!red&&campaignGummiCatalogs());
    const hero = {
      ...floor.spawn,
      individualId: input.pokemon.individualId,
      speciesId: input.pokemon.speciesId,
      dungeonLevel: 0,
      dungeonExperience: 0,
      hp: 20,
      maxHp: 20,
      attack: 5,
      defense: 2,
      ...red ? redActorFields(red.byDex(input.pokemon.speciesId), redProgressAt(red.byDex(input.pokemon.speciesId), 5)) : {},
      moves: [{ name: "Dungeon Strike", power: 5, range: 1, pp: 10, maxPp: 10 }]
    };
    return {
      ...red ? { redProgression: red.digest } : {},
      runId: input.runId,
      dungeonId: floor.dungeonId,
      seed: input.seed,
      floorNumber: 1,
      totalFloors,
      floor,
      turn: 0,
      revision: 0,
      belly: 100,
      status: "active",
      // Isolated expedition kit, initialized once per run. Never transferred to world inventory.
      hero,
      enemies: spawnEnemies(floor, void 0, red, input.seed),
      bag: (stage == null ? void 0 : stage.id) === "lapis-cave" || (stage == null ? void 0 : stage.id) === "mt-blaze" ? [{ kind: "ration", quantity: 1 }, { kind: "healing-herb", quantity: 1 }, { kind: "pp-tonic", quantity: 1 }] : [],
      groundItems: features.groundItems,
      traps: features.traps
    };
  }
  function fail(run, reason) {
    return { accepted: false, reason, run };
  }
  function enemyInLine(floor, hero, enemies, dx, dy, range2, companion, wallAttacker = false) {
    let position = hero;
    for (let distance2 = 1; distance2 <= range2; distance2++) {
      if (!redAttackStep(floor, position, dx, dy, wallAttacker && distance2 === 1))
        break;
      position = { x: position.x + dx, y: position.y + dy };
      if (companion && samePoint(companion, position))
        break;
      const index = enemies.findIndex((enemy) => samePoint(enemy, position));
      if (index >= 0)
        return index;
    }
    return -1;
  }
  function reservePosition(run, actor, others = []) {
    const blocked=[...others, ...run.storyCompanionPosition?[run.storyCompanionPosition]:[]];
    let p=placeStoryCompanion(run,blocked) || (run.storyCompanionPosition&&placeStoryCompanion({...run,hero:run.storyCompanionPosition},[run.hero,...others]));
    if(!p){
      const unavailable=new Set([...companionObstacles(run,blocked),run.hero,run.floor.stairs].map(key));
      const queue=[run.hero],seen=new Set([key(run.hero)]);
      for(let i=0;i<queue.length&&!p;i++){
        const from=queue[i];
        for(const d of directions){
          if(!canWalk(run.floor,from,d.x,d.y))continue;
          const to={x:from.x+d.x,y:from.y+d.y},k=key(to);
          if(seen.has(k))continue;
          seen.add(k);queue.push(to);
          if(!unavailable.has(k)&&run.floor.rows[to.y]?.[to.x]==="."){p=to;break;}
        }
      }
    }
    if(!p)throw Error("reserve-placement-unavailable");
    return {...actor,...p};
  }
  function reserveIQ(member) {
    const defaults=JSON.parse(nativeRedIQDefault());
    return {points:member.iq,flags:member.iqFlags??defaults.flags};
  }
  function reserveLearning(member){
    return {slots:member.moves,pending:member.pendingMoves??[],deferred:member.deferredMoves??[],disabledMoveIds:member.disabledMoveIds??[]};
  }
  function reserveLearnedMember(member,state){
    const disabled=companionDisabledMoves(reserveLearning(member)).filter(id=>state.slots.some(s=>s.moveId===id));
    return {...member,moves:state.slots,pendingMoves:state.pending,deferredMoves:state.deferred,disabledMoveIds:disabled};
  }
  function reserveLearningValid(context,state){
    validateRedLearning(context.moves,state,!!context.weights,false,false,false,false,false,true);
    companionDisabledMoves(state);
  }
  function reserveCombatActor(a, context) {
    return {...a.member.progress,...a.conditions,x:a.x,y:a.y,id:a.member.id,teamMember:true,iqFlags:reserveIQ(a.member).flags,types:context.types.byPmd(a.member.pmdId),abilityPmdId:a.member.pmdId,weightQ8:context.weights.byPmd(a.member.pmdId)};
  }
  function reserveAct(run,actor,hero,companion,enemies,red,context,events,otherReserves=[]) {
    if(actor.member.progress.hp<=0)return actor;
    const id=actor.member.id, member={...actor.member,progress:{...actor.member.progress}}, initial={...actor.conditions,hp:member.progress.hp};
    const boundary=redStatusBoundary(initial), paralysis=redParalysisTurn(boundary.state);
    if(boundary.infatuationEnded)events.push({type:"status-ended",entityId:id,status:"infatuation"});
    const {hp,...conditions}=paralysis.enemy; actor={...actor,member,conditions};
    const allies=[hero,...companion?[companion]:[],...otherReserves], obstacles=[...allies,...enemies.filter(e=>e.hp>0)];
    const targets=enemies.map(e=>targetFrom(e,red,context));
    const iq=reserveIQ(member),policy=JSON.parse(nativeRedTacticPolicy(member.tactic??0,member.progress.level,member.progress.hp,member.progress.maxHp));
    const canMove=!boundary.asleep&&!boundary.frozen&&!boundary.confused&&!boundary.immobilized&&!boundary.constricted&&!paralysis.blocksMovement;
    const step=()=>tacticCompanionStep({...run,enemies},actor,hero,obstacles.filter(p=>p!==hero),canWalk,policy.movement,id);
    if(canMove&&iqEnabled(iq,21)){const p=step();if(!samePoint(p,actor))return {...actor,x:p.x,y:p.y};}
    if(policy.attack&&!boundary.asleep&&!boundary.frozen&&!boundary.confused&&!boundary.flinched&&!paralysis.blocksAttack){
      const input={actorId:id,catalog:context.moves,slots:member.moves,floor:run.floor,actor:reserveCombatActor(actor,context),targets,allies,protectedIds:enemies.filter(e=>e.boss).map(e=>e.id),hasSpeed:false,waterSport:!!run.redWaterSportTurns};
      const choice=chooseRedCompanionMove({...input,disabledMoveIds:companionDisabledMoves(reserveLearning(member)),elementalPreference:iqEnabled(iq,11),statusChecker:iqEnabled(iq,8),roll:upper=>redPilotRoll(run,"reserve-ai",id,upper)});
      if(choice){
        const execution=executeRedMove({...input,slot:choice.slot,dx:choice.dx,dy:choice.dy,roll:(kind,target,upper)=>redPilotRoll(run,kind,JSON.stringify([id,target]),upper)});
        if(!execution.accepted)throw Error("reserve-move-rejected");
        member.moves=execution.slots;
        member.progress.hp+=redMoveHealing(execution,member.progress.hp,member.progress.maxHp);
        actor.conditions={...conditions,...redSelfStagePatch(execution),...redSelfConditionPatch(execution)};
        enemies.splice(0,enemies.length,...mergeRedMoveTargets(enemies,execution));
        events.push({type:"reserve-move",actorId:id,moveId:execution.moveId,dx:choice.dx,dy:choice.dy},...redExecutionEvents(execution,"companion",id,0).map(e=>e.type==="companion-hit"?{...e,type:"reserve-hit",actorId:id}:e));
        return actor;
      }
      const index=iqEnabled(iq,23)?-1:chooseCompanionMelee(run.floor,actor,enemies,false,[],iqEnabled(iq,8));
      if(index>=0){
        const target=enemies[index],damage=redIsFrozen(target)||!redIncomingChargePolicy(target.redCharge?.moveId,0).allowed?0:nativeWonderGuardRegularDamage(target.redPmdId??0,dungeonBasicDamage(stagedEnemyStat(member.progress.attack,conditions.attackStage,"attack",conditions.attackMultiplierQ8),stagedEnemyStat(target.defense,target.defenseStage,"defense",target.defenseMultiplierQ8)));
        enemies[index]={...target,hp:Math.max(0,target.hp-damage)};
        events.push({type:"reserve-hit",actorId:id,entityId:target.id,amount:damage});
        const contact=redBasicContact(run,reserveCombatActor(actor,context),redContactDefender(enemies[index]),damage,events);
        actor.member.progress.hp=contact.hp;
        actor.conditions={...conditions,...contact.patch};
        return actor;
      }
    }
    if(canMove){
      const p=step();
      actor={...actor,x:p.x,y:p.y};
    }
    return actor;
  }
  function enemyTurn(floor, hero, enemies, events, seed, turn, occupiedAllies = [], companion, pilot, turnRun, movementFor = () => canWalk, contactEnemy = (enemy) => enemy, wallAttackFor = () => false, reserveActors = []) {
    var _a, _b;
    let heroOffense = pilot == null ? void 0 : pilot.run.redHeroOffense, companionOffense = pilot == null ? void 0 : pilot.run.redCompanionOffense;
    let heroConditions = (_a = pilot == null ? void 0 : pilot.run.redHeroConditions) != null ? _a : turnRun == null ? void 0 : turnRun.redHeroConditions, companionConditions = (_b = pilot == null ? void 0 : pilot.run.redCompanionConditions) != null ? _b : turnRun == null ? void 0 : turnRun.redCompanionConditions;
    let waterSportTurns = pilot == null ? void 0 : pilot.run.redWaterSportTurns;
    let nextHero = hero;
    let companionHp = companion == null ? void 0 : companion.hp;
    const occupied = /* @__PURE__ */ new Set([
      ...enemies.map(positionKey2),
      ...occupiedAllies.map(positionKey2)
    ]);
    enemies.forEach((originalEnemy, index) => {
      var _a2, _b2, _c, _d, _e, _f, _g, _h, _i, _j, _k;
      let enemy = originalEnemy;
      const stepAllowed = movementFor(enemy);
      const wallAttacker = wallAttackFor(enemy);
      const attackAllowed = (f, from, dx2, dy2) => redAttackStep(f, from, dx2, dy2, wallAttacker);
      occupied.delete(positionKey2(enemy));
      if (nextHero.hp === 0 || companionHp === 0) {
        occupied.add(positionKey2(enemy));
        return;
      }
      if (!redActorCanAct(enemy, turnRun == null ? void 0 : turnRun.redSpeedPhase)) {
        occupied.add(positionKey2(enemy));
        return;
      }
      if ((turnRun == null ? void 0 : turnRun.redSpeedPhase) !== void 0)
        enemy = redTickActorSpeed(enemy);
      const sleep = redStatusBoundary(enemy);
      const paralysis = redParalysisTurn(sleep.state);
      enemy = paralysis.enemy;
      if (sleep.infatuationEnded) events.push({type:"status-ended",entityId:enemy.id,status:"infatuation"});
      if (sleep.flinchEnded)
        events.push({ type: "status-ended", entityId: enemy.id, status: "flinch" });
      if (sleep.immobilizeEnded)
        events.push({ type: "status-ended", entityId: enemy.id, status: "immobilize" });
      if (sleep.constrictionEnded)
        events.push({ type: "status-ended", entityId: enemy.id, status: "constriction" });
      if (sleep.clearheaded)
        events.push({ type: "status-ended", entityId: enemy.id, status: "confusion" });
      if (sleep.thawed)
        events.push({ type: "status-ended", entityId: enemy.id, status: "freeze" });
      if (sleep.woke)
        events.push({ type: "status-ended", entityId: enemy.id, status: "sleep" });
      enemies[index] = enemy;
      if (paralysis.ended)
        events.push({ type: "status-ended", entityId: enemy.id, status: "paralysis" });
      const wrapped = redWrapLocked(enemy.id, enemy, [
        { id: nextHero.individualId, hp: nextHero.hp, wrap: heroConditions == null ? void 0 : heroConditions.wrap },
        { id: "story-companion", hp: companionHp != null ? companionHp : 0, wrap: companionConditions == null ? void 0 : companionConditions.wrap },
        ...enemies
      ]);
      if (wrapped || sleep.frozen || sleep.asleep || paralysis.blocksMovement || enemy.redCharge && (sleep.flinched || paralysis.blocksAttack || sleep.confused)) {
        if (enemy.redCharge)
          enemies[index] = { ...enemy, redCharge: null };
        occupied.add(positionKey2(enemy));
        return;
      }
      const confusedRun = sleep.confused ? (_a2 = pilot == null ? void 0 : pilot.run) != null ? _a2 : turnRun : void 0;
      const confusedStart = confusedRun ? redPilotRoll(confusedRun, "confusion-direction", enemy.id, 8) : void 0;
      const forcedDirection = confusedStart === void 0 ? void 0 : redDirection(confusedStart);
      const skipsAttack = confusedRun ? redConfusionSkipsAttack(redPilotRoll(confusedRun, "confusion-ai", enemy.id, 100)) : false;
      if (pilot && !skipsAttack && !sleep.flinched && !paralysis.blocksAttack && ((_b2 = enemy.redMoves) == null ? void 0 : _b2.length)) {
        const { run, red, context, obstacles } = pilot;
        const profile2 = red.byDex(nextHero.speciesId);
        const team = [{
          ...nextHero,
          ...heroOffense,
          ...heroConditions,
          ...run.redHeroCharge ? { activeChargeMoveId: run.redHeroCharge.moveId } : {},
          ...run.redIQ?.hero?{iqFlags:run.redIQ.hero.flags}:{},
          id: nextHero.individualId,
          level: nextHero.dungeonLevel,
          teamMember: true,
          specialAttack: nextHero.specialAttack,
          specialDefense: nextHero.specialDefense,
          types: context.types.byPmd(profile2.pmdId), abilityPmdId: profile2.pmdId,
          ...context.weights ? { weightQ8: context.weights.byPmd(profile2.pmdId) } : {}
        }];
        if (companion && companionHp !== void 0 && run.companionProgress) {
          const p = run.companionProgress, profile3 = red.byDex(p.speciesId), stats = redProgressAt(profile3, p.dungeonLevel);
          team.push({
            ...stats,
            ...companion,
            ...companionOffense,
            ...companionConditions,
            ...run.redIQ?.companion?{iqFlags:run.redIQ.companion.flags}:{},
            id: "story-companion",
            hp: companionHp,
            level: p.dungeonLevel,
            teamMember: true,
            types: context.types.byPmd(profile3.pmdId), abilityPmdId: profile3.pmdId,
            ...context.weights ? { weightQ8: context.weights.byPmd(profile3.pmdId) } : {}
          });
        }
        for(const a of reserveActors)if(a.member.progress.hp>0)team.push(reserveCombatActor(a,context));
        const resolved = resolveRedEnemyMove({ enemy, enemies, floor, team, obstacles:obstacles.filter(p=>!reserveActors.some(a=>samePoint(a,p))), red, context, ...forcedDirection ? { forcedDirection } : {}, waterSport: (waterSportTurns != null ? waterSportTurns : 0) > 0, roll: (kind, id, upper) => redPilotRoll(run, kind, JSON.stringify(["enemy", id]), upper) });
        if (resolved) {
          if (forcedDirection)
            events.push({ type: "confused-action", entityId: enemy.id, ...forcedDirection });
          const leader = resolved.team[0], partner = resolved.team.find(t=>t.id==="story-companion");
          nextHero = { ...nextHero, hp: leader.hp };
          const offense = (t) => {
            var _a3, _b3;
            return { attackStage: (_a3 = t.attackStage) != null ? _a3 : 10, specialAttackStage: (_b3 = t.specialAttackStage) != null ? _b3 : 10 };
          };
          const conditions = (t) => {
            var _a3, _b3, _c2, _d2;
            return { ...redDefensiveStages(t), ...t.flashFireBoost !== void 0 ? { flashFireBoost: t.flashFireBoost } : {}, ...redMultiplierFields(t), ...redFrozenFields(t), ...t.redSpeed ? { redSpeed: t.redSpeed } : {}, ...t.immobilizedTurns !== void 0 ? { immobilizedTurns: t.immobilizedTurns } : {}, ...t.leechSeed !== void 0 ? { leechSeed: t.leechSeed } : {}, defenseStage: (_a3 = t.defenseStage) != null ? _a3 : 10, paralysisTurns: (_b3 = t.paralysisTurns) != null ? _b3 : 0, ...t.sleepTurns !== void 0 ? { sleepTurns: t.sleepTurns } : {}, ...t.frozenTurns !== void 0 ? { frozenTurns: t.frozenTurns } : {}, ...t.confusionTurns !== void 0 ? { confusionTurns: t.confusionTurns } : {}, ...t.flinchTurns !== void 0 ? { flinchTurns: t.flinchTurns } : {}, ...t.infatuatedTurns !== void 0 ? { infatuatedTurns: t.infatuatedTurns } : {}, ...t.constrictionTurns !== void 0 ? { constrictionTurns: t.constrictionTurns, constrictionCountdown: (_c2 = t.constrictionCountdown) != null ? _c2 : 0 } : {}, ...t.residualStatus !== void 0 ? { residualStatus: t.residualStatus, residualCountdown: (_d2 = t.residualCountdown) != null ? _d2 : 0 } : {} };
          };
          heroOffense = offense(leader);
          heroConditions = conditions(leader);
          if (partner) {
            companionHp = partner.hp;
            companionOffense = offense(partner);
            companionConditions = conditions(partner);
          }
          for(const a of reserveActors){
            const target=resolved.team.find(t=>t.id===a.member.id);
            if(target){a.member={...a.member,progress:{...a.member.progress,hp:target.hp}};a.conditions={...offense(target),...conditions(target)};}
          }
          events.push(...resolved.events);
          if (companionHp === 0)
            events.push({ type: "companion-fainted", entityId: "story-companion" });
          if (resolved.waterSportTurns !== void 0)
            waterSportTurns = resolved.waterSportTurns;
          enemies[index] = resolved.enemy;
          for (const patch of resolved.speedPatches.allies) {
            const ally = enemies.findIndex((e) => e.id === patch.id);
            if (ally >= 0)
              enemies[ally] = { ...enemies[ally], redSpeed: patch.speed };
          }
          if (resolved.boost) {
            const ally = enemies.findIndex((e) => e.id === resolved.boost.id);
            if (ally >= 0)
              enemies[ally] = { ...enemies[ally], attackStage: resolved.boost.attackStage, specialAttackStage: resolved.boost.specialAttackStage };
          }
          occupied.add(positionKey2(enemy));
          return;
        }
      }
      if (enemy.redCharge) {
        enemies[index] = { ...enemy, redCharge: null };
        occupied.add(positionKey2(enemy));
        return;
      }
      if (confusedStart !== void 0) {
        const step = sleep.constricted || sleep.immobilized || !!enemy.ingrain ? enemy : redConfusedStep(floor, enemy, confusedStart, [...occupiedAllies, ...enemies.filter((e) => e.id !== enemy.id && e.hp > 0), nextHero], stepAllowed);
        events.push({ type: "confused-action", entityId: enemy.id, ...samePoint(step, enemy) ? redDirection(confusedStart) : { dx: step.x - enemy.x, dy: step.y - enemy.y } });
        enemies[index] = samePoint(step, enemy) ? enemy : contactEnemy({ ...enemy, ...step });
        occupied.add(positionKey2(step));
        return;
      }
      const partnerTarget = companion && companionHp !== void 0 && enemyTargetsCompanion(floor, enemy, nextHero, companion, attackAllowed) ? companion : void 0;
      const preferred = partnerTarget != null ? partnerTarget : nextHero;
      const reserveTarget=reserveActors.find(a=>a.member.progress.hp>0&&enemyTargetsCompanion(floor,enemy,preferred,a,attackAllowed));
      const target2=reserveTarget?{...reserveTarget,...reserveTarget.member.progress}:preferred;
      const dx = target2.x - enemy.x;
      const dy = target2.y - enemy.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) === 1 && attackAllowed(floor, enemy, dx, dy)) {
        if (paralysis.blocksAttack || sleep.flinched) {
          occupied.add(positionKey2(enemy));
          return;
        }
        const frozen = redIsFrozen(reserveTarget?reserveTarget.conditions:((_c = partnerTarget ? companionConditions : heroConditions) != null ? _c : {}));
        const chargeBlocked = !reserveTarget && !partnerTarget && !redIncomingChargePolicy((_f = (_e = (_d = pilot == null ? void 0 : pilot.run) != null ? _d : turnRun) == null ? void 0 : _e.redHeroCharge) == null ? void 0 : _f.moveId, 0).allowed;
        const blocked = frozen || chargeBlocked;
        const damage = blocked ? 0 : Math.max(1, stagedEnemyStat(enemy.attack, enemy.attackStage, "attack", enemy.attackMultiplierQ8) - Math.floor(stagedEnemyStat(target2.defense, partnerTarget ? companionConditions == null ? void 0 : companionConditions.defenseStage : heroConditions == null ? void 0 : heroConditions.defenseStage, "defense", partnerTarget ? companionConditions == null ? void 0 : companionConditions.defenseMultiplierQ8 : heroConditions == null ? void 0 : heroConditions.defenseMultiplierQ8) / 2));
        if (blocked)
          events.push({ type: "status-blocked", entityId: partnerTarget ? "story-companion" : nextHero.individualId, status: chargeBlocked ? "charge" : "freeze" });
        let contactDamage=damage;
        if(reserveTarget){
          const damage2=blocked?0:Math.max(1,stagedEnemyStat(enemy.attack,enemy.attackStage,"attack",enemy.attackMultiplierQ8)-Math.floor(stagedEnemyStat(target2.defense,reserveTarget.conditions.defenseStage,"defense",reserveTarget.conditions.defenseMultiplierQ8)/2));
          contactDamage=damage2;
          reserveTarget.member={...reserveTarget.member,progress:{...reserveTarget.member.progress,hp:Math.max(0,target2.hp-damage2)}};
          if(!blocked)events.push({type:"enemy-hit-reserve",entityId:enemy.id,targetId:reserveTarget.member.id,attackerSpeciesId:enemy.speciesId,amount:damage2});
        }else if (partnerTarget) {
          companionHp = Math.max(0, companionHp - damage);
          if (!blocked)
            events.push({ type: "enemy-hit-companion", entityId: enemy.id, attackerSpeciesId: enemy.speciesId, amount: damage });
          if (companionHp === 0)
            events.push({ type: "companion-fainted", entityId: "story-companion" });
        } else {
          nextHero = { ...nextHero, hp: Math.max(0, nextHero.hp - damage) };
          if (!blocked)
            events.push({ type: "enemy-hit", entityId: enemy.id, attackerSpeciesId: enemy.speciesId, amount: damage });
        }
        if(pilot&&contactDamage>0){
          const {run,red,context}=pilot;
          const pmd=reserveTarget?reserveTarget.member.pmdId:red.byDex(partnerTarget?run.companionProgress.speciesId:nextHero.speciesId).pmdId;
          const defender={...target2,...(reserveTarget?reserveTarget.conditions:partnerTarget?companionConditions:heroConditions),
            id:reserveTarget?reserveTarget.member.id:partnerTarget?"story-companion":nextHero.individualId,
            abilityPmdId:pmd,hp:reserveTarget?reserveTarget.member.progress.hp:partnerTarget?companionHp:nextHero.hp,activeChargeMoveId:!reserveTarget&&!partnerTarget?run.redHeroCharge?.moveId:undefined};
          const reaction=redBasicContact(run,targetFrom(enemy,red,context),defender,contactDamage,events);
          enemy={...enemy,...reaction.patch,hp:reaction.hp};
        }
        enemies[index] = { ...enemy, lastSeen: { x: target2.x, y: target2.y, turn } };
        occupied.add(positionKey2(enemy));
        return;
      }
      if (sleep.constricted || sleep.immobilized || !!enemy.ingrain) {
        occupied.add(positionKey2(enemy));
        return;
      }
      const heroWasOccupied = occupied.has(positionKey2(nextHero));
      if (partnerTarget||reserveTarget)
        occupied.add(positionKey2(nextHero));
      const plan = planDungeonEnemyMovement(floor, enemy, target2, occupied, seed, turn, index, stepAllowed, attackAllowed);
      if ((partnerTarget||reserveTarget) && !heroWasOccupied)
        occupied.delete(positionKey2(nextHero));
      const nextHeading = plan.step ? (_g = dungeonStepHeading(enemy, plan.step)) != null ? _g : enemy.patrolHeading : enemy.patrolHeading;
      const moved = {
        ...enemy,
        x: (_i = (_h = plan.step) == null ? void 0 : _h.x) != null ? _i : enemy.x,
        y: (_k = (_j = plan.step) == null ? void 0 : _j.y) != null ? _k : enemy.y,
        ...nextHeading === void 0 ? {} : { patrolHeading: nextHeading },
        lastSeen: plan.lastSeen
      };
      enemies[index] = samePoint(moved, enemy) ? moved : contactEnemy(moved);
      occupied.add(positionKey2(moved));
    });
    return { hero: nextHero, ...companionHp !== void 0 ? { companionHp } : {}, heroOffense, companionOffense, heroConditions, companionConditions, waterSportTurns };
  }
  function stepSkyDungeon(run, action, options = {}) {
    if (run.redSpeedPhase === void 0 || action.type === "stairs" || action.type === "scene-next" || run.status !== "active" || action.expectedRevision !== run.revision)
      return stepSkyDungeonPhase(run, action, options);
    if (!redActorCanAct(run.redHeroConditions, run.redSpeedPhase))
      throw Error("red-speed-leader-phase-mismatch");
    const first = stepSkyDungeonPhase(run, action, options);
    if (!first.accepted)
      return first;
    if (first.run.turn === run.turn)
      return first;
    let state = first.run, phase = redNextSpeedPhase(run.redSpeedPhase);
    const events = [...first.events];
    const paused = () => {
      var _a;
      return state.status !== "active" || !!state.recruitOffer || !!pendingDungeonEncounter(state, [state.hero, ...(_a = options.encounterObservers) != null ? _a : []]);
    };
    for (let n = 0; n < 24; n++) {
      if (redActorCanAct(state.redHeroConditions, phase))
        return { accepted: true, run: { ...state, redSpeedPhase: phase }, events };
      if (paused())
        return { accepted: true, run: { ...state, redSpeedPhase: redNextActorPhase(state.redHeroConditions, phase) }, events };
      const hasActor = (state.reserveActors??[]).some(a=>a.member.progress.hp>0&&redActorCanAct(a.conditions,phase)) || !!state.storyCompanionPosition && redActorCanAct(state.redCompanionConditions, phase) || state.enemies.some((e) => redActorCanAct(e, phase));
      if (hasActor) {
        const result = stepSkyDungeonPhase({ ...state, redSpeedPhase: phase }, { type: "wait", expectedRevision: state.revision }, options, false);
        if (!result.accepted)
          throw Error("red-speed-autonomous-phase-rejected");
        state = result.run;
        events.push(...result.events);
      }
      phase = redNextSpeedPhase(phase);
    }
    throw Error("red-speed-phase-budget-exhausted");
  }
  function stepSkyDungeonPhase(run, action, options, heroActs = true) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _A, _B, _C, _D, _E, _F, _G, _H, _I, _J, _K, _L;
    if (action.expectedRevision !== run.revision)
      return fail(run, "stale");
    if (!["walk", "attack", "move", "wait", "stairs", "use-item", "eat-gummi", "reserve-held-seed", "pickup-item", "drop-item", "swap-item", "scene-next"].includes(action.type))
      return fail(run, "invalid");
    if (run.status !== "active")
      return fail(run, "finished");
    const observers = (hero2) => {
      var _a2;
      return [hero2, ...(_a2 = options.encounterObservers) != null ? _a2 : []];
    };
    const pending = pendingDungeonEncounter(run, observers(run.hero));
    if (pending || action.type === "scene-next") {
      if (action.type !== "scene-next")
        return fail(run, "blocked");
      if (!pending || action.expectedStep !== pending.step)
        return fail(run, "invalid");
      return { accepted: true, run: {
        ...run,
        encounter: { ...pending, step: pending.step + 1 },
        revision: run.revision + 1
      }, events: [] };
    }
    let hero = { ...run.hero, moves: [...run.hero.moves] };
    let iqState=options.campaignTactics&&run.redProgression?{hero:campaignIQ(run,"hero"),companion:campaignIQ(run,"companion")}:undefined;
    let starterSeeds=run.redMovePilot&&options.campaignTactics?starterHeldSeeds(run):undefined;
    let companion = run.storyCompanionPosition;
    let reserveActors=(run.reserveActors??[]).map(a=>({...a,member:{...a.member,progress:{...a.member.progress}},conditions:{...a.conditions}}));
    let swappedCompanion = false;
    let companionVitals = run.storyCompanionVitals;
    let companionOffense = run.redCompanionOffense;
    let heroOffense = run.redHeroOffense;
    let heroConditions = run.redHeroConditions;
    let heroCharge = run.redHeroCharge;
    let companionConditions = run.redCompanionConditions;
    const phase = run.redSpeedPhase;
    const partnerActs = redActorCanAct(companionConditions, phase);
    let movePilot = run.redMovePilot;
    let waterSportTurns = run.redWaterSportTurns;
    const enemies = run.enemies.map((enemy) => ({ ...enemy }));
    const events = [];
    const linkedPeers = () => {
      var _a2;
      return [
        { id: hero.individualId, hp: hero.hp, wrap: heroConditions == null ? void 0 : heroConditions.wrap },
        { id: "story-companion", hp: (_a2 = companionVitals == null ? void 0 : companionVitals.hp) != null ? _a2 : 0, wrap: companionConditions == null ? void 0 : companionConditions.wrap },
        ...enemies
      ];
    };
    const partnerWrapped = () => redWrapLocked("story-companion", companionConditions, linkedPeers());
    const rescueRules = options.rescueTeamRules === true;
    const red = run.redProgression ? options.redCatalog : void 0;
    if (run.redProgression && (red == null ? void 0 : red.digest) !== run.redProgression)
      throw Error("red-catalog-digest-mismatch");
    requireRedMovePilot(run, red, options.redMoveCombat);
    const movement = ((_a = run.redMovePilot) == null ? void 0 : _a.waterTraversalEnabled) ? (_b = options.redMoveCombat) == null ? void 0 : _b.terrainMovement : void 0;
    if (movement && ((_c = options.occupiedAllies) == null ? void 0 : _c.length))
      return fail(run, "blocked");
    if (((_d = run.redMovePilot) == null ? void 0 : _d.leaderWallTraversalEnabled) && !rescueRules)
      return fail(run, "blocked");
    if (!((_e = run.floor.redSecondaryTerrain) == null ? void 0 : _e.wallCombat) && redLeaderWallTile(run.floor, hero) && (action.type === "attack" || action.type === "move"))
      return fail(run, "blocked");
    const speciesStep = (speciesId, role) => movement ? redWaterMovementPolicy(speciesId === void 0 ? void 0 : movement.byPmd(red.byDex(speciesId).pmdId), role) : canWalk;
    const leaderStep = speciesStep(hero.speciesId, "leader"), partnerStep = speciesStep((_f = run.companionProgress) == null ? void 0 : _f.speciesId, "companion");
    const leaderWallAttack = redWallCombatAllowed(run.floor, movement == null ? void 0 : movement.byPmd(red.byDex(hero.speciesId).pmdId));
    const wallActors = ((_g = run.redMovePilot) == null ? void 0 : _g.wallActorsEnabled) === true;
    const partnerWallAttack = wallActors && redWallCombatAllowed(run.floor, movement && run.companionProgress ? movement.byPmd(red.byDex(run.companionProgress.speciesId).pmdId) : void 0);
    const enemyWallAttack = (enemy) => wallActors && !enemy.boss && !isNarrativeGuardian(run, enemy) && redWallCombatAllowed(run.floor, movement && enemy.redPmdId !== void 0 ? movement.byPmd(enemy.redPmdId) : void 0);
    const enemyStep = (enemy) => movement && !(wallActors && (enemy.boss || isNarrativeGuardian(run, enemy))) ? redWaterMovementPolicy(enemy.redPmdId === void 0 ? void 0 : movement.byPmd(enemy.redPmdId), "enemy") : canWalk;
    const liquidContext = ((_h = run.redMovePilot) == null ? void 0 : _h.lavaTraversalEnabled) ? options.redMoveCombat : void 0;
    const contact = (state, point, id, pmdId) => liquidContext ? redLiquidContact(run.floor, point, state, id, pmdId, liquidContext.terrainMovement.byPmd(pmdId), liquidContext.types.byPmd(pmdId), events) : state;
    let belly = rescueRules ? (run.belly * 10 - ((_i = run.bellyDebtTenths) != null ? _i : 0)) / 10 : run.belly;
    let bag = [...run.bag];
    let groundItems = [...run.groundItems];
    let traps = ["tiny-woods", "thunderwave-cave", "mt-steel"].includes(run.dungeonId) ? [] : [...run.traps];
    if (heroActs && heroCharge && (action.type === "stairs" || action.type === "use-item" || action.type === "eat-gummi" || action.type === "reserve-held-seed" || ["pickup-item","drop-item","swap-item"].includes(action.type)))
      return fail(run, "blocked");
    if (action.type === "stairs") {
      const speakingToCaterpie = options.rescueTeamRules === true && canSpeakToCaterpie(run);
      if (!samePoint(hero, run.floor.stairs) && !speakingToCaterpie)
        return fail(run, "not-on-stairs");
      if (run.enemies.some((enemy) => enemy.boss && enemy.hp > 0))
        return fail(run, "blocked");
      if (run.floorNumber === run.totalFloors) {
        const target2 = dungeonRescueTarget(run);
        if (!run.campaignRevisit && isDungeonRescueStage(run.dungeonId) && (!target2 || !canRescueDungeonTarget(run) && !speakingToCaterpie))
          return fail(run, "blocked");
        if (!run.campaignRevisit && (run.dungeonId === "mt-steel" && ((_j = run.encounter) == null ? void 0 : _j.id) !== "magnemite-assist" || run.dungeonId === "silent-chasm" && ((_k = run.encounter) == null ? void 0 : _k.id) !== "zapdos-abduction" || run.dungeonId === "mt-thunder-peak" && ((_l = run.encounter) == null ? void 0 : _l.id) !== "alakazam-intervention" || run.dungeonId === "great-canyon" && ((_m = run.encounter) == null ? void 0 : _m.id) !== "xatu-revelation" || run.dungeonId === "mt-blaze-peak" && ((_n = run.encounter) == null ? void 0 : _n.id) !== "moltres-truce" || run.dungeonId === "frosty-grotto" && ((_o = run.encounter) == null ? void 0 : _o.id) !== "articuno-truce")) {
          const encounter2 = beginRescueExitEncounter(run, options.occupiedAllies);
          if (!encounter2)
            return fail(run, "blocked");
          return { accepted: true, run: { ...run, encounter: encounter2, revision: run.revision + 1 }, events: [] };
        }
        const cleared = { ...run, status: "cleared", revision: run.revision + 1, turn: run.turn + 1 };
        return { accepted: true, run: cleared, events: [
          ...target2 && target2.id !== "xatu" ? [{ type: "rescued", value: target2.speciesId }] : [],
          { type: "cleared", value: run.floorNumber }
        ] };
      }
      const tinyChamber = rescueRules && run.dungeonId === "tiny-woods" && run.totalFloors === 4 && run.floorNumber === 3;
      const thunderChamber = rescueRules && run.dungeonId === "thunderwave-cave" && run.totalFloors === 6 && run.floorNumber === 5;
      const rescueChamber = tinyChamber || thunderChamber;
      // CUTSCENE_MT_STEEL_POSTSTORY removes both Diglett and Skarmory.
      // Keep the existing generated summit projection; no second boss or rescue.
      const steelRevisitSummit = run.campaignRevisit && run.dungeonId==="mt-steel" && run.floorNumber+1===run.totalFloors;
      const generatedFloor = thunderChamber ? { ...generateTinyWoodsRescueChamber(), dungeonId: run.dungeonId, number: 6 } : tinyChamber ? generateTinyWoodsRescueChamber() : generateRedRescueInspiredFloor(run.seed, run.floorNumber + 1, run.dungeonId);
      const baseFloor = run.campaignRevisit && generatedFloor.number === run.totalFloors ? withDungeonExitTile(generatedFloor) : generatedFloor;
      const floor = ((_p = run.redMovePilot) == null ? void 0 : _p.terrainMovementDigest) !== void 0 ? attachRedTerrain(baseFloor, run.seed, !!run.redMovePilot.waterTraversalEnabled, !!run.redMovePilot.lavaTraversalEnabled, !!run.redMovePilot.leaderWallTraversalEnabled, !!run.redMovePilot.wallCombatEnabled, !!run.redMovePilot.wallActorsEnabled) : baseFloor;
      const features = rescueChamber || steelRevisitSummit ? { groundItems: [], traps: [] } : safeDungeonFeatures(floor, run.seed, run.totalFloors,!!options.campaignTactics&&!!run.redMovePilot);
      hero = { ...hero, ...floor.spawn };
      const next2 = {
        ...run,
        ...((_q = run.redMovePilot) == null ? void 0 : _q.heroChargeEnabled) ? { redHeroCharge: null } : {},
        ...phase !== void 0 ? { redSpeedPhase: 3 } : {},
        ...run.redMovePilot ? { redWaterSportTurns: 0, ...run.redMovePilot.enemyMovesEnabled || run.redHeroConditions ? { redHeroConditions: { defenseStage: 10, paralysisTurns: 0 } } : {}, ...run.redMovePilot.enemyMovesEnabled || run.redCompanionConditions ? { redCompanionConditions: { defenseStage: 10, paralysisTurns: 0 } } : {}, redHeroOffense: { attackStage: 10, specialAttackStage: 10 }, redCompanionOffense: { attackStage: 10, specialAttackStage: 10 } } : {},
        floor,
        floorNumber: floor.number,
        hero,
        enemies: rescueChamber || steelRevisitSummit ? [] : spawnEnemies(floor, run.totalFloors, red, run.seed),
        groundItems: features.groundItems,
        traps: features.traps,
        revision: run.revision + 1,
        turn: run.turn + 1
      };
      const prepared = ((_r = next2.redMovePilot) == null ? void 0 : _r.enemyMovesEnabled) && options.redMoveCombat ? initializeRedEnemySlots(next2, options.redMoveCombat) : next2;
      const placed = companion !== void 0 ? { ...prepared, storyCompanionPosition: placeStoryCompanion(prepared, options.occupiedAllies) } : prepared;
      if(run.reserveActors){
        placed.reserveActors=[];
        for(const a of reserveActors)placed.reserveActors.push(a.member.progress.hp>0?reservePosition(placed,{...a,conditions:{}},placed.reserveActors.filter(b=>b.member.progress.hp>0)):a);
      }
      return { accepted: true, run: placed, events: [{ type: "floor-changed", value: floor.number }] };
    }
    if (action.type === "walk" || action.type === "attack" || action.type === "move") {
      if (!insideDirection(action.dx, action.dy))
        return fail(run, "invalid");
    }
    const heroSleep = redStatusBoundary(phase !== void 0 && heroActs ? redTickActorSpeed({ ...heroConditions }) : { ...heroConditions });
    const partnerSleep = redStatusBoundary(phase !== void 0 && partnerActs ? redTickActorSpeed({ ...companionConditions }) : { ...companionConditions });
    const heroParalysis = redParalysisTurn(heroSleep.state);
    const partnerParalysis = redParalysisTurn(partnerSleep.state);
    if (heroActs && heroCharge) {
      if (action.type === "move" && (!Number.isInteger(action.slot) || action.slot < 0 || action.slot >= hero.moves.length))
        return fail(run, "invalid");
      const pending2 = heroCharge;
      const interrupted = heroSleep.frozen || heroSleep.asleep || heroSleep.flinched || heroParalysis.blocksAttack || redWrapLocked(hero.individualId, heroConditions, linkedPeers());
      const valid2 = Number.isInteger(pending2.slot) && pending2.slot >= 0 && pending2.slot < hero.moves.length && (movePilot == null ? void 0 : movePilot.heroMoveIds[pending2.slot]) === pending2.moveId && redLeaderChargeSupported(pending2.moveId, !!(movePilot == null ? void 0 : movePilot.heroTerrainChargeEnabled)) && insideDirection(pending2.dx, pending2.dy);
      const terrain = redTerrainChargeMove(pending2.moveId) ? redOriginalChargeTerrain(run.floor, hero) : void 0;
      const terrainInvalid = redTerrainChargeMove(pending2.moveId) && (!terrain || !redChargeTerrainAllowed(redChargeProfile(pending2.moveId).kind, terrain));
      if (interrupted || !valid2 || terrainInvalid) {
        heroCharge = null;
        action = { type: "wait", expectedRevision: action.expectedRevision };
      } else
        action = { type: "move", slot: pending2.slot, dx: pending2.dx, dy: pending2.dy, expectedRevision: action.expectedRevision };
    }
    if (movePilot == null ? void 0 : movePilot.enemyMovesEnabled) {
      if (heroActs && heroConditions)
        heroConditions = heroParalysis.enemy;
      if (partnerActs && companionConditions)
        companionConditions = partnerParalysis.enemy;
      if(heroActs&&heroSleep.infatuationEnded)events.push({type:"status-ended",entityId:hero.individualId,status:"infatuation"});
      if(partnerActs&&partnerSleep.infatuationEnded)events.push({type:"status-ended",entityId:"story-companion",status:"infatuation"});
      if (heroActs && heroSleep.flinchEnded)
        events.push({ type: "status-ended", entityId: hero.individualId, status: "flinch" });
      if (partnerActs && partnerSleep.flinchEnded)
        events.push({ type: "status-ended", entityId: "story-companion", status: "flinch" });
      if (heroActs && heroSleep.immobilizeEnded)
        events.push({ type: "status-ended", entityId: hero.individualId, status: "immobilize" });
      if (heroActs && heroSleep.constrictionEnded)
        events.push({ type: "status-ended", entityId: hero.individualId, status: "constriction" });
      if (partnerActs && partnerSleep.immobilizeEnded)
        events.push({ type: "status-ended", entityId: "story-companion", status: "immobilize" });
      if (partnerActs && partnerSleep.constrictionEnded)
        events.push({ type: "status-ended", entityId: "story-companion", status: "constriction" });
      if (heroActs && heroSleep.clearheaded)
        events.push({ type: "status-ended", entityId: hero.individualId, status: "confusion" });
      if (partnerActs && partnerSleep.clearheaded)
        events.push({ type: "status-ended", entityId: "story-companion", status: "confusion" });
      if (heroActs && heroSleep.thawed)
        events.push({ type: "status-ended", entityId: hero.individualId, status: "freeze" });
      if (partnerActs && partnerSleep.thawed)
        events.push({ type: "status-ended", entityId: "story-companion", status: "freeze" });
      if (heroActs && heroSleep.woke)
        events.push({ type: "status-ended", entityId: hero.individualId, status: "sleep" });
      if (partnerActs && partnerSleep.woke)
        events.push({ type: "status-ended", entityId: "story-companion", status: "sleep" });
      if (heroActs && heroParalysis.ended)
        events.push({ type: "status-ended", entityId: hero.individualId, status: "paralysis" });
      if (partnerActs && partnerParalysis.ended)
        events.push({ type: "status-ended", entityId: "story-companion", status: "paralysis" });
      if (action.type === "move" && (!Number.isInteger(action.slot) || action.slot < 0 || action.slot >= hero.moves.length))
        return fail(run, "invalid");
      if (heroSleep.frozen || heroSleep.asleep || (heroSleep.flinched || heroParalysis.blocksAttack) && (action.type === "attack" || action.type === "move") || (heroSleep.constricted || heroSleep.immobilized || heroParalysis.blocksMovement) && action.type === "walk")
        action = { type: "wait", expectedRevision: action.expectedRevision };
    }
    if (movePilot && heroActs) {
      if (action.type === "move" && (!Number.isInteger(action.slot) || action.slot < 0 || action.slot >= hero.moves.length))
        return fail(run, "invalid");
      const wrapped = redWrapLocked(hero.individualId, heroConditions, linkedPeers());
      if (wrapped && (action.type === "walk" || action.type === "attack" || action.type === "move") || (heroConditions == null ? void 0 : heroConditions.ingrain) && action.type === "walk")
        action = { type: "wait", expectedRevision: action.expectedRevision };
    }
    const heroConfused = heroActs && !!(movePilot == null ? void 0 : movePilot.enemyMovesEnabled) && heroSleep.confused;
    const partnerConfused = partnerActs && !!(movePilot == null ? void 0 : movePilot.enemyMovesEnabled) && partnerSleep.confused;
    const partnerStart = partnerConfused ? redPilotRoll(run, "confusion-direction", "story-companion", 8) : void 0;
    const partnerDirection = partnerStart === void 0 ? void 0 : redDirection(partnerStart);
    const partnerSkipsAttack = partnerConfused && redConfusionSkipsAttack(redPilotRoll(run, "confusion-ai", "story-companion", 100));
    if (heroConfused && (action.type === "walk" || action.type === "attack" || action.type === "move")) {
      const start = redPilotRoll(run, "confusion-direction", hero.individualId, 8), direction2 = redDirection(start);
      const rescueTarget = dungeonRescueTarget(run), assistant = dungeonRescueAssistant(run);
      const obstacles = [...reserveActors.filter(a=>a.member.progress.hp>0), ...(_s = options.occupiedAllies) != null ? _s : [], ...companion ? [companion] : [], ...rescueTarget ? [rescueTarget] : [], ...assistant ? [assistant] : []];
      if (action.type === "walk") {
        const step = redConfusedStep(run.floor, hero, start, [...obstacles, ...enemies], leaderStep);
        action = samePoint(step, hero) ? { type: "wait", expectedRevision: action.expectedRevision } : { ...action, dx: step.x - hero.x, dy: step.y - hero.y };
      } else if (action.type === "attack") {
        const index = enemyInLine(run.floor, hero, enemies, direction2.dx, direction2.dy, 1, companion, leaderWallAttack);
        const guard = index >= 0 && isNarrativeGuardian(run, enemies[index]);
        action = index < 0 || guard || obstacles.some((p) => p.x === hero.x + direction2.dx && p.y === hero.y + direction2.dy) ? { type: "wait", expectedRevision: action.expectedRevision } : { ...action, ...direction2 };
      } else
        action = { ...action, ...direction2 };
      events.push({ type: "confused-action", entityId: hero.individualId, ...action.type === "wait" ? direction2 : { dx: action.dx, dy: action.dy } });
    }
    if (action.type === "walk") {
      if (!leaderStep(run.floor, hero, action.dx, action.dy))
        return fail(run, "blocked");
      const target2 = { x: hero.x + action.dx, y: hero.y + action.dy };
      const rescueTarget = dungeonRescueTarget(run);
      const assistant = dungeonRescueAssistant(run);
      if (rescueTarget && samePoint(rescueTarget, target2) || assistant && samePoint(assistant, target2))
        return fail(run, "blocked");
      if(reserveActors.some(a=>a.member.progress.hp>0&&samePoint(a,target2)))return fail(run,"blocked");
      if (enemies.some((enemy) => samePoint(enemy, target2)))
        return fail(run, "blocked");
      if (companion && sameCompanionTile(companion, target2)) {
        if (movement && !partnerStep(run.floor, companion, -action.dx, -action.dy))
          return fail(run, "blocked");
        if (movePilot && (partnerWrapped() || (companionConditions == null ? void 0 : companionConditions.ingrain)))
          return fail(run, "blocked");
        if ((movePilot == null ? void 0 : movePilot.enemyMovesEnabled) && (!partnerActs || partnerSleep.frozen || partnerSleep.asleep || partnerSleep.constricted || partnerSleep.immobilized || partnerConfused || partnerParalysis.blocksMovement))
          return fail(run, "blocked");
        companion = { x: hero.x, y: hero.y };
        swappedCompanion = true;
      }
      hero = { ...hero, ...target2 };
      events.push({ type: "walk", entityId: hero.individualId });
      if (liquidContext) {
        const { hp, ...conditions } = contact({ ...heroConditions, hp: hero.hp }, hero, hero.individualId, red.byDex(hero.speciesId).pmdId);
        heroConditions = conditions;
      }
      const entered = stepOnDungeonTile(hero, hero, belly, bag, groundItems, traps);
      hero = entered.hero;
      belly = redLeaderWallTile(run.floor, hero) ? Math.max(0, entered.belly - RED_LEADER_WALL_BELLY_COST) : entered.belly;
      bag = [...entered.bag];
      groundItems = [...entered.groundItems];
      traps = [...entered.traps];
      events.push(...entered.events);
    } else if (["pickup-item","drop-item","swap-item"].includes(action.type)) {
      if(!heroActs||!rescueRules)return fail(run,"blocked");
      const existing=groundItems.find(item=>samePoint(item,hero));
      if(action.type!=="pickup-item"&&(floorCell(run.floor,hero)!=="."||samePoint(hero,run.floor.stairs)||traps.some(t=>samePoint(t,hero))))return fail(run,"blocked");
      if(action.type==="drop-item"&&(groundItems.length>=128||dungeonRescueTarget(run)&&samePoint(dungeonRescueTarget(run),hero)))return fail(run,"blocked");
      const result=JSON.parse(nativeRedGroundExchange(JSON.stringify(bag),existing?.kind??"",action.type,action.kind??"",BAG_CAPACITY));
      if(!result.accepted)return fail(run,"blocked");
      bag=result.bag;
      if(existing){
        groundItems=groundItems.filter(item=>item.id!==existing.id);
        events.push({type:"item-picked",entityId:existing.id,kind:existing.kind});
      }
      if(result.ground){
        groundItems.push({id:"placed-"+run.floorNumber+"-"+run.revision,x:hero.x,y:hero.y,kind:result.ground});
      }
    } else if (action.type === "reserve-held-seed") {
      if(!movePilot||!heroActs||!starterSeeds)return fail(run,"blocked");
      const reserve=reserveActors.find(a=>a.member.id===action.role&&a.member.progress.hp>0);
      const starter=action.role==="hero"?hero.hp>0:action.role==="companion"?!!companion&&!!companionVitals&&companionVitals.hp>0:false;
      if(!reserve&&!starter)return fail(run,"invalid");
      const held=reserve?reserve.member.heldSeed??"":starterSeeds[action.role];
      const exchanged=JSON.parse(nativeRedHeldSeedExchange(JSON.stringify(bag),held,action.kind,BAG_CAPACITY));
      if(!exchanged.accepted)return fail(run,"blocked");
      bag=exchanged.bag;
      if(reserve)reserve.member={...reserve.member,heldSeed:exchanged.held};
      else starterSeeds={...starterSeeds,[action.role]:exchanged.held};
    } else if (action.type === "eat-gummi") {
      if(!iqState||!red||!movePilot||!options.redMoveCombat||!Number.isInteger(action.itemId)||action.itemId<86||action.itemId>102)return fail(run,"invalid");
      const reserve=reserveActors.find(a=>a.member.id===action.role&&a.member.progress.hp>0);
      const member=action.role==="hero"?hero:action.role==="companion"?run.companionProgress:reserve?.member;
      if(!member||(action.role==="companion"&&(!companion||!companionVitals||companionVitals.hp<=0||!adjacent(run.floor,hero,companion)))||(reserve&&!adjacent(run.floor,hero,reserve)))return fail(run,"blocked");
      const kind="gummi-"+action.itemId,entry=bag.find(e=>e.kind===kind&&e.quantity>0);
      if(!entry)return fail(run,"no-item");
      const meal=JSON.parse(nativeRedEatGummi(JSON.stringify(reserve?reserveIQ(member):iqState[action.role]),reserve?member.pmdId:red.byDex(member.speciesId).pmdId,action.itemId));
      if(reserve)reserve.member={...member,iq:meal.state.points,iqFlags:meal.state.flags};
      else iqState={...iqState,[action.role]:meal.state};
      bag=entry.quantity===1?bag.filter(e=>e.kind!==kind):bag.map(e=>e.kind===kind?{...e,quantity:e.quantity-1}:e);
      if(action.role==="hero")belly=Math.min(100,belly+meal.belly);
      events.push({type:"item-used",entityId:reserve?reserve.member.id:action.role==="hero"?hero.individualId:"story-companion",kind,amount:meal.gained});
    } else if (action.type === "use-item") {
      if (!isDungeonSupply(action.kind))
        return fail(run, "invalid");
      if (!bag.some((entry) => entry.kind === action.kind && entry.quantity > 0))
        return fail(run, "no-item");
      const effect = consumeDungeonSupply(action.kind, hero, belly, bag, heroConditions);
      if (!effect)
        return fail(run, "not-needed");
      hero = effect.hero;
      heroConditions = effect.conditions;
      belly = effect.belly;
      bag = [...effect.bag];
      events.push(effect.event);
    } else if (action.type === "move" && run.redMovePilot) {
      if (!red || !options.redMoveCombat)
        throw Error("missing-red-move-pilot-context");
      const rescueTarget = dungeonRescueTarget(run), assistant = dungeonRescueAssistant(run);
      const allies = [...reserveActors.filter(a=>a.member.progress.hp>0), ...(_t = options.occupiedAllies) != null ? _t : [], ...companion ? [companion] : [], ...rescueTarget ? [rescueTarget] : [], ...assistant ? [assistant] : []];
      const roomProtectedIds = ((_u = options.occupiedAllies) == null ? void 0 : _u.length) ? void 0 : enemies.filter((e) => e.boss || isNarrativeGuardian(run, e)).map((e) => e.id);
      const mask=heroLinkMask(movePilot),chain=JSON.parse(nativeRedLinkChain(JSON.stringify(movePilot.heroMoveIds),mask,action.slot));
      if(!chain)return fail(run,"invalid");
      const linked=chain.length>1;
      if(linked&&chain.every(i=>hero.moves[i].pp<=0))return fail(run,"no-pp");
      for(const slot of chain){
      if(linked&&(hero.hp<=0||heroConditions?.sleepTurns||heroConditions?.paralysisTurns))break;
      if(linked&&hero.moves[slot].pp<=0)continue;
      const resolved = resolveRedPilotHeroMove({ ...run, hero, enemies, ...companion !== void 0 ? { storyCompanionPosition: companion } : {}, ...companionVitals ? { storyCompanionVitals: companionVitals } : {}, ...heroCharge !== void 0 ? { redHeroCharge: heroCharge } : {}, ...heroOffense ? { redHeroOffense: heroOffense } : {}, ...heroConditions ? { redHeroConditions: heroConditions } : {}, ...companionOffense ? { redCompanionOffense: companionOffense } : {}, ...companionConditions ? { redCompanionConditions: companionConditions } : {}, ...waterSportTurns !== void 0 ? { redWaterSportTurns: waterSportTurns } : {} }, hero, enemies, slot, action.dx, action.dy, heroConfused ? [...allies, ...enemies.filter((e) => e.boss || isNarrativeGuardian(run, e))] : allies, red, options.redMoveCombat, heroConfused||linked, roomProtectedIds,linked);
      if (!resolved.accepted)
        return fail(run, resolved.reason === "no-pp" ? "no-pp" : "invalid");
      const encounter2 = dungeonEncounterDefinition(run);
      if (encounter2 && enemies.some((e) => resolved.targetIds.includes(e.id) && isNarrativeGuardian(run, e)) && (((_v = run.encounter) == null ? void 0 : _v.id) !== encounter2.id || run.encounter.step !== encounter2.totalSteps))
        return fail(run, "blocked");
      hero = resolved.hero;
      if (resolved.partnerHp !== void 0 && companionVitals) {
        if (companionVitals.hp > 0 && resolved.partnerHp === 0)
          events.push({ type: "companion-fainted", entityId: "story-companion" });
        companionVitals = { ...companionVitals, hp: resolved.partnerHp };
      }
      if (resolved.partnerConditions)
        companionConditions = { ...companionConditions, ...resolved.partnerConditions };
      if (resolved.pendingCharge !== void 0)
        heroCharge = resolved.pendingCharge;
      if (Object.keys(resolved.selfConditions).length)
        heroConditions = { ...heroConditions, ...resolved.selfConditions };
      if (resolved.speedPatches.self)
        heroConditions = { ...heroConditions, redSpeed: resolved.speedPatches.self };
      const partnerSpeed = resolved.speedPatches.allies.find((p) => p.id === "story-companion");
      if (partnerSpeed)
        companionConditions = { ...companionConditions, redSpeed: partnerSpeed.speed };
      if (resolved.selfStages.attackStage !== void 0 || resolved.selfStages.specialAttackStage !== void 0)
        heroOffense = { attackStage: (_x = (_w = resolved.selfStages.attackStage) != null ? _w : heroOffense == null ? void 0 : heroOffense.attackStage) != null ? _x : 10, specialAttackStage: (_z = (_y = resolved.selfStages.specialAttackStage) != null ? _y : heroOffense == null ? void 0 : heroOffense.specialAttackStage) != null ? _z : 10 };
      const selfDefense = redDefensiveStages(resolved.selfStages);
      if (Object.keys(selfDefense).length)
        heroConditions = { ...heroConditions, ...selfDefense };
      enemies.splice(0, enemies.length, ...resolved.enemies);
      events.push(...resolved.events);
      if (resolved.companionOffense)
        companionOffense = resolved.companionOffense;
      if (resolved.waterSportTurns !== void 0)
        waterSportTurns = resolved.waterSportTurns;
      // If every enemy is defeated on the final floor, the next member of a
      // linked move still needs the normal narrative exit gate. The current
      // pilot executes remaining ordinary moves without a target.
      }
      if(mask)movePilot={...movePilot,heroLinkMask:nativeRedPruneLinks(JSON.stringify(heroLearningState(movePilot,hero).slots),mask)};
    } else if (action.type === "attack" || action.type === "move") {
      let power = 3;
      let range2 = 1;
      if (action.type === "move") {
        if (!Number.isInteger(action.slot) || action.slot < 0 || action.slot >= hero.moves.length)
          return fail(run, "invalid");
        const skill = hero.moves[action.slot];
        if (skill.pp <= 0)
          return fail(run, "no-pp");
        if (!Number.isInteger(skill.range) || skill.range < 1 || skill.range > 10)
          return fail(run, "invalid");
        power = skill.power;
        range2 = skill.range;
      }
      const targetIndex = enemyInLine(run.floor, hero, enemies, action.dx, action.dy, range2, companion, leaderWallAttack);
      if (targetIndex < 0)
        return fail(run, "invalid");
      const target2 = enemies[targetIndex];
      const encounter2 = dungeonEncounterDefinition(run);
      if (encounter2 && isNarrativeGuardian(run, target2) && (((_A = run.encounter) == null ? void 0 : _A.id) !== encounter2.id || run.encounter.step !== encounter2.totalSteps))
        return fail(run, "blocked");
      const defense = stagedEnemyStat(target2.defense, target2.defenseStage, "defense", target2.defenseMultiplierQ8);
      const frozen = redIsFrozen(target2);
      const chargeBlocked = !redIncomingChargePolicy((_B = target2.redCharge) == null ? void 0 : _B.moveId, 0).allowed;
      const damage = frozen || chargeBlocked ? 0 : action.type === "attack" ? nativeWonderGuardRegularDamage(target2.redPmdId ?? 0, dungeonBasicDamage(stagedEnemyStat(hero.attack, heroOffense == null ? void 0 : heroOffense.attackStage, "attack", heroConditions == null ? void 0 : heroConditions.attackMultiplierQ8), defense)) : Math.max(1, power + hero.attack - Math.floor(defense / 2));
      enemies[targetIndex] = { ...target2, hp: Math.max(0, target2.hp - damage), ...red && action.type === "move" ? { redMoveHit: true } : {} };
      if (frozen || chargeBlocked)
        events.push({ type: "status-blocked", entityId: target2.id, status: chargeBlocked ? "charge" : "freeze" });
      else
        events.push({ type: "hit", entityId: target2.id, amount: damage });
      if(action.type==="attack"&&movePilot&&red&&options.redMoveCombat){
        const pmd=red.byDex(hero.speciesId).pmdId;
        const contact=redBasicContact(run,{...hero,...heroConditions,id:hero.individualId,abilityPmdId:pmd,types:options.redMoveCombat.types.byPmd(pmd),iqFlags:iqState?.hero?.flags},redContactDefender(enemies[targetIndex]),damage,events);
        hero={...hero,hp:contact.hp};
        heroConditions={...heroConditions,...contact.patch};
      }
      if (action.type === "move") {
        const usedSlot = action.slot;
        hero = {
          ...hero,
          moves: hero.moves.map((skill, index) => index === usedSlot ? { ...skill, pp: skill.pp - 1 } : skill)
        };
      }
    }
    // Attribute only a direct leader damage KO, before any allied or
    // residual turn can claim the defeat. No offer on a remote or boss kill.
    let recruitOffer=run.recruitOffer;
    if(!recruitOffer&&run.ordinaryAdmission&&["thunderwave-cave","mt-steel"].includes(run.dungeonId)&&heroActs&&hero.hp>0&&companionVitals?.hp>0&&companion){
      const killed=enemies.filter(a=>a.hp===0&&run.enemies.some(b=>b.id===a.id&&b.hp>0)&&events.some(ev=>ev.type==="hit"&&ev.entityId===a.id&&ev.amount>0));
      for(const a of killed){
        recruitOffer=ordinaryDefeatOffer(run,a,hero,reserveActors,red);
        if(recruitOffer)break;
      }
    }
    let companionProgress = run.companionProgress;
    const tacticPolicy=options.campaignTactics&&red&&companionProgress&&companionVitals?
      JSON.parse(nativeRedTacticPolicy(campaignTactic(run),companionProgress.dungeonLevel,companionVitals.hp,companionVitals.maxHp)):
      {attack:true,movement:"follow"};
    let traveledFirst=false;
    if(iqState&&iqEnabled(iqState.companion,21)&&partnerActs&&companion&&companionVitals?.hp>0&&hero.hp>0&&!swappedCompanion&&!partnerWrapped()&&!partnerConfused&&!(companionConditions?.ingrain)&&!(partnerSleep.frozen||partnerSleep.asleep||partnerSleep.constricted||partnerSleep.immobilized||partnerParalysis.blocksMovement)&&!pendingDungeonEncounter({...run,hero,enemies},observers(hero))){
      const state={...run,hero,enemies};
      const next=tacticCompanionStep(state,companion,hero,companionObstacles(state,[...(options.occupiedAllies??[]),...reserveActors.filter(a=>a.member.progress.hp>0)]),partnerStep,tacticPolicy.movement);
      traveledFirst=!samePoint(next,companion);companion=next;
    }
    if (!traveledFirst && tacticPolicy.attack && partnerActs && red && companion && companionVitals && companionVitals.hp > 0 && companionProgress && !swappedCompanion && !partnerWrapped() && !partnerSkipsAttack && hero.hp > 0 && !((movePilot == null ? void 0 : movePilot.enemyMovesEnabled) && (partnerSleep.frozen || partnerSleep.asleep || partnerSleep.flinched || partnerParalysis.blocksAttack)) && !pendingDungeonEncounter({ ...run, hero, enemies }, observers(hero))) {
      const rescueTarget = dungeonRescueTarget(run), assistant = dungeonRescueAssistant(run);
      const released = options.campaignTactics ? enemies.filter(e=>companionGuardianReleased(run,e)).map(e=>e.id) : [];
      const protectedIds = enemies.filter(e=>(e.boss||isNarrativeGuardian(run,e))&&!released.includes(e.id)).map(e=>e.id);
      const allies = [...reserveActors.filter(a=>a.member.progress.hp>0), ...(_C = options.occupiedAllies) != null ? _C : [], ...rescueTarget ? [rescueTarget] : [], ...assistant ? [assistant] : []];
      const resolved = movePilot && options.redMoveCombat ? resolveRedPilotCompanionMove({ ...run, redMovePilot:movePilot, storyCompanionVitals: companionVitals, ...heroOffense ? { redHeroOffense: heroOffense } : {}, ...heroConditions ? { redHeroConditions: heroConditions } : {}, ...companionConditions ? { redCompanionConditions: companionConditions } : {} }, hero, companion, enemies, allies, protectedIds, red, options.redMoveCombat, companionOffense, (waterSportTurns != null ? waterSportTurns : 0) > 0, partnerDirection, iqState?.companion) : void 0;
      if (resolved) {
        movePilot = resolved.pilot;
        if (Object.keys(resolved.selfConditions).length)
          companionConditions = { ...companionConditions, ...resolved.selfConditions };
        if (resolved.speedPatches.self)
          companionConditions = { ...companionConditions, redSpeed: resolved.speedPatches.self };
        const leaderSpeed = resolved.speedPatches.allies.find((p) => p.id === hero.individualId);
        if (leaderSpeed)
          heroConditions = { ...heroConditions, redSpeed: leaderSpeed.speed };
        if (resolved.selfStages.attackStage !== void 0 || resolved.selfStages.specialAttackStage !== void 0)
          companionOffense = { attackStage: (_E = (_D = resolved.selfStages.attackStage) != null ? _D : companionOffense == null ? void 0 : companionOffense.attackStage) != null ? _E : 10, specialAttackStage: (_G = (_F = resolved.selfStages.specialAttackStage) != null ? _F : companionOffense == null ? void 0 : companionOffense.specialAttackStage) != null ? _G : 10 };
        const selfDefense = redDefensiveStages(resolved.selfStages);
        if (Object.keys(selfDefense).length)
          companionConditions = { ...companionConditions, ...selfDefense };
        if (resolved.healing !== 0){
          const hp=Math.max(0,Math.min(companionVitals.maxHp,companionVitals.hp+resolved.healing));
          if(companionVitals.hp>0&&hp===0)events.push({type:"companion-fainted",entityId:"story-companion"});
          companionVitals={...companionVitals,hp};
        }
        enemies.splice(0, enemies.length, ...resolved.enemies);
        events.push(...resolved.events);
        if (resolved.heroOffense)
          heroOffense = resolved.heroOffense;
        if (resolved.waterSportTurns !== void 0)
          waterSportTurns = resolved.waterSportTurns;
      }
      if (partnerDirection && resolved)
        events.push({ type: "confused-action", entityId: "story-companion", ...partnerDirection });
      const index = resolved || partnerConfused || (iqState&&iqEnabled(iqState.companion,23)) ? -1 : chooseCompanionMelee(run.floor, companion, enemies.map((e) => protectedIds.includes(e.id) ? { ...e, hp: 0 } : e), partnerWallAttack, released, !!iqState && iqEnabled(iqState.companion,8));
      if (index >= 0) {
        const target2 = enemies[index], stats = redProgressAt(red.byDex(companionProgress.speciesId), companionProgress.dungeonLevel);
        const chargeBlocked = !redIncomingChargePolicy((_H = target2.redCharge) == null ? void 0 : _H.moveId, 0).allowed;
        const damage = redIsFrozen(target2) || chargeBlocked ? 0 : nativeWonderGuardRegularDamage(target2.redPmdId ?? 0, dungeonBasicDamage(stagedEnemyStat(stats.attack, companionOffense == null ? void 0 : companionOffense.attackStage, "attack", companionConditions == null ? void 0 : companionConditions.attackMultiplierQ8), stagedEnemyStat(target2.defense, target2.defenseStage, "defense", target2.defenseMultiplierQ8)));
        enemies[index] = { ...target2, hp: Math.max(0, target2.hp - damage) };
        events.push({ type: "companion-hit", entityId: target2.id, amount: damage });
        if(movePilot&&options.redMoveCombat){
          const pmd=red.byDex(companionProgress.speciesId).pmdId;
          const contact=redBasicContact(run,{...companion,...companionVitals,...companionConditions,id:"story-companion",abilityPmdId:pmd,types:options.redMoveCombat.types.byPmd(pmd),iqFlags:iqState?.companion?.flags},redContactDefender(enemies[index]),damage,events);
          companionVitals={...companionVitals,hp:contact.hp};
          companionConditions={...companionConditions,...contact.patch};
          if(contact.hp===0)events.push({type:"companion-fainted",entityId:"story-companion"});
        }
        if (redIsFrozen(target2) || chargeBlocked)
          events.push({ type: "status-blocked", entityId: target2.id, status: chargeBlocked ? "charge" : "freeze" });
      }
    }
    if(reserveActors.length&&red&&options.redMoveCombat&&hero.hp>0&&!pendingDungeonEncounter({...run,hero,enemies},observers(hero)))
      for(let i=0;i<reserveActors.length;i++){
        const a=reserveActors[i];
        if(redActorCanAct(a.conditions,phase))reserveActors[i]=reserveAct(run,a,hero,companion,enemies,red,options.redMoveCombat,events,reserveActors.filter((b,k)=>i!==k&&b.member.progress.hp>0));
      }
    const companionAttacked = events.some((e) => e.type === "companion-hit" || e.type === "companion-move");
    const survivors = [];
    let gained = 0;
    for (const original of enemies) {
      const active = redActorCanAct(original, phase);
      const tick = active ? redResidualTick(movePilot?redShedSkin(run,original,original.redPmdId??0,original.id,events):original) : { target: original, damage: 0, status: void 0 }, bound = active ? redConstrictionTick(tick.target) : { target: tick.target, damage: 0 }, enemy = bound.target;
      if (bound.damage)
        events.push({ type: "residual-damage", entityId: enemy.id, status: "constriction", amount: bound.damage });
      if (tick.status && tick.damage)
        events.push({ type: "residual-damage", entityId: enemy.id, status: tick.status, amount: tick.damage });
      if (enemy.hp > 0) {
        survivors.push(enemy);
        continue;
      }
      events.push({ type: "enemy-fainted", entityId: enemy.id });
      if (tick.damage > 0 || bound.damage > 0)
        continue;
      if (red) {
        if (enemy.redPmdId === void 0 || enemy.redLevel === void 0)
          throw Error("missing-red-enemy-profile");
        gained += redEnemyExperience(red.byPmd(enemy.redPmdId).expYield, enemy.redLevel, enemy.redLinkedHit ? "linked" : enemy.redMoveHit ? "move" : "basic");
      } else
        gained += 5;
    }
    if (red) {
      if (gained > 0) {
        reserveActors=reserveActors.map(a=>{
          if(a.member.progress.hp<=0)return a;
          const p=a.member.progress,next=advanceRedProgress(p,red.byPmd(a.member.pmdId),gained);
          let member={...a.member,progress:next};
          if(next.level>p.level){
            next.hp=next.maxHp;
            const context=options.redMoveCombat;
            if(context){
              const state=reserveLearning(member);
              reserveLearningValid(context,state);
              const learned=advanceRedMoveLearning({catalog:context.moves,pmdId:member.pmdId,state,fromLevel:p.level,toLevel:next.level,iq:member.iq,hasWeights:!!context.weights,allowUnsupportedExisting:true});
              member=reserveLearnedMember(member,learned.state);
              events.push(...learned.changes.map(c=>learningEvent(member.id,c)));
            }
          }
          return {...a,member};
        });
        const profile2 = red.byDex(hero.speciesId), previous = hero.dungeonLevel;
        const progress = advanceRedProgress({
          level: previous,
          experience: hero.dungeonExperience,
          hp: hero.hp,
          maxHp: hero.maxHp,
          attack: hero.attack,
          defense: hero.defense,
          specialAttack: hero.specialAttack,
          specialDefense: hero.specialDefense
        }, profile2, gained);
        hero = { ...hero, ...redActorFields(profile2, progress) };
        if (hero.dungeonLevel > previous && hero.hp > 0) hero = { ...hero, hp: hero.maxHp };
        for (let level = previous + 1; level <= hero.dungeonLevel; level++)
          events.push({ type: "level-up", value: level });
        if (companionProgress && (companionVitals == null ? void 0 : companionVitals.hp) !== 0) {
          const partnerProfile = red.byDex(companionProgress.speciesId);
          const previousPartnerLevel = companionProgress.dungeonLevel;
          companionProgress = { ...companionProgress, ...redAwardCompanion(partnerProfile, companionProgress.dungeonLevel, companionProgress.dungeonExperience, gained) };
          if (companionVitals) {
            companionVitals = growCompanionVitals(companionVitals, redProgressAt(partnerProfile, companionProgress.dungeonLevel).maxHp);
            if (companionProgress.dungeonLevel > previousPartnerLevel && companionVitals.hp > 0) companionVitals = { ...companionVitals, hp: companionVitals.maxHp, recoveryCarry: 0 };
          }
        }
      }
    } else {
      hero = { ...hero, dungeonExperience: hero.dungeonExperience + gained };
      const threshold = (hero.dungeonLevel + 1) * 10;
      if (hero.dungeonExperience >= threshold) {
        hero = { ...hero, dungeonLevel: hero.dungeonLevel + 1, maxHp: hero.maxHp + 3, hp: hero.hp > 0 ? hero.maxHp + 3 : 0, attack: hero.attack + 1 };
        events.push({ type: "level-up", value: hero.dungeonLevel });
      }
    }
    if (movePilot && red && options.redMoveCombat) {
      const learned = progressRedPilotLearning({ ...run, ...iqState?{redIQ:iqState}:{}, redMovePilot: movePilot }, hero, companionProgress, red, options.redMoveCombat);
      hero = learned.hero;
      movePilot = learned.pilot;
      events.push(...learned.events);
    }
    const triggered = pendingDungeonEncounter({ ...run, hero, enemies: survivors }, observers(hero));
    if (companion !== void 0 && hero.hp > 0 && (companionVitals == null ? void 0 : companionVitals.hp) !== 0 && !triggered) {
      const state = { ...run, hero, enemies: survivors };
      if (!companion)
        companion = placeStoryCompanion(state, [...(options.occupiedAllies??[]),...reserveActors.filter(a=>a.member.progress.hp>0)]);
      else if (partnerActs && !swappedCompanion && !companionAttacked && !traveledFirst && !partnerWrapped() && !(companionConditions == null ? void 0 : companionConditions.ingrain) && !((movePilot == null ? void 0 : movePilot.enemyMovesEnabled) && (partnerSleep.frozen || partnerSleep.asleep || partnerSleep.constricted || partnerSleep.immobilized || partnerParalysis.blocksMovement))) {
        const obstacles = companionObstacles(state, [...(options.occupiedAllies??[]),...reserveActors.filter(a=>a.member.progress.hp>0)]);
        if (partnerStart !== void 0 && partnerDirection && tacticPolicy.movement!=="stay") {
          const step = redConfusedStep(run.floor, companion, partnerStart, [...obstacles, hero], partnerStep);
          events.push({ type: "confused-action", entityId: "story-companion", ...samePoint(step, companion) ? partnerDirection : { dx: step.x - companion.x, dy: step.y - companion.y } });
          companion = step;
        } else
          companion = tacticCompanionStep(state, companion, hero, obstacles, partnerStep, tacticPolicy.movement);
      }
    }
    if (liquidContext && companion && run.storyCompanionPosition && !samePoint(companion, run.storyCompanionPosition) && companionVitals && companionProgress) {
      const { hp, ...conditions } = contact({ ...companionConditions, hp: companionVitals.hp }, companion, "story-companion", red.byDex(companionProgress.speciesId).pmdId);
      companionConditions = conditions;
    }
    const seedActive = new Set(survivors.filter((e) => redActorCanAct(e, phase)).map((e) => e.id));
    if (hero.hp > 0 && (companionVitals == null ? void 0 : companionVitals.hp) !== 0 && !triggered) {
      const rescueTarget = dungeonRescueTarget(run);
      const assistant = dungeonRescueAssistant(run);
      const occupied = [
        ...reserveActors.filter(a=>a.member.progress.hp>0),
        ...(_I = options.occupiedAllies) != null ? _I : [],
        ...rescueTarget ? [rescueTarget] : [],
        ...assistant ? [assistant] : [],
        ...companion ? [companion] : []
      ];
      const targetable = red && companion && companionProgress && companionVitals ? { ...companion, hp: companionVitals.hp, defense: redProgressAt(red.byDex(companionProgress.speciesId), companionProgress.dungeonLevel).defense } : void 0;
      const enemyPilot = (movePilot == null ? void 0 : movePilot.enemyMovesEnabled) && red && options.redMoveCombat ? {
        run: { ...run, hero, ...iqState?{redIQ:iqState}:{}, ...heroCharge !== void 0 ? { redHeroCharge: heroCharge } : {}, ...companionProgress ? { companionProgress } : {}, ...heroOffense ? { redHeroOffense: heroOffense } : {}, ...companionOffense ? { redCompanionOffense: companionOffense } : {}, ...heroConditions ? { redHeroConditions: heroConditions } : {}, ...companionConditions ? { redCompanionConditions: companionConditions } : {}, ...waterSportTurns !== void 0 ? { redWaterSportTurns: waterSportTurns } : {} },
        red,
        context: options.redMoveCombat,
        obstacles: [...(_J = options.occupiedAllies) != null ? _J : [], ...rescueTarget ? [rescueTarget] : [], ...assistant ? [assistant] : []]
      } : void 0;
      const result = enemyTurn(run.floor, hero, survivors, events, run.seed, run.turn, occupied, targetable, enemyPilot, movePilot ? { ...run, ...heroCharge !== void 0 ? { redHeroCharge: heroCharge } : {}, ...heroConditions ? { redHeroConditions: heroConditions } : {}, ...companionConditions ? { redCompanionConditions: companionConditions } : {} } : void 0, enemyStep, (enemy) => liquidContext && enemy.redPmdId !== void 0 ? contact(enemy, enemy, enemy.id, enemy.redPmdId) : enemy, enemyWallAttack,reserveActors);
      if (enemyPilot) {
        heroOffense = result.heroOffense;
        companionOffense = result.companionOffense;
        heroConditions = result.heroConditions;
        companionConditions = result.companionConditions;
        waterSportTurns = result.waterSportTurns;
      }
      hero = result.hero;
      if (companionVitals && result.companionHp !== void 0)
        companionVitals = { ...companionVitals, hp: result.companionHp };
      // Counter damage and Liquid Ooze may defeat a hostile during its own
      // action. Remove it before projecting the floor or linked effects.
      for(let i=survivors.length-1;i>=0;i--)if(survivors[i].hp<=0){
        events.push({type:"enemy-fainted",entityId:survivors[i].id});survivors.splice(i,1);
      }
    }
    if (movePilot == null ? void 0 : movePilot.enemyMovesEnabled) {
      if (heroActs) {
        const tick = redResidualTick(redShedSkin(run,{...heroConditions,hp:hero.hp},red.byDex(hero.speciesId).pmdId,hero.individualId,events)), bound = redConstrictionTick(tick.target);
        if (bound.damage)
          events.push({ type: "residual-damage", entityId: hero.individualId, status: "constriction", amount: bound.damage });
        if (heroConditions) {
          const { hp, ...condition } = bound.target;
          heroConditions = condition;
          hero = { ...hero, hp };
        }
        if (tick.status && tick.damage)
          events.push({ type: "residual-damage", entityId: hero.individualId, status: tick.status, amount: tick.damage });
      }
      if (partnerActs && companionVitals && companionVitals.hp > 0 && companionConditions) {
        const tick = redResidualTick(redShedSkin(run,{...companionConditions,hp:companionVitals.hp},red.byDex(companionProgress.speciesId).pmdId,"story-companion",events)), bound = redConstrictionTick(tick.target);
        if (bound.damage)
          events.push({ type: "residual-damage", entityId: "story-companion", status: "constriction", amount: bound.damage });
        const { hp, ...condition } = bound.target;
        companionConditions = condition;
        companionVitals = { ...companionVitals, hp };
        if (tick.status && tick.damage)
          events.push({ type: "residual-damage", entityId: "story-companion", status: tick.status, amount: tick.damage });
        if ((tick.damage || bound.damage) && hp === 0)
          events.push({ type: "companion-fainted", entityId: "story-companion" });
      }
    }
    if (movePilot && ((heroConditions == null ? void 0 : heroConditions.leechSeed) || (companionConditions == null ? void 0 : companionConditions.leechSeed) || (heroConditions == null ? void 0 : heroConditions.wrap) || (heroConditions == null ? void 0 : heroConditions.ingrain) || (companionConditions == null ? void 0 : companionConditions.wrap) || (companionConditions == null ? void 0 : companionConditions.ingrain) || survivors.some((e) => e.leechSeed || e.wrap || e.ingrain))) {
      const actors = [
        { id: hero.individualId, hp: hero.hp, maxHp: hero.maxHp, active: heroActs, state: heroConditions != null ? heroConditions : {} },
        ...companionVitals ? [{ id: "story-companion", hp: companionVitals.hp, maxHp: companionVitals.maxHp, active: partnerActs, state: companionConditions != null ? companionConditions : {} }] : [],
        ...survivors.map((e) => ({ id: e.id, hp: e.hp, maxHp: e.maxHp, active: seedActive.has(e.id), state: e }))
      ];
      const frozen = redFrozenPhase(actors);
      const linked = redSeedPhase(frozen.actors);
      const cleaned = redFrozenPhase(linked.actors.map((a) => ({ ...a, active: false })));
      events.push(...frozen.events, ...linked.events, ...cleaned.events);
      const updatedActors = cleaned.actors;
      const leader = updatedActors[0];
      hero = { ...hero, hp: leader.hp };
      const leaderPatch = redFrozenFields(leader.state);
      if (Object.keys(leaderPatch).length || leader.state.leechSeed !== void 0)
        heroConditions = { ...heroConditions, ...leaderPatch, ...leader.state.leechSeed !== void 0 ? { leechSeed: leader.state.leechSeed } : {} };
      const partner = updatedActors.find((a) => a.id === "story-companion");
      if (companionVitals && partner) {
        if (companionVitals.hp > 0 && partner.hp === 0)
          events.push({ type: "companion-fainted", entityId: "story-companion" });
        companionVitals = { ...companionVitals, hp: partner.hp };
        const partnerPatch = redFrozenFields(partner.state);
        if (Object.keys(partnerPatch).length || partner.state.leechSeed !== void 0)
          companionConditions = { ...companionConditions, ...partnerPatch, ...partner.state.leechSeed !== void 0 ? { leechSeed: partner.state.leechSeed } : {} };
      }
      for (let i = survivors.length - 1; i >= 0; i--) {
        const enemy = survivors[i], updated = updatedActors.find((a) => a.id === enemy.id);
        if (updated.hp === 0) {
          survivors.splice(i, 1);
          events.push({ type: "enemy-fainted", entityId: enemy.id });
        } else
          survivors[i] = { ...enemy, hp: updated.hp, ...redFrozenFields(updated.state), ...updated.state.leechSeed !== void 0 ? { leechSeed: updated.state.leechSeed } : {} };
      }
    }
    let hungerCarry=iqState?(run.redHungerQuarterCarry??0):0;
    if(!Number.isInteger(hungerCarry)||hungerCarry<0||hungerCarry>3)throw Error("invalid-red-hunger-carry");
    const hungerCost=heroActs?(iqState?nativeRedIQHunger(iqEnabled(iqState.hero,16)):4):0;
    const hungerTenths=Math.floor((hungerCarry+hungerCost)/4);
    hungerCarry=(hungerCarry+hungerCost)%4;
    let remainingTenths = rescueRules ? Math.max(0, Math.round(belly * 10) - hungerTenths) : 0;
    belly = rescueRules ? Math.ceil(remainingTenths / 10) : Math.max(0, belly - (heroActs ? 1 : 0));
    let recoveryCarry = heroActs ? 0 : (_K = run.recoveryCarry) != null ? _K : 0;
    if (heroActs && rescueRules && remainingTenths > 0 && hero.hp > 0 && hero.hp < hero.maxHp && !redIsPoisoned(heroConditions)) {
      const recovery = ((_L = run.recoveryCarry) != null ? _L : 0) + hero.maxHp;
      const healed = Math.min(hero.maxHp - hero.hp, Math.floor(recovery / 200));
      hero = { ...hero, hp: hero.hp + healed };
      recoveryCarry = hero.hp === hero.maxHp ? 0 : recovery % 200;
    }
    if (heroActs && belly === 0 && hero.hp > 0) {
      hero = { ...hero, hp: Math.max(0, hero.hp - 1) };
      events.push({ type: "starved", entityId: hero.individualId, amount: 1 });
    }
    if (partnerActs && companionVitals && rescueRules && hero.hp > 0 && !redIsPoisoned(companionConditions))
      companionVitals = healCompanionTurn(companionVitals);
    if (rescueRules && hero.hp === 0 && (!iqState||iqEnabled(iqState.hero,22))) {
      const revived=starterSeeds?JSON.parse(nativeRedHeldSeedRevive(JSON.stringify(bag),starterSeeds.hero,true)):null;
      const revivedBag=starterSeeds?(revived.accepted?revived.bag:null):spendReviverSeed(bag);
      if (revivedBag) {
        bag = revivedBag;
        if(starterSeeds)starterSeeds={...starterSeeds,hero:revived.held};
        hero = { ...hero, hp: hero.maxHp };
        heroConditions = {};
        heroCharge = null;
        belly = 100;
        remainingTenths = 1000;
        hungerCarry=0;
        recoveryCarry = 0;
        events.push({ type: "item-used", entityId: hero.individualId, kind: "reviver-seed", amount: hero.maxHp });
      }
    }
    if (rescueRules && companionVitals && companionVitals.hp === 0 && (!iqState||iqEnabled(iqState.companion,22))) {
      const revived=starterSeeds?JSON.parse(nativeRedHeldSeedRevive(JSON.stringify(bag),starterSeeds.companion,true)):null;
      const revivedBag=starterSeeds?(revived.accepted?revived.bag:null):spendReviverSeed(bag);
      if (revivedBag) {
        bag = revivedBag;
        if(starterSeeds)starterSeeds={...starterSeeds,companion:revived.held};
        companionVitals = { ...companionVitals, hp: companionVitals.maxHp, recoveryCarry: 0 };
        companionConditions = {};
        for (let i = events.length - 1; i >= 0; i--) if (events[i].type === "companion-fainted") events.splice(i, 1);
        events.push({ type: "item-used", entityId: "story-companion", kind: "reviver-seed", amount: companionVitals.maxHp });
      }
    }
    if(starterSeeds?.companion&&companion&&companionVitals?.hp===0){
      const point=[companion,...directions.map(d=>({x:companion.x+d.x,y:companion.y+d.y}))].find(q=>run.floor.rows[q.y]?.[q.x]==="."&&!groundItems.some(item=>samePoint(item,q)));
      if(point)groundItems.push({...point,id:"held-story-companion-"+run.turn,kind:starterSeeds.companion});
      starterSeeds={...starterSeeds,companion:""};
    }
    reserveActors=reserveActors.map(a=>{
      const p=a.member.progress;
      let hp=p.hp,conditions=a.conditions,member=a.member;
      if(hp>0){
        const tick=redResidualTick(movePilot&&redActorCanAct(conditions,phase)?redShedSkin(run,{...conditions,hp},member.pmdId,member.id,events):{...conditions,hp}),bound=redConstrictionTick(tick.target);
        ({hp,...conditions}=bound.target);
      }
      if(hp===0&&rescueRules&&run.reserveActors?.some(old=>old.member.id===member.id&&old.member.progress.hp>0)){
        const revived=JSON.parse(nativeRedHeldSeedRevive(JSON.stringify(bag),member.heldSeed??"",iqEnabled(reserveIQ(member),22)));
        if(revived.accepted){
          bag=revived.bag;hp=p.maxHp;conditions={};member={...member,heldSeed:revived.held};
          events.push({type:"item-used",entityId:member.id,kind:"reviver-seed",amount:hp});
        }else if(member.heldSeed){
          // Native nonleader drops its held item on defeat. Use the existing
          // floor occupancy model; adjacent free tile fallback is a projection.
          const point=[{x:a.x,y:a.y},...directions.map(d=>({x:a.x+d.x,y:a.y+d.y}))].find(q=>run.floor.rows[q.y]?.[q.x]==="."&&!groundItems.some(item=>samePoint(item,q)));
          if(point)groundItems.push({...point,id:"held-"+member.id+"-"+run.turn,kind:member.heldSeed});
          member={...member,heldSeed:""};
        }
      }
      return {...a,conditions,member:{...member,progress:{...p,hp}}};
    });
    const status = hero.hp === 0 || (companionVitals == null ? void 0 : companionVitals.hp) === 0 ? "fainted" : "active";
    if (status === "fainted")
      events.push({ type: "fainted", value: run.turn + (heroActs ? 1 : 0) });
    const next = {
      ...run,
      ...run.reserveActors||reserveActors.length?{reserveActors:reserveActors.filter(a=>!a.temporary||a.member.progress.hp>0)}:{},
      ...recruitOffer&&status==="active"?{recruitOffer}:{},
      ...movePilot ? { redMovePilot: movePilot } : {},
      ...iqState ? { redIQ: iqState,redHungerQuarterCarry:hungerCarry } : {},
      ...starterSeeds?{redHeldSeeds:starterSeeds}:{},
      ...heroCharge !== void 0 ? { redHeroCharge: status === "active" ? heroCharge : null } : {},
      hero,
      belly,
      bag,
      groundItems,
      traps,
      enemies: survivors,
      status,
      ...companionProgress ? { companionProgress } : {},
      ...companionOffense ? { redCompanionOffense: companionOffense } : {},
      ...heroOffense ? { redHeroOffense: heroOffense } : {},
      ...heroConditions ? { redHeroConditions: heroConditions } : {},
      ...companionConditions ? { redCompanionConditions: companionConditions } : {},
      ...waterSportTurns !== void 0 ? { redWaterSportTurns: Math.max(0, waterSportTurns - (heroActs ? 1 : 0)) } : {},
      ...companion !== void 0 ? { storyCompanionPosition: companion } : {},
      ...companionVitals ? { storyCompanionVitals: companionVitals } : {},
      ...rescueRules ? { bellyDebtTenths: belly * 10 - remainingTenths, recoveryCarry } : {},
      turn: run.turn + (heroActs ? 1 : 0),
      revision: run.revision + (heroActs ? 1 : 0)
    };
    const encounter = triggered != null ? triggered : pendingDungeonEncounter(next, observers(hero));
    return { accepted: true, run: encounter && status === "active" ? { ...next, encounter } : next, events };
  }

  // expeditions/engine/client-projection.js
  var key3 = (point) => point.x + ":" + point.y;
  function hasSeenWall(x, y, visible) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((dx !== 0 || dy !== 0) && visible.has(x + dx + ":" + (y + dy)))
          return true;
      }
    }
    return false;
  }
  function projectDungeonClientView(run, encounterObservers) {
    var _a, _b, _c, _d, _e;
    const visible = new Set(visibleDungeonCells(run.floor, run.hero).map(key3));
    const actorVisible = (p) => visible.has(key3(p)) || redWallActorTile(run.floor, p) && canSeeDungeonPosition(run.floor, run.hero, p);
    const rescueTarget = dungeonRescueTarget(run);
    const encounter = projectDungeonEncounter(run, encounterObservers);
    const assistant = dungeonRescueAssistant(run);
    const captive = dungeonRescueCaptive(run);
    const visitors = dungeonRescueVisitors(run).filter((actor) => visible.has(key3(actor)));
    const secondary2 = new Map(((_a = run.redMovePilot) == null ? void 0 : _a.terrainMovementDigest) !== void 0 ? (_c = (_b = run.floor.redSecondaryTerrain) == null ? void 0 : _b.cells.map((c) => [key3(c), c.kind === "water" ? "w" : "l"])) != null ? _c : [] : []);
    const rows = [];
    for (let y = 0; y < run.floor.height; y++) {
      let row = "";
      for (let x = 0; x < run.floor.width; x++) {
        const point = { x, y };
        const cell = floorCell(run.floor, point);
        const disclosed = visible.has(key3(point)) || cell === "#" && hasSeenWall(x, y, visible);
        row += disclosed ? cell === "#" ? (_d = secondary2.get(key3(point))) != null ? _d : cell : cell : "?";
      }
      rows.push(row);
    }
    return {
      version: 1,
      ...run.redMovePilot ? {originalMovesEnabled:true} : {},
      ...((_e = run.redMovePilot) == null ? void 0 : _e.wallActorsEnabled) ? { wallActorsEnabled: true } : {},
      runId: run.runId,
      dungeonId: run.dungeonId,
      status: run.status,
      floorNumber: run.floorNumber,
      totalFloors: run.totalFloors,
      turn: run.turn,
      revision: run.revision,
      belly: run.belly,
      bagCapacity:BAG_CAPACITY,
      hero: { ...run.hero, moves: run.hero.moves.map((move) => ({ ...move })) },
      ...run.companionProgress ? { teamProgress: [{ role: "companion", ...run.companionProgress, ...run.storyCompanionVitals ? { hp: run.storyCompanionVitals.hp, maxHp: run.storyCompanionVitals.maxHp } : {} }] } : {},
      ...run.storyCompanionPosition !== void 0 ? { companionPosition: run.storyCompanionPosition && actorVisible(run.storyCompanionPosition) ? { ...run.storyCompanionPosition } : null } : {},
      floor: { width: run.floor.width, height: run.floor.height, rows },
      ...run.reserveActors?{reserveActors:run.reserveActors.map(a=>({id:a.member.id,name:a.member.name,speciesId:a.dexId??81,dungeonLevel:a.member.progress.level,dungeonExperience:a.member.progress.experience,hp:a.member.progress.hp,maxHp:a.member.progress.maxHp,...a.member.heldSeed?{heldSeed:a.member.heldSeed}:{},position:a.member.progress.hp>0&&actorVisible(a)?{x:a.x,y:a.y}:null,moves:a.member.moves.map(s=>({moveId:s.moveId,pp:s.pp,maxPp:s.maxPp}))}))}:{},
      ...run.recruitOffer?{recruitOffer:{id:run.recruitOffer.offer.member.id,name:run.recruitOffer.offer.member.name,speciesId:run.recruitOffer.dexId}}:{},
      visibleEnemies: run.enemies.filter((enemy) => actorVisible(enemy)).map((enemy) => ({
        id: enemy.id,
        x: enemy.x,
        y: enemy.y,
        hp: enemy.hp,
        maxHp: enemy.maxHp,
        attack: enemy.attack,
        defense: enemy.defense,
        ...enemy.speciesId ? { speciesId: enemy.speciesId } : {},
        ...enemy.boss ? { boss: true } : {}
      })),
      visibleItems: run.groundItems.filter((item) => visible.has(key3(item))).map((item) => ({ ...item })),
      ...rescueTarget && visible.has(key3(rescueTarget)) ? { rescueTarget } : {},
      ...encounter ? { encounter } : {},
      ...assistant && visible.has(key3(assistant)) ? { rescueAssistant: assistant } : {},
      ...captive && visible.has(key3(captive)) ? { rescueCaptive: captive } : {},
      ...visitors.length ? { rescueVisitors: visitors } : {},
      bag: run.bag.map((item) => ({ ...item }))
    };
  }

  // identity/campaign-expedition.js
  function beginCampaignExpedition(save, seed = randomInt2(0, 2147483647), runId = randomUUID2(), existing) {
    const red = existing ? existing.redProgression ? requireRedCatalog(existing.redProgression) : void 0 : configuredRedCatalog();
    return prepareCampaignCombat(withStoryCompanion({ ...beginSkyDungeon({ runId, seed, stageId: "tiny-woods", pokemon: { individualId: save.id, speciesId: save.hero } }, red), totalFloors: 4 }, save.partner));
  }
  function beginThunderwaveExpedition(save, previous, seed = randomInt2(0, 2147483647), runId = randomUUID2()) {
    if (previous.dungeonId !== "tiny-woods" || previous.status !== "cleared" || previous.hero.individualId !== save.id || previous.hero.speciesId !== save.hero)
      throw Error("invalid-campaign-predecessor");
    const prior = withStoryCompanion(previous, save.partner);
    const next = beginSkyDungeon({ runId, seed, stageId: "thunderwave-cave", pokemon: { individualId: save.id, speciesId: save.hero } }, prior.redProgression ? requireRedCatalog(prior.redProgression) : void 0);
    return prepareCampaignCombat(ensureStoryCompanionCombat({ ...next, totalFloors: 6, hero: { ...prior.hero, x: next.hero.x, y: next.hero.y, hp: prior.hero.maxHp, moves: prior.hero.moves.map((move) => ({ ...move, pp: move.maxPp })) }, bag: prior.bag, ...prior.companionProgress ? { companionProgress: prior.companionProgress } : {} }, next.redProgression ? requireRedCatalog(next.redProgression) : void 0), prior);
  }
  function beginMtSteelExpedition(save, previous, seed = randomInt2(0, 2147483647), runId = randomUUID2()) {
    if (!previous || previous.hero.individualId !== save.id || previous.hero.speciesId !== save.hero ||
        !(previous.dungeonId === "thunderwave-cave" && previous.status === "cleared" ||
          previous.dungeonId === "mt-steel" && ["fainted","abandoned"].includes(previous.status)))
      throw Error("invalid-mt-steel-predecessor");
    const prior = withStoryCompanion(previous, save.partner);
    const red = prior.redProgression ? requireRedCatalog(prior.redProgression) : void 0;
    const next = beginSkyDungeon({runId,seed,stageId:"mt-steel",pokemon:{individualId:save.id,speciesId:save.hero}},red);
    return prepareCampaignCombat(ensureStoryCompanionCombat({...next,hero:{...prior.hero,x:next.hero.x,y:next.hero.y,hp:prior.hero.maxHp,moves:prior.hero.moves.map(move=>({...move,pp:move.maxPp}))},bag:prior.bag,...prior.companionProgress?{companionProgress:prior.companionProgress}:{}},red), prior);
  }
  // The first production combat profile deliberately enables only the recovered
  // ordinary move/AI pilot. Later speed, charge, terrain and weather gates stay off.
  let campaignCombatCache;
  function campaignCombatContext(run, admission = false) {
    if (!run.redProgression || !admission && !run.redMovePilot) return void 0;
    const env = process.env;
    const complete = env.MONDRIA_PMD_MOVES_JSON && env.MONDRIA_PMD_COMBAT_TYPES_JSON && env.MONDRIA_PMD_COMBAT_WEIGHTS_JSON;
    if (!complete) {
      if (run.redMovePilot) throw Error("missing-red-move-pilot-context");
      return void 0;
    }
    if (!campaignCombatCache) {
      const d = JSON.parse(nativeRedCombatDigests());
      const moveRows = new Map(), learnRows = new Map(), typeRows = new Map();
      const lookup = (cache, id, load) => {
        if (!cache.has(id)) cache.set(id, JSON.parse(load(id)));
        return cache.get(id);
      };
      campaignCombatCache = {
        moves: { digest: d.moves, move: id => lookup(moveRows,id,nativeRedMove), learnset: id => lookup(learnRows,id,nativeRedLearnset) },
        types: { digest: d.types, speciesDigest: d.species, byPmd: id => lookup(typeRows,id,nativeRedTypes) },
        weights: { digest: d.weights, speciesDigest: d.species, byPmd: id => nativeRedWeight(id) },
        enemyMovesEnabled: true
      };
    }
    return campaignCombatCache;
  }
  function prepareCampaignCombat(run, previous) {
    run=carryStarterHeldSeeds(carryCampaignIQ(carryCampaignTactic(run,previous),previous),previous);
    const context = campaignCombatContext(previous && previous.redMovePilot ? previous : run, true);
    if (!context) return run;
    const red = requireRedCatalog(run.redProgression);
    if (run.turn !== 0 || run.revision !== 0 || run.floorNumber !== 1 || run.status !== "active") throw Error("red-combat-admission-required");
    if (previous && previous.redMovePilot) {
      verify(previous, red, context);
      const pilot = previous.redMovePilot;
      const slots = pilot.companionLearning?.slots.map(s => ({...s,pp:s.maxPp}));
      const carried = {...run, redMovePilot:{...pilot,...slots?{companionLearning:{...pilot.companionLearning,slots}}:{}},
        hero:{...run.hero,moves:previous.hero.moves.map(m=>({...m,pp:m.maxPp}))}};
      verify(carried,red,context);
      return initializeRedEnemySlots(carried,context);
    }
    const id = red.byDex(run.hero.speciesId).pmdId;
    // A fresh level-five protagonist uses the original first four learned moves.
    // An existing progression-only save is upgraded only on entry to a new run;
    // its level and XP remain untouched. Later learned moves follow the recovered
    // queue policy rather than overwriting slots.
    const slots = JSON.parse(nativeRedInitialMoves(id));
    const initialized = {...run,hero:{...run.hero,moves:slots.map(s=>displayMove(context,s.moveId,s.pp,s.maxPp))},
      redMovePilot:{moveDigest:context.moves.digest,typeDigest:context.types.digest,weightDigest:context.weights.digest,
        heroMoveIds:slots.map(s=>s.moveId),heroLearning:{pending:[],deferred:[]},enemyMovesEnabled:true}};
    verify(initialized,red,context);
    const base = {...initialized,hero:{...initialized.hero,dungeonLevel:5}};
    const learned = progressRedPilotLearning(base,initialized.hero,initialized.companionProgress,red,context);
    return initializeRedEnemySlots({...initialized,hero:learned.hero,redMovePilot:learned.pilot},context);
  }
  // Learning is an authenticated revision-changing menu decision, not a
  // dungeon turn. The source queue policy is deterministic Mondria adaptation.
  function companionDisabledMoves(learning) {
    const disabled=learning.disabledMoveIds??[];
    if(!Array.isArray(disabled)||disabled.length>4||new Set(disabled).size!==disabled.length||disabled.some(id=>!learning.slots.some(s=>s.moveId===id)))throw Error("invalid-red-ai-disabled");
    return disabled;
  }
  function campaignLearningState(run, role) {
    const pilot=run.redMovePilot;
    if(!pilot)return;
    if(role==="hero")return {actor:run.hero,state:heroLearningState(pilot,run.hero)};
    const member=run.companionProgress, learning=pilot.companionLearning;
    if(role==="companion"&&member&&learning&&learning.speciesId===member.speciesId)
      return {actor:member,state:{slots:learning.slots,pending:learning.pending,deferred:learning.deferred}};
  }
  function campaignLearningView(run,context) {
    if(!context||!run.redMovePilot)return;
    const rows=[];
    for(const role of ["hero","companion"]){
      const entry=campaignLearningState(run,role);
      if(!entry)continue;
      const {state}=entry;
      validateRedLearning(context.moves,state,true);
      const id=state.pending[0];
      const disabled=role==="companion"?companionDisabledMoves(run.redMovePilot.companionLearning):[];
      rows.push({role,...role==="companion"?{linkMask:aiLinkMask(run.redMovePilot.companionLearning)}:{},slots:state.slots.map(s=>({...displayMove(context,s.moveId,s.pp,s.maxPp),moveId:s.moveId,...role==="companion"?{enabled:!disabled.includes(s.moveId)}:{}})),
        pendingCount:state.pending.length,deferredCount:state.deferred.length,
        ...(id!==void 0&&redCanEquip(context.moves,id,true)?{offer:{moveId:id,...displayMove(context,id,context.moves.move(id).basePP,context.moves.move(id).basePP)}}:{})});
    }
    for(const a of run.reserveActors??[]){
      if(a.member.progress.hp<=0)continue;
      const state=reserveLearning(a.member);
      reserveLearningValid(context,state);
      const id=state.pending[0],disabled=companionDisabledMoves(state);
      const label=s=>({moveId:s.moveId,name:LABELS[s.moveId]??context.moves.move(s.moveId).symbol??("Move "+s.moveId),pp:s.pp,maxPp:s.maxPp});
      rows.push({role:a.member.id,slots:state.slots.map(s=>({...label(s),enabled:!disabled.includes(s.moveId)})),
        pendingCount:state.pending.length,deferredCount:state.deferred.length,
        ...(id!==void 0&&redCanEquip(context.moves,id,!!context.weights)?{offer:label(makeSlot(context.moves,id))}:{})});
    }
    return rows;
  }
  function decideCampaignLearning(run,action,context) {
    if(action.expectedRevision!==run.revision)return fail(run,"stale");
    if(run.status!=="active"||pendingDungeonEncounter(run)||!context)return fail(run,"blocked");
    const reserve=(run.reserveActors??[]).find(a=>a.member.id===action.role&&a.member.progress.hp>0);
    if(reserve){
      const member=reserve.member,state=reserveLearning(member);
      if(!Number.isInteger(action.moveId)||!Number.isInteger(action.replaceSlot)||state.pending[0]!==action.moveId||!redCanEquip(context.moves,action.moveId,!!context.weights))return fail(run,"invalid");
      reserveLearningValid(context,state);
      const decision=JSON.parse(nativeRedDecideLearning(member.pmdId,member.progress.level,JSON.stringify(state),action.moveId,action.replaceSlot,member.iq));
      if(!decision.accepted)return fail(run,"invalid");
      const next=reserveLearnedMember(member,decision.state);
      return {accepted:true,run:{...run,revision:run.revision+1,reserveActors:run.reserveActors.map(a=>a===reserve?{...a,member:next}:a)},events:[learningEvent(member.id,{moveId:action.moveId,outcome:action.replaceSlot<0?"declined":"replaced"})]};
    }
    const entry=campaignLearningState(run,action.role);
    if(!entry||!Number.isInteger(action.moveId)||!Number.isInteger(action.replaceSlot)||
      entry.state.pending[0]!==action.moveId||!redCanEquip(context.moves,action.moveId,true))return fail(run,"invalid");
    validateRedLearning(context.moves,entry.state,true);
    const red=requireRedCatalog(run.redProgression),id=red.byDex(entry.actor.speciesId).pmdId;
    const decision=JSON.parse(nativeRedDecideLearning(id,entry.actor.dungeonLevel,JSON.stringify(entry.state),action.moveId,action.replaceSlot,campaignIQ(run,action.role).points));
    if(!decision.accepted)return fail(run,"invalid");
    const state=decision.state,pilot=run.redMovePilot;
    const updated=action.role==="hero"?applyHeroLearning(run.hero,pilot,state,context):
      {hero:run.hero,pilot:{...pilot,companionLearning:{speciesId:entry.actor.speciesId,...state,...pilot.companionLearning.linkMask!==undefined?{linkMask:retainedAILinks(pilot.companionLearning,state.slots)}:{},disabledMoveIds:companionDisabledMoves(pilot.companionLearning).filter(id=>state.slots.some(s=>s.moveId===id))}}};
    return {accepted:true,run:{...run,hero:updated.hero,redMovePilot:updated.pilot,revision:run.revision+1},
      events:[{type:"move-learning",role:action.role,moveId:action.moveId,outcome:action.replaceSlot<0?"declined":"replaced"}]};
  }
  function setCampaignCompanionMove(run,action,context) {
    if(action.expectedRevision!==run.revision)return fail(run,"stale");
    if(run.status!=="active"||pendingDungeonEncounter(run)||!context)return fail(run,"blocked");
    const learning=run.redMovePilot?.companionLearning;
    if(!learning||typeof action.enabled!=="boolean"||!Number.isInteger(action.moveId))return fail(run,"invalid");
    validateRedLearning(context.moves,learning,true);
    const slot=learning.slots.findIndex(s=>s.moveId===action.moveId);
    if(slot<0)return fail(run,"invalid");
    const group=aiLinkedSlots(learning.slots,aiLinkMask(learning),slot).map(i=>learning.slots[i].moveId);
    let disabled=companionDisabledMoves(learning);
    let changed=false;
    for(const id of group){const result=JSON.parse(nativeRedSetAIEnabled(JSON.stringify(learning.slots),JSON.stringify(disabled),id,action.enabled));if(result.accepted){disabled=result.disabled;changed=true;}}
    if(!changed)return fail(run,"invalid");
    const next={...run,revision:run.revision+1,redMovePilot:{...run.redMovePilot,companionLearning:{...learning,disabledMoveIds:disabled}}};
    return {accepted:true,run:next,events:[{type:"companion-move-enabled",moveId:action.moveId,enabled:action.enabled}]};
  }
  function setReserveMoveEnabled(run,action,context){
    if(action.expectedRevision!==run.revision)return fail(run,"stale");
    if(run.status!=="active"||pendingDungeonEncounter(run)||!context)return fail(run,"blocked");
    const reserve=(run.reserveActors??[]).find(a=>a.member.id===action.role&&a.member.progress.hp>0);
    if(!reserve||typeof action.enabled!=="boolean"||!Number.isInteger(action.moveId))return fail(run,"invalid");
    const state=reserveLearning(reserve.member);
    reserveLearningValid(context,state);
    const result=JSON.parse(nativeRedSetAIEnabled(JSON.stringify(state.slots),JSON.stringify(state.disabledMoveIds),action.moveId,action.enabled));
    if(!result.accepted)return fail(run,"invalid");
    return {accepted:true,run:{...run,revision:run.revision+1,reserveActors:run.reserveActors.map(a=>a===reserve?{...a,member:{...a.member,disabledMoveIds:result.disabled}}:a)},events:[]};
  }
  function setCampaignTactic(run,action) {
    if(action.expectedRevision!==run.revision)return fail(run,"stale");
    if(run.status!=="active"||pendingDungeonEncounter(run)||!run.redProgression||!run.companionProgress||!run.storyCompanionVitals)return fail(run,"blocked");
    if(!Number.isInteger(action.tacticId)||!nativeRedTacticAllowed(action.tacticId,run.companionProgress.dungeonLevel)||action.tacticId===campaignTactic(run))
      return fail(run,"invalid");
    return {accepted:true,run:{...run,redCompanionTactic:action.tacticId,revision:run.revision+1},events:[]};
  }
  function setReserveTactic(run,action){
    if(action.expectedRevision!==run.revision)return fail(run,"stale");
    if(run.status!=="active"||pendingDungeonEncounter(run)||!run.redMovePilot)return fail(run,"blocked");
    const reserve=(run.reserveActors??[]).find(a=>a.member.id===action.role&&a.member.progress.hp>0);
    if(!reserve||!Number.isInteger(action.tacticId)||!nativeRedTacticAllowed(action.tacticId,reserve.member.progress.level)||(reserve.member.tactic??0)===action.tacticId)return fail(run,"invalid");
    return {accepted:true,run:{...run,revision:run.revision+1,reserveActors:run.reserveActors.map(a=>a===reserve?{...a,member:{...a.member,tactic:action.tacticId}}:a)},events:[]};
  }
  function setCampaignIQ(run,action) {
    if(action.expectedRevision!==run.revision)return fail(run,"stale");
    if(run.status!=="active"||pendingDungeonEncounter(run)||!run.redProgression||!run.companionProgress)return fail(run,"blocked");
    if(typeof action.enabled!=="boolean"||!Number.isInteger(action.skillId))return fail(run,"invalid");
    const reserve=(run.reserveActors??[]).find(a=>a.member.id===action.role&&a.member.progress.hp>0);
    if(!reserve&&!["hero","companion"].includes(action.role))return fail(run,"invalid");
    const state=reserve?reserveIQ(reserve.member):campaignIQ(run,action.role),decision=JSON.parse(nativeRedIQSet(JSON.stringify(state),action.skillId,action.enabled));
    if(!decision.accepted)return fail(run,"invalid");
    if(reserve)return {accepted:true,run:{...run,reserveActors:run.reserveActors.map(a=>a===reserve?{...a,member:{...a.member,iq:decision.state.points,iqFlags:decision.state.flags}}:a),revision:run.revision+1},events:[]};
    return {accepted:true,run:{...run,redIQ:{hero:campaignIQ(run,"hero"),companion:campaignIQ(run,"companion"),[action.role]:decision.state},revision:run.revision+1},events:[]};
  }
  function campaignIQView(run){
    if(!run.redProgression||!run.companionProgress)return;
    const base=["hero","companion"].map(role=>{
      const state=campaignIQ(run,role);
      const choices=JSON.parse(nativeRedIQChoices(JSON.stringify(state))).map(c=>({...c,integrated:nativeRedIQIntegrated(role,c.id)}));
      return {role,points:state.points,skills:choices};
    });
    return [...base,...(run.reserveActors??[]).filter(a=>a.member.progress.hp>0).map(a=>{
      const state=reserveIQ(a.member),choices=JSON.parse(nativeRedIQChoices(JSON.stringify(state))).map(c=>({...c,integrated:[5,11,17,18,21,22,23].includes(c.id)}));
      return {role:a.member.id,points:state.points,skills:choices};
    })];
  }
  function campaignExpeditionView(run) {
    const view=projectDungeonClientView(run);
    const learning=campaignLearningView(run,campaignCombatContext(run));
    const tactics=run.redProgression&&run.companionProgress&&run.storyCompanionVitals?
      {selected:campaignTactic(run),available:JSON.parse(nativeRedTactics(run.companionProgress.dungeonLevel))}:void 0;
    const iq=campaignIQView(run);
    const reserveTactics=(run.reserveActors??[]).filter(a=>a.member.progress.hp>0).map(a=>({role:a.member.id,selected:a.member.tactic??0,available:JSON.parse(nativeRedTactics(a.member.progress.level))}));
    return {...view,...run.redMovePilot?{starterHeldSeeds:starterHeldSeeds(run),heroLinkMask:heroLinkMask(run.redMovePilot)}:{},...learning?{moveLearning:learning}:{},...tactics?{companionTactics:tactics}:{},...reserveTactics.length?{reserveTactics}:{},...iq?{teamIQ:iq}:{}};
  }
  function ordinaryDefeatOffer(run,enemy,hero,actors,red){
    if(!red||enemy.boss||!run.ordinaryAdmission.species.includes(enemy.redPmdId)||enemy.redLevel===undefined||!Array.isArray(enemy.redMoves))return null;
    const profile=red.byPmd(enemy.redPmdId);
    if(profile.dexId!==enemy.speciesId)return null;
    const active=actors.filter(a=>a.member.progress.hp>0);
    // Dead permanent residents retain their slot in this transitional pilot.
    if(actors.length>=2)return null;
    const sizes=[red.byDex(hero.speciesId).bodySize,red.byDex(run.companionProgress.speciesId).bodySize,...active.map(a=>red.byPmd(a.member.pmdId).bodySize)];
    const temporaryInArea=active.filter(a=>a.temporary&&red.byPmd(a.member.pmdId).friendArea===profile.friendArea).length;
    const adjacent=Math.max(Math.abs(enemy.x-hero.x),Math.abs(enemy.y-hero.y))===1;
    if(!adjacent||!canSeeDungeonPosition(run.floor,enemy,hero)||!isWalkable(run.floor,enemy))return null;
    const progress=redProgressAt(profile,enemy.redLevel);
    // Original join snapshot retains the level, experience, moves and base
    // stats of the defeated entity. Enemy move support is still a subset.
    const offer=JSON.parse(nativeRedOrdinaryOffer(JSON.stringify({
      admission:run.ordinaryAdmission,
      member:{pmdId:enemy.redPmdId,progress:{...progress,hp:progress.maxHp},moves:enemy.redMoves.map(m=>({...m,pp:m.maxPp}))},
      eligibility:{dungeonEnabled:true,storyEnabled:true,leaderKO:true,adjacent,visibleToTarget:true,cutsceneComplete:true,bodySizes:sizes,occupiedRosterSlots:sizes.length,occupiedEntitySlots:sizes.length},
      temporaryInArea,leaderLevel:hero.dungeonLevel,roll:redPilotRoll(run,"ordinary-recruit",enemy.id,1000)
    })));
    return offer?{offer,dexId:profile.dexId,x:enemy.x,y:enemy.y}:null;
  }
  function decideOrdinaryRecruit(run,turn){
    if(!run.recruitOffer||run.status!=="active"||run.revision!==turn.expectedRevision)return fail(run,"stale");
    const pending=run.recruitOffer;
    const member=JSON.parse(nativeRedAcceptOrdinary(JSON.stringify({admission:run.ordinaryAdmission,offer:pending.offer}),turn.accept,turn.nickname));
    const next={...run,revision:run.revision+1};delete next.recruitOffer;
    if(member){
      const actors=(run.reserveActors??[]).slice();
      if(actors.length>=2)return fail(run,"blocked");
      const occupied=[run.hero,...run.storyCompanionPosition?[run.storyCompanionPosition]:[],...actors.filter(a=>a.member.progress.hp>0),...run.enemies.filter(e=>e.hp>0)];
      let actor={member,dexId:pending.dexId,temporary:true,x:pending.x,y:pending.y,conditions:{}};
      if(occupied.some(p=>samePoint(p,actor))||!isWalkable(run.floor,actor)){
        try{actor=reservePosition(run,actor,actors.filter(a=>a.member.progress.hp>0));}catch{return fail(run,"blocked");}
      }
      actors.push(actor);next.reserveActors=actors;
    }
    return {accepted:true,run:next,events:[{type:member?"recruit-joined":"recruit-declined",entityId:pending.offer.member.id}]};
  }
  function applyCampaignExpedition(run, command) {
    const requestId = command.requestId;
    const context = campaignCombatContext(run);
    if (run.redMovePilot) requireRedMovePilot(run,requireRedCatalog(run.redProgression),context);
    if (command.action === "state")
      return { run, event: { version: 1, kind: "session", requestId, view: campaignExpeditionView(run) } };
    if (command.action === "abandon") {
      if (run.status !== "active" || run.revision !== command.expectedRevision)
        return { run, event: { version: 1, kind: "error", requestId, code: "STALE" } };
      const next = { ...run, status: "abandoned", revision: run.revision + 1 };
      return { run: next, event: { version: 1, kind: "abandon", requestId, status: "abandoned", revision: next.revision } };
    }
    const result = command.turn.type==="recruit-choice" ? decideOrdinaryRecruit(run,command.turn) : run.recruitOffer ? fail(run,"blocked") : command.turn.type==="iq-skill" ? setCampaignIQ(run,command.turn) : command.turn.type==="companion-tactic" ? setCampaignTactic(run,command.turn) : command.turn.type==="reserve-tactic" ? setReserveTactic(run,command.turn) : command.turn.type==="learn-move" ? decideCampaignLearning(run,command.turn,context) : command.turn.type==="companion-move-enabled" ? setCampaignCompanionMove(run,command.turn,context) : command.turn.type==="reserve-move-enabled" ? setReserveMoveEnabled(run,command.turn,context) : shareStoryExperience(run, stepSkyDungeon(run, command.turn, { campaignTactics:true, rescueTeamRules: true, ...run.redProgression ? { redCatalog: requireRedCatalog(run.redProgression) } : {}, ...context ? {redMoveCombat:context} : {} }));
    return { run: result.run, event: {
      version: 1,
      kind: "turn",
      requestId,
      accepted: result.accepted,
      closed: result.run.status !== "active",
      view: campaignExpeditionView(result.run),
      events: result.accepted ? result.events : [],
      ...!result.accepted ? { reason: result.reason } : {}
    } };
  }
  function campaignRevisitStages(main, first, firstStoryDone, caveStoryDone) {
    const stages = [];
    if (firstStoryDone && (main.dungeonId === "tiny-woods" && main.status === "cleared" || (first == null ? void 0 : first.dungeonId) === "tiny-woods" && first.status === "cleared"))
      stages.push("tiny-woods");
    if (caveStoryDone && main.dungeonId === "thunderwave-cave" && main.status === "cleared")
      stages.push("thunderwave-cave");
    if (main.status === "cleared" && (main.dungeonId === "tiny-woods" && !firstStoryDone || main.dungeonId === "thunderwave-cave" && !caveStoryDone))
      return [];
    return stages;
  }
  function beginCampaignRevisit(save, main, stage, seed = randomInt2(0, 2147483647), runId = randomUUID2()) {
    if (main.hero.individualId !== save.id || main.hero.speciesId !== save.hero || !["tiny-woods", "thunderwave-cave", "mt-steel"].includes(stage))
      throw Error("invalid-revisit-identity");
    const prior = withStoryCompanion(main, save.partner);
    const next = beginSkyDungeon({ runId, seed, stageId: stage, pokemon: { individualId: save.id, speciesId: save.hero } }, prior.redProgression ? requireRedCatalog(prior.redProgression) : void 0);
    const prepared = ensureStoryCompanionCombat({ ...next, campaignRevisit: true, totalFloors: stage === "tiny-woods" ? 4 : stage === "thunderwave-cave" ? 6 : 9, hero: { ...prior.hero, x: next.hero.x, y: next.hero.y, hp: prior.hero.maxHp, moves: prior.hero.moves.map((move) => ({ ...move, pp: move.maxPp })) }, bag: prior.bag, ...prior.companionProgress ? { companionProgress: prior.companionProgress } : {} }, next.redProgression ? requireRedCatalog(next.redProgression) : void 0);
    const ready=prior.redMovePilot ? prepareCampaignCombat(prepared,prior) : carryCampaignIQ(carryCampaignTactic(prepared,prior),prior);
    if(save.ordinaryAdmission&&ready.redMovePilot&&["thunderwave-cave","mt-steel"].includes(stage))ready.ordinaryAdmission=save.ordinaryAdmission;
    if(save.departureMember){
      if(!ready.redMovePilot||!ready.storyCompanionPosition||![81,19,29,100,286,264,336,337,21,288,329,368,74,261,332,402,127].includes(save.departureMember.pmdId))throw Error("reserve-combat-profile-required");
      const m=save.departureMember;
      ready.reserveActors=[reservePosition(ready,{dexId:requireRedCatalog(ready.redProgression).byPmd(m.pmdId).dexId,member:{...m,progress:{...m.progress,hp:m.progress.maxHp},moves:m.moves.map(s=>({...s,pp:s.maxPp}))},conditions:{}})];
    }
    return ready;
  }
  function finishCampaignRevisit(main, revisit) {
    var _a;
    if (main.redProgression !== revisit.redProgression || revisit.status !== "cleared" || main.hero.individualId !== revisit.hero.individualId || main.hero.speciesId !== revisit.hero.speciesId || revisit.hero.dungeonExperience < main.hero.dungeonExperience)
      throw Error("invalid-revisit-result");
    const { hero } = revisit;
    if (!!main.redMovePilot !== !!revisit.redMovePilot) throw Error("invalid-revisit-combat-profile");
    const vitals = revisit.storyCompanionVitals;
    const merged = vitals ? growCompanionVitals((_a = main.storyCompanionVitals) != null ? _a : { hp: vitals.maxHp, maxHp: vitals.maxHp }, vitals.maxHp) : main.storyCompanionVitals;
    return { ...main, ...revisit.redHeldSeeds?{redHeldSeeds:starterHeldSeeds(revisit)}:{}, ...revisit.redIQ?{redIQ:revisit.redIQ}:{}, ...revisit.redCompanionTactic!==void 0?{redCompanionTactic:revisit.redCompanionTactic}:{}, ...merged ? { storyCompanionVitals: merged } : {}, revision: main.revision + 1, hero: { ...hero, x: main.hero.x, y: main.hero.y, hp: Math.min(hero.maxHp, main.hero.hp + Math.max(0, hero.maxHp - main.hero.maxHp)), moves: revisit.redMovePilot ? hero.moves.map(move=>({...move,pp:move.maxPp})) : main.hero.moves }, ...revisit.redMovePilot ? {redMovePilot:{...revisit.redMovePilot,companionLearning:revisit.redMovePilot.companionLearning ? {...revisit.redMovePilot.companionLearning,slots:revisit.redMovePilot.companionLearning.slots.map(s=>({...s,pp:s.maxPp}))} : void 0}} : {}, bag: revisit.bag, ...revisit.companionProgress ? { companionProgress: revisit.companionProgress } : {} };
  }
  function normalizeCampaignRevisit(run) {
    const floor = run.floorNumber === run.totalFloors ? withDungeonExitTile(run.floor) : run.floor;
    return ensureStoryCompanionCombat(run.campaignRevisit && floor === run.floor ? run : { ...run, campaignRevisit: true, floor }, run.redProgression ? requireRedCatalog(run.redProgression) : void 0);
  }

  return __toCommonJS(stdin_exports);
})();
