// GS178 group 2: local reference projection for the Tiny Woods defeat.
// Extract text only from the pinned owner-local checkout; never commit it.
import {readFile,mkdir,writeFile,rename,rm} from "node:fs/promises";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
const REF="ce5a84a02e9bc5101977908da470fa85fc59e5ff";
function block(source,name){
 const value=source.match(new RegExp("static const struct ScriptCommand "+name+"\\[\\]\\s*=\\s*\\{([\\s\\S]*?)\\n\\};"))?.[1];
 if(!value)throw Error("Missing "+name);
 return value;
}
export function compileDefeat(source){
 const station=block(source,"s_gs178_g2_s0_station_sref_script");
 const player=block(source,"s_gs178_g2_s0_lives0_dlg0");
 const partner=block(source,"s_gs178_g2_s0_lives1_dlg0");
 if(!station.includes("NEXT_DUNGEON(30, SCRIPT_DUNGEON_TINY_WOODS)")||!player.includes("CALL_SCRIPT(WAKEUP_FUNC)")||!partner.includes("WALK_GRID(384, 13)"))throw Error("Unexpected defeat script");
 const variants={};
 for(const variant of [0,1]){
  let pages=[],wait=0,pendingVariant=false,selected=false,voice=false;
  const push=(speaker,raw)=>{
   const text=JSON.parse('"'+raw+'"').replaceAll("{WAIT_PRESS}","\n\n").replaceAll("{CENTER_ALIGN}","").trim();
   if(!text||text.length>4096)throw Error("Invalid defeat dialogue");
   pages.push({speaker,text,waitFrames:Math.min(wait,180),scene:voice?"dark":"woods"});wait=0;
  };
  for(const [code,dark] of [[station,true],[player,false]]){
   voice=dark;wait=0;pendingVariant=false;selected=false;
   for(const line of code.split("\n")){
    const w=line.match(/\bWAIT\((\d+)\)/);
    if(w){wait+=Number(w[1]);continue;}
    if(/\bMSG_VAR\(2, PARTNER_TALK_KIND, 1\)/.test(line)){pendingVariant=true;selected=false;continue;}
    const direct=line.match(/\bMSG_NPC\((\d+),\s*_\("((?:\\.|[^"\\])*)"\)\)/);
    const alt=line.match(/\bVARIANT\(\/\* == \*\/\s*1,\s*_\("((?:\\.|[^"\\])*)"\)\)/);
    const def=line.match(/\bVARIANT_DEFAULT\(_\("((?:\\.|[^"\\])*)"\)\)/);
    if(direct){push(voice?"voice":({"0":"hero","1":"guide","2":"butterfree"})[direct[1]],direct[2]);continue;}
    if(alt&&pendingVariant&&variant===1){push("guide",alt[1]);selected=true;}
    if(def&&pendingVariant){if(!selected)push("guide",def[1]);pendingVariant=false;}
   }
  }
  if(pages.length!==11||pages[0].speaker!=="voice"||pages.slice(1).some(p=>!["hero","guide","butterfree"].includes(p.speaker)))throw Error("Unexpected defeat dialogue count "+pages.length);
  variants[variant]=pages;
 }
 return {version:1,scene:"tiny-woods-defeat",sourceCommit:REF,timingVerified:false,variants};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const checkout=resolve(process.argv[2]??fileURLToPath(new URL("./reference/pmd-red",import.meta.url)));
 const git=spawnSync("git",["-C",checkout,"rev-parse","HEAD"],{encoding:"utf8"});
 if(git.status!==0||git.stdout.trim()!==REF)throw Error("Run npm run gba:reference first (pinned checkout required)");
 const data=compileDefeat(await readFile(resolve(checkout,"src/data/ground/ground_data_d01p01_station.h"),"utf8"));
 const out=fileURLToPath(new URL("../../client/public/dungeon/story-local/defeat.json",import.meta.url));
 await mkdir(dirname(out),{recursive:true});
 try{await writeFile(out+".tmp",JSON.stringify(data));await rename(out+".tmp",out);}finally{await rm(out+".tmp",{force:true});}
 console.log(JSON.stringify({scene:data.scene,variants:2,pages:11,timingVerified:false}));
}
