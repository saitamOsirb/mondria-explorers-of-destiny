/** ROM-local movement data, independent of persisted species catalog.
 * pret/pmd-red@69fd3c1 MonsterDataEntry +0x15 movementType, +0x1c canMove.
 */
import {readFile,mkdir,writeFile,rename,rm} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import {dirname,resolve,join} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {readRomFromZip} from "./import-red-rescue-gba.mjs";
import {findSystemArchive,payload} from "./extract-red-species-progression.mjs";
import {extractCombatTypes} from "./extract-red-combat-types.mjs";
const ROOT=fileURLToPath(new URL("../..",import.meta.url));
export function decodeMovement(rom,start,id){
 if(!Number.isSafeInteger(start)||start<0||!Number.isInteger(id)||id<1||id>419)throw Error("Invalid original movement address");
 const at=start+id*0x48;
 if(at+0x48>rom.length)throw Error("Truncated original movement record");
 const movementType=rom[at+0x15],canMove=rom[at+0x1c];
 if(movementType>5||(canMove!==0&&canMove!==1))throw Error("Invalid original movement bytes for "+id);
 return {movementType,canMove:canMove===1};
}
export function extractMovement(rom,speciesBytes){
 const types=extractCombatTypes(rom,speciesBytes);
 const base=payload(rom,findSystemArchive(rom).get("monspara"));
 return {...types,profiles:types.profiles.map(({pmdId,dexId})=>({pmdId,dexId,...decodeMovement(rom,base,pmdId)}))};
}
async function main(){
 const args=process.argv.slice(2);
 if(args.includes("--help")){console.log("node tools/mystery-dungeon/extract-red-movement.mjs --rom <local .gba or .zip>");return;}
 if(args.length&&!(args.length===2&&args[0]==="--rom"&&args[1]&&!args[1].startsWith("--")))throw Error("Only --rom <local file> is accepted");
 const source=args[1]??process.env.MONDRIA_PMD_ROM;
 if(!source)throw Error("Supply --rom or MONDRIA_PMD_ROM");
 const dir=join(ROOT,"tools/mystery-dungeon/local-rom-assets/red-rescue-extraction/progression");
 const input=await readFile(resolve(source)),rom=input.subarray(0,2).toString("ascii")==="PK"?readRomFromZip(input):input;
 const species=await readFile(resolve(process.env.MONDRIA_PMD_SPECIES_JSON??join(dir,"species.json")));
 const result=extractMovement(rom,species),destination=join(dir,"movement.json"),temp=destination+"."+randomUUID()+".tmp";
 await mkdir(dirname(destination),{recursive:true});
 try{await writeFile(temp,JSON.stringify(result)+"\n",{flag:"wx"});await rename(temp,destination);}finally{await rm(temp,{force:true});}
 console.log("Original movement: "+result.profiles.length+" profiles; "+destination);
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)main().catch(error=>{console.error(error.message);process.exitCode=1;});
