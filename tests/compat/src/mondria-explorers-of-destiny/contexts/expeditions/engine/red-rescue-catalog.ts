/** Server-only, opt-in original progression data. No ROM-derived catalog in Git. */
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {advanceRedProgress,RED_EXP_CAP,type RedGrowthRow,type RedProgress} from "./red-rescue-rules.js";
export interface RedSpecies {
 readonly pmdId:number; readonly dexId:number; readonly baseHp:number; readonly expYield:number;
 readonly attack:number; readonly specialAttack:number; readonly defense:number; readonly specialDefense:number;
 readonly bodySize:number; readonly friendArea:number; readonly friendAreaException:boolean; readonly recruitRate:number;
 readonly growth:readonly RedGrowthRow[];
}
export interface RedCatalog {
 readonly digest:string;
 byDex(id:number):RedSpecies;
 byPmd(id:number):RedSpecies;
}
const integer=(v:unknown,min:number,max:number):boolean=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=min&&v<=max;
export function parseRedCatalog(bytes:Buffer):RedCatalog{
 const d=JSON.parse(bytes.toString("utf8"));
 if(d.schemaVersion!==1||d.reference?.repository!=="pret/pmd-red"||d.reference?.commit!=="69fd3c11cb8d90fc727984344ef5f3e90226f2c8"||
 !/^B24[EPJ]$/.test(d.cartridge?.gameCode??"")||!/^[a-f0-9]{64}$/.test(d.cartridge?.sha256??"")||
 !Array.isArray(d.profiles)||d.profiles.length!==419)throw Error("invalid-red-catalog-header");
 const pmd=new Map<number,RedSpecies>(),dex=new Map<number,RedSpecies>();
 for(const p of d.profiles as RedSpecies[]){
  if(!integer(p.pmdId,1,419)||pmd.has(p.pmdId)||!integer(p.dexId,1,386)||!integer(p.baseHp,1,999)||
   !integer(p.expYield,0,RED_EXP_CAP)||!integer(p.bodySize,1,6)||!integer(p.friendArea,0,255)||
   typeof p.friendAreaException!=="boolean"||!integer(p.recruitRate,-999,999)||
   [p.attack,p.specialAttack,p.defense,p.specialDefense].some(v=>!integer(v,0,255))||
   !Array.isArray(p.growth)||p.growth.length!==100)throw Error("invalid-red-species-profile");
  let prev=0;
  p.growth.forEach((row,index)=>{
   if(row.level!==index+1||!integer(row.experience,prev,RED_EXP_CAP)||
    [row.hp,row.attack,row.specialAttack,row.defense,row.specialDefense].some(v=>!integer(v,0,65535))||
    (index===0&&row.experience!==0))throw Error("invalid-red-growth-"+p.pmdId);
   prev=row.experience;Object.freeze(row);
  });
  Object.freeze(p.growth);Object.freeze(p);pmd.set(p.pmdId,p);
  const first=dex.get(p.dexId);
  if(!first||first.pmdId>p.pmdId)dex.set(p.dexId,p);
 }
 if(dex.size!==386)throw Error("incomplete-red-dex");
 for(const [id,d] of [[1,1],[25,25],[290,265],[286,261],[264,239],[336,311],[337,312]] as const)
  if(pmd.get(id)?.dexId!==d)throw Error("invalid-red-id-mapping");
 return {digest:createHash("sha256").update(bytes).digest("hex"),
  byDex(id){const p=dex.get(id);if(!p)throw Error("unknown-red-dex-"+id);return p;},
  byPmd(id){const p=pmd.get(id);if(!p)throw Error("unknown-red-pmd-"+id);return p;}};
}
let cache:{path:string;catalog:RedCatalog}|undefined;
export function configuredRedCatalog(expected?:string):RedCatalog|undefined{
 const path=process.env.MONDRIA_PMD_SPECIES_JSON;
 if(!path){if(expected)throw Error("missing-red-catalog");return undefined;}
 if(cache?.path!==path)cache={path,catalog:parseRedCatalog(readFileSync(path))};
 if(expected&&cache.catalog.digest!==expected)throw Error("red-catalog-digest-mismatch");
 return cache.catalog;
}
export function requireRedCatalog(digest:string):RedCatalog{
 const c=configuredRedCatalog(digest);if(!c)throw Error("missing-red-catalog");return c;
}
export function redProgressAt(p:RedSpecies,level:number):RedProgress{
 if(!Number.isInteger(level)||level<1||level>100)throw Error("invalid-red-level");
 const next={level,experience:p.growth[level-1]!.experience,hp:p.baseHp,maxHp:p.baseHp,
 attack:p.attack,specialAttack:p.specialAttack,defense:p.defense,specialDefense:p.specialDefense};
 for(const row of p.growth.slice(1,level)){
  next.maxHp=Math.min(999,next.maxHp+row.hp);
  next.attack=Math.min(255,next.attack+row.attack);next.specialAttack=Math.min(255,next.specialAttack+row.specialAttack);
  next.defense=Math.min(255,next.defense+row.defense);next.specialDefense=Math.min(255,next.specialDefense+row.specialDefense);
 }
 next.hp=next.maxHp;return next;
}
export function redExpBounds(p:RedSpecies,level:number){
 return {expLevelStart:p.growth[level-1]!.experience,expNextLevel:level===100?null:p.growth[level]!.experience};
}
export function redActorFields(p:RedSpecies,progress:RedProgress){
 const {level,experience,...stats}=progress;
 return {...stats,dungeonLevel:level,dungeonExperience:experience,...redExpBounds(p,level)};
}
export function redAwardCompanion(p:RedSpecies,level:number,experience:number,gained:number){
 const next=advanceRedProgress({...redProgressAt(p,level),experience},p.growth,gained);
 return {dungeonLevel:next.level,dungeonExperience:next.experience,...redExpBounds(p,next.level)};
}
