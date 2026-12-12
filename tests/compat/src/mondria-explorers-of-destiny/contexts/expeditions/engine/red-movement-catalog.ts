import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import type {RedCatalog} from "./red-rescue-catalog.js";
import {isRedMovementType,type RedMovementProfile} from "./red-movement-rules.js";
export interface RedMovementCatalog{readonly digest:string;readonly speciesDigest:string;byPmd(id:number):RedMovementProfile}
export function parseRedMovementCatalog(bytes:Buffer,red:RedCatalog):RedMovementCatalog{
 const d=JSON.parse(bytes.toString("utf8"));
 if(d?.schemaVersion!==1||d.reference?.repository!=="pret/pmd-red"||d.reference?.commit!=="69fd3c11cb8d90fc727984344ef5f3e90226f2c8"||
    !/^[a-f0-9]{64}$/.test(d.cartridgeSha256??"")||d.speciesDigest!==red.digest||!Array.isArray(d.profiles)||d.profiles.length!==419)throw Error("invalid-red-movement-header");
 const map=new Map<number,RedMovementProfile>();
 for(const row of d.profiles){
  if(!row||!Number.isInteger(row.pmdId)||row.pmdId<1||row.pmdId>419||map.has(row.pmdId)||red.byPmd(row.pmdId).dexId!==row.dexId||
     !isRedMovementType(row.movementType)||typeof row.canMove!=="boolean")throw Error("invalid-red-movement-row");
  map.set(row.pmdId,Object.freeze({movementType:row.movementType,canMove:row.canMove}));
 }
 return {digest:createHash("sha256").update(bytes).digest("hex"),speciesDigest:red.digest,byPmd(id){const p=map.get(id);if(!p)throw Error("unknown-red-movement-profile");return p;}};
}
export function configuredRedMovementCatalog(red:RedCatalog):RedMovementCatalog|undefined{
 const path=process.env.MONDRIA_PMD_MOVEMENT_JSON;
 return path?parseRedMovementCatalog(readFileSync(path),red):undefined;
}
