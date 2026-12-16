/** Client-facing projection; independent of server-internal dungeon geometry. */
export interface DungeonTeamMember {
 readonly role:"companion"|"player";readonly playerId?:number;readonly speciesId:number;
 readonly dungeonLevel:number;readonly dungeonExperience:number;readonly expLevelStart?:number;readonly expNextLevel?:number|null;readonly hp?:number;readonly maxHp?:number;
}
export interface DungeonLearningMove {readonly moveId:number;readonly name:string;readonly pp:number;readonly maxPp:number;readonly enabled?:boolean}
export interface DungeonLearningMember {
 readonly role:string;readonly slots:readonly DungeonLearningMove[];readonly linkMask?:number;
 readonly pendingCount:number;readonly deferredCount:number;readonly offer?:DungeonLearningMove;
}
export interface DungeonView {
  readonly version: 1;
  readonly wallActorsEnabled?:true;
  readonly originalMovesEnabled?:true;
  readonly heroLinkMask?:number;
  readonly steelBossRetry?:true;
  readonly steelBossBattle?:true;
  readonly recruitment?:{readonly enabled:boolean;readonly reason:"story-locked"|"dungeon-disabled"|"actor-support-pending"|"ordinary-pilot";readonly entryMaxMembers:1|3|4};
  readonly moveLearning?:readonly DungeonLearningMember[];
  readonly teamIQ?: readonly {readonly role:string;readonly points:number;readonly skills:readonly {readonly id:number;readonly required:number;readonly group:number;readonly symbol:string;readonly enabled:boolean;readonly integrated:boolean}[]}[];
  readonly reserveTactics?:readonly {readonly role:string;readonly selected:number;readonly available:readonly {readonly id:number;readonly level:number;readonly targetsLeader:boolean}[]}[];
  readonly companionTactics?:{readonly selected:number;readonly available:readonly {readonly id:number;readonly level:number;readonly targetsLeader:boolean}[]};
  readonly runId: string;
  readonly dungeonId: string;
  readonly status: "active" | "cleared" | "fainted" | "abandoned";
  readonly floorNumber: number;
  readonly totalFloors: number;
  readonly turn: number;
  readonly revision: number;
  readonly belly: number;
  readonly bagCapacity?:20;
  readonly hero: { readonly x: number; readonly y: number;
    readonly speciesId: number; readonly dungeonLevel: number; readonly dungeonExperience?:number;
    readonly expLevelStart?:number; readonly expNextLevel?:number|null;
    readonly hp: number; readonly maxHp: number;
    readonly moves: readonly { readonly name: string; readonly pp: number;
      readonly maxPp: number }[] };
  readonly teamProgress?:readonly DungeonTeamMember[];
  readonly recruitOffer?:{readonly id:string;readonly name:string;readonly speciesId:number};
  readonly starterHeldSeeds?:{readonly hero:""|"reviver-seed"|"plain-seed";readonly companion:""|"reviver-seed"|"plain-seed"};
  readonly reserveActors?:readonly {readonly heldSeed?:"reviver-seed"|"plain-seed";readonly id:string;readonly name:string;readonly speciesId:number;readonly dungeonLevel:number;readonly dungeonExperience:number;readonly hp:number;readonly maxHp:number;readonly position:{readonly x:number;readonly y:number}|null;readonly moves:readonly {readonly moveId:number;readonly pp:number;readonly maxPp:number}[]}[];
  readonly companionPosition?:{readonly x:number;readonly y:number}|null;
  readonly floor: { readonly width: number; readonly height: number;
    readonly rows: readonly string[] };
  readonly visibleEnemies: readonly { readonly id: string;
    readonly x: number; readonly y: number; readonly hp: number;
    readonly maxHp?: number; readonly speciesId?: number; readonly boss?: boolean }[];
  readonly visibleItems: readonly { readonly id: string;
    readonly kind: string; readonly x: number; readonly y: number }[];
  readonly rescueTarget?: { readonly x: number; readonly y: number } & (
    | { readonly speciesId: 10; readonly id: "caterpie" }
    | { readonly speciesId: 81; readonly id: "magnemite" }
    | { readonly speciesId: 50; readonly id: "diglett" }
    | { readonly speciesId: 11; readonly id: "metapod" }
    | { readonly speciesId: 189; readonly id: "jumpluff" }
    | { readonly speciesId: 275; readonly id: "shiftry" }
    | { readonly speciesId: 178; readonly id: "xatu" }
  );
  readonly encounter?: { readonly id: "skarmory-intro" | "magnemite-assist" | "meanies-intro" | "zapdos-abduction" | "zapdos-intro" | "alakazam-intervention" | "xatu-revelation" | "moltres-intro" | "moltres-truce" | "articuno-intro" | "articuno-truce"; readonly step: number; readonly totalSteps: 3 };
  readonly rescueAssistant?: { readonly x: number; readonly y: number } & (
    | { readonly id: "magnemite"; readonly speciesId: 81 }
    | { readonly id: "zapdos"; readonly speciesId: 145 }
    | { readonly id: "moltres"; readonly speciesId: 146 }
    | { readonly id: "articuno"; readonly speciesId: 144 }
  );
  readonly rescueCaptive?: { readonly id: "shiftry"; readonly speciesId: 275; readonly x: number; readonly y: number };
  readonly rescueVisitors?: readonly ({ readonly x: number; readonly y: number } & (
    | { readonly id: "alakazam"; readonly speciesId: 65 }
    | { readonly id: "charizard"; readonly speciesId: 6 }
    | { readonly id: "tyranitar"; readonly speciesId: 248 }
  ))[];
  readonly bag: readonly { readonly kind: "ration" | "healing-herb" | "pp-tonic" | "oran-berry" | "pecha-berry" | "rawst-berry" | "reviver-seed" | "plain-seed" | `gummi-${number}`;
    readonly quantity: number }[];
}

