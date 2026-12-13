import { dungeonRescueAssistant, dungeonRescueCaptive, dungeonRescueVisitors, projectDungeonEncounter } from "./narrative-encounter.js";
import { floorCell } from "./layout.js";
import { visibleDungeonCells,canSeeDungeonPosition } from "./vision.js";
import {redWallActorTile} from "./red-terrain-persistence.js";
import { dungeonRescueTarget } from "./rescue-objectives.js";
import type { DungeonPoint, DungeonRun } from "./types.js";
import type { DungeonClientView } from "../../../../shared/dungeon-client-view.js";
export type { DungeonClientView, DungeonClientEnemy } from "../../../../shared/dungeon-client-view.js";

const key = (point: DungeonPoint): string => point.x + ":" + point.y;

function hasSeenWall(x: number, y: number, visible: ReadonlySet<string>): boolean {
  // Walls can be shown only if bordering something the player can actually see.
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((dx !== 0 || dy !== 0) && visible.has((x + dx) + ":" + (y + dy))) return true;
    }
  }
  return false;
}

/** A new view is derived after each accepted turn. No global mutable FOV cache. */
export function projectDungeonClientView(run: DungeonRun,
  encounterObservers?: readonly DungeonPoint[]): DungeonClientView {
  const visible = new Set(visibleDungeonCells(run.floor, run.hero).map(key));
  const actorVisible=(p:DungeonPoint)=>visible.has(key(p))||(redWallActorTile(run.floor,p)&&canSeeDungeonPosition(run.floor,run.hero,p));
  const rescueTarget = dungeonRescueTarget(run);
  const encounter = projectDungeonEncounter(run, encounterObservers);
  const assistant = dungeonRescueAssistant(run);
  const captive = dungeonRescueCaptive(run);
  const visitors = dungeonRescueVisitors(run).filter(actor => visible.has(key(actor)));
  // Only the already disclosed wall boundary may reveal a liquid. The
  // persisted overlay and all hidden coordinates stay server-side.
  const secondary = new Map(run.redMovePilot?.terrainMovementDigest !== undefined
    ? run.floor.redSecondaryTerrain?.cells.map(c => [key(c), c.kind === "water" ? "w" : "l"] as const) ?? [] : []);
  const rows: string[] = [];
  for (let y = 0; y < run.floor.height; y++) {
    let row = "";
    for (let x = 0; x < run.floor.width; x++) {
      const point = { x, y };
      const cell = floorCell(run.floor, point);
      const disclosed = visible.has(key(point)) || (cell === "#" && hasSeenWall(x, y, visible));
      row += disclosed ? (cell === "#" ? secondary.get(key(point)) ?? cell : cell) : "?";
    }
    rows.push(row);
  }
  return {
    version: 1,
    ...(run.redMovePilot?.wallActorsEnabled?{wallActorsEnabled:true as const}:{}),
    runId: run.runId,
    dungeonId: run.dungeonId,
    status: run.status,
    floorNumber: run.floorNumber,
    totalFloors: run.totalFloors,
    turn: run.turn,
    revision: run.revision,
    belly: run.belly,
    hero: { ...run.hero, moves: run.hero.moves.map(move => ({ ...move })) },
    ...(run.companionProgress?{teamProgress:[{role:"companion" as const,...run.companionProgress,...(run.storyCompanionVitals?{hp:run.storyCompanionVitals.hp,maxHp:run.storyCompanionVitals.maxHp}:{})}]}:{}),
    ...(run.storyCompanionPosition!==undefined?{companionPosition:run.storyCompanionPosition&&actorVisible(run.storyCompanionPosition)?{...run.storyCompanionPosition}:null}:{}),
    floor: { width: run.floor.width, height: run.floor.height, rows },
    visibleEnemies: run.enemies.filter(enemy => actorVisible(enemy))
      .map(enemy => ({
        id: enemy.id, x: enemy.x, y: enemy.y,
        hp: enemy.hp, maxHp: enemy.maxHp,
        attack: enemy.attack, defense: enemy.defense,
        ...(enemy.speciesId ? { speciesId: enemy.speciesId } : {}),
        ...(enemy.boss ? { boss: true } : {}),
      })),
    visibleItems: run.groundItems.filter(item => visible.has(key(item)))
      .map(item => ({ ...item })),
    ...(rescueTarget && visible.has(key(rescueTarget))
      ? { rescueTarget } : {}),
    ...(encounter ? { encounter } : {}),
    ...(assistant && visible.has(key(assistant)) ? { rescueAssistant: assistant } : {}),
    ...(captive && visible.has(key(captive)) ? { rescueCaptive: captive } : {}),
    ...(visitors.length ? { rescueVisitors: visitors } : {}),
    bag: run.bag.map(item => ({ ...item })),
  };
}
