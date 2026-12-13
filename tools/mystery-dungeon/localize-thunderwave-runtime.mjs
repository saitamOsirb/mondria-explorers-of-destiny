// Owner-local B24P extraction. Never use US addresses as European offsets.
import {readFile,writeFile,rename,rm} from "node:fs/promises";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {extractGroundNavigation,decodeGroundScriptHeader} from "./ground-navigation-reader.mjs";
import {collectMessageCandidates} from "./ground-b24p-first-base-messages.mjs";
import {referenceTextKey,projectNativeText} from "./localize-base-runtime.mjs";
import {projectRegionalHeroDefaults} from "./align-base-message-rows.mjs";
const MD5="9837da1fdfe900c52f2109d9718d4e85";
const LANGS=["es","de","fr","it"];
// Reference GS180 g1/g3 and GS181 g1: hero/partner slots and geometry.
// Native actor kind values for Magnemite are not assumed to match US IDs.
const geometry={entry:[[23,19],[27,19],[23,16],[27,16]],retry:[[23,19],[27,19],[21,16],[29,16]],rescue:[[23,20],[27,20],[26,15],[29,17],[23,15],[21,17]],end:[[20,34],[24,34],[22,17],[23,17]]};
export function matchingSector(sector,kind){
 const a=sector?.lives,points=geometry[kind];
 return !!a&&a.length===points.length&&a[0].kind===0&&a[1].kind===34&&points.every(([x,y],i)=>a[i].position?.xTiles===x&&a[i].position?.yTiles===y)&&Number.isInteger(a[0].scriptOffsets?.[0])&&sector.stations?.length===1;
}
function references(header){
 const at=new Set([header.headerOffset]);
 for(const g of header.groups)for(const s of g.sectors){
  for(const ref of s.stations??[]){at.add(ref.refOffset);at.add(ref.scriptOffset);}
  for(const type of ["lives","objects","effects","events"])for(const a of s[type]??[]){
   at.add(a.offset);for(const p of a.scriptOffsets??[])if(Number.isInteger(p))at.add(p);
   if(a.ref){at.add(a.ref.refOffset);at.add(a.ref.scriptOffset);}
  }
 }
 return [...at].filter(Number.isInteger).sort((a,b)=>a-b);
}
function scriptBlocks(rom,header,starts){
 const refs=references(header),out=[];
 for(const start of new Set(starts.filter(Number.isInteger))){
  const end=refs.find(p=>p>start);
  if(end===undefined||end-start<24||end-start>24*4096)continue;
  const blocks=collectMessageCandidates(rom,start,end).blocks;
  if(blocks.length)out.push({start,end,blocks});
 }
 return out;
}
// VALUE_0 is the rescue floor (6) in this mission, not a species or name.
function nativeText(tokens){
 return projectNativeText(tokens.map(t=>t.kind==="placeholder"&&t.raw==="$d0"?{kind:"text",value:"{VALUE_0}"}:t));
}
function key(text){
 return referenceTextKey(text?.replaceAll("{VALUE_0}","__FLOOR_ARGUMENT__"));
}
function args(text){return [...(text?.match(/\{(?:NAME_[012]|POKEMON_0|TEAM_NAME|VALUE_0)\}/g)??[])].sort().join("|");}
export function localizePages(pages,scopes,language,{partnerVariant,heroDefaults=false}={}){
 const matches=[];
 // A candidate must contain every reference page in the same actor/station
 // script, in order. A translated string repeated in another branch is
 // accepted only if the complete resulting sequence is identical.
 for(const scope of scopes){
  let states=[{next:0,pages:[],offsets:[]}];
  const selected=partnerVariant===undefined?scope.blocks:selectPartnerBranch(scope.blocks,partnerVariant);
  const blocks=heroDefaults?projectRegionalHeroDefaults(selected).projected:selected;
  for(const page of pages){
   const next=[];
   for(const state of states)for(let i=state.next;i<blocks.length;i++){
    const b=blocks[i],en=b.translations.find(t=>t.language==="en"),target=b.translations.find(t=>t.language===language);
    if(!en||!target||en.unknownTokenCount||target.unknownTokenCount)continue;
    if(page.speakerSlot!==undefined&&(b.op!==52||b.arg!==page.speakerSlot))continue;
    if(page.mode==="dark"&&(b.op!==57||b.arg!==30))continue;
    if(page.mode==="notice"&&b.op!==50)continue;
    if(page.mode==="thought"&&(b.op!==51||b.arg!==0))continue;
    const source=nativeText(en.tokens),value=nativeText(target.tokens);
    if(!value||!key(page.text)||key(source)!==key(page.text)||args(page.text)!==args(value))continue;
    next.push({next:i+1,pages:[...state.pages,{...page,text:value}],offsets:[...state.offsets,b.offset??null]});
    if(next.length>256)throw Error("Ambiguous Thunderwave alignment");
   }
   states=next;if(!states.length)break;
  }
  for(const state of states)matches.push({start:scope.start,pages:state.pages,offsets:state.offsets});
 }
 const unique=new Map(matches.map(m=>[JSON.stringify(m.pages),m.pages]));
 return {pages:unique.size===1?unique.values().next().value:null,candidates:matches.length,distinct:unique.size,...(unique.size!==1?{candidateOffsets:matches.map(m=>({start:m.start,offsets:m.offsets}))}: {})};
}
// B24P owner evidence establishes PARTNER_TALK_KIND=40 and MSG_VAR=207.
// Each conditional group selects its explicit variant, otherwise its default;
// consecutive messages of the chosen case stay in source order.
export function selectPartnerBranch(blocks,variant){
 const explicit=new Set(blocks.filter(b=>b.op===208&&b.arg===variant&&b.branch?.op===207&&b.branch.variable===40&&b.branch.speaker===1).map(b=>b.branch.offset));
 return blocks.filter(b=>{
  if(![208,209].includes(b.op)||b.branch?.op!==207||b.branch.variable!==40||b.branch.speaker!==1)return true;
  return explicit.has(b.branch.offset)?b.op===208&&b.arg===variant:b.op===209;
 });
}
// Diagnostic evidence only: no localized prose is exported to the audit.
export function wakeEvidence(pages,scopes){
 return scopes.map(scope=>{
  const {projected,groups}=projectRegionalHeroDefaults(scope.blocks);
  return {start:scope.start,context:scope.context??null,rawCount:scope.blocks.length,projectedCount:projected.length,heroGroups:groups,
   records:projected.map(b=>{
    const en=b.translations.find(t=>t.language==="en"),value=en&&nativeText(en.tokens);
    return {offset:b.offset,op:b.op,arg:b.arg,nativeOp:b.nativeOp??b.op,branch:b.branch??null,
     matchingPages:pages.flatMap((p,i)=>key(p.text)&&key(p.text)===key(value)?[i]:[]),
     languageStatus:Object.fromEntries(b.translations.map(t=>[t.language,{unknown:t.unknownTokenCount,projectable:!!nativeText(t.tokens)}]))};
   })};
 });
}
export function matchesMorningSector(s){
 const a=s?.lives;
 return a?.length===2&&a[0].kind===0&&a[1].kind===34&&a[0].position?.xTiles===31&&a[0].position?.yTiles===36&&a[1].position?.xTiles===34&&a[1].position?.yTiles===50&&s.stations?.length===1;
}
export function matchesWakeSector(s){
 const a=s?.lives;
 return a?.length===1&&a[0].kind===0&&a[0].position?.xTiles===30&&a[0].position?.yTiles===29&&s.stations?.length===1;
}
export function matchesDreamSector(s){const a=s?.lives;return a?.length===1&&a[0].kind===0&&a[0].position?.xTiles===30&&a[0].position?.yTiles===19&&s.effects?.length===1&&s.stations?.length===1&&s.effects[0].position?.xTiles===30&&s.effects[0].position?.yTiles===19;}
export function discoverThunderwaveScopes(rom,nav){
 const table=nav.scriptMapTable;
 if(table?.profile!=="B24P-split-town-and-base"||table.commandStride!==24||!Number.isInteger(table.offset))throw Error("B24P navigation table not verified");
 const scopes={entry:[],retry:[],defeat:[],rescue:[],end:[],exterior:[],wake:[],morning:[],dream:[],mailbox:[],mailboxReminder:[]};
 const diagnostics=[];
 // Same bounded table window used by ground-post-rescue-discovery.mjs.
 const headers=new Set();
 for(let id=105;id<=240;id++){
  const at=table.offset+id*4;if(at+4>rom.length)break;
  const offset=rom.readUInt32LE(at)-0x08000000;
  if(offset<0||offset%4||offset+12>rom.length||headers.has(offset))continue;
  headers.add(offset);let h;
  try{h=decodeGroundScriptHeader(rom,offset,24);}catch{continue;}
  for(const g of h.groups)for(const s of g.sectors){
   if(g.group===1&&s.sector===0&&matchesDreamSector(s)){
    const records=scriptBlocks(rom,h,[s.lives[0].scriptOffsets[0]]);
    scopes.dream.push(...records);diagnostics.push({kind:"dream",nativeMapId:id,headerOffset:offset,group:g.group,records:records.map(r=>({start:r.start,count:r.blocks.length}))});
   }
  }
  for(const g of h.groups)for(const s of g.sectors)for(const kind of ["entry","retry","rescue","end"]){
   if(!matchingSector(s,kind))continue;
   const records=scriptBlocks(rom,h,[s.lives[0].scriptOffsets[0]]);
   scopes[kind].push(...records);diagnostics.push({kind,headerOffset:offset,group:g.group,sector:s.sector,records:records.map(r=>({start:r.start,count:r.blocks.length}))});
  }
 }
 // Only verified regional base headers, never every arbitrary ROM string.
 for(const [kind,ids] of [["exterior",[9,10]],["interior",[13]]]){
  for(const id of ids){
   const h=nav.maps?.find(m=>m.nativeMapId===id);if(!h||!table.bindings.some(b=>b.nativeMapId===id&&b.headerOffset===h.headerOffset))continue;
   const starts=[];
   for(const g of h.groups)for(const s of g.sectors){
    if(kind==="exterior"){
     starts.push(...(s.lives??[]).filter(a=>a.kind===0).map(a=>a.scriptOffsets[0]));
     // GS9 g24 precedes the verified GS9 g25 morning (B24P native 9 g24).
     if(id===9&&g.group===23){
      if(s.sector===0)for(const a of s.objects??[])if(a.kind===13&&a.position?.xTiles===31&&a.position?.yTiles===34)scopes.mailbox.push(...scriptBlocks(rom,h,[a.scriptOffsets[2]]));
      if(s.sector===1)for(const a of s.lives??[])if(a.kind===0&&a.position?.xTiles===34&&a.position?.yTiles===28)scopes.mailboxReminder.push(...scriptBlocks(rom,h,[a.scriptOffsets[0]]));
     }
     if(matchesMorningSector(s)){
      const records=scriptBlocks(rom,h,[s.lives[0].scriptOffsets[0]]);
      scopes.morning.push(...records);diagnostics.push({kind:"morning",nativeMapId:id,group:g.group,sector:s.sector,records:records.map(r=>({start:r.start,count:r.blocks.length}))});
     }
    }else if(matchesWakeSector(s)){
     if(id===13&&g.group===18&&s.sector===0)scopes.defeat.push(...scriptBlocks(rom,h,s.stations.map(r=>r.scriptOffset)));
     const records=scriptBlocks(rom,h,[s.lives[0].scriptOffsets[0]]);
     scopes.wake.push(...records.map(r=>({...r,context:{nativeMapId:id,group:g.group,sector:s.sector}})));diagnostics.push({kind:"wake",nativeMapId:id,group:g.group,sector:s.sector,records:records.map(r=>({start:r.start,count:r.blocks.length}))});
    }
   }
   if(kind==="exterior")scopes.exterior.push(...scriptBlocks(rom,h,starts));
  }
 }
 return {scopes,diagnostics};
}
async function main(){
 if(process.argv.length!==3)throw Error("Usage: localize-thunderwave-runtime.mjs <B24P ROM>");
 const rom=await readFile(resolve(process.argv[2]));
 if(rom.toString("ascii",0xac,0xb0)!=="B24P"||createHash("md5").update(rom).digest("hex")!==MD5)throw Error("Verified B24P01 ROM required");
 const folder=fileURLToPath(new URL("../../client/public/dungeon/story-local/",import.meta.url));
 const pkg=JSON.parse(await readFile(join(folder,"thunderwave.json"),"utf8"));
 if(pkg.version!==3||pkg.scene!=="thunderwave-rescue"||pkg.entry?.length!==3)throw Error("Run gba:thunderwave:install-local first");
 const {scopes,diagnostics}=discoverThunderwaveScopes(rom,extractGroundNavigation(rom));
 const audit={version:1,romMd5:MD5,timingVerified:false,diagnostics,scopes:Object.fromEntries(Object.entries(scopes).map(([k,v])=>[k,v.length])),languages:{},wakeEvidence:wakeEvidence(pkg.variants["1"][14],scopes.wake)};
 for(const language of LANGS){
  const entry=localizePages(pkg.entry,scopes.entry,language),variants={},report={entry:{installed:!!entry.pages,candidates:entry.candidates,distinct:entry.distinct},checkpoints:{}};
  for(const v of ["1","2","3"]){
   variants[v]={};
   for(const [step,kind] of [[11,"end"],[12,"rescue"],[13,"exterior"],[14,"wake"],[15,"morning"]]){
    const result=localizePages(pkg.variants[v][step],scopes[kind],language,step===15?{partnerVariant:Number(v)}:step===14?{heroDefaults:true}:{});
    if(result.pages)variants[v][step]=result.pages;
    (report.checkpoints[step]??={})[v]={installed:!!result.pages,candidates:result.candidates,distinct:result.distinct,...(result.candidateOffsets?{candidateOffsets:result.candidateOffsets}:{})};
   }
  }
  const defeat=localizePages(pkg.defeat,scopes.defeat,language),retries={};
  report.defeat={installed:!!defeat.pages,candidates:defeat.candidates,distinct:defeat.distinct};
  report.retries={};
  for(const v of ["1","2","3"]){const result=localizePages(pkg.retries[v],scopes.retry,language,{partnerVariant:Number(v)});if(result.pages)retries[v]=result.pages;report.retries[v]={installed:!!result.pages,candidates:result.candidates,distinct:result.distinct,...(result.candidateOffsets?{candidateOffsets:result.candidateOffsets}:{})};}
  const dream=localizePages(pkg.dream,scopes.dream,language,{heroDefaults:true});
  report.dream={installed:!!dream.pages,candidates:dream.candidates,distinct:dream.distinct,...(dream.candidateOffsets?{candidateOffsets:dream.candidateOffsets}:{})};
  const mailboxFields={};report.mailbox={};
  for(const [name,kind,heroDefaults] of [["mailbox","mailbox",false],["mailboxWarning","mailbox",false],["mailboxReminder","mailboxReminder",true]]){const result=localizePages(pkg[name],scopes[kind],language,{heroDefaults});mailboxFields[name]=result.pages??[];report.mailbox[name]={installed:!!result.pages,candidates:result.candidates,distinct:result.distinct,...(result.candidateOffsets?{candidateOffsets:result.candidateOffsets}:{})};}
  report.interludesComplete=report.dream.installed&&Object.values(report.mailbox).every(x=>x.installed);
  report.retryComplete=report.defeat.installed&&Object.values(report.retries).every(x=>x.installed);
  const complete=Object.values(report.checkpoints).every(v=>Object.values(v).every(r=>r.installed));
  report.complete=complete;
  audit.languages[language]=report;
  // Publish independent entry and return checkpoints, never partial pages.
  const output={...pkg,language,romMd5:MD5,entry:entry.pages??[],defeat:defeat.pages??[],retries,dream:dream.pages??[],variants,...mailboxFields};
  const path=join(folder,"thunderwave-"+language+".json"),tmp=path+".tmp";
  try{await writeFile(tmp,JSON.stringify(output));await rename(tmp,path);}finally{await rm(tmp,{force:true});}
 }
 await writeFile(join(folder,"thunderwave-localization-audit.json"),JSON.stringify(audit,null,2)+"\n");
 console.log(JSON.stringify(audit,null,2));
 // Keep existing base installation usable; report any unresolved new scenes.
 if(!audit.languages.es.entry.installed||!audit.languages.es.complete)throw Error("Thunderwave Spanish scenes incomplete; share thunderwave-localization-audit.json. Existing saves unchanged.");
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
