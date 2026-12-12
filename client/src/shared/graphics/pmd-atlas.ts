export type PmdSpecies = "pikachu" | "charmander";
export type PmdAction = "Idle" | "Walk" | "Attack" | "Hurt" | "Faint";
export interface PmdAtlasInfo { readonly frameWidth:number; readonly frameHeight:number; readonly durations:readonly number[] }
export const PMD_ATLASES: Readonly<Record<PmdSpecies,Readonly<Record<PmdAction,PmdAtlasInfo>>>> = {
  "pikachu": {
    "Walk": {
      "frameWidth": 32,
      "frameHeight": 40,
      "durations": [
        8,
        10,
        8,
        10
      ]
    },
    "Attack": {
      "frameWidth": 80,
      "frameHeight": 80,
      "durations": [
        2,
        4,
        1,
        1,
        1,
        2,
        2,
        2,
        2,
        4
      ]
    },
    "Hurt": {
      "frameWidth": 48,
      "frameHeight": 64,
      "durations": [
        2,
        8
      ]
    },
    "Idle": {
      "frameWidth": 40,
      "frameHeight": 56,
      "durations": [
        40,
        2,
        3,
        3,
        3,
        2
      ]
    },
    "Faint": {
      "frameWidth": 40,
      "frameHeight": 40,
      "durations": [
        8,
        12,
        4,
        10
      ]
    }
  },
  "charmander": {
    "Walk": {
      "frameWidth": 32,
      "frameHeight": 32,
      "durations": [
        6,
        8,
        6,
        8
      ]
    },
    "Attack": {
      "frameWidth": 64,
      "frameHeight": 64,
      "durations": [
        2,
        2,
        4,
        2,
        2,
        2,
        2,
        2,
        2,
        2,
        2
      ]
    },
    "Hurt": {
      "frameWidth": 48,
      "frameHeight": 56,
      "durations": [
        2,
        8
      ]
    },
    "Idle": {
      "frameWidth": 32,
      "frameHeight": 40,
      "durations": [
        12,
        8,
        8,
        8
      ]
    },
    "Faint": {
      "frameWidth": 32,
      "frameHeight": 32,
      "durations": [
        8,
        12,
        4,
        10
      ]
    }
  }
};

export const pmdActionFor = (animation: string): PmdAction => animation === "run" ? "Walk" :
  animation === "attack" ? "Attack" : animation === "hurt" ? "Hurt" :
  animation === "faint" ? "Faint" : "Idle";
/** SpriteCollab direction order: S, SE, E, NE, N, NW, W, SW. */
export function pmdDirectionRow(facing: number): number {
  if (!Number.isFinite(facing)) return 0;
  return (Math.round((Math.PI / 2 - facing) / (Math.PI / 4)) % 8 + 8) % 8;
}
function clamp(value: number, low: number, high: number): number { return Math.max(low, Math.min(high,value)); }
/** Timeline metadata is immutable once decoded from an authentic PMD atlas.
 * Cache its cumulative durations so two active actors never re-sum the source
 * timings every frame. WeakMap does not retain evicted remote atlases.
 */
interface PmdTimeline { readonly total: number; readonly ends: readonly number[] }
const frameTimelines = new WeakMap<PmdAtlasInfo, PmdTimeline>();
function timelineFor(info: PmdAtlasInfo): PmdTimeline {
  const cached = frameTimelines.get(info);
  if (cached) return cached;
  let total = 0;
  const ends = info.durations.map(duration => (total += duration));
  const timeline: PmdTimeline = { total, ends };
  frameTimelines.set(info, timeline);
  return timeline;
}

function frameAtProgress(ends: readonly number[], progress: number): number {
  for (let i = 0; i < ends.length; i++) {
    if (progress < ends[i]!) return i;
  }
  return Math.max(0, ends.length - 1);
}

/** Animation durations from the original AnimData.xml are in 60Hz frames. */
export function pmdFrame(info: PmdAtlasInfo, animation: PmdAction,
  actor: {distanceWalked:number;animationLeft:number}, tick: number): number {
  const timeline = timelineFor(info);
  const count = timeline.ends.length, sum = timeline.total;
  if (count === 0 || sum === 0) return 0;
  if (animation === "Faint") return count - 1;
  if (animation === "Walk") {
    // Preserve the original 3px per source frame, based on confirmed travel.
    const progress = (Math.max(0, actor.distanceWalked) / 3) % sum;
    return frameAtProgress(timeline.ends, progress);
  }
  if (animation === "Attack" || animation === "Hurt") {
    // Preserve the full Attack (0.28s) and Hurt (0.26s) animation envelopes.
    const length = animation === "Attack" ? .28 : .26;
    const elapsed = clamp(length -
      (Number.isFinite(actor.animationLeft) ? actor.animationLeft : 0), 0, length);
    return frameAtProgress(timeline.ends, elapsed / length * sum);
  }
  return frameAtProgress(timeline.ends, (Math.max(0, tick) * 2) % sum);
}

