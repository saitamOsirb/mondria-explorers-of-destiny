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
 const pages=[];let wait=0,branch=false,cues=[];
 for(const line of script.split("\n")){
  const w=line.match(/\bWAIT\((\d+)\)/);if(w){wait+=Number(w[1]);continue;}
  const cue=line.match(/\bFANFARE_PLAY2\((\d+)\)/);if(cue){cues.push({id:Number(cue[1]),at:wait});continue;}
  if(/\bMSG_VAR\(2, PARTNER_TALK_KIND, 1\)/.test(line)){branch=true;continue;}
  const alt=line.match(/\bVARIANT\(\/\* == \*\/\s*1,\s*_\(("(?:\\.|[^"\\])*")\)\)/);
  const def=line.match(/\bVARIANT_DEFAULT\(_\(("(?:\\.|[^"\\])*")\)\)/);
  const npc=line.match(/\bMSG_NPC\((-?\d+),\s*_\(("(?:\\.|[^"\\])*")\)\)/);
  if(alt||def){if(!branch)throw Error("Unexpected variant");if(variant===1?!alt:!def)continue;}
  else if(npc)branch=false;
  else {if(/\bMSG_/.test(line))throw Error("Unsupported dialogue opcode");if(line.trim()&&!line.includes("PORTRAIT"))branch=false;continue;}
  pages.push({speakerSlot:npc?Number(npc[1]):1,text:JSON.parse(npc?npc[2]:(alt??def)[1]),waitFrames:wait,cues});wait=0;cues=[];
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
// GS12 g2 is a dialogue-free station. Preserve its parallel actor cue and
// GS162 g2's fade/camera/audio boundaries rather than fabricating a page.
export function compileSteelNightDream(inside,dream){
 const station=(source,map,group)=>block(source,"s_gs"+map+"_g"+group+"_s0_station_sref_script");
 const actor=(source,map,group)=>block(source,"s_gs"+map+"_g"+group+"_s0_lives0_dlg0");
 const ordered=(code,markers)=>{let pos=-1;for(const marker of markers){const next=code.indexOf(marker,pos+1);if(next<0)throw Error("Missing night/dream command "+marker);pos=next;}};
 const nightStation=station(inside,12,2),nightActor=actor(inside,12,2);
 ordered(nightStation,["SELECT_MAP(MAP_TEAM_BASE_INSIDE)","BGM_STOP","FLASH_FROM(TRUE, PALUTIL_KIND_13, 60, RGB_U32(0x00, 0x00, 0x00))","AWAIT_CUE(3)","FLASH_TO(TRUE, PALUTIL_KIND_13, 60, RGB_U32(0x00, 0x00, 0x00))","RET"]);
 ordered(nightActor,["CALL_SCRIPT(INIT_SLEEP_FUNC)","WAIT(120)","ALERT_CUE(3)","HALT"]);
 const dreamStation=station(dream,162,2),dreamActor=actor(dream,162,2);
 ordered(dreamStation,["SELECT_MAP(MAP_PERSONALITY_TEST_CYAN)","BGM_SWITCH(MUS_DREAM)","0x22, 0x01","AWAIT_CUE(3)","FANFARE_FADEOUT2(60, 453)","BGM_FADEOUT(60)","0x23, 0x01","0x97, 0x00","WAIT(30)","RET"]);
 ordered(dreamActor,["SELECT_ANIMATION(6)","WAIT(60)","TEXTBOX_CLEAR","WAIT(60)","TEXTBOX_CLEAR","WAIT(30)","FANFARE_PLAY2(453)","0x97, 0x00,  0x0002","WAIT(30)","0x97, 0x00,  0x0001","PORTRAIT(PLACEMENT_LEFT_BOTTOM_2, 0x0000, 0x0000000c)","PORTRAIT_REP(0x0000, 0x00000000)","ALERT_CUE(3)","HALT"]);
 const nightPosition=inside.match(/s_gs12_g2_s0_lives\[\][^]*?\{\s*30,\s*29,\s*0,\s*CPOS_HALFTILE\s*\}/);
 const dreamPosition=dream.match(/s_gs162_g2_s0_lives\[\][^]*?\{\s*30,\s*19,\s*CPOS_HALFTILE,\s*CPOS_HALFTILE\s*\}/);
 if(!nightPosition||!dreamPosition)throw Error("Unexpected sleep/dream actor position");
 const pages=extractSteelPrelude(dreamActor);
 if(pages.length!==12||pages.map(p=>p.waitFrames).join(",")!=="60,0,0,0,60,0,0,60,0,0,0,0"||pages[7].cues.length!==1||pages[7].cues[0].id!==453||pages[7].cues[0].at!==30)throw Error("Unexpected dream message/cue order");
 return {night:{map:12,group:2,pages:[],fadeInFrames:60,sleepFrames:120,fadeOutFrames:60,cue:3},dream:{map:162,group:2,pages,fadeInFrames:60,fadeOutFrames:60,tailFrames:30,fadeCue:453,shakeAt:7,shakeChangeAt:8,portraitAt:8,portraitExpression:12}};
}
export function compileSteelPrelude(dream,inside,events){
 const event=id=>block(events,"s_script_EVENT_M01E02B_L00"+id);
 const required=[["EXECUTE_SUBSTATION(MAP_TEAM_BASE_INSIDE, 2, 0)","EXECUTE_SUBSTATION(162, 2, 0)","EXECUTE_SUBSTATION(MAP_TEAM_BASE_INSIDE, 20, 0)"],["EXECUTE_SUBSTATION(182, 1, 0)","NEXT_DUNGEON(0, SCRIPT_DUNGEON_MT_STEEL)"],["EXECUTE_SUBSTATION(MAP_TEAM_BASE_INSIDE, 21, 0)"],["EXECUTE_SUBSTATION(182, 2, 0)","NEXT_DUNGEON(0, SCRIPT_DUNGEON_MT_STEEL)"],["EXECUTE_SUBSTATION(183, 1, 0)","EXECUTE_SUBSTATION(MAP_TEAM_BASE, 28, 0)","SET_RESCUE_CONQUERED(RESCUE_DUNGEON_MT_STEEL)"]];
 for(let i=0;i<required.length;i++){const code=event(i+4);let previous=-1;for(const marker of required[i]){const at=code.indexOf(marker);if(at<=previous)throw Error("Unexpected Mt. Steel event order");previous=at;}}
 const station=(source,map,group)=>block(source,"s_gs"+map+"_g"+group+"_s0_station_sref_script");
 const dialogue=(source,map,group)=>block(source,"s_gs"+map+"_g"+group+"_s0_lives0_dlg0");
 const dreamStation=station(dream,162,2),briefingStation=station(inside,12,20),defeatStation=station(inside,12,21);
 if(!dreamStation.includes("BGM_SWITCH(MUS_DREAM)")||!briefingStation.includes("SELECT_MAP(MAP_TEAM_BASE_INSIDE)")||!defeatStation.includes("BGM_SWITCH(MUS_RESCUE_TEAM_BASE)")||!dialogue(inside,12,20).includes("CALL_SCRIPT(WAKEUP_FUNC)"))throw Error("Unexpected Mt. Steel prelude stations");
 const groups={...compileSteelNightDream(inside,dream),briefing:{map:12,group:20,pages:[...extractSteelPrelude(briefingStation),...extractSteelPrelude(dialogue(inside,12,20))]},defeat:{map:12,group:21,pages:extractSteelPrelude(defeatStation)}};
 for(const [key,slots] of [["dream",Array(12).fill(0).join(",")],["briefing","-1,-1,-1,-1,-1,2,2,2,2,2,2,2,2,0,0,0"],["defeat","-1"]])if(groups[key].pages.map(p=>p.speakerSlot).join(",")!==slots)throw Error("Unexpected prelude pages "+key);
 return groups;
}
// GS9 g28 has actual choice branches. Keep each label as a separate
// segment rather than concatenating mutually exclusive native dialogue.
export function readSteelReturnSegment(code,variant){
 const pages=[];let group=null,wait=0,cues=[],choices=[];
 const push=(speakerSlot,text)=>{pages.push({speakerSlot,text:JSON.parse(text),mode:"dialogue",waitFrames:wait,cues});wait=0;cues=[];};
 const flush=()=>{if(!group)return;const rows=group[variant]??group.default;if(!rows?.length)throw Error("Missing return branch");for(const row of rows)push(1,row);group=null;};
 for(const line of code.split("\n")){
  const alt=line.match(/\bVARIANT\(\/\* == \*\/\s*(\d+),\s*_\((".*")\)\)/),def=line.match(/\bVARIANT_DEFAULT\(_\((".*")\)\)/);
  if(alt||def){if(!group)throw Error("Orphan return variant");(group[alt?alt[1]:"default"]??=[]).push(alt?alt[2]:def[1]);continue;}
  flush();
  if(/\b(?:MSG_VAR\(2, PARTNER_TALK_KIND, 1\)|ASK3_VAR\(.*PARTNER_TALK_KIND\))/.test(line)){group={};continue;}
  const choice=line.match(/\bCHOICE\(\/\* label \*\/\s*(\d+),\s*_\((".*")\)\)/);
  if(choice){choices.push({target:Number(choice[1]),text:JSON.parse(choice[2])});continue;}
  const w=line.match(/\bWAIT\((\d+)\)/);if(w){wait+=Number(w[1]);continue;}
  const cue=line.match(/\bFANFARE_PLAY2\((\d+)\)/);if(cue){cues.push({id:Number(cue[1]),at:wait});continue;}
  const m=line.match(/\b(MSG_NPC|MSG_QUIET)\((-?\d+),\s*_\((".*")\)\)/);
  if(m){push(Number(m[2]),m[3]);if(m[1]==="MSG_QUIET")pages.at(-1).mode="thought";continue;}
  const plain=line.match(/\bMSG_INSTANT\(_\((".*")\)\)/);
  if(plain){push(-1,plain[1]);continue;}
  const ask=line.match(/\bASK[12]\(.*\/\* speaker \*\/\s*(-?\d+),\s*_\((".*")\)\)/);
  if(ask){push(Number(ask[1]),ask[2]);continue;}
  if(/\b(?:MSG_|ASK3_|CHOICE\()/.test(line))throw Error("Unsupported return opcode");
 }
 flush();
 if(!pages.length||choices.length!==0&&choices.length!==2)throw Error("Invalid return segment");
 return {pages,choices};
}
export function compileSteelReturn(outside,dream,inside,events){
 const code=block(outside,"s_gs9_g28_s0_lives0_dlg0"),station=block(outside,"s_gs9_g28_s0_station_sref_script");
 if(!station.includes("BGM_SWITCH(MUS_A_SUCCESSFUL_RESCUE)"))throw Error("Unexpected return music");
 const reward="SPECIAL_TEXT(SPECIAL_TEXT_ITEM_REWARD, 6, 1)",split=code.indexOf(reward),tail=code.indexOf("SPECIAL_TEXT(SPECIAL_TEXT_UNK_2C, 73, 1)");
 if(split<0||tail<=split||!code.slice(split,tail).includes("SPECIAL_TEXT(SPECIAL_TEXT_UNK_2C, 20, 1)"))throw Error("Unexpected reward order");
 const before=code.slice(0,split),after=code.slice(tail).split("\n").slice(1).join("\n");
 const parts=after.split(/^\s*LABEL\((\d+)\),[^\n]*$/m),segments={start:parts[0]};
 for(let i=1;i<parts.length;i+=2)segments[parts[i]]=parts[i+1];
 if(Object.keys(segments).sort().join(",")!=="27,28,29,30,32,33,start")throw Error("Unexpected return labels");
 const variants={};
 const targets={start:[27,28],28:[29,30],29:[27],30:[32,32],32:[33,33],33:[27],27:[]};
 for(const v of [1,2,3]){
  const graph={};
  for(const [label,source] of Object.entries(segments)){
   const segment=readSteelReturnSegment(source,v),expected=targets[label];
   const jump=source.match(/JUMP_LABEL\((\d+)\)/);
   const next=segment.choices.length?null:jump?Number(jump[1]):label==="33"?27:null;
   if((segment.choices.length?segment.choices.map(c=>c.target):next===null?[]:[next]).join(",")!==expected.join(","))throw Error("Unexpected branch "+label);
   graph[label]={...segment,next};
  }
  variants[v]={before:readSteelReturnSegment(before,v).pages,graph};
 }
 const event=block(events,"s_script_EVENT_M01E03A_L001");
 if(!event.includes("EXECUTE_SUBSTATION(162, 3, 0)")||!event.includes("EXECUTE_SUBSTATION(MAP_TEAM_BASE_INSIDE, 22, 0)"))throw Error("Unexpected next morning event");
 const nextDream=extractSteelPrelude(block(dream,"s_gs162_g3_s0_lives0_dlg0"));
 const dawn=extractSteelPrelude(block(inside,"s_gs12_g22_s0_station_sref_script"));
 if(nextDream.length!==10||dawn.length!==1)throw Error("Unexpected next morning pages");
 return {map:9,group:28,rewards:{table:6,poke:500,items:[20,73]},variants,nextDream,dawn};
}
// The dungeon battle introduction is not part of GS183: it is defined by
// dungeon_cutscene_skarmory.c and dungeon_boss_dialogue.c.
export function compileSteelBossDialogue(source,cutscene){
 const groups={};
 for(const [key,prefix,count] of [["first","PreFight",9],["retry","ReFight",3]]){
  const fn="Skarmory"+prefix+"Dialogue";
  const begin=cutscene.indexOf("void "+fn+"(void)"),end=cutscene.indexOf("\n}",begin);
  if(begin<0||end<0)throw Error("Missing boss cutscene");
  const native=cutscene.slice(begin,end);
  const names=[...native.matchAll(/DisplayDungeonDialogue_Async\(&?gSkarmory(?:PreFight|ReFight)Dialogue_(\d+)\)/g)].map(m=>Number(m[1]));
  if(names.join(",")!==Array.from({length:count},(_,i)=>i+1).join(",")||!native.includes("DungeonStartNewBGM(MUS_BOSS_BATTLE)"))throw Error("Unexpected boss scene order");
  const records=[];
  for(let i=1;i<=count;i++){
   const name="gSkarmory"+prefix+"Dialogue_"+i;
   const body=source.match(new RegExp("const struct DungeonDialogueStruct "+name+"(?:\\[\\])?\\s*=\\s*\\{([\\s\\S]*?)\\n\\};"))?.[1];
   if(!body)throw Error("Missing "+name);
   const rows=[...body.matchAll(/\.speciesId\s*=\s*(\w+),\s*\.allowType\s*=\s*(\w+),\s*\.str\s*=\s*_\((".*")\)/g)].map(m=>({speaker:({DIALOGUE_MONSTER_PARTNER:"partner",MONSTER_DIGLETT:"diglett",MONSTER_SKARMORY:"skarmory"})[m[1]],branch:m[2],text:JSON.parse(m[3])}));
   if(!rows.length||rows.some(r=>!r.speaker||!["DIALOGUE_ALLOW_ALL","DIALOGUE_ONLY_SQUIRTLE_TOTODILE"].includes(r.branch))||rows.filter(r=>r.branch==="DIALOGUE_ALLOW_ALL").length!==1)throw Error("Unexpected boss dialogue "+name);
   records.push(rows);
  }
  groups[key]={};
  for(const variant of [1,2,3])groups[key][variant]=records.map(rows=>{
   const r=(variant===1?rows.find(r=>r.branch==="DIALOGUE_ONLY_SQUIRTLE_TOTODILE"):null)??rows.find(r=>r.branch==="DIALOGUE_ALLOW_ALL");
   return {speaker:r.speaker,text:r.text};
  });
 }
 return groups;
}
export function compileSteelFollowup(outside,town,events){
 const morning=block(outside,"s_gs9_g29_s0_lives0_dlg0");
 const parts=morning.split(/^\s*LABEL\((\d+)\),[^\n]*$/m),segments={start:parts[0]};
 for(let i=1;i<parts.length;i+=2)segments[parts[i]]=parts[i+1];
 if(Object.keys(segments).sort().join(",")!=="5,6,9,start")throw Error("Unexpected morning labels");
 const variants={};
 for(const v of [1,2,3]){
  const graph={};
  for(const [label,source] of Object.entries(segments)){
   const g=readSteelReturnSegment(source,v);
   if(g.choices.map(c=>c.target).join(",")!==(label==="start"?"5,6":""))throw Error("Unexpected morning choices");
   if(label==="6"&&!source.includes("JUMP_LABEL(9)"))throw Error("Missing morning jump");
   graph[label]={...g,next:label==="5"||label==="6"?9:null};
  }
  variants[v]=graph;
 }
 const event=block(events,"s_script_EVENT_M01E03A_L002"),station=block(town,"s_gs1_g9_s0_station_sref_script");
 if(!event.includes("EXECUTE_SUBSTATION(MAP_TEAM_BASE, 29, 0)")||!event.includes("SCENARIO_CALC(SCENARIO_MAIN,  5,  3)")||!station.includes("SCENARIO_CALC(SCENARIO_MAIN,  5,  4)"))throw Error("Unexpected Wigglytuff scenario");
 const code=block(town,"s_gs1_g9_s0_lives0_dlg0");
 const markers=[...code.matchAll(/\{\s*0x3b,\s*0x(17|18|19),\s*0x(0000|0004),\s*0x00000000,\s*0x00000000,\s*NULL\s*\}/g)];
 if(markers.map(m=>m[1]+":"+m[2]).join(",")!=="17:0000,18:0000,19:0004"||!code.includes("RENAME_ALLY(-1)"))throw Error("Unexpected introduction grants");
 const gifts=readSteelReturnSegment(code.slice(0,markers[0].index),2);
 const join=readSteelReturnSegment(code.slice(markers[0].index,markers[2].index),2);
 const end=readSteelReturnSegment(code.slice(markers[2].index),2);
 if(gifts.pages.length!==6||join.choices.map(c=>c.target).join(",")!=="0,1"||end.pages.length!==6)throw Error("Unexpected introduction branches");
 return {morning:{map:9,group:29,variants},intro:{map:1,group:9,areas:[12,18,41],recruit:81,gifts:gifts.pages,join,end:end.pages}};
}
export function compileMtSteel(entry,end,dream,inside,events,outside,bossDialogue,bossCutscene,town){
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
 return {version:1,scene:"mt-steel",sourceCommit:REF,timingVerified:false,variants,prelude:compileSteelPrelude(dream,inside,events),returnStory:compileSteelReturn(outside,dream,inside,events),boss:compileSteelBossDialogue(bossDialogue,bossCutscene),followup:compileSteelFollowup(outside,town,events)};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),install=args.includes("--install"),positional=args.filter(x=>x!=="--install");
 const checkout=resolve(positional[0]??storyReferencePath());assertStoryReference(checkout);
 const root=resolve(checkout,"src/data/ground");
 const data=compileMtSteel(...await Promise.all(["ground_data_d03p01_station.h","ground_data_d03p02_station.h","ground_data_a01p01_station.h","ground_data_b01p02a_station.h","ground_event_data.h","ground_data_b01p01a_station.h"].map(n=>readFile(resolve(root,n),"utf8"))),...await Promise.all(["dungeon_boss_dialogue.c","dungeon_cutscene_skarmory.c"].map(n=>readFile(resolve(checkout,"src",n),"utf8"))),await readFile(resolve(root,"ground_data_t01p01_station.h"),"utf8"));
 // Keep generated dialogue in the local tooling area, not public assets.
 const out=resolve(positional[1]??fileURLToPath(new URL(install?"../../client/public/dungeon/story-local/mt-steel.json":"./local-rom-assets/mt-steel-story.json",import.meta.url)));
 await mkdir(dirname(out),{recursive:true});
 try{await writeFile(out+".tmp",JSON.stringify(data));await rename(out+".tmp",out);}finally{await rm(out+".tmp",{force:true});}
 console.log(JSON.stringify({scene:data.scene,groups:Object.keys(data.variants),prelude:Object.fromEntries(Object.entries(data.prelude).map(([key,g])=>[key,g.pages.length])),returnStory:true,boss:{first:9,retry:3},followup:true,timingVerified:false,out}));
}
