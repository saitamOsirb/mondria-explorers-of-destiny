/**
 * Original, deterministic Canvas2D art for both Dungeon screens.
 * Pure presentation: consumes already-filtered rows, never uncovers map state.
 */
import type { DungeonActorFrame } from "../../../../client/game/src/expedition/dungeon-actor-sprites.js";

export interface DungeonMapPoint {
  readonly x: number;
  readonly y: number;
}
export interface DungeonMapItem extends DungeonMapPoint {
  readonly kind?: "apple" | "oran-berry" | "max-elixir";
}
export interface DungeonMapActor extends DungeonMapPoint {
  readonly spriteNumber?: number;
  readonly hp?: number;
  readonly maxHp?: number;
}
export type DungeonMapBiome = "overgrown" | "moonstone" | "ember";
export interface DungeonMapScene {
  readonly width: number;
  readonly height: number;
  readonly rows: readonly string[];
  readonly hero: DungeonMapPoint;
  readonly enemies: readonly DungeonMapActor[];
  readonly enemyIcons?: readonly (HTMLImageElement | null)[];
  readonly items?: readonly DungeonMapItem[];
  /** Same PokéRogue item icons that Mondria uses in its regular bag. */
  readonly itemIcons?: Readonly<Partial<Record<NonNullable<DungeonMapItem["kind"]>, HTMLImageElement | null>>>;
  readonly heroIcon?: HTMLImageElement | null;
  /** Local, animation-frame-backed sprite sheets take precedence over static icons. */
  readonly heroAnimationFrame?: DungeonActorFrame | null;
  readonly enemyAnimationFrames?: readonly (DungeonActorFrame | null)[];
  /** Visual noncombatants and preview teammates; lift never changes tile occupancy. */
  readonly followers?: readonly (DungeonMapPoint & {
    readonly frame: DungeonActorFrame | null;
    readonly icon?: HTMLImageElement | null;
    readonly liftPx?: number;
    readonly offsetXPx?: number;
    readonly offsetYPx?: number;
    readonly opacity?: number;
  })[];
  /** Render-only offset for each living or fading enemy, in tile units. */
  readonly enemyVisualOffsets?: readonly (DungeonMapPoint | null)[];
  readonly enemyVisualAlpha?: readonly number[];
  /** Original GBA-style DTEF 24px atlas shipped by Mondria or replaced by the player. */
  readonly atlasImage?: HTMLImageElement | null;
  /** Transparent local DTEF variant sheets, overlaid on the base when present. */
  readonly atlasVariations?: readonly (HTMLImageElement | null)[];
  readonly biome?: DungeonMapBiome;
  /** Stage-specific palette wash applied to terrain only, never to Pokémon sprites. */
  readonly terrainTint?: string;
  /** Display-only viewport; not a world-state or discovery boundary. */
  readonly camera?: DungeonMapCamera;
  /** Fractional tile offset from the authoritative hero position, for walking only. */
  readonly heroVisualOffset?: DungeonMapPoint;
  /** Fractional tile pan against the fixed integer camera; never changes discovered rows. */
  readonly cameraVisualOffset?: DungeonMapPoint;
}
export interface DungeonMapCamera {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Limit map scale on desktop as well as mobile; full floors can be 64x64. */
export function dungeonMapCamera(
  scene: Pick<DungeonMapScene, "width" | "height" | "hero">,
  compact: boolean,
): DungeonMapCamera {
  // A close 240px-wide GBA-style viewport keeps Pokémon readable and animated.
  const width = Math.min(scene.width, compact ? 9 : 10);
  const height = Math.min(scene.height, 7);
  return {
    x: Math.max(0, Math.min(scene.hero.x - Math.floor(width / 2), scene.width - width)),
    y: Math.max(0, Math.min(scene.hero.y - Math.floor(height / 2), scene.height - height)),
    width, height,
  };
}

/** Every three depths repeat the palette; neither encounters nor layout change. */
export function dungeonBiomeForFloor(floor: number): DungeonMapBiome {
  const depth = Math.max(1, Math.floor(Number.isFinite(floor) ? floor : 1));
  const index = (depth - 1) % 3;
  return index === 0 ? "overgrown" : index === 1 ? "moonstone" : "ember";
}

export const DUNGEON_ART_TILE = 32; // Virtual actor coordinates only; terrain is drawn at 24px.
export const DTEF_SOURCE_TILE = 24;
export const DUNGEON_GBA_TILE = 24; // Shared native presentation grid, even without an optional atlas.

/**
 * Geometry-only DTEF 47-rule layout. The 48th slot is empty; every one
 * of 256 adjacency states collapses to one of the remaining 47 rules.
 * Bits: N=1, NE=2, E=4, SE=8, S=16, SW=32, W=64, NW=128.
 * See SkyTemple Dungeon Tile Exchange Format (DTEF), docs/format.rst.
 */
const DTEF_RULE_MASKS: readonly (number | null)[] = [
  28,124,112,20,68,80,31,255,241,17,0,65,
  7,199,193,5,16,null,245,95,84,4,85,64,
  125,215,69,21,1,81,247,223,23,209,116,92,
  253,127,29,113,197,71,93,117,87,213,119,221,
];

function connected(rows: readonly string[], x: number, y: number, wall: boolean): boolean {
  const char = rows[y]?.[x] ?? "?";
  return wall ? char === "#" : char === "." || char === ">";
}

/** Match only currently disclosed neighbors; fog is never inspected through. */
export function dtefRuleIndex(rows: readonly string[], x: number, y: number): number {
  const wall = rows[y]?.[x] === "#";
  if (!wall && !connected(rows, x, y, false)) return 10;
  const neighbors: readonly [number, number, number][] = [
    [0,-1,1], [1,-1,2], [1,0,4], [1,1,8],
    [0,1,16], [-1,1,32], [-1,0,64], [-1,-1,128],
  ];
  let mask = 0;
  for (const [dx,dy,bit] of neighbors)
    if (connected(rows, x + dx, y + dy, wall)) mask |= bit;
  if (!(mask & 1) || !(mask & 64)) mask &= ~128;
  if (!(mask & 1) || !(mask & 4)) mask &= ~2;
  if (!(mask & 16) || !(mask & 64)) mask &= ~32;
  if (!(mask & 16) || !(mask & 4)) mask &= ~8;
  const index = DTEF_RULE_MASKS.indexOf(mask);
  return index < 0 ? 10 : index;
}

/** DTEF's base PNG: 6 columns of walls, 6 of secondary, 6 of ground. */
/**
 * How close a disclosed wall lies to a visible walkable tile.
 * Only terrain present in rows is inspected; hidden '?' is never revealed.
 * Far-away solid walls are background scenery, not a bright tile carpet.
 */
export function dungeonWallProximity(rows: readonly string[], x: number, y: number): 0 | 1 | 2 {
  let twoTilesAway = false;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    if (dx === 0 && dy === 0) continue;
    if (!connected(rows, x + dx, y + dy, false)) continue;
    if (Math.max(Math.abs(dx), Math.abs(dy)) === 1) return 1;
    twoTilesAway = true;
  }
  return twoTilesAway ? 2 : 0;
}

