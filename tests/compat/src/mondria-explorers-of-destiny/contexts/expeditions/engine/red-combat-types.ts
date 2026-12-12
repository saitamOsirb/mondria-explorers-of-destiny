/** Local original type catalog bound to the exact persisted species digest. */
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {RED_TYPES,type RedType} from "./red-damage-rules.js";
import type {RedCatalog} from "./red-rescue-catalog.js";
export type RedTypePair=readonly [RedType,RedType];
export interface RedCombatTypes{
 readonly digest:string;readonly speciesDigest:string;
 byPmd(id:number):RedTypePair;
}
const SOURCE="69fd3c11cb8d90fc727984344ef5f3e90226f2c8";
export function parseRedCombatTypes(bytes:Buffer,red:RedCatalog):RedCombatTypes{
 const data=JSON.parse(bytes.toString("utf8"));
 if(data.schemaVersion!==1||data.reference?.repository!=="pret/pmd-red"||data.reference?.commit!==SOURCE||
    !/^[a-f0-9]{64}$/.test(data.cartridgeSha256??"")||data.speciesDigest!==red.digest||
    !Array.isArray(data.profiles)||data.profiles.length!==419)throw Error("invalid-red-combat-types-header");
 const types=new Map<number,RedTypePair>();
 for(const row of data.profiles){
  if(!Number.isInteger(row.pmdId)||row.pmdId<1||row.pmdId>419||types.has(row.pmdId)||
     red.byPmd(row.pmdId).dexId!==row.dexId||!Array.isArray(row.types)||row.types.length!==2||
     row.types[0]==="TYPE_NONE"||!row.types.every((t:RedType)=>RED_TYPES.includes(t)))throw Error("invalid-red-combat-type-row");
  types.set(row.pmdId,Object.freeze([row.types[0],row.types[1]] as [RedType,RedType]));
 }
 for(const [id,a,b] of [[1,"TYPE_GRASS","TYPE_POISON"],[4,"TYPE_FIRE","TYPE_NONE"],[7,"TYPE_WATER","TYPE_NONE"],[25,"TYPE_ELECTRIC","TYPE_NONE"]] as const){
  const pair=types.get(id);
  if(pair?.[0]!==a||pair?.[1]!==b)throw Error("invalid-red-combat-types-anchor");
 }
 return {digest:createHash("sha256").update(bytes).digest("hex"),speciesDigest:red.digest,
  byPmd(id){const pair=types.get(id);if(!pair)throw Error("unknown-red-combat-type-"+id);return pair;}};
}
let cache:{path:string;speciesDigest:string;catalog:RedCombatTypes}|undefined;
export function configuredRedCombatTypes(red:RedCatalog,expected?:string):RedCombatTypes|undefined{
 const path=process.env.MONDRIA_PMD_COMBAT_TYPES_JSON;
 if(!path){if(expected)throw Error("missing-red-combat-types");return undefined;}
 if(cache?.path!==path||cache.speciesDigest!==red.digest)cache={path,speciesDigest:red.digest,catalog:parseRedCombatTypes(readFileSync(path),red)};
 if(expected&&cache.catalog.digest!==expected)throw Error("red-combat-types-digest-mismatch");
 return cache.catalog;
}
