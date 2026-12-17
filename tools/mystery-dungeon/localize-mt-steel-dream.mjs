// Local-only B24P dream localization. Match all 12 messages in one native
// actor script, in order, and never accept an isolated global text match.
import {readFile,writeFile,rename,rm} from "node:fs/promises";
import {createHash} from "node:crypto";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {extractGroundNavigation,decodeGroundScriptHeader} from "./ground-navigation-reader.mjs";
import {buildRecordIndex} from "./ground-cue-evidence.mjs";
import {collectMessageCandidates} from "./ground-b24p-first-base-messages.mjs";
import {referenceTextKey,projectNativeText} from "./localize-base-runtime.mjs";
const MD5="9837da1fdfe900c52f2109d9718d4e85",REF="ce5a84a02e9bc5101977908da470fa85fc59e5ff";
export function matchDreamPages(pages,blocks,language){
 if(pages.length!==12||blocks.length!==12)return null;
 const translated=[];
 for(let i=0;i<12;i++){
  const en=blocks[i].translations?.find(t=>t.language==="en"),target=blocks[i].translations?.find(t=>t.language===language);
  if(!en||!target||en.unknownTokenCount!==0||target.unknownTokenCount!==0)return null;
  const key=referenceTextKey(pages[i].text),native=referenceTextKey(projectNativeText(en.tokens)),text=projectNativeText(target.tokens);
  if(!key||key!==native||!text)return null;
  const args=s=>[...(s.match(/\{(?:NAME_[012]|POKEMON_0|TEAM_NAME)\}/g)??[])].sort().join("|");
  if(args(pages[i].text)!==args(text))return null;
  translated.push({...pages[i],text});
 }
 return translated;
}
export function discoverDream(rom,nav,pages){
 const table=nav.scriptMapTable;
 if(table?.profile!=="B24P-split-town-and-base"||table.commandStride!==24||!Number.isInteger(table.offset))throw Error("Unverified B24P map table");
 const seen=new Set(),matches=[];
 // Regional map IDs can differ. Require actual table membership, actor
 // placement, bounded script, and complete ordered dialogue identity.
 for(let id=105;id<256;id++){
  const at=table.offset+id*4;if(at+4>rom.length)break;
  const headerOffset=rom.readUInt32LE(at)-0x08000000;
  if(headerOffset<0||headerOffset%4||headerOffset+12>rom.length||seen.has(headerOffset))continue;
  seen.add(headerOffset);
  let header;try{header=decodeGroundScriptHeader(rom,headerOffset,24);}catch{continue;}
  const bounds=buildRecordIndex(header);
  for(const group of header.groups)for(const sector of group.sectors){
   if(sector.sector!==0)continue;
   for(const actor of sector.lives){
    if(actor.kind!==0||actor.position.xTiles!==30||actor.position.yTiles!==19)continue;
    const start=actor.scriptOffsets[0],end=bounds.get(start)?.offset;
    if(!Number.isInteger(start)||!Number.isInteger(end))continue;
    let result;try{result=collectMessageCandidates(rom,start,end);}catch{continue;}
    if(result.invalid||!matchDreamPages(pages,result.blocks,"es"))continue;
    matches.push({nativeMap:id,headerOffset,group:group.group,scriptOffset:start,blocks:result.blocks});
   }
  }
 }
 if(matches.length!==1)throw Error("Expected one exact B24P dream actor; found "+matches.length);
 return matches[0];
}
async function main(){
 if(process.argv.length!==3)throw Error('Usage: npm run gba:mt-steel:localize-dream -- "D:\\pmd.gba"');
 const rom=await readFile(resolve(process.argv[2]));
 if(rom.toString("ascii",0xac,0xb0)!=="B24P"||createHash("md5").update(rom).digest("hex")!==MD5)throw Error("Verified B24P01 ROM required");
 const folder=new URL("../../client/public/dungeon/story-local/",import.meta.url);
 const pkg=JSON.parse(await readFile(new URL("mt-steel.json",folder),"utf8"));
 if(pkg.scene!=="mt-steel"||pkg.version!==1||pkg.sourceCommit!==REF||pkg.prelude?.dream?.group!==2)throw Error("Install Mt Steel reference first");
 const pages=pkg.prelude.dream.pages,match=discoverDream(rom,extractGroundNavigation(rom),pages);
 const out=new URL("mt-steel-dream-es.json",folder),tmp=new URL("mt-steel-dream-es.json.tmp",folder);
 const localized=matchDreamPages(pages,match.blocks,"es");
 try{await writeFile(tmp,JSON.stringify({version:1,scene:"mt-steel-dream",language:"es",sourceCommit:REF,romMd5:MD5,referencePages:pages.map(p=>p.text),pages:localized,timingVerified:false}));await rename(tmp,out);}finally{await rm(tmp,{force:true});}
 console.log(JSON.stringify({matched:localized.length,nativeMap:match.nativeMap,group:match.group,scriptOffset:match.scriptOffset,timingVerified:false}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
