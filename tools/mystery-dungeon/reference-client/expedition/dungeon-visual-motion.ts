/**
 * Presentation-only dungeon walking. Grid coordinates, collisions and turn
 * resolution remain authoritative and are never interpolated.
 */
import { dungeonMapCamera, type DungeonMapCamera, type DungeonMapPoint,
  type DungeonMapScene } from "./dungeon-map-art.js";

export const DUNGEON_WALK_MS = 240;

export interface DungeonWalkLeg {
  readonly from: DungeonMapPoint;
  readonly to: DungeonMapPoint;
  readonly startedAt: number;
}

/** Create the next displayed step from the previous visible pose, not from a
 * potentially stale grid square. Never animate a teleport or floor change. */
export function dungeonNextWalkLeg(
  previous: DungeonMapPoint, next: DungeonMapPoint,
  active: DungeonWalkLeg | null, now: number,
  durationMs = DUNGEON_WALK_MS,
): DungeonWalkLeg | null {
  const dx = next.x - previous.x, dy = next.y - previous.y;
  if (dx === 0 && dy === 0)
    return active && now - active.startedAt < durationMs ? active : null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 1 || !Number.isFinite(now))
    return null;
  const from = active ? dungeonWalkPosition(active.from, active.to,
    now - active.startedAt, durationMs) : { x: previous.x, y: previous.y };
  return { from, to: { x: next.x, y: next.y }, startedAt: now };
}

/** Render-only displacement from the authoritative coordinate. */
export function dungeonWalkOffset(
  leg: DungeonWalkLeg | null, target: DungeonMapPoint, now: number,
): DungeonMapPoint | null {
  if (!leg || now - leg.startedAt >= DUNGEON_WALK_MS) return null;
  const position = dungeonWalkPosition(leg.from, leg.to, now - leg.startedAt);
  return { x: position.x - target.x, y: position.y - target.y };
}

/** Smooth a completed logical step for display, including consecutive steps. */
export function dungeonWalkPosition(
  from: DungeonMapPoint, to: DungeonMapPoint, elapsedMs: number,
  durationMs = DUNGEON_WALK_MS,
): DungeonMapPoint {
  const t = Number.isFinite(elapsedMs) && Number.isFinite(durationMs) && durationMs > 0 ?
    Math.max(0, Math.min(1, elapsedMs / durationMs)) : 1;
  return { x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t };
}

/** Match camera pan to visual movement without changing the logical camera. */
export function dungeonWalkView(
  scene: Pick<DungeonMapScene, "width" | "height" | "hero">,
  camera: DungeonMapCamera,
  visualHero: DungeonMapPoint,
  compact: boolean,
): Pick<DungeonMapScene, "heroVisualOffset" | "cameraVisualOffset"> {
  const visualCamera = dungeonMapCamera({
    width: scene.width, height: scene.height, hero: visualHero,
  }, compact);
  return {
    heroVisualOffset: {
      x: visualHero.x - scene.hero.x,
      y: visualHero.y - scene.hero.y,
    },
    cameraVisualOffset: {
      x: camera.x - visualCamera.x,
      y: camera.y - visualCamera.y,
    },
  };
}
