/** Local-only PMD Red system archive extractor. No ROM or data download.
 * Reference: pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8
 * src/pokemon.c, include/structs/str_pokemon.h, include/structs/str_file_system.h.
 */
import {readFile,mkdir,writeFile,rename,rm} from "node:fs/promises";
import {createHash,randomUUID} from "node:crypto";
import {dirname,resolve,join} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {checkRom,readRomFromZip,decompressAt} from "./import-red-rescue-gba.mjs";
const SOURCE="69fd3c11cb8d90fc727984344ef5f3e90226f2c8";
const ROOT=fileURLToPath(new URL("../..",import.meta.url));
const require=(condition,message)=>{if(!condition)throw Error(message);};
function ptr(rom,at){
 if(at<0||at+4>rom.length)return -1;
 const offset=rom.readUInt32LE(at)-0x08000000;
 return offset>=0&&offset<rom.length?offset:-1;
}
function nameAt(rom,at){
 if(at<0)return "";
 const end=rom.indexOf(0,at);
 return end>=at&&end-at<=32?rom.toString("ascii",at,end):"";
}
export function findSystemArchive(rom){
 const magic=Buffer.from("pksdir0\0","ascii"),matches=[];
 for(let at=rom.indexOf(magic);at>=0;at=rom.indexOf(magic,at+1)){
  if(at%4||at+16>rom.length)continue;
  const count=rom.readInt32LE(at+8),start=ptr(rom,at+12);
  if(count<2||count>4096||start<0||start+count*8>rom.length)continue;
  const entries=new Map();
  for(let i=0;i<count;i++){
   const address=start+i*8,name=nameAt(rom,ptr(rom,address)),data=ptr(rom,address+4);
   if(!name||data<0||entries.has(name)){entries.clear();break;}
   entries.set(name,data);
  }
  if(entries.has("monspara")&&entries.has("lvmp001")&&entries.has("lvmp158"))matches.push(entries);
 }
 require(matches.length===1,"Expected exactly one original system archive containing monspara and lvmp tables; found "+matches.length);
 return matches[0];
}
export function payload(rom,at){
 require(Number.isSafeInteger(at)&&at>=0&&at+4<=rom.length,"Missing archive file");
 if(["SIR0","SIRO"].includes(rom.toString("ascii",at,at+4))){
  const next=ptr(rom,at+4);require(next>=0,"Invalid SIR payload pointer");return next;
 }
 return at;
}
export function decodeGrowth(bytes){
 require(bytes.length===1200,"LevelData must contain 100 records of 12 bytes");
 let previous=-1;
 return Array.from({length:100},(_,i)=>{
  const at=i*12,experience=bytes.readInt32LE(at);
  require(experience>=previous&&experience>=0&&experience<=9999999,"Invalid growth threshold at level "+(i+1));
  previous=experience;
  return {level:i+1,experience,hp:bytes.readUInt16LE(at+4),attack:bytes[at+6],specialAttack:bytes[at+7],defense:bytes[at+8],specialDefense:bytes[at+9]};
 });
}
export function decodeMonster(rom,start,id){
 const at=start+id*0x48;
 require(at>=0&&at+0x48<=rom.length,"Truncated MonsterDataEntry "+id);
 const namePointer=ptr(rom,at),categoryPointer=ptr(rom,at+4);
 require(namePointer>=0&&categoryPointer>=0,"Invalid monster record "+id);
 const result={pmdId:id,dexId:rom.readInt16LE(at+0x3c),bodySize:rom[at+9],friendArea:rom[at+0x16],friendAreaException:rom[at+0x12]!==0,
  baseHp:rom.readUInt16LE(at+0x1e),expYield:rom.readInt32LE(at+0x20),
  attack:rom.readUInt16LE(at+0x24),specialAttack:rom.readUInt16LE(at+0x26),
  defense:rom.readUInt16LE(at+0x28),specialDefense:rom.readUInt16LE(at+0x2a),recruitRate:rom.readInt16LE(at+0x40)};
 require(result.expYield>=0&&result.expYield<=9999999,"Invalid EXP yield for "+id);
 return result;
}
export function extractProgression(rom){
 checkRom(rom);
 const archive=findSystemArchive(rom),base=payload(rom,archive.get("monspara"));
 const profiles=[];
 for(const name of [...archive.keys()].filter(n=>/^lvmp\d{3}$/.test(n)).sort()){
  const id=Number(name.slice(4));
  if(id<1||id>419)continue;
  const info=decodeMonster(rom,base,id);
  // Ignore non-Pokémon entries; retain forms with their actual internal ID.
  if(info.dexId<1||info.dexId>386)continue;
  require(info.baseHp>0&&info.bodySize>=1&&info.bodySize<=6,"Invalid playable monster stats for "+id);
  const growth=decodeGrowth(decompressAt(rom,payload(rom,archive.get(name)),1200));
  profiles.push({...info,growth});
 }
 const byId=new Map(profiles.map(p=>[p.pmdId,p]));
 for(const [pmd,dex] of [[1,1],[4,4],[25,25],[158,158],[290,265],[286,261],[264,239],[336,311],[337,312]]){
  require(byId.get(pmd)?.dexId===dex,"Missing or mismapped original species "+pmd+" / "+dex);
 }
 return {schemaVersion:1,reference:{repository:"pret/pmd-red",commit:SOURCE},cartridge:{gameCode:rom.toString("ascii",0xac,0xb0),sha256:createHash("sha256").update(rom).digest("hex")},profiles};
}
async function main(){
 const args=process.argv.slice(2);
 if(args.includes("--help")){console.log("node tools/mystery-dungeon/extract-red-species-progression.mjs --rom <local .gba or .zip>");return;}
 for(let i=0;i<args.length;i+=2)require(args[i]==="--rom"&&args[i+1]&&!args[i+1].startsWith("--"),"Only --rom <local file> is accepted");
 const source=args[1]??process.env.MONDRIA_PMD_ROM;
 require(source,"Supply --rom <local .gba/.zip> or MONDRIA_PMD_ROM");
 const input=await readFile(resolve(source)),rom=input.subarray(0,2).toString("ascii")==="PK"?readRomFromZip(input):input;
 const catalog=extractProgression(rom);
 const destination=join(ROOT,"tools/mystery-dungeon/local-rom-assets/red-rescue-extraction/progression/species.json");
 await mkdir(dirname(destination),{recursive:true});
 const temp=destination+"."+randomUUID()+".tmp";
 try{await writeFile(temp,JSON.stringify(catalog)+"\n",{flag:"wx"});await rename(temp,destination);}finally{await rm(temp,{force:true});}
 console.log("Original PMD progression: "+catalog.profiles.length+" profiles, 100 levels per profile; "+destination);
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)main().catch(error=>{console.error(error.message);process.exitCode=1;});
