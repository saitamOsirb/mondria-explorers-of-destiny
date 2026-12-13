import { solveGroundGetoutConstraints } from "./ground-story-simulation.mjs";

// Compose only verified tail jumps between GETOUT routines. Do not enter
// EVENT, station, map, service or dungeon execution. The full concatenated
// timeline is solved again: independent witnesses are not composable.
const MAX_DEPTH=16,MAX_EXPANSIONS_PER_ROOT=8192;
const accepted=status=>status==="local-constraint-witness"||status==="conditional-external-witness";
export function buildGroundGetoutChains(evidence,simulation,functions,variableTable){
  const handlers=new Map(evidence.handlers.map(h=>[h.functionId,h]));
  const audits=new Map(simulation.handlers.map(h=>[h.functionId,new Map(h.paths.map(p=>[p.pathIndex,p.constraintAudit]))]));
  const functionRows=new Map((functions.table?.rows??[]).map(r=>[r.id,r]));
  const scripts=new Map((functions.scripts??[]).map(s=>[s.scriptOffset,s]));
  const roots=[],destinations=new Map();
  const summary={storyGetoutChainRoots:0,storyGetoutChainNullRoots:0,
    storyGetoutChainLocalWitnesses:0,storyGetoutChainConditionalWitnesses:0,
    storyGetoutChainContradictory:0,storyGetoutChainIndeterminate:0,
    storyGetoutChainCycles:0,storyGetoutChainTruncatedRoots:0,
    storyGetoutChainExpandedPaths:0,storyGetoutChainMultiHandlerWitnesses:0,
    storyGetoutChainExternalFunctionWitnesses:0,storyGetoutChainDistinctExternalFunctions:0};
  for(const root of handlers.values()){
    const routes=[],rootResult={functionId:root.functionId,name:root.name,status:root.status,routes,expansions:0,truncated:false,active:false};
    roots.push(rootResult);
    if(root.status==="native-null-handler"){summary.storyGetoutChainNullRoots++;continue;}
    if(!root.trace){rootResult.status="unavailable-root";continue;}
    summary.storyGetoutChainRoots++;
    const stack=[{handler:root,segments:[],timeline:[],seen:new Set()}];
    function record(segments,terminal,audit,boundary,status=audit?.status??"indeterminate"){
      const route={segments,terminal,boundary,status,reason:audit?.reason??null,
        witness:accepted(status)?audit.witness:null,conflictingVariable:audit?.variable??null,
        conflictingSites:audit?.conflictingSites??[],active:false};
      routes.push(route);
      if(status==="local-constraint-witness")summary.storyGetoutChainLocalWitnesses++;
      else if(status==="conditional-external-witness")summary.storyGetoutChainConditionalWitnesses++;
      else if(status==="contradictory-local-constraints")summary.storyGetoutChainContradictory++;
      else summary.storyGetoutChainIndeterminate++;
      if(boundary.kind==="cycle-boundary")summary.storyGetoutChainCycles++;
      if(accepted(status)&&segments.length>1)summary.storyGetoutChainMultiHandlerWitnesses++;
      if(accepted(status)&&boundary.kind==="external-function-boundary"){
        summary.storyGetoutChainExternalFunctionWitnesses++;
        if(!destinations.has(boundary.functionId))destinations.set(boundary.functionId,{...boundary,witnessRoutes:0,rootIds:new Set()});
        const dest=destinations.get(boundary.functionId);dest.witnessRoutes++;dest.rootIds.add(root.functionId);
      }
    }
    while(stack.length&&!rootResult.truncated){
      const current=stack.pop(),h=current.handler;
      if(h.trace.truncated)rootResult.truncated=true;
      for(const [pathIndex,path] of h.trace.paths.entries()){
        if(rootResult.expansions>=MAX_EXPANSIONS_PER_ROOT){rootResult.truncated=true;break;}
        rootResult.expansions++;
        const terminal=path.terminal;
        const segments=[...current.segments,{functionId:h.functionId,name:h.name,pathIndex,
          scriptOffset:h.scriptOffset,terminalCommandOffset:terminal.commandOffset??null}];
        const timeline=[...current.timeline,...path.timeline];
        const audit=segments.length===1?audits.get(h.functionId)?.get(pathIndex):
          solveGroundGetoutConstraints({timeline,terminal},variableTable);
        if(!accepted(audit?.status)){
          record(segments,terminal,audit,{kind:"constraint-boundary"});continue;
        }
        if(terminal.kind!=="function-jump"){
          record(segments,terminal,audit,{kind:terminal.kind});continue;
        }
        const row=functionRows.get(terminal.functionIdRaw);
        if(terminal.resolution!=="verified-native-function-reference"||!row||
          row.scriptOffset==null||row.scriptOffset!==terminal.targetScriptOffset){
          record(segments,terminal,{reason:"unverified-tail-jump"},{kind:"unresolved-function-boundary"});continue;
        }
        const target=handlers.get(row.id);
        if(!target){
          const script=scripts.get(row.scriptOffset);
          const spanStatus=script?.status==="bounded"?"bounded":
            script?.spanCandidate?.status??script?.status??"unavailable-script";
          record(segments,terminal,audit,{kind:"external-function-boundary",functionId:row.id,
            name:row.name,scriptOffset:row.scriptOffset,spanStatus,execution:"not-evaluated"});continue;
        }
        if(!target.trace||target.scriptOffset!==row.scriptOffset){
          record(segments,terminal,{reason:"target-span-unavailable"},{kind:"unavailable-getout-boundary",functionId:target.functionId});continue;
        }
        const seen=new Set(current.seen);seen.add(h.functionId);
        if(seen.has(target.functionId)){
          record(segments,terminal,{reason:"repeated-handler-needs-loop-semantics"},{kind:"cycle-boundary",functionId:target.functionId});continue;
        }
        if(segments.length>=MAX_DEPTH){
          rootResult.truncated=true;
          record(segments,terminal,{reason:"chain-depth-limit"},{kind:"depth-boundary",functionId:target.functionId});continue;
        }
        // External service side effects are not modeled. A tail jump after
        // such a service can be projected only if it has no unmodeled
        // transition (03/0 may open an asynchronous friend-area selector).
        if(timeline.some(e=>e.kind==="external-result"&&e.resultKind==="friend-area-check"&&e.valueRaw===0)){
          record(segments,terminal,{reason:"friend-area-service-transition-not-modeled"},{kind:"external-service-boundary"});continue;
        }
        stack.push({handler:target,segments,timeline,seen});
      }
    }
    if(rootResult.truncated)summary.storyGetoutChainTruncatedRoots++;
    summary.storyGetoutChainExpandedPaths+=rootResult.expansions;
  }
  summary.storyGetoutChainDistinctExternalFunctions=destinations.size;
  return {status:"static-getout-chain-constraints",roots,
    destinations:[...destinations.values()].map(d=>({...d,rootIds:[...d.rootIds].sort((a,b)=>a-b)})),
    summary,limits:{maxDepth:MAX_DEPTH,maxExpansionsPerRoot:MAX_EXPANSIONS_PER_ROOT},
    note:"Roots are independently chosen, not proven entry points. A witness satisfies concatenated local reference conditions only. External functions are boundaries, never executed; no dungeon unlock, map activation, or persistence. Contradictions are prefix candidates discarded under the supported model, not globally impossible gameplay."};
}
