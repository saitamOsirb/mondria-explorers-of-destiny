// Offline, reference-semantics-only simulation of local GETOUT timelines.
// pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8:
// event_flag.c GetScriptVarValue, ScriptVarScenarioBefore/Equal/After,
// ScenarioCalc. This is not the game interpreter or persisted player state.
import { projectRescueJobWrites } from "./ground-rescue-job.mjs";
const TRACK=/^SCENARIO_(SELECT|MAIN|SUB[1-9])$/;
const LIMIT=512;
const RANGES={1:[0,1],2:[0,255],3:[-128,127],4:[0,65535],5:[-32768,32767],6:[-2147483648,2147483647]};
export const inRange=(value,type)=>Number.isInteger(value)&&RANGES[type]&&value>=RANGES[type][0]&&value<=RANGES[type][1];
export const isTrack=row=>row&&TRACK.test(row.name)&&row.type===2&&row.arrayLength===2;
function verifiedRow(event,byId){
  const row=byId.get(event.variable?.idRaw);
  return row&&row.name===event.variable.name?row:null;
}
export function scenarioCompare(pair,event){
  const [chapter,phase]=pair,a=event.arg1,b=event.arg2;
  if(event.comparison==="scenario-equal")return chapter===a&&(b<0||phase===b);
  if(chapter===58)return false; // native debug chapter suppresses ordered comparisons
  if(event.comparison==="scenario-before")return chapter<a||(b>=0&&chapter===a&&phase<b);
  if(event.comparison==="scenario-after")return chapter>a||(b>=0&&chapter===a&&phase>b);
  return null;
}
export function simulateGroundGetoutPath(path,initial,variableTable,externalResults={}, {referenceMainReset=false}={}){
  const byId=new Map((variableTable?.rows??[]).map(r=>[r.id,r]));
  const state=new Map(),writes=[];
  const byName=new Map([...byId.values()].map(r=>[r.name,r]));
  for(const row of byId.values()){
    if(!Object.hasOwn(initial,row.name))continue;
    const value=initial[row.name];
    if(isTrack(row)?Array.isArray(value)&&value.length===2&&value.every(v=>inRange(v,row.type)):
      row.arrayLength===1&&inRange(value,row.type))state.set(row.name,Array.isArray(value)?[...value]:value);
  }
  const result=(status,reason=null,event=null)=>({status,reason,commandOffset:event?.commandOffset??null,
    projectedState:Object.fromEntries(state),writes,terminal:path.terminal,active:false,
    semantics:"reference-local-subset-only"});
  for(const event of path.timeline??[]){
    if(event.kind==="local-jump")continue;
    if(event.kind==="external-result"){
      if(!Object.hasOwn(externalResults,event.inputKey))return result("indeterminate","missing-external-result",event);
      const value=externalResults[event.inputKey];
      const allowed=event.resultKind==="friend-area-check"?[-1,0]:
        event.resultKind==="dungeon-job-count-positive"?[0,1]:[];
      if(!allowed.includes(value))return result("indeterminate","invalid-external-result",event);
      if(value!==event.valueRaw)return result("mismatch","external-result-not-satisfied",event);
      // No service side effects are applied (03 may request a transition).
      continue;
    }
    if(event.kind==="rescue-job-write"){
      const p=projectRescueJobWrites(variableTable,event.rescueDungeonIdRaw,event.value);
      if(!p)return result("indeterminate","unverified-rescue-job-effect",event);
      // Native order: clear order, select dungeon, then update job flag.
      const writeArray=w=>{
        state.delete(w.variable);
        writes.push({commandOffset:event.commandOffset,...w,verification:"reference-rescue-job"});
      };
      if(p.selection){
        writeArray(p.arrayWrites[0]);
        state.set(p.selection.variable.name,p.selection.valueRaw);
        writes.push({commandOffset:event.commandOffset,variable:p.selection.variable.name,
          value:p.selection.valueRaw,verification:"reference-rescue-job"});
      }
      writeArray(p.arrayWrites.at(-1));
      continue;
    }
    if(event.kind==="training-conquered-write"){
      const row=byName.get("TRAINING_CONQUEST_LIST"),index=event.mazeIndexRaw;
      if(row?.type!==1||!Number.isInteger(index)||index<0||index>=row.arrayLength||typeof event.value!=="boolean")
        return result("indeterminate","unmodeled-training-conquest",event);
      state.delete(row.name);
      writes.push({commandOffset:event.commandOffset,variable:row.name,arrayIndex:index,value:Number(event.value),verification:"reference-training-conquest"});
      continue;
    }
    if(event.kind==="rescue-conquered-write"){
      // Reference non-story rescue IDs 31..45 have no story cutscene flag
      // side effects in SetRescueScenarioConquered. Keep sparse writes only.
      const id=event.rescueDungeonIdRaw,conquest=byName.get("RESCUE_SCENARIO_CONQUEST_LIST"),
        jobs=byName.get("RESCUE_SCENARIO_JOB_LIST");
      if(!Number.isInteger(id)||id<31||id>45||typeof event.value!=="boolean"||
        conquest?.type!==1||id>=conquest.arrayLength||jobs?.type!==1||id>=jobs.arrayLength)
        return result("indeterminate","unmodeled-rescue-side-effect",event);
      if(event.value){
        state.delete(jobs.name);
        writes.push({commandOffset:event.commandOffset,variable:jobs.name,arrayIndex:id,value:0,
          verification:"reference-nonstory-rescue-id-only"});
      }
      state.delete(conquest.name);
      writes.push({commandOffset:event.commandOffset,variable:conquest.name,arrayIndex:id,value:Number(event.value),
        verification:"reference-nonstory-rescue-id-only"});
      continue;
    }
    if(event.kind==="warp-list-clear"){
      const row=verifiedRow(event,byId);
      if(row?.name!=="WARP_LIST"||row.type!==1||row.arrayLength!==16)
        return result("indeterminate","unverified-warp-list-clear",event);
      const value=Array(16).fill(0);
      state.set(row.name,value);
      writes.push({commandOffset:event.commandOffset,variable:row.name,value,verification:"reference-array-clear"});
      continue;
    }
    const row=verifiedRow(event,byId);
    if(!row)return result("indeterminate","unverified-variable",event);
    const prior=state.get(row.name);
    if(event.kind==="scenario-write"){
      if(!isTrack(row)||!inRange(event.chapter,row.type)||!inRange(event.phase,row.type))
        return result("indeterminate","unsupported-scenario-write",event);
      const changed=prior===undefined||prior[0]!==event.chapter||prior[1]!==event.phase;
      state.set(row.name,[event.chapter,event.phase]);
      // Do not assume every regional ScenarioCalc side effect is identical.
      // Invalidate CLEAR_COUNT rather than accidentally reading stale state.
      if(row.name==="SCENARIO_MAIN"&&changed){
        const clear=byName.get("CLEAR_COUNT");
        if(referenceMainReset&&prior!==undefined&&clear?.type===2&&clear.arrayLength===1){
          state.set("CLEAR_COUNT",0);
          writes.push({commandOffset:event.commandOffset,variable:"CLEAR_COUNT",value:0,
            verification:"reference-main-scenario-change"});
        }else state.delete("CLEAR_COUNT");
      }
      writes.push({commandOffset:event.commandOffset,variable:row.name,value:[event.chapter,event.phase],
        additionalNativeEffects:"not-modeled"});
      continue;
    }
    if(event.kind==="variable-update"){
      if(event.operationRaw!==0||row.arrayLength!==1||!inRange(event.valueRaw,row.type))
        return result("indeterminate","unsupported-variable-operation",event);
      state.set(row.name,event.valueRaw);
      writes.push({commandOffset:event.commandOffset,variable:row.name,value:event.valueRaw});
      continue;
    }
    if(prior===undefined)return result("indeterminate","missing-explicit-variable",event);
    let actual=null;
    if(event.kind==="dispatch-equality"){
      const index=event.component??0;
      const compare=value=>event.comparison==="less-or-equal"?value<=event.valueRaw:
        event.comparison==="greater-or-equal"?value>=event.valueRaw:
        event.comparison==null||event.comparison==="equal"?value===event.valueRaw:null;
      if(Array.isArray(prior)){
        if(index!==0&&index!==1)return result("indeterminate","invalid-component",event);
        actual=compare(prior[index]);
      }else if(event.component==null)actual=compare(prior);
    }else if(event.kind==="condition"){
      if(event.comparison==="variable-equality")actual=(Array.isArray(prior)?prior[0]:prior)===event.arg1;
      else if(Array.isArray(prior))actual=scenarioCompare(prior,event);
    }
    if(actual===null||typeof event.taken!=="boolean")return result("indeterminate","unsupported-condition",event);
    if(actual!==event.taken)return result("mismatch","condition-not-satisfied",event);
  }
  const terminal=path.terminal;
  if(terminal?.kind==="function-jump"&&terminal.resolution==="verified-native-function-reference"||
    terminal?.kind==="native-terminal"||terminal?.kind==="ground-request-boundary"||
    terminal?.kind==="function-call-boundary"&&terminal.resolution==="verified-native-function-reference"||
    terminal?.kind==="map-execution-boundary"&&terminal.resolution==="verified-native-variable-reference"||
    terminal?.kind==="dungeon-request-boundary"&&terminal.dungeonSource==="literal")
    return result("matched-local-path");
  return result("indeterminate","unsupported-or-unresolved-terminal");
}
// Candidate witnesses are bounded samples, not an exhaustive proof. Build
// domains from the observed operands, including neighboring values; never
// claim infeasibility if no witness is found.
function sampleDomains(path,variableTable){
  const byId=new Map((variableTable?.rows??[]).map(r=>[r.id,r])),domains=new Map();
  for(const e of path.timeline??[]){
    if(e.kind!=="condition"&&e.kind!=="dispatch-equality")continue;
    const row=verifiedRow(e,byId);
    if(!row)continue;
    if(!domains.has(row.name))domains.set(row.name,{row,first:new Set(),second:new Set()});
    const d=domains.get(row.name);
    const operand=e.kind==="dispatch-equality"?e.valueRaw:e.arg1;
    const target=e.kind==="dispatch-equality"&&e.component===1?d.second:d.first;
    for(const n of [operand,operand-1,operand+1])if(inRange(n,row.type))target.add(n);
    if(e.kind==="condition"&&e.comparison!=="variable-equality"&&isTrack(row)&&e.arg2>=0)
      for(const n of [e.arg2,e.arg2-1,e.arg2+1])if(inRange(n,row.type))d.second.add(n);
  }
  return [...domains.values()].map(d=>{
    for(const n of [0,1])if(inRange(n,d.row.type))d.first.add(n);
    if(d.row.name==="START_MODE")for(const n of [9,10,12])if(inRange(n,d.row.type))d.first.add(n);
    if(isTrack(d.row)){
      d.first.add(58);d.second.add(0);d.second.add(1);
      return [d.row.name,[...d.first].flatMap(a=>[...d.second].map(b=>[a,b]))];
    }
    return [d.row.name,[...d.first]];
  });
}
export function findGroundGetoutWitness(path,variableTable,limit=LIMIT){
  const domains=sampleDomains(path,variableTable);
  const total=domains.reduce((n,[,values])=>Math.min(Number.MAX_SAFE_INTEGER,n*values.length),1);
  let attempts=0,indeterminate=0,witness=null;
  function search(i,state){
    if(witness||attempts>=limit)return;
    if(i===domains.length){
      attempts++;
      const result=simulateGroundGetoutPath(path,state,variableTable);
      if(result.status==="matched-local-path")witness={initialState:state,projection:result};
      else if(result.status==="indeterminate")indeterminate++;
      return;
    }
    const [name,values]=domains[i];
    for(const value of values){
      if(witness||attempts>=limit)break;
      search(i+1,{...state,[name]:value});
    }
  }
  search(0,{});
  return {status:witness?"sample-witness-found":indeterminate?"indeterminate":"no-sample-witness",
    attempts,indeterminateAttempts:indeterminate,sampleDomainSize:total,sampleLimit:limit,
    sampleExhausted:attempts===total,witness,active:false};
}
// Exact representative partitions for the supported local comparisons:
// each interval between literal thresholds has the same truth value for
// every supported guard. Scenario chapter/phase are independent axes;
// writes are constants. This does NOT establish global game reachability.
function partitionValues(type,thresholds){
  const range=RANGES[type];
  if(!range)return [];
  const values=new Set([range[0]]);
  for(const n of thresholds){
    if(inRange(n,type))values.add(n);
    if(inRange(n+1,type))values.add(n+1);
  }
  return [...values].sort((a,b)=>a-b);
}
export function solveGroundGetoutConstraints(path,variableTable,{referenceMainReset=false}={}){
  const byId=new Map((variableTable?.rows??[]).map(r=>[r.id,r]));
  const groups=new Map(),externalResults={},externalRequirements=[];
  const initialState={},domains=[];
  let evaluations=0;
  const finish=(status,reason=null,extra={})=>({status,reason,evaluations,domains,
    externalRequirements,...extra,active:false,semantics:"reference-local-constraint-subset"});
  const timeline=path.timeline??[];
  // Cross-variable side effects are deliberately outside the independent
  // solver. Do not prove a contradiction by assuming they cannot occur.
  const coupled=timeline.some(e=>e.kind==="scenario-write"&&e.variable?.name==="SCENARIO_MAIN")&&
    timeline.some(e=>e.variable?.name==="CLEAR_COUNT");
  if(coupled&&!referenceMainReset)return finish("indeterminate","cross-variable-clear-count-effect");
  // The independent solver does not support arbitrary reads of bit arrays.
  if(timeline.some(e=>e.kind==="warp-list-clear")&&timeline.some(e=>e.variable?.name==="WARP_LIST"&&e.kind!=="warp-list-clear"))
    return finish("indeterminate","unsupported-warp-list-access");
  for(let e of timeline){
    if(e.kind==="rescue-job-write"){
      const p=projectRescueJobWrites(variableTable,e.rescueDungeonIdRaw,e.value);
      if(!p)return finish("indeterminate","unverified-rescue-job-effect");
      // Include the scalar assignment in its ordered variable constraints.
      // Sparse array writes are independently verified; array reads remain unsupported.
      if(!p.selection)continue;
      e={...e,kind:"variable-update",variable:p.selection.variable,operationRaw:0,valueRaw:p.selection.valueRaw};
    }
    if(e.kind==="warp-list-clear"){
      const row=verifiedRow(e,byId);
      if(row?.name!=="WARP_LIST"||row.type!==1||row.arrayLength!==16)
        return finish("indeterminate","unverified-warp-list-clear");
      continue;
    }
    if(e.kind==="local-jump"||e.kind==="training-conquered-write"||e.kind==="rescue-conquered-write")continue;
    if(e.kind==="external-result"){
      const allowed=e.resultKind==="friend-area-check"?[-1,0]:
        e.resultKind==="dungeon-job-count-positive"?[0,1]:[];
      if(typeof e.inputKey!=="string"||!allowed.includes(e.valueRaw))
        return finish("indeterminate","unsupported-external-result");
      if(Object.hasOwn(externalResults,e.inputKey)&&externalResults[e.inputKey]!==e.valueRaw)
        return finish("indeterminate","conflicting-external-input");
      externalResults[e.inputKey]=e.valueRaw;
      externalRequirements.push({inputKey:e.inputKey,resultKind:e.resultKind,valueRaw:e.valueRaw,commandOffset:e.commandOffset});
      continue;
    }
    const row=verifiedRow(e,byId),track=isTrack(row);
    if(!row||!RANGES[row.type]||!track&&row.arrayLength!==1)
      return finish("indeterminate","unsupported-variable-domain");
    if(!groups.has(row.name))groups.set(row.name,{row,events:[],first:[],second:[]});
    const group=groups.get(row.name);group.events.push(e);
    if(e.kind==="scenario-write"){
      if(!track||!inRange(e.chapter,row.type)||!inRange(e.phase,row.type))
        return finish("indeterminate","unsupported-scenario-write");
      // Include constant assignments: useful for explicit pre-state witnesses.
      group.first.push(e.chapter);group.second.push(e.phase);
    }else if(e.kind==="variable-update"){
      if(e.operationRaw!==0||track||!inRange(e.valueRaw,row.type))
        return finish("indeterminate","unsupported-variable-operation");
      group.first.push(e.valueRaw);
    }else if(e.kind==="dispatch-equality"){
      if(typeof e.taken!=="boolean"||!Number.isInteger(e.valueRaw)||
        ![undefined,null,"equal","less-or-equal","greater-or-equal"].includes(e.comparison)||
        (track?![null,undefined,0,1].includes(e.component):e.component!=null))
        return finish("indeterminate","unsupported-dispatch");
      (e.component===1?group.second:group.first).push(e.valueRaw);
    }else if(e.kind==="condition"){
      if(typeof e.taken!=="boolean"||!Number.isInteger(e.arg1))
        return finish("indeterminate","unsupported-condition");
      group.first.push(e.arg1);
      if(e.comparison!=="variable-equality"){
        if(!track||!["scenario-before","scenario-equal","scenario-after"].includes(e.comparison)||!Number.isInteger(e.arg2))
          return finish("indeterminate","unsupported-scenario-comparison");
        if(e.arg2>=0)group.second.push(e.arg2);
      }
    }else return finish("indeterminate","unsupported-timeline-event");
  }
  // Sparse rescue/training writes are not scalar state. Validate their
  // semantics before declaring a contradiction in another part of a path.
  const sparse=timeline.filter(e=>e.kind==="training-conquered-write"||e.kind==="rescue-conquered-write");
  if(simulateGroundGetoutPath({timeline:sparse,terminal:{kind:"native-terminal"}},{},variableTable).status!=="matched-local-path")
    return finish("indeterminate","unmodeled-sparse-effect");
  if(coupled){
    const main=groups.get("SCENARIO_MAIN"),clear=groups.get("CLEAR_COUNT");
    if(!isTrack(main?.row)||clear?.row?.type!==2||clear.row.arrayLength!==1)
      return finish("indeterminate","unverified-main-reset-domain");
    const first=partitionValues(main.row.type,[...main.first,58]);
    const second=partitionValues(main.row.type,main.second);
    const counts=partitionValues(clear.row.type,clear.first);
    const domain={variable:"SCENARIO_MAIN+CLEAR_COUNT",representatives:first.length*second.length*counts.length,
      firstAxis:first,secondAxis:second,clearCountAxis:counts,checked:0};
    domains.push(domain);
    const local={timeline:timeline.filter(e=>["SCENARIO_MAIN","CLEAR_COUNT"].includes(e.variable?.name)),
      terminal:{kind:"native-terminal"}};
    let found=false,unknown=false;
    search:for(const a of first)for(const b of second)for(const count of counts){
      if(domain.checked>=65536)return finish("indeterminate","coupled-domain-budget");
      evaluations++;domain.checked++;
      const initial={SCENARIO_MAIN:[a,b],CLEAR_COUNT:count};
      const r=simulateGroundGetoutPath(local,initial,variableTable,{}, {referenceMainReset:true});
      if(r.status==="matched-local-path"){Object.assign(initialState,initial);found=true;break search;}
      if(r.status==="indeterminate")unknown=true;
    }
    if(!found)return finish(unknown?"indeterminate":"contradictory-local-constraints",
      unknown?"indeterminate-coupled-projection":"no-representative-satisfies-coupled-variables",
      {variable:domain.variable,conflictingSites:local.timeline.map(e=>e.commandOffset)});
  }
  for(const [name,group] of groups){
    if(coupled&&["SCENARIO_MAIN","CLEAR_COUNT"].includes(name))continue;
    const track=isTrack(group.row);
    const first=partitionValues(group.row.type,track?[...group.first,58]:group.first);
    const second=track?partitionValues(group.row.type,group.second):[];
    const candidates=track?first.flatMap(a=>second.map(b=>[a,b])):first;
    const domain={variable:name,representatives:candidates.length,firstAxis:first,secondAxis:second,checked:0};
    domains.push(domain);
    let found=false,unknown=false;
    const local={timeline:group.events,terminal:{kind:"native-terminal"}};
    for(const candidate of candidates){
      evaluations++;domain.checked++;
      const r=simulateGroundGetoutPath(local,{[name]:candidate},variableTable);
      if(r.status==="matched-local-path"){initialState[name]=candidate;found=true;break;}
      if(r.status==="indeterminate")unknown=true;
    }
    if(!found)return finish(unknown?"indeterminate":"contradictory-local-constraints",
      unknown?"indeterminate-variable-projection":"no-representative-satisfies-variable",
      {variable:name,conflictingSites:group.events.map(e=>e.commandOffset)});
  }
  const projection=simulateGroundGetoutPath(path,initialState,variableTable,externalResults,{referenceMainReset});
  if(projection.status!=="matched-local-path")
    return finish("indeterminate",projection.reason,{projection});
  return finish(externalRequirements.length?"conditional-external-witness":"local-constraint-witness",null,
    {witness:{initialState,externalResults,projection}});
}

