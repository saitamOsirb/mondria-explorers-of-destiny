/** Original Q8 Low Kick multipliers, not kilograms. Never rewrite existing catalogs. */
import {readFile,mkdir,writeFile,rename,rm} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import {dirname,resolve,join} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {readRomFromZip} from "./import-red-rescue-gba.mjs";
import {findSystemArchive,payload} from "./extract-red-species-progression.mjs";
import {extractCombatTypes} from "./extract-red-combat-types.mjs";
const ROOT=fileURLToPath(new URL("../..",import.meta.url));
export function decodeWeightQ8(rom,start,id){
 const at=start+id*0x48+0x2c;
 if(!Number.isInteger(id)||id<1||id>419||at<0||at+2>rom.length)throw Error("Invalid original weight address");
 return rom.readUInt16LE(at);
}
export function extractCombatWeights(rom,speciesBytes){
 const types=extractCombatTypes(rom,speciesBytes);
 const base=payload(rom,findSystemArchive(rom).get("monspara"));
 return {...types,profiles:types.profiles.map(({pmdId,dexId})=>({pmdId,dexId,weightQ8:decodeWeightQ8(rom,base,pmdId)}))};
}
async function main(){
 const args=process.argv.slice(2);
 if(args.includes("--help")){console.log("node tools/mystery-dungeon/extract-red-combat-weights.mjs --rom <local .gba or .zip>");return;}
 if(args.length&&!(args.length===2&&args[0]==="--rom"&&args[1]))throw Error("Only --rom <local file> is accepted");
 const source=args[1]??process.env.MONDRIA_PMD_ROM;
 if(!source)throw Error("Supply --rom or MONDRIA_PMD_ROM");
 const dir=join(ROOT,"tools/mystery-dungeon/local-rom-assets/red-rescue-extraction/progression");
 const input=await readFile(resolve(source)),rom=input.subarray(0,2).toString("ascii")==="PK"?readRomFromZip(input):input;
 const species=await readFile(resolve(process.env.MONDRIA_PMD_SPECIES_JSON??join(dir,"species.json")));
 const result=extractCombatWeights(rom,species),destination=join(dir,"combat-weights.json"),temp=destination+"."+randomUUID()+".tmp";
 await mkdir(dirname(destination),{recursive:true});
 try{await writeFile(temp,JSON.stringify(result)+"\n",{flag:"wx"});await rename(temp,destination);}finally{await rm(temp,{force:true});}
 console.log("Original combat weights: "+result.profiles.length+" profiles; "+destination);
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)main().catch(error=>{console.error(error.message);process.exitCode=1;});
