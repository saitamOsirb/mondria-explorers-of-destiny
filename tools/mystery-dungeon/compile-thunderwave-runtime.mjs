// Local reference dialogue projection for the Thunderwave rescue.
import {readFile,mkdir,writeFile,rename,rm} from "node:fs/promises";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {readBasePages} from "./compile-base-runtime.mjs";
const REF="ce5a84a02e9bc5101977908da470fa85fc59e5ff";
function block(source,name){
 const value=source.match(new RegExp("static const struct ScriptCommand "+name+"\\[\\]\\s*=\\s*\\{([\\s\\S]*?)\\n\\};"))?.[1];
 if(!value)throw Error("Missing "+name);
 return value;
}
export function compileThunderwave(entry,end,outside,inside){
 const rescue=block(entry,"s_gs180_g3_s0_lives0_dlg0");
 const exit=block(end,"s_gs181_g1_s0_lives0_dlg0");
 if(!rescue.includes("SPECIAL_TEXT(SPECIAL_TEXT_ITEM_REWARD, 3, 1)")||!rescue.includes("SPECIAL_TEXT(SPECIAL_TEXT_UNK_2C, 58, 1)")||!rescue.includes("SPECIAL_TEXT(SPECIAL_TEXT_UNK_2C, 63, 1)")||!exit.includes("WALK_GRID(256, 0)"))throw Error("Unexpected rescue structure");
 const home=block(outside,"s_gs9_g23_s0_lives0_dlg0");
 const dawn=block(inside,"s_gs12_g6_s0_station_sref_script");
 const nextDay=block(outside,"s_gs9_g25_s0_lives0_dlg0");
 const variants={};
 for(const variant of [1,2,3]){
  let wait=0;
  const rescued=[];
  for(const line of rescue.split("\n")){
   const w=line.match(/\bWAIT\((\d+)\)/);if(w){wait+=Number(w[1]);continue;}
   const m=line.match(/\bMSG_NPC\((\d+),\s*_\("((?:\\.|[^"\\])*)"\)\)/);
   if(!m)continue;
   const slot=Number(m[1]);
   rescued.push({speaker:"magnemite",speakerSlot:slot,text:JSON.parse('"'+m[2]+'"'),take:1,waitFrames:Math.min(wait,180),expressionRaw:slot===2?0:1});
   wait=0;
  }
  const alt=exit.match(/\bVARIANT\(\/\* == \*\/\s*1,\s*_\("((?:\\.|[^"\\])*)"\)\)/);
  const def=exit.match(/\bVARIANT_DEFAULT\(_\("((?:\\.|[^"\\])*)"\)\)/);
  if(!alt||!def||rescued.map(p=>p.speakerSlot).join(",")!=="4,5,4,3,2")throw Error("Unexpected Thunderwave message sequence");
  variants[variant]={
   11:[{speaker:"guide",text:JSON.parse('"'+(variant===1?alt[1]:def[1])+'"'),take:0,waitFrames:15,expressionRaw:0}],
   12:rescued,
   13:readBasePages(home,variant,0),
   14:readBasePages(dawn,variant,0),
   15:readBasePages(nextDay,variant,1),
  };
 }
 if(Object.values(variants).some(v=>v[13].length!==5||v[14].length!==1||v[15].length!==9))throw Error("Unexpected post-rescue checkpoint count");
 return {version:2,scene:"thunderwave-rescue",sourceCommit:REF,timingVerified:false,variants,rewards:[{nativeId:3,service:"item-reward",poke:500},{nativeId:58,service:"receive-item",quantity:1},{nativeId:63,service:"receive-item",quantity:1}]};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const checkout=resolve(process.argv[2]??fileURLToPath(new URL("./reference/pmd-red",import.meta.url)));
 const git=spawnSync("git",["-C",checkout,"rev-parse","HEAD"],{encoding:"utf8"});
 if(git.status!==0||git.stdout.trim()!==REF)throw Error("Pinned reference required");
 const src=resolve(checkout,"src/data/ground");
 const data=compileThunderwave(...await Promise.all(["ground_data_d02p01_station.h","ground_data_d02p02_station.h","ground_data_b01p01a_station.h","ground_data_b01p02a_station.h"].map(name=>readFile(resolve(src,name),"utf8"))));
 const out=fileURLToPath(new URL("../../client/public/dungeon/story-local/thunderwave.json",import.meta.url));
 await mkdir(dirname(out),{recursive:true});
 try{await writeFile(out+".tmp",JSON.stringify(data));await rename(out+".tmp",out);}finally{await rm(out+".tmp",{force:true});}
 console.log(JSON.stringify({scene:data.scene,variants:3,pagesPerVariant:21,timingVerified:false}));
}
