import { traceGroundGetoutPaths } from "./ground-story-getout.mjs";
import { solveGroundGetoutConstraints } from "./ground-story-simulation.mjs";
import { buildGroundComposedEvidence } from "./ground-story-control-flow.mjs";

// Audit the first boundary of the scenario dispatcher. CALL and EXECUTE_MAP
// are explicit stopping points, not completed events. Join the full GETOUT
// timeline, never just a previously selected synthetic witness.
const accepted=s=>s==="local-constraint-witness"||s==="conditional-external-witness";
const MAX_JOINS=20000;
export function buildGroundEventDivideEvidence(functions,variableTable,stride,getoutEvidence,chains){
  const row=functions.table?.rows?.find(r=>r.name==="EVENT_DIVIDE");
  const script=functions.scripts?.find(s=>s.scriptOffset===row?.scriptOffset);
  const span=script?.spanCandidate;
  const summary={storyEventDivideRecovered:0,storyEventDivideLocalPaths:0,storyEventDivideCompatiblePaths:0,
    storyEventDivideUpstreamRoutes:0,storyEventDivideJoinedCandidates:0,storyEventDivideJoinedWitnesses:0,
    storyEventDivideJoinedConditional:0,storyEventDivideJoinedContradictions:0,storyEventDivideJoinedIndeterminate:0};
  const result={status:"unavailable-event-divide",functionId:row?.id??null,spanStatus:span?.status??null,
    localPaths:[],joins:[],destinations:[],truncated:false,summary,active:false};
  // Only the exact reference fingerprint authorizes the EC script endpoint.
  if(!row||span?.recovery!=="reference-event-divide-fingerprint"||span.status!=="structural-span-candidate")return result;
  const trace=traceGroundGetoutPaths(span.commands,stride,variableTable,functions.table,{eventDispatch:true});
  result.status="static-event-divide-boundaries";summary.storyEventDivideRecovered=1;
  result.truncated=trace.truncated;
  result.localPaths=trace.paths.map((path,pathIndex)=>({pathIndex,terminal:path.terminal,
    timeline:path.timeline,audit:solveGroundGetoutConstraints(path,variableTable),active:false}));
  summary.storyEventDivideLocalPaths=result.localPaths.length;
  summary.storyEventDivideCompatiblePaths=result.localPaths.filter(p=>accepted(p.audit.status)).length;
  const handlers=new Map(getoutEvidence.handlers.map(h=>[h.functionId,h]));
  const destinations=new Map();
  outer:for(const root of chains.roots)for(const [routeIndex,route] of root.routes.entries()){
    if(!accepted(route.status)||route.boundary.kind!=="external-function-boundary"||
      route.boundary.functionId!==row.id||route.boundary.scriptOffset!==row.scriptOffset)continue;
    summary.storyEventDivideUpstreamRoutes++;
    const segments=route.segments.map(s=>handlers.get(s.functionId)?.trace?.paths?.[s.pathIndex]);
    if(segments.some(s=>!s)){summary.storyEventDivideJoinedIndeterminate++;continue;}
    const prefix=segments.flatMap(s=>s.timeline);
    for(const local of result.localPaths){
      if(summary.storyEventDivideJoinedCandidates>=MAX_JOINS){result.truncated=true;break outer;}
      summary.storyEventDivideJoinedCandidates++;
      const audit=solveGroundGetoutConstraints({timeline:[...prefix,...local.timeline],terminal:local.terminal},variableTable);
      if(audit.status==="contradictory-local-constraints"){summary.storyEventDivideJoinedContradictions++;continue;}
      if(!accepted(audit.status)){summary.storyEventDivideJoinedIndeterminate++;continue;}
      summary.storyEventDivideJoinedWitnesses++;
      if(audit.status==="conditional-external-witness")summary.storyEventDivideJoinedConditional++;
      const terminal=local.terminal,key=terminal.kind+":"+(terminal.functionIdRaw??terminal.variable?.idRaw??terminal.commandOffset);
      if(!destinations.has(key))destinations.set(key,{terminal,witnessRoutes:0,active:false});
      destinations.get(key).witnessRoutes++;
      result.joins.push({rootFunctionId:root.functionId,routeIndex,dispatcherPathIndex:local.pathIndex,
        terminal,status:audit.status,witness:audit.witness,active:false});
    }
  }
  // Reuse the existing reference-subset tracer for auxiliary and chapter
  // entry points. Calls remain boundaries; no assumed return or service effects.
  const spans=new Map((functions.scripts??[]).map(s=>[s.scriptOffset,s.spanCandidate]));
  const routines=[];
  const commandsById=new Map([[row.id,span.commands]]);
  const terminalCounts={},unsupportedOpcodes={};
  for(const row of functions.table.rows){
    if(!(row.id>=103&&row.id<=112&&row.name.startsWith("EVENT_"))&&
      !/^EVENT_(?:M[0-9]{2}|S[0-9]{2}|R[0-9]{2})/.test(row.name))continue;
    const span=spans.get(row.scriptOffset);
    if(span?.status!=="structural-span-candidate"){
      routines.push({functionId:row.id,name:row.name,status:"unavailable-span",paths:[],active:false});continue;
    }
    const commands=span.commands.map((c,i)=>i===0&&c.op===0xf2&&(
      span.recovery==="native-auxiliary-text-boundary"&&[104,105,106].includes(row.id)||
      stride===24&&row.id===335&&row.name==="EVENT_S08E01A_L008"&&
      span.recovery==="native-chapter-probe-layout"&&span.commands.length===45&&
      c.argByte===0&&c.argShort===67&&c.arg1===0&&c.arg2===0&&
      c.pointerWords?.[0]-0x08000000===c.offset+45*stride&&
      span.boundary?.offset===c.offset+45*stride
    )?
      {...c,referenceDebugMarker:true}:c);
    commandsById.set(row.id,commands);
    const trace=traceGroundGetoutPaths(commands,stride,variableTable,functions.table,{eventDispatch:true});
    const paths=trace.paths.map((path,pathIndex)=>{
      const t=path.terminal;
      terminalCounts[t.kind]=(terminalCounts[t.kind]??0)+1;
      if(t.kind==="unsupported-opcode")unsupportedOpcodes[t.opcode]=(unsupportedOpcodes[t.opcode]??0)+1;
      return {pathIndex,terminal:t,timeline:path.timeline,audit:solveGroundGetoutConstraints(path,variableTable),active:false};
    });
    routines.push({functionId:row.id,name:row.name,status:"local-semantic-candidates",truncated:trace.truncated,paths,active:false});
  }
  const paths=routines.flatMap(r=>r.paths);
  result.semanticAudit={status:"offline-local-subset",active:false,routines,terminalCounts,unsupportedOpcodes,
    summary:{routines:routines.length,analyzed:routines.filter(r=>r.status==="local-semantic-candidates").length,
      paths:paths.length,compatible:paths.filter(p=>accepted(p.audit.status)).length,
      contradictory:paths.filter(p=>p.audit.status==="contradictory-local-constraints").length,
      indeterminate:paths.filter(p=>p.audit.status==="indeterminate").length,
      truncated:routines.filter(r=>r.truncated).length},
    note:"Local reference-subset analysis only. Calls, map requests and unsupported effects stop analysis; compatible paths are not globally reachable events."};
  // Static control-flow linkage only: native E8 saves one script context,
  // E9 transfers control without saving a new context. No assumed return.
  const nativeRows=new Map(functions.table.rows.map(r=>[r.id,r]));
  const links=[];
  for(const routine of [{functionId:row.id,name:row.name,paths:result.localPaths},...routines]){
    const owner=nativeRows.get(routine.functionId),source=spans.get(owner?.scriptOffset);
    for(const p of routine.paths){
      const t=p.terminal;
      if(!["function-call-boundary","function-jump"].includes(t.kind))continue;
      const target=nativeRows.get(t.functionIdRaw),targetSpan=spans.get(target?.scriptOffset);
      const targetVerified=target?.scriptOffset!=null&&target.scriptOffset===t.targetScriptOffset&&
        targetSpan?.status==="structural-span-candidate"&&targetSpan.commands?.[0]?.offset===target.scriptOffset;
      const call=t.kind==="function-call-boundary";
      const continuationVerified=call&&t.continuationOffset===t.commandOffset+stride&&
        source?.commands?.some(c=>c.offset===t.continuationOffset)===true;
      links.push({sourceFunctionId:routine.functionId,sourceName:routine.name,pathIndex:p.pathIndex,
        commandOffset:t.commandOffset,kind:call?"call":"tail-transfer",targetFunctionId:t.functionIdRaw,
        targetName:target?.name??null,targetOffset:t.targetScriptOffset??null,targetVerified,
        continuationOffset:call?t.continuationOffset:null,continuationVerified,
        status:targetVerified&&(!call||continuationVerified)?"verified-static-link":"unresolved-static-link",
        sourceAudit:p.audit.status,active:false});
    }
  }
  result.semanticAudit.controlFlow={status:"offline-static-linkage",active:false,links,
    summary:{links:links.length,calls:links.filter(l=>l.kind==="call").length,
      tailTransfers:links.filter(l=>l.kind==="tail-transfer").length,
      verified:links.filter(l=>l.status==="verified-static-link").length,
      unresolved:links.filter(l=>l.status==="unresolved-static-link").length},
    note:"Links identify native targets and saved continuation sites; no return or service effects are assumed."};
  for(const id of [59,61]){
    const target=nativeRows.get(id),targetSpan=spans.get(target?.scriptOffset);
    if(targetSpan?.status==="structural-span-candidate"&&targetSpan.recovery==="native-dismissal-reference-layout"){
      commandsById.set(id,targetSpan.commands.map((c,i)=>i===0&&c.op===0xf2?{...c,referenceDebugMarker:true}:c));
    }
  }
  const roots=[{functionId:row.id,paths:result.localPaths},...routines].flatMap(r=>
    r.paths.filter(p=>["function-call-boundary","function-jump"].includes(p.terminal.kind))
      .map(path=>({functionId:r.functionId,path})));
  result.semanticAudit.composedFlow=buildGroundComposedEvidence(roots,commandsById,variableTable,functions.table,stride);
  // Separate conditional audit, starting at local scheduled-event candidates.
  // Do not reinterpret previously certified composed routes as map actions.
  const scheduledRoots=[{functionId:row.id,paths:result.localPaths},...routines].flatMap(r=>
    r.paths.filter(p=>p.terminal.kind==="scheduled-event-boundary")
      .map(path=>({functionId:r.functionId,path})));
  result.semanticAudit.scheduledFlow=buildGroundComposedEvidence(scheduledRoots,commandsById,variableTable,functions.table,stride,{
    scheduledContext:"same-map-action-state-2-no-backup",maxScheduledTransfers:1,
    referenceMainReset:true,
    maxSegments:12,maxStates:256,maxRoutes:128,maxCandidates:2048
  });
  // Independent reference-only AF projection; retain the certified scheduled baseline.
  result.semanticAudit.rescueJobFlow=buildGroundComposedEvidence(scheduledRoots,commandsById,variableTable,functions.table,stride,{
    scheduledContext:"same-map-action-state-2-no-backup",maxScheduledTransfers:1,
    referenceMainReset:true,referenceRescueJobs:true,
    maxSegments:12,maxStates:256,maxRoutes:128,maxCandidates:2048
  });
  result.destinations=[...destinations.values()];
  return result;
}
