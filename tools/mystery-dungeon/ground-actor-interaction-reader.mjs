import { inspectGroundInteractionCommands } from "./ground-menu-service-reader.mjs";
import { isGroundChoiceTextOpcode, readEuropeanMessageBlock } from "./ground-localized-text-reader.mjs";
// Static message / function / scenario evidence; no script interpreter.
// Reference: pret/pmd-red include/data_script.h, src/ground_script.c,
// charmap.txt (Western characters and game-specific escape sequences).
const BASE=0x08000000,MAX_TEXT_BYTES=2048;
const MESSAGE_NAMES=["MSG_INSTANT","MSG_QUIET","MSG_NPC","MSG_LETTER",
  "MSG_OVERHEARD","MSG_ON_BG","MSG_ON_BG2","MSG_ON_BG_AUTO"];
const FUNCTIONS=new Map([[0x1b,"EXECUTE_FUNCTION"],[0x1c,"EXECUTE_SUBROUTINE"],
  [0xe8,"CALL_SCRIPT"],[0xe9,"JUMP_SCRIPT"]]);
const SCENARIOS=new Map([[0xa9,"SCENARIO_CALC"],[0xaa,"SCENARIO_ADVANCE"],
  [0xb8,"JUMPIF_SCENE_LT"],[0xb9,"JUMPIF_SCENE_EQ"],[0xba,"JUMPIF_SCENE_GT"],
  [0xbb,"JUMPIF_SCENARIOCHECK"],[0xbc,"JUMPIF_CUTSCENE_FLAG"],
  [0xc4,"CJUMP_SCENARIO_0"],[0xc5,"CJUMP_SCENARIO_1"]]);

