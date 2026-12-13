/**
 * Static arrival evidence, not a script interpreter.
 * Reference: pret/pmd-red include/data_script.h, include/constants/event_flag.h,
 * src/ground_script.c (ResolveJump, FindLabel, GroundLives_Select),
 * src/ground_main.c (GROUND_GETOUT receives the previous GROUND_ENTER).
 * EU command stride is supplied only by the verified navigation profile.
 * GROUND_GETOUT variable 0x0f and opcode semantics are reference-derived;
 * reachability and regional variable semantics still require certification.
 */
const GETOUT=0x0f, CJUMP_VAR=0xc0, COND_EQUAL=0xcc, LABEL=0xf4,
  JUMP_LABEL=0xe7, SELECT_ENTITIES=0x0c, SELECT_LIVES=0x0d;
const MAX_COMMANDS=2048;
const blank=c=>c.argByte===0&&c.arg1===0&&c.arg2===0&&c.trailingZero;
const select=c=>(c.op===SELECT_LIVES||c.op===SELECT_ENTITIES)&&
  c.argShort>=0&&c.arg1===0&&c.arg2===0&&c.trailingZero;

/** A ScriptRef is normally immediately after its command array. Require
 * that known record boundary, exact alignment and a terminal instruction.
 * Do not scan across unrelated ROM structures or assume first HALT ends
 * the array (labels and other branches can follow it).
 */
export function readBoundedStationCommands(rom,ref,stride,{terminalOpcodes=[0xe9,0xeb,0xed,0xee,0xef,0xf0]}={}){
  const start=ref.scriptOffset,end=ref.refOffset;
  if(![16,24].includes(stride)||!Number.isInteger(start)||!Number.isInteger(end)||
    start<0||end>rom.length||end<=start||(end-start)%stride||
    (end-start)/stride>MAX_COMMANDS)return {status:"unknown-script-bound",commands:[]};
  const commands=[];
  for(let at=start;at<end;at+=stride){
    const op=rom[at];
    if(op>0xf6)return {status:"invalid-command-in-bound",commands:[]};
    commands.push({offset:at,op,argByte:rom[at+1],argShort:rom.readInt16LE(at+2),
      arg1:rom.readInt32LE(at+4),arg2:rom.readInt32LE(at+8),
      trailingZero:rom.subarray(at+12,at+stride).every(b=>b===0)});
  }
  if(!terminalOpcodes.includes(commands.at(-1).op))
    return {status:"unverified-script-end",commands:[]};
  return {status:"bounded",commands};
}
/** Follow only local, explicit branches to the first entity selection.
 * Calls, tests, unsupported instructions, loops, ambiguous labels and
 * relative group IDs are deliberately not evaluated.
 */
function followSelection(commands,start,labels){
  const seen=new Set();
  for(let i=start;i>=0&&i<commands.length&&!seen.has(i);){
    seen.add(i);
    const c=commands[i];
    if(select(c))return {group:c.argShort,sector:c.argByte,selectionOffset:c.offset,
      selectionKind:c.op===SELECT_LIVES?"lives":"entities"};
    if(c.op===LABEL||c.op===0xf6){i++;continue;}
    if(c.op===JUMP_LABEL&&blank(c)&&labels.has(c.argShort)){i=labels.get(c.argShort);continue;}
    return null;
  }
  return null;
}
/** Enumerate local conditional paths, not a script interpreter.
 * Preserve raw variable predicates and exact reset effects. Only follow
 * complete equality chains, never assume a variable value or execute calls.
 * Reference: ground_data_b01p01a_station.h, DUNGEON_RESULT dispatch,
 * and data_script.h SET_DUNGEON_RES (0xab).
 */
