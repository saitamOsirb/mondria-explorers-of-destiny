// Compile a bounded presentation-only package from the owner-local ROM.
// Never copy extracted dialogue into tracked files.
import {readFile,mkdir,writeFile,rename,rm} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {resolve,dirname} from "node:path";
import {replayPostRescueReunion} from "./replay-post-rescue-reunion.mjs";
import {buildReunionDialogueBundle} from "./export-reunion-dialogue.mjs";

export function compileReunionPages(bundle,language){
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
  return {speaker,text,take:i<7?0:i<14?1:2};
 });
}
export async function compileReunion(rom){
 const variants={};
 for(const variant of [0,1]){
  const replay=replayPostRescueReunion(rom,{hypothesis:true,partnerTalkKind:variant,groundLinkWalkPhases:48});
  const bundle=buildReunionDialogueBundle(rom,replay.presentationPlan,variant);
  variants[variant]=Object.fromEntries(["en","es"].map(language=>[language,compileReunionPages(bundle,language)]));
 }
 return {version:1,scene:"post-rescue-reunion",timingVerified:false,variants};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3)throw Error("Usage: compile-reunion-runtime.mjs ROM");
 const out=fileURLToPath(new URL("../../client/public/dungeon/reunion-local/pages.json",import.meta.url));
 const data=await compileReunion(await readFile(process.argv[2]));
 await mkdir(dirname(out),{recursive:true});
 const tmp=out+".tmp";
 try{await writeFile(tmp,JSON.stringify(data));await rename(tmp,out);}finally{await rm(tmp,{force:true});}
 console.log(JSON.stringify({scene:data.scene,variants:2,languages:2,messagesPerVariant:19,timingVerified:false}));
}
