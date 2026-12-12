/**
 * Browser-only loader for locally installed PMD-style SpriteBot animation sheets.
 * No ROM sprites or downloads are shipped by Mondria. If a sheet is missing,
 * the mode reuses Mondria's eight-direction follower atlas, then its battle atlas
 * and finally the existing static icon.
 */
export type DungeonActorMotion = "Idle" | "Walk" | "Attack" | "Hurt" | "Faint" | "Eat";
export interface DungeonActorFrame {
  /** Animated source or a pre-rendered, edge-enhanced Mondria frame. */
  readonly image: HTMLImageElement | HTMLCanvasElement;
  readonly sourceX: number;
  readonly sourceY: number;
  readonly width: number;
  readonly height: number;
  /** Logical untrimmed canvas from a TexturePacker frame; absent for SpriteBot. */
  readonly canvasWidth?: number;
  readonly canvasHeight?: number;
  readonly offsetX?: number;
  readonly offsetY?: number;
  /** Transparent rows below feet in authentic PMDCollab animation sheets. */
  readonly groundInset?: number;
  /** Maximum apparent width/height in 32px virtual cells; computed from source dimensions. */
  readonly displayLimit?: number;
}
interface DungeonSheet {
  readonly image: HTMLImageElement;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly frames: number;
  readonly directions: number;
  readonly durations: readonly number[];
}
interface DungeonManifestSheet {
  readonly sheet: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly frames: number;
  readonly directions: number;
  readonly durations: readonly number[];
}
interface DungeonManifest {
  readonly schemaVersion: 1;
  readonly species: number;
  readonly animations: Readonly<Record<string, DungeonManifestSheet>>;
}

const ACTOR_ROOT = "/dungeon/actors";
const MAX_SPECIES = 2000;
const SHEET_FILENAME = /^[A-Za-z][A-Za-z0-9_-]*-Anim\.png$/;

/** SpriteBot rows: down, down-right, right, up-right, up, up-left, left, down-left. */
export function dungeonDirectionRow(dx: number, dy: number): number {
  if (dy > 0) return dx > 0 ? 1 : dx < 0 ? 7 : 0;
  if (dy < 0) return dx > 0 ? 3 : dx < 0 ? 5 : 4;
  return dx > 0 ? 2 : dx < 0 ? 6 : 0;
}

/** Animation durations are 60 Hz game ticks, not uniformly spaced frames. */
export function dungeonAnimationFrameIndex(durations: readonly number[], elapsedMs: number): number {
  if (!durations.length || !Number.isFinite(elapsedMs)) return 0;
  const ticks = durations.map(duration =>
    Number.isFinite(duration) ? Math.max(1, Math.floor(duration)) : 1);
  const period = ticks.reduce((total, tick) => total + tick, 0);
  if (!period) return 0;
  let position = ((Math.max(0, elapsedMs) * 60 / 1000) % period + period) % period;
  for (let index = 0; index < ticks.length; index++) {
    position -= ticks[index]!;
    if (position < 0) return index;
  }
  return 0;
}

function validateSheet(value: DungeonManifestSheet): boolean {
  if (!value || !SHEET_FILENAME.test(value.sheet)) return false;
  const numbers = [value.frameWidth, value.frameHeight, value.frames, value.directions];
  if (numbers.some(number => !Number.isInteger(number) || number < 1 || number > 1024)) return false;
  if (value.directions !== 1 && value.directions !== 8) return false;
  if (value.frames > 120 || value.frameWidth * value.frames > 8192 ||
      value.frameHeight * value.directions > 8192) return false;
  return Array.isArray(value.durations) && value.durations.length === value.frames &&
    value.durations.every(duration => Number.isFinite(duration) && duration >= 1 && duration <= 600);
}

