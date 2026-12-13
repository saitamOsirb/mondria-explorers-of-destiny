// Prepare the local gameplay catalogs without overwriting existing saves or
// catalog files (saved runs may pin the original species catalog digest).
import {readFile,stat} from "node:fs/promises";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {checkRom,readRomFromZip} from "./import-red-rescue-gba.mjs";
import {SOURCE as catalogReference} from "./import-red-move-catalog.mjs";
const here=fileURLToPath(new URL("./",import.meta.url));
const dir=join(here,"local-rom-assets/red-rescue-extraction/progression");
const args=process.argv.slice(2);
if(args.length!==2||args[0]!=="--rom")throw Error("Usage: npm run gba:catalogs:install -- --rom <local GBA or ZIP>");
const path=resolve(args[1]),input=await readFile(path),rom=input.subarray(0,2).toString("ascii")==="PK"?readRomFromZip(input):input;
checkRom(rom);
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const romDigest=sha(rom),reference=catalogReference;
const specs=[
 ["species.json","extract-red-species-progression.mjs"],
 ["moves.json","import-red-move-catalog.mjs"],
 ["movement.json","extract-red-movement.mjs"],
 ["combat-types.json","extract-red-combat-types.mjs"],
 ["combat-weights.json","extract-red-combat-weights.mjs"]
];
async function exists(path){try{return (await stat(path)).isFile();}catch(e){if(e.code==="ENOENT")return false;throw e;}}
const speciesPath=join(dir,"species.json");
function execute(script,params){
 const result=spawnSync(process.execPath,[join(here,script),...params],{stdio:"inherit",env:{...process.env,MONDRIA_PMD_SPECIES_JSON:speciesPath}});
 if(result.error||result.status!==0)throw Error("Catalog step failed: "+script+"; "+(result.error?.message??result.status));
}
async function inspect(name){
 const bytes=await readFile(join(dir,name)),value=JSON.parse(bytes);
 if(value.schemaVersion!==1||value.reference?.commit!==reference)throw Error("Unexpected reference in "+name+": schema="+(value.schemaVersion??"missing")+", commit="+(value.reference?.commit??"missing")+"; expected schema=1, commit="+reference+". Existing file preserved.");
 if(name==="moves.json"){
  if(!Array.isArray(value.moves)||!value.moves.length||!Array.isArray(value.species)||!value.species.length)throw Error("Invalid move catalog");
 }else{
  if(!Array.isArray(value.profiles)||!value.profiles.length)throw Error("Empty profiles in "+name);
  if((name==="species.json"?value.cartridge?.sha256:value.cartridgeSha256)!==romDigest)throw Error("ROM mismatch in "+name+"; existing file preserved.");
  if(name!=="species.json"&&value.speciesDigest!==sha(await readFile(speciesPath)))throw Error("Species catalog mismatch in "+name+"; existing file preserved.");
 }
 return {name,sha256:sha(bytes),bytes:bytes.length,records:name==="moves.json"?value.moves.length:value.profiles.length};
}
// Check previously generated catalogs before invoking any writers.
for(const [name] of specs)if(await exists(join(dir,name))){
 if(name!=="species.json"&&name!=="moves.json"&&!await exists(speciesPath))throw Error("Orphaned "+name+" without species.json; preserve existing catalogs and review.");
 await inspect(name);
}
const report=[];
for(const [name,script] of specs){
 const target=join(dir,name);
 if(!await exists(target)){
  if(name==="moves.json"){
   // Move tables have their own pinned revision and verified Git blob hashes.
   // The story reference checkout may intentionally use a different revision.
   execute(script,[]);
  }else execute(script,["--rom",path]);
 }
 report.push(await inspect(name));
}
console.log(JSON.stringify({gameCode:rom.toString("ascii",0xac,0xb0),romSha256:romDigest,catalogs:report,location:dir,existingSavesModified:false},null,2));
console.log("Catalogs ready. Run npm start; default startup discovers this complete set.");
