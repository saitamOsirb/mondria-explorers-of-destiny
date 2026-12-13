import { traceGroundGetoutPaths } from "./ground-story-getout.mjs";
import { solveGroundGetoutConstraints } from "./ground-story-simulation.mjs";

// Static bounded composition. E8 overwrites the single savedScript slot,
// E9 keeps it, and EE consumes it. Other boundaries are never auto-resumed.
export function composeGroundControlFlow(root,commandsById,variableTable,functionTable,stride,
  {maxSegments=12,maxStates=512,maxRoutes=256,maxCandidates=4096,traceCache=new Map(),scheduledContext=null,maxScheduledTransfers=1,referenceMainReset=false,referenceRescueJobs=false}={}){
  const rows=new Map((functionTable?.rows??[]).map(r=>[r.id,r]));
  const initial={functionId:root.functionId,path:root.path,saved:null,
    timeline:[...root.path.timeline],segments:[{functionId:root.functionId,
      entryOffset:commandsById.get(root.functionId)?.[0]?.offset??null,terminal:root.path.terminal}],
    transitions:[],seen:new Set()};
  const queue=[],routes=[],pruned=[];
  let head=0,states=0,candidates=0,truncated=false;
  const cutoffs={state:0,route:0,segment:0,candidate:0,localTrace:0};
  function enqueue(s){
    if(candidates>=maxCandidates){truncated=true;cutoffs.candidate++;return;}
    candidates++;
    const audit=solveGroundGetoutConstraints({timeline:s.timeline,terminal:s.path.terminal},variableTable,{referenceMainReset});
    // Only a proven contradiction in the modeled prefix permits pruning.
    // Missing effects and unknown terminals remain explorable candidates.
    if(audit.status==="contradictory-local-constraints"){
      pruned.push({functionId:s.functionId,entryOffset:s.segments.at(-1).entryOffset,
        commandOffset:s.path.terminal.commandOffset,segments:s.segments,transitions:s.transitions,
        variable:audit.variable,conflictingSites:audit.conflictingSites,reason:audit.reason,active:false});
      return;
    }
    if(queue.length>=maxStates){truncated=true;cutoffs.state++;return;}
    queue.push({...s,audit});
  }
  enqueue(initial);
  function finish(s,terminal=s.path.terminal){
    const audit=terminal===s.path.terminal?s.audit:solveGroundGetoutConstraints({timeline:s.timeline,terminal},variableTable,{referenceMainReset});
    routes.push({segments:s.segments,transitions:s.transitions,terminal,
      ...(scheduledContext?{contextAssumption:scheduledContext}:{}),
      savedContinuation:s.saved,audit,active:false});
  }
  while(head<queue.length){
    if(routes.length>=maxRoutes){truncated=true;cutoffs.route+=queue.length-head;break;}
    const s=queue[head++],t=s.path.terminal;
    states++;
    let destination=null,saved=s.saved,transition=null;
    if(t.kind==="function-call-boundary"||t.kind==="function-jump"){
      const call=t.kind==="function-call-boundary",row=rows.get(t.functionIdRaw);
      const target=commandsById.get(t.functionIdRaw);
      if(t.resolution!=="verified-native-function-reference"||!row||!target?.length||
        target[0].offset!==row.scriptOffset||row.scriptOffset!==t.targetScriptOffset){
        finish(s,{kind:"unresolved-composed-target",functionIdRaw:t.functionIdRaw,commandOffset:t.commandOffset});continue;
      }
      if(call){
        const source=commandsById.get(s.functionId);
        if(t.continuationOffset!==t.commandOffset+stride||!source?.some(c=>c.offset===t.continuationOffset)){
          finish(s,{kind:"unresolved-composed-continuation",commandOffset:t.commandOffset});continue;
        }
        saved={functionId:s.functionId,offset:t.continuationOffset};
      }
      destination={functionId:row.id,offset:row.scriptOffset};
      transition={kind:call?"call":"tail-transfer",fromFunctionId:s.functionId,commandOffset:t.commandOffset,
        toFunctionId:destination.functionId,toOffset:destination.offset,overwritesSavedContext:call&&s.saved!==null};
    }else if(t.kind==="scheduled-event-boundary"&&scheduledContext==="same-map-action-state-2-no-backup"&&
      s.transitions.filter(x=>x.kind==="scheduled-map-replacement").length<maxScheduledTransfers){
      // GroundMap_ExecuteEvent(id,FALSE) -> GetFunctionScript(NULL,...)
      // -> GroundScript_ExecutePP: replace the same action's scriptData.
      // The modeled context is explicit; other actors and backup scripts
      // require separate execution semantics. Global variables persist.
      const row=rows.get(t.functionIdRaw),target=commandsById.get(t.functionIdRaw);
      if(t.resolution!=="verified-native-function-reference"||!row||!target?.length||
        target[0].offset!==row.scriptOffset||row.scriptOffset!==t.targetScriptOffset){
        finish(s,{kind:"unresolved-scheduled-target",functionIdRaw:t.functionIdRaw,commandOffset:t.commandOffset});continue;
      }
      destination={functionId:row.id,offset:row.scriptOffset};
      saved=null;
      transition={kind:"scheduled-map-replacement",fromFunctionId:s.functionId,commandOffset:t.commandOffset,
        toFunctionId:destination.functionId,toOffset:destination.offset,
        discardedContinuation:s.saved,sourceContinuationOffset:t.continuationOffset??null,
        contextAssumption:scheduledContext,localContextReset:true};
    }else if(t.kind==="native-terminal"&&t.opcode===0xee&&s.saved){
      destination=s.saved;saved=null;
      transition={kind:"direct-return",fromFunctionId:s.functionId,commandOffset:t.commandOffset,
        toFunctionId:destination.functionId,toOffset:destination.offset};
    }else{
      finish(s);continue;
    }
    if(s.segments.length>=maxSegments){
      truncated=true;cutoffs.segment++;finish(s,{kind:"composition-segment-limit",commandOffset:t.commandOffset});continue;
    }
    const key=destination.functionId+":"+destination.offset+"|"+(saved?saved.functionId+":"+saved.offset:"none");
    if(s.seen.has(key)){
      finish(s,{kind:"composition-cycle-boundary",commandOffset:t.commandOffset});continue;
    }
    const commands=commandsById.get(destination.functionId);
    if(!commands?.some(c=>c.offset===destination.offset)){
      finish(s,{kind:"unresolved-composed-continuation",commandOffset:t.commandOffset});continue;
    }
    const traceKey=destination.functionId+":"+destination.offset+":"+referenceRescueJobs;
    if(!traceCache.has(traceKey))traceCache.set(traceKey,traceGroundGetoutPaths(commands,stride,variableTable,functionTable,
      {eventDispatch:true,startOffset:destination.offset,referenceRescueJobs}));
    const trace=traceCache.get(traceKey);
    if(trace.truncated){truncated=true;cutoffs.localTrace++;}
    if(!trace.paths.length){
      finish(s,{kind:"empty-composed-trace",commandOffset:t.commandOffset});continue;
    }
    const seen=new Set(s.seen).add(key);
    for(const path of trace.paths){
      enqueue({functionId:destination.functionId,path,saved,seen,
        timeline:[...s.timeline,...path.timeline],
        segments:[...s.segments,{functionId:destination.functionId,entryOffset:destination.offset,terminal:path.terminal}],
        transitions:[...s.transitions,transition]});
    }
  }
  return {sourceFunctionId:root.functionId,pathIndex:root.path.pathIndex??null,routes,pruned,states,candidates,cutoffs,truncated,active:false};
}

