// Recover the original Wigglytuff introduction's B24P regional mapping.
// Source: pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8,
// src/data/ground/ground_data_t01p01_station.h GS1 g9 s0 lives0 dlg0.
// No US ROM offsets, dialogue copies, asset installation or campaign writes.
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {extractGroundNavigation,decodeGroundScriptHeader} from "./ground-navigation-reader.mjs";
import {postRescueProbe} from "./probe-post-rescue-scenes.mjs";

const MD5="9837da1fdfe900c52f2109d9718d4e85";
export function matchIntroCommands(commands){
 const marks=commands.filter(c=>c.opcode===0x3b&&[0x17,0x18,0x19].includes(c.argByte));
 if(marks.length!==3||marks.some((c,i)=>c.argByte!==0x17+i||c.argShort!==(i===2?4:0)||c.arg1!==0||c.arg2!==0))return null;
 if(commands.at(-1)?.opcode!==0xef)return null;
 return marks.map((c,i)=>({offset:c.offset,operation:c.argByte,meaning:["gift-wild-plains-and-mist-rise-forest","prepare-magnemite-name","grant-power-plant-and-magnemite"][i]}));
}

export function inspectWigglytuffIntro(rom,nav){
 const table=nav.scriptMapTable;
 if(table?.profile!=="B24P-split-town-and-base"||table.commandStride!==24)throw Error("Unverified B24P navigation table");
 const targets=[];
 for(const b of table.bindings.filter(b=>["POKEMON_SQUARE","POKEMON_SQUARE_EU_VARIANT"].includes(b.id))){
  const at=table.offset+b.nativeMapId*4;
  if(rom.readUInt32LE(at)!==0x08000000+b.headerOffset)throw Error("Town binding mismatch");
  const h=decodeGroundScriptHeader(rom,b.headerOffset,24);
  targets.push({label:"wigglytuff-intro-candidate",referenceMap:1,nativeMaps:[b.nativeMapId],groups:h.groups.map(g=>g.group)});
 }
 if(!targets.length)throw Error("No verified Pokémon Square binding");
 const probe=postRescueProbe(rom,nav,{selectedTargets:targets,scanReunion:false});
 const candidates=[];
 for(const scene of probe.scenes)for(const g of scene.groups)for(const s of g.sectors)for(const a of s.actors)for(const slot of a.slots){
  if(!["bounded","structural-span-candidate"].includes(slot.status))continue;
  const markers=matchIntroCommands(slot.commands);
  if(!markers)continue;
  candidates.push({nativeMapId:scene.nativeMapId,headerOffset:scene.headerOffset,group:g.group,sector:s.sector,actorKind:a.kind,actorPosition:a.position,scriptOffset:slot.scriptOffset,role:slot.role,spanStatus:slot.status,markers,
   commands:slot.commands,actors:s.actors.map(({slots,...actor})=>actor),stations:s.stations,effects:s.effects,objects:s.objects,active:false});
 }
 const unique=new Set(candidates.map(c=>c.scriptOffset));
 return {version:1,scene:"wigglytuff-intro",gameCode:"B24P",romMd5:MD5,active:false,status:unique.size===1?"unique-script-signature-candidate":unique.size>1?"ambiguous-signature-candidates":"no-complete-signature-candidate",
  source:{map:1,group:9,sector:0,scenarioBefore:[5,3],scenarioAfter:[5,4],grants:[12,18,41],storyRecruit:81},
  targets,candidates,note:"Static structural candidates only; does not certify dialogue execution, cues, choreography, branch reachability or visual/audio parity."};
}

// Compact diagnostic for sharing results without thousands of lines of
// per-language message metadata. The full report remains the default.
export function summarizeWigglytuffIntro(report){
 return {scene:report.scene,status:report.status,source:report.source,active:false,
  candidates:report.candidates.map(c=>({
   nativeMapId:c.nativeMapId,headerOffset:c.headerOffset,group:c.group,sector:c.sector,
   scriptOffset:c.scriptOffset,role:c.role,spanStatus:c.spanStatus,markers:c.markers,
   commandCount:c.commands.length,messageCount:c.commands.filter(q=>q.message).length,
   unresolvedMessages:c.commands.filter(q=>q.message&&
    (q.message.status!=="validated-five-language-block"||q.message.languages.some(t=>t.unknownTokenCount!==0)))
    .map(q=>({offset:q.offset,opcode:q.opcode,status:q.message.status,languages:q.message.languages.filter(t=>t.unknownTokenCount!==0).map(t=>({language:t.language,unknownTokenCount:t.unknownTokenCount}))})),
   actors:c.actors.map(a=>({kind:a.kind,position:a.position,directionRaw:a.directionRaw})),
   scenarioWrites:c.stations.flatMap(st=>st.commands.filter(q=>q.opcode===0xa9).map(q=>({stationStatus:st.status,...q})))
  })),note:report.note};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),summary=args.includes("--summary");
 const paths=args.filter(a=>a!=="--summary");
 if(paths.length!==1||args.length!==1+Number(summary))throw Error("Usage: node inspect-wigglytuff-intro.mjs <verified B24P ROM> [--summary]");
 const rom=await readFile(resolve(paths[0]));
 if(rom.toString("ascii",0xac,0xb0)!=="B24P"||createHash("md5").update(rom).digest("hex")!==MD5)throw Error("Expected verified B24P ROM");
 const report=inspectWigglytuffIntro(rom,extractGroundNavigation(rom));
 console.log(JSON.stringify(summary?summarizeWigglytuffIntro(report):report,null,2));
}
