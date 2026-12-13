import { createHash } from "node:crypto";
import { readBoundedStationCommands } from "./ground-arrival-reader.mjs";
import { isGroundLocalizedTextOpcode, readEuropeanMessageBlock } from "./ground-localized-text-reader.mjs";

// B24P owner console probes: SHA-256 of the exact observed command prefix.
// The long prefixes are not complete scripts; the text boundary must still
// be established from native pointers, never from the first RET or HALT.
const fingerprints=new Map([
  [4105248,{ceiling:4106692,count:26,end:4105872,sha:"d15149f13d98f76cda212d1a68c2015640d4146991d853fced87cac00a34cee2"}],
  [4495700,{ceiling:4496964,count:26,end:4496324,sha:"a13402660bbdc3f54b2a7624089463dd7b47fa1c23153f0efe72391ca0fb5d2d"}],
  [4395160,{ceiling:4410860,count:160,sha:"bbd5a2c64887286a54be64d819ea5b9d6c22e2ecf0c376cbdb8b55ff63b7f99b"}],
  [3337688,{ceiling:3361204,count:160,sha:"e37228b034193ef6d7d4b7c492c9c92894c7b1e01c8f7897c45adfa72336aafd"}]
]);
const terminals=[0xe9,0xeb,0xee,0xef,0xf0,0xf1];
function messageRecord(rom,at,previous){
  const op=rom[at];
  // CF consumes consecutive matching D0 records or consecutive fallback D1
  // records. D0 after D1 is not part of that native dialogue chain.
  const conditionalMessage=op===0xd0&&[0xcf,0xd0].includes(previous)||
    op===0xd1&&[0xcf,0xd0,0xd1].includes(previous);
  if(!isGroundLocalizedTextOpcode(op)&&!conditionalMessage)return null;
  const base=rom.readUInt32LE(at+12)-0x08000000;
  const offsets=[0,...Array.from({length:4},(_,i)=>rom.readUInt16LE(at+16+i*2))];
  return {base,offsets,conditionalMessage};
}
// Structural string layout check allows empty/control-only translations
// without calling them validated localized dialogue. The stricter existing
// decoder must independently corroborate at least one boundary message.
function structuralText(rom,m,ceiling){
  if(m.base<0||m.base>=ceiling||m.offsets.some((v,i)=>i>0&&v<=m.offsets[i-1]))return false;
  return m.offsets.every((v,i)=>{
    const start=m.base+v;
    const limit=i<4?m.base+m.offsets[i+1]:Math.min(ceiling,start+2048);
    if(start>=limit||limit>ceiling||limit-start>2048)return false;
    const nul=rom.indexOf(0,start);
    return nul>=start&&nul<limit&&(i===4||nul===limit-1);
  });
}
export function recoverObservedActorSpan(rom,start,boundary,stride,spec,{onFailure}={}){
  const fail=(reason,details={})=>{onFailure?.({reason,...details});return null;};
  if(stride!==24||rom.toString("ascii",0xac,0xb0)!=="B24P"||
    !spec||boundary?.offset!==spec.ceiling||!Number.isInteger(start)||start<0||
    spec.ceiling>rom.length||start+spec.count*24>spec.ceiling||
    createHash("sha256").update(rom.subarray(start,start+spec.count*24)).digest("hex")!==spec.sha)return fail("unverified-observed-prefix-or-region");
  let end=spec.ceiling,previous=null;
  const messages=[];
  // The smallest structurally valid forward text pointer is a hard ceiling,
  // even if unaligned; never skip it to a later aligned text block.
  for(let at=start;at+24<=end;at+=24){
    if(rom[at]>0xf6)return fail("invalid-opcode",{offset:at,opcode:rom[at],candidateEnd:end});
    const m=messageRecord(rom,at,previous);
    if(m){
      if(!structuralText(rom,m,spec.ceiling)||m.base<at+24)return fail("invalid-message-layout",{
        offset:at,opcode:rom[at],baseOffset:m.base,relativeOffsets:m.offsets,candidateEnd:end});
      end=Math.min(end,m.base);
      const block=readEuropeanMessageBlock(rom,at,spec.ceiling,{conditionalMessage:m.conditionalMessage});
      messages.push({offset:at,baseOffset:m.base,status:block.status,conditionalMessage:m.conditionalMessage});
    }else if([0xd0,0xd1].includes(rom[at]))return fail("unexpected-conditional-message",{
      offset:at,opcode:rom[at],previous,candidateEnd:end});
    else for(let i=12;i<24;i+=4){
      const v=rom.readUInt32LE(at+i);
      if(v!==0&&(v<0x08000000||v-0x08000000>=rom.length))return fail("invalid-pointer-word",{
        offset:at,opcode:rom[at],wordOffset:i,value:v,candidateEnd:end});
    }
    previous=rom[at];
  }
  if(end>=spec.ceiling||end<start+spec.count*24||(end-start)%24||
    (spec.end!=null&&end!==spec.end)||
    !messages.some(m=>m.baseOffset===end&&m.status==="validated-five-language-block")||
    messages.some(m=>m.baseOffset<end))return fail("unverified-text-boundary",{
      candidateEnd:end,aligned:(end-start)%24===0,boundaryMessages:messages.filter(m=>m.baseOffset===end)});
  const decoded=readBoundedStationCommands(rom,{scriptOffset:start,refOffset:end},24,{terminalOpcodes:terminals});
  if(decoded.status!=="bounded")return fail(decoded.status,{candidateEnd:end});
  return {status:"structural-span-candidate",commands:decoded.commands.map(c=>({...c,
    pointerWords:[12,16,20].map(i=>rom.readUInt32LE(c.offset+i))})),
    boundary:{offset:end,kinds:["observed-actor-localized-text-start"]},
    enclosingBoundary:boundary,recovery:"B24P-observed-actor-prefix-and-text-boundary",
    observedPrefixCount:spec.count,localizedMessageStatus:messages,active:false};
}
export function recoverB24PObservedActorSpan(rom,start,boundary,stride,options){
  return recoverObservedActorSpan(rom,start,boundary,stride,fingerprints.get(start),options);
}

 // Only a revalidated known actor span may authorize structural-only messages.
 // Do not extend this permission to arbitrary scripts or unbounded text.
export function verifyObservedActorMessageScope(rom,commands){
  const start=commands?.[0]?.offset,spec=fingerprints.get(start);
  if(!spec)return null;
  const recovered=recoverB24PObservedActorSpan(rom,start,{offset:spec.ceiling},24);
  if(!recovered||commands.length!==recovered.commands.length||
    commands.some((c,i)=>["offset","op","argByte","argShort","arg1","arg2","trailingZero"].some(k=>c[k]!==recovered.commands[i][k])))return null;
  return {ceiling:spec.ceiling,offsets:new Set(recovered.localizedMessageStatus.map(m=>m.offset))};
}
