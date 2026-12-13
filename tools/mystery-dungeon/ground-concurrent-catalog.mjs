import { readBoundedStationCommands } from "./ground-arrival-reader.mjs";
import { locateGroundStoryVariables } from "./ground-story-variables.mjs";
import { createGroundConcurrentState } from "./ground-concurrent-state.mjs";
import { buildGroundConcurrentMapCatalog, resolveConcurrentMap } from "./ground-concurrent-map.mjs";
import { buildGroundConcurrentSceneCatalog, annotateConcurrentMessages } from "./ground-concurrent-scene.mjs";
import { buildGroundInitializationBindings } from "./ground-concurrent-binding.mjs";
import { simulateGroundConcurrentScripts, validateGroundConcurrentProgram } from "./ground-concurrent-script.mjs";

// Read-only bridge from the already extracted regional evidence to the
// interpreter. Catalog inclusion is NOT a reachability or execution proof.
const actorRecovery="B24P-observed-actor-prefix-and-text-boundary";
const roots=new Set([59,61,102,103,104,105,106,107,108,109,110,111,112]);
const fields=["offset","op","argByte","argShort","arg1","arg2","trailingZero"];
const terminalOpcodes=[0xe9,0xeb,0xec,0xed,0xee,0xef,0xf0,0xf1];
function reread(rom,start,end,count){
  if(!Number.isInteger(start)||!Number.isInteger(count)||count<1||end!==start+24*count)
    return null;
  const d=readBoundedStationCommands(rom,{scriptOffset:start,refOffset:end},24,{terminalOpcodes});
  return d.status==="bounded"?d.commands:null;
}
function validateRow(rom,row,table){
  const at=row.refOffset;
  if(!Number.isInteger(row.id)||row.id<0||row.id>32767||!Number.isInteger(at)||
    at!==table.offset+row.id*12||at<0||at+12>rom.length||
    !Number.isInteger(row.scriptOffset)||row.scriptOffset<0||
    !Number.isInteger(row.nameOffset)||row.nameOffset<0||typeof row.name!=="string"||
    !Number.isInteger(row.type))return false;
  return rom.readInt16LE(at)===row.id&&rom.readInt16LE(at+2)===row.type&&
    rom.readUInt32LE(at+4)===0x08000000+row.nameOffset&&
    rom.readUInt32LE(at+8)===0x08000000+row.scriptOffset&&
    rom.subarray(row.nameOffset,row.nameOffset+row.name.length+1).equals(Buffer.from(row.name+"\0","ascii"));
}
// Only the previously recovered regional marker layouts are admitted.
// Keep original bytes and annotate the command instead of rewriting opcode.
export function isVerifiedConcurrentDebugMarker(rom,row,span,commands){
  const c=commands?.[0];
  if(rom.toString("ascii",0xac,0xb0)!=="B24P"||c?.op!==0xf2||
    c.offset!==row.scriptOffset||span?.status!=="structural-span-candidate"||
    span.boundary?.offset!==c.offset+24*commands.length||
    !span.commands?.[0]?.pointerWords||span.commands[0].pointerWords.length!==3||
    !span.commands[0].pointerWords.every((v,i)=>v===rom.readUInt32LE(c.offset+12+4*i)))return false;
  const exactDismissal={
    59:["DISMISSAL_SALLY_MEMBER_FUNC",2618504],
    61:["DISMISSAL_SALLY_MEMBER3_FUNC",2620080]
  }[row.id];
  if(exactDismissal)return span.recovery==="native-dismissal-reference-layout"&&
    row.name===exactDismissal[0]&&c.offset===exactDismissal[1]&&commands.length===8&&
    c.argByte===0&&c.argShort===3&&c.arg1===0&&c.arg2===0;
  const auxiliary={
    104:["EVENT_DIVIDE_INIT_FUNC",2631272,13],
    105:["EVENT_DIVIDE_NEXT_DAY_FUNC",2631704,59],
    106:["EVENT_DIVIDE_NEXT_DAY2_FUNC",2633264,41]
  }[row.id];
  if(auxiliary)return span.recovery==="native-auxiliary-text-boundary"&&
    row.name===auxiliary[0]&&c.offset===auxiliary[1]&&commands.length===auxiliary[2]&&
    rom.readUInt32LE(c.offset+12)-0x08000000===span.boundary.offset;
  return row.id===335&&row.name==="EVENT_S08E01A_L008"&&
    span.recovery==="native-chapter-probe-layout"&&commands.length===45&&
    c.argByte===0&&c.argShort===67&&c.arg1===0&&c.arg2===0&&
    rom.readUInt32LE(c.offset+12)-0x08000000===span.boundary.offset;
}

