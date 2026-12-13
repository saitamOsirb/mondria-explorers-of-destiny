// Reference: pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8,
// ground_event_data.h GETOUT routines, ground_script.c ResolveJump.
// Enumerate local syntactic paths only. Conditions are ordered observations
// at command time, not solved constraints or an executable story interpreter.
import { projectRescueJobWrites } from "./ground-rescue-job.mjs";
const MAX_STEPS=256,MAX_PATHS=256,MAX_VISITS=4096;
export function traceGroundGetoutPaths(commands,stride,variableTable,functionTable,{eventDispatch=false,startOffset=null,referenceRescueJobs=false}={}){
  const variables=new Map((variableTable?.rows??[]).map(r=>[r.id,r.name]));
  const functions=new Map((functionTable?.rows??[]).map(r=>[r.id,r]));
  const labels=new Map(),paths=[];
  for(let i=0;i<commands.length;i++)if(commands[i].op===0xf4){
    const id=commands[i].argShort;
    if(!labels.has(id))labels.set(id,[]);
    labels.get(id).push(i);
  }
  const variable=id=>({idRaw:id,name:variables.get(id)??null});
  const offset=i=>commands[i]?.offset??null;
  const next=i=>offset(i+1)===offset(i)+stride?i+1:-1;
  const localTarget=id=>labels.get(id)?.length===1?labels.get(id)[0]:-1;
  // Resume inside the complete script so backward labels remain available.
  const entry=startOffset===null?0:commands.findIndex(c=>c.offset===startOffset);
  const stack=[{i:entry,steps:0,seen:new Set(),timeline:[]}];
  let visits=0,truncated=false;
  function finish(state,kind,detail={}){
    paths.push({timeline:state.timeline,terminal:{kind,commandOffset:offset(state.i),...detail},
      feasibility:"not-evaluated",active:false});
  }
  function enqueue(state,i,event=null){
    stack.push({...state,i,steps:state.steps+1,
      timeline:event?[...state.timeline,event]:state.timeline});
  }
  function branch(state,label,event){
    const i=localTarget(label);
    if(i<0)finish({...state,timeline:[...state.timeline,event]},"unresolved-local-label",{labelRaw:label});
    else enqueue(state,i,event);
  }
  while(stack.length){
    if(paths.length>=MAX_PATHS||visits>=MAX_VISITS){truncated=true;break;}
    const state=stack.pop(),i=state.i,c=commands[i];
    visits++;
    if(!c){finish(state,"outside-known-span");continue;}
    if(state.steps>=MAX_STEPS){finish(state,"step-limit");truncated=true;continue;}
    if(state.seen.has(i)){finish(state,"local-cycle");continue;}
    state.seen=new Set(state.seen);state.seen.add(i);
    const event={commandOffset:c.offset,opcode:c.op,argByte:c.argByte,argShort:c.argShort,arg1:c.arg1,arg2:c.arg2};
    if(c.op===0xf4||c.op===0xf6||c.op===0xf2&&c.referenceDebugMarker===true){enqueue(state,next(i));continue;}
    if(c.op===0xe7){
      branch(state,c.argShort,{...event,kind:"local-jump"});continue;
    }
    // B4 uses argShort as label, arg1 as variable ID and argByte as judge.
    // Only the observed JUDGE_GE (5) on verified scalar CLEAR_COUNT is modeled.
    if(eventDispatch&&c.op===0xb4&&c.argByte===5&&variable(c.arg1).name==="CLEAR_COUNT"&&
      variableTable.rows.some(r=>r.id===c.arg1&&r.type===2&&r.arrayLength===1)){
      const guard={...event,kind:"dispatch-equality",variable:variable(c.arg1),
        comparison:"greater-or-equal",component:null,valueRaw:c.arg2,labelRaw:c.argShort};
      branch(state,c.argShort,{...guard,taken:true});
      enqueue(state,next(i),{...guard,taken:false});continue;
    }
    if(c.op===0xb3||c.op>=0xb8&&c.op<=0xba){
      const guard={...event,kind:"condition",variable:variable(c.argShort),
        comparison:({179:"variable-equality",184:"scenario-before",185:"scenario-equal",186:"scenario-after"})[c.op],
        chapterOnly:c.op!==0xb3&&c.arg2<0};
      if(!guard.variable.name){finish(state,"unverified-variable",{variable:guard.variable});continue;}
      branch(state,c.argByte,{...guard,taken:true});
      enqueue(state,next(i),{...guard,taken:false});
      continue;
    }
    // C3 obtains OtherRandInt(argShort), then resolves the local dispatch.
    // Keep the random dependency explicit; do not sample or execute RNG.
    if(eventDispatch&&c.op===0xc3&&c.argShort>0){
      const cases=[];let j=next(i);
      while(j>=0&&[0xcc,0xcd,0xce].includes(commands[j].op)){
        const q=commands[j];cases.push({opcode:q.op,labelRaw:q.argShort,
          valueRaw:q.arg1,comparisonRaw:q.argByte,targetOffset:offset(localTarget(q.argShort))});
        j=next(j);
      }
      finish(state,"random-dispatch-boundary",{opcode:c.op,upperBoundRaw:c.argShort,
        continuationOffset:offset(next(i)),resultDispatch:cases,
        fallthroughOffset:offset(j),resolution:"requires-native-random-result",active:false});continue;
    }
    if(c.op===0xc0||c.op===0xc4||c.op===0xc5){
      const v=variable(c.argShort);
      if(!v.name){finish(state,"unverified-variable",{variable:v});continue;}
      let j=next(i),prefix=[];
      while(j>=0&&(commands[j].op===0xcc||eventDispatch&&commands[j].op===0xcd&&[2,6].includes(commands[j].argByte))){
        const q=commands[j],condition={kind:"dispatch-equality",commandOffset:q.offset,
          dispatchOffset:c.offset,variable:v,component:c.op===0xc4?0:c.op===0xc5?1:null,
          valueRaw:q.arg1,labelRaw:q.argShort,comparison:q.op===0xcd&&q.argByte===6?"less-or-equal":"equal"};
        branch({...state,timeline:[...state.timeline,...prefix]},q.argShort,{...condition,taken:true});
        prefix.push({...condition,taken:false});j=next(j);
      }
      if(j>=0&&[0xcd,0xce].includes(commands[j].op)){
        finish({...state,timeline:[...state.timeline,...prefix]},"unsupported-dispatch-comparison",{nextOffset:offset(j)});
      }else if(!prefix.length){
        finish(state,"missing-dispatch-comparison");
      }else enqueue({...state,timeline:[...state.timeline,...prefix]},j);
      continue;
    }
    // rescue_scenario.c: AE conditionally writes the order and may generate
    // jobs; AF writes the job, and enabling it clears the order and selects
    // a mapped dungeon. These are service boundaries, not completed writes.
    if(eventDispatch&&[0xae,0xaf].includes(c.op)&&c.arg1===0&&c.arg2===0&&
      c.argShort>=0&&c.argShort<=30&&c.argShort!==13&&[0,1].includes(c.argByte)){
      const enabled=c.argByte===1,id=c.argShort;
      if(referenceRescueJobs&&c.op===0xaf&&projectRescueJobWrites(variableTable,id,enabled)){
        enqueue(state,next(i),{...event,kind:"rescue-job-write",rescueDungeonIdRaw:id,value:enabled});
        continue;
      }
      finish(state,c.op===0xae?"rescue-order-boundary":"rescue-job-boundary",{
        opcode:c.op,rescueDungeonIdRaw:id,enabled,continuationOffset:offset(next(i)),
        requiredState:c.op===0xae?["RESCUE_SCENARIO_JOB_LIST"]:[],
        potentialWrites:c.op===0xae?["RESCUE_SCENARIO_ORDER_LIST"]:
          enabled?["RESCUE_SCENARIO_ORDER_LIST","DUNGEON_SELECT","RESCUE_SCENARIO_JOB_LIST"]:["RESCUE_SCENARIO_JOB_LIST"],
        mayGeneratePelipperJobs:c.op===0xae&&enabled&&[14,15,28].includes(id),
        requiresDungeonMapping:c.op===0xaf&&enabled,active:false});continue;
    }
    // Reference ground_script.c: scalar clear, SET_DUNGEON_RES and SET_PLAYER_KIND.
    // Resolve implicit variable IDs by verified native name, never US offsets.
    if(eventDispatch&&[0xa5,0xab,0xac].includes(c.op)&&c.argByte===0&&c.arg2===0){
      const rows=variableTable?.rows??[];
      const named=name=>rows.find(r=>r.name===name);
      const updates=c.op===0xa5&&c.arg1===0?[[rows.find(r=>r.id===c.argShort),0]]:
        c.op===0xab?[[named("DUNGEON_ENTER"),c.arg1],[named("DUNGEON_RESULT"),c.argShort]]:
        c.op===0xac&&c.arg1===0?[[named("PLAYER_KIND"),c.argShort]]:[];
      if(updates.length&&updates.every(([r,v])=>r&&r.arrayLength===1&&
        [2,3,4,5,6].includes(r.type)&&Number.isInteger(v))){
        enqueue({...state,timeline:[...state.timeline,...updates.map(([r,v])=>({
          ...event,kind:"variable-update",variable:variable(r.id),operationRaw:0,valueRaw:v
        }))]},next(i));continue;
      }
      if(c.op===0xa5&&c.arg1===0&&updates[0]?.[0]?.arrayLength>1){
        const r=updates[0][0];
        if(r.name==="WARP_LIST"&&r.type===1&&r.arrayLength===16){
          enqueue(state,next(i),{...event,kind:"warp-list-clear",variable:variable(r.id)});continue;
        }
        finish(state,"array-clear-boundary",{opcode:c.op,variable:variable(r.id),
          arrayLength:r.arrayLength,continuationOffset:offset(next(i))});continue;
      }
    }
    if(c.op===0xa9||c.op===0xa6||c.op===0xb0||c.op===0xb1){
      const effect=c.op===0xb0?{kind:"rescue-conquered-write",rescueDungeonIdRaw:c.argShort,value:c.argByte>0}:
        c.op===0xb1?{kind:"training-conquered-write",mazeIndexRaw:c.argShort,value:c.argByte>0}:
        {kind:c.op===0xa9?"scenario-write":"variable-update",variable:variable(c.argShort),
          ...(c.op===0xa9?{chapter:c.arg1,phase:c.arg2}:{operationRaw:c.argByte,valueRaw:c.arg1})};
      if(effect.variable&&!effect.variable.name){finish(state,"unverified-variable",{variable:effect.variable});continue;}
      enqueue(state,next(i),{...event,...effect});continue;
    }
    // Reference ground_script.c: EXECUTE_FUNCTION and EXECUTE_SUBSTATION
    // schedule ground events, not CALL_SCRIPT. Preserve raw context and stop.
    if(eventDispatch&&c.op===0x1b){
      const row=functions.get(c.argShort);
      finish(state,"scheduled-event-boundary",{functionIdRaw:c.argShort,name:row?.name??null,
        targetScriptOffset:row?.scriptOffset??null,
        resolution:row?.scriptOffset!=null?"verified-native-function-reference":"unresolved-function",
        continuationOffset:offset(next(i))});continue;
    }
    if(eventDispatch&&c.op===0x1e){
      finish(state,"substation-execution-boundary",{argByte:c.argByte,argShort:c.argShort,
        arg1:c.arg1,arg2:c.arg2,continuationOffset:offset(next(i)),
        resolution:"requires-ground-context"});continue;
    }
    if(eventDispatch&&c.op===0xec){
      const v=variable(c.argShort);
      finish(state,"map-execution-boundary",{variable:v,resolution:v.name?"verified-native-variable-reference":"unresolved-variable"});continue;
    }
    if(eventDispatch&&c.op===0xe8){
      const row=functions.get(c.argShort);
      finish(state,"function-call-boundary",{functionIdRaw:c.argShort,name:row?.name??null,targetScriptOffset:row?.scriptOffset??null,
        resolution:row?.scriptOffset!=null?"verified-native-function-reference":"unresolved-function",continuationOffset:offset(next(i))});continue;
    }
    if(c.op===0xe9){
      const row=functions.get(c.argShort);
      finish(state,"function-jump",{functionIdRaw:c.argShort,name:row?.name??null,
        targetScriptOffset:row?.scriptOffset??null,
        resolution:row?.scriptOffset!=null?"verified-native-function-reference":"unresolved-function"});
      continue;
    }
    if(c.op===0x01){
      finish(state,"ground-request-boundary",{groundMapIdRaw:(c.arg1<<16)>>16,
        requestModeRaw:c.argByte,requestArgumentRaw:c.argShort,
        mapping:"not-verified-in-full-ground-table"});continue;
    }
    // Reference handlers produce a result passed to ResolveJump. Only the
    // observed 03/1 and 3B/0B variants are modeled; services are not executed.
    if((c.op===0x03&&c.arg1===1)||(c.op===0x3b&&c.argByte===0x0b)){
      const resultKind=c.op===0x03?"friend-area-check":"dungeon-job-count-positive";
      const values=c.op===0x03?[-1,0]:[0,1];
      for(const value of values){
        const external={...event,kind:"external-result",resultKind,valueRaw:value,
          inputKey:resultKind+":"+c.offset};
        let j=next(i),matched=false,unsupported=false;
        while(j>=0&&[0xcc,0xcd,0xce].includes(commands[j].op)){
          const q=commands[j];
          if(q.op!==0xcc){unsupported=true;break;}
          if(value===q.arg1){branch(state,q.argShort,{...external,comparisonOffset:q.offset,labelRaw:q.argShort});matched=true;break;}
          j=next(j);
        }
        if(unsupported)finish({...state,timeline:[...state.timeline,external]},"unsupported-dispatch-comparison",{nextOffset:offset(j)});
        else if(!matched)enqueue(state,j,external);
      }
      continue;
    }
    // 3B yields to the native service dispatcher and resumes through
    // ResolveJump. Do not assume a service result or apply its effects.
    if(eventDispatch&&c.op===0x3b){
      const cases=[];let j=next(i);
      while(j>=0&&[0xcc,0xcd,0xce].includes(commands[j].op)){
        const q=commands[j];cases.push({opcode:q.op,labelRaw:q.argShort,valueRaw:q.arg1,
          comparisonRaw:q.argByte,targetOffset:offset(localTarget(q.argShort))});j=next(j);
      }
      finish(state,"native-service-boundary",{opcode:c.op,serviceId:c.argByte,
        argShort:c.argShort,arg1:c.arg1,arg2:c.arg2,continuationOffset:offset(next(i)),
        resultDispatch:cases,fallthroughOffset:offset(j),active:false});continue;
    }
    // Preserve reference presentation and cutscene dependencies without
    // assuming their completion or interpreting regional debug metadata.
    if(eventDispatch&&[0x2d,0xdf,0x47,0xbc].includes(c.op)){
      const kind=({45:"portrait-context-boundary",223:"presentation-wait-boundary",
        71:"audio-stop-boundary",188:"cutscene-flag-boundary"})[c.op];
      finish(state,kind,{opcode:c.op,argByte:c.argByte,argShort:c.argShort,
        arg1:c.arg1,arg2:c.arg2,continuationOffset:offset(next(i)),
        ...(c.op===0xbc?{flagIdRaw:c.argShort,labelRaw:c.argByte,
          takenOffset:offset(localTarget(c.argByte)),resolution:"requires-cutscene-state"}:{}),
        active:false});continue;
    }
    if(c.op===0x02){
      finish(state,"dungeon-request-boundary",{scriptDungeonIdRaw:c.arg1,requestModeRaw:c.argShort,
        dungeonSource:c.arg1===-1?"DUNGEON_ENTER-variable":"literal"});continue;
    }
    if([0xee,0xef,0xf0].includes(c.op)){finish(state,"native-terminal",{opcode:c.op});continue;}
    finish(state,"unsupported-opcode",{opcode:c.op});
  }
  return {paths,truncated,visits,pendingPaths:stack.length,
    note:"Branch timelines record first-match equality and both sides of predicates. No constraint solving, variable mutation or recursive calls. Dungeon requests stop at their execution boundary."};
}
export function buildGroundGetoutEvidence(functions,variableTable,stride){
  const byOffset=new Map((functions.scripts??[]).map(s=>[s.scriptOffset,s]));
  const handlers=[];
  for(const row of functions.table?.rows??[]){
    if(!/^GETOUT_/.test(row.name))continue;
    const script=byOffset.get(row.scriptOffset);
    const commands=script?.status==="bounded"?script.commands:
      script?.spanCandidate?.status==="structural-span-candidate"?script.spanCandidate.commands:null;
    const trace=commands?traceGroundGetoutPaths(commands,stride,variableTable,functions.table):null;
    handlers.push({functionId:row.id,name:row.name,scriptOffset:row.scriptOffset,
      status:row.scriptOffset===null?"native-null-handler":trace?"local-path-candidates":"unavailable-script-span",
      spanRecovery:script?.spanCandidate?.recovery??null,trace,active:false});
  }
  const paths=handlers.flatMap(h=>h.trace?.paths??[]);
  const terminalCounts={};
  for(const path of paths)terminalCounts[path.terminal.kind]=(terminalCounts[path.terminal.kind]??0)+1;
  return {status:"static-getout-path-evidence",handlers,terminalCounts,
    summary:{storyGetoutHandlers:handlers.length,storyGetoutAnalyzedHandlers:handlers.filter(h=>h.trace).length,
      storyGetoutNullHandlers:handlers.filter(h=>h.status==="native-null-handler").length,
      storyGetoutReferenceRecoveredHandlers:handlers.filter(h=>h.spanRecovery==="reference-getout-fingerprint").length,
      storyGetoutPathCandidates:paths.length,storyGetoutTruncatedHandlers:handlers.filter(h=>h.trace?.truncated).length,
      storyGetoutPathsWithScenarioWrites:paths.filter(p=>p.timeline.some(e=>e.kind==="scenario-write")).length,
      storyGetoutPathsWithVerifiedFunctionTarget:paths.filter(p=>p.terminal.resolution==="verified-native-function-reference").length,
      storyGetoutPathsWithDungeonRequest:paths.filter(p=>p.terminal.kind==="dungeon-request-boundary").length,
      storyGetoutPathsWithGroundRequest:paths.filter(p=>p.terminal.kind==="ground-request-boundary").length,
      storyGetoutPathsWithExternalResult:paths.filter(p=>p.timeline.some(e=>e.kind==="external-result")).length},
    note:"Counts are syntactic path candidates, not feasible or executed paths. All effects and destinations are inactive."};
}