/** 18 columns × 8 rows. Empty variant cells inherit the previous sheet. */
const DTEF_VARIANT_COLUMNS = 18;
const dtefVariationCoverage = new WeakMap<HTMLImageElement, Uint8Array | null>();

function dtefVariantHasTile(image: HTMLImageElement, column: number, row: number): boolean {
  let coverage = dtefVariationCoverage.get(image);
  if (coverage === undefined) {
    try {
      const canvas = image.ownerDocument?.createElement("canvas");
      if (!canvas) throw new Error("No canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("No 2D context");
      context.drawImage(image, 0, 0);
      const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
      coverage = new Uint8Array(DTEF_VARIANT_COLUMNS * 8);
      for (let y = 0; y < canvas.height; y++) {
        const tileRow = Math.floor(y / DTEF_SOURCE_TILE);
        for (let x = 0; x < canvas.width; x++) {
          if (data[(y * canvas.width + x) * 4 + 3] !== 0) {
            coverage[tileRow * DTEF_VARIANT_COLUMNS +
              Math.floor(x / DTEF_SOURCE_TILE)] = 1;
          }
        }
      }
    } catch {
      // Optional offscreen readback can be unavailable in restricted contexts.
      // An unknown mask is treated as an existing variant, never as a hidden tile.
      coverage = null;
    }
    dtefVariationCoverage.set(image, coverage);
  }
  return coverage === null || coverage[row * DTEF_VARIANT_COLUMNS + column] === 1;
}

function drawDtefTile(
  ctx: CanvasRenderingContext2D, image: HTMLImageElement, rows: readonly string[],
  tileX: number, tileY: number, targetX: number, targetY: number,
  variations?: readonly (HTMLImageElement | null)[],
): void {
  const rule = dtefRuleIndex(rows, tileX, tileY);
  const sourceColumn = (rows[tileY]?.[tileX] === "#" ? 0 : 12) + rule % 6;
  const sourceX = sourceColumn * DTEF_SOURCE_TILE;
  const sourceY = Math.floor(rule / 6) * DTEF_SOURCE_TILE;
  // DTEF variants replace complete tiles. Transparent *cells* inherit the base;
  // overlaying transparent pixels on top of the base mixes two distinct frames.
  // Preserve the distribution of imported sheets with only two variants.
  // The bundled original GBA set supplies four alternatives for richer terrain.
  const variantIndex = hash(tileX, tileY) % (Math.min(4, variations?.length ?? 0) + 1);
  const variation = variantIndex === 0 ? null : variations?.[variantIndex - 1];
  const chosen = variation?.complete && variation.naturalWidth === 432 &&
    variation.naturalHeight === 192 &&
    dtefVariantHasTile(variation, sourceColumn, Math.floor(rule / 6)) ? variation : image;
  ctx.drawImage(chosen, sourceX, sourceY, DTEF_SOURCE_TILE, DTEF_SOURCE_TILE,
    targetX, targetY, DTEF_SOURCE_TILE, DTEF_SOURCE_TILE);
}
const THEMES = {
  overgrown: {
    ground: ["#3f4d3b", "#414d3d", "#45503c", "#3b4939"],
    grain: "#536449", path: "#526049", light: "#7d9061", shadow: "#2a382f",
    stone: "#3d5551", stoneLight: "#687a6e", stoneDark: "#213b40",
    ledge: "#8b987b", detail: "#6f9759", jewel: "#acd17b", glow: "#f1d59b",
    fog: "#0b191b",
  },
  moonstone: {
    ground: ["#293e52", "#30485a", "#304353", "#283b51"],
    grain: "#435b6b", path: "#425b6e", light: "#7294a1", shadow: "#162e40",
    stone: "#3d5067", stoneLight: "#7786a8", stoneDark: "#1d2e49",
    ledge: "#a3b4cc", detail: "#5399ae", jewel: "#99e6ef", glow: "#b3eaf9",
    fog: "#101425",
  },
  ember: {
    ground: ["#4e3935", "#4b3733", "#57403a", "#49322f"],
    grain: "#715044", path: "#664539", light: "#9a6b50", shadow: "#322222",
    stone: "#604642", stoneLight: "#95766b", stoneDark: "#39282e",
    ledge: "#b58d77", detail: "#bb6338", jewel: "#f7ac50", glow: "#ffdf8b",
    fog: "#201419",
  },
} as const;

function hash(x: number, y: number): number {
  let value = (Math.imul(x + 17, 374761393) ^ Math.imul(y + 31, 668265263)) | 0;
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return (value ^ (value >>> 16)) >>> 0;
}
function rect(
  ctx: CanvasRenderingContext2D, color: string,
  x: number, y: number, width: number, height: number,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}
type Palette = typeof THEMES[DungeonMapBiome];

/** Hand-authored pixel motifs: each command lands on a native 24px GBA cell. */
function floorTile(
  ctx: CanvasRenderingContext2D, x: number, y: number,
  variant: number, palette: Palette, biome: DungeonMapBiome,
): void {
  rect(ctx, palette.ground[variant & 3]!, x, y, DUNGEON_GBA_TILE, DUNGEON_GBA_TILE);
  // Texture is sparse and inset: a visible grid is not painted into the floor.
  rect(ctx, palette.grain, x + 2 + ((variant >>> 5) % 12), y + 5 + ((variant >>> 9) % 12), 4, 1);
  rect(ctx, palette.shadow, x + 12 + ((variant >>> 14) & 3), y + 18, 4, 1);
  rect(ctx, palette.light, x + 3 + ((variant >>> 19) & 7), y + 20, 2, 1);
  if ((variant & 15) < 5) {
    rect(ctx, palette.path, x + 2, y + 3, 10, 1);
    rect(ctx, palette.shadow, x + 12, y + 3, 1, 4);
    rect(ctx, palette.grain, x + 6, y + 15, 8, 1);
  }
  if ((variant & 31) < 8) {
    if (biome === "overgrown") {
      // Moss and fern fronds, made of crisp one- and two-pixel clusters.
      rect(ctx, palette.detail, x + 17, y + 14, 2, 7);
      rect(ctx, palette.jewel, x + 14, y + 13, 4, 2);
      rect(ctx, palette.detail, x + 19, y + 15, 3, 2);
      rect(ctx, palette.light, x + 14, y + 18, 3, 1);
    } else if (biome === "moonstone") {
      rect(ctx, palette.shadow, x + 14, y + 19, 8, 2);
      rect(ctx, palette.detail, x + 17, y + 14, 3, 6);
      rect(ctx, palette.jewel, x + 18, y + 11, 1, 8);
      rect(ctx, palette.light, x + 20, y + 17, 2, 2);
    } else {
      rect(ctx, palette.shadow, x + 14, y + 16, 8, 2);
      rect(ctx, palette.detail, x + 16, y + 18, 3, 2);
      rect(ctx, palette.jewel, x + 20, y + 19, 2, 1);
      rect(ctx, palette.detail, x + 21, y + 16, 1, 3);
    }
  }
}

function wallTile(
  ctx: CanvasRenderingContext2D, x: number, y: number,
  variant: number, exposed: boolean, palette: Palette, biome: DungeonMapBiome,
): void {
  rect(ctx, palette.stoneDark, x, y, 24, 24);
  rect(ctx, palette.stone, x + 1, y + 1, 22, 16);
  rect(ctx, palette.stoneLight, x + 2, y + 2, 19, 2);
  rect(ctx, palette.shadow, x + 1, y + 17, 22, 7);
  rect(ctx, palette.grain, x + 4, y + 5, 11, 1);
  rect(ctx, palette.stoneDark, x + 12, y + 7, 2, 9);
  rect(ctx, palette.stoneLight, x + 14, y + 10, 7, 1);
  rect(ctx, palette.stoneDark, x + 4, y + 14, 13, 2);
  if (variant & 1) rect(ctx, palette.ledge, x + 7, y + 9, 5, 1);
  if (variant & 2) rect(ctx, palette.stoneLight, x + 20, y + 12, 2, 3);
  if (exposed) {
    // Only a *disclosed* neighboring floor can light up a cliff face.
    rect(ctx, palette.ledge, x + 1, y + 1, 22, 2);
    rect(ctx, palette.stone, x + 1, y + 17, 22, 4);
    rect(ctx, palette.stoneDark, x + 1, y + 21, 22, 3);
    rect(ctx, palette.stoneLight, x + 2, y + 17, 20, 1);
    if (biome === "overgrown") {
      rect(ctx, palette.detail, x + 6, y + 19, 2, 4);
      rect(ctx, palette.jewel, x + 7, y + 17, 3, 2);
    } else if (biome === "moonstone") {
      rect(ctx, palette.detail, x + 8, y + 17, 4, 5);
      rect(ctx, palette.jewel, x + 9, y + 16, 2, 5);
    } else {
      rect(ctx, palette.detail, x + 9, y + 20, 7, 1);
      rect(ctx, palette.jewel, x + 11, y + 21, 3, 1);
    }
  }
}

function stairsTile(
  ctx: CanvasRenderingContext2D, x: number, y: number,
  variant: number, palette: Palette, biome: DungeonMapBiome, hasFloor = false,
): void {
  if (!hasFloor) floorTile(ctx, x, y, variant, palette, biome);
  rect(ctx, palette.stoneDark, x + 3, y + 4, 18, 19);
  rect(ctx, palette.stoneLight, x + 3, y + 4, 18, 2);
  rect(ctx, palette.glow, x + 4, y + 6, 16, 1);
  for (let i = 0; i < 4; i++) {
    rect(ctx, palette.stone, x + 5 + i, y + 8 + i * 3, 14 - i * 2, 3);
    rect(ctx, palette.ledge, x + 5 + i, y + 8 + i * 3, 14 - i * 2, 1);
  }
  rect(ctx, palette.jewel, x + 9, y + 1, 6, 2);
}

/** Native 24px provisional liquid art: independent of atlas coverage.
 * Do not sample undisclosed neighbors or incorrectly reuse ground tiles.
 */
function secondaryTile(ctx: CanvasRenderingContext2D, x: number, y: number, variant: number, cell: "w" | "l"): void {
  const colors = cell === "w" ? ["#245b89", "#367aa3", "#68a7c5"] : ["#a93620", "#e05b26", "#ffb149"];
  rect(ctx, colors[0]!, x, y, DUNGEON_GBA_TILE, DUNGEON_GBA_TILE);
  for (let i = 0; i < 3; i++) {
    const offset = (variant >>> (i * 4)) % 8;
    rect(ctx, colors[1]!, x + 2 + offset, y + 3 + i * 7, 12, 2);
    rect(ctx, colors[2]!, x + 5 + offset, y + 2 + i * 7, 6, 1);
  }
}

function unknownTile(
  ctx: CanvasRenderingContext2D, x: number, y: number,
  variant: number, palette: Palette,
): void {
  rect(ctx, palette.fog, x, y, 24, 24);
  if ((variant & 7) === 1) rect(ctx, palette.shadow, x + 9, y + 10, 2, 2);
  if ((variant & 7) === 5) rect(ctx, palette.shadow, x + 17, y + 5, 2, 1);
}

function drawHero(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  rect(ctx, "#142421", x + 6, y + 27, 21, 3);
  rect(ctx, "#e7c77b", x + 10, y + 6, 4, 8);
  rect(ctx, "#e7c77b", x + 20, y + 4, 4, 10);
  rect(ctx, "#735842", x + 10, y + 6, 2, 5);
  rect(ctx, "#735842", x + 22, y + 5, 2, 6);
  rect(ctx, "#182f3a", x + 9, y + 15, 18, 13);
  rect(ctx, "#d3ab64", x + 11, y + 11, 14, 13);
  rect(ctx, "#f3d991", x + 13, y + 11, 10, 9);
  rect(ctx, "#28312e", x + 14, y + 16, 2, 3);
  rect(ctx, "#28312e", x + 21, y + 16, 2, 3);
  rect(ctx, "#bf8859", x + 18, y + 20, 2, 2);
  rect(ctx, "#4a7b81", x + 9, y + 22, 18, 4);
  rect(ctx, "#2e5c63", x + 13, y + 26, 5, 3);
  rect(ctx, "#2e5c63", x + 21, y + 26, 5, 3);
  rect(ctx, "#ffe9ac", x + 13, y + 11, 3, 2);
}

function drawEnemy(ctx: CanvasRenderingContext2D, x: number, y: number, variant: number): void {
  rect(ctx, "#122124", x + 5, y + 28, 22, 3);
  if (variant % 3 === 0) {
    // Round red cave critter.
    rect(ctx, "#3e2431", x + 9, y + 14, 17, 13);
    rect(ctx, "#a64e5b", x + 8, y + 12, 19, 13);
    rect(ctx, "#d27877", x + 11, y + 9, 13, 12);
    rect(ctx, "#ad5969", x + 7, y + 6, 5, 9);
    rect(ctx, "#ad5969", x + 23, y + 6, 5, 9);
    rect(ctx, "#f0aaa0", x + 10, y + 8, 3, 3);
    rect(ctx, "#efb2a2", x + 23, y + 8, 3, 3);
    rect(ctx, "#f8e8bf", x + 12, y + 17, 4, 4);
    rect(ctx, "#f8e8bf", x + 21, y + 17, 4, 4);
    rect(ctx, "#22232d", x + 14, y + 18, 2, 3);
    rect(ctx, "#22232d", x + 21, y + 18, 2, 3);
  } else if (variant % 3 === 1) {
    // Small teal crystal-shell guardian.
    rect(ctx, "#31565d", x + 7, y + 15, 20, 13);
    rect(ctx, "#4b9aa4", x + 9, y + 10, 16, 15);
    rect(ctx, "#87bfc2", x + 12, y + 7, 10, 15);
    rect(ctx, "#b4e2d7", x + 15, y + 5, 4, 11);
    rect(ctx, "#1d333c", x + 12, y + 17, 3, 3);
    rect(ctx, "#1d333c", x + 21, y + 17, 3, 3);
    rect(ctx, "#b5daca", x + 15, y + 22, 6, 2);
  } else {
    // Violet bat with asymmetric wings.
    rect(ctx, "#4b395c", x + 3, y + 11, 11, 12);
    rect(ctx, "#63466d", x + 18, y + 10, 11, 13);
    rect(ctx, "#8b5b86", x + 10, y + 9, 14, 16);
    rect(ctx, "#b57caa", x + 12, y + 6, 4, 7);
    rect(ctx, "#b57caa", x + 20, y + 5, 4, 8);
    rect(ctx, "#f1c9bc", x + 13, y + 17, 3, 3);
    rect(ctx, "#f1c9bc", x + 21, y + 17, 3, 3);
    rect(ctx, "#2d203c", x + 14, y + 18, 2, 2);
    rect(ctx, "#2d203c", x + 21, y + 18, 2, 2);
  }
}

function drawItem(
  ctx: CanvasRenderingContext2D, x: number, y: number,
  kind?: DungeonMapItem["kind"], icon?: HTMLImageElement | null,
): void {
  rect(ctx, "#1a3028", x + 8, y + 26, 16, 3);
  if (icon?.complete && icon.naturalWidth > 0 && icon.naturalHeight > 0) {
    const scale = Math.min(26 / icon.naturalWidth, 26 / icon.naturalHeight);
    const width = icon.naturalWidth * scale, height = icon.naturalHeight * scale;
    ctx.drawImage(icon, x + (32 - width) / 2, y + 30 - height, width, height);
    return;
  }
  if (kind === "apple") {
    rect(ctx, "#bc6b39", x + 9, y + 12, 15, 13);
    rect(ctx, "#e0a05c", x + 11, y + 9, 11, 14);
    rect(ctx, "#f3cb83", x + 13, y + 11, 4, 6);
    rect(ctx, "#6f9251", x + 16, y + 5, 9, 4);
    rect(ctx, "#705032", x + 15, y + 7, 2, 5);
  } else if (kind === "oran-berry") {
    rect(ctx, "#354e86", x + 10, y + 12, 15, 13);
    rect(ctx, "#6292db", x + 11, y + 11, 13, 12);
    rect(ctx, "#abc6ed", x + 13, y + 13, 3, 4);
    rect(ctx, "#648951", x + 16, y + 7, 7, 5);
  } else if (kind === "max-elixir") {
    rect(ctx, "#a9c6cd", x + 13, y + 6, 7, 4);
    rect(ctx, "#2f6878", x + 10, y + 10, 13, 15);
    rect(ctx, "#5bc6be", x + 12, y + 13, 9, 10);
    rect(ctx, "#c1ebcc", x + 14, y + 14, 3, 5);
  } else {
    rect(ctx, "#cda95f", x + 13, y + 8, 7, 2);
    rect(ctx, "#a8763e", x + 10, y + 10, 13, 13);
    rect(ctx, "#e3b66d", x + 11, y + 11, 11, 10);
    rect(ctx, "#7f5038", x + 13, y + 13, 7, 6);
    rect(ctx, "#8db67a", x + 14, y + 13, 5, 5);
    rect(ctx, "#cce2a0", x + 15, y + 14, 2, 2);
  }
}

/** Contact shadow follows the rendered feet and scales with the sprite footprint. */
function drawActorShadow(
  ctx: CanvasRenderingContext2D, x: number, y: number, logicalWidth: number,
): void {
  const footprint = Math.max(12, Math.min(26, Math.round(logicalWidth * 0.6)));
  rect(ctx, "rgba(7,15,15,0.55)",
    x + Math.round((DUNGEON_ART_TILE - footprint) / 2), y + 28, footprint, 3);
}

function drawActorFrame(ctx: CanvasRenderingContext2D, frame: DungeonActorFrame,
                        x: number, y: number): void {
  // Both SpriteBot sheets and Mondria's existing trimmed battle atlases
  // render against the original logical frame, with their feet anchored.
  const logicalWidth = frame.canvasWidth ?? frame.width;
  const logicalHeight = frame.canvasHeight ?? frame.height;
  // A Mondria atlas may be 128–256px internally; keep its logical body
  // below two GBA floor tiles while preserving the natural source proportions.
  const maxSize = typeof frame.displayLimit === "number" &&
    Number.isFinite(frame.displayLimit) ?
    Math.max(24, Math.min(64, frame.displayLimit)) :
    frame.canvasWidth !== undefined || frame.canvasHeight !== undefined ? 56 : 64;
  const scale = Math.min(1, maxSize / logicalWidth, maxSize / logicalHeight);
  const width = Math.max(1, Math.round(frame.width * scale));
  const height = Math.max(1, Math.round(frame.height * scale));
  const left = x + Math.round((32 - logicalWidth * scale) / 2) +
    Math.round((frame.offsetX ?? 0) * scale);
  const top = y + 30 - Math.round(logicalHeight * scale) +
    Math.round((frame.offsetY ?? 0) * scale) +
    Math.round((frame.groundInset ?? 0) * scale);
  ctx.drawImage(frame.image, frame.sourceX, frame.sourceY, frame.width, frame.height,
    left, top, width, height);
}

interface DungeonTerrainBuffer {
  readonly canvas: HTMLCanvasElement;
  readonly rows: readonly string[];
  readonly key: string;
  readonly images: readonly (HTMLImageElement | null)[];
}
const terrainBuffers = new WeakMap<HTMLCanvasElement, DungeonTerrainBuffer>();

export function releaseDungeonTerrainBuffer(canvas: HTMLCanvasElement): void {
  const cached = terrainBuffers.get(canvas);
  if (cached) cached.canvas.width = cached.canvas.height = 0;
  terrainBuffers.delete(canvas);
}

function readyTerrainImage(image: HTMLImageElement | null | undefined): HTMLImageElement | null {
  return image?.complete && image.naturalWidth === 432 && image.naturalHeight === 192 ? image : null;
}

function paintDungeonTerrain(ctx: CanvasRenderingContext2D, scene: DungeonMapScene,
  camera: DungeonMapCamera, atlas: HTMLImageElement | null,
  cameraOffsetX: number, cameraOffsetY: number): void {
  const { rows } = scene;
  const biome = scene.biome ?? "overgrown";
  const palette = THEMES[biome];
  const tile = DUNGEON_GBA_TILE;
  const width = camera.width * tile, height = camera.height * tile;
  // Draw neighboring disclosed tiles while the camera crosses a tile boundary.
  // The camera moves visually; neither the grid nor exploration visibility changes.
  const minCol = Math.min(0, Math.floor(-cameraOffsetX));
  const maxCol = Math.max(camera.width, Math.ceil(camera.width - cameraOffsetX));
  const minRow = Math.min(0, Math.floor(-cameraOffsetY));
  const maxRow = Math.max(camera.height, Math.ceil(camera.height - cameraOffsetY));
  for (let row = minRow; row < maxRow; row++) for (let col = minCol; col < maxCol; col++) {
    const x = camera.x + col, y = camera.y + row;
    const left = Math.round((col + cameraOffsetX) * tile);
    const top = Math.round((row + cameraOffsetY) * tile);
    const variant = hash(x, y);
    const cell = rows[y]?.[x] ?? "?";
    if (cell === "w" || cell === "l") {
      secondaryTile(ctx, left, top, variant, cell);
    } else if (!atlas) {
      // Native pixel-art fallback: revealed terrain is painted directly at 24px.
      if (cell === "?") unknownTile(ctx, left, top, variant, palette);
      else if (cell === "#") {
        const proximity = dungeonWallProximity(rows, x, y);
        if (proximity === 0) rect(ctx, palette.fog, left, top, tile, tile);
        else if (proximity === 2) {
          // Deep rock recedes into shadow instead of repeating a bright wall grid.
          rect(ctx, palette.fog, left, top, tile, tile);
          rect(ctx, palette.stoneDark, left + 2, top + 3, 20, 15);
          if (variant & 1) rect(ctx, palette.shadow, left + 5, top + 14, 8, 2);
        } else wallTile(ctx, left, top, variant,
          connected(rows, x, y + 1, false), palette, biome);
      } else if (cell === ">") stairsTile(ctx, left, top, variant, palette, biome);
      else floorTile(ctx, left, top, variant, palette, biome);
    } else if (cell === "?") {
      rect(ctx, palette.fog, left, top, tile, tile);
    } else if (cell === "#") {
      const proximity = dungeonWallProximity(rows, x, y);
      if (proximity === 0) rect(ctx, palette.fog, left, top, tile, tile);
      else {
        rect(ctx, palette.stoneDark, left, top, tile, tile);
        drawDtefTile(ctx, atlas, rows, x, y, left, top, scene.atlasVariations);
      }
    } else {
      rect(ctx, palette.ground[variant & 3]!, left, top, tile, tile);
      drawDtefTile(ctx, atlas, rows, x, y, left, top, scene.atlasVariations);
      if (cell === ">") stairsTile(ctx, left, top, variant, palette, biome, true);
    }
  }
  // The stage color grade affects only the floor; creatures retain their exact
  // original Mondria sprite palette, even during animated movement.
  if (scene.terrainTint && /^#[0-9a-fA-F]{6}$/.test(scene.terrainTint)) {
    ctx.save();
    ctx.globalAlpha = 0.13;
    ctx.fillStyle = scene.terrainTint;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

export function paintDungeonMap(canvas: HTMLCanvasElement, scene: DungeonMapScene): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const camera = scene.camera ?? dungeonMapCamera(scene, false);
  const { rows } = scene;
  const palette = THEMES[scene.biome ?? "overgrown"];
  const biome = scene.biome ?? "overgrown";
  const atlas = scene.atlasImage?.complete && scene.atlasImage.naturalWidth === 432 &&
    scene.atlasImage.naturalHeight === 192 ? scene.atlasImage : null;
  // Terrain is authored directly in 24px GBA cells to avoid shrinking
  // 32px artwork and losing pixel clusters; animated actors retain their own
  // independent, scaled virtual coordinates.
  const tile = DUNGEON_GBA_TILE;
  const width = camera.width * tile;
  const height = camera.height * tile;
  // Keep the native 24px GBA atlas sharp while rendering Mondria creatures
  // into a larger backing buffer; CSS scaling no longer magnifies 240px pixels.
  const cssWidth = canvas.clientWidth || 0;
  const cssHeight = canvas.clientHeight || 0;
  const backingScale = cssWidth > 0 && cssHeight > 0
    ? Math.max(1, Math.min(4, Math.ceil(Math.min(cssWidth / width, cssHeight / height)))) : 1;
  if (canvas.width !== width * backingScale || canvas.height !== height * backingScale) {
    canvas.width = width * backingScale;
    canvas.height = height * backingScale;
  }
  if (backingScale > 1) ctx.setTransform(backingScale, 0, 0, backingScale, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const cameraOffsetX = scene.cameraVisualOffset?.x ?? 0;
  const cameraOffsetY = scene.cameraVisualOffset?.y ?? 0;
  // One disclosed tile of overscan on each side lets the walking camera
  // crop the same native-resolution terrain buffer instead of repainting it.
  // Larger offsets retain the exact edge painter as a conservative fallback.
  const canReuseTerrain = Math.abs(cameraOffsetX) <= 1 && Math.abs(cameraOffsetY) <= 1;
  const doc = canvas.ownerDocument;
  let composited = false;
  if (canReuseTerrain && doc) {
    const key = [camera.x, camera.y, camera.width, camera.height, biome, scene.terrainTint ?? ""].join(":");
    const images = [atlas, ...(scene.atlasVariations ?? []).map(readyTerrainImage)];
    let cached = terrainBuffers.get(canvas);
    const valid = cached && cached.key === key &&
      cached.rows.length === rows.length && cached.rows.every((row, index) => row === rows[index]) &&
      cached.images.length === images.length && cached.images.every((image, index) => image === images[index]);
    if (!valid) {
      const buffer = cached?.canvas ?? doc.createElement("canvas");
      const paddedWidth = width + 2 * tile, paddedHeight = height + 2 * tile;
      if (buffer.width !== paddedWidth) buffer.width = paddedWidth;
      if (buffer.height !== paddedHeight) buffer.height = paddedHeight;
      const terrainContext = buffer.getContext("2d");
      if (terrainContext) {
        terrainContext.imageSmoothingEnabled = false;
        paintDungeonTerrain(terrainContext, scene, {
          x: camera.x - 1, y: camera.y - 1,
          width: camera.width + 2, height: camera.height + 2,
        }, atlas, 0, 0);
        cached = { canvas: buffer, rows: [...rows], key, images };
        terrainBuffers.set(canvas, cached);
      } else {
        cached = undefined;
      }
    }
    if (cached) {
      const sourceX = tile - Math.round(cameraOffsetX * tile);
      const sourceY = tile - Math.round(cameraOffsetY * tile);
      ctx.drawImage(cached.canvas, sourceX, sourceY, width, height, 0, 0, width, height);
      composited = true;
    }
  }
  if (!composited) paintDungeonTerrain(ctx, scene, camera, atlas, cameraOffsetX, cameraOffsetY);
  // Animated Mondria Pokémon retain their 32px virtual anchors and always
  // share the same 24px pixel grid as the floor, with or without an atlas.
  ctx.save();
  ctx.scale(tile / DUNGEON_ART_TILE, tile / DUNGEON_ART_TILE);
  // Pokémon and items are the high-resolution Mondria layer, not GBA terrain.
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const inCamera = (point: DungeonMapPoint): boolean =>
    point.x - camera.x + cameraOffsetX >= -1 &&
    point.x - camera.x + cameraOffsetX < camera.width + 1 &&
    point.y - camera.y + cameraOffsetY >= -1 &&
    point.y - camera.y + cameraOffsetY < camera.height + 1;
  const projectX = (x: number): number => Math.round((x - camera.x + cameraOffsetX) * 32);
  const projectY = (y: number): number => Math.round((y - camera.y + cameraOffsetY) * 32);
  for (const item of scene.items ?? []) {
    if (!inCamera(item) || rows[item.y]?.[item.x] === "?" ||
        rows[item.y]?.[item.x] === "#") continue;
    drawItem(ctx, projectX(item.x), projectY(item.y), item.kind,
      item.kind ? scene.itemIcons?.[item.kind] : null);
  }
  // Painter's order uses *visual* feet, not authoritative turn positions.
  // A half-tile walk may change which Pokémon is in front without moving
  // combat state or disclosing actors from unrevealed cells.
  type VisibleActor = {
    readonly kind: "hero" | "enemy" | "follower";
    readonly index: number;
    readonly x: number;
    readonly y: number;
  };
  const actors: VisibleActor[] = [];
  for (const [index, enemy] of scene.enemies.entries()) {
    if (!inCamera(enemy) || rows[enemy.y]?.[enemy.x] === "?" ||
        (rows[enemy.y]?.[enemy.x] === "#" && !(enemy.x>0&&enemy.y>0&&enemy.x<scene.width-1&&enemy.y<scene.height-1))) continue;
    const offset = scene.enemyVisualOffsets?.[index];
    actors.push({
      kind: "enemy", index,
      x: enemy.x + (offset?.x ?? 0), y: enemy.y + (offset?.y ?? 0),
    });
  }
  for (const [index, follower] of (scene.followers ?? []).entries()) {
    const tileX = Math.round(follower.x), tileY = Math.round(follower.y);
    if (!inCamera({ x: tileX, y: tileY }) || rows[tileY]?.[tileX] === "?" ||
        (rows[tileY]?.[tileX] === "#" && !(tileX>0&&tileY>0&&tileX<scene.width-1&&tileY<scene.height-1))) continue;
    actors.push({ kind: "follower", index, x: follower.x, y: follower.y });
  }
  // Authoritative leader positions may be inside a disclosed interior wall.
  if (inCamera(scene.hero) && rows[scene.hero.y]?.[scene.hero.x] !== "?" &&
      (rows[scene.hero.y]?.[scene.hero.x] !== "#" || (scene.hero.x>0&&scene.hero.y>0&&scene.hero.x<scene.width-1&&scene.hero.y<scene.height-1))) {
    actors.push({
      kind: "hero", index: -1,
      x: scene.hero.x + (scene.heroVisualOffset?.x ?? 0),
      y: scene.hero.y + (scene.heroVisualOffset?.y ?? 0),
    });
  }
  actors.sort((a, b) => a.y - b.y || a.x - b.x ||
    (a.kind === b.kind ? a.index - b.index : a.kind === "hero" ? 1 : -1));
  for (const actor of actors) {
    const left = projectX(actor.x);
    const top = projectY(actor.y);
    if (actor.kind === "hero") {
      // The highlight stays under the feet rather than crossing the sprite.
      rect(ctx, palette.glow, left + 10, top + 30, 12, 1);
      const icon = scene.heroIcon;
      if (scene.heroAnimationFrame) {
        const frame = scene.heroAnimationFrame;
        drawActorShadow(ctx, left, top, frame.canvasWidth ?? frame.width);
        drawActorFrame(ctx, frame, left, top);
      } else if (icon?.complete && icon.naturalWidth > 0) {
        drawActorShadow(ctx, left, top, icon.naturalWidth);
        ctx.drawImage(icon, left + 2, top + 1, 28, 28);
      } else drawHero(ctx, left, top);
      continue;
    }
    if (actor.kind === "follower") {
      const follower = scene.followers?.[actor.index];
      if (!follower) continue;
      const lift = Math.max(0, Math.min(64, follower.liftPx ?? 0));
      const dx = Math.max(-64, Math.min(64, follower.offsetXPx ?? 0));
      const dy = Math.max(-64, Math.min(64, follower.offsetYPx ?? 0));
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, follower.opacity ?? 1));
      if (follower.frame) {
        drawActorShadow(ctx, left, top, follower.frame.canvasWidth ?? follower.frame.width);
        drawActorFrame(ctx, follower.frame, left + dx, top + dy - lift);
      } else if (follower.icon?.complete && follower.icon.naturalWidth > 0) {
        drawActorShadow(ctx, left, top, follower.icon.naturalWidth);
        ctx.drawImage(follower.icon, left + 2 + dx, top + 1 + dy - lift, 28, 28);
      }
      ctx.restore();
      continue;
    }
    const enemy = scene.enemies[actor.index];
    if (!enemy) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, scene.enemyVisualAlpha?.[actor.index] ?? 1));
    const frame = scene.enemyAnimationFrames?.[actor.index];
    const icon = scene.enemyIcons?.[actor.index];
    if (frame) {
      drawActorShadow(ctx, left, top, frame.canvasWidth ?? frame.width);
      drawActorFrame(ctx, frame, left, top);
    } else if (icon?.complete && icon.naturalWidth > 0) {
      drawActorShadow(ctx, left, top, icon.naturalWidth);
      ctx.drawImage(icon, left + 2, top + 1, 28, 28);
    } else drawEnemy(ctx, left, top, actor.index);
    if (typeof enemy.hp === "number" && enemy.hp > 0 &&
        typeof enemy.maxHp === "number" && enemy.maxHp > 0) {
      rect(ctx, "#281d25", left + 5, top + 2, 22, 3);
      rect(ctx, "#e37b79", left + 6, top + 3,
        Math.round(20 * Math.max(0, Math.min(1, enemy.hp / enemy.maxHp))), 1);
    }
    ctx.restore();
  }
  ctx.restore();
  // Preserve the 24px terrain sampling contract across calls and tests.
  ctx.imageSmoothingEnabled = false;
}

