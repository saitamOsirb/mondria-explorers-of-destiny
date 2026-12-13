// Local reference dialogue projection for the Thunderwave rescue.
import {readFile,mkdir,writeFile,rename,rm} from "node:fs/promises";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {PMD_RED_COMMIT as REF,storyReferencePath,assertStoryReference} from "./pmd-red-story-reference.mjs";
import {readBasePages} from "./compile-base-runtime.mjs";
function block(source,name){
 const value=source.match(new RegExp("static const struct ScriptCommand "+name+"\\[\\]\\s*=\\s*\\{([\\s\\S]*?)\\n\\};"))?.[1];
 if(!value)throw Error("Missing "+name);
 return value;
}
export function compileThunderwave(entry,end,outside,inside,dreamSource){
 const arrival=block(entry,"s_gs180_g1_s0_lives0_dlg0");
 const station=block(entry,"s_gs180_g1_s0_station_sref_script");
 if(!station.includes("NEXT_DUNGEON(0, SCRIPT_DUNGEON_THUNDERWAVE_CAVE)")||!arrival.includes("WALK_GRID(153, 0)")||!arrival.includes("ALERT_CUE(3)"))throw Error("Unexpected first Thunderwave arrival");
 const entryPages=[...arrival.matchAll(/\bMSG_NPC\(2,\s*_\("((?:\\.|[^"\\])*)"\)\)/g)].map((m,i)=>({speaker:"magnemite",speakerSlot:2,text:JSON.parse('"'+m[1]+'"').trim(),take:0,waitFrames:i===0?10:0,expressionRaw:0,mode:"dialogue"}));
 if(entryPages.length!==3||!entryPages[2].text.includes("{VALUE_0}"))throw Error("Unexpected arrival messages");
 const rescue=block(entry,"s_gs180_g3_s0_lives0_dlg0");
 const exit=block(end,"s_gs181_g1_s0_lives0_dlg0");
 if(!rescue.includes("SPECIAL_TEXT(SPECIAL_TEXT_ITEM_REWARD, 3, 1)")||!rescue.includes("SPECIAL_TEXT(SPECIAL_TEXT_UNK_2C, 58, 1)")||!rescue.includes("SPECIAL_TEXT(SPECIAL_TEXT_UNK_2C, 63, 1)")||!exit.includes("WALK_GRID(256, 0)"))throw Error("Unexpected rescue structure");
 const home=block(outside,"s_gs9_g23_s0_lives0_dlg0");
 // EVENT_M01E02B_L001 runs GS12 g2, dream map 162 g1, then GS12 g19.
 const dawn=block(inside,"s_gs12_g19_s0_lives0_dlg0");
 if(!dawn.includes("CALL_SCRIPT(WAKEUP_FUNC)"))throw Error("Unexpected post-Magnemite awakening");
 const nextDay=block(outside,"s_gs9_g25_s0_lives0_dlg0");
 const retry=block(entry,"s_gs180_g2_s0_lives0_dlg0");
 const retryStation=block(entry,"s_gs180_g2_s0_station_sref_script");
 const defeat=readBasePages(block(inside,"s_gs12_g18_s0_station_sref_script"),1,0);
 if(!retryStation.includes("NEXT_DUNGEON(0, SCRIPT_DUNGEON_THUNDERWAVE_CAVE)")||!retry.includes("WALK_GRID(153, 1)")||defeat.length!==1||defeat[0].mode!=="dark")throw Error("Unexpected retry/defeat source");
 const dreamScript=block(dreamSource,"s_gs162_g1_s0_lives0_dlg0"),dreamStation=block(dreamSource,"s_gs162_g1_s0_station_sref_script");
 const dream=readBasePages(dreamScript,1,0);
 if(dream.length!==10||dream.some(p=>p.mode!=="thought")||!dreamStation.includes("BGM_SWITCH(MUS_DREAM)"))throw Error("Unexpected dream source");
 const mailboxScript=block(outside,"s_gs9_g24_s0_obj0_dlg2");
 const [front,side]=mailboxScript.split("  LABEL(0)");
 if(!side||!front.includes("EXECUTE_STATION(-1, 25, 0)"))throw Error("Unexpected mailbox branch");
 const mailbox=readBasePages(front,1,0),mailboxWarning=readBasePages(side,1,0);
 const mailboxReminder=readBasePages(block(outside,"s_gs9_g24_s1_lives0_dlg0"),1,0);
 if(mailbox.length!==2||mailboxWarning.length!==2||mailboxReminder.length!==1||[...mailbox,...mailboxWarning].some(p=>p.mode!=="notice")||mailboxReminder[0].mode!=="thought")throw Error("Unexpected mailbox messages");
 const retries={},variants={};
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
  const retryPages=readBasePages(retry,variant,0);
  if(retryPages.length!==2||retryPages.some(p=>p.speaker!=="guide")||!retryPages[0].text.includes("{NAME_2}"))throw Error("Unexpected retry pages");
  retries[variant]=retryPages;
  variants[variant]={
   11:[{speaker:"guide",text:JSON.parse('"'+(variant===1?alt[1]:def[1])+'"'),take:0,waitFrames:15,expressionRaw:0}],
   12:rescued,
   13:readBasePages(home,variant,0),
   14:readBasePages(dawn,variant,0),
   15:readBasePages(nextDay,variant,1),
  };
 }
 if(Object.values(variants).some(v=>v[13].length!==5||v[14].length!==4||v[15].length!==9))throw Error("Unexpected post-rescue checkpoint count");
 return {version:3,scene:"thunderwave-rescue",sourceCommit:REF,timingVerified:false,entry:entryPages,defeat,retries,dream,mailbox,mailboxWarning,mailboxReminder,variants,rewards:[{nativeId:3,service:"item-reward",poke:500},{nativeId:58,service:"receive-item",quantity:1},{nativeId:63,service:"receive-item",quantity:1}]};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const checkout=resolve(process.argv[2]??storyReferencePath());
 assertStoryReference(checkout);
 const src=resolve(checkout,"src/data/ground");
 const data=compileThunderwave(...await Promise.all(["ground_data_d02p01_station.h","ground_data_d02p02_station.h","ground_data_b01p01a_station.h","ground_data_b01p02a_station.h","ground_data_a01p01_station.h"].map(name=>readFile(resolve(src,name),"utf8"))));
 const out=fileURLToPath(new URL("../../client/public/dungeon/story-local/thunderwave.json",import.meta.url));
 await mkdir(dirname(out),{recursive:true});
 try{await writeFile(out+".tmp",JSON.stringify(data));await rename(out+".tmp",out);}finally{await rm(out+".tmp",{force:true});}
 console.log(JSON.stringify({scene:data.scene,variants:3,pagesPerVariant:24,entryPages:3,timingVerified:false}));
}