// Intentionally conservative. A nul-terminated Western-looking string is
// evidence of a possible text target, not proof of its language or meaning.
// Preserve game control escapes and non-ASCII bytes in the raw hex.
export function inspectActorMessagePointer(rom,value){
  const result={raw:value,offset:null,status:"invalid-pointer",byteLength:null,rawHex:null,language:null};
  if(value===0)return {...result,status:"null-pointer"};
  if(!Number.isInteger(value)||value<BASE||value-BASE>=rom.length)return result;
  const offset=value-BASE;result.offset=offset;
  const limit=Math.min(rom.length,offset+MAX_TEXT_BYTES);
  const end=rom.indexOf(0,offset);
  if(end<0||end>=limit)return {...result,status:"no-bounded-null-terminator"};
  const bytes=rom.subarray(offset,end);
  if(!bytes.length)return {...result,status:"empty-target",byteLength:0};
  // Only ASCII letters provide the minimum textual anchor. Extended bytes
  // and control codes remain uninterpreted; avoid declaring arbitrary data text.
  let letters=0,printable=0,control=0;
  for(const b of bytes){
    if(b>=65&&b<=90||b>=97&&b<=122)letters++;
    if(b>=32&&b<=126||b>=160)printable++;
    else if(b!==10&&b!==13)control++;
  }
  const plausible=letters>=3&&letters/bytes.length>=0.25&&
    printable/bytes.length>=0.7&&control/bytes.length<=0.15;
  return {...result,status:plausible?"western-text-candidate":"nontext-or-encoded-target",
    byteLength:bytes.length,rawHex:plausible?bytes.toString("hex"):null,
    // A lossless raw representation, not decoded PMD text.
    asciiPreview:plausible?Array.from(bytes,b=>b>=32&&b<=126?String.fromCharCode(b):
      b===10?"\n":"{"+b.toString(16).padStart(2,"0")+"}").join(""):null};
}
// Reference ground_data_t00p01_station.h: s_gs0_g1_s0_lives10_dlg2.
// Identify only this proven debug fingerprint, not every untranslated string.
export function classifyGroundScript(commands){
  const start=commands[0]?.op===0xf6?1:0;
  const expected=[[0x54,0,2,0,0],[0x2d,7,0,0,0],[0xdb,0,1,0,0],[0x23,1,4,0,0],
    [0xf4,0,0,0,0],[0xd5,0,0,-1,0],[0xd9,0,1,0,0],[0xd9,0,2,0,0],[0xd9,0,3,0,0]];
  const match=expected.every((e,i)=>{
    const c=commands[start+i];
    return c&&[c.op,c.argByte,c.argShort,c.arg1,c.arg2].every((v,j)=>v===e[j]);
  });
  if(match)return "reference-debug-event-test";
  // Same source file, s_gs0_g1_s0_lives11_dlg2 (sub-event test menu).
  const sub=[...expected.slice(0,8),[0x34,0,-1,0,0],[0x22,1,4,0,0],[0xe9,0,0,0,0]];
  if(sub.every((e,i)=>{
    const c=commands[start+i];
    return c&&[c.op,c.argByte,c.argShort,c.arg1,c.arg2].every((v,j)=>v===e[j]);
  }))return "reference-debug-event-test";
  return "unclassified";
}
export function buildGroundActorInteractionEvidence(rom,actorScripts){
  const stride=actorScripts.stride,entries=[],messages=[],choices=[],functions=[],scenarios=[],menus=[],services=[],orphanChoices=[];
  const pointerStatuses={},wordStats={},localizedStatuses={};
  if([16,24].includes(stride))for(const script of actorScripts.scripts){
    const source=script.status==="bounded"?"bounded-script":
      script.spanCandidate?.status==="structural-span-candidate"?"structural-span-candidate":null;
    if(!source)continue;
    const commands=source==="bounded-script"?script.commands:script.spanCandidate.commands;
    const classification=classifyGroundScript(commands);
    const structure=inspectGroundInteractionCommands(commands,stride);
    const commonStructure={scriptOffset:script.scriptOffset,source,classification};
    menus.push(...structure.menus.map(m=>({...commonStructure,...m})));
    services.push(...structure.services.map(m=>({...commonStructure,...m})));
    orphanChoices.push(...structure.orphanChoiceOffsets.map(commandOffset=>({...commonStructure,commandOffset})));
    const entry={scriptOffset:script.scriptOffset,source,uses:script.uses,classification,
      messageCount:0,choiceCount:0,functionCount:0,scenarioCount:0,active:false};
    for(const c of commands){
      const common={scriptOffset:script.scriptOffset,commandOffset:c.offset,opcode:c.op,source,classification,
        reachability:"not-evaluated",active:false};
      if(c.op>=0x32&&c.op<=0x39){
        const pointerWords=Array.from({length:(stride-12)/4},(_,i)=>{
          const fieldOffset=c.offset+12+i*4;
          const value=rom.readUInt32LE(fieldOffset);
          const candidate=inspectActorMessagePointer(rom,value);
          pointerStatuses[candidate.status]=(pointerStatuses[candidate.status]??0)+1;
          const stats=wordStats[i]??={};
          stats[candidate.status]=(stats[candidate.status]??0)+1;
          return {wordIndex:i,fieldOffset,...candidate};
        });
        const localized=stride===24?readEuropeanMessageBlock(rom,c.offset):null;
        if(localized)localizedStatuses[localized.status]=(localizedStatuses[localized.status]??0)+1;
        messages.push({...common,localized,instruction:MESSAGE_NAMES[c.op-0x32],
          speakerIdRaw:c.argShort,argByte:c.argByte,arg1:c.arg1,arg2:c.arg2,pointerWords});
        entry.messageCount++;
      }
      if(isGroundChoiceTextOpcode(c.op)){
        const localized=stride===24?readEuropeanMessageBlock(rom,c.offset):null;
        choices.push({...common,instruction:c.op===0xd9?"CHOICE":"ASK"+(c.op-0xd2),
          kind:c.op===0xd9?"option":"prompt",labelRaw:c.op===0xd9?c.argShort:null,
          defaultRaw:c.op===0xd9?null:c.argShort,speakerIdRaw:c.op===0xd9?null:c.arg1,
          argByte:c.argByte,argShort:c.argShort,arg1:c.arg1,arg2:c.arg2,localized});
        entry.choiceCount++;
      }
      if(FUNCTIONS.has(c.op)){
        functions.push({...common,instruction:FUNCTIONS.get(c.op),functionIdRaw:c.argShort,
          argByte:c.argByte,arg1:c.arg1,arg2:c.arg2,resolution:"native-function-table-not-located"});
        entry.functionCount++;
      }
      if(SCENARIOS.has(c.op)){
        scenarios.push({...common,instruction:SCENARIOS.get(c.op),
          argByte:c.argByte,argShort:c.argShort,arg1:c.arg1,arg2:c.arg2});
        entry.scenarioCount++;
      }
    }
    entries.push(entry);
  }
  const functionIds=[...new Set(functions.map(f=>f.functionIdRaw))].sort((a,b)=>a-b);
  return {status:"static-interaction-candidates",stride,entries,messages,choices,functions,scenarios,menus,services,orphanChoices,
    pointerStatuses,wordStats,localizedStatuses,functionIds,
    summary:{actorInteractionAnalyzedScripts:entries.length,
      actorScriptsWithMessageCandidates:entries.filter(e=>e.messageCount>0).length,
      actorMessageCommands:messages.length,
      actorMessageTextPointerCandidates:pointerStatuses["western-text-candidate"]??0,
      actorLocalizedMessageBlocks:localizedStatuses["validated-five-language-block"]??0,
      actorSpanishMessageCandidates:messages.filter(m=>m.localized?.status==="validated-five-language-block").length,
      actorDebugScripts:entries.filter(e=>e.classification==="reference-debug-event-test").length,
      actorDebugMessageCommands:messages.filter(e=>e.classification==="reference-debug-event-test").length,
      actorDebugChoiceCommands:choices.filter(e=>e.classification==="reference-debug-event-test").length,
      actorMenuCandidates:menus.filter(m=>m.options.length).length,
      actorMenuOptions:menus.reduce((n,m)=>n+m.options.length,0),
      actorMenuOptionsWithLocalLabel:menus.reduce((n,m)=>n+m.options.filter(o=>o.labelCandidate.status==="unique-local-label-candidate").length,0),
      actorOrphanChoiceCommands:orphanChoices.length,
      actorSpecialTextSites:services.length,
      actorDistinctSpecialTextKinds:new Set(services.map(s=>s.serviceId)).size,
      actorChoiceTextCommands:choices.length,
      actorLocalizedChoiceBlocks:choices.filter(m=>m.localized?.status==="validated-five-language-block").length,
      actorSpanishUnknownTextTokens:[...messages,...choices].reduce((n,m)=>n+(m.localized?.translations?.find(t=>t.language==="es")?.unknownTokenCount??0),0),
      actorFunctionCallSites:functions.length,actorDistinctFunctionIds:functionIds.length,
      actorScenarioCommandSites:scenarios.length},
    note:"All evidence is inactive; source certainty retained. Pointer words and text bytes are local diagnostics only. B24P localized blocks use the calibrated language order; raw previews and typed text tokens preserve native controls; unsupported tokens remain opaque. Native function targets and narrative reachability are not resolved here."};
}
