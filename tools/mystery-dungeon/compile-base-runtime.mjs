// Source-local dialogue projection for the first base and morning.
// Preserve acceptance/refusal branches, including their repeated question.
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
function split(source,marker){
 const i=source.indexOf(marker);
 if(i<0)throw Error("Missing boundary "+marker);
 return [source.slice(0,i),source.slice(i)];
}
export function readBasePages(code,variant,take,{mailboxTake}={}){
 const pages=[];let group=null,expression={},wait=0,mode="dialogue",currentTake=take;
 const push=(speaker,raw)=>{
  const text=JSON.parse('"'+raw+'"').replaceAll("{WAIT_PRESS}","\n\n").replaceAll("{CENTER_ALIGN}","").trim();
  if(!text||text.length>4096)throw Error("Invalid base text");
  const slot=speaker==="hero"?0:speaker==="guide"?1:null;
  pages.push({speaker,text,take:currentTake,mode,waitFrames:Math.min(wait,180),...(slot!==null&&expression[slot]!==undefined?{expressionRaw:expression[slot]}:{})});
  wait=0;
 };
 const flush=()=>{
  if(!group)return;
  const selected=group.rows[String(variant)]??group.rows.default;
  if(!selected?.length)throw Error("Missing dialogue branch");
  for(const raw of selected)push("guide",raw);
  group=null;
 };
 for(const line of code.split("\n")){
  const alt=line.match(/\bVARIANT\(\/\* == \*\/\s*(\d+),\s*_\("((?:\\.|[^"\\])*)"\)\)/);
  const def=line.match(/\bVARIANT_DEFAULT\(_\("((?:\\.|[^"\\])*)"\)\)/);
  if(alt||def){
   if(!group)throw Error("Orphan variant");
   const key=alt?alt[1]:"default";
   (group.rows[key]??=[]).push(alt?alt[2]:def[1]);continue;
  }
  flush();
  mode="dialogue";
  if(mailboxTake!==undefined&&/\bWALK_GRID\(256, 14\)/.test(line))currentTake=mailboxTake;
  if(/\b(?:MSG_VAR\(2, PARTNER_TALK_KIND, 1\)|ASK3_VAR\(.*PARTNER_TALK_KIND\))/.test(line)){group={rows:{}};continue;}
  const pose=line.match(/\bPORTRAIT(?:_REP)?\((?:[^,]+,\s*)?(0x[0-9a-f]+),\s*(0x[0-9a-f]+)\)/i);
  if(pose)expression[Number(pose[1])]=Number(pose[2]);
  const w=line.match(/\bWAIT\((\d+)\)/);if(w){wait+=Number(w[1]);continue;}
  const direct=line.match(/\b(MSG_NPC|MSG_QUIET|MSG_ON_BG_AUTO)\(([-\d]+),\s*_\("((?:\\.|[^"\\])*)"\)\)/);
  const plain=line.match(/\b(MSG_INSTANT|MSG_LETTER|MSG_OVERHEARD)\(_\("((?:\\.|[^"\\])*)"\)\)/);
  if(direct){if(direct[1]==="MSG_ON_BG_AUTO")mode="dark";else if(direct[1]==="MSG_QUIET")mode="thought";const speaker=direct[1]==="MSG_ON_BG_AUTO"?"narrator":direct[1]==="MSG_QUIET"?"hero":({"0":"hero","1":"guide"})[direct[2]]??"narrator";push(speaker,direct[3]);}
  else if(plain){mode=plain[1]==="MSG_LETTER"?"letter":plain[1]==="MSG_INSTANT"?"notice":"overheard";push(plain[1]==="MSG_LETTER"?"magnemite":plain[1]==="MSG_OVERHEARD"?"pelipper":"narrator",plain[2]);}
 }
 flush();return pages;
}
function readChoiceLabels(code,accept,reject){
 const labels=new Map();
 for(const m of code.matchAll(/\bCHOICE\(\/\* label \*\/\s*(\d+),\s*_\("((?:\\.|[^"\\])*)"\)\)/g)){
  const id=Number(m[1]);if(id!==accept&&id!==reject)throw Error("Unexpected choice target");
  if(labels.has(id))throw Error("Duplicate choice label");
  labels.set(id,JSON.parse('"'+m[2]+'"'));
 }
 if(labels.size!==2)throw Error("Missing choices");
 return {accept:labels.get(accept),reject:labels.get(reject)};
}
export function compileBase(outside,inside){
 const arrival=block(outside,"s_gs9_g17_s0_lives0_dlg0");
 const night=block(outside,"s_gs9_g17_s0_station_sref_script");
 const morning=block(outside,"s_gs9_g18_s0_lives0_dlg0");
 const letter=block(outside,"s_gs9_g20_s0_lives0_dlg0");
 const dawn=block(inside,"s_gs12_g3_s0_station_sref_script");
 const [arrivalBefore,arrivalChoice]=split(arrival,"  LABEL(4)");
 const [prompt,rejectBlock]=split(arrivalChoice,"  LABEL(7)");
 const [reject,accept]=split(rejectBlock,"  LABEL(6)");
 const [beforeName,afterName]=split(accept,"    RENAME_TEAM,");
 const [morningBefore,morningPelipper]=split(morning,"    MSG_OVERHEARD(");
 const [letterBefore,letterBranch]=split(letter,"  LABEL(4)");
 const [letterReject,letterAccept]=split(letterBranch,"  LABEL(3)");
 const reminder=block(outside,"s_gs9_g19_s0_lives0_dlg2");
 const variants={},choices={},mailbox={};
 for(const v of [1,2,3]){
  const pages={
   3:readBasePages(arrivalBefore,v,0),
   4:readBasePages(prompt+"\n"+beforeName,v,1),
   5:readBasePages(afterName,v,2),
   6:readBasePages(night,v,0),
   7:readBasePages(dawn,v,1),
   8:readBasePages(morningBefore,v,0,{mailboxTake:1}),
   9:readBasePages(morningPelipper,v,2),
   10:readBasePages(letterBefore+"\n"+letterAccept,v,2)
  };
  if(Object.values(pages).some(p=>!p.length||p.length>80))throw Error("Incomplete base checkpoint");
  const arrivalPrompt=readBasePages(prompt,v,1);
  const letterPrompt=readBasePages(letterBefore,v,2);
  const rejectedArrival=readBasePages(reject,v,1);
  const rejectedLetter=readBasePages(letterReject,v,2);
  choices[v]={
   4:{at:arrivalPrompt.length-1,labels:readChoiceLabels(prompt,6,7),reject:rejectedArrival,repeatLabels:readChoiceLabels(reject,6,7)},
   10:{at:letterPrompt.length-1,labels:readChoiceLabels(letterBefore,3,4),reject:rejectedLetter,repeatLabels:readChoiceLabels(letterReject,3,4)}
  };
  if(Object.entries(choices[v]).some(([step,c])=>c.at<0||c.at>=pages[step].length-1||!c.reject.length))throw Error("Invalid choice boundaries");
  const reminderPages=readBasePages(reminder,v,0);
  if(reminderPages.length!==2)throw Error("Unexpected mailbox reminder");
  mailbox[v]=reminderPages;
  variants[v]=pages;
 }
 return {version:3,scene:"first-base-morning",sourceCommit:REF,timingVerified:false,choicePath:"interactive",variants,choices,mailbox};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const checkout=resolve(process.argv[2]??fileURLToPath(new URL("./reference/pmd-red",import.meta.url)));
 const git=spawnSync("git",["-C",checkout,"rev-parse","HEAD"],{encoding:"utf8"});
 if(git.status!==0||git.stdout.trim()!==REF)throw Error("Pinned reference required: npm run gba:reference");
 const src=resolve(checkout,"src/data/ground");
 const data=compileBase(...await Promise.all(["ground_data_b01p01a_station.h","ground_data_b01p02a_station.h"].map(name=>readFile(resolve(src,name),"utf8"))));
 const out=fileURLToPath(new URL("../../client/public/dungeon/story-local/base.json",import.meta.url));
 await mkdir(dirname(out),{recursive:true});
 try{await writeFile(out+".tmp",JSON.stringify(data));await rename(out+".tmp",out);}finally{await rm(out+".tmp",{force:true});}
 console.log(JSON.stringify({scene:data.scene,variants:Object.fromEntries(Object.entries(data.variants).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).map(([step,p])=>[step,p.length]))]))}));
}