export function buildGroundComposedEvidence(roots,commandsById,variableTable,functionTable,stride,options={}){
  const traceCache=new Map(),compositions=roots.map(root=>composeGroundControlFlow(root,commandsById,
    variableTable,functionTable,stride,{...options,traceCache}));
  const routes=compositions.flatMap(c=>c.routes),terminalCounts={};
  for(const route of routes)terminalCounts[route.terminal.kind]=(terminalCounts[route.terminal.kind]??0)+1;
  return {status:options.scheduledContext?"offline-conditional-scheduled-flow":"offline-bounded-control-flow",active:false,compositions,terminalCounts,
    ...(options.scheduledContext?{contextAssumption:options.scheduledContext,maxScheduledTransfers:options.maxScheduledTransfers??1}:{}),
    referenceMainReset:options.referenceMainReset===true,
    referenceRescueJobs:options.referenceRescueJobs===true,
    summary:{roots:compositions.length,routes:routes.length,
      scheduledReplacements:routes.reduce((n,r)=>n+r.transitions.filter(t=>t.kind==="scheduled-map-replacement").length,0),
      discardedSavedContexts:routes.reduce((n,r)=>n+r.transitions.filter(t=>t.kind==="scheduled-map-replacement"&&t.discardedContinuation!==null).length,0),
      prunedContradictions:compositions.reduce((n,c)=>n+c.pruned.length,0),
      candidates:compositions.reduce((n,c)=>n+c.candidates,0),
      expandedStates:compositions.reduce((n,c)=>n+c.states,0),
      cutoffs:Object.fromEntries(["state","route","segment","candidate","localTrace"].map(k=>[k,compositions.reduce((n,c)=>n+c.cutoffs[k],0)])),
      routesWithDirectReturn:routes.filter(r=>r.transitions.some(t=>t.kind==="direct-return")).length,
      directReturns:routes.reduce((n,r)=>n+r.transitions.filter(t=>t.kind==="direct-return").length,0),
      overwrittenContexts:routes.reduce((n,r)=>n+r.transitions.filter(t=>t.overwritesSavedContext).length,0),
      compatible:routes.filter(r=>["local-constraint-witness","conditional-external-witness"].includes(r.audit.status)).length,
      contradictory:routes.filter(r=>r.audit.status==="contradictory-local-constraints").length,
      indeterminate:routes.filter(r=>r.audit.status==="indeterminate").length,
      truncatedRoots:compositions.filter(c=>c.truncated).length},
    note:"Breadth-first bounded composition; proven contradictory prefixes are reported separately. Scheduled replacement requires an explicit same-map-action context; further scheduled transfers stop at the configured horizon. No global reachability or gameplay activation."};
}