/** Transparent pixels below the visible feet, cached per original atlas cell.
 * A reusable software-backed canvas avoids repeated canvas/context allocations
 * when a different frame or direction first appears in a battle.
 */
const groundInsets = new WeakMap<HTMLImageElement, Map<string, number>>();
let insetCanvas: HTMLCanvasElement | null = null;
let insetContext: CanvasRenderingContext2D | null = null;

function insetScratch(width: number, height: number): CanvasRenderingContext2D | null {
  if (!insetCanvas) {
    insetCanvas = document.createElement("canvas");
    insetCanvas.width = width;
    insetCanvas.height = height;
    insetContext = insetCanvas.getContext("2d", { willReadFrequently: true });
  } else {
    if (insetCanvas.width !== width) insetCanvas.width = width;
    if (insetCanvas.height !== height) insetCanvas.height = height;
  }
  return insetContext;
}

export function pmdGroundInset(image: HTMLImageElement, frame: number, row: number,
  width: number, height: number): number {
  if (!image.complete || image.naturalWidth <= 0 || image.naturalHeight <= 0) return 0;
  let cache = groundInsets.get(image);
  if (!cache) { cache = new Map(); groundInsets.set(image, cache); }
  const key = frame + ":" + row + ":" + width + ":" + height;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  let inset = 0;
  try {
    const ctx = insetScratch(width, height);
    if (ctx) {
      // A reused canvas must not keep opaque pixels from the previous cell.
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(image, frame * width, row * height, width, height, 0, 0, width, height);
      const pixels = ctx.getImageData(0, 0, width, height).data;
      for (let y = height - 1; y >= 0; y--) {
        let occupied = false;
        for (let x = 0; x < width; x++) {
          if (pixels[(y * width + x) * 4 + 3]! > 24) { occupied = true; break; }
        }
        if (occupied) break;
        inset++;
      }
    }
  } catch {
    // Clearing a tainted canvas doesn't restore its origin-clean status. Drop
    // the shared scratch so a bad remote image can't poison all later atlases.
    insetCanvas = null;
    insetContext = null;
    inset = 0;
  } // Never interrupt rendering on tainted/unreadable images.
  cache.set(key, inset);
  return inset;
}

/** Precompute new cells only when the browser has idle time. In browsers without
 * requestIdleCallback the original synchronous, once-per-cell fallback remains.
 * Frame zero for every direction is prioritized before later animation frames,
 * so the initial displayed poses are the first ones prewarmed.
 */
const requestedWarmups = new WeakSet<HTMLImageElement>();
export function prewarmPmdGroundInsets(
  image: HTMLImageElement, info: PmdAtlasInfo, isActive: () => boolean = () => true,
): void {
  if (!isActive() || !image.complete || image.naturalWidth <= 0 || image.naturalHeight <= 0 ||
    requestedWarmups.has(image)) return;
  const view = image.ownerDocument?.defaultView;
  if (!view || typeof view.requestIdleCallback !== "function") return;
  const rowCount = Math.min(8, Math.floor(image.naturalHeight / info.frameHeight));
  const frameCount = Math.min(info.durations.length, Math.floor(image.naturalWidth / info.frameWidth));
  if (rowCount <= 0 || frameCount <= 0) return;
  requestedWarmups.add(image);
  const total = rowCount * frameCount;
  let next = 0;
  const scan = (deadline: IdleDeadline): void => {
    if (!isActive()) return; // Renderer disposed while this callback was queued.
    let scanned = 0;
    while (next < total && scanned < 4 && deadline.timeRemaining() > 2 && isActive()) {
      const frame = Math.floor(next / rowCount), row = next % rowCount;
      pmdGroundInset(image, frame, row, info.frameWidth, info.frameHeight);
      next++;
      scanned++;
    }
    if (next < total && isActive()) view.requestIdleCallback(scan);
  };
  view.requestIdleCallback(scan);
}
