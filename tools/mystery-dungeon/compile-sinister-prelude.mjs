// Local extraction of the post-Wigglytuff story. Source text is never committed.
import {readFile,mkdir,writeFile,rename,rm} from "node:fs/promises";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {PMD_RED_COMMIT as REF,storyReferencePath,assertStoryReference} from "./pmd-red-story-reference.mjs";
function block(source,name){
 const value=source.match(new RegExp("static const struct ScriptCommand "+name+"\\[\\]\\s*=\\s*\\{([^]*?)\\n\\};"))?.[1];
 if(!value)throw Error("Missing "+name);
 return value;
}
export function readPreludePages(script,variant,group,overheard=[]){
 if(![1,2,3].includes(variant)||![3,23,24,30,31].includes(group))throw Error("Invalid prelude variant");
 let wait=0,cues=[],musicStep=group<30?25:26,branch=null,inserted=false;
 const pages=[];
 const take=()=>group<30?700:group===30?(musicStep===29?711:musicStep===25?712:710):(musicStep===29?722:musicStep===25?721:720);
 const push=(slot,text,mode="dialogue",shot=take())=>{
  pages.push({speakerSlot:slot,text,waitFrames:wait,cues,mode,take:shot,musicStep,entry:false});
  wait=0;cues=[];
 };
 function flush(){
  if(!branch)return;
  const selected=branch[variant]??branch.default;
  if(!selected?.length)throw Error("Missing partner branch");
  for(const text of selected)push(1,text);
  branch=null;
 }
 for(const line of script.split("\n")){
  const alt=line.match(/\bVARIANT\(\/\* == \*\/\s*(\d+),\s*_\(("(?:\\.|[^"\\])*")\)\)/),def=line.match(/\bVARIANT_DEFAULT\(_\(("(?:\\.|[^"\\])*")\)\)/);
  if(alt||def){if(!branch)throw Error("Orphan variant");(branch[alt?alt[1]:"default"]??=[]).push(JSON.parse(alt?alt[2]:def[1]));continue;}
  flush();
  if(/\bMSG_VAR\(2, PARTNER_TALK_KIND, 1\)/.test(line)){branch={};continue;}
  const w=line.match(/\bWAIT\((\d+)\)/);if(w){wait+=Number(w[1]);continue;}
  const cue=line.match(/\bFANFARE_PLAY2\((\d+)\)/);if(cue){cues.push({id:Number(cue[1]),at:wait});continue;}
  if(line.includes("BGM_SWITCH(MUS_THERES_TROUBLE)")){musicStep=29;continue;}
  if(line.includes("BGM_FADEOUT(")||line.includes("BGM_STOP")){musicStep=25;continue;}
  if(group===30&&line.includes("ALERT_CUE(10)")&&!inserted){
   if(overheard.length!==2)throw Error("Missing Pelipper side track");
   inserted=true;for(const text of overheard)push(5,text,"dialogue",713);
   continue;
  }
  const m=line.match(/\b(MSG_NPC|MSG_ON_BG_AUTO)\((-?\d+),\s*_\(("(?:\\.|[^"\\])*")\)\)/);
  if(m){push(m[1]==="MSG_ON_BG_AUTO"?-1:Number(m[2]),JSON.parse(m[3]),m[1]==="MSG_ON_BG_AUTO"?"dark":"dialogue");continue;}
  if(/\bMSG_/.test(line))throw Error("Unsupported prelude message");
 }
 flush();
 if(!pages.length||group===30&&!inserted)throw Error("Empty or incomplete prelude");
 return pages;
}
export function compileSinisterPrelude(inside,outside,events){
 const expected=[
  [3,["JUMPIF(JUDGE_GE, CLEAR_COUNT, 3","EXECUTE_SUBSTATION(MAP_TEAM_BASE_INSIDE, 3, 0)","SCENARIO_CALC(SCENARIO_MAIN,  5,  5)"]],
  [4,["EXECUTE_SUBSTATION(MAP_TEAM_BASE_INSIDE, 23, 0)","SCENARIO_CALC(SCENARIO_MAIN,  5,  6)"]],
  [5,["EXECUTE_SUBSTATION(MAP_TEAM_BASE, 30, 0)","SCENARIO_CALC(SCENARIO_MAIN,  5,  7)"]],
  [6,["EXECUTE_SUBSTATION(MAP_TEAM_BASE_INSIDE, 24, 0)","SCENARIO_CALC(SCENARIO_MAIN,  5,  8)"]],
  [7,["EXECUTE_SUBSTATION(MAP_TEAM_BASE, 31, 0)","CMD_UNK_AF(RESCUE_DUNGEON_SINISTER_WOODS, TRUE)","SCENARIO_CALC(SCENARIO_MAIN,  5,  9)"]]
 ];
 for(const [id,markers] of expected){const code=block(events,"s_script_EVENT_M01E03A_L00"+id);let prior=-1;for(const marker of markers){const at=code.indexOf(marker);if(at<=prior)throw Error("Unexpected native prelude sequence "+id);prior=at;}}
 const side=block(outside,"s_gs9_g30_s0_lives5_dlg0");
 const overheard=[...side.matchAll(/MSG_OVERHEARD\(_\(("(?:\\.|[^"\\])*")\)\)/g)].map(m=>JSON.parse(m[1]));
 const steps={};
 for(const [step,map,group] of [[0,12,3],[2,12,23],[3,9,30],[4,12,24],[5,9,31]]){
  const source=map===12?inside:outside;
  const stem="s_gs"+map+"_g"+group+"_s0_";
  const station=block(source,stem+"station_sref_script");
  if(!station.includes("SELECT_MAP("+(map===12?"MAP_TEAM_BASE_INSIDE":"MAP_TEAM_BASE")+")")||!station.includes("BGM_SWITCH(MUS_RESCUE_TEAM_BASE)"))throw Error("Unexpected station "+stem);
  const script=map===12?station:block(source,stem+"lives0_dlg0");
  const variants=Object.fromEntries([1,2,3].map(v=>[v,readPreludePages(script,v,group,overheard)]));
  if(map===12&&Object.values(variants).some(p=>p.length!==1))throw Error("Unexpected dawn pages");
  steps[step]={map,group,variants};
 }
 return {version:1,scene:"sinister-prelude",sourceCommit:REF,timingVerified:false,steps};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const checkout=resolve(process.argv[2]??storyReferencePath());assertStoryReference(checkout);
 const root=resolve(checkout,"src/data/ground");
 const data=compileSinisterPrelude(...await Promise.all(["ground_data_b01p02a_station.h","ground_data_b01p01a_station.h","ground_event_data.h"].map(n=>readFile(resolve(root,n),"utf8"))));
 const out=fileURLToPath(new URL("../../client/public/dungeon/story-local/sinister-prelude.json",import.meta.url));
 await mkdir(dirname(out),{recursive:true});
 try{await writeFile(out+".tmp",JSON.stringify(data));await rename(out+".tmp",out);}finally{await rm(out+".tmp",{force:true});}
 console.log(JSON.stringify({scene:data.scene,steps:Object.fromEntries(Object.entries(data.steps).map(([k,v])=>[k,Object.values(v.variants).map(p=>p.length)])),timingVerified:false,out}));
}