function followConditionalSelections(commands,start,labels){
  const candidates=[];
  let budget=256,exhausted=false;
  function walk(i,conditions,effects,seen){
    if(--budget<0){exhausted=true;return;}
    if(i<0||i>=commands.length||seen.has(i))return;
    const nextSeen=new Set(seen).add(i),c=commands[i];
    if(select(c)){
      if(conditions.length||effects.length)candidates.push({
        selection:{group:c.argShort,sector:c.argByte,selectionOffset:c.offset,
          selectionKind:c.op===SELECT_LIVES?"lives":"entities"},
        conditions,effects,reachability:"not-evaluated"});
      return;
    }
    if(c.op===LABEL&&blank(c)||c.op===0xf6){walk(i+1,conditions,effects,nextSeen);return;}
    if(c.op===JUMP_LABEL&&blank(c)&&labels.has(c.argShort)){
      walk(labels.get(c.argShort),conditions,effects,nextSeen);return;
    }
    if(c.op===0xab&&c.argByte===0&&c.argShort===0&&c.arg1===-1&&c.arg2===0&&c.trailingZero){
      walk(i+1,conditions,[...effects,{opcode:c.op,offset:c.offset,result:0,enter:-1}],nextSeen);
      return;
    }
    if(c.op!==CJUMP_VAR||!blank(c)||c.argShort<0||conditions.length>=4)return;
    // A reset may change a variable consulted by a subsequent dispatch.
    // Keep only paths whose predicates precede the reset effects.
    if(effects.length)return;
    let j=i+1;
    const cases=[];
    while(j<commands.length&&(commands[j].op===COND_EQUAL&&commands[j].argByte===0||
      commands[j].op===0xcd&&commands[j].argByte===2)){
      const b=commands[j++];
      if(b.arg2!==0||!b.trailingZero||!labels.has(b.argShort)||
        cases.some(x=>x.value===b.arg1))return;
      cases.push({value:b.arg1,offset:b.offset,label:b.argShort});
    }
    if(!cases.length||j>=commands.length||[0xcc,0xcd,0xce].includes(commands[j].op))return;
    for(const b of cases)walk(labels.get(b.label),[...conditions,{
      variableId:c.argShort,dispatchOffset:c.offset,conditionOffset:b.offset,
      operator:"eq",value:b.value}],effects,nextSeen);
    walk(j,[...conditions,{variableId:c.argShort,dispatchOffset:c.offset,
      operator:"not-in",values:cases.map(b=>b.value)}],effects,nextSeen);
  }
  walk(start,[],[],new Set());
  return exhausted?[]:candidates;
}
export function inspectArrivalDispatches(commands,variableId=GETOUT){
  const labels=new Map(),duplicates=new Set();
  commands.forEach((c,i)=>{
    if(c.op===LABEL&&blank(c)){
      if(labels.has(c.argShort))duplicates.add(c.argShort);
      else labels.set(c.argShort,i+1);
    }
  });
  for(const l of duplicates)labels.delete(l);
  const result=[];
  for(let i=0;i<commands.length;i++){
    const c=commands[i];
    if(c.op!==CJUMP_VAR||c.argShort!==variableId||!blank(c))continue;
    let j=i+1;
    const cases=[];
    let malformed=false;
    // ResolveJump accepts both COND_EQUAL and COND(JUDGE_EQ).
    const equality=b=>b.op===COND_EQUAL&&b.argByte===0||b.op===0xcd&&b.argByte===2;
    while(j<commands.length&&equality(commands[j])){
      const b=commands[j++];
      if(b.arg1<0||b.arg1>32767||b.arg2!==0||!b.trailingZero){malformed=true;break;}
      cases.push({sourceNativeMapId:b.arg1,label:b.argShort,conditionOffset:b.offset,
        selection:labels.has(b.argShort)?followSelection(commands,labels.get(b.argShort),labels):null,
        conditionalSelections:labels.has(b.argShort)?
          followConditionalSelections(commands,labels.get(b.argShort),labels):[]});
    }
    if(!cases.length||new Set(cases.map(b=>b.sourceNativeMapId)).size!==cases.length)continue;
    // ResolveJump returns the first non-comparison instruction when none
    // of the comparisons match. Do not treat mixed or malformed chains as
    // a default: CC/CD/CE may match values not listed in the equality cases.
    const complete=!malformed&&j<commands.length&&![0xcc,0xcd,0xce].includes(commands[j].op);
    const defaultSelection=complete?followSelection(commands,j,labels):null;
    result.push({dispatchOffset:c.offset,variableId,cases,
      reachability:"not-evaluated",defaultSelection,
      conditionalDefaultSelections:complete?followConditionalSelections(commands,j,labels):[],
      defaultExcludedSourceIds:complete?cases.map(b=>b.sourceNativeMapId):null});
  }
  return result;
}
/** Recover the variable index from the named native ScriptVarInfo table,
 * if the regional ROM retains its debug names. Each record is 16 bytes;
 * the name pointer sits at +12. Require the full surrounding ground-variable
 * sequence and the independent VERSION/CONDITION/SCENARIO prefix.
 */
