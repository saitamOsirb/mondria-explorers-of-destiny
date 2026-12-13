import { decodeGroundScriptHeader } from "./ground-navigation-reader.mjs";
import { readBoundedStationCommands } from "./ground-arrival-reader.mjs";
import { recoverB24PSubstation, verifyB24PMap221 } from "./ground-substation-recovery.mjs";
import { describeGroundCinematic, summarizeGroundCinematicPlans } from "./ground-cinematic-plan.mjs";
import { buildGroundCueEvidence, summarizeGroundCueEvidence } from "./ground-cue-evidence.mjs";
import { describeConditionalGroundCinematic, summarizeConditionalGroundCinematics } from "./ground-cinematic-conditional.mjs";

// Reference: pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8,
// ground_script.c (Map/Group/SectorValueOrDefault), ground_map.c
// (GroundMap_GetStationScript, GetAdjustedGroundMap).
// Native pointer-table membership and script execution are separate claims.
export function inspectSubstationTarget(rom,maps,table,terminal){
  const rawMap=terminal.arg1,rawGroup=terminal.argShort,rawSector=terminal.argByte;
  const sector=Number.isInteger(rawSector)&&rawSector>=0&&rawSector<=255?(rawSector<<24)>>24:null;
  const out={mapIdRaw:rawMap,groupRaw:rawGroup,sectorRaw:rawSector,sectorSigned:sector,
    status:"unresolved-substation",headerOffset:null,station:null,active:false};
  if(!Number.isInteger(rawMap)||rawMap<0||rawMap>32767||
    !Number.isInteger(rawGroup)||rawGroup<0||sector===null||sector<0||terminal.arg2!==0)
    return {...out,status:"requires-runtime-ground-context"};
  if(table?.profile!=="B24P-split-town-and-base"||table.commandStride!==24||
    !Number.isInteger(table.offset)||!Array.isArray(table.bindings))
    return {...out,status:"unverified-regional-map-table"};
  const bindings=table.bindings.filter(b=>b.nativeMapId===rawMap);
  if(bindings.length>1)return {...out,status:"ambiguous-native-map-binding"};
  const binding=bindings[0];
  let header=null,headerOffset=null,verified=false;
  if(binding){
    headerOffset=binding.headerOffset;
    header=maps.find(m=>m.headerOffset===headerOffset);
    verified=!!header;
  }else{
    // Beyond the independently verified prefix: inspect the candidate
    // pointer only, never promote it to a verified map-table member.
    const at=table.offset+rawMap*4;
    if(at<0||at+4>rom.length)return {...out,status:"candidate-slot-out-of-rom"};
    const word=rom.readUInt32LE(at);
    headerOffset=word-0x08000000;
    if(headerOffset<0||headerOffset%4!==0||headerOffset+12>rom.length)
      return {...out,status:"invalid-candidate-map-pointer",slotOffset:at,pointerRaw:word};
    try{header=decodeGroundScriptHeader(rom,headerOffset,24);}
    catch(e){return {...out,status:"invalid-candidate-map-header",slotOffset:at,headerOffset,error:String(e.message??e)};}
  }
  if(!header)return {...out,status:"missing-verified-map-header",headerOffset};
  // EU aliases share a script header but can select different graphics.
  // Do not infer BASE_KIND/BASE_LEVEL or postgame quest values.
  const adjustment=rawMap===3?"postgame-pond-alias":rawMap===10||rawMap===13?"team-base-kind-level":null;
  const aliases=adjustment==="postgame-pond-alias"?[3,4]:adjustment==="team-base-kind-level"?
    Array.from({length:48},(_,i)=>rawMap+Math.floor(i/3)*6+i%3):[];
  const sharedHeader=aliases.length>0&&aliases.every(id=>{
    const found=table.bindings.filter(b=>b.nativeMapId===id);
    return found.length===1&&found[0].headerOffset===headerOffset;
  });
  const group=header.groups.find(g=>g.group===rawGroup);
  const target=group?.sectors.find(s=>s.sector===sector);
  const ref=target?.stations?.[0];
  const common={...out,headerOffset,headerVerified:verified,adjustment,
    adjustedAliasesShareHeader:sharedHeader,groupCount:header.groups.length,
    sectorCount:group?.sectors.length??0};
  if(!ref)return {...common,status:verified?"missing-station-in-verified-header":"missing-station-in-candidate-header"};
  const standard=readBoundedStationCommands(rom,ref,24);
  const recovered=standard.status==="bounded"?null:recoverB24PSubstation(rom,ref,{
    map:rawMap,group:rawGroup,sector,header:headerOffset,stride:24
  });
  const decoded=recovered??standard;
  const extendedVerified=!verified&&rawMap===221&&verifyB24PMap221(rom,table,header,recovered);
  verified=verified||extendedVerified;
  const cinematicPlan=verified&&(!adjustment||sharedHeader)?describeGroundCinematic(rom,decoded,{
    map:rawMap,group:rawGroup,sector,stride:24
  }):null;
  return {...common,headerVerified:verified,
    ...(extendedVerified?{headerVerification:"B24P-observed-table-tail-and-self-selecting-station"}:{}),
    status:verified?adjustment&&!sharedHeader?"requires-adjusted-map-context":"verified-station-reference":
    "candidate-station-reference",station:{refOffset:ref.refOffset,scriptOffset:ref.scriptOffset,type:ref.type,
      scriptStatus:decoded.status,commandCount:decoded.commands.length,
      boundaryOffset:decoded.boundaryOffset??(decoded.status==="bounded"?ref.refOffset:null),
      recovery:decoded.recovery??null,localizedMessageStatus:decoded.localizedMessageStatus??[],
      cinematicPlan,cueEvidence:buildGroundCueEvidence(rom,header,cinematicPlan),
      conditionalCinematicPlan:describeConditionalGroundCinematic(rom,header,cinematicPlan,decoded.commands),
      opcodeCounts:Object.fromEntries([...new Set(decoded.commands.map(c=>c.op))].map(op=>[op,decoded.commands.filter(c=>c.op===op).length])),
      terminalOpcode:decoded.commands.at(-1)?.op??null},active:false};
}

