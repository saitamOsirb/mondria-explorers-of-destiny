import { readEuropeanMessageBlock } from "./ground-localized-text-reader.mjs";

// Reference: pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8,
// src/ground_script.c ExecuteScriptCommand and ESC_RET_02.
// An ordered command descriptor is NOT a playable scene. Unknown commands
// and branch tables are never skipped; services must acknowledge completion.
const transitionOps=new Map([[0x22,"sub_80999E8"],[0x23,"sub_80999FC"],
  [0x24,"sub_8099A10"],[0x25,"sub_8099A34"],[0x26,"sub_8099A48"]]);
const signedByte=n=>(n<<24)>>24;
export function describeGroundCinematic(rom,decoded,context){
  if(decoded?.status!=="bounded"||context.stride!==24||!decoded.commands?.length)return null;
  const commands=decoded.commands;
  if(!commands.every((c,i)=>c.offset===commands[0].offset+i*24&&c.offset>=0&&c.offset+24<=rom.length))return null;
  const end=commands.at(-1).offset+24;
  const steps=commands.map((c,i)=>{
    const base={index:i,offset:c.offset,opcode:c.op,raw:{argByte:c.argByte,argShort:c.argShort,arg1:c.arg1,arg2:c.arg2}};
    const step=(kind,dependency,fields={})=>({...base,kind,dependency,...fields,active:false});
    if(c.op===0x08&&c.argByte===0&&c.argShort===0&&c.arg1>=0&&c.arg2===0&&c.trailingZero)
      return step("select-map","ground-map-runtime",{mapIdRaw:c.arg1,requiresAdjustedMap:true,
        effects:["GROUND_MAP","GROUND_PLACE","reset-map-local-state","replace-ground-entities"]});
    if([0x0c,0x10].includes(c.op)&&c.arg1===0&&c.arg2===0&&c.trailingZero)
      return step(c.op===0x0c?"select-entities":"select-events","ground-entity-runtime",{groupRaw:c.argShort,sectorRaw:signedByte(c.argByte),
        groupSource:c.argShort<0?"station-context":"native-operand",
        sectorSource:signedByte(c.argByte)<0?"station-context":"native-operand"});
    if(transitionOps.has(c.op)&&[0,1].includes(c.argByte)&&c.argShort>=0&&c.trailingZero)
      return step("native-visual-transition","presentation-runtime",{nativeHandler:transitionOps.get(c.op),
        durationRaw:c.argShort,awaitCompletion:c.argByte!==0});
    if([0x27,0x28].includes(c.op)&&[0,1].includes(c.argByte)&&c.arg1>=0&&c.trailingZero)
      return step(c.op===0x27?"flash-from":"flash-to","presentation-runtime",{paletteKindRaw:c.argShort,
        durationRaw:c.arg1,rgb:[(c.arg2>>>16)&255,(c.arg2>>>8)&255,c.arg2&255],awaitCompletion:c.argByte!==0});
    if(c.op===0x30&&c.argByte===0&&c.argShort===0&&c.arg1===0&&c.arg2===0&&c.trailingZero)
      return step("clear-textbox","dialogue-runtime");
    if(c.op===0x39&&c.argByte===0&&c.arg1===0&&c.arg2===0){
      const block=readEuropeanMessageBlock(rom,c.offset);
      if(block.status==="validated-five-language-block")
        return step("background-message","dialogue-runtime",{autoDelayRaw:c.argShort,
          message:{baseOffset:block.baseOffset,endOffset:block.endOffset,
            languages:block.translations.map(t=>({language:t.language,offset:t.offset,byteLength:t.byteLength}))},
          awaitNativeLock:true});
      return step("unresolved-message","dialogue-runtime",{reason:block.status,unsupported:true});
    }
    if(c.op===0x44&&[0,1].includes(c.argByte)&&c.argShort===0&&c.arg2===0&&c.trailingZero)
      return step("switch-bgm","audio-runtime",{trackIdRaw:c.arg1,requiresStoryMusicPolicy:c.argByte===0});
    if(c.op===0x47&&c.argByte===0&&c.argShort===0&&c.arg1===0&&c.arg2===0&&c.trailingZero)
      return step("stop-bgm","audio-runtime");
    if(c.op===0x48&&c.argByte===0&&c.arg1===0&&c.arg2===0&&c.trailingZero)
      return step("fade-out-bgm","audio-runtime",{durationRaw:c.argShort,
        durationNative:c.argShort<0?30:c.argShort,awaitCompletion:false});
    if(c.op===0xa6&&c.argByte>=0&&c.argByte<=11&&c.argShort>=0&&c.arg2===0&&c.trailingZero)
      return step("update-variable-immediate","script-variable-runtime",{
        variableIdRaw:c.argShort,operationRaw:c.argByte,valueRaw:c.arg1,
        requiresVariableLayout:true,requiresRandomSource:c.argByte===11});
    if(c.op===0xab&&c.argByte===0&&c.arg2===0&&c.trailingZero)
      return step("set-dungeon-result","script-variable-runtime",{
        writes:[{variable:"DUNGEON_ENTER",valueRaw:c.arg1},{variable:"DUNGEON_RESULT",valueRaw:c.argShort}],
        requiresVariableLayout:true});
    if(c.op===0xdb&&c.argByte===0&&c.argShort>=0&&c.arg1===0&&c.arg2===0&&c.trailingZero)
      return step("wait-native-ticks","clock-runtime",{ticks:c.argShort,awaitCompletion:true});
    if(c.op===0xe3&&c.argByte===0&&c.argShort>=0&&c.arg1===0&&c.arg2===0&&c.trailingZero)
      return step("await-cue","actor-cue-runtime",{cueId:c.argShort,awaitCompletion:true,
        mayResolveBranch:commands[i+1]!=null&&[0xcc,0xcd,0xce].includes(commands[i+1].op)});
    if(c.op===0xef&&c.argByte===0&&c.argShort===0&&c.arg1===0&&c.arg2===0&&c.trailingZero)
      return step("return","secondary-script-context",{requiresRestoreCheck:true});
    return step("unmodeled-command","native-interpreter",{unsupported:true});
  });
  const unsupported=steps.filter(s=>s.unsupported);
  const internalReturn=steps.slice(0,-1).some(s=>s.kind==="return");
  const complete=!unsupported.length&&!internalReturn&&steps.at(-1).kind==="return";
  return {status:complete?"linear-descriptor-complete":"partial-descriptor",active:false,
    scriptOffset:commands[0].offset,boundaryOffset:end,context:{map:context.map,group:context.group,sector:context.sector},
    steps,unsupportedOpcodes:[...new Set(unsupported.map(s=>s.opcode))],
    dependencies:[...new Set(steps.map(s=>s.dependency))],
    explicitWaitTicks:steps.filter(s=>s.kind==="wait-native-ticks").reduce((n,s)=>n+s.ticks,0),
    cueIds:steps.filter(s=>s.kind==="await-cue").map(s=>s.cueId),
    messageCount:steps.filter(s=>s.kind==="background-message").length,
    note:"Ordered structural descriptors only. No instruction execution, clock conversion, cue release, branch choice, map adjustment or secondary context restoration."};
}
export function summarizeGroundCinematicPlans(entries){
  const plans=new Map(),statusCounts={};
  for(const e of entries){
    const p=e.station?.cinematicPlan;
    if(!p)continue;
    statusCounts[p.status]=(statusCounts[p.status]??0)+e.routeCount;
    const key=[p.scriptOffset,p.context.map,p.context.group,p.context.sector].join(":");
    if(!plans.has(key))plans.set(key,p);
  }
  const unique=[...plans.values()],complete=unique.filter(p=>p.status==="linear-descriptor-complete");
  return {status:"offline-cinematic-descriptors",active:false,statusCounts,
    summary:{uniquePlans:unique.length,completePlans:complete.length,
      partialPlans:unique.length-complete.length,
      completeRoutes:statusCounts["linear-descriptor-complete"]??0,
      partialRoutes:statusCounts["partial-descriptor"]??0,
      completeCommands:complete.reduce((n,p)=>n+p.steps.length,0),
      completeMessages:complete.reduce((n,p)=>n+p.messageCount,0),
      completeCueWaits:complete.reduce((n,p)=>n+p.cueIds.length,0)}};
}
