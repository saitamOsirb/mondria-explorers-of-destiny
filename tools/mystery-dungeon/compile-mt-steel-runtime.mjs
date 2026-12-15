// Extract local source dialogue and command order; no dialogue bundled in source control.
import {readFile,mkdir,writeFile,rename,rm} from "node:fs/promises";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {PMD_RED_COMMIT as REF,storyReferencePath,assertStoryReference} from "./pmd-red-story-reference.mjs";
function block(source,name){
 const value=source.match(new RegExp("static const struct ScriptCommand "+name+"\\[\\]\\s*=\\s*\\{([^]*?)\\n\\};"))?.[1];
 if(!value)throw Error("Missing "+name);
 return value;
}
export function extractSteelPages(script,variant){
 if(![1,2,3].includes(variant))throw Error("Invalid partner variant");
 const pages=[];let wait=0,branch=false;
 for(const line of script.split("\n")){
  const w=line.match(/\bWAIT\((\d+)\)/);if(w){wait+=Number(w[1]);continue;}
  if(/\bMSG_VAR\(2, PARTNER_TALK_KIND, 1\)/.test(line)){branch=true;continue;}
  const alt=line.match(/\bVARIANT\(\/\* == \*\/\s*1,\s*_\(("(?:\\.|[^"\\])*")\)\)/);
  const def=line.match(/\bVARIANT_DEFAULT\(_\(("(?:\\.|[^"\\])*")\)\)/);
  const npc=line.match(/\bMSG_NPC\((-?\d+),\s*_\(("(?:\\.|[^"\\])*")\)\)/);
  if(alt||def){if(!branch)throw Error("Unexpected variant");if(variant===1?!alt:!def)continue;}
  else if(npc)branch=false;
  else {if(/\bMSG_/.test(line))throw Error("Unsupported dialogue opcode");if(line.trim()&&!line.includes("PORTRAIT"))branch=false;continue;}
  pages.push({speakerSlot:npc?Number(npc[1]):1,text:JSON.parse(npc?npc[2]:(alt??def)[1]),waitFrames:wait});wait=0;
 }
 return pages;
}
// Straight-line dialogue projection: explicit waits, not native timing.
export function extractSteelPrelude(script){
 const pages=[];let wait=0,cues=[];
 for(const line of script.split("\n")){
  const w=line.match(/\bWAIT\((\d+)\)/);if(w){wait+=Number(w[1]);continue;}
  const cue=line.match(/\bFANFARE_PLAY2\((\d+)\)/);if(cue){cues.push({id:Number(cue[1]),at:wait});continue;}
  const m=line.match(/\b(MSG_NPC|MSG_QUIET|MSG_ON_BG_AUTO)\((-?\d+),\s*_\(("(?:\\.|[^"\\])*")\)\)/);
  if(!m){if(/\bMSG_/.test(line))throw Error("Unsupported prelude message");continue;}
  const mode=m[1]==="MSG_ON_BG_AUTO"?"dark":m[1]==="MSG_QUIET"?"thought":"dialogue";
  const slot=mode==="dark"?-1:mode==="thought"?0:Number(m[2]);
  pages.push({speakerSlot:slot,text:JSON.parse(m[3]),waitFrames:wait,mode,cues});wait=0;cues=[];
 }
 return pages;
}
export function compileSteelPrelude(dream,inside,events){
 const event=id=>block(events,"s_script_EVENT_M01E02B_L00"+id);
 const required=[["EXECUTE_SUBSTATION(MAP_TEAM_BASE_INSIDE, 2, 0)","EXECUTE_SUBSTATION(162, 2, 0)","EXECUTE_SUBSTATION(MAP_TEAM_BASE_INSIDE, 20, 0)"],["EXECUTE_SUBSTATION(182, 1, 0)","NEXT_DUNGEON(0, SCRIPT_DUNGEON_MT_STEEL)"],["EXECUTE_SUBSTATION(MAP_TEAM_BASE_INSIDE, 21, 0)"],["EXECUTE_SUBSTATION(182, 2, 0)","NEXT_DUNGEON(0, SCRIPT_DUNGEON_MT_STEEL)"],["EXECUTE_SUBSTATION(183, 1, 0)","EXECUTE_SUBSTATION(MAP_TEAM_BASE, 28, 0)","SET_RESCUE_CONQUERED(RESCUE_DUNGEON_MT_STEEL)"]];
 for(let i=0;i<required.length;i++){const code=event(i+4);let previous=-1;for(const marker of required[i]){const at=code.indexOf(marker);if(at<=previous)throw Error("Unexpected Mt. Steel event order");previous=at;}}
 const station=(source,map,group)=>block(source,"s_gs"+map+"_g"+group+"_s0_station_sref_script");
 const dialogue=(source,map,group)=>block(source,"s_gs"+map+"_g"+group+"_s0_lives0_dlg0");
 const dreamStation=station(dream,162,2),briefingStation=station(inside,12,20),defeatStation=station(inside,12,21);
 if(!dreamStation.includes("BGM_SWITCH(MUS_DREAM)")||!briefingStation.includes("SELECT_MAP(MAP_TEAM_BASE_INSIDE)")||!defeatStation.includes("BGM_SWITCH(MUS_RESCUE_TEAM_BASE)")||!dialogue(inside,12,20).includes("CALL_SCRIPT(WAKEUP_FUNC)"))throw Error("Unexpected Mt. Steel prelude stations");
 const groups={dream:{map:162,group:2,pages:extractSteelPrelude(dialogue(dream,162,2))},briefing:{map:12,group:20,pages:[...extractSteelPrelude(briefingStation),...extractSteelPrelude(dialogue(inside,12,20))]},defeat:{map:12,group:21,pages:extractSteelPrelude(defeatStation)}};
 for(const [key,slots] of [["dream",Array(12).fill(0).join(",")],["briefing","-1,-1,-1,-1,-1,2,2,2,2,2,2,2,2,0,0,0"],["defeat","-1"]])if(groups[key].pages.map(p=>p.speakerSlot).join(",")!==slots)throw Error("Unexpected prelude pages "+key);
 return groups;
}
export function compileMtSteel(entry,end,dream,inside,events){
 const variants={};
 for(const [key,source,group,map,music,count,slots] of [
  ["entry",entry,1,182,"MUS_MT_STEEL",5,"1,1,-1,2,1"],
  ["retry",entry,2,182,"MUS_MT_STEEL",5,"1,1,-1,2,1"],
  ["summitRescue",end,1,183,"MUS_IN_THE_DEPTHS_OF_THE_PIT",13,"3,1,1,2,1,1,1,1,-1,1,4,4,4"]
 ]){
  const stem="s_gs"+map+"_g"+group+"_s0_";
  const station=block(source,stem+"station_sref_script");
  if(!station.includes("SELECT_MAP("+map+")")||!station.includes("BGM_SWITCH("+music+")"))throw Error("Unexpected station "+key);
  const script=block(source,stem+"lives0_dlg0");
  const pages={};
  for(const v of [1,2,3]){
   pages[v]=extractSteelPages(script,v);
   if(pages[v].length!==count||pages[v].map(p=>p.speakerSlot).join(",")!==slots)throw Error("Unexpected speaker order "+key+" variant "+v);
  }
  variants[key]={map,group,music,pages};
 }
 return {version:1,scene:"mt-steel",sourceCommit:REF,timingVerified:false,variants,prelude:compileSteelPrelude(dream,inside,events)};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),install=args.includes("--install"),positional=args.filter(x=>x!=="--install");
 const checkout=resolve(positional[0]??storyReferencePath());assertStoryReference(checkout);
 const root=resolve(checkout,"src/data/ground");
 const data=compileMtSteel(...await Promise.all(["ground_data_d03p01_station.h","ground_data_d03p02_station.h","ground_data_a01p01_station.h","ground_data_b01p02a_station.h","ground_event_data.h"].map(n=>readFile(resolve(root,n),"utf8"))));
 // Keep generated dialogue in the local tooling area, not public assets.
 const out=resolve(positional[1]??fileURLToPath(new URL(install?"../../client/public/dungeon/story-local/mt-steel.json":"./local-rom-assets/mt-steel-story.json",import.meta.url)));
 await mkdir(dirname(out),{recursive:true});
 try{await writeFile(out+".tmp",JSON.stringify(data));await rename(out+".tmp",out);}finally{await rm(out+".tmp",{force:true});}
 console.log(JSON.stringify({scene:data.scene,groups:Object.keys(data.variants),prelude:Object.fromEntries(Object.entries(data.prelude).map(([key,g])=>[key,g.pages.length])),timingVerified:false,out}));
}