export function locateGroundGetoutVariable(rom){
  const base=0x08000000,stride=16;
  const names=["GROUND_ENTER","GROUND_ENTER_LINK","GROUND_GETOUT","GROUND_MAP","GROUND_PLACE"];
  const matches=[];
  function nameAt(at){
    if(at<0||at+stride>rom.length)return null;
    const p=rom.readUInt32LE(at+12)-base;
    if(p<0||p>=rom.length)return null;
    const end=rom.indexOf(0,p);
    if(end<0||end-p>48)return null;
    return rom.toString("ascii",p,end);
  }
  const needle=Buffer.from("GROUND_GETOUT\0","ascii");
  for(let p=rom.indexOf(needle);p>=0;p=rom.indexOf(needle,p+1)){
    const ptr=Buffer.alloc(4);ptr.writeUInt32LE(base+p);
    for(let r=rom.indexOf(ptr);r>=0;r=rom.indexOf(ptr,r+1)){
      const row=r-12;
      if(row<32||row%4||row+48>rom.length)continue;
      if(!names.every((n,i)=>nameAt(row+(i-2)*stride)===n))continue;
      if(rom.readInt16LE(row)!==5||rom.readInt16LE(row+8)!==1)continue;
      for(let id=2;id<128&&row-id*stride>=0;id++){
        const at=row-id*stride;
        const prefixes=[["VERSION","CONDITION","SCENARIO_SELECT","SCENARIO_MAIN"],
          ["VERSION","CONDITION","LANG_MODE","SCENARIO_SELECT","SCENARIO_MAIN"]];
        if(prefixes.some(prefix=>prefix.every((n,i)=>nameAt(at+i*stride)===n)))
          matches.push({variableId:id,tableOffset:at,recordOffset:row,source:"native-named-script-variable-table"});
      }
    }
  }
  return matches.length===1?matches[0]:null;
}
/** Independent semantic fingerprints of the two root station scripts.
 * US reference ground_data_t01p02a_station.h / t01p03_station.h gives
 * the two previous-map equality branches and their sector selections.
 * Native IDs are from the already verified B24P map script table.
 * Only a unique variable matching BOTH maps is accepted; no best-score
 * guess, no activation of the conditional branches.
 */
