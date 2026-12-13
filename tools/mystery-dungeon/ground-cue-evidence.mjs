import { inspectActorScriptSpan } from "./ground-actor-script-reader.mjs";
import { recoverB24PObservedActorSpan } from "./ground-actor-observed-recovery.mjs";

// Reference: pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8,
// ground_script.c E3/E4, GroundScriptNotify, GroundScriptLockJumpZero,
// and the lock notification pass. A matching E4 is a static occurrence,
// not proof that the emitter runs or is scheduled before the waiter.
const categories=["lives","objects","effects"];
const roles=["initialization","movement","conversation","reply"];
export function buildRecordIndex(header){
  const starts=new Map();
  const add=(offset,kind)=>{
    if(!Number.isInteger(offset)||offset<0)return;
    if(!starts.has(offset))starts.set(offset,new Set());
    starts.get(offset).add(kind);
  };
  add(header.headerOffset,"map-header");
  for(const g of header.groups??[])for(const s of g.sectors??[]){
    for(const ref of s.stations??[]){
      add(ref.scriptOffset,"station-script");add(ref.refOffset,"station-ref");
    }
    for(const event of s.events??[]){
      add(event.offset,"event-record");add(event.ref?.scriptOffset,"event-script");add(event.ref?.refOffset,"event-ref");
    }
    for(const category of categories)for(const actor of s[category]??[]){
      add(actor.offset,category+"-record");
      for(const offset of actor.scriptOffsets??[])add(offset,category+"-script");
    }
  }
  const ordered=[...starts.keys()].sort((a,b)=>a-b);
  return new Map(ordered.slice(0,-1).map((offset,i)=>[offset,{
    offset:ordered[i+1],kinds:[...starts.get(ordered[i+1])].sort()
  }]));
}

export function buildGroundCueEvidence(rom,header,plan){
  if(!header||!plan?.steps?.length)return null;
  const bounds=buildRecordIndex(header),cache=new Map(),waits=[];
  const selected=new Map();
  let sameMap=false,selectionKnown=false,blocked=false;
  function addSector(group,sector,kinds,selectionOffset,selectionKind){
    const target=header.groups.find(g=>g.group===group)?.sectors.find(s=>s.sector===sector);
    if(!target){selectionKnown=false;return;}
    for(const category of kinds){
      const key=[group,sector,category].join(":");
      if(!selected.has(key))selected.set(key,{group,sector,category,selectionOffset,selectionKind,actors:target[category]??[]});
    }
  }
  function read(offset){
    if(!cache.has(offset)){
      // Neighboring structural record is a ceiling, never proof of execution.
      const standard=inspectActorScriptSpan(rom,offset,bounds.get(offset),24);
      const span=standard.status==="structural-span-candidate"?standard:
        recoverB24PObservedActorSpan(rom,offset,bounds.get(offset),24)??standard;
      cache.set(offset,span);
    }
    return cache.get(offset);
  }
  for(const step of plan.steps){
    // Do not walk past a branch, unknown instruction or early return as if
    // the following records were an executed linear prefix.
    if(step.unsupported||step.kind==="return"){blocked=true;}
    if(step.kind==="select-map"&&!blocked){
      selected.clear();
      sameMap=step.mapIdRaw===plan.context.map;
      selectionKnown=sameMap;
      if(sameMap)addSector(0,0,["lives","objects"],step.offset,"map-default");
    }
    if(step.kind==="select-entities"&&!blocked){
      if(!sameMap||!selectionKnown)selectionKnown=false;
      else {
        const group=step.groupRaw<0?plan.context.group:step.groupRaw;
        const sector=step.sectorRaw<0?plan.context.sector:step.sectorRaw;
        addSector(group,sector,categories,step.offset,"explicit-entities");
      }
    }
    if(step.kind!=="await-cue")continue;
    const base={offset:step.offset,cueId:step.cueId,active:false,
      mayResolveBranch:step.mayResolveBranch===true,emitters:[],sources:[],scopes:[]};
    if(blocked||!selectionKnown||!sameMap||step.cueId<=0||step.cueId>=129){
      waits.push({...base,status:"requires-runtime-or-control-context"});continue;
    }
    const emitters=[],sources=[],scopes=[];
    for(const {actors,...scope} of selected.values()){
      scopes.push({...scope,placements:actors.length});
      for(const actor of actors)for(const [slot,offset] of (actor.scriptOffsets??[]).entries()){
        if(!Number.isInteger(offset)||offset<0)continue;
        const span=read(offset);
        const source={...scope,actorIdRaw:actor.kind,actorOffset:actor.offset,slot,
          role:scope.category==="lives"?roles[slot]??null:null,
          scriptOffset:offset,spanStatus:span.status,active:false,
          recovery:span.recovery??null,commandCount:span.commands?.length??0,
          boundaryOffset:span.boundary?.offset??null,observedPrefixCount:span.observedPrefixCount??null};
        sources.push(source);
        if(span.status!=="structural-span-candidate")continue;
        for(const c of span.commands){
          if(c.op!==0xe4||c.argShort!==step.cueId||c.argByte!==0||c.arg1!==0||c.arg2!==0||!c.trailingZero)continue;
          emitters.push({...source,commandOffset:c.offset,cueId:c.argShort,
            status:"same-scene-structural-emitter-candidate",active:false});
        }
      }
    }
    waits.push({...base,scopes,sources,emitters,status:emitters.length?
      "same-scene-emitter-candidates":sources.some(s=>s.spanStatus!=="structural-span-candidate")?
      "no-emitter-in-decoded-subset":"no-direct-emitter-observed"});
    // Cue resolution may jump; without a branch choice do not inspect later
    // instructions as executed. Non-branch cue waits preserve scene scope.
    if(step.mayResolveBranch)blocked=true;
  }
  return {status:"offline-cue-evidence",active:false,waits,
    note:"Static direct E4 occurrences in selected scene entities only. No indirect calls, actor scheduling, cue delivery or runtime reachability is inferred."};
}

export function summarizeGroundCueEvidence(entries){
  const unique=new Map(),statusCounts={};
  let routesWithCandidates=0;
  for(const e of entries){
    const p=e.station?.cinematicPlan,q=e.station?.cueEvidence;
    if(!p||!q)continue;
    for(const w of q.waits)statusCounts[w.status]=(statusCounts[w.status]??0)+e.routeCount;
    if(q.waits.some(w=>w.emitters.length))routesWithCandidates+=e.routeCount;
    const key=[p.scriptOffset,p.context.map,p.context.group,p.context.sector].join(":");
    if(!unique.has(key))unique.set(key,q);
  }
  const waits=[...unique.values()].flatMap(q=>q.waits);
  return {status:"offline-cue-audit",active:false,statusCounts,summary:{
    uniquePlans:unique.size,uniqueWaits:waits.length,
    waitsWithCandidates:waits.filter(w=>w.emitters.length).length,
    directEmitterOccurrences:waits.reduce((n,w)=>n+w.emitters.length,0),
    unavailableSourceOccurrences:waits.reduce((n,w)=>n+w.sources.filter(s=>s.spanStatus!=="structural-span-candidate").length,0),
    recoveredSourceOccurrences:waits.reduce((n,w)=>n+w.sources.filter(s=>s.recovery==="B24P-observed-actor-prefix-and-text-boundary").length,0),
    routesWithCandidates
  }};
}
