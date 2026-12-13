import { readBoundedStationCommands } from "./ground-arrival-reader.mjs";
import { locateGroundStoryVariables, annotateGroundStoryVariables } from "./ground-story-variables.mjs";
import { buildGroundScenarioIndex } from "./ground-story-chapters.mjs";
import { buildGroundGetoutEvidence } from "./ground-story-getout.mjs";
import { buildGroundGetoutSimulation } from "./ground-story-simulation.mjs";
import { buildGroundGetoutChains } from "./ground-story-chains.mjs";
import { buildGroundEventDivideEvidence } from "./ground-story-event-divide.mjs";

// Reference: pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8,
// include/data_script.h and src/ground_script.c (ResolveJump, ScenarioCalc).
// Static evidence only: no evaluation of variables or execution of branches.
const PREDICATES={0xb3:"variable-equality",0xb4:"variable-comparison",0xb8:"scenario-before",
  0xb9:"scenario-equal",0xba:"scenario-after",0xbb:"quest-check",0xbc:"cutscene-flag-check"};
const EFFECTS={0xa4:"reset-array",0xa5:"clear-array",0xa6:"update-variable-literal",
  0xa7:"update-variable-variable",0xa8:"set-array-value",0xa9:"scenario-calc",
  0xaa:"scenario-advance",0xab:"set-dungeon-result",0xad:"unlock-friend-area"};
