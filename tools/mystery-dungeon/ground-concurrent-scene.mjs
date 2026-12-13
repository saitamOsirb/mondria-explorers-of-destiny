import {decodeGroundScriptHeader} from "./ground-navigation-reader.mjs";
import {readEuropeanMessageBlock} from "./ground-localized-text-reader.mjs";
import {verifyObservedActorMessageScope} from "./ground-actor-observed-recovery.mjs";

const categories=["lives","objects","effects","events"];
// Decode each verified script header once; base graphic aliases share it.
// All records are selection candidates, not spawned or active entities.
export function buildGroundConcurrentSceneCatalog(rom,mapCatalog){
  const headers=[];
  for(const offset of new Set((mapCatalog??[]).map(m=>m.headerOffset))){
    try{
      const header=decodeGroundScriptHeader(rom,offset,24);
      headers.push({headerOffset:offset,sectors:header.groups.flatMap(g=>g.sectors.map(s=>({
        group:g.group,sector:s.sector,
        entities:Object.fromEntries(categories.map(k=>[k,s[k].map(e=>({
          offset:e.offset,kind:e.kind??null,directionRaw:e.directionRaw??null,
          position:e.position,scriptOffsets:e.scriptOffsets??[e.ref?.scriptOffset??null]
        }))])),
        stations:s.stations.map(r=>({refOffset:r.refOffset,scriptOffset:r.scriptOffset}))
      })))});
    }catch{/* An unavailable header remains an explicit selection boundary. */}
  }
  return headers;
}
export function resolveConcurrentEntitySelection(command,header,scope){
  const c=command;
  if(c.op<0x0c||c.op>0x10||!c.trailingZero||c.arg1!==0||c.arg2!==0)
    return {reason:"invalid-entity-selection-operands"};
  const rawSector=(c.argByte<<24)>>24;
  const group=c.argShort<0?scope?.group:c.argShort,sector=rawSector<0?scope?.sector:rawSector;
  if(!Number.isInteger(group)||group<0||!Number.isInteger(sector)||sector<0)
    return {reason:"missing-script-selection-scope"};
  const matches=header?.sectors?.filter(s=>s.group===group&&s.sector===sector)??[];
  if(matches.length!==1)return {reason:"unverified-entity-sector",group,sector};
  const selected=c.op===0x0c?categories:[categories[c.op-0x0d]];
  const result={group,sector,categories:selected,entities:{}};
  for(const category of selected){
    const records=matches[0].entities?.[category];
    if(!Array.isArray(records)||records.some(e=>!Number.isInteger(e.offset)||e.offset<0))
      return {reason:"unverified-entity-records",group,sector,category};
    result.entities[category]=records.map(e=>({...e,scriptOffsets:[...e.scriptOffsets],
      position:e.position?{...e.position}:null}));
  }
  return result;
}
// Restrict message evidence to native 32–39 and CF-owned D0/D1 records in an already bounded
// program. Re-read the language table; never synthesize text or controls.
export function annotateConcurrentMessages(rom,commands){
  if(!commands?.length)return commands;
  const start=commands[0].offset,end=commands.at(-1).offset+24;
  const observed=verifyObservedActorMessageScope(rom,commands);
  let owner=null,previous=null;
  return commands.map(c=>{
    const conditionalMessage=owner!==null&&(c.op===0xd0&&[0xcf,0xd0].includes(previous)||
      c.op===0xd1&&[0xcf,0xd0,0xd1].includes(previous));
    if(!conditionalMessage)owner=c.op===0xcf?c.offset:null;
    previous=c.op;
    if(!(c.op>=0x32&&c.op<=0x39)&&!conditionalMessage)return c;
    if(c.offset<0||c.offset+24>rom.length||rom[c.offset]!==c.op||
      rom[c.offset+1]!==c.argByte||rom.readInt16LE(c.offset+2)!==c.argShort||
      rom.readInt32LE(c.offset+4)!==c.arg1||rom.readInt32LE(c.offset+8)!==c.arg2)return c;
    const allowControlOnly=observed?.offsets.has(c.offset)===true;
    const block=readEuropeanMessageBlock(rom,c.offset,allowControlOnly?observed.ceiling:rom.length,
      {conditionalMessage,allowControlOnly});
    if(!["validated-five-language-block","validated-five-language-structural-block"].includes(block.status)||
      block.baseOffset<end&&block.endOffset>start)return c;
    return {...c,backgroundMessage:{
      status:block.status,baseOffset:block.baseOffset,endOffset:block.endOffset,
      ...(conditionalMessage?{conditionalOwner:owner}:{}),
      languages:block.translations.map(t=>({language:t.language,offset:t.offset,
        byteLength:t.byteLength,unknownTokenCount:t.unknownTokenCount}))
    }};
  });
}
