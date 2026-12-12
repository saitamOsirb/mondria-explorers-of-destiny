/** Shared rescue-world camera. The viewport remains full-screen; only world magnification changes.
 * The 75% default is relative to the legacy 32x22-tile composition.
 */
export const RESCUE_WORLD_CAMERA_SCALE = 0.75;

/** Returns a finite world-pixel zoom, never allowing a map smaller than its viewport.
 * This also protects smaller legacy plaza and PMDO interiors from exposing empty borders.
 */
export function rescueWorldCameraZoom(
  viewportWidth:number,viewportHeight:number,
  tileSize:number,worldWidth:number,worldHeight:number,
  scale=RESCUE_WORLD_CAMERA_SCALE,
):number {
  if (![viewportWidth,viewportHeight,tileSize,worldWidth,worldHeight,scale]
    .every(value=>Number.isFinite(value)&&value>0)) return 1;
  const legacy=Math.max(4,viewportWidth/(32*tileSize),viewportHeight/(22*tileSize));
  return Math.max(legacy*scale,viewportWidth/worldWidth,viewportHeight/worldHeight);
}

/** Center player, while centering small maps instead of anchoring them at a corner. */
export function rescueWorldCameraOffset(
  viewportSize:number,worldSize:number,center:number,
):number {
  if (![viewportSize,worldSize,center].every(Number.isFinite)) return 0;
  if(worldSize<=viewportSize)return (viewportSize-worldSize)/2;
  return Math.min(0,Math.max(viewportSize-worldSize,viewportSize/2-center));
}
