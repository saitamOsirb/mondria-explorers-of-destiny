/** Engine-independent persisted dungeon snapshot validator.
 * Callers inject their own stage catalog and identity check; invalid snapshots are rejected
 * before either backend advances its deterministic dungeon engine.
 */
import { dungeonBossEncounter } from "./dungeon-boss-encounters.js";
import { dungeonRescueTile } from "./dungeon-rescue-placement.js";

export interface DungeonSnapshotRow {
  readonly run_id: string;
  readonly pokemon_individual_id: string;
  readonly revision: number;
  readonly run_json: unknown;
  readonly status: string;
}
export interface DungeonRestoreOptions {
  readonly floorWidth: number;
  readonly floorHeight: number;
  readonly skyDungeonId: string;
  readonly stageFloors: (dungeonId: string) => number | undefined;
  readonly validIndividualId: (value: unknown) => boolean;
}
function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}
function integerIn(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) &&
    value >= min && value <= max;
}

/** Corrupt or mismatched snapshots never enter the deterministic reducer. */
export function restoreDungeonRun<T>(row: DungeonSnapshotRow, options: DungeonRestoreOptions): T {
  const data = record(row.run_json);
  const floor = record(data?.floor);
  const hero = record(data?.hero);
  const width = options.floorWidth, height = options.floorHeight;
  /** Avoid iterating malformed or unbounded persisted geometry during reconnect. */
  function insideFloor(value: unknown): boolean {
    const point = record(value);
    return point !== null &&
      integerIn(point.x, 0, width - 1) &&
      integerIn(point.y, 0, height - 1);
  }
  
  function validSnapshotArray(
    value: unknown, limit: number, validate: (entry: Record<string, unknown>) => boolean,
  ): boolean {
    return Array.isArray(value) && value.length <= limit &&
      value.every(entry => {
        const data = record(entry);
        return data !== null && validate(data);
      });
  }

  function validAssistant(scene: Record<string, unknown>): boolean {
    const group = scene.id === "alakazam-intervention";
    const actor = record(scene.actor), exit = record(floor?.stairs), spawn = record(floor?.spawn);
    if (!data || !floor || !hero || (!group && !actor) || !exit || !spawn ||
        !insideFloor(exit) || !insideFloor(spawn) || !Array.isArray(floor.rows)) return false;
    const hasCaptive = Object.hasOwn(scene, "captive");
    const captive = hasCaptive ? record(scene.captive) : null;
    if (Object.keys(scene).length !== (hasCaptive ? 4 : 3) ||
        (group && (hasCaptive || !Array.isArray(scene.actors) || scene.actors.length !== 3)) ||
        (hasCaptive && (scene.id !== "zapdos-abduction" || !captive))) return false;
    const guardianTruce = scene.id === "moltres-truce" || scene.id === "articuno-truce";
    const target = guardianTruce ? exit : dungeonRescueTile({rows:floor.rows as string[],
      stairs:{x:exit.x as number,y:exit.y as number},
      spawn:{x:spawn.x as number,y:spawn.y as number}});
    if (!target) return false;
    // Both actors depart at step three. Their old tiles can then be reused.
    const departed = (group || scene.id === "zapdos-abduction" || guardianTruce) && scene.step === 3;
    const validTile = (point: Record<string, unknown>): boolean => {
      if (Object.keys(point).length !== 2 || !insideFloor(point) ||
          !Array.isArray(floor.rows) ||
          typeof floor.rows[point.y as number] !== "string" ||
          floor.rows[point.y as number]?.[point.x as number] !== "." ||
          Math.max(Math.abs((point.x as number)-(exit.x as number)),
            Math.abs((point.y as number)-(exit.y as number))) > (group || guardianTruce ? 4 : 2)) return false;
      const same = (value: unknown): boolean => {
        const p = record(value);
        return p !== null && p.x === point.x && p.y === point.y;
      };
      if (same(spawn) || same(exit) || same(target) || (!departed && same(hero))) return false;
      for (const list of [data.enemies, data.groundItems, data.traps])
        if (!Array.isArray(list) || (!departed && list.some(same))) return false;
      return true;
    };
    if (group) {
      const points = (scene.actors as unknown[]).map(record);
      if (!points.every(p => p !== null && validTile(p)) ||
          new Set(points.map(p => p!.x + ":" + p!.y)).size !== 3) return false;
    } else if (!actor || !validTile(actor) || (captive &&
        (!validTile(captive) || (actor.x === captive.x && actor.y === captive.y)))) return false;
    return Array.isArray(data.enemies) && !data.enemies.some(value => {
      const enemy = record(value);
      return enemy?.boss === true && typeof enemy.hp === "number" && enemy.hp > 0;
    });
  }

  function validEncounter(scene: Record<string, unknown>): boolean {
    if (!data || !integerIn(scene.step, 0, 3)) return false;
    if (scene.id === "magnemite-assist")
      return data.dungeonId === "mt-steel" && data.floorNumber === 9 &&
        data.totalFloors === 9 && validAssistant(scene);
    if (scene.id === "zapdos-abduction")
      return data.dungeonId === "silent-chasm" && data.floorNumber === 9 &&
        data.totalFloors === 9 && validAssistant(scene);
    if (scene.id === "alakazam-intervention")
      return data.dungeonId === "mt-thunder-peak" && data.floorNumber === 3 &&
        data.totalFloors === 3 && validAssistant(scene);
    if (scene.id === "moltres-truce")
      return data.dungeonId === "mt-blaze-peak" && data.floorNumber === 3 &&
        data.totalFloors === 3 && validAssistant(scene);
    if (scene.id === "articuno-truce")
      return data.dungeonId === "frosty-grotto" && data.floorNumber === 5 &&
        data.totalFloors === 5 && validAssistant(scene);
    if (scene.id === "xatu-revelation") {
      const exit = record(floor?.stairs), spawn = record(floor?.spawn);
      if (data.dungeonId !== "great-canyon" || data.floorNumber !== 12 ||
          data.totalFloors !== 12 || Object.keys(scene).length !== 2 ||
          !floor || !exit || !spawn || !insideFloor(exit) || !insideFloor(spawn) ||
          !Array.isArray(floor.rows)) return false;
      return dungeonRescueTile({ rows: floor.rows as string[],
        stairs: { x: exit.x as number, y: exit.y as number },
        spawn: { x: spawn.x as number, y: spawn.y as number } }) !== null;
    }
    const definition = dungeonBossEncounter(String(data.dungeonId),
      Number(data.floorNumber), Number(data.totalFloors));
    if (!definition || scene.id !== definition.id || Object.keys(scene).length !== 2) return false;
    return scene.step === definition.totalSteps || (Array.isArray(data.enemies) &&
      data.enemies.some(value => {
        const enemy = record(value);
        return enemy?.boss === true && definition.speciesIds.some(id => id === enemy.speciesId) &&
          typeof enemy.hp === "number" && enemy.hp > 0;
      }));
  }

  const stageFloors = typeof data?.dungeonId === "string"
    ? options.stageFloors(data.dungeonId) : undefined;
  const encounter = record(data?.encounter);
  const rows = floor?.rows;
  const validRows = Array.isArray(rows) &&
    rows.length === height &&
    rows.every(line => typeof line === "string" &&
      line.length === width && /^[#.>]+$/.test(line));
  const pilot=record(data?.redMovePilot);
  const overlay=record(floor?.redSecondaryTerrain);
  const terrainDigest=pilot?.terrainMovementDigest;
  const terrainCells=overlay?.cells;
  const waterGate=pilot?.waterTraversalEnabled;
  const lavaGate=pilot?.lavaTraversalEnabled;
  const wallGate=pilot?.leaderWallTraversalEnabled;
  const wallCombatGate=pilot?.wallCombatEnabled;
  const wallActorsGate=pilot?.wallActorsEnabled;
  const validWaterGate=(waterGate===undefined||waterGate===true)&&overlay?.waterTraversal===waterGate&&
    (lavaGate===undefined||(lavaGate===true&&waterGate===true&&pilot?.enemyMovesEnabled===true))&&overlay?.lavaTraversal===lavaGate&&
    (wallGate===undefined||(wallGate===true&&lavaGate===true))&&overlay?.leaderWallTraversal===wallGate&&
    (wallCombatGate===undefined||(wallCombatGate===true&&wallGate===true))&&overlay?.wallCombat===wallCombatGate&&
    (wallActorsGate===undefined||(wallActorsGate===true&&wallCombatGate===true))&&overlay?.wallActors===wallActorsGate;
  const enemyChargeGate=pilot?.enemyChargeEnabled;
  const validEnemyChargeGate=enemyChargeGate===undefined||(enemyChargeGate===true&&pilot?.enemyMovesEnabled===true&&pilot?.heroChargeEnabled===true&&integerIn(data?.redSpeedPhase,0,23));
  const terrainChargeGate=pilot?.heroTerrainChargeEnabled;
  const companionChargeGate=pilot?.companionChargeEnabled;
  const validWeatherGate=pilot?.weatherEnabled===undefined||(pilot.weatherEnabled===true&&companionChargeGate===true);
  const weatherClock=record(data?.redWeatherClock),clockGate=pilot?.weatherClockEnabled;
  const validWeatherClock=clockGate===undefined?data?.redWeatherClock===undefined:clockGate===true&&pilot?.weatherEnabled===true&&weatherClock?.version===1&&integerIn(weatherClock.damageCounter,0,9)&&Array.isArray(weatherClock.timers)&&weatherClock.timers.length===8&&weatherClock.timers.every(n=>integerIn(n,0,20));
  const companionCharge=record(data?.redCompanionCharge);
  const learning=record(pilot?.companionLearning);
  const companionSlots=Array.isArray(learning?.slots)?learning.slots:[];
  const companionProgress=record(data?.companionProgress),companionVitals=record(data?.storyCompanionVitals);
  const validCompanionCharge=(companionChargeGate===undefined||(companionChargeGate===true&&enemyChargeGate===true))&&
    (data?.redCompanionCharge===undefined||(companionChargeGate===true&&(data.redCompanionCharge===null||
      !!companionCharge&&!!companionProgress&&!!companionVitals&&integerIn(companionVitals.hp,1,10000)&&insideFloor(data.storyCompanionPosition)&&learning?.speciesId===companionProgress.speciesId&&
      integerIn(companionCharge.slot,0,3)&&[60,75,100,151,348,153,205,...(terrainChargeGate===true?[8,156]:[])].includes(companionCharge.moveId as number)&&
      integerIn(companionCharge.dx,-1,1)&&integerIn(companionCharge.dy,-1,1)&&!(companionCharge.dx===0&&companionCharge.dy===0)&&
      record(companionSlots[companionCharge.slot as number])?.moveId===companionCharge.moveId)));
  const pendingCharge=record(data?.redHeroCharge);
  const validTerrainCharge=(terrainChargeGate===undefined||(terrainChargeGate===true&&pilot?.heroChargeEnabled===true&&pilot?.heroRoomEnabled===true&&pilot?.heroNatureEnabled===true&&lavaGate===true))&&
    (!(pendingCharge?.moveId===8||pendingCharge?.moveId===156)||terrainChargeGate===true);
  const validTerrain=terrainDigest===undefined?floor?.redSecondaryTerrain===undefined&&waterGate===undefined&&lavaGate===undefined&&wallGate===undefined&&wallCombatGate===undefined&&wallActorsGate===undefined:
    typeof terrainDigest==="string"&&terrainDigest.length>0&&terrainDigest.length<=128&&overlay?.version===1&&validWaterGate&&validRows&&
    validSnapshotArray(terrainCells,width*height,cell=>insideFloor(cell)&&
      (cell.x as number)>0&&(cell.x as number)<width-1&&(cell.y as number)>0&&(cell.y as number)<height-1&&
      (cell.kind==="water"||cell.kind==="lava")&&(rows as string[])[cell.y as number]?.[cell.x as number]==="#")&&
    new Set((terrainCells as {x:number;y:number}[]).map(c=>c.x+":"+c.y)).size===(terrainCells as unknown[]).length;
  const validRooms = validSnapshotArray(floor?.rooms, 32, room =>
    insideFloor(room) &&
    integerIn(room.id, 0, 1000) &&
    integerIn(room.width, 1, width) &&
    integerIn(room.height, 1, height) &&
    (room.x as number) + (room.width as number) <= width &&
    (room.y as number) + (room.height as number) <= height);
  const validMoves = validSnapshotArray(hero?.moves, 4, move =>
    typeof move.name === "string" && move.name.length > 0 &&
    move.name.length <= 80 && integerIn(move.power, 0, 999) &&
    integerIn(move.range, 1, 10) && integerIn(move.maxPp, 1, 99) &&
    integerIn(move.pp, 0, move.maxPp as number));
  if (!data || !floor || !hero ||
      data.runId !== row.run_id || !options.validIndividualId(data.runId) ||
      data.revision !== row.revision || !integerIn(data.revision, 0, 2_000_000_000) ||
      data.status !== row.status ||
      !["active", "cleared", "fainted", "abandoned"].includes(data.status as string) ||
      (data.dungeonId !== options.skyDungeonId && stageFloors === undefined) ||
      floor.dungeonId !== data.dungeonId ||
      (stageFloors !== undefined && data.totalFloors !== stageFloors) ||
      (typeof data.seed !== "number" || !Number.isSafeInteger(data.seed)) ||
      data.floorNumber !== floor.number ||
      !integerIn(data.floorNumber, 1, 100) ||
      !integerIn(data.totalFloors, data.floorNumber as number, 100) ||
      !integerIn(data.turn, 0, 2_000_000_000) ||
      !integerIn(data.belly, 0, 100) ||
      floor.width !== width || floor.height !== height ||
      !validRows || !validTerrain || !validTerrainCharge || !validEnemyChargeGate || !validCompanionCharge || !validWeatherGate || !validWeatherClock || !validRooms || !insideFloor(floor.spawn) ||
      !insideFloor(floor.stairs) || !insideFloor(hero) ||
      hero.individualId !== row.pokemon_individual_id ||
      !options.validIndividualId(hero.individualId) ||
      !integerIn(hero.speciesId, 1, 2000) ||
      !integerIn(hero.hp, 0, 10000) || !integerIn(hero.maxHp, 1, 10000) ||
      (hero.hp as number) > (hero.maxHp as number) ||
      !integerIn(hero.attack, 1, 10000) ||
      !integerIn(hero.defense, 0, 10000) ||
      !integerIn(hero.dungeonLevel, 0, 100) ||
      !integerIn(hero.dungeonExperience, 0, 2_000_000_000) ||
      !validMoves ||
      (data.encounter !== undefined && (!encounter || !validEncounter(encounter))) ||
      !validSnapshotArray(data.enemies, 64, enemy => {
        const memory = record(enemy.lastSeen);
        const charge=record(enemy.redCharge);
        const slots=Array.isArray(enemy.redMoves)?enemy.redMoves:[];
        const validCharge=enemy.redCharge===undefined||(enemyChargeGate===true&&(enemy.redCharge===null||!!charge&&!enemy.boss&&integerIn(charge.slot,0,3)&&[60,75,100,151,348,153,205,...(terrainChargeGate===true?[8,156]:[])].includes(charge.moveId as number)&&integerIn(charge.dx,-1,1)&&integerIn(charge.dy,-1,1)&&!(charge.dx===0&&charge.dy===0)&&record(slots[charge.slot as number])?.moveId===charge.moveId));
        return validCharge && insideFloor(enemy) && typeof enemy.id === "string" &&
          enemy.id.length <= 80 &&
          integerIn(enemy.hp, 0, 10000) && integerIn(enemy.maxHp, 1, 10000) &&
          integerIn(enemy.attack, 1, 10000) &&
          integerIn(enemy.defense, 0, 10000) &&
          (enemy.speciesId === undefined || integerIn(enemy.speciesId, 1, 2000)) &&
          (enemy.boss === undefined || typeof enemy.boss === "boolean") &&
          (enemy.lastSeen == null ||
            (memory !== null && insideFloor(memory) &&
              integerIn(memory.turn, 0, data.turn as number)));
      }) ||
      !validSnapshotArray(data.groundItems, 64, item =>
        insideFloor(item) && typeof item.id === "string" &&
        item.id.length <= 80 &&
        ["ration", "healing-herb", "pp-tonic"].includes(item.kind as string)) ||
      !validSnapshotArray(data.traps, 64, trap =>
        insideFloor(trap) && typeof trap.id === "string" &&
        trap.id.length <= 80 &&
        ["spikes", "empty-belly"].includes(trap.kind as string)) ||
      !validSnapshotArray(data.bag, 64, item =>
        ["ration", "healing-herb", "pp-tonic"].includes(item.kind as string) &&
        integerIn(item.quantity, 1, 999))) {
    throw new Error("invalid-dungeon-run-snapshot");
  }
  return row.run_json as T;
}

