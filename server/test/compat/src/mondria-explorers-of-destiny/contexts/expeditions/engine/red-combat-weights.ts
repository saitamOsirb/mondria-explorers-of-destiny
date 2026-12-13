import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import type {RedCatalog} from "./red-rescue-catalog.js";
export interface RedCombatWeights{readonly digest:string;readonly speciesDigest:string;byPmd(id:number):number}
export function parseRedCombatWeights(bytes:Buffer,red:RedCatalog):RedCombatWeights{
 const d=JSON.parse(bytes.toString("utf8"));
 if(d.schemaVersion!==1||d.reference?.repository!=="pret/pmd-red"||d.reference?.commit!=="69fd3c11cb8d90fc727984344ef5f3e90226f2c8"||
    !/^[a-f0-9]{64}$/.test(d.cartridgeSha256??"")||d.speciesDigest!==red.digest||!Array.isArray(d.profiles)||d.profiles.length!==419)throw Error("invalid-red-combat-weights-header");
 const map=new Map<number,number>();
 for(const row of d.profiles){
  if(!Number.isInteger(row.pmdId)||row.pmdId<1||row.pmdId>419||map.has(row.pmdId)||red.byPmd(row.pmdId).dexId!==row.dexId||
     !Number.isInteger(row.weightQ8)||row.weightQ8<0||row.weightQ8>65535)throw Error("invalid-red-combat-weight-row");
  map.set(row.pmdId,row.weightQ8);
 }
 return {digest:createHash("sha256").update(bytes).digest("hex"),speciesDigest:red.digest,byPmd(id){const w=map.get(id);if(w===undefined)throw Error("unknown-red-combat-weight");return w;}};
}
export function configuredRedCombatWeights(red:RedCatalog):RedCombatWeights|undefined{
 const path=process.env.MONDRIA_PMD_COMBAT_WEIGHTS_JSON;
 return path?parseRedCombatWeights(readFileSync(path),red):undefined;
}
