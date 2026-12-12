/** Local-only reference catalog. Deliberately separate from executable combat effects. */
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
export interface RedMoveDefinition {
 readonly id:number;readonly symbol:string|null;readonly nameKey:string;readonly effectKey:string;
 readonly basePower:number;readonly type:string;readonly basePP:number;readonly aiWeight:number;
 readonly accuracy1:number;readonly accuracy2:number;readonly aiConditionRandomChance:number;
 readonly numberOfChainedHits:number;readonly targetingFlags:number;readonly aiTargetingFlags:number;
 readonly rangeID:string;readonly critChance?:number;readonly maxUpgradeLevel?:number;
}
export interface RedLearnEntry {readonly moveId:number;readonly level:number}
export interface RedLearnset {readonly pmdId:number;readonly speciesKey:string;readonly levelUp:readonly RedLearnEntry[];readonly tmHm:readonly number[]}
export interface RedMoveCatalog {
 readonly digest:string;
 move(id:number):RedMoveDefinition;
 learnset(pmdId:number):RedLearnset;
}
const SOURCE="69fd3c11cb8d90fc727984344ef5f3e90226f2c8";
const int=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=min&&v<=max;
export function parseRedMoveCatalog(bytes:Buffer):RedMoveCatalog{
 const d=JSON.parse(bytes.toString("utf8"));
 if(d.schemaVersion!==1||d.reference?.repository!=="pret/pmd-red"||d.reference?.commit!==SOURCE||
  d.reference?.blobs?.["data/move/move_data.json"]!=="19f186845d6c41afe1584feddbf4e278c57885f9"||
  d.reference?.blobs?.["data/monster/learnset/learnset_data.json"]!=="ae69f7cb5538c00be37238ed267916bfcbfb1863"||
  d.reference?.blobs?.["include/constants/move_id.h"]!=="2b2c5db22f9fdf19e864cc40e76b7b9f93899ec8"||
  !Array.isArray(d.moves)||d.moves.length!==413||!Array.isArray(d.species)||d.species.length!==419)throw Error("invalid-red-move-catalog-header");
 const moves:RedMoveDefinition[]=d.moves.map((m:RedMoveDefinition,i:number)=>{
  if(m.id!==i||(m.symbol!==null&&!/^MOVE_\w+$/.test(m.symbol))||typeof m.nameKey!=="string"||typeof m.effectKey!=="string"||
   !int(m.basePower,0,200)||!int(m.basePP,1,99)||!int(m.accuracy1,0,125)||!int(m.accuracy2,0,125)||
   !int(m.aiWeight,0,70)||!int(m.aiConditionRandomChance,0,100)||!int(m.numberOfChainedHits,0,5)||
   !int(m.targetingFlags,0,65535)||!int(m.aiTargetingFlags,0,65535)||!/^TYPE_[A-Z]+$/.test(m.type)||!/^MOVE_RANGE_[A-Z0-9_]+$/.test(m.rangeID)||
   (m.critChance!==undefined&&!int(m.critChance,0,100)))throw Error("invalid-red-move-"+i);
  return Object.freeze(m);
 });
 const learnable=(id:unknown):id is number=>int(id,1,412)&&moves[id]?.symbol!==null;
 const species:RedLearnset[]=d.species.map((p:RedLearnset,i:number)=>{
  if(p.pmdId!==i+1||typeof p.speciesKey!=="string"||!Array.isArray(p.levelUp)||!Array.isArray(p.tmHm))throw Error("invalid-red-learnset-"+(i+1));
  let previous=0;
  for(const row of p.levelUp){
   if(!learnable(row.moveId)||!int(row.level,1,100)||row.level<previous)throw Error("invalid-red-learn-entry");
   previous=row.level;Object.freeze(row);
  }
  const first=p.levelUp.filter(row=>row.level===1).length;
  if(first<1||first>4||!p.tmHm.every(learnable))throw Error("invalid-red-learnset-moves");
  Object.freeze(p.levelUp);Object.freeze(p.tmHm);return Object.freeze(p);
 });
 for(const [id,name] of [[1,"Bulbasaur"],[25,"Pikachu"],[290,"Wurmple"],[419,"DeoxysSpeed"]] as const)
  if(species[id-1]?.speciesKey!==name)throw Error("invalid-red-learnset-mapping");
 return {digest:createHash("sha256").update(bytes).digest("hex"),
  move(id){if(!int(id,0,412))throw Error("unknown-red-move");return moves[id]!;},
  learnset(id){if(!int(id,1,419))throw Error("unknown-red-learnset");return species[id-1]!;}};
}
let cache:{path:string;catalog:RedMoveCatalog}|undefined;
export function configuredRedMoveCatalog(expected?:string):RedMoveCatalog|undefined{
 const path=process.env.MONDRIA_PMD_MOVES_JSON;
 if(!path){if(expected)throw Error("missing-red-move-catalog");return undefined;}
 if(cache?.path!==path)cache={path,catalog:parseRedMoveCatalog(readFileSync(path))};
 if(expected&&cache.catalog.digest!==expected)throw Error("red-move-catalog-digest-mismatch");
 return cache.catalog;
}
/** Source stores an internal ID, not the National Dex ID. */
export interface RedMoveSlot {readonly moveId:number;readonly pp:number;readonly maxPp:number}
const IQ_MOVES=new Set(["MOVE_FRENZY_PLANT","MOVE_HYDRO_CANNON","MOVE_BLAST_BURN","MOVE_VOLT_TACKLE"]);
const canLearn=(catalog:RedMoveCatalog,id:number,iq:number)=>!IQ_MOVES.has(catalog.move(id).symbol??"")||iq>=333;
function slot(catalog:RedMoveCatalog,id:number):RedMoveSlot{
 const maxPp=catalog.move(id).basePP;return {moveId:id,pp:maxPp,maxPp};
}
export function redLearnedBetween(catalog:RedMoveCatalog,pmdId:number,fromLevel:number,toLevel:number,iq:number):readonly RedLearnEntry[]{
 if(!int(fromLevel,0,100)||!int(toLevel,fromLevel,100)||!int(iq,0,999))throw Error("invalid-red-learn-range");
 return catalog.learnset(pmdId).levelUp.filter(row=>row.level>fromLevel&&row.level<=toLevel&&canLearn(catalog,row.moveId,iq));
}
/** Starter setup: source run_dungeon.c fills first free slot through level 5. */
export function redInitialMoveSlots(catalog:RedMoveCatalog,pmdId:number):readonly RedMoveSlot[]{
 return redLearnedBetween(catalog,pmdId,0,5,999).slice(0,4).map(row=>slot(catalog,row.moveId));
}
/** Later learning never resets PP or silently overwrites an occupied slot.
 * Overflow awaits an explicit choice by the player; this is a Mondria policy,
 * not a claim that the original in-dungeon menu works identically.
 */
export function redPlanMoveLearning(catalog:RedMoveCatalog,pmdId:number,current:readonly RedMoveSlot[],fromLevel:number,toLevel:number,iq:number){
 if(current.length>4||new Set(current.map(s=>s.moveId)).size!==current.length||
  current.some(s=>s.maxPp!==catalog.move(s.moveId).basePP||!int(s.pp,0,s.maxPp)))throw Error("invalid-red-move-slots");
 const slots=[...current],pending:number[]=[];
 for(const row of redLearnedBetween(catalog,pmdId,fromLevel,toLevel,iq)){
  if(slots.some(s=>s.moveId===row.moveId)||pending.includes(row.moveId))continue;
  if(slots.length<4)slots.push(slot(catalog,row.moveId));else pending.push(row.moveId);
 }
 return {slots,pending};
}
