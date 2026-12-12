export interface TownSocket {
  owner: object;
  playerId: number;
  live: () => boolean;
  send: (event: Record<string, unknown>) => void;
  loadAvatar: () => Promise<{ name: string; species: number; level?: number } | null>;
  /** Authenticated, persisted dungeon clear prefix, never a browser preview. */
  loadStoryProgress?: () => Promise<number | null>;
  /** Private first-rescue reunion must be acknowledged before first Square visit. */
  loadStoryFlags?: () => Promise<ReadonlySet<string>>;
}

export interface PmdoPresenceSocket {
  readonly owner:object;
  readonly playerId:number;
  /** Server-issued Square exit; ignored for all in-session movement. */
  readonly entryMapId?:string;
  readonly live:()=>boolean;
  readonly loadAvatar:()=>Promise<{name:string;species:number;level?:number}|null>;
  readonly loadNpcFlags?:()=>Promise<ReadonlySet<string>>;
  /** Production entry is server-verified; no client-supplied stage or spawn. */
  readonly loadStoryProgress?:()=>Promise<number|null>;
  readonly grantStoryFlag?:(flag:string)=>Promise<boolean>;
  readonly loadInventory?:()=>Promise<{items:readonly {itemId:number;quantity:number}[];truncated:boolean}>;
  readonly send:(event:Record<string,unknown>)=>void;
}

/** Exact, identity-free request to enter the installed Base Camp region
 * directly after the private first-rescue story. The ground presence service
 * MUST still validate the authenticated player's cleared prefix and scene flag.
 */
export function isDirectBaseCampJoin(raw: string): boolean {
  if (typeof raw !== "string" || raw.length > 100) return false;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return false; }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return false;
  const v = parsed as Record<string, unknown>;
  return v.kind === "pmdo-ground" && v.version === 1 && v.action === "join" &&
    Object.keys(v).length === 3 &&
    ["kind", "version", "action"].every(key => Object.hasOwn(v, key));
}
