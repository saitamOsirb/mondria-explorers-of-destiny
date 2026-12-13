import {readBoundedStationCommands} from "./ground-arrival-reader.mjs";
import {isGroundLocalizedTextOpcode,readEuropeanMessageBlock} from "./ground-localized-text-reader.mjs";

// Scoped structural candidate, not a certified native script. Reference:
// pret/pmd-red ground_script.c CF/D6-D8 and data_script.h D0/D1 variants.
// A complete candidate must end at a known neighboring record or at the
// earliest validated forward text pointer, never at the first HALT/RET.
const starters=new Set([0xcf,0xd6,0xd7,0xd8]);
const terminals=[0xe9,0xeb,0xee,0xef,0xf0,0xf1];
export function isPostRescueVariant(op,previous){
 return op===0xd0&&(starters.has(previous)||previous===0xd0)||
  op===0xd1&&(starters.has(previous)||previous===0xd0||previous===0xd1);
}
export function inspectPostRescueVariants(rom,start,boundary){
 const fail=(reason,offset=start)=>({status:"unresolved-variant-span",reason,offset,commands:[],active:false});
 const ceiling=boundary?.offset;
 if(!Number.isInteger(start)||start<0||start%4||!Number.isInteger(ceiling)||
  ceiling>rom.length||ceiling<=start||ceiling-start>24*2048)return fail("invalid-neighbor-bound");
 let end=ceiling,previous=null,variantCount=0;
 const messages=[];
 for(let at=start;at+24<=end;at+=24){
  const op=rom[at],variant=isPostRescueVariant(op,previous);
  if(op>0xf6)return fail("invalid-opcode",at);
  if((op===0xd0||op===0xd1)&&!variant)return fail("orphan-variant",at);
  if(variant||isGroundLocalizedTextOpcode(op)){
   const block=readEuropeanMessageBlock(rom,at,rom.length,{conditionalMessage:variant,allowControlOnly:true});
   if(!["validated-five-language-block","validated-five-language-structural-block"].includes(block.status))
    return fail("invalid-localized-block",at);
   const p=block.baseOffset;
   if(p>=start&&p<at+24||p<start&&block.endOffset>start)
    return fail("text-overlaps-command-prefix",at);
   if(p>=at+24&&p<end)end=p;
   messages.push({offset:at,baseOffset:p,endOffset:block.endOffset,status:block.status});
   if(variant)variantCount++;
  }else{
   for(let i=12;i<24;i+=4){
    const v=rom.readUInt32LE(at+i);
    if(v!==0&&(v<0x08000000||v-0x08000000>=rom.length))return fail("invalid-pointer-word",at);
   }
  }
  previous=op;
 }
 if(!variantCount)return fail("no-conditional-variants");
 if((end-start)%24||end<=start)return fail("unaligned-command-bound",end);
 if(end<ceiling&&!messages.some(m=>m.baseOffset===end&&m.status==="validated-five-language-block"&&m.endOffset<=ceiling))
  return fail("unverified-local-text-bound",end);
 if(messages.some(m=>m.baseOffset<end&&m.endOffset>start||m.baseOffset>=end&&m.baseOffset<ceiling&&m.endOffset>ceiling))
  return fail("text-crosses-known-bound",end);
 const decoded=readBoundedStationCommands(rom,{scriptOffset:start,refOffset:end},24,{terminalOpcodes:terminals});
 if(decoded.status!=="bounded")return fail(decoded.status,end);
 return {status:"structural-span-candidate",recovery:"post-rescue-conditional-text-boundary",
  boundary:{offset:end,kinds:[end===ceiling?"neighbor-record":"validated-localized-text-start"]},
  enclosingBoundary:boundary,commands:decoded.commands,variantCount,active:false};
}