/** An absent action must not hide a real animation supplied by a fallback atlas. */
export function selectDungeonActorSheet<T>(
  actor: Readonly<Record<string, T>>, motion: DungeonActorMotion, exact = false,
): T | undefined {
  return actor[motion] ?? (exact ? undefined : actor.Idle ?? actor.Walk);
}

class LocalDungeonActorCache {
  private readonly assets = new Map<number, Readonly<Record<string, DungeonSheet>> | null>();
  private readonly loading = new Set<number>();
  public constructor(private readonly doc: Document) {}

  private async load(species: number): Promise<void> {
    try {
      const root = ACTOR_ROOT + "/" + String(species).padStart(4, "0");
      const response = await fetch(root + "/manifest.json", { cache: "force-cache" });
      if (!response.ok) throw new Error("Local sprite manifest unavailable");
      const manifest = await response.json() as DungeonManifest;
      if (manifest.schemaVersion !== 1 || manifest.species !== species ||
          !manifest.animations || typeof manifest.animations !== "object") {
        throw new Error("Invalid local sprite manifest");
      }
      const entries = await Promise.all(Object.entries(manifest.animations)
        .filter(([name, sheet]) => /^[A-Za-z][A-Za-z0-9_-]*$/.test(name) && validateSheet(sheet))
        .map(async ([name, sheet]): Promise<readonly [string, DungeonSheet] | null> => {
          const image = this.doc.createElement("img");
          image.decoding = "async";
          const loaded = new Promise<boolean>(resolve => {
            image.addEventListener("load", () => resolve(true), { once: true });
            image.addEventListener("error", () => resolve(false), { once: true });
          });
          image.src = root + "/" + sheet.sheet;
          if (!await loaded || image.naturalWidth !== sheet.frameWidth * sheet.frames ||
              image.naturalHeight !== sheet.frameHeight * sheet.directions) return null;
          return [name, { image, frameWidth: sheet.frameWidth, frameHeight: sheet.frameHeight,
            frames: sheet.frames, directions: sheet.directions, durations: sheet.durations }];
        }));
      this.assets.set(species, Object.fromEntries(entries.filter(
        (entry): entry is readonly [string, DungeonSheet] => entry !== null)));
    } catch {
      // Optional files are intentionally absent on production deployments.
      this.assets.set(species, null);
    } finally {
      this.loading.delete(species);
    }
  }

  public status(species: number | null | undefined): "loading" | "ready" | "missing" {
    if (species === null || species === undefined || !Number.isInteger(species) ||
        species < 1 || species > MAX_SPECIES) return "missing";
    if (this.loading.has(species) || !this.assets.has(species)) return "loading";
    return this.assets.get(species) ? "ready" : "missing";
  }

  public frame(species: number | null | undefined, motion: DungeonActorMotion,
               direction: number, elapsedMs: number, exact = false): DungeonActorFrame | null {
    if (species === null || species === undefined || !Number.isInteger(species) ||
        species < 1 || species > MAX_SPECIES) return null;
    if (!this.assets.has(species) && !this.loading.has(species)) {
      this.loading.add(species);
      void this.load(species);
      return null;
    }
    const actor = this.assets.get(species);
    if (!actor) return null;
    const sheet = selectDungeonActorSheet(actor, motion, exact);
    if (!sheet) return null;
    const frame = dungeonAnimationFrameIndex(sheet.durations, elapsedMs);
    return {
      image: sheet.image,
      sourceX: frame * sheet.frameWidth,
      sourceY: (sheet.directions === 8 ? Math.max(0, Math.min(7, direction)) : 0) *
        sheet.frameHeight,
      width: sheet.frameWidth,
      height: sheet.frameHeight,
    };
  }
}

const caches = new WeakMap<Document, LocalDungeonActorCache>();
export function dungeonActorSpriteCache(doc: Document): LocalDungeonActorCache {
  let cache = caches.get(doc);
  if (!cache) {
    cache = new LocalDungeonActorCache(doc);
    caches.set(doc, cache);
  }
  return cache;
}
