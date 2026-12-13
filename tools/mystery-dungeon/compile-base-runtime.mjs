// Source-local dialogue projection for the first base and morning.
// Preserve acceptance/refusal branches, including their repeated question.
import {readFile,mkdir,writeFile,rename,rm} from "node:fs/promises";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {PMD_RED_COMMIT as REF,storyReferencePath,assertStoryReference} from "./pmd-red-story-reference.mjs";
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
const OPS={MSG_INSTANT:50,MSG_QUIET:51,MSG_NPC:52,MSG_LETTER:53,MSG_OVERHEARD:54,MSG_ON_BG_AUTO:57,VARIANT:208,VARIANT_DEFAULT:209,CHOICE:217};
function annotate(code,scope,streams){
 const rows=streams[scope]=[];
 let group=-1,activeGroup=null;
 return code.split("\n").map(line=>{
  if(/\b(?:MSG_VAR|ASK3_VAR)\(/.test(line)){activeGroup=++group;return line;}
  if(line.trim()&&!/^\s*(?:VARIANT|VARIANT_DEFAULT|CHOICE)\(/.test(line))activeGroup=null;
  const m=line.match(/^\s*(\w+)\((.*?)_\("((?:\\.|[^"\\])*)"\)\)/);
  if(!m||!Object.hasOwn(OPS,m[1]))return line;
  const op=OPS[m[1]],arg=[51,52,57,208,217].includes(op)?Number(m[2].replace(/\/\*.*?\*\//g,"").split(",")[0].trim()):null;
  rows.push({op,arg,text:JSON.parse('"'+m[3]+'"'),group:activeGroup});
  return line+" /* source:"+scope+":"+(rows.length-1)+" */";
 }).join("\n");
}
function rowRef(line){const m=line.match(/\/\* source:([a-z-]+):(\d+) \*\//);return m?{scope:m[1],row:Number(m[2])}:undefined;}

export function readBasePages(code,variant,take,{mailboxTake}={}){
 const pages=[];let group=null,expression={},wait=0,mode="dialogue",currentTake=take;
 const push=(speaker,raw,source)=>{
  const text=JSON.parse('"'+raw+'"').replaceAll("{WAIT_PRESS}","\n\n").replaceAll("{CENTER_ALIGN}","").trim();
  if(!text||text.length>4096)throw Error("Invalid base text");
  const slot=speaker==="hero"?0:speaker==="guide"?1:null;
  pages.push({speaker,text,take:currentTake,mode,source,waitFrames:Math.min(wait,180),...(slot!==null&&expression[slot]!==undefined?{expressionRaw:expression[slot]}:{})});
  wait=0;
 };
 const flush=()=>{
  if(!group)return;
  const selected=group.rows[String(variant)]??group.rows.default;
  if(!selected?.length)throw Error("Missing dialogue branch");
  for(const item of selected)push("guide",item.raw,item.source);
  group=null;
 };
 for(const line of code.split("\n")){
  const alt=line.match(/\bVARIANT\(\/\* == \*\/\s*(\d+),\s*_\("((?:\\.|[^"\\])*)"\)\)/);
  const def=line.match(/\bVARIANT_DEFAULT\(_\("((?:\\.|[^"\\])*)"\)\)/);
  if(alt||def){
   if(!group)throw Error("Orphan variant");
   const key=alt?alt[1]:"default";
   (group.rows[key]??=[]).push({raw:alt?alt[2]:def[1],source:rowRef(line)});continue;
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
  if(direct){if(direct[1]==="MSG_ON_BG_AUTO")mode="dark";else if(direct[1]==="MSG_QUIET")mode="thought";const speaker=direct[1]==="MSG_ON_BG_AUTO"?"narrator":direct[1]==="MSG_QUIET"?"hero":({"0":"hero","1":"guide"})[direct[2]]??"narrator";push(speaker,direct[3],rowRef(line));}
  else if(plain){mode=plain[1]==="MSG_LETTER"?"letter":plain[1]==="MSG_INSTANT"?"notice":"overheard";push(plain[1]==="MSG_LETTER"?"magnemite":plain[1]==="MSG_OVERHEARD"?"pelipper":"narrator",plain[2],rowRef(line));}
 }
 flush();return pages;
}
function readChoiceLabels(code,accept,reject){
 const labels=new Map(),sources={};
 for(const m of code.matchAll(/\bCHOICE\(\/\* label \*\/\s*(\d+),\s*_\("((?:\\.|[^"\\])*)"\)\)/g)){
  const id=Number(m[1]);if(id!==accept&&id!==reject)throw Error("Unexpected choice target");
  if(labels.has(id))throw Error("Duplicate choice label");
  labels.set(id,JSON.parse('"'+m[2]+'"'));
  sources[id===accept?"accept":"reject"]=rowRef(code.slice(m.index).split("\n")[0]);
 }
 if(labels.size!==2)throw Error("Missing choices");
 return {accept:labels.get(accept),reject:labels.get(reject),sources};
}
export function compileBase(outside,inside){
 const streams={};
 const arrival=annotate(block(outside,"s_gs9_g17_s0_lives0_dlg0"),"formation-hero",streams);
 const night=annotate(block(outside,"s_gs9_g17_s0_station_sref_script"),"formation-station",streams);
 const morning=annotate(block(outside,"s_gs9_g18_s0_lives0_dlg0"),"morning-hero",streams);
 const letter=annotate(block(outside,"s_gs9_g20_s0_lives0_dlg0"),"letter-hero",streams);
 const dawn=block(inside,"s_gs12_g3_s0_station_sref_script");
 const [arrivalBefore,arrivalChoice]=split(arrival,"  LABEL(4)");
 const [prompt,rejectBlock]=split(arrivalChoice,"  LABEL(7)");
 const [reject,accept]=split(rejectBlock,"  LABEL(6)");
 const [beforeName,afterName]=split(accept,"    RENAME_TEAM,");
 const [morningBefore,morningPelipper]=split(morning,"    MSG_OVERHEARD(");
 const [letterBefore,letterBranch]=split(letter,"  LABEL(4)");
 const [letterReject,letterAccept]=split(letterBranch,"  LABEL(3)");
 const reminder=annotate(block(outside,"s_gs9_g19_s0_lives0_dlg2"),"mailbox-reminder",streams);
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
 return {version:3,scene:"first-base-morning",sourceCommit:REF,timingVerified:false,choicePath:"interactive",variants,choices,mailbox,streams};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const checkout=resolve(process.argv[2]??storyReferencePath());
 assertStoryReference(checkout);
 const src=resolve(checkout,"src/data/ground");
 const data=compileBase(...await Promise.all(["ground_data_b01p01a_station.h","ground_data_b01p02a_station.h"].map(name=>readFile(resolve(src,name),"utf8"))));
 const out=fileURLToPath(new URL("../../client/public/dungeon/story-local/base.json",import.meta.url));
 await mkdir(dirname(out),{recursive:true});
 try{await writeFile(out+".tmp",JSON.stringify(data));await rename(out+".tmp",out);}finally{await rm(out+".tmp",{force:true});}
 console.log(JSON.stringify({scene:data.scene,variants:Object.fromEntries(Object.entries(data.variants).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).map(([step,p])=>[step,p.length]))]))}));
}