export function buildGroundSubstationEvidence(rom,maps,table,rescueFlow){
  const sites=new Map();
  for(const root of rescueFlow?.compositions??[])for(const route of root.routes??[]){
    const t=route.terminal;
    if(t?.kind!=="substation-execution-boundary")continue;
    const source=route.segments.at(-1)?.functionId??null;
    const key=[source,t.commandOffset,t.arg1,t.argShort,t.argByte,t.arg2].join(":");
    if(!sites.has(key))sites.set(key,{sourceFunctionId:source,commandOffset:t.commandOffset,
      continuationOffset:t.continuationOffset,routeCount:0,
      ...inspectSubstationTarget(rom,maps,table,t)});
    sites.get(key).routeCount++;
  }
  const entries=[...sites.values()],statusCounts={};
  for(const site of entries)statusCounts[site.status]=(statusCounts[site.status]??0)+site.routeCount;
  return {status:"offline-substation-target-evidence",active:false,entries,statusCounts,
    cinematicAudit:summarizeGroundCinematicPlans(entries),
    conditionalCinematicAudit:summarizeConditionalGroundCinematics(entries),
    cueAudit:summarizeGroundCueEvidence(entries),
    summary:{sites:entries.length,routes:entries.reduce((n,s)=>n+s.routeCount,0),
      verifiedRoutes:statusCounts["verified-station-reference"]??0,
      candidateRoutes:statusCounts["candidate-station-reference"]??0,
      boundedRoutes:entries.filter(s=>s.station?.scriptStatus==="bounded").reduce((n,s)=>n+s.routeCount,0),
      recoveredRoutes:entries.filter(s=>s.station?.recovery==="native-substation-exact-fingerprint").reduce((n,s)=>n+s.routeCount,0),
      extendedVerifiedRoutes:entries.filter(s=>s.headerVerification==="B24P-observed-table-tail-and-self-selecting-station").reduce((n,s)=>n+s.routeCount,0),
      unresolvedRoutes:entries.filter(s=>s.status!=="verified-station-reference").reduce((n,s)=>n+s.routeCount,0)},
    note:"Verified regional prefix and targeted map 221 corroboration only. Other later slots remain structural candidates. No substation execution, state-5 restoration, map change or gameplay activation."};
}
