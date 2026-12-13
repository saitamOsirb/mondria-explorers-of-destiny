/** Server-authoritative collision adapter for imported PMDO ground maps.
 * No client-supplied map, location or Lua program is executed here. */
export interface PmdoGroundTerrain {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly tileSize: 8;
  readonly tags: readonly number[];
}
export interface PmdoGroundSpawn { readonly x: number; readonly y: number }
export type PmdoStep = 'n' | 's' | 'e' | 'w';

const DELTA: Readonly<Record<PmdoStep, readonly [number, number]>> = {
  n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0],
};

export function verifyPmdoGroundTerrain(terrain: PmdoGroundTerrain): void {
  if (!/^[\w-]+$/.test(terrain?.id ?? '') || terrain.tileSize !== 8 ||
      !Number.isSafeInteger(terrain.width) || !Number.isSafeInteger(terrain.height) ||
      terrain.width < 1 || terrain.height < 1 || terrain.width > 1024 || terrain.height > 1024 ||
      terrain.tags?.length !== terrain.width * terrain.height ||
      terrain.tags.some(value => !Number.isSafeInteger(value) || value < 0))
    throw new Error('Invalid PMDO server terrain');
}

export function pmdoWalkable(terrain: PmdoGroundTerrain, x: number, y: number): boolean {
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) ||
      x < 0 || y < 0 || x >= terrain.width || y >= terrain.height) return false;
  // PMDO tags are retained verbatim. The initial adapter uses only zero as open;
  // other terrain tags are denied until their semantics are explicitly mapped.
  return terrain.tags[y * terrain.width + x] === 0;
}

export function verifyPmdoGroundSpawn(terrain: PmdoGroundTerrain, spawn: PmdoGroundSpawn): void {
  verifyPmdoGroundTerrain(terrain);
  if (!pmdoWalkable(terrain, spawn?.x, spawn?.y))
    throw new Error('PMDO spawn is not walkable');
}

export function pmdoMove(
  terrain: PmdoGroundTerrain, position: PmdoGroundSpawn, direction: PmdoStep,
): PmdoGroundSpawn {
  if (!Object.hasOwn(DELTA, direction) || !pmdoWalkable(terrain, position.x, position.y))
    return position;
  const [dx,dy] = DELTA[direction];
  const next = {x:position.x+dx,y:position.y+dy};
  return pmdoWalkable(terrain,next.x,next.y) ? next : position;
}