export function inspectGroundStoryCommands(commands,stride){
  const labels=new Map(),predicates=[],dispatches=[],effects=[],dungeons=[],selections=[];
  for(const c of commands)if(c.op===0xf4){
    if(!labels.has(c.argShort))labels.set(c.argShort,[]);
    labels.get(c.argShort).push(c.offset);
  }
  const target=id=>{
    const matches=labels.get(id)??[];
    return {labelRaw:id,offset:matches.length===1?matches[0]:null,
      status:matches.length===1?"unique-local-label":matches.length?"ambiguous-label":"missing-label"};
  };
  for(let i=0;i<commands.length;i++){
    const c=commands[i],common={commandOffset:c.offset,opcode:c.op,
      argByte:c.argByte,argShort:c.argShort,arg1:c.arg1,arg2:c.arg2,active:false};
    const next=commands[i+1]?.offset===c.offset+stride?commands[i+1].offset:null;
    if(Object.hasOwn(PREDICATES,c.op))predicates.push({...common,kind:PREDICATES[c.op],
      target:target(c.op===0xb4?c.argShort:c.argByte),fallthroughOffset:next,reachability:"not-evaluated"});
    if([0xc0,0xc4,0xc5,0x02].includes(c.op)){
      let j=i+1;
      const cases=[];
      while(j<commands.length&&commands[j].offset===commands[j-1].offset+stride&&
        [0xcc,0xcd,0xce].includes(commands[j].op)){
        const q=commands[j++];
        cases.push({commandOffset:q.offset,opcode:q.op,comparisonRaw:q.op===0xcc?null:q.argByte,
          comparison:q.op===0xcc?"equal":null,operandKind:q.op===0xce?"variable":"literal",
          operandRaw:q.arg1,target:target(q.argShort)});
      }
      if(cases.length)dispatches.push({...common,kind:c.op===0x02?"dungeon-request-result":
        c.op===0xc0?"variable":"scenario-component",component:c.op===0xc4?0:c.op===0xc5?1:null,
        variableIdRaw:c.op===0x02?null:c.argShort,cases,
        fallthroughOffset:commands[j]?.offset===commands[j-1].offset+stride?commands[j].offset:null,
        evaluation:"ordered-first-match-not-evaluated"});
    }
    if(Object.hasOwn(EFFECTS,c.op))effects.push({...common,kind:EFFECTS[c.op]});
    if(c.op===0x02||c.op===0x0a)dungeons.push({...common,
      kind:c.op===0x02?"next-dungeon-request":"select-dungeon",
      dungeonIdRaw:c.arg1,dungeonSource:c.op===0x02&&c.arg1===-1?"DUNGEON_ENTER-variable":"literal",
      mapIdRaw:c.op===0x0a?c.arg2:null,floorRaw:c.op===0x0a?c.argShort:null});
    if(c.op===0x0c||c.op===0x0d)selections.push({...common,kind:c.op===0x0c?"select-entities":"select-lives"});
  }
  return {predicates,dispatches,effects,dungeons,selections};
}
export function buildGroundStoryEvidence(rom,maps,actorScripts,actorInteractions,functions,stride){
  const entries=[],unavailable=[];
  const inventory=(scripts,interactions,scope)=>{
    const classified=new Map((interactions.entries??[]).map(e=>[e.scriptOffset,e]));
    for(const script of scripts??[]){
      const e=classified.get(script.scriptOffset);
      const source=script.status==="bounded"?"bounded-script":
        script.spanCandidate?.status==="structural-span-candidate"?"structural-span-candidate":null;
      const identity={scope,scriptOffset:script.scriptOffset,uses:script.uses??[],
        classification:e?.classification??"unclassified"};
      if(!source){unavailable.push({...identity,status:script.spanCandidate?.status??script.status});continue;}
      const commands=source==="bounded-script"?script.commands:script.spanCandidate.commands;
      entries.push({...identity,source,...inspectGroundStoryCommands(commands,stride),active:false});
    }
  };
  for(const map of maps)for(const g of map.groups)for(const s of g.sectors){
    const records=[...(s.stations??[]).map(ref=>({scope:"station",ref})),
      ...(s.events??[]).map(e=>({scope:"event",ref:e.ref,eventOffset:e.offset}))];
    for(const {scope,ref,eventOffset} of records){
      if(!ref)continue;
      const identity={scope,map:map.id,headerOffset:map.headerOffset,group:g.group,sector:s.sector,
        scriptOffset:ref.scriptOffset,refOffset:ref.refOffset,eventOffset:eventOffset??null,
        classification:"unclassified"};
      const result=readBoundedStationCommands(rom,ref,stride);
      if(result.status!=="bounded"){unavailable.push({...identity,status:result.status});continue;}
      entries.push({...identity,source:"bounded-script",...inspectGroundStoryCommands(result.commands,stride),active:false});
    }
  }
  inventory(actorScripts.scripts,actorInteractions,"actor");
  inventory(functions.scripts,functions.interactions??{},"function");
  const variableTable=locateGroundStoryVariables(rom);
  const variables=annotateGroundStoryVariables(entries,variableTable);
  const scenarioIndex=buildGroundScenarioIndex(entries,variableTable,functions.table);
  const getoutEvidence=buildGroundGetoutEvidence(functions,variableTable,stride);
  const getoutSimulation=buildGroundGetoutSimulation(getoutEvidence,variableTable);
  const getoutChains=buildGroundGetoutChains(getoutEvidence,getoutSimulation,functions,variableTable);
  const eventDivide=buildGroundEventDivideEvidence(functions,variableTable,stride,getoutEvidence,getoutChains);
  const nonDebug=entries.filter(e=>e.classification!=="reference-debug-event-test");
  const sum=(list,key)=>list.reduce((n,e)=>n+e[key].length,0);
  const byScope=Object.fromEntries(["station","event","actor","function"].map(scope=>{
    const list=nonDebug.filter(e=>e.scope===scope);
    return [scope,{analyzed:list.length,predicates:sum(list,"predicates"),dispatches:sum(list,"dispatches"),
      effects:sum(list,"effects"),dungeonSites:sum(list,"dungeons"),selectionSites:sum(list,"selections")}];
  }));
  return {status:"static-story-command-evidence",entries,unavailable,byScope,variableTable,
    variableUsage:variables.variableUsage,unresolvedVariables:variables.unresolvedVariables,scenarioIndex,getoutEvidence,getoutSimulation,getoutChains,eventDivide,
    summary:{...variables.summary,...scenarioIndex.summary,...getoutEvidence.summary,...getoutSimulation.summary,...getoutChains.summary,...eventDivide.summary,storyAnalyzedEntries:entries.length,storyUnavailableEntries:unavailable.length,
      storyExcludedDebugEntries:entries.length-nonDebug.length,
      storyPredicateSites:sum(nonDebug,"predicates"),storyDispatchSites:sum(nonDebug,"dispatches"),
      storyEffectSites:sum(nonDebug,"effects"),storyDungeonSites:sum(nonDebug,"dungeons"),
      storySelectionSites:sum(nonDebug,"selections"),
      storyLiteralDungeonIds:[...new Set(nonDebug.flatMap(e=>e.dungeons)
        .filter(d=>d.dungeonSource==="literal"&&d.dungeonIdRaw>=0).map(d=>d.dungeonIdRaw))].sort((a,b)=>a-b)},
    note:"Static occurrences including station/event aliases; not unique executed actions. Debug classification applies only to known actor/function fingerprints. A dungeon request is not proof of unlock. Variable names are assigned only from the verified native table prefix; no branch or effect is executed."};
}
