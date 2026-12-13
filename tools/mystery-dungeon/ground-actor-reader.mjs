import { REFERENCE_MONSTER_NAMES } from "./ground-monster-reference.mjs";

// Reference: pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8,
// src/ground_lives.c and data/data_8115F5C_3_.s. GroundLiveTypeData
// is 12 bytes; require the native role prefix and bounded shared pointer.
const STRIDE=12,BASE=0x08000000;
const expectedType=id=>id<4?1:id<10?2:id<30?3:5;
const anchors=[8,9,52,108,413,97,164,11,413,40,304,304,304,304,184,0,12,10];
export function locateGroundActorTable(rom){
  const candidates=[],accepted=[];
  for(let at=0;at+37*STRIDE<=rom.length;at+=4){
    if(rom.readUInt32LE(at)!==1||rom.readUInt32LE(at+8)!==0x102||
      rom.readUInt32LE(at+12)!==1||rom.readUInt32LE(at+48)!==2||
      rom.readUInt32LE(at+120)!==3)continue;
    const raw=rom.readUInt32LE(at+4),end=raw-BASE;
    if(end<at+37*STRIDE||end+4>rom.length)continue;
    const prefix=Array.from({length:37},(_,id)=>{
      const p=at+id*STRIDE;
      return rom.readUInt16LE(p)===expectedType(id)&&
        rom.readUInt16LE(p+2)===(id===9?94:0)&&rom.readUInt32LE(p+4)===raw&&
        rom.readUInt32LE(p+8)===0x102;
    }).filter(Boolean).length;
    if(prefix!==37)continue;
    const count=(end-at)/STRIDE,marker=rom.readUInt32LE(end);
    const bounded=Number.isInteger(count)&&count>=37+anchors.length&&count<=256;
    const anchorMatches=bounded?anchors.filter((species,i)=>
      rom.readUInt16LE(at+(37+i)*STRIDE+2)===species).length:0;
    let validRows=0;
    const rows=bounded?Array.from({length:count},(_,id)=>{
      const p=at+id*STRIDE;
      const type=rom.readUInt16LE(p),speciesId=rom.readUInt16LE(p+2),flags=rom.readUInt32LE(p+8);
      if(type===expectedType(id)&&speciesId<REFERENCE_MONSTER_NAMES.length&&
        rom.readUInt32LE(p+4)===raw&&[0x102,0x103].includes(flags))validRows++;
      return {actorId:id,tableOffset:p,type,speciesId,sharedPointer:raw,flagsRaw:flags};
    }):[];
    candidates.push({offset:at,end,count,prefixMatches:prefix,anchorMatches,validRows,marker});
    if(bounded&&marker===0x2d&&anchorMatches===anchors.length&&validRows===count)accepted.push({offset:at,rows});
  }
  return {status:accepted.length===1?"verified-native-actor-table":
    accepted.length?"ambiguous-actor-table":"unverified-actor-table",
    offset:accepted.length===1?accepted[0].offset:null,
    rows:accepted.length===1?accepted[0].rows:[],candidates:candidates.slice(0,32)};
}

export function describeGroundActor(actorId,catalog){
  const row=catalog?.status==="verified-native-actor-table"?catalog.rows.find(r=>r.actorId===actorId):null;
  if(!row)return {actorId,status:"unverified-actor",role:null,speciesId:null,speciesName:null};
  const role=actorId===0?"controlled-player":actorId<=3?"player-or-leader":
    actorId<=8?"partner-slot":actorId===9?"unsupported-partner-slot":
    actorId<=13?"recruited-team-slot":actorId<=29?"friend-area-slot":
    actorId<=31?"rescue-mission-slot":actorId===32?"new-friend":
    actorId<=35?"leader-or-partner-slot":actorId===36?"random-starter":null;
  const common={actorId,actorType:row.type,tableOffset:row.tableOffset,rawSpeciesId:row.speciesId};
  if(role)return {...common,status:"dynamic-actor",role,speciesId:null,speciesName:null};
  if(row.type!==5||row.speciesId===0||!REFERENCE_MONSTER_NAMES[row.speciesId])
    return {...common,status:"unresolved-species",role:null,speciesId:null,speciesName:null};
  return {...common,status:"fixed-species-candidate",role:"script-actor",speciesId:row.speciesId,
    speciesName:REFERENCE_MONSTER_NAMES[row.speciesId],nameSource:"reference-PMD-Red-monster-constants"};
}

