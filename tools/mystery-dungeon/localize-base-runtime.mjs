// Match owner-local B24P messages against the pinned first-base reference.
// No translated text or ROM data is written to tracked files. No fuzzy match.
import {readFile,writeFile,mkdir,rename,rm} from "node:fs/promises";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {extractGroundNavigation} from "./ground-navigation-reader.mjs";
import {postRescueProbe,POST_RESCUE_TARGETS} from "./probe-post-rescue-scenes.mjs";
import {readEuropeanMessageBlock} from "./ground-localized-text-reader.mjs";
import {alignMessageRows,projectRegionalHeroDefaults,contextualMessageMatches,branchLocalMessageMatches} from "./align-base-message-rows.mjs";
import {selectB24PMorningPartnerRow} from "./b24p-morning-partner-row.mjs";
import {earlyBaseBlocks} from "./ground-b24p-first-base-messages.mjs";
const MD5="9837da1fdfe900c52f2109d9718d4e85";
const LANGS=["es","de","fr","it"];
const TAGS={"$n0":"{NAME_0}","$n1":"{NAME_1}","$n2":"{NAME_2}","$m0":"{POKEMON_0}","$t":"{TEAM_NAME}"};
export function referenceTextKey(text){
 if(typeof text!=="string")return null;
 const plain=text.replace(/\{(?:COLOR [A-Z_]+|RESET|CENTER_ALIGN)\}/g,"").replace(/\{WAIT_PRESS\}/g," ");
 if(/\{(?!NAME_[012]\}|POKEMON_0\}|TEAM_NAME\})/.test(plain))return null;
 return plain.normalize("NFC").replace(/[‘’]/g,"\u0027").replace(/[“”]/g,'"').replace(/\s+/gu," ").trim()||null;
}
export function projectNativeText(tokens){
 let result="";
 for(const t of tokens){
  switch(t.kind){
   case "text":result+=t.value;break;
   case "newline":result+="\n";break;
   case "wait-press":case "extra-message":result+="\n\n";break;
   case "placeholder":if(!Object.hasOwn(TAGS,t.raw))return null;result+=TAGS[t.raw];break;
   case "alignment-parameter":case "color":case "reset-color":case "center-align":case "wait-frames":case "move-x-position":break;
   default:return null;
  }
 }
 return result.trim()||null;
}
export function buildExactTextIndex(blocks,language){
 const index=new Map();
 for(const b of blocks){
  const en=b.translations?.find(t=>t.language==="en"),target=b.translations?.find(t=>t.language===language);
  if(!en||!target||en.unknownTokenCount!==0||target.unknownTokenCount!==0)continue;
  const english=projectNativeText(en.tokens),value=projectNativeText(target.tokens);
  const key=referenceTextKey(english);
  if(!key||!value)continue;
  // Runtime argument identities must agree across languages; order may differ.
  const placeholders=text=>[...(text.match(/\{(?:NAME_[012]|POKEMON_0|TEAM_NAME)\}/g)??[])].sort().join("|");
  if(placeholders(english)!==placeholders(value))continue;
  let matches=index.get(key);
  if(!matches){matches=new Map();index.set(key,matches);}
  const offsets=matches.get(value)??[];
  offsets.push(b.offset);matches.set(value,offsets);
 }
 return index;
}
export function localizeCheckpoint(pkg,step,index,ordered=new Map()){
 const variants={},choices={},mailbox={},missing=[],ambiguous=[];
 let matched=0;
 function translate(text,where,source){
  const direct=source&&(ordered.get(source.scope+":"+where.split(":")[0])?.get(source.row)??ordered.get(source.scope)?.get(source.row));
  if(direct){matched++;return direct;}
  const key=referenceTextKey(text),matches=key&&index.get(key);
  if(!matches||matches.size!==1){(matches?.size>1?ambiguous:missing).push(where);return text;}
  matched++;return matches.keys().next().value;
 }
 for(const v of ["1","2","3"]){
  const pages=pkg.variants?.[v]?.[String(step)];
  if(!Array.isArray(pages)||!pages.length)throw Error("Missing English checkpoint "+step);
  variants[v]={[step]:pages.map((p,i)=>({...p,text:translate(p.text,v+":page:"+i,p.source)}))};
  const choice=pkg.choices?.[v]?.[String(step)];
  choices[v]={};
  if(step===10&&pkg.mailbox){const reminder=pkg.mailbox[v];if(!Array.isArray(reminder)||reminder.length!==2)throw Error("Invalid mailbox reminder");mailbox[v]=reminder.map((p,i)=>({...p,text:translate(p.text,v+":mailbox:"+i,p.source)}));}
  if(choice){
   const labels=(l,kind)=>({accept:translate(l.accept,v+":"+kind+":accept",l.sources?.accept),reject:translate(l.reject,v+":"+kind+":reject",l.sources?.reject)});
   choices[v][step]={...choice,labels:labels(choice.labels,"first"),repeatLabels:labels(choice.repeatLabels,"repeat"),reject:choice.reject.map((p,i)=>({...p,text:translate(p.text,v+":refusal:"+i,p.source)}))};
  }else if(step===4||step===10)throw Error("Missing English choice "+step);
 }
 return {matched,missing,ambiguous,package:missing.length||ambiguous.length?null:{...pkg,variants,choices,mailbox,checkpoint:step}};
}
export function sceneBlocks(rom,probe){
 const out={exterior:[],interior:[]};
 const seen=new Set();
 for(const scene of probe.scenes){
  if(scene.status!=="verified-header-reference")continue;
  const key=scene.label==="base-exterior"?"exterior":scene.label==="base-interior"?"interior":null;
  if(!key)continue;
  for(const group of scene.groups)for(const sector of group.sectors){
   const scripts=[...sector.stations,...["actors","objects","effects"].flatMap(kind=>sector[kind].flatMap(a=>a.slots))];
   for(const script of scripts){
    if(!["bounded","structural-span-candidate"].includes(script.status))continue;
    for(const c of script.commands){
     if(!c.message||seen.has(c.offset))continue;
     seen.add(c.offset);
     const b=readEuropeanMessageBlock(rom,c.offset,rom.length,{conditionalMessage:[0xd0,0xd1].includes(c.opcode),allowControlOnly:true});
     if(!["validated-five-language-block","validated-five-language-structural-block"].includes(b.status))continue;
     if(b.translations.some(t=>!Number.isInteger(t.offset)))continue;
     out[key].push({...b,offset:c.offset});
    }
   }
  }
 }
 return out;
}
export function orderedTranslations(streams,byScope,language){
 const ordered=new Map(),diagnostics=[];
 const argumentsOf=text=>[...(text?.match(/\{(?:NAME_[012]|POKEMON_0|TEAM_NAME)\}/g)??[])].sort().join("|");
 for(const [scope,rows] of Object.entries(streams??{})){
  const raw=(byScope[scope]??[]).map(b=>({...b,english:projectNativeText(b.translations.find(t=>t.language==="en")?.tokens??[])}));
  const {projected:native,groups}=projectRegionalHeroDefaults(raw);
  const result=alignMessageRows(rows,native,referenceTextKey),values=new Map(),unresolved=[];
  const contextualMatches=contextualMessageMatches(rows,native,referenceTextKey,result.matches);
  const matches=branchLocalMessageMatches(rows,native,referenceTextKey,contextualMatches);
  let regional=0,contextual=0;
  for(const [row,{record,method}] of matches){
   const target=record.translations.find(t=>t.language===language);
   const value=target?.unknownTokenCount===0?projectNativeText(target.tokens):null;
   if(!value||argumentsOf(rows[row].text)!==argumentsOf(value))continue;
   values.set(row,value);if(method==="regional-letter-structure"||record.regionalDefault)regional++;if(method==="contextual-exact"||method==="branch-local-exact")contextual++;
  }
  const variantRows=[];
  if(scope==="morning-hero"&&rows.length===50&&raw.length===52){
   for(const variant of [2,3]){
    const record=selectB24PMorningPartnerRow(rows[35],raw,variant,referenceTextKey);
    const target=record?.translations.find(t=>t.language===language);
    const value=target?.unknownTokenCount===0?projectNativeText(target.tokens):null;
    if(!value||argumentsOf(rows[35].text)!==argumentsOf(value))continue;
    ordered.set(scope+":"+variant,new Map([[35,value]]));
    variantRows.push({row:35,variant,offset:record.offset,method:"verified-regional-partner-branch"});
   }
  }
  for(let row=0;row<rows.length;row++)if(!values.has(row)){
   const source=rows[row],selected=matches.get(row)?.record;
   const candidates=selected?[selected]:raw.filter(b=>referenceTextKey(b.english)===referenceTextKey(source.text));
   unresolved.push({row,op:source.op,arg:source.arg,candidates:candidates.map(b=>{
    const target=b.translations.find(t=>t.language===language);
    return {offset:b.offset,op:b.nativeOp??b.op,arg:b.arg,branch:b.branch,unknown:(target?.tokens??[]).filter(t=>t.kind.startsWith("unknown")||t.kind==="glyph-bytes").map(t=>({kind:t.kind,hex:t.hex??[...t.raw].map(c=>c.charCodeAt(0).toString(16).padStart(2,"0")).join("")})),arguments:argumentsOf(projectNativeText(target?.tokens??[]))};
   })});
  }
  ordered.set(scope,values);diagnostics.push({scope,source:result.sourceCount,native:raw.length,projected:native.length,exact:result.exactCount,ordered:values.size,regional,contextual,regionalGroups:groups,variantRows,unresolved});
 }
 return {ordered,diagnostics};
}
async function main(){
 if(process.argv.length!==3)throw Error('Usage: node localize-base-runtime.mjs "D:\\pmd.gba"');
 const rom=await readFile(resolve(process.argv[2]));
 if(rom.toString("ascii",0xac,0xb0)!=="B24P"||createHash("md5").update(rom).digest("hex")!==MD5)throw Error("Verified B24P01 ROM required");
 const folder=fileURLToPath(new URL("../../client/public/dungeon/story-local/",import.meta.url));
 const pkg=JSON.parse(await readFile(join(folder,"base.json"),"utf8"));
 if(pkg.version!==3||pkg.scene!=="first-base-morning"||pkg.choicePath!=="interactive"||pkg.timingVerified!==false)throw Error("Run gba:base:install-local first");
 // SHA-verified B24P variable table: row 39 name pointer and type are corroborated by the owner evidence.
 const varAt=776284,nameAt=777796;
 if(rom.readUInt32LE(varAt+12)!==0x08000000+nameAt||rom.toString("ascii",nameAt,nameAt+14)!=="HERO_TALK_KIND")throw Error("Regional HERO_TALK_KIND evidence mismatch");
 const nav=extractGroundNavigation(rom);
 const early=earlyBaseBlocks(rom,nav);
 // The old interior mapping already matched the dawn text in the owner run.
 const targets=POST_RESCUE_TARGETS.filter(t=>t.label==="base-interior");
 const probe=postRescueProbe(rom,nav,{selectedTargets:targets,scanReunion:false});
 const blocks=sceneBlocks(rom,probe);
 const audit={version:1,romMd5:MD5,method:"verified-B24P-early-base-pointers-exact-text-match",timingVerified:false,blocks:{exterior:Object.values(early.byStep).reduce((n,a)=>n+a.length,0),interior:blocks.interior.length},nativeExterior:9,scopes:early.diagnostics,alignment:{},languages:{}};
 await mkdir(folder,{recursive:true});
 for(const language of LANGS){
  const interior=buildExactTextIndex(blocks.interior,language);
  audit.languages[language]={};
  const {ordered,diagnostics}=orderedTranslations(pkg.streams,early.byScope,language);
  audit.alignment[language]=diagnostics;
  for(let step=3;step<=10;step++){
   const index=step===7?interior:buildExactTextIndex(early.byStep[step]??[],language);
   const result=localizeCheckpoint(pkg,step,index,ordered);
   const path=join(folder,"base-"+language+"-"+step+".json");
   if(result.package){
    delete result.package.streams;
    const tmp=path+".tmp";
    try{await writeFile(tmp,JSON.stringify({...result.package,language,romMd5:MD5}));await rename(tmp,path);}finally{await rm(tmp,{force:true});}
   }else await rm(path,{force:true});
   audit.languages[language][step]={installed:!!result.package,matched:result.matched,missing:result.missing,ambiguous:result.ambiguous};
  }
 }
 await writeFile(join(folder,"base-localization-audit.json"),JSON.stringify(audit,null,2)+"\n");
 console.log(JSON.stringify(audit,null,2));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