/** Full-floor discovery map: unknown tiles remain opaque and all actors are
 * sourced only from server-projected, fog-filtered objects. */
export function paintDungeonMinimap(canvas: HTMLCanvasElement, scene: DungeonMapScene): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const scale = 3;
  const palette = THEMES[scene.biome ?? "overgrown"];
  if (canvas.width !== scene.width * scale) canvas.width = scene.width * scale;
  if (canvas.height !== scene.height * scale) canvas.height = scene.height * scale;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < scene.height; y++) for (let x = 0; x < scene.width; x++) {
    const cell = scene.rows[y]?.[x] ?? "?";
    rect(ctx, cell === "?" ? palette.fog : cell === "#" ? palette.stoneDark :
      cell === ">" ? palette.glow : cell === "w" ? "#245b89" : cell === "l" ? "#e05b26" : palette.grain, x * scale, y * scale, scale, scale);
  }
  for (const item of scene.items ?? []) if (scene.rows[item.y]?.[item.x] !== "?" &&
      scene.rows[item.y]?.[item.x] !== "#")
    rect(ctx, "#83aff3", item.x * scale, item.y * scale, scale, scale);
  for (const enemy of scene.enemies) if (scene.rows[enemy.y]?.[enemy.x] !== "?" &&
      (scene.rows[enemy.y]?.[enemy.x] !== "#" || (enemy.x>0&&enemy.y>0&&enemy.x<scene.width-1&&enemy.y<scene.height-1)))
    rect(ctx, "#e68f84", enemy.x * scale, enemy.y * scale, scale, scale);
  const hero = scene.hero;
  if (scene.rows[hero.y]?.[hero.x] !== "?" && (scene.rows[hero.y]?.[hero.x] !== "#" || (hero.x>0&&hero.y>0&&hero.x<scene.width-1&&hero.y<scene.height-1)))
    rect(ctx, "#f5e7af", hero.x * scale, hero.y * scale, scale, scale);
}
