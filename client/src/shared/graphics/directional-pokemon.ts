/** Authentic eight-direction PMDCollab overworld animation loader for Arena species.
 * All other species use pre-synced, same-origin PMD atlases and AnimData.xml.
 * No static battle portrait is ever treated as an overworld/walking sprite.
 */
import { pmdActionFor, pmdDirectionRow, pmdFrame, pmdGroundInset, prewarmPmdGroundInsets, type PmdAction, type PmdAtlasInfo } from "./pmd-atlas.js";
interface DirectionalActor {
  readonly x: number;
  readonly y: number;
  readonly facing: number;
  readonly animation: string;
  readonly distanceWalked: number;
  readonly animationLeft: number;
}

interface DirectionalPose {
  readonly x: number;
  readonly y: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly tilt: number;
}

export type RemoteAnimation = { info:PmdAtlasInfo; image:HTMLImageElement };
type Entry = {state:"loading"|"ready"|"failed"; at:number; actions:Partial<Record<PmdAction,RemoteAnimation>>; completed:Promise<boolean>};
export const PMD_SOURCE_REVISION = "d72890816adf4952c5177779a985c7c3f962a9c1";
export const arenaPmdSpriteRoot = (dex:number):string|null =>
  Number.isSafeInteger(dex)&&dex>0&&dex<=2000
    ? `/dungeon/pmd/remote/${String(dex).padStart(4,"0")}`
    : null;
/** Read only explicit source frame metadata; never infer a grid from portrait dimensions. */
export function parseArenaPmdAnimData(xml:string):Partial<Record<PmdAction,PmdAtlasInfo>> {
 const found:Partial<Record<PmdAction,PmdAtlasInfo>>={};
 if(typeof xml!=="string"||xml.length>200000)return found;
 const all=[...xml.matchAll(/<Anim>([\s\S]*?)<\/Anim>/g)].map(x=>x[1] ?? "");
 const actions:PmdAction[]=["Idle","Walk","Attack","Hurt","Faint"];
 for(const action of actions){
  const body=all.find(x=>new RegExp(`<Name>\\s*${action}\\s*<\\/Name>`).test(x));
  if(!body||/<CopyOf>/.test(body))continue;
  const w=Number(body.match(/<FrameWidth>\s*(\d+)\s*<\/FrameWidth>/)?.[1]);
  const h=Number(body.match(/<FrameHeight>\s*(\d+)\s*<\/FrameHeight>/)?.[1]);
  const durations=[...(body.match(/<Durations>([\s\S]*?)<\/Durations>/)?.[1]??"").matchAll(/<Duration>\s*(\d+)\s*<\/Duration>/g)].map(m=>Number(m[1]));
  if(w>=8&&w<=256&&h>=8&&h<=256&&durations.length>=1&&durations.length<=48&&durations.every(n=>n>0&&n<=300))found[action]={frameWidth:w,frameHeight:h,durations};
 }
 return found;
}
/** Per-actor animation state is presentation only; no client-owned combat changes. */
export class ArenaDirectionalPokemon {
  private readonly entries = new Map<number, Entry>();
  private disposed = false;
  public dispose(): void { this.disposed = true; this.entries.clear(); }

  /** Start a single source-pinned fetch per dex; no guessed or generated frames. */
  public request(dex: number): Entry | null {
    const root = arenaPmdSpriteRoot(dex);
    if (!root || this.disposed) return null;
    const prior = this.entries.get(dex);
    if (prior && (prior.state !== "failed" || Date.now() - prior.at < 15_000))
      return prior;
    const entry: Entry = {
      state: "loading", at: Date.now(), actions: {}, completed: Promise.resolve(false),
    };
    this.entries.set(dex, entry);
    entry.completed = this.fetchEntry(root, entry);
    while (this.entries.size > 16) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
    return entry;
  }

  /** Only resolve true when BOTH genuine Idle and Walk atlases are decoded. */
  public async preload(dex: number): Promise<boolean> {
    const entry = this.request(dex);
    return entry !== null && await entry.completed;
  }