export function calibrateArrivalVariable(rom,roots,table){
  if(table?.commandStride===16)return {variableId:GETOUT,source:"reference-us"};
  const native=locateGroundGetoutVariable(rom);
  if(native)return native;
  const rules=[
    {map:"WHISCASH_POND",cases:[[2,0,1],[8,0,2]]},
    {map:"PELIPPER_POST_OFFICE",cases:[[2,0,1],[6,0,2]]}
  ];
  const matches=rules.map(rule=>{
    const station=roots.find(x=>x.map===rule.map);
    if(!station)return [];
    const ids=[...new Set(station.commands.filter(c=>c.op===CJUMP_VAR&&blank(c)&&c.argShort>=0).map(c=>c.argShort))];
    return ids.filter(id=>inspectArrivalDispatches(station.commands,id).some(d=>
      rule.cases.every(([source,g,s])=>d.cases.some(c=>c.sourceNativeMapId===source&&
        c.selection?.group===g&&c.selection?.sector===s))));
  });
  const common=matches[0].filter(id=>matches[1].includes(id));
  return common.length===1?{variableId:common[0],source:"two-independent-native-arrival-fingerprints",matchedMaps:rules.map(r=>r.map)}:null;
}
export function buildGroundArrivalEvidence(rom,maps,table){
  const stride=table?.commandStride;
  if(![16,24].includes(stride)||!Array.isArray(table?.bindings))
    return {status:"unverified-navigation-profile",stations:[],edges:[],
      summary:{boundedStations:0,dispatches:0,explicitArrivalCases:0,directEdges:0,edgesWithArrivalEvidence:0}};
  const byHeader=new Map(maps.map(m=>[m.headerOffset,m]));
  const bindings=table.bindings;
  const stations=[],rootCommands=[];
  for(const m of maps)for(const g of m.groups)for(const s of g.sectors)for(const ref of s.stations){
    const decoded=readBoundedStationCommands(rom,ref,stride);
    if(g.group===0&&s.sector===0)rootCommands.push({map:m.id,scriptOffset:ref.scriptOffset,status:decoded.status,commands:decoded.commands});
    stations.push({map:m.id,headerOffset:m.headerOffset,group:g.group,sector:s.sector,
      scriptOffset:ref.scriptOffset,status:decoded.status,commands:decoded.commands});
  }
  const variable=calibrateArrivalVariable(rom,rootCommands,table);
  for(const station of stations){
    const m=byHeader.get(station.headerOffset);
    const placementsFor=selection=>selection?
      m.spawnCandidates.filter(p=>p.group===selection.group&&p.sector===selection.sector):[];
    const dispatches=(variable?inspectArrivalDispatches(station.commands,variable.variableId):[]).map(d=>({...d,
      cases:d.cases.map(c=>({...c,placements:placementsFor(c.selection),
        conditionalSelections:c.conditionalSelections.map(q=>({...q,placements:placementsFor(q.selection)}))})),
      defaultPlacements:placementsFor(d.defaultSelection),
      conditionalDefaultSelections:d.conditionalDefaultSelections.map(q=>({...q,placements:placementsFor(q.selection)}))}));
    station.dispatches=dispatches;
    // A root script without a previous-map test may select one player
    // placement sector for all entries (e.g. a building interior).
    // Keep this weaker evidence distinct: calls, other variables and
    // scenario branches are NOT evaluated and may change reachability.
    station.rootSelectionCandidate=null;
    if(variable&&station.group===0&&station.sector===0&&station.status==="bounded"&&
      !station.commands.some(c=>c.argShort===variable.variableId&&
        (c.op===CJUMP_VAR||c.op>=0xb0&&c.op<=0xbf))){
      const selections=station.commands.filter(select).map(c=>({
        group:c.argShort,sector:c.argByte,selectionOffset:c.offset,
        selectionKind:c.op===SELECT_LIVES?"lives":"entities"}));
      const unique=new Map(selections.map(c=>[c.group+":"+c.sector,c]));
      if(unique.size===1){
        const selection=[...unique.values()][0],placements=placementsFor(selection);
        if(placements.length)station.rootSelectionCandidate={selection,placements,
          reachability:"not-evaluated"};
      }
    }
    // Preserve the bounded selection instructions for downstream actor evidence,
    // including rejected operands. Do not retain the entire script in the report.
    station.selectionCommands=station.commands.filter(c=>c.op===SELECT_ENTITIES||c.op===SELECT_LIVES);
    delete station.commands;
  }
  const edges=[];
  for(const m of maps)for(const g of m.groups)for(const s of g.sectors)for(const e of s.events){
    const t=e.transition;
    if(t?.status!=="direct-request")continue;
    const dest=bindings.find(b=>b.nativeMapId===t.targetMapId);
    const target=dest&&byHeader.get(dest.headerOffset);
    const sourceIds=bindings.filter(b=>b.headerOffset===m.headerOffset).map(b=>b.nativeMapId);
    const arrivals=[];
    const fallbackArrivals=[],rootArrivals=[],conditionalArrivals=[];
    if(target)for(const st of stations.filter(st=>st.headerOffset===target.headerOffset)){
      const provenance={stationGroup:st.group,stationSector:st.sector,scriptOffset:st.scriptOffset};
      for(const d of st.dispatches){
        for(const c of d.cases){
          if(!sourceIds.includes(c.sourceNativeMapId))continue;
          for(const q of c.conditionalSelections)if(q.placements.length)
            conditionalArrivals.push({...provenance,sourceNativeMapId:c.sourceNativeMapId,
              dispatchOffset:d.dispatchOffset,conditionOffset:c.conditionOffset,
              ...q,kind:"conditional-explicit-equality"});
          if(!c.placements.length)continue;
          arrivals.push({...provenance,sourceNativeMapId:c.sourceNativeMapId,
            dispatchOffset:d.dispatchOffset,conditionOffset:c.conditionOffset,
            selection:c.selection,placements:c.placements,kind:"explicit-equality"});
        }
        if(d.defaultSelection&&d.defaultPlacements.length&&Array.isArray(d.defaultExcludedSourceIds))
          for(const sourceNativeMapId of sourceIds){
            if(d.defaultExcludedSourceIds.includes(sourceNativeMapId))continue;
            fallbackArrivals.push({...provenance,sourceNativeMapId,
              dispatchOffset:d.dispatchOffset,conditionOffset:null,
              excludedSourceIds:d.defaultExcludedSourceIds,selection:d.defaultSelection,
              placements:d.defaultPlacements,kind:"comparison-fallthrough"});
          }
        if(Array.isArray(d.defaultExcludedSourceIds))
          for(const sourceNativeMapId of sourceIds){
            if(d.defaultExcludedSourceIds.includes(sourceNativeMapId))continue;
            for(const q of d.conditionalDefaultSelections)if(q.placements.length)
              conditionalArrivals.push({...provenance,sourceNativeMapId,
                dispatchOffset:d.dispatchOffset,conditionOffset:null,
                excludedSourceIds:d.defaultExcludedSourceIds,...q,kind:"conditional-fallthrough"});
          }
      }
      if(st.rootSelectionCandidate)for(const sourceNativeMapId of sourceIds)
        rootArrivals.push({...provenance,sourceNativeMapId,
          ...st.rootSelectionCandidate,kind:"unique-root-selection"});
    }
    const hasExplicit=arrivals.length>0;
    // Preserve explicit evidence and only fill missing source aliases.
    // Never replace an explicit case with a guessed default.
    const explicitIds=new Set(arrivals.map(a=>a.sourceNativeMapId));
    arrivals.push(...fallbackArrivals.filter(a=>!explicitIds.has(a.sourceNativeMapId)));
    // Root-only evidence is deliberately separate from arrivalEvidence:
    // it is not tied to a particular previous-map branch.
    // Nested paths fill only previously unresolved edges; existing stronger
    // evidence is preserved, and conditions remain unevaluated.
    const conditionalOnly=!arrivals.length&&!rootArrivals.length&&conditionalArrivals.length>0;
    if(conditionalOnly)arrivals.push(...conditionalArrivals);
    const arrivalStatus=hasExplicit?"explicit-case-candidate":
      conditionalOnly?"conditional-case-candidate":arrivals.length?"fallthrough-case-candidate":
      rootArrivals.length?"root-selection-candidate":"unresolved";
    edges.push({sourceMap:m.id,sourceNativeMapIds:sourceIds,sourceGroup:g.group,
      sourceSector:s.sector,eventOffset:e.offset,position:e.position,width:e.width,height:e.height,
      targetNativeMapId:t.targetMapId,targetMap:dest?.id??null,
      arrivalEvidence:arrivals,rootSelectionEvidence:rootArrivals,
      conditionalSelectionEvidence:conditionalArrivals,arrivalStatus,
      enabled:false});
  }
  const dispatches=stations.flatMap(s=>s.dispatches);
  return {status:"static-evidence-only",variableCalibration:variable,
    diagnostics:{rootCommandColumns:["offset","opcode","argByte","argShort","arg1","arg2","trailingZero"],
      rootStations:rootCommands.map(s=>({...s,commands:s.commands.map(c=>[c.offset,c.op,c.argByte,c.argShort,c.arg1,c.arg2,c.trailingZero])}))},
    stations,edges,summary:{
    boundedStations:stations.filter(s=>s.status==="bounded").length,
    stationCount:stations.length,dispatches:dispatches.length,
    explicitArrivalCases:dispatches.flatMap(d=>d.cases).filter(c=>c.placements.length).length,
    defaultArrivalCases:dispatches.filter(d=>d.defaultPlacements.length).length,
    directEdges:edges.length,edgesWithArrivalEvidence:edges.filter(e=>e.arrivalEvidence.length).length,
    edgesWithExplicitEvidence:edges.filter(e=>e.arrivalStatus==="explicit-case-candidate").length,
    edgesWithFallthroughOnly:edges.filter(e=>e.arrivalStatus==="fallthrough-case-candidate").length,
    edgesWithRootOnly:edges.filter(e=>e.arrivalStatus==="root-selection-candidate").length,
    edgesWithConditionalOnly:edges.filter(e=>e.arrivalStatus==="conditional-case-candidate").length,
    unresolvedEdges:edges.filter(e=>e.arrivalStatus==="unresolved").length},
    note:"Explicit previous-map equality branches, verified local comparison fallthrough, nested conditional candidates and separate root-only candidates. Native variable identity calibrated where possible; scenario reachability, collisions, graphical bindings and activation not certified. No arrival or transition enabled."};
}
