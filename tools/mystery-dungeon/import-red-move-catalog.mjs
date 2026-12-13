/**
 * Build local-only move metadata from the pinned pret/pmd-red source tables.
 * No ROM, executable, asset download or data publication in Git.
 * Node 20+: node tools/mystery-dungeon/import-red-move-catalog.mjs
 * Offline: append --reference <checkout of pret/pmd-red>.
 */
import {createHash,randomUUID} from "node:crypto";
import {mkdir,readFile,writeFile,rename,rm} from "node:fs/promises";
import {dirname,join,resolve} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
export const SOURCE="69fd3c11cb8d90fc727984344ef5f3e90226f2c8";
export const SOURCE_BLOBS=Object.freeze({
 "data/move/move_data.json":"19f186845d6c41afe1584feddbf4e278c57885f9",
 "data/monster/learnset/learnset_data.json":"ae69f7cb5538c00be37238ed267916bfcbfb1863",
 "include/constants/move_id.h":"2b2c5db22f9fdf19e864cc40e76b7b9f93899ec8",
});
const check=(ok,message)=>{if(!ok)throw Error(message);};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export function gitBlobHash(bytes){return createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");}
async function readSource(path,reference){
 const expected=SOURCE_BLOBS[path];
 let bytes;
 if(reference)bytes=await readFile(join(reference,path));
 else{
  const response=await fetch("https://raw.githubusercontent.com/pret/pmd-red/"+SOURCE+"/"+path,{signal:AbortSignal.timeout(30000)});
  check(response.ok,"Cannot fetch "+path+": "+response.status);
  bytes=Buffer.from(await response.arrayBuffer());
 }
 check(gitBlobHash(bytes)===expected,"Unexpected source bytes: "+path+" (use pinned revision with LF endings)");
 return bytes.toString("utf8");
}
/** Preserve flags and both accuracy values; basePower alone does not classify damage. */
export function buildMoveCatalog(moveData,learnsets,header){
 check(Array.isArray(moveData)&&moveData.length===413,"Expected 413 original move records");
 check(Array.isArray(learnsets)&&learnsets.length===419,"Expected 419 original species records");
 const symbols=new Map(),ids=new Map();
 for(const [,symbol,value] of header.matchAll(/^#define (MOVE_\w+) (0x[\da-fA-F]+|\d+)\s*$/gm)){
  const id=Number(value);check(!symbols.has(symbol),"Duplicate move symbol "+symbol);
  symbols.set(symbol,id);if(id<413){check(!ids.has(id),"Duplicate move ID "+id);ids.set(id,symbol);}
 }
 const resolveMove=symbol=>{
  const id=symbols.get(symbol);check(int(id,1,412),"Unknown learnable move "+symbol);return id;
 };
 const moves=moveData.map((m,id)=>{
  check(int(m.basePower,0,200)&&int(m.basePP,1,99)&&int(m.accuracy1,0,125)&&int(m.accuracy2,0,125)&&int(m.aiWeight,0,70)&&int(m.numberOfChainedHits,0,5)&&
   /^TYPE_[A-Z]+$/.test(m.type)&&/^MOVE_RANGE_[A-Z0-9_]+$/.test(m.rangeID)&&/^0b[01]{16}$/.test(m.targetingFlags)&&/^0b[01]{16}$/.test(m.aiTargetingFlags),"Invalid original move "+id);
  const {name,description,useText,...mechanics}=m;
  return {id,symbol:ids.get(id)??null,nameKey:name,effectKey:description,...mechanics,targetingFlags:Number(m.targetingFlags),aiTargetingFlags:Number(m.aiTargetingFlags)};
 });
 const species=learnsets.map((row,index)=>{
  let previous=0;
  check(typeof row.pokemon==="string"&&Array.isArray(row.levelUpMoves)&&Array.isArray(row.HMTMMoves),"Invalid learnset "+(index+1));
  const levelUp=row.levelUpMoves.map(entry=>{
   check(int(entry.level,1,100)&&entry.level>=previous,"Unsorted learnset "+row.pokemon);
   previous=entry.level;return {moveId:resolveMove(entry.move),level:entry.level};
  });
  check(levelUp.some(x=>x.level===1)&&levelUp.filter(x=>x.level===1).length<=4,"Invalid initial moves "+row.pokemon);
  return {pmdId:index+1,speciesKey:row.pokemon,levelUp,tmHm:row.HMTMMoves.map(resolveMove)};
 });
 for(const [id,name] of [[1,"Bulbasaur"],[25,"Pikachu"],[201,"UnownA"],[264,"Elekid"],[286,"Poochyena"],[290,"Wurmple"],[336,"Plusle"],[337,"Minun"],[419,"DeoxysSpeed"]])
  check(species[id-1].speciesKey===name,"Mismatched internal species "+id);
 for(const [id,symbol,pp] of [[154,"MOVE_TACKLE",22],[217,"MOVE_GROWL",20],[188,"MOVE_THUNDERSHOCK",17],[260,"MOVE_SCRATCH",22]])
  check(moves[id].symbol===symbol&&moves[id].basePP===pp,"Mismatched move "+id);
 return {schemaVersion:1,reference:{repository:"pret/pmd-red",commit:SOURCE,blobs:SOURCE_BLOBS},moves,species};
}
async function main(){
 const args=process.argv.slice(2);
 if(args.includes("--help")){console.log("node tools/mystery-dungeon/import-red-move-catalog.mjs [--reference <pinned local checkout>]");return;}
 check(args.length===0||(args.length===2&&args[0]==="--reference"&&args[1]),"Only --reference <checkout> is accepted");
 const reference=args[1]?resolve(args[1]):undefined;
 const [moves,learnsets,header]=await Promise.all(Object.keys(SOURCE_BLOBS).map(path=>readSource(path,reference)));
 const catalog=buildMoveCatalog(JSON.parse(moves),JSON.parse(learnsets),header);
 const destination=fileURLToPath(new URL("./local-rom-assets/red-rescue-extraction/progression/moves.json",import.meta.url));
 await mkdir(dirname(destination),{recursive:true});
 const bytes=Buffer.from(JSON.stringify(catalog)+"\n"),temp=destination+"."+randomUUID()+".tmp";
 try{await writeFile(temp,bytes,{flag:"wx"});await rename(temp,destination);}finally{await rm(temp,{force:true});}
 console.log("Original move catalog: "+catalog.moves.length+" moves; "+catalog.species.length+" species; SHA256 "+createHash("sha256").update(bytes).digest("hex")+"\n"+destination);
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)main().catch(error=>{console.error(error.message);process.exitCode=1;});
