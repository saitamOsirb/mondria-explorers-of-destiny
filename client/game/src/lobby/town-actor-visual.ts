/** Pixel-perfect presentation for town actors. PMD cells often contain ample
 * transparent padding, so scaling atlas dimensions alone produces tiny actors.
 * Only presentation changes; authoritative grid movement and collisions do not.
 */
export const TOWN_ACTOR_CANVAS_SIZE = 48;
const GROUND_Y = 24;
export interface TownActorBounds { x: number; y: number; width: number; height: number }
const cachedBounds = new WeakMap<HTMLCanvasElement | HTMLImageElement, Map<string, TownActorBounds>>();
let scratch: HTMLCanvasElement | null = null;

/** Scan a source cell once, not on each animation tick. Transparent margins are
 * excluded from visual scaling. Fall back to the full cell if pixels are unreadable.
 */
export function townActorVisibleBounds(
  image: HTMLCanvasElement | HTMLImageElement, sourceX: number, sourceY: number,
  width: number, height: number,
): TownActorBounds {
  const fallback = { x: 0, y: 0, width, height };
  if (width <= 0 || height <= 0) return fallback;
  let frames = cachedBounds.get(image);
  if (!frames) { frames = new Map(); cachedBounds.set(image, frames); }
  const key = [sourceX, sourceY, width, height].join(":");
  const prior = frames.get(key);
  if (prior) return prior;
  let bounds = fallback;
  try {
    if (!scratch) scratch = image.ownerDocument.createElement("canvas");
    if (scratch.width !== width) scratch.width = width;
    if (scratch.height !== height) scratch.height = height;
    const ctx = scratch.getContext("2d", { willReadFrequently: true });
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(image, sourceX, sourceY, width, height, 0, 0, width, height);
      const pixels = ctx.getImageData(0, 0, width, height).data;
      let left = width, top = height, right = -1, bottom = -1;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (pixels[(y * width + x) * 4 + 3]! <= 24) continue;
          left = Math.min(left, x); right = Math.max(right, x);
          top = Math.min(top, y); bottom = Math.max(bottom, y);
        }
      }
      if (right >= left) bounds = {
        x: left, y: top, width: right - left + 1, height: bottom - top + 1,
      };
    }
  } catch {
    // Same-origin assets are expected. If a canvas is tainted, drop it.
    scratch = null;
  }
  frames.set(key, bounds);
  return bounds;
}

/** Max visible dimensions in native scene pixels, before camera magnification.
 * A stable fixed ground anchor prevents jitter between different PMD frames.
 */
export function townActorFrameLayout(width: number, height: number): {
  width: number; height: number; x: number; y: number; scale: number;
} {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { width: 0, height: 0, x: 0, y: GROUND_Y, scale: 0 };
  }
  // One source pixel equals one world pixel. Large fallback cells can shrink,
  // but tiny native sprites must never be enlarged to fill a fixed canvas.
  const scale = Math.min(1, 40 / height, 40 / width);
  const scaledWidth = Math.max(1, Math.round(width * scale));
  const scaledHeight = Math.max(1, Math.round(height * scale));
  return {
    width: scaledWidth, height: scaledHeight,
    x: Math.round((TOWN_ACTOR_CANVAS_SIZE - scaledWidth) / 2),
    y: Math.round(GROUND_Y - scaledHeight / 2), scale,
  };
}

/** Keep a walk cycle running across consecutive server-authoritative steps;
 * a new tile update must not reset the PMD animation to its opening frame.
 */
export function townActorMotion(
  now: number, lastMovedAt: number, walkStartedAt: number,
  reducedMotion = false,
): { motion: "Walk" | "Idle"; elapsed: number } {
  if (reducedMotion || !Number.isFinite(lastMovedAt) || lastMovedAt <= 0 ||
      now - lastMovedAt > 210) return { motion: "Idle", elapsed: reducedMotion ? 0 : now };
  return { motion: "Walk", elapsed: Math.max(0, now - walkStartedAt) };
}