export function buildGroundConcurrentCatalogAudit(rom,functions,substations,{variableTable=null,initialState={},presentation={},scriptMapTable=null,conversion=null,postgame=null,replayInitializations=false,initializationGroups=[],scheduledMapContext=null,isolatedMaxPhases=32,projectSubstationSelections=false,scheduledReplayRequests=[],replayMaxPhases=512,projectRescueFlow=false}={}){
  if(typeof projectRescueFlow!=="boolean")throw new TypeError("invalid rescue projection option");
  if(!Number.isInteger(replayMaxPhases)||replayMaxPhases<1||replayMaxPhases>4096)throw new RangeError("invalid group replay phase budget");
  if(!Array.isArray(scheduledReplayRequests)||scheduledReplayRequests.length>16||scheduledReplayRequests.some(r=>!r||![102,103,105,106,108].includes(r.functionId)||!Number.isInteger(r.stationOffset)||r.stationOffset<0)||new Set(scheduledReplayRequests.map(r=>r.functionId+":"+r.stationOffset)).size!==scheduledReplayRequests.length)throw new TypeError("invalid scheduled replay requests");
  if(typeof projectSubstationSelections!=="boolean")throw new TypeError("invalid substation selection option");
  if(!Number.isInteger(isolatedMaxPhases)||isolatedMaxPhases<1||isolatedMaxPhases>512)throw new RangeError("invalid isolated phase budget");
  if(scheduledMapContext!==null&&(!Number.isInteger(scheduledMapContext.mapId)||scheduledMapContext.mapId<0||scheduledMapContext.mapId>32767))throw new TypeError("invalid scheduled map context");
  if(typeof replayInitializations!=="boolean")throw new TypeError("invalid replay option");
  if(!Array.isArray(initializationGroups)||initializationGroups.length>32||initializationGroups.some(g=>!g||!Number.isInteger(g.stationOffset)||g.stationOffset<0||g.scriptOffsets!==undefined&&(!Array.isArray(g.scriptOffsets)||g.scriptOffsets.length<2||g.scriptOffsets.length>127||new Set(g.scriptOffsets).size!==g.scriptOffsets.length||g.scriptOffsets.some(x=>!Number.isInteger(x)||x<0))))throw new TypeError("invalid initialization group requests");
  const table=functions?.table;
  const out={status:"unverified-concurrent-catalog",active:false,registry:[],rejectedFunctions:[],probes:[],initializationBindings:[],initializationReplays:[],initializationGroupReplays:[],scheduledInitializationReplays:[],
    summary:{registeredFunctions:0,rejectedFunctions:0,functionProbes:0,stationProbes:0,actorProbes:0,
      completedIsolatedProbes:0,blockedProbes:0,unresolvedCueProbes:0,otherProbes:0,
      verifiedDebugMarkers:0,probesWithAudioProjections:0,audioProjectionCount:0,
      missingStateProbes:0,probesWithNarrativeWrites:0,narrativeWriteCount:0,
      presentationProjectionCount:0,probesWithPresentationProjections:0,missingPresentationInputs:0},boundaryCounts:{}};
  if(rom.toString("ascii",0xac,0xb0)!=="B24P"||table?.status!=="verified-native-function-prefix"||
    !Number.isInteger(table.offset)||!Array.isArray(table.rows))return out;
  const nativeVariables=variableTable??locateGroundStoryVariables(rom);
  const stateTable=["verified-native-regional-variable-table","verified-native-reference-variable-table","verified-native-variable-prefix"].includes(nativeVariables.status)?nativeVariables:null;
  out.variableTableStatus=nativeVariables.status;
  out.initialState=initialState;
  const mapCatalog=scriptMapTable&&conversion?buildGroundConcurrentMapCatalog(rom,scriptMapTable,conversion):null;
  const sceneCatalog=mapCatalog===null?null:buildGroundConcurrentSceneCatalog(rom,mapCatalog);
  let scheduledBinding=null;
  if(scheduledMapContext!==null){
    if(!mapCatalog||!stateTable)throw new Error("unverified scheduled map context");
    scheduledBinding=resolveConcurrentMap(scheduledMapContext.mapId,mapCatalog,createGroundConcurrentState(stateTable,initialState),postgame);
    if(scheduledBinding.reason)throw new Error("unresolved scheduled map context: "+scheduledBinding.reason);
  }
  out.summary.verifiedSceneHeaders=sceneCatalog?.length??0;
  out.summary.entitySelectionProjections=0;
  out.summary.textFormatProjections=0;
  out.summary.backgroundMessageProjections=0;
  out.summary.nativeMessageProjections=0;
  out.summary.textboxClearProjections=0;
  out.summary.messageObservations=0;
  out.summary.conditionalMessageSelections=0;
  out.summary.structuralMessageProjections=0;
  out.summary.messageResumes=0;
  out.summary.portraitProjections=0;
  out.summary.portraitPositionProjections=0;
  out.summary.bgmSwitchRequests=0;
  out.summary.verifiedMapBindings=mapCatalog?.length??0;
  out.summary.mapSelectionProjections=0;
  out.summary.mapEntryRequests=0;
  const byOffset=new Map((functions.scripts??[]).map(s=>[s.scriptOffset,s.spanCandidate]));
  const registry=[],seen=new Set();
  for(const row of table.rows){
    if(row.scriptOffset===null)continue;
    const span=byOffset.get(row.scriptOffset);
    let reason=null,commands=null;
    if(seen.has(row.id)||!validateRow(rom,row,table))reason="unverified-native-row";
    else if(span?.status!=="structural-span-candidate"||!span.commands?.length)reason="unavailable-function-span";
    else{
      commands=reread(rom,row.scriptOffset,row.scriptOffset+24*span.commands.length,span.commands.length);
      if(!commands||!commands.every((c,i)=>fields.every(k=>c[k]===span.commands[i][k])))
        reason="native-record-mismatch";
      else{
        const v=validateGroundConcurrentProgram({id:"function:"+row.id,category:"map",commands});
        if(!v.valid)reason=v.reason;
      }
    }
    if(reason){out.rejectedFunctions.push({functionId:row.id,name:row.name,reason});continue;}
    seen.add(row.id);
    if(isVerifiedConcurrentDebugMarker(rom,row,span,commands)){
      commands[0]={...commands[0],referenceDebugMarker:true};
      out.summary.verifiedDebugMarkers++;
    }
    registry.push({functionId:row.id,commands:annotateConcurrentMessages(rom,commands)});
    out.registry.push({functionId:row.id,name:row.name,scriptOffset:row.scriptOffset,
      commandCount:commands.length,recovery:span.recovery??null,verifiedDebugMarker:commands[0].referenceDebugMarker===true,status:"structural-program-candidate"});
  }
  const candidates=[];
  for(const f of registry)if(roots.has(f.functionId))
    candidates.push({kind:"function",id:"function:"+f.functionId,category:"map",commands:f.commands,
      provenance:{functionId:f.functionId}});
  const stationSeen=new Set(),actorSeen=new Set(),initializations=new Map();
  for(const e of substations?.entries??[]){
    const s=e.station;
    if(e.status!=="verified-station-reference"||s?.scriptStatus!=="bounded")continue;
    for(const b of buildGroundInitializationBindings(rom,e,sceneCatalog))if(!initializations.has(b.id))initializations.set(b.id,b);
    if(!stationSeen.has(s.scriptOffset)){
      stationSeen.add(s.scriptOffset);
      const header=sceneCatalog?.find(h=>h.headerOffset===e.headerOffset);
      const scope=header?.sectors.find(g=>g.group===e.groupRaw&&g.sector===e.sectorSigned&&
        g.stations.some(r=>r.refOffset===s.refOffset&&r.scriptOffset===s.scriptOffset));
      const contexts=(substations?.entries??[]).filter(site=>site.station?.scriptOffset===s.scriptOffset&&site.status==="verified-station-reference");
      const unambiguous=contexts.every(site=>site.headerOffset===e.headerOffset&&site.groupRaw===e.groupRaw&&site.sectorSigned===e.sectorSigned);
      candidates.push({kind:"station",id:"station:"+s.scriptOffset,category:"map",
        scriptScope:scope&&unambiguous?{group:scope.group,sector:scope.sector}:null,
        commands:reread(rom,s.scriptOffset,s.boundaryOffset,s.commandCount),
        provenance:{scriptOffset:s.scriptOffset,map:e.mapIdRaw,group:e.groupRaw,sector:e.sectorSigned}});
    }
    for(const w of s.cueEvidence?.waits??[])for(const source of w.sources??[]){
      if(source.recovery!==actorRecovery||source.spanStatus!=="structural-span-candidate"||
        actorSeen.has(source.scriptOffset))continue;
      actorSeen.add(source.scriptOffset);
      const category=source.category,at=source.actorOffset+8+source.slot*4;
      // Only the observed lives/object direct pointer slots are used here.
      const pointerValid=["lives","objects"].includes(category)&&Number.isInteger(source.actorOffset)&&
        Number.isInteger(source.slot)&&source.slot>=0&&source.slot<4&&at>=0&&at+4<=rom.length&&
        rom.readUInt32LE(at)===0x08000000+source.scriptOffset;
      candidates.push({kind:"actor",id:"actor:"+source.scriptOffset,category,
        commands:pointerValid?reread(rom,source.scriptOffset,source.boundaryOffset,source.commandCount):null,
        provenance:{scriptOffset:source.scriptOffset,actorOffset:source.actorOffset,slot:source.slot}});
    }
  }
  // Bind only reread, verified station records on the explicitly resolved
  // script map. Other maps and ambiguous references remain boundaries.
  const stationTargets=new Map(),ambiguousTargets=new Set();
  if(scheduledBinding!==null){
    const header=sceneCatalog.find(h=>h.headerOffset===scheduledBinding.headerOffset);
    for(const e of substations?.entries??[]){
      const s=e.station;
      if(e.status!=="verified-station-reference"||s?.scriptStatus!=="bounded"||
        e.headerOffset!==scheduledBinding.headerOffset)continue;
      const sector=header?.sectors.find(g=>g.group===e.groupRaw&&g.sector===e.sectorSigned);
      if(!sector||sector.stations[0]?.refOffset!==s.refOffset||sector.stations[0]?.scriptOffset!==s.scriptOffset)continue;
      const commands=reread(rom,s.scriptOffset,s.boundaryOffset,s.commandCount);
      if(!validateGroundConcurrentProgram({id:"station:"+s.scriptOffset,category:"map",commands}).valid)continue;
      const key=[scheduledBinding.adjustedMapId,e.groupRaw,e.sectorSigned].join(":");
      const prior=stationTargets.get(key);
      if(prior&&prior.commands[0].offset!==s.scriptOffset){ambiguousTargets.add(key);continue;}
      stationTargets.set(key,{mapId:scheduledBinding.adjustedMapId,group:e.groupRaw,sector:e.sectorSigned,
        commands:annotateConcurrentMessages(rom,commands)});
    }
  }
  const stations=[...stationTargets.entries()].filter(([key])=>!ambiguousTargets.has(key)).map(([,target])=>target);
  out.summary.scheduledStationBindings=stations.length;
  for(const p of candidates){
    const {kind,id,category,commands,provenance,scriptScope=null}=p;
    const groundContext=scheduledMapContext!==null&&kind==="function"&&["function:102","function:103","function:105","function:106","function:108"].includes(id)?{
      state:2,currentMapId:scheduledBinding.rawMapId,scriptMapId:scheduledBinding.adjustedMapId,group:-1,sector:-1}:null;
    const valid=validateGroundConcurrentProgram({id,category,commands,groundContext});
    const result=valid.valid?simulateGroundConcurrentScripts([{id,category,commands:annotateConcurrentMessages(rom,commands),scriptScope,groundContext}],{
      functions:registry,stations,projectSubstationSelections,maxPhases:isolatedMaxPhases,maxInstructionsPerAction:256,maxTotalInstructions:2048,projectAudio:true,variableTable:stateTable,initialState,
      presentation:{...presentation,projectRescueFlow},mapCatalog,postgame,sceneCatalog
    }):null;
    const probe={kind,id,provenance,scriptScope,status:result?.status??"rejected-program",commandCount:commands?.length??0,
      phases:result?.phases??0,instructions:result?.instructions??0,boundary:result?.boundary??null,
      reason:valid.reason,debugMarkers:result?.trace.filter(x=>x.kind==="verified-debug-marker")??[],
      audioProjections:result?.audioProjections??[],narrativeState:result?.narrativeState??null,
      presentationProjections:result?.presentationProjections??[],
      serviceTrace:result?.trace.filter(x=>x.kind==="service-resume")??[],
      scheduledTrace:result?.trace.filter(x=>x.kind==="scheduled-function-replacement")??[],
      substationTrace:result?.trace.filter(x=>["enter-substation","restore-secondary"].includes(x.kind))??[],
      messageTrace:result?.trace.filter(x=>["message-observation","message-resume","conditional-message-selection"].includes(x.kind))??[],
      pendingCues:result?.coordinator.contexts.filter(c=>c.waiting!==null).map(c=>({actionId:c.actionId,slot:c.slot,cue:c.waiting&127,conditional:(c.waiting&128)!==0}))??[],active:false};
    if(probe.audioProjections.length){out.summary.probesWithAudioProjections++;out.summary.audioProjectionCount+=probe.audioProjections.length;}
    if(probe.boundary?.reason==="missing-initial-variable")out.summary.missingStateProbes++;
    const writes=probe.narrativeState?.writes??[];
    if(writes.length){out.summary.probesWithNarrativeWrites++;out.summary.narrativeWriteCount+=writes.length;}
    if(probe.presentationProjections.length){out.summary.probesWithPresentationProjections++;
      out.summary.presentationProjectionCount+=probe.presentationProjections.length;}
    if(["missing-visual-idle-sample","missing-actor-direction","missing-starter-reference-observation","missing-native-effect-observation","missing-quest-observation","missing-native-motion-observation","missing-native-service-observation"].includes(probe.boundary?.reason))out.summary.missingPresentationInputs++;
    out.summary.mapSelectionProjections+=probe.presentationProjections.filter(x=>x.kind==="map-selection").length;
    out.summary.mapEntryRequests+=probe.presentationProjections.filter(x=>x.kind==="map-entry-request").length;
    out.summary.entitySelectionProjections+=probe.presentationProjections.filter(x=>x.kind==="entity-selection").length;
    out.summary.textFormatProjections+=probe.presentationProjections.filter(x=>x.kind==="text-format-context").length;
    out.summary.backgroundMessageProjections+=probe.presentationProjections.filter(x=>x.kind==="background-message").length;
    out.summary.nativeMessageProjections+=probe.presentationProjections.filter(x=>x.kind==="native-message").length;
    out.summary.textboxClearProjections+=probe.presentationProjections.filter(x=>x.kind==="clear-textbox").length;
    out.summary.conditionalMessageSelections+=probe.messageTrace.filter(x=>x.kind==="conditional-message-selection").length;
    out.summary.structuralMessageProjections+=probe.presentationProjections.filter(x=>x.status==="validated-five-language-structural-block").length;
    out.summary.messageObservations+=probe.messageTrace.filter(x=>x.kind==="message-observation").length;
    out.summary.messageResumes+=probe.messageTrace.filter(x=>x.kind==="message-resume").length;
    out.summary.portraitProjections+=probe.presentationProjections.filter(x=>x.kind==="portrait-info").length;
    out.summary.portraitPositionProjections+=probe.presentationProjections.filter(x=>x.kind==="portrait-position-delta").length;
    out.summary.bgmSwitchRequests+=probe.audioProjections.filter(x=>x.kind==="switch-bgm-request").length;
    out.probes.push(probe);
    if(probe.boundary){
      const op=probe.boundary.opcode,key=op===null?probe.boundary.reason:"0x"+op.toString(16).toUpperCase().padStart(2,"0");
      out.boundaryCounts[key]=(out.boundaryCounts[key]??0)+1;
    }
    out.summary[kind+"Probes"]++;
    const bucket=probe.status==="completed"?"completedIsolatedProbes":probe.status==="blocked"?"blockedProbes":
      probe.status==="unresolved-cue-wait"?"unresolvedCueProbes":"otherProbes";
    out.summary[bucket]++;
  }
  const stationPrograms=new Map(candidates.filter(p=>p.kind==="station").map(p=>[p.provenance.scriptOffset,p]));
  for(const b of initializations.values()){
    const {program,...metadata}=b;
    out.initializationBindings.push(metadata);
    if(!replayInitializations)continue;
    const root=stationPrograms.get(b.stationOffset);
    const rootValid=validateGroundConcurrentProgram(root??{});
    const actorValid=validateGroundConcurrentProgram(program);
    if(!rootValid.valid||!actorValid.valid||!root.scriptScope){
      out.initializationReplays.push({bindingId:b.id,status:"rejected-replay-program",reason:rootValid.reason??actorValid.reason??"missing-station-scope",active:false});
      continue;
    }
    const result=simulateGroundConcurrentScripts([{id:root.id,category:root.category,
      commands:annotateConcurrentMessages(rom,root.commands),scriptScope:root.scriptScope}],{
      functions:registry,maxPhases:128,maxInstructionsPerAction:256,maxTotalInstructions:4096,
      projectAudio:true,variableTable:stateTable,initialState,presentation,mapCatalog,postgame,sceneCatalog,
      initializationReplay:b
    });
    out.initializationReplays.push({bindingId:b.id,stationId:root.id,actorId:program.id,
      status:result.status==="completed"?"completed-projected-subset":result.status,
      admitted:result.initializationReplay.admission,phases:result.phases,instructions:result.instructions,
      boundary:result.boundary,actors:result.actors,
      actorContextProjections:result.presentationProjections.filter(x=>x.kind==="actor-event-context"),
      motionProjections:result.presentationProjections.filter(x=>["relative-motion-request","rotation-request","absolute-rotation-request","effect-position-request","target-rotation-request","sprite-idle-wait","direction-sprite-idle-wait","height-motion-request"].includes(x.kind)),
      motionResumes:result.trace.filter(x=>x.kind==="motion-resume"),
      soundWaitTrace:result.trace.filter(x=>x.kind==="sound-resume"),
      parameterProjections:result.presentationProjections.filter(x=>["sprite-parameter-request","effect-parameter-request"].includes(x.kind)),
      serviceTrace:result.trace.filter(x=>x.kind==="service-resume"),
      questPredicates:result.trace.filter(x=>x.kind==="quest-predicate"),
      soundProjections:result.audioProjections.filter(x=>["play-sound","stop-sound","fade-out-sound"].includes(x.kind)),
      effectProjections:result.presentationProjections.filter(x=>x.kind==="native-effect-request"),
      effectResumes:result.trace.filter(x=>x.kind==="effect-resume"),
      directionWaitProjections:result.presentationProjections.filter(x=>x.kind==="set-direction-wait"),
      starterPredicates:result.trace.filter(x=>x.kind==="starter-reference-predicate"),
      deletions:result.trace.filter(x=>x.kind==="deleted"),
      messages:result.presentationProjections.filter(x=>["native-message","background-message","clear-textbox"].includes(x.kind)),
      portraitPositionProjections:result.presentationProjections.filter(x=>x.kind==="portrait-position-delta"),
      actorSelectionProjections:result.presentationProjections.filter(x=>x.kind==="actor-entity-selection"),
      messageTrace:result.trace.filter(x=>["message-observation","message-resume","conditional-message-selection"].includes(x.kind)),
      cueTrace:result.trace.filter(x=>["await-cue","alert-cue","conditional-cue","cue-resume","initialization-replay-admitted"].includes(x.kind)),
      deliveries:result.trace.filter(x=>x.kind==="unlock").flatMap(x=>x.delivered),
      pendingCues:result.coordinator.contexts.filter(c=>c.waiting!==null),
      completeScene:false,active:false});
  }
  for(const request of initializationGroups){
    const {stationOffset,scriptOffsets}=request;
    const root=stationPrograms.get(stationOffset);
    const available=[...initializations.values()].filter(b=>b.stationOffset===stationOffset);
    const bindings=scriptOffsets===undefined?available:available.filter(b=>scriptOffsets.includes(b.scriptOffset));
    const base={stationId:"station:"+stationOffset,requestedScriptOffsets:scriptOffsets??null,
      bindingIds:bindings.map(b=>b.id),availableBindingCount:available.length,
      requestedBindings:bindings.length,admissions:[],deliveries:[],completeScene:false,active:false};
    const placementKeys=bindings.map(b=>[b.headerOffset,b.category,b.actorOffset].join(":"));
    let reason=null;
    if(!root||!root.scriptScope||!validateGroundConcurrentProgram(root).valid)reason="missing-or-invalid-station-scope";
    else if(bindings.length<2||bindings.length>127||scriptOffsets!==undefined&&scriptOffsets.some(offset=>bindings.filter(b=>b.scriptOffset===offset).length!==1))reason="missing-or-ambiguous-group-bindings";
    else if(new Set(bindings.map(b=>b.program.id)).size!==bindings.length||new Set(placementKeys).size!==bindings.length||
      bindings.some(b=>!validateGroundConcurrentProgram(b.program).valid))reason="duplicate-or-invalid-group-program";
    if(reason){out.initializationGroupReplays.push({...base,status:"rejected-group-request",reason});continue;}
    const result=simulateGroundConcurrentScripts([{id:root.id,category:root.category,
      commands:annotateConcurrentMessages(rom,root.commands),scriptScope:root.scriptScope}],{
      functions:registry,maxPhases:replayMaxPhases,maxInstructionsPerAction:256,maxTotalInstructions:16384,
      projectAudio:true,variableTable:stateTable,initialState,presentation,mapCatalog,postgame,sceneCatalog,
      initializationReplay:bindings
    });
    const replay=result.initializationReplay;
    out.initializationGroupReplays.push({...base,
      status:result.status==="completed"?(replay.allAdmitted?"completed-projected-group":"completed-with-unreached-bindings"):result.status,
      admissions:replay.admissions,allAdmitted:replay.allAdmitted,phases:result.phases,instructions:result.instructions,
      boundary:result.boundary,actors:result.actors,
      motionProjections:result.presentationProjections.filter(x=>["relative-motion-request","rotation-request","absolute-rotation-request","effect-position-request","target-rotation-request","sprite-idle-wait","direction-sprite-idle-wait","height-motion-request"].includes(x.kind)),
      motionResumes:result.trace.filter(x=>x.kind==="motion-resume"),
      soundWaitTrace:result.trace.filter(x=>x.kind==="sound-resume"),
      parameterProjections:result.presentationProjections.filter(x=>["sprite-parameter-request","effect-parameter-request"].includes(x.kind)),
      serviceTrace:result.trace.filter(x=>x.kind==="service-resume"),
      questPredicates:result.trace.filter(x=>x.kind==="quest-predicate"),
      bitPredicates:result.trace.filter(x=>x.kind==="narrative-predicate"&&x.index!==undefined),
      soundProjections:result.audioProjections.filter(x=>["play-sound","stop-sound","fade-out-sound"].includes(x.kind)),
      messages:result.presentationProjections.filter(x=>["native-message","background-message","clear-textbox"].includes(x.kind)),
      portraitPositionProjections:result.presentationProjections.filter(x=>x.kind==="portrait-position-delta"),
      actorSelectionProjections:result.presentationProjections.filter(x=>x.kind==="actor-entity-selection"),
      messageTrace:result.trace.filter(x=>["message-observation","message-resume","conditional-message-selection"].includes(x.kind)),
      cueTrace:result.trace.filter(x=>["await-cue","alert-cue","conditional-cue","cue-resume","initialization-replay-admitted"].includes(x.kind)),
      deliveries:result.trace.filter(x=>x.kind==="unlock").flatMap(x=>x.delivered),
      pendingCues:result.coordinator.contexts.filter(c=>c.waiting!==null)});
  }
  // Independent replay of a narrative root and a single verified station's
  // initialization actors. Ordinary isolated and group audits stay unchanged.
  for(const request of scheduledReplayRequests){
    const {functionId,stationOffset}=request;
    const root=registry.find(f=>f.functionId===functionId);
    const bindings=[...initializations.values()].filter(b=>b.stationOffset===stationOffset);
    const targets=stations.filter(t=>t.commands[0].offset===stationOffset);
    const base={functionId,stationOffset,actionId:"function:"+functionId,
      requestedBindings:bindings.length,admissions:[],deliveries:[],substationTrace:[],
      completeScene:false,active:false};
    let reason=null;
    if(!projectSubstationSelections||!scheduledBinding)reason="requires-opt-in-scheduled-map-context";
    else if(!root||targets.length!==1)reason="missing-or-ambiguous-scheduled-target";
    else if(!bindings.length||bindings.length>127||new Set(bindings.map(b=>b.program.id)).size!==bindings.length||
      new Set(bindings.map(b=>[b.headerOffset,b.category,b.actorOffset].join(":"))).size!==bindings.length||
      bindings.some(b=>b.headerOffset!==scheduledBinding.headerOffset||!validateGroundConcurrentProgram(b.program).valid))
      reason="missing-or-ambiguous-scheduled-actors";
    if(reason){out.scheduledInitializationReplays.push({...base,status:"rejected-scheduled-replay",reason});continue;}
    const result=simulateGroundConcurrentScripts([{id:base.actionId,category:"map",commands:root.commands,
      groundContext:{state:2,currentMapId:scheduledBinding.rawMapId,scriptMapId:scheduledBinding.adjustedMapId,group:-1,sector:-1}}],{
      functions:registry,stations,projectSubstationSelections:true,maxPhases:replayMaxPhases,maxInstructionsPerAction:256,maxTotalInstructions:16384,
      projectAudio:true,variableTable:stateTable,initialState,presentation,mapCatalog,postgame,sceneCatalog,initializationReplay:bindings
    });
    const replay=result.initializationReplay;
    out.scheduledInitializationReplays.push({...base,
      status:result.status==="completed"?(replay.allAdmitted&&replay.nestedSubstation?.restored?"completed-projected-narrative-subset":"completed-with-unreached-bindings"):result.status,
      admissions:replay.admissions,allAdmitted:replay.allAdmitted,nestedSubstation:replay.nestedSubstation,
      phases:result.phases,instructions:result.instructions,boundary:result.boundary,
      actors:result.actors,narrativeState:result.narrativeState,
      actorSelectionProjections:result.presentationProjections.filter(x=>x.kind==="actor-entity-selection"),
      messageTrace:result.trace.filter(x=>["message-observation","message-resume","conditional-message-selection"].includes(x.kind)),
      motionResumes:result.trace.filter(x=>x.kind==="motion-resume"),
      substationTrace:result.trace.filter(x=>["enter-substation","restore-secondary","scheduled-function-replacement"].includes(x.kind)),
      cueTrace:result.trace.filter(x=>["await-cue","alert-cue","conditional-cue","cue-resume"].includes(x.kind)),
      deliveries:result.trace.filter(x=>x.kind==="unlock").flatMap(x=>x.delivered),
      pendingCues:result.coordinator.contexts.filter(c=>c.waiting!==null)
    });
  }
  out.summary.scheduledReplayActorSelections=out.scheduledInitializationReplays.reduce((n,r)=>n+(r.actorSelectionProjections?.length??0),0);
  out.summary.initializationGroupActorSelections=out.initializationGroupReplays.reduce((n,r)=>n+(r.actorSelectionProjections?.length??0),0);
  out.summary.scheduledReplayAttempts=out.scheduledInitializationReplays.length;
  out.summary.scheduledReplayAdmissions=out.scheduledInitializationReplays.reduce((n,r)=>n+r.admissions.length,0);
  out.summary.scheduledReplayDeliveries=out.scheduledInitializationReplays.reduce((n,r)=>n+r.deliveries.length,0);
  out.summary.scheduledReplayRestores=out.scheduledInitializationReplays.filter(r=>r.nestedSubstation?.restored).length;
  out.summary.completedScheduledReplaySubsets=out.scheduledInitializationReplays.filter(r=>r.status==="completed-projected-narrative-subset").length;
  out.summary.isolatedSubstationMapResets=out.probes.reduce((n,r)=>n+r.presentationProjections.filter(x=>x.kind==="map-selection"&&x.substationProjection===true).length,0);
  out.summary.isolatedSubstationEntitySelections=out.probes.reduce((n,r)=>n+r.presentationProjections.filter(x=>x.kind==="entity-selection"&&x.substationProjection===true).length,0);
  out.summary.isolatedSubstationEntries=out.probes.reduce((n,r)=>n+(r.substationTrace??[]).filter(x=>x.kind==="enter-substation").length,0);
  out.summary.isolatedSubstationRestores=out.probes.reduce((n,r)=>n+(r.substationTrace??[]).filter(x=>x.kind==="restore-secondary").length,0);
  out.summary.initializationGroupSoundWaitResumes=out.initializationGroupReplays.reduce((n,r)=>n+(r.soundWaitTrace?.length??0),0);
  out.summary.isolatedDungeonEntryCancellations=out.probes.reduce((n,r)=>n+r.presentationProjections.filter(x=>x.kind==="dungeon-entry-cancelled").length,0);
  out.summary.isolatedDungeonRequirementsRequests=out.probes.reduce((n,r)=>n+r.presentationProjections.filter(x=>x.kind==="dungeon-requirements-request").length,0);
  out.summary.isolatedRescueEventRequests=out.probes.reduce((n,r)=>n+r.presentationProjections.filter(x=>x.kind==="rescue-event-request").length,0);
  out.summary.isolatedDungeonRescueRequests=out.probes.reduce((n,r)=>n+r.presentationProjections.filter(x=>x.kind==="rescue-dungeon-request").length,0);
  out.summary.isolatedScheduledReplacements=out.probes.reduce((n,r)=>n+(r.scheduledTrace?.length??0),0);
  out.summary.isolatedServiceResumes=out.probes.reduce((n,r)=>n+(r.serviceTrace?.length??0),0);
  out.summary.initializationGroupParameterProjections=out.initializationGroupReplays.reduce((n,r)=>n+(r.parameterProjections?.length??0),0);
  out.summary.initializationGroupServiceResumes=out.initializationGroupReplays.reduce((n,r)=>n+(r.serviceTrace?.length??0),0);
  out.summary.initializationGroupPortraitPositions=out.initializationGroupReplays.reduce((n,r)=>n+(r.portraitPositionProjections?.length??0),0);
  out.summary.initializationGroupMotionResumes=out.initializationGroupReplays.reduce((n,r)=>n+(r.motionResumes?.length??0),0);
  out.summary.initializationGroupQuestPredicates=out.initializationGroupReplays.reduce((n,r)=>n+(r.questPredicates?.length??0),0);
  out.summary.initializationGroupBitPredicates=out.initializationGroupReplays.reduce((n,r)=>n+(r.bitPredicates?.length??0),0);
  out.summary.initializationGroupSoundProjections=out.initializationGroupReplays.reduce((n,r)=>n+(r.soundProjections?.length??0),0);
  out.summary.initializationGroupAttempts=out.initializationGroupReplays.length;
  out.summary.initializationGroupAdmissions=out.initializationGroupReplays.reduce((n,r)=>n+r.admissions.length,0);
  out.summary.initializationGroupDeliveries=out.initializationGroupReplays.reduce((n,r)=>n+r.deliveries.length,0);
  out.summary.completedInitializationGroups=out.initializationGroupReplays.filter(r=>r.status==="completed-projected-group").length;
  out.summary.rejectedInitializationGroups=out.initializationGroupReplays.filter(r=>r.status==="rejected-group-request").length;
  out.summary.initializationBindings=out.initializationBindings.length;
  out.summary.initializationReplayAttempts=out.initializationReplays.length;
  out.summary.initializationReplayAdmissions=out.initializationReplays.filter(r=>r.admitted).length;
  out.summary.initializationReplayDeliveries=out.initializationReplays.reduce((n,r)=>n+(r.deliveries?.length??0),0);
  out.summary.initializationFreshDirectionProjections=out.initializationReplays.reduce((n,r)=>n+(r.actorContextProjections??[]).filter(x=>x.directionSource==="hypothetical-fresh-native-placement").length,0);
  out.summary.initializationDeletions=out.initializationReplays.reduce((n,r)=>n+(r.deletions?.length??0),0);
  out.summary.initializationStarterPredicates=out.initializationReplays.reduce((n,r)=>n+(r.starterPredicates?.length??0),0);
  out.summary.initializationEffectProjections=out.initializationReplays.reduce((n,r)=>n+(r.effectProjections?.length??0),0);
  out.summary.initializationEffectResumes=out.initializationReplays.reduce((n,r)=>n+(r.effectResumes?.length??0),0);
  out.summary.initializationDirectionWaitProjections=out.initializationReplays.reduce((n,r)=>n+(r.directionWaitProjections?.length??0),0);
  out.summary.initializationConditionalSelections=out.initializationReplays.reduce((n,r)=>n+(r.messageTrace??[]).filter(x=>x.kind==="conditional-message-selection").length,0);
  out.summary.initializationStructuralMessages=out.initializationReplays.reduce((n,r)=>n+(r.messages??[]).filter(x=>x.status==="validated-five-language-structural-block").length,0);
  out.summary.completedInitializationSubsets=out.initializationReplays.filter(r=>r.admitted&&r.status==="completed-projected-subset").length;
  out.summary.registeredFunctions=registry.length;
  out.summary.rejectedFunctions=out.rejectedFunctions.length;
  out.status="offline-native-program-catalog";
  out.note="Isolated raw-ROM prefix probes only, not scene playback. Verified F2 markers, nonblocking audio intent projections and typed isolated state are enabled when supported. Missing initial values and presentation observations stop execution. Map selections are isolated projections; entry requests remain runtime boundaries. Entity selections and text-format requests are offline projections; Message progression requires explicit offline print/close observations; 39 also requires visual idle after notification. BGM story policy remains unresolved. No automatic actor spawning, audio playback or service acknowledgements; explicit service results omit external side effects. Optional individual and explicitly requested group initialization replays assume fresh allocation order and omit unselected entities; never certify complete scenes. Catalog entries remain structural candidates.";
  return out;
}