export function buildGroundGetoutSimulation(getoutEvidence,variableTable){
  const unsupported=new Map();
  const handlers=getoutEvidence.handlers.map(h=>{
    const paths=(h.trace?.paths??[]).map((path,pathIndex)=>{
      if(path.terminal.kind==="unsupported-opcode"){
        const op=path.terminal.opcode;
        if(!unsupported.has(op))unsupported.set(op,{opcode:op,sites:new Map(),pathCount:0});
        const group=unsupported.get(op);
        group.pathCount++;
        group.sites.set(h.functionId+":"+path.terminal.commandOffset,{functionId:h.functionId,name:h.name,commandOffset:path.terminal.commandOffset});
      }
      const sample=findGroundGetoutWitness(path,variableTable);
      return {pathIndex,terminal:path.terminal,externalRequirements:path.timeline.filter(e=>e.kind==="external-result"),...sample,
        constraintAudit:solveGroundGetoutConstraints(path,variableTable)};
    });
    return {functionId:h.functionId,name:h.name,status:h.status,paths,active:false};
  });
  const all=handlers.flatMap(h=>h.paths);
  return {status:"offline-reference-simulation",handlers,
    unsupportedOpcodes:[...unsupported.values()].map(g=>({opcode:g.opcode,pathCount:g.pathCount,sites:[...g.sites.values()]})),
    summary:{storyGetoutSamplePaths:all.length,
      storyGetoutSampleWitnesses:all.filter(p=>p.status==="sample-witness-found").length,
      storyGetoutSampleIndeterminate:all.filter(p=>p.status==="indeterminate").length,
      storyGetoutSampleWithoutWitness:all.filter(p=>p.status==="no-sample-witness").length,
      storyGetoutUnsupportedOpcodeKinds:unsupported.size,
      storyGetoutSamplePathsRequiringExternalResult:all.filter(p=>p.externalRequirements.length>0).length,
      storyGetoutSampleAttempts:all.reduce((n,p)=>n+p.attempts,0),
      storyGetoutConstraintWitnesses:all.filter(p=>p.constraintAudit.status==="local-constraint-witness").length,
      storyGetoutConditionalExternalWitnesses:all.filter(p=>p.constraintAudit.status==="conditional-external-witness").length,
      storyGetoutContradictoryLocalPaths:all.filter(p=>p.constraintAudit.status==="contradictory-local-constraints").length,
      storyGetoutConstraintIndeterminate:all.filter(p=>p.constraintAudit.status==="indeterminate").length,
      storyGetoutConstraintEvaluations:all.reduce((n,p)=>n+p.constraintAudit.evaluations,0)},
    note:"Synthetic sampled inputs, reference semantics only. No witness is not proof of impossibility; unmodeled effects and unsupported boundaries remain indeterminate. Independent constraint partitions cover supported integer comparisons and constant writes only. External witnesses assume explicit result values. Contradictions are local to the modeled subset, not global game reachability. No recursive event execution, no unlock, no persistence."};
}