export function annotateGroundActors(maps,catalog){
  const usage=new Map(),statuses={};
  let placements=0;
  for(const m of maps)for(const g of m.groups)for(const s of g.sectors)for(const live of s.lives??[]){
    const actor=describeGroundActor(live.kind,catalog);
    live.actor=actor;
    placements++;
    statuses[actor.status]=(statuses[actor.status]??0)+1;
    if(!usage.has(live.kind))usage.set(live.kind,{...actor,placements:0,maps:[]});
    const record=usage.get(live.kind);
    record.placements++;
    if(!record.maps.includes(m.id))record.maps.push(m.id);
  }
  const actors=[...usage.values()].sort((a,b)=>a.actorId-b.actorId);
  return {status:catalog.status,offset:catalog.offset,tableRows:catalog.rows,
    diagnostics:catalog.candidates,actors,
    summary:{actorTableStatus:catalog.status,actorTableRows:catalog.rows.length,
      actorPlacementRecords:placements,distinctActorKinds:actors.length,
      fixedSpeciesPlacements:statuses["fixed-species-candidate"]??0,
      dynamicActorPlacements:statuses["dynamic-actor"]??0,
      unresolvedActorPlacements:(statuses["unresolved-species"]??0)+(statuses["unverified-actor"]??0),
      distinctFixedSpecies:new Set(actors.filter(a=>a.status==="fixed-species-candidate").map(a=>a.speciesId)).size},
    note:"Species labels are reference PMD internal IDs, not National Dex IDs. No individual NPC name, sprite, dialogue or scenario activation is certified."};
}

/**
 * Index static actor occurrences by native header/group/sector and corroborated
 * SELECT_ENTITIES (0x0c) and SELECT_LIVES (0x0d) in bounded station scripts.
 * pret/pmd-red src/ground_script.c: both call GroundLives_Select.
 * Presence in every declared sector is NOT persistence at runtime: scripts
 * can select, remove or replace actors. No control-flow reachability is implied.
 */
