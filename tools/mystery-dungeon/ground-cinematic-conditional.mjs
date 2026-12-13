import { buildGroundCueEvidence } from "./ground-cue-evidence.mjs";

// Reference: pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8
// src/textbox.c SPECIAL_TEXT_UNK_22, ground_script.c ResolveJump,
// FindLabel and B3. Enumerate conditional descriptors, never invoke services.
export function describeConditionalGroundCinematic(rom,header,plan,commands){
  if(plan?.status!=="partial-descriptor"||!Array.isArray(commands)||
    commands.length!==plan.steps.length||commands.length>256)return null;
  const first=commands[0],blank=c=>c.argByte===0&&c.arg1===0&&c.arg2===0&&c.trailingZero;
  if(first?.op!==0x3c||first.argByte!==34||first.argShort!==0||
    first.arg1!==0||first.arg2!==0||!first.trailingZero)return null;
  const labels=new Map();
  for(let i=0;i<commands.length;i++){
    const c=commands[i];
    if(c.op!==0xf4)continue;
    if(i===0||!blank(c)||c.argShort<0||labels.has(c.argShort))return null;
    labels.set(c.argShort,i+1);
  }
  let fallthrough=1;
  const cases=new Map();
  while(commands[fallthrough]?.op===0xcc){
    const c=commands[fallthrough++];
    if(c.argByte!==0||c.arg2!==0||!c.trailingZero||
      ![0,1,2,3].includes(c.arg1)||cases.has(c.arg1)||!labels.has(c.argShort))return null;
    cases.set(c.arg1,labels.get(c.argShort));
  }
  if(!cases.size||[0xcd,0xce].includes(commands[fallthrough]?.op))return null;
  const paths=[];
  function walk(i,conditions,steps,seen,result){
    if(paths.length>=32||i<0||i>=commands.length||seen.has(i))return false;
    const c=commands[i],s=plan.steps[i],visited=new Set(seen).add(i);
    if(c.op===0xf4)return walk(i+1,conditions,steps,visited,result);
    if(c.op===0xe7){
      if(!blank(c)||!labels.has(c.argShort))return false;
      return walk(labels.get(c.argShort),conditions,steps,visited,result);
    }
    if(c.op===0xb3){
      // Only the observed global PARTNER1_KIND equality; no local
      // variables, mutations, or repeated tests in this reference subset.
      if(c.argShort!==30||c.arg1!==0||c.arg2!==0||!c.trailingZero||
        !labels.has(c.argByte)||conditions.length!==1)return false;
      const condition={kind:"global-variable-equality",variableIdRaw:30,
        referenceName:"PARTNER1_KIND",valueRaw:0,offset:c.offset};
      return walk(labels.get(c.argByte),[...conditions,{...condition,taken:true}],steps,visited,result)&&
        walk(i+1,[...conditions,{...condition,taken:false}],steps,visited,result);
    }
    if(s.unsupported||s.mayResolveBranch||
      ["update-variable-immediate","set-dungeon-result"].includes(s.kind))return false;
    const next=[...steps,s];
    if(s.kind==="return"){
      const branchPlan={...plan,steps:next};
      paths.push({serviceResult:result,conditions,steps:next,
        selectedSectors:next.filter(x=>x.kind==="select-entities").map(x=>({
          group:x.groupRaw<0?plan.context.group:x.groupRaw,
          sector:x.sectorRaw<0?plan.context.sector:x.sectorRaw,offset:x.offset})),
        cueEvidence:buildGroundCueEvidence(rom,header,branchPlan),
        terminalOffset:s.offset,active:false});
      return true;
    }
    return walk(i+1,conditions,next,visited,result);
  }
  for(const result of [0,1,2,3]){
    if(!walk(cases.get(result)??fallthrough,[{kind:"special-text-result",value:result,
      offset:first.offset}],[],new Set(),result))return null;
  }
  return {status:"conditional-descriptor-complete",active:false,scriptOffset:plan.scriptOffset,
    context:plan.context,service:{opcode:0x3c,subtype:34,resultDomain:[0,1,2,3],
      dependency:"native-rescue-request-service",requiresRuntimeResult:true,
      effects:"reference-scenario-select-update-or-reset-and-request-cleanup"},
    paths,note:"Enumerated reference-result alternatives, not proven reachable states. No service execution, variable mutation, cue delivery or secondary context restoration."};
}
export function summarizeConditionalGroundCinematics(entries){
  const unique=new Map();
  let coveredRoutes=0;
  for(const e of entries){
    const p=e.station?.conditionalCinematicPlan;
    if(!p)continue;
    coveredRoutes+=e.routeCount;
    unique.set([p.scriptOffset,p.context.map,p.context.group,p.context.sector].join(":"),p);
  }
  const paths=[...unique.values()].flatMap(p=>p.paths);
  return {status:"offline-conditional-cinematic-audit",active:false,summary:{
    plans:unique.size,coveredRoutes,alternatives:paths.length,
    alternativesWithCue:paths.filter(p=>p.cueEvidence?.waits.length).length,
    alternativesWithCandidates:paths.filter(p=>p.cueEvidence?.waits.some(w=>w.emitters.length)).length}};
}