export type DungeonGameEvent =
  | { readonly kind: "session"; readonly view: DungeonView;
      readonly requestId?: string }
  | { readonly kind: "turn"; readonly view: DungeonView;
      readonly accepted: boolean; readonly closed: boolean;
      readonly requestId: string; readonly reason?: string }
  | { readonly kind: "abandon"; readonly status: "abandoned";
      readonly requestId: string; readonly revision: number }
  | { readonly kind: "error"; readonly requestId: string;
      readonly code: string };

export type DungeonUiAction =
  | {readonly type:"recruit-choice";readonly accept:boolean;readonly nickname:string;readonly expectedRevision:number}
  | {readonly type:"iq-skill";readonly role:string;readonly skillId:number;readonly enabled:boolean;readonly expectedRevision:number}
  | {readonly type:"eat-gummi";readonly role:string;readonly itemId:number;readonly expectedRevision:number}
  | {readonly type:"pickup-item";readonly expectedRevision:number}
  | {readonly type:"drop-item"|"swap-item";readonly kind:string;readonly expectedRevision:number}
  | {readonly type:"reserve-held-seed";readonly role:string;readonly kind:""|"reviver-seed"|"plain-seed";readonly expectedRevision:number}
  | {readonly type:"reserve-tactic";readonly role:string;readonly tacticId:number;readonly expectedRevision:number}
  | {readonly type:"companion-tactic";readonly tacticId:number;readonly expectedRevision:number}
  | {readonly type:"reserve-move-enabled";readonly role:string;readonly moveId:number;readonly enabled:boolean;readonly expectedRevision:number}
  | {readonly type:"companion-move-enabled";readonly moveId:number;readonly enabled:boolean;readonly expectedRevision:number}
  | {readonly type:"learn-move";readonly role:string;readonly moveId:number;readonly replaceSlot:number;readonly expectedRevision:number}
  | { readonly type: "scene-next"; readonly expectedStep: number; readonly expectedRevision: number }
  | { readonly type: "walk" | "attack"; readonly dx: number; readonly dy: number;
      readonly expectedRevision: number }
  | { readonly type: "move"; readonly slot: number;
      readonly dx: number; readonly dy: number; readonly expectedRevision: number }
  | { readonly type: "use-item"; readonly kind: "ration" | "healing-herb" | "pp-tonic" | "oran-berry" | "pecha-berry" | "rawst-berry";
      readonly expectedRevision: number }
  | { readonly type: "wait" | "stairs"; readonly expectedRevision: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REQUEST = /^[A-Za-z0-9_-]{1,48}$/;
const SUPPLIES = new Set(["ration", "healing-herb", "pp-tonic", "oran-berry", "pecha-berry", "rawst-berry", "reviver-seed", "plain-seed"]);
for(let id=86;id<=102;id++)SUPPLIES.add("gummi-"+id);
function obj(v: unknown): Record<string, unknown> | null {
  return v !== null && typeof v === "object" && !Array.isArray(v)
    ? v as Record<string, unknown> : null;
}
function int(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
}
/** Optional pair: legacy expeditions have neither; original progression has both. */
function validExpBounds(actor:Record<string,unknown>):boolean{
 const {dungeonLevel:level,dungeonExperience:xp,expLevelStart:start,expNextLevel:next}=actor;
 if(start===undefined&&next===undefined)return true;
 if(!int(level,1,100)||!int(xp,0,9_999_999)||!int(start,0,9_999_999)||xp<start)return false;
 return level===100?next===null:int(next,start,9_999_999);
}
function position(value: unknown, width: number, height: number) {
  const v = obj(value);
  return v !== null && int(v.x, 0, width - 1) && int(v.y, 0, height - 1);
}
function parseView(input: unknown): DungeonView | null {
  const v = obj(input);
  if (!v || v.version !== 1 || (v.originalMovesEnabled!==undefined&&v.originalMovesEnabled!==true) || (v.wallActorsEnabled!==undefined&&v.wallActorsEnabled!==true) || typeof v.runId !== "string" ||
      !UUID.test(v.runId) || typeof v.dungeonId !== "string" ||
      v.dungeonId.length > 90 || !["active", "cleared", "fainted", "abandoned"].includes(String(v.status)) ||
      !int(v.revision, 0, 1_999_999_999) || !int(v.turn, 0, 2_000_000_000) ||
      !int(v.floorNumber, 1, 100) || !int(v.totalFloors, 1, 100) ||
      !int(v.belly, 0, 1000)) return null;
  if((v.steelBossRetry!==undefined||v.steelBossBattle!==undefined)&&(v.dungeonId!=="mt-steel"||(v.steelBossRetry!==undefined&&v.steelBossRetry!==true)||(v.steelBossBattle!==undefined&&(v.steelBossBattle!==true||v.floorNumber!==9))))return null;
  const floor = obj(v.floor), hero = obj(v.hero);
  if (!floor || !int(floor.width, 1, 64) || !int(floor.height, 1, 64) ||
      !Array.isArray(floor.rows) || floor.rows.length !== floor.height ||
      !floor.rows.every(row => typeof row === "string" &&
        row.length === floor.width && /^[?#.>wl]+$/.test(row)) ||
      Object.hasOwn(floor, "redSecondaryTerrain") ||
      !hero || !position(hero, floor.width, floor.height) ||
      !int(hero.hp, 0, 100_000) || !int(hero.maxHp, 1, 100_000) ||
      !int(hero.speciesId, 1, 2000) ||
      !int(hero.dungeonLevel, 0, 100) ||
      (hero.dungeonExperience!==undefined&&!int(hero.dungeonExperience,0,2_000_000_000)) ||
      !validExpBounds(hero) ||
      !Array.isArray(hero.moves) || hero.moves.length > 4 ||
      !hero.moves.every(move => { const m = obj(move); return m &&
        typeof m.name === "string" && m.name.length > 0 && m.name.length <= 80 &&
        int(m.pp, 0, 99) && int(m.maxPp, 0, 99); }) ||
      !Array.isArray(v.visibleEnemies) || v.visibleEnemies.length > 128 ||
      !v.visibleEnemies.every(enemy => { const e = obj(enemy); return e &&
        position(e, floor.width as number, floor.height as number) &&
        typeof e.id === "string" && e.id.length <= 90 && int(e.hp, 0, 100_000) &&
        (e.maxHp === undefined || int(e.maxHp, 1, 100_000)) &&
        (e.speciesId === undefined || int(e.speciesId, 1, 2000)) &&
        (e.boss === undefined || typeof e.boss === "boolean"); }) ||
      !Array.isArray(v.visibleItems) || v.visibleItems.length > 128 ||
      !v.visibleItems.every(item => { const i = obj(item); return i &&
        position(i, floor.width as number, floor.height as number) &&
        typeof i.id === "string" && i.id.length <= 90 &&
        typeof i.kind === "string" && SUPPLIES.has(i.kind); }) ||
      (v.bagCapacity!==undefined&&v.bagCapacity!==20) || !Array.isArray(v.bag) || v.bag.length > (v.bagCapacity===20?20:12) ||
      !v.bag.every(item => { const i = obj(item); return i &&
        typeof i.kind === "string" && SUPPLIES.has(i.kind) &&
        int(i.quantity, 1, v.bagCapacity===20?20:999); })) return null;
  if(v.bagCapacity===20&&(new Set(v.bag.map(item=>obj(item)!.kind)).size!==v.bag.length||v.bag.reduce((n,item)=>n+Number(obj(item)!.quantity),0)>20))return null;
  if(v.heroLinkMask!==undefined&&(!v.originalMovesEnabled||!int(v.heroLinkMask,0,14)||(Number(v.heroLinkMask)&1)!==0||(Number(v.heroLinkMask)>>hero.moves.length)!==0))return null;
  if(v.starterHeldSeeds!==undefined){const held=obj(v.starterHeldSeeds);if(v.originalMovesEnabled!==true||!held||Object.keys(held).length!==2||!["","reviver-seed","plain-seed"].includes(String(held.hero))||!["","reviver-seed","plain-seed"].includes(String(held.companion))||typeof held.hero!=="string"||typeof held.companion!=="string")return null;}
  if(v.reserveActors!==undefined){
    if(!Array.isArray(v.reserveActors)||v.reserveActors.length>2||!v.reserveActors.every(raw=>{
      const a=obj(raw);return a&&(a.heldSeed===undefined||a.heldSeed==="reviver-seed"||a.heldSeed==="plain-seed")&&(a.id==="story-magnemite"||typeof a.id==="string"&&UUID.test(a.id))&&typeof a.name==="string"&&a.name.length<=20&&[81,19,29,100,261,239,311,312,21,263,304,343,74,236,307,374,127].includes(Number(a.speciesId))&&int(a.dungeonLevel,1,100)&&int(a.dungeonExperience,0,9_999_999)&&int(a.maxHp,1,999)&&int(a.hp,0,a.maxHp)&& (a.position===null||position(a.position,floor.width as number,floor.height as number))&&Array.isArray(a.moves)&&a.moves.length<=4&&a.moves.every(raw=>{const m=obj(raw);return m&&int(m.moveId,1,412)&&int(m.maxPp,1,99)&&int(m.pp,0,m.maxPp);});
    }))return null;
  }
  if(v.recruitOffer!==undefined){
    const a=obj(v.recruitOffer);
    if(!a||typeof a.id!=="string"||!UUID.test(a.id)||typeof a.name!=="string"||a.name.length<1||a.name.length>20||![19,29,100,261,239,311,312,21,263,304,343,74,236,307,374,127].includes(Number(a.speciesId))||v.status!=="active")return null;
  }
  if(v.recruitment!==undefined){
    const r=obj(v.recruitment);
    if(!r||typeof r.enabled!=="boolean"||r.enabled!==(r.reason==="ordinary-pilot")||(r.reason!=="story-locked"&&r.reason!=="dungeon-disabled"&&r.reason!=="actor-support-pending"&&r.reason!=="ordinary-pilot")||(r.entryMaxMembers!==1&&r.entryMaxMembers!==3&&r.entryMaxMembers!==4))return null;
  }
  if(v.teamIQ!==undefined){
    if(!Array.isArray(v.teamIQ)||(v.teamIQ.length<2||v.teamIQ.length>4)||!Array.isArray(v.teamProgress)||!v.teamProgress.some(m=>obj(m)?.role==="companion"))return null;
    const requirements=[9999,105,1,1,500,100,2,40,25,200,10,125,400,990,140,800,250,160,70,600,300,1,1,1];
    const groups=[9999,4,1,2,4,4,6,7,8,9,9,9,10,10,11,11,14,14,14,16,16,9,17,6];
    const roles=new Set<string>();
    for(const raw of v.teamIQ){
      const member=obj(raw);
      if(!member||typeof member.role!=="string"||roles.has(member.role)||!int(member.points,1,999)||!Array.isArray(member.skills)||member.skills.length>23)return null;
      const reserve=member.role!=="hero"&&member.role!=="companion";
      if(reserve&&(!Array.isArray(v.reserveActors)||!v.reserveActors.some(raw=>{const a=obj(raw);return a?.id===member.role&&typeof a.hp==="number"&&a.hp>0;})))return null;
      roles.add(member.role);
      const ids=new Set<number>(),enabledGroups=new Set<number>(),points=member.points;
      for(const rawSkill of member.skills){
        const a=obj(rawSkill);
        if(!a||!int(a.id,1,23)||ids.has(a.id)||a.required!==requirements[a.id]||requirements[a.id]>points||a.group!==groups[a.id]||typeof a.symbol!=="string"||!/^IQ_[A-Z_]{1,40}$/.test(a.symbol)||typeof a.enabled!=="boolean"||a.integrated!==(reserve?[5,11,17,18,21,22,23].includes(a.id):([5,17,18,22].includes(a.id)||(member.role==="hero"&&a.id===16)||(member.role==="companion"&&[6,11,21,23].includes(a.id)))))return null;
        ids.add(a.id);
        if(a.enabled){if(enabledGroups.has(groups[a.id]))return null;enabledGroups.add(groups[a.id]);}
      }
      if(ids.size!==requirements.filter(n=>n<=points).length)return null;
    }
    if(!roles.has("hero")||!roles.has("companion")||(Array.isArray(v.reserveActors)&&v.reserveActors.some(raw=>{const a=obj(raw);return a&&typeof a.hp==="number"&&a.hp>0&&typeof a.id==="string"&&!roles.has(a.id);})))return null;
  }
  if(v.companionTactics!==undefined){
    const t=obj(v.companionTactics),member=Array.isArray(v.teamProgress)?v.teamProgress.map(obj).find(m=>m?.role==="companion"):undefined;
    const req:Record<number,number>={0:1,1:25,2:1,3:1,6:35,7:40,8:20,9:15,10:10};
    if(!t||!member||!int(member.dungeonLevel,1,100)||!int(t.selected,0,10)||!Array.isArray(t.available)||t.available.length<1||t.available.length>9)return null;
    const level=member.dungeonLevel,ids=new Set<number>();
    for(const row of t.available){
      const a=obj(row);
      if(!a||!int(a.id,0,10)||ids.has(a.id)||!Object.hasOwn(req,a.id)||req[a.id]!==a.level||req[a.id]>level||
        a.targetsLeader!==[0,6,7,8,10].includes(a.id))return null;
      ids.add(a.id);
    }
    if(!ids.has(t.selected)||ids.size!==Object.values(req).filter(n=>n<=level).length)return null;
  }
  if(v.reserveTactics!==undefined){
    if(!Array.isArray(v.reserveTactics)||v.reserveTactics.length<1||v.reserveTactics.length>2||!Array.isArray(v.reserveActors))return null;
    const req:Record<number,number>={0:1,1:25,2:1,3:1,6:35,7:40,8:20,9:15,10:10};
    const roles=new Set<string>();
    for(const raw of v.reserveTactics){
      const t=obj(raw),member=v.reserveActors.map(obj).find(a=>a?.id===t?.role);
      if(!t||typeof t.role!=="string"||roles.has(t.role)||!member||typeof member.hp!=="number"||member.hp<=0||!int(member.dungeonLevel,1,100)||!int(t.selected,0,10)||!Array.isArray(t.available)||t.available.length<1||t.available.length>9)return null;
      const level=member.dungeonLevel,ids=new Set<number>();
      for(const row of t.available){
        const a=obj(row);
        if(!a||!int(a.id,0,10)||ids.has(a.id)||!Object.hasOwn(req,a.id)||req[a.id]!==a.level||req[a.id]>level||a.targetsLeader!==[0,6,7,8,10].includes(a.id))return null;
        ids.add(a.id);
      }
      if(!ids.has(t.selected)||ids.size!==Object.values(req).filter(n=>n<=level).length)return null;
      roles.add(t.role);
    }
    if(v.reserveActors.some(raw=>{const a=obj(raw);return a&&typeof a.hp==="number"&&a.hp>0&&typeof a.id==="string"&&!roles.has(a.id);}))return null;
  }
  if(v.moveLearning!==undefined){
    if(v.originalMovesEnabled!==true||!Array.isArray(v.moveLearning)||v.moveLearning.length<1||v.moveLearning.length>4)return null;
    const roles=new Set<string>();
    const validMove=(raw:unknown):boolean=>{const m=obj(raw);return !!m&&int(m.moveId,1,412)&&typeof m.name==="string"&&m.name.length>0&&m.name.length<=80&&int(m.maxPp,1,99)&&int(m.pp,0,m.maxPp);};
    for(const raw of v.moveLearning){
      const m=obj(raw);
      if(!m||typeof m.role!=="string"||roles.has(m.role)||!Array.isArray(m.slots)||m.slots.length>4||
       (m.linkMask!==undefined&&(m.role!=="companion"||!int(m.linkMask,0,14)||(Number(m.linkMask)&1)!==0||(Number(m.linkMask)>>m.slots.length)!==0))||!m.slots.every(validMove)||m.slots.some(slot=>m.role!=="hero"?typeof obj(slot)!.enabled!=="boolean":obj(slot)!.enabled!==undefined)||new Set(m.slots.map(slot=>obj(slot)!.moveId)).size!==m.slots.length||
       !int(m.pendingCount,0,412)||!int(m.deferredCount,0,412)||
       (m.offer!==undefined&&(!validMove(m.offer)||m.pendingCount===0||m.slots.some(slot=>obj(slot)!.moveId===obj(m.offer)!.moveId))))return null;
      if(m.role!=="hero"&&m.role!=="companion"&&(!Array.isArray(v.reserveActors)||!v.reserveActors.some(raw=>{const a=obj(raw);return a?.id===m.role&&typeof a.hp==="number"&&a.hp>0;})))return null;
      roles.add(m.role);
    }
    if(!roles.has("hero")||(Array.isArray(v.reserveActors)&&v.reserveActors.some(raw=>{const a=obj(raw);return a&&typeof a.hp==="number"&&a.hp>0&&typeof a.id==="string"&&!roles.has(a.id);})))return null;
  }
  const interiorWall=(p:Record<string,unknown>)=>v.wallActorsEnabled===true&&Number(p.x)>0&&Number(p.y)>0&&Number(p.x)<Number(floor.width)-1&&Number(p.y)<Number(floor.height)-1;
  for(const raw of v.visibleEnemies as unknown[]){const p=obj(raw)!;const tile=(floor.rows as string[])[p.y as number]?.[p.x as number];if(tile==="#"&&!interiorWall(p))return null;}
  if (v.rescueTarget !== undefined) {
    const target = obj(v.rescueTarget);
    if (!target || !position(target, floor.width as number, floor.height as number) ||
        !((target.id === "caterpie" && target.speciesId === 10 &&
            v.dungeonId === "tiny-woods") ||
          (target.id === "magnemite" && target.speciesId === 81 &&
            v.dungeonId === "thunderwave-cave") ||
          (target.id === "diglett" && target.speciesId === 50 &&
            v.dungeonId === "mt-steel") ||
          (target.id === "metapod" && target.speciesId === 11 &&
            v.dungeonId === "sinister-woods" && v.totalFloors === 13) ||
          (target.id === "jumpluff" && target.speciesId === 189 &&
            v.dungeonId === "silent-chasm" && v.totalFloors === 9) ||
          (target.id === "shiftry" && target.speciesId === 275 &&
            v.dungeonId === "mt-thunder-peak" && v.totalFloors === 3) ||
          (target.id === "xatu" && target.speciesId === 178 &&
            v.dungeonId === "great-canyon" && v.totalFloors === 12)) ||
        v.floorNumber !== v.totalFloors ||
        v.status !== "active" ||
        (floor.rows as string[])[target.y as number]?.[target.x as number] !== "." ||
        Object.keys(target).some(key => !["x", "y", "id", "speciesId"].includes(key))) return null;
  }
  if (v.encounter !== undefined) {
    const scene = obj(v.encounter);
    if (!scene || Object.keys(scene).length !== 3 ||
        !(((scene.id === "skarmory-intro" || scene.id === "magnemite-assist") &&
          v.dungeonId === "mt-steel" && v.floorNumber === 9 && v.totalFloors === 9) ||
          (scene.id === "meanies-intro" && v.dungeonId === "sinister-woods" &&
            v.floorNumber === 13 && v.totalFloors === 13) ||
          (scene.id === "zapdos-abduction" && v.dungeonId === "silent-chasm" &&
            v.floorNumber === 9 && v.totalFloors === 9) ||
          ((scene.id === "zapdos-intro" || scene.id === "alakazam-intervention") && v.dungeonId === "mt-thunder-peak" &&
            v.floorNumber === 3 && v.totalFloors === 3) ||
          (scene.id === "xatu-revelation" && v.dungeonId === "great-canyon" &&
            v.floorNumber === 12 && v.totalFloors === 12) ||
          ((scene.id === "moltres-intro" || scene.id === "moltres-truce") && v.dungeonId === "mt-blaze-peak" &&
            v.floorNumber === 3 && v.totalFloors === 3) ||
          ((scene.id === "articuno-intro" || scene.id === "articuno-truce") && v.dungeonId === "frosty-grotto" &&
            v.floorNumber === 5 && v.totalFloors === 5)) ||
        scene.totalSteps !== 3 || !int(scene.step, 0, 2) ||
        v.status !== "active") return null;
  }
  if (v.rescueAssistant !== undefined) {
    const actor = obj(v.rescueAssistant), target = obj(v.rescueTarget);
    if ((actor?.id === "moltres" || actor?.id === "articuno") && [...v.visibleEnemies as Record<string,unknown>[], ...v.visibleItems as Record<string,unknown>[]].some(p => p.x === actor.x && p.y === actor.y)) return null;
    if (!actor || Object.keys(actor).length !== 4 ||
        !((actor.id === "magnemite" && actor.speciesId === 81 && v.dungeonId === "mt-steel" &&
          obj(v.encounter)?.id !== "skarmory-intro") ||
          (actor.id === "zapdos" && actor.speciesId === 145 && v.dungeonId === "silent-chasm" &&
            obj(v.encounter)?.id === "zapdos-abduction") ||
          (actor.id === "moltres" && actor.speciesId === 146 && v.dungeonId === "mt-blaze-peak" &&
            obj(v.encounter)?.id === "moltres-truce") ||
          (actor.id === "articuno" && actor.speciesId === 144 && v.dungeonId === "frosty-grotto" &&
            obj(v.encounter)?.id === "articuno-truce")) ||
        !position(actor, floor.width as number, floor.height as number) ||
        (actor.id === "articuno" ? v.floorNumber !== 5 || v.totalFloors !== 5 : actor.id === "moltres" ? v.floorNumber !== 3 || v.totalFloors !== 3 : v.floorNumber !== 9 || v.totalFloors !== 9) ||
        v.status !== "active" ||
        (floor.rows as string[])[actor.y as number]?.[actor.x as number] !== "." ||
        (target && target.x === actor.x && target.y === actor.y) ||
        (hero.x === actor.x && hero.y === actor.y)) return null;
  }
  if (v.rescueCaptive !== undefined) {
    const captive = obj(v.rescueCaptive);
    const actors = [hero, obj(v.rescueTarget), obj(v.rescueAssistant)];
    if (!captive || Object.keys(captive).length !== 4 ||
        captive.id !== "shiftry" || captive.speciesId !== 275 ||
        obj(v.encounter)?.id !== "zapdos-abduction" ||
        v.dungeonId !== "silent-chasm" || v.floorNumber !== 9 || v.totalFloors !== 9 ||
        v.status !== "active" || !position(captive, floor.width as number, floor.height as number) ||
        (floor.rows as string[])[captive.y as number]?.[captive.x as number] !== "." ||
        actors.some(actor => actor && actor.x === captive.x && actor.y === captive.y) ||
        (v.visibleEnemies as readonly Record<string,unknown>[]).some(enemy =>
          enemy.x === captive.x && enemy.y === captive.y) ||
        (v.visibleItems as readonly Record<string,unknown>[]).some(item =>
          item.x === captive.x && item.y === captive.y)) return null;
  }
  if (v.rescueVisitors !== undefined) {
    const visitors = v.rescueVisitors;
    if (obj(v.encounter)?.id !== "alakazam-intervention" || !Array.isArray(visitors) ||
        visitors.length < 1 || visitors.length > 3) return null;
    const occupied = [hero, obj(v.rescueTarget), ...(v.visibleEnemies as unknown[]).map(obj),
      ...(v.visibleItems as unknown[]).map(obj)];
    const ids = new Set<string>();
    for (const value of visitors) {
      const actor = obj(value);
      if (!actor || Object.keys(actor).length !== 4 ||
          !((actor.id === "alakazam" && actor.speciesId === 65) ||
            (actor.id === "charizard" && actor.speciesId === 6) ||
            (actor.id === "tyranitar" && actor.speciesId === 248)) ||
          ids.has(actor.id as string) || !position(actor, floor.width as number, floor.height as number) ||
          (floor.rows as string[])[actor.y as number]?.[actor.x as number] !== "." ||
          occupied.some(other => other && other.x === actor.x && other.y === actor.y)) return null;
      ids.add(actor.id as string);
      occupied.push(actor);
    }
  }
  if ((obj(v.encounter)?.id === "alakazam-intervention" || obj(v.encounter)?.id === "moltres-truce" || obj(v.encounter)?.id === "articuno-truce") &&
      (v.visibleEnemies as readonly Record<string,unknown>[]).some(enemy =>
        enemy.boss === true && typeof enemy.hp === "number" && enemy.hp > 0)) return null;
  if(v.teamProgress!==undefined){
    if(!Array.isArray(v.teamProgress)||v.teamProgress.length>3)return null;
    const ids=new Set<string>();
    for(const value of v.teamProgress){
      const m=obj(value);
      if(!m||!["companion","player"].includes(String(m.role))||!int(m.speciesId,1,2000)||
        !int(m.dungeonLevel,0,100)||!int(m.dungeonExperience,0,2_000_000_000)||!validExpBounds(m)||
        (m.role==="player"&&(!int(m.playerId,1,Number.MAX_SAFE_INTEGER)||!int(m.hp,0,100000)||!int(m.maxHp,1,100000)))||
        (m.role==="companion"&&m.playerId!==undefined)||
        ((m.hp!==undefined||m.maxHp!==undefined)&&(!int(m.hp,0,100000)||!int(m.maxHp,1,100000)||m.hp>m.maxHp))||
        Object.keys(m).some(k=>!["role","playerId","speciesId","dungeonLevel","dungeonExperience","expLevelStart","expNextLevel","hp","maxHp"].includes(k)))return null;
      const id=m.role+":"+String(m.playerId??0);
      if(ids.has(id))return null;ids.add(id);
    }
  }
  if(v.companionPosition!==undefined){
    if(!Array.isArray(v.teamProgress)||!v.teamProgress.some(m=>obj(m)?.role==="companion"))return null;
    if(v.companionPosition!==null){
      const p=obj(v.companionPosition);
      if(!p||!position(p,floor.width as number,floor.height as number)||
       Object.keys(p).some(k=>k!=="x"&&k!=="y")||
       ![".",">","w","l",...(interiorWall(p)?["#"]:[])].includes((floor.rows as string[])[p.y as number]?.[p.x as number]??"")||
       (p.x===hero.x&&p.y===hero.y)||
       (v.visibleEnemies as Record<string,unknown>[]).some(e=>e.x===p.x&&e.y===p.y))return null;
    }
  }
  return v as unknown as DungeonView;
}

/** Parse only dedicated gameplay replies. Recovery prompts and roster replies
 * are intentionally handled by other bounded parsers. */
export function parseDungeonGameEvent(input: unknown): DungeonGameEvent | null {
  const v = obj(input);
  if (!v || v.version !== 1) return null;
  if (v.kind === "session") {
    const view = parseView(v.view);
    if (!view || (v.requestId !== undefined &&
        (typeof v.requestId !== "string" || !REQUEST.test(v.requestId)))) return null;
    return { kind: "session", view,
      ...(typeof v.requestId === "string" ? { requestId: v.requestId } : {}) };
  }
  if (v.kind === "turn") {
    const view = parseView(v.view);
    if (!view || typeof v.requestId !== "string" || !REQUEST.test(v.requestId) ||
        typeof v.accepted !== "boolean" || typeof v.closed !== "boolean" ||
        (v.reason !== undefined && (typeof v.reason !== "string" ||
          v.reason.length > 64))) return null;
    return { kind: "turn", view, requestId: v.requestId,
      accepted: v.accepted, closed: v.closed,
      ...(typeof v.reason === "string" ? { reason: v.reason } : {}) };
  }
  if (v.kind === "abandon" && v.status === "abandoned" &&
      typeof v.requestId === "string" && REQUEST.test(v.requestId) &&
      int(v.revision, 0, 1_999_999_999))
    return { kind: "abandon", status: "abandoned",
      requestId: v.requestId, revision: v.revision };
  if (v.kind === "error" && typeof v.requestId === "string" &&
      REQUEST.test(v.requestId) && typeof v.code === "string" &&
      /^[A-Z_]{1,48}$/.test(v.code))
    return { kind: "error", requestId: v.requestId, code: v.code };
  return null;
}

export function dungeonUiCommand(
  kind: "turn" | "abandon",
  requestId: string,
  view: DungeonView,
  action?: DungeonUiAction,
): Record<string, unknown> {
  if (!REQUEST.test(requestId) || view.status !== "active")
    throw new Error("dungeon-ui-command-invalid-session");
  if (kind === "abandon")
    return { version: 1, kind, requestId, expectedRevision: view.revision };
  if (!action || action.expectedRevision !== view.revision)
    throw new Error("dungeon-ui-command-stale");
  if (view.encounter && (action.type !== "scene-next" || action.expectedStep !== view.encounter.step) ||
      !view.encounter && action.type === "scene-next")
    throw new Error("dungeon-ui-command-encounter-conflict");
  if(action.type==="move"&&((view.heroLinkMask??0)&(1<<action.slot))!==0)throw new Error("dungeon-ui-linked-tail");
  if(action.type==="iq-skill"&&!view.teamIQ?.some(m=>m.role===action.role&&m.skills.some(s=>s.id===action.skillId)))throw new Error("dungeon-ui-iq-locked");
  if(action.type==="eat-gummi"&&(!view.originalMovesEnabled||!view.teamIQ?.some(m=>m.role===action.role)||!view.bag.some(i=>i.kind==="gummi-"+action.itemId)))throw new Error("dungeon-ui-gummi-unavailable");
  if(action.type==="reserve-move-enabled"&&!view.moveLearning?.some(m=>m.role===action.role&&m.slots.some(s=>s.moveId===action.moveId)))throw new Error("dungeon-ui-move-locked");
  if(action.type==="learn-move"&&!view.moveLearning?.some(m=>m.role===action.role&&m.offer?.moveId===action.moveId&&action.replaceSlot>=-1&&action.replaceSlot<m.slots.length))throw new Error("dungeon-ui-learning-locked");
  if(action.type==="pickup-item"||action.type==="drop-item"||action.type==="swap-item"){
    const ground=view.visibleItems.find(i=>i.x===view.hero.x&&i.y===view.hero.y);
    const count=view.bag.reduce((n,i)=>n+i.quantity,0);
    if(view.bagCapacity!==20||view.recruitOffer||(action.type==="pickup-item"?(!ground||count>=view.bagCapacity):(!SUPPLIES.has(action.kind)||!view.bag.some(i=>i.kind===action.kind&&i.quantity>0)||view.floor.rows[view.hero.y]?.[view.hero.x]!=="."||(action.type==="drop-item"?!!ground:(!ground||ground.kind===action.kind)))))throw new Error("dungeon-ui-ground-item-unavailable");
  }
  if(action.type==="reserve-held-seed"){
    const reserve=view.reserveActors?.find(m=>m.id===action.role&&m.hp>0);
    const starter=action.role==="hero"?view.hero.hp>0:action.role==="companion"?!!view.teamProgress?.some(m=>m.role==="companion"&&(m.hp??0)>0):false;
    const held=reserve?reserve.heldSeed??"":starter&&view.starterHeldSeeds?(action.role==="hero"?view.starterHeldSeeds.hero:view.starterHeldSeeds.companion):undefined;
    if(!view.originalMovesEnabled||held===undefined||held===action.kind||(action.kind?!view.bag.some(i=>i.kind===action.kind&&i.quantity>0):view.bag.reduce((n,i)=>n+i.quantity,0)>=(view.bagCapacity??8)))throw new Error("dungeon-ui-held-seed-unavailable");
  }
  if(action.type==="reserve-tactic"&&!view.reserveTactics?.some(m=>m.role===action.role&&m.available.some(t=>t.id===action.tacticId)))throw new Error("dungeon-ui-tactic-locked");
  if(action.type==="companion-tactic"&&!view.companionTactics?.available.some(t=>t.id===action.tacticId))throw new Error("dungeon-ui-tactic-locked");
  // No trainer or run identity is ever echoed to the server.
  return { version: 1, kind, requestId, action };
}