  private async readMetadata(root: string): Promise<string> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch(root + "/AnimData.xml", {
        signal: controller.signal,
        mode: "cors",
      });
      if (!response.ok) throw new Error("pmd-metadata-unavailable");
      const payload = await response.text();
      if (payload.length > 200_000) throw new Error("pmd-metadata-too-large");
      return payload;
    } finally { clearTimeout(timeout); }
  }

  private imageAt(url: string): Promise<HTMLImageElement | null> {
    return new Promise(resolve => {
      const image = new Image();
      image.decoding = "async";
      image.crossOrigin = "anonymous";
      let settled = false;
      const done = (result: HTMLImageElement | null): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        image.onload = null;
        image.onerror = null;
        resolve(result);
      };
      const timeout = setTimeout(() => done(null), 12_000);
      image.onload = () => done(image);
      image.onerror = () => done(null);
      image.src = url;
    });
  }

  private async fetchEntry(root: string, entry: Entry): Promise<boolean> {
    try {
      // Production play must never fetch or generate external resources during a match.
      const infos = parseArenaPmdAnimData(await this.readMetadata(root));
      if (!infos.Idle || !infos.Walk) throw new Error("pmd-required-actions-missing");
      // All actions fetch in parallel to stay within the authenticated ready-room
      // barrier. Optional attacks/reactions fall back to ORIGINAL Idle artwork.
      await Promise.all((["Idle", "Walk", "Attack", "Hurt", "Faint"] as const).map(async action => {
        const info = infos[action];
        if (!info || this.disposed) return;
        const image = await this.imageAt(root + "/" + action + "-Anim.webp") ??
          await this.imageAt(root + "/" + action + "-Anim.png");
        if (!image || this.disposed ||
            image.naturalWidth !== info.frameWidth * info.durations.length ||
            image.naturalHeight !== info.frameHeight * 8) return;
        entry.actions[action] = { image, info };
        // Remote atlases use their verified AnimData dimensions and are warmed
        // during browser idle periods before the first direction change.
        prewarmPmdGroundInsets(image, info, () => !this.disposed);
      }));
      if (this.disposed || !entry.actions.Idle || !entry.actions.Walk) {
        entry.state = "failed"; entry.at = Date.now();
        return false;
      }
      entry.state = "ready";
      return true;
    } catch {
      entry.state = "failed";
      entry.at = Date.now();
      return false;
    }
  }

  public draw(ctx: CanvasRenderingContext2D, actor: DirectionalActor, dex: number, tick: number, pose?: DirectionalPose): boolean {
    const entry = this.request(dex);
    if (entry?.state !== "ready") return false;
    const action = pmdActionFor(actor.animation);
    const atlas = entry.actions[action] ?? entry.actions.Idle;
    if (!atlas) return false;
    const frame = pmdFrame(atlas.info, entry.actions[action] ? action : "Idle", actor, tick);
    const row = pmdDirectionRow(actor.facing);
    const scale = Math.min(2.85, 125 / Math.max(atlas.info.frameWidth, atlas.info.frameHeight));
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // Bottom-align the original atlas with the actor ground contact instead of centering it mid-air.
    const bottomPadding = pmdGroundInset(atlas.image, frame, row, atlas.info.frameWidth, atlas.info.frameHeight);
    ctx.translate(actor.x + (pose?.x ?? 0), actor.y + 15 + bottomPadding * scale - atlas.info.frameHeight * scale / 2 + (pose?.y ?? 0));
    if (pose) { ctx.scale(pose.scaleX, pose.scaleY); ctx.rotate(pose.tilt); }
    ctx.drawImage(atlas.image, frame * atlas.info.frameWidth, row * atlas.info.frameHeight,
      atlas.info.frameWidth, atlas.info.frameHeight,
      -atlas.info.frameWidth * scale / 2, -atlas.info.frameHeight * scale / 2,
      atlas.info.frameWidth * scale, atlas.info.frameHeight * scale);
    ctx.restore();
    return true;
  }

  /** Raw original PMDCollab cell for other Mondria Canvas2D modes.
   * Uses the same verified sheets, direction rows and frame timing as Arena.
   * Unlike the battle renderer, it does not apply arena-specific transforms.
   */
  public sourceFrame(
    dex: number, action: PmdAction, directionRow: number, elapsedMs: number,
  ): { readonly image: HTMLImageElement; readonly sourceX: number; readonly sourceY: number;
       readonly width: number; readonly height: number; readonly groundInset: number } | null {
    const entry = this.request(dex);
    if (entry?.state !== "ready") return null;
    const atlas = entry.actions[action] ?? entry.actions.Idle;
    if (!atlas) return null;
    const actualAction = entry.actions[action] ? action : "Idle";
    const time = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
    const ticks = time * 60 / 1000;
    const frame = pmdFrame(atlas.info, actualAction, {
      distanceWalked: ticks * 3,
      animationLeft: actualAction === "Attack" ? Math.max(0, 0.28 - time / 1000) :
        actualAction === "Hurt" ? Math.max(0, 0.26 - time / 1000) : 0,
    }, ticks / 2);
    const row = Number.isFinite(directionRow) ?
      Math.max(0, Math.min(7, Math.round(directionRow))) : 0;
    return {
      image: atlas.image,
      sourceX: frame * atlas.info.frameWidth,
      sourceY: row * atlas.info.frameHeight,
      width: atlas.info.frameWidth,
      height: atlas.info.frameHeight,
      groundInset: pmdGroundInset(atlas.image, frame, row,
        atlas.info.frameWidth, atlas.info.frameHeight),
    };
  }

  public status(dex: number): "loading" | "ready" | "failed" {
    return this.entries.get(dex)?.state ?? "loading";
  }
}
