/** Separate ROM-local type catalog. Never rewrites species.json, whose exact
 * digest is persisted in existing progression saves.
 * pret/pmd-red@69fd3c1 include/structs/str_pokemon.h (MonsterDataEntry)
 * and include/constants/type.h.
 */
import {readFile,mkdir,writeFile,rename,rm} from "node:fs/promises";
import {createHash,randomUUID} from "node:crypto";
import {dirname,resolve,join} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {checkRom,readRomFromZip} from "./import-red-rescue-gba.mjs";
import {findSystemArchive,payload,decodeMonster} from "./extract-red-species-progression.mjs";
const SOURCE="69fd3c11cb8d90fc727984344ef5f3e90226f2c8";
const ROOT=fileURLToPath(new URL("../..",import.meta.url));
const TYPES=["NONE","NORMAL","FIRE","WATER","GRASS","ELECTRIC","ICE","FIGHTING","POISON","GROUND","FLYING","PSYCHIC","BUG","ROCK","GHOST","DRAGON","DARK","STEEL"];
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
export function decodeCombatTypes(rom,start,id){
 const monster=decodeMonster(rom,start,id);
 const offset=start+id*0x48;
 const a=TYPES[rom[offset+0x13]],b=TYPES[rom[offset+0x14]];
 if(!a||!b||a==="NONE")throw Error("Invalid original combat types for "+id);
 return {pmdId:id,dexId:monster.dexId,types:["TYPE_"+a,"TYPE_"+b]};
}
export function extractCombatTypes(rom,speciesBytes){
 checkRom(rom);
 const species=JSON.parse(speciesBytes.toString("utf8"));
 const cartridgeSha256=sha(rom);
 if(species.schemaVersion!==1||species.reference?.commit!==SOURCE||species.cartridge?.sha256!==cartridgeSha256||
    !Array.isArray(species.profiles)||species.profiles.length!==419)
  throw Error("Species catalog does not match this ROM; preserve existing saves and select the correct local source");
 const base=payload(rom,findSystemArchive(rom).get("monspara"));
 const seen=new Set();
 const profiles=species.profiles.map(profile=>{
  const id=profile.pmdId;
  if(!Number.isInteger(id)||id<1||id>419||seen.has(id))throw Error("Invalid species catalog ID");
  seen.add(id);
  const row=decodeCombatTypes(rom,base,id);
  if(row.dexId!==profile.dexId)throw Error("Original species mapping mismatch "+id);
  return row;
 });
 for(const [id,expected] of [[1,["TYPE_GRASS","TYPE_POISON"]],[4,["TYPE_FIRE","TYPE_NONE"]],[7,["TYPE_WATER","TYPE_NONE"]],[25,["TYPE_ELECTRIC","TYPE_NONE"]]]){
  const found=profiles.find(row=>row.pmdId===id);
  if(JSON.stringify(found?.types)!==JSON.stringify(expected))throw Error("Unexpected reference types "+id);
 }
 return {schemaVersion:1,reference:{repository:"pret/pmd-red",commit:SOURCE},cartridgeSha256,speciesDigest:sha(speciesBytes),profiles};
}
async function main(){
 const args=process.argv.slice(2);
 if(args.includes("--help")){console.log("node tools/mystery-dungeon/extract-red-combat-types.mjs --rom <local .gba or .zip> [--species <species.json>]");return;}
 const options=new Map();
 for(let i=0;i<args.length;i+=2){
  if(!["--rom","--species"].includes(args[i])||!args[i+1]||args[i+1].startsWith("--")||options.has(args[i]))throw Error("Invalid argument "+args[i]);
  options.set(args[i],args[i+1]);
 }
 const dir=join(ROOT,"tools/mystery-dungeon/local-rom-assets/red-rescue-extraction/progression");
 const source=options.get("--rom")??process.env.MONDRIA_PMD_ROM;
 if(!source)throw Error("Supply --rom or MONDRIA_PMD_ROM");
 const input=await readFile(resolve(source)),rom=input.subarray(0,2).toString("ascii")==="PK"?readRomFromZip(input):input;
 const speciesBytes=await readFile(resolve(options.get("--species")??process.env.MONDRIA_PMD_SPECIES_JSON??join(dir,"species.json")));
 const catalog=extractCombatTypes(rom,speciesBytes);
 const destination=join(dir,"combat-types.json"),temp=destination+"."+randomUUID()+".tmp";
 await mkdir(dirname(destination),{recursive:true});
 try{await writeFile(temp,JSON.stringify(catalog)+"\n",{flag:"wx"});await rename(temp,destination);}finally{await rm(temp,{force:true});}
 console.log("Original combat types: "+catalog.profiles.length+" profiles; "+destination);
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)main().catch(error=>{console.error(error.message);process.exitCode=1;});