// Reference: GroupValueOrDefault and SectorValueOrDefault in ground_script.c;
// GroundMap_GetStationScript in ground_map.c initializes the script context
// with its owning group/sector. A negative signed operand uses that context.
// This resolves a station-entry candidate, not the mutable runtime context.
export function resolveActorSelectionOperands(command,station){
  const rawGroup=command.argShort,rawSector=command.argByte;
  if(!Number.isInteger(rawGroup)||rawGroup< -32768||rawGroup>32767||
    !Number.isInteger(rawSector)||rawSector<0||rawSector>255)return null;
  const signedSector=rawSector>=128?rawSector-256:rawSector;
  const relativeGroup=rawGroup<0,relativeSector=signedSector<0;
  const group=relativeGroup?station.group:rawGroup;
  const sector=relativeSector?station.sector:signedSector;
  if(!Number.isInteger(group)||group<0||!Number.isInteger(sector)||sector<0)return null;
  return {group,sector,rawGroup,rawSector,signedSector,relativeGroup,relativeSector,
    resolution:relativeGroup||relativeSector?"station-entry-context-candidate":"absolute-operands"};
}
export function buildGroundActorScenarioEvidence(maps,stations=[]){
  const byHeader=new Map(maps.map(m=>[m.headerOffset,m]));
  const sites=new Map(),key=(header,group,sector)=>[header,group,sector].join(":");
  const rejectedSelections=[];
  const selectionOpcodeCounts={entities:0,lives:0};
  let boundedStationCount=0,stationsWithSelectionCommands=0;
  for(const station of stations){
    if(station.status!=="bounded"||!byHeader.has(station.headerOffset))continue;
    const map=byHeader.get(station.headerOffset);
    if(!map.groups.some(g=>g.group===station.group&&g.sectors.some(s=>s.sector===station.sector)))continue;
    boundedStationCount++;
    const commands=(station.selectionCommands??station.commands??[]).filter(c=>c.op===0x0c||c.op===0x0d);
    if(commands.length)stationsWithSelectionCommands++;
    for(const c of commands){
      const selectionKind=c.op===0x0c?"entities":"lives";
      selectionOpcodeCounts[selectionKind]++;
      const operands=resolveActorSelectionOperands(c,station);
      const group=map.groups.find(g=>g.group===operands?.group);
      const sector=group?.sectors.find(s=>s.sector===operands?.sector);
      const site={stationGroup:station.group,stationSector:station.sector,
        scriptOffset:station.scriptOffset,commandOffset:c.offset,
        targetGroup:c.argShort,targetSector:c.argByte,opcode:c.op,selectionKind,
        resolvedGroup:operands?.group??null,resolvedSector:operands?.sector??null,
        operandResolution:operands,scope:"station-header-candidate",reachability:"not-evaluated",active:false};
      if(!sector||c.arg1!==0||c.arg2!==0||c.trailingZero!==true||
        !Number.isInteger(c.offset)||!Number.isInteger(station.scriptOffset)){
        rejectedSelections.push({...site,headerOffset:map.headerOffset,map:map.id,
          reason:!operands?"invalid-selection-operands":
            c.arg1!==0||c.arg2!==0||c.trailingZero!==true?"unsupported-selection-payload":
            !Number.isInteger(c.offset)||!Number.isInteger(station.scriptOffset)?"missing-selection-provenance":
            "target-sector-not-declared"});
        continue;
      }
      // Attach previously decoded branch evidence only when the exact
      // instruction and target match. No claim of exhaustive path coverage.
      const matches=q=>q?.selectionOffset===c.offset&&q.group===c.argShort&&q.sector===c.argByte&&q.selectionKind===selectionKind;
      const branchEvidence=[];
      for(const d of station.dispatches??[]){
        const common={dispatchOffset:d.dispatchOffset,variableId:d.variableId,reachability:"not-evaluated"};
        for(const b of d.cases??[]){
          const previous={...common,sourceNativeMapId:b.sourceNativeMapId,conditionOffset:b.conditionOffset};
          if(matches(b.selection))branchEvidence.push({...previous,kind:"previous-map-equality"});
          for(const q of b.conditionalSelections??[])if(matches(q.selection))
            branchEvidence.push({...previous,kind:"previous-map-conditional",conditions:q.conditions,effects:q.effects});
        }
        if(matches(d.defaultSelection))branchEvidence.push({...common,kind:"comparison-fallthrough",excludedSourceIds:d.defaultExcludedSourceIds});
        for(const q of d.conditionalDefaultSelections??[])if(matches(q.selection))
          branchEvidence.push({...common,kind:"conditional-fallthrough",excludedSourceIds:d.defaultExcludedSourceIds,conditions:q.conditions,effects:q.effects});
      }
      site.branchEvidence=branchEvidence;
      const k=key(map.headerOffset,group.group,sector.sector);
      if(!sites.has(k))sites.set(k,[]);
      sites.get(k).push(site);
    }
  }
  let placementCount=0,placementsWithSelection=0,sectorCount=0,sectorsWithSelection=0,
    sameSectorDuplicateKinds=0;
  const headers=maps.map(m=>({map:m.id,headerOffset:m.headerOffset,groups:m.groups.map(g=>{
    const usage=new Map();
    for(const s of g.sectors)for(const live of s.lives??[]){
      if(!usage.has(live.kind))usage.set(live.kind,new Set());
      usage.get(live.kind).add(s.sector);
    }
    const sectors=g.sectors.map(s=>{
      sectorCount++;
      const selectionSites=sites.get(key(m.headerOffset,g.group,s.sector))??[];
      if(selectionSites.length)sectorsWithSelection++;
      const counts=new Map();
      for(const live of s.lives??[])counts.set(live.kind,(counts.get(live.kind)??0)+1);
      sameSectorDuplicateKinds+=[...counts.values()].filter(n=>n>1).length;
      const placements=(s.lives??[]).map(live=>{
        placementCount++;
        if(selectionSites.length)placementsWithSelection++;
        const seen=[...usage.get(live.kind)].sort((a,b)=>a-b);
        const coverage=g.sectors.length===1?"single-declared-sector":
          seen.length===g.sectors.length?"all-declared-group-sectors":"subset-of-group-sectors";
        const scenario={group:g.group,sector:s.sector,coverage,declaredSectorCount:g.sectors.length,
          observedSectors:seen,sameSectorOccurrences:counts.get(live.kind),
          selectionSiteCount:selectionSites.length,
          relativeSelectionSiteCount:selectionSites.filter(site=>site.operandResolution.resolution==="station-entry-context-candidate").length,
          branchEvidenceSiteCount:selectionSites.filter(site=>site.branchEvidence.length).length,activation:"not-evaluated",active:false};
        live.actorScenario=scenario;
        return {actorId:live.kind,sourceOffset:live.offset,actor:live.actor??null,
          position:live.position??null,directionRaw:live.directionRaw??null,
          widthRaw:live.widthRaw??null,heightRaw:live.heightRaw??null,
          scriptOffsets:[...(live.scriptOffsets??[])],...scenario};
      });
      return {sector:s.sector,selectionSites,placements,active:false};
    });
    return {group:g.group,sectors,active:false};
  })}));
  return {status:"static-scenario-evidence-only",headers,rejectedSelections,
    summary:{actorBoundedStations:boundedStationCount,actorStationsWithSelectionCommands:stationsWithSelectionCommands,
      actorSelectionOpcodes:selectionOpcodeCounts,
      actorRelativeSelectionSites:[...sites.values()].flat().filter(site=>site.operandResolution.resolution==="station-entry-context-candidate").length,
      actorAbsoluteSelectionSites:[...sites.values()].flat().filter(site=>site.operandResolution.resolution==="absolute-operands").length,
      actorSelectionSitesWithBranchEvidence:[...sites.values()].flat().filter(site=>site.branchEvidence.length).length,
      actorScenarioPlacements:placementCount,actorPlacementsWithSelectionSite:placementsWithSelection,
      actorScenarioSectors:sectorCount,actorSectorsWithSelectionSite:sectorsWithSelection,
      actorSelectionSites:[...sites.values()].reduce((sum,list)=>sum+list.length,0),
      actorRejectedSelectionSites:rejectedSelections.length,actorSameSectorDuplicateKinds:sameSectorDuplicateKinds},
    note:"Bounded SELECT_ENTITIES and SELECT_LIVES references associated with station-header candidates; negative operands are resolved against the owning station entry group/sector only; mutable current-map/script context and runtime reachability are not evaluated. Branch evidence is partial and does not certify narrative activation, persistence or dialogue. All occurrences are inactive."};
}
