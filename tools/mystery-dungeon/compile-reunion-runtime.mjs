// Compile a bounded presentation-only package from the owner-local ROM.
// Never copy extracted dialogue into tracked files.
import {readFile,mkdir,writeFile,rename,rm} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {resolve,dirname} from "node:path";
import {replayPostRescueReunion} from "./replay-post-rescue-reunion.mjs";
import {buildReunionDialogueBundle} from "./export-reunion-dialogue.mjs";

export function compileReunionPages(bundle,language,plan){
 if(bundle?.entries?.length!==19||![0,1].includes(bundle.variant))throw Error("Invalid reunion bundle");
 return bundle.entries.map((entry,i)=>{
  // All native messages in this scene originate in the hero script.
  // The message argument identifies the displayed speaker; conditional
  // messages use the partner's portrait in GS178 g3.
  const speaker=entry.messageType==="conditional"?"guide":({0:"hero",1:"guide",2:"butterfree",3:"caterpie"})[entry.argumentRaw];
  if(!speaker)throw Error("Unmapped speaker at "+entry.offset);
  const translation=entry.languages.find(t=>t.language===language);
  if(!translation)throw Error("Missing translation "+language);
  const text=translation.tokens.map(token=>{
   switch(token.kind){
    case "text":return token.value;
    case "newline":return "\n";
    case "wait-press":case "extra-message":return "\n\n";
    case "placeholder":if(["$n0","$n1","$n3"].includes(token.raw))return token.raw;break;
    case "color":case "reset-color":case "center-align":case "wait-frames":case "move-x-position":return "";
   }
   throw Error("Unsupported text control "+token.kind+" at "+entry.offset);
  }).join("");
  const slot=({hero:0,guide:1,butterfree:2,caterpie:3})[speaker];
  const portrait=plan?.events.filter(e=>e.sequence<entry.sequence&&e.operation==="portrait-info"&&e.slot===slot).at(-1);
  return {speaker,text,take:i<7?0:i<14?1:2,...(portrait?{expressionRaw:portrait.expressionRaw}:{})};
 });
}

// Project the already-correlated trace, preserving simultaneous events and
// native direction operands. Phases are hypothetical, not certified frames.
export function compileReunionTimeline(plan){
 if(plan?.scene!=="post-rescue-reunion"||plan.active!==false||plan.timingVerified!==false||
   !Number.isInteger(plan.phases)||plan.phases<1||plan.phases>4096)throw Error("Invalid reunion timeline");
 const roles={"actor:0":"hero","actor:34":"guide","actor:53":"butterfree","actor:54":"caterpie"};
 const events=[];
 const messages=[];
 for(const e of plan.events){
  if(!Number.isInteger(e.phase)||e.phase<0||e.phase>=plan.phases)throw Error("Invalid event phase");
  const role=roles[e.actionId];
  if(e.operation==="native-message"){messages.push(e.phase);continue;}
  if(e.kind==="deleted"&&role)events.push({phase:e.phase,role,kind:"hide"});
  if(e.operation==="absolute-rotation-request"&&role&&Number.isInteger(e.targetDirectionRaw)&&e.targetDirectionRaw>=0&&e.targetDirectionRaw<8)
   events.push({phase:e.phase,role,kind:"direction",row:e.targetDirectionRaw});
  if(e.operation==="ground-link-rotation-request"&&role){
   const x=e.groundLink?.axes?.x?.pixel;
   if(!Number.isInteger(x)||e.groundLink?.axes?.y?.mode!=="current-axis")throw Error("Invalid rotation link");
   events.push({phase:e.phase,role,kind:"face-link",x});
  }
  if(e.operation==="ground-link-walk-request"&&role){
   const x=e.groundLink?.axes?.x?.pixel;
   if(!Number.isInteger(x)||e.groundLink?.axes?.y?.mode!=="current-axis")throw Error("Invalid link");
   events.push({phase:e.phase,end:e.completedPhase,role,kind:"move",x});
  }
  if(["relative-motion-request","relative-walk-request"].includes(e.operation)&&role)
   events.push({phase:e.phase,end:e.completedPhase,role,kind:"relative",dx:e.deltaX,dy:e.deltaY});
  if(e.operation==="play-sound"&&[450,457,470].includes(e.soundId))events.push({phase:e.phase,kind:"sound",id:e.soundId});
 }
 if(messages.length!==19||events.filter(e=>e.kind==="hide").length!==2)throw Error("Incomplete reunion timeline");
 return {phases:plan.phases,messages,events};
}

export async function compileReunion(rom){
 const variants={},timelines={};
 for(const variant of [0,1]){
  const replay=replayPostRescueReunion(rom,{hypothesis:true,partnerTalkKind:variant,groundLinkWalkPhases:48});
  const bundle=buildReunionDialogueBundle(rom,replay.presentationPlan,variant);
  timelines[variant]=compileReunionTimeline(replay.presentationPlan);
  variants[variant]=Object.fromEntries(["en","es","de","fr","it"].map(language=>[language,compileReunionPages(bundle,language,replay.presentationPlan)]));
 }
 return {version:1,scene:"post-rescue-reunion",timingVerified:false,variants,timelines};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3)throw Error("Usage: compile-reunion-runtime.mjs ROM");
 const out=fileURLToPath(new URL("../../client/public/dungeon/reunion-local/pages.json",import.meta.url));
 const data=await compileReunion(await readFile(process.argv[2]));
 await mkdir(dirname(out),{recursive:true});
 const tmp=out+".tmp";
 try{await writeFile(tmp,JSON.stringify(data));await rename(tmp,out);}finally{await rm(tmp,{force:true});}
 console.log(JSON.stringify({scene:data.scene,variants:2,languages:5,messagesPerVariant:19,timingVerified:false}));
}
