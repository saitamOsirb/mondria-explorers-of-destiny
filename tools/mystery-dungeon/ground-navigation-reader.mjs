/**
 * Recover local ground script metadata from an owner's GBA ROM.
 * Format references: pret/pmd-red include/structs/str_ground_script.h,
 * include/ground_script.h, src/ground_event.c, src/ground_script.c and
 * src/map_script_table.c. Anchors are geometry-only reference fingerprints
 * from the corresponding ground_data_*_station.h; no US ROM offsets assumed.
 * Do not execute scripts, export dialogue, or install unverified warps.
 */
import { buildGroundArrivalEvidence } from "./ground-arrival-reader.mjs";
const BASE=0x08000000;
const TOWN=[
  {id:"SQUARE",mapId:0,groups:2,sectors:9,events:[[6,12,0,24],[12,6,54,105],[6,12,138,30]]},
  {id:"POKEMON_SQUARE",mapId:1,groups:53,sectors:9,events:[[3,12,0,35],[15,6,57,0],[3,12,117,34],[9,3,63,87]]},
  {id:"WHISCASH_POND",mapId:2,groups:31,sectors:3,events:[[9,3,24,75]]},
  {id:"PELIPPER_POST_OFFICE",mapId:4,groups:30,sectors:5,events:[[3,66,0,0],[3,3,48,31]]},
  {id:"PELIPPER_POST_OFFICE_INSIDE",mapId:5,groups:6,sectors:2,events:[[8,3,29,48]]},
  {id:"MAKUHITA_DOJO",mapId:6,groups:6,sectors:4,events:[[16,6,38,0]]},
  {id:"LUMINOUS_CAVE",mapId:8,groups:2,sectors:2,events:[[9,3,21,30]]},
  {id:"TEAM_BASE_OUTSIDE",mapId:9,groups:91,sectors:8,events:[[3,12,66,37],[3,12,0,39],[23,3,24,66],[3,3,33,24]]},
  {id:"TEAM_BASE_INSIDE",mapId:12,groups:47,sectors:3,events:[[6,3,27,48],[6,3,27,28]]}
];
export const GROUND_NAVIGATION_ANCHORS=Object.freeze(TOWN);
function inRange(rom,at,n){return Number.isInteger(at)&&at>=0&&n>=0&&at+n<=rom.length;}
function u32(rom,at){if(!inRange(rom,at,4))throw Error("Truncated ground structure");return rom.readUInt32LE(at);}
function ptr(rom,at,n=1){
  const raw=u32(rom,at),p=raw-BASE;
  if(!inRange(rom,p,n)||p%4)throw Error("Invalid ground structure pointer at "+at);
  return p;
}
function refs(rom,offset){
  const needle=Buffer.alloc(4);needle.writeUInt32LE(BASE+offset);
  const found=[];
  for(let p=rom.indexOf(needle);p>=0;p=rom.indexOf(needle,p+1)){
    if(p%4===0)found.push(p);
  }
  return found;
}
function arrayAt(rom,at,stride,max){
  const count=u32(rom,at),raw=u32(rom,at+4);
  if(count>max)throw Error("Unreasonable ground record count");
  if(!count){if(raw!==0)throw Error("Non-null empty ground array");return [];}
  const start=ptr(rom,at+4,count*stride);
  return Array.from({length:count},(_,i)=>start+i*stride);
}
export function decodeCompactGroundPosition(rom,at){
  if(!inRange(rom,at,4))throw Error("Truncated CompactPos");
  const [xTiles,yTiles,xFlags,yFlags]=rom.subarray(at,at+4);
  const pixel=(tile,flags)=>flags&4?null:tile*8+(flags&2?4:0);
  return {xTiles,yTiles,xFlags,yFlags,x:pixel(xTiles,xFlags),y:pixel(yTiles,yFlags)};
}
/** Only recognize a transition if the complete straight-line script has
 * exactly one ground request, preceded solely by optional debug records,
 * followed by HALT/RET. Conditional and indirect scripts remain unresolved. */
export function readGroundExitScript(rom,start,stride=16){
  if(![16,24].includes(stride))throw Error("Unsupported ground command stride");
  const prefix=[];
  for(let i=0;i<64;i++){
    const at=start+i*stride;
    if(!inRange(rom,at,stride))break;
    const op=rom[at],argByte=rom[at+1],argShort=rom.readInt16LE(at+2);
    const arg1=rom.readInt32LE(at+4),arg2=rom.readInt32LE(at+8);
    const trailingZero=rom.subarray(at+12,at+stride).every(b=>b===0);
    prefix.push({offset:at,op,argByte,argShort,arg1,arg2,trailingZero});
    if(op===0xef||op===0xf0){
      const commands=prefix.filter(c=>c.op!==0xf6);
      const c=commands[0];
      const terminal=commands.at(-1);
      const validTerminal=terminal.argByte===0&&terminal.argShort===0&&terminal.arg1===0&&terminal.arg2===0&&terminal.trailingZero;
      if(commands.length===1&&c.op===0xef&&validTerminal)
        return {status:"no-ground-request",prefix};
      if(commands.length===2&&c.op===1&&c.arg1>=0&&c.arg1<=32767&&
        c.arg2===0&&c.trailingZero&&validTerminal)
        return {status:"direct-request",targetMapId:c.arg1,requestMode:c.argByte,
          requestArgument:c.argShort,prefix};
      return {status:"requires-script-interpreter",prefix};
    }
    if(op>0xf6)break;
  }
  return {status:"requires-script-interpreter",prefix};
}
function scriptRef(rom,at){
  const id=rom.readInt16LE(at),type=rom.readInt16LE(at+2);
  if(type<0||type>12)throw Error("Invalid ScriptRef type");
  return {id,type,refOffset:at,scriptOffset:ptr(rom,at+8,16)};
}
function readEvent(rom,at,stride=16){
  const position=decodeCompactGroundPosition(rom,at+4);
  const ref=scriptRef(rom,ptr(rom,at+8,12));
  const width=rom[at]*8,height=rom[at+1]*8;
  if(!width||!height)throw Error("Empty ground event");
  return {offset:at,position,width,height,ref,
    transition:ref.type===2?readGroundExitScript(rom,ref.scriptOffset,stride):null};
}
function readEntity(rom,at,scriptCount){
  const scriptOffsets=Array.from({length:scriptCount},(_,i)=>
    u32(rom,at+8+i*4)===0?null:ptr(rom,at+8+i*4,16));
  return {offset:at,kind:rom[at],directionRaw:rom[at+1],
    widthRaw:rom[at+2],heightRaw:rom[at+3],
    position:decodeCompactGroundPosition(rom,at+4),scriptOffsets};
}
export function decodeGroundScriptHeader(rom,headerOffset,stride=16){
  const groups=arrayAt(rom,headerOffset,8,256).map((at,group)=>
    ({group,sectors:arrayAt(rom,at,40,128).map((s,sector)=>({
      group,sector,
      lives:arrayAt(rom,s,24,256).map(p=>readEntity(rom,p,4)),
      objects:arrayAt(rom,s+8,24,256).map(p=>readEntity(rom,p,4)),
      effects:arrayAt(rom,s+16,12,256).map(p=>readEntity(rom,p,1)),
      events:arrayAt(rom,s+24,12,256).map(p=>readEvent(rom,p,stride)),
      stations:arrayAt(rom,s+32,4,16).map(p=>scriptRef(rom,ptr(rom,p,12)))
    }))}));
  if(!groups.length)throw Error("Empty ground script header");
  const raw=u32(rom,headerOffset+8);
  let links=[],linkStatus="no-links";
  if(raw){
    const start=ptr(rom,headerOffset+8,8);
    // In the reference layout links are immediately before the header.
    // No length exists in GroundScriptHeader; never read past an unknown bound.
    const distance=headerOffset-start;
    if(distance>0&&distance%8===0&&distance<=4096){
      links=Array.from({length:distance/8},(_,index)=>{
        const p=start+index*8;
        return {index,position:decodeCompactGroundPosition(rom,p),
          widthRaw:rom[p+4],heightRaw:rom[p+5],ret:rom[p+6],flags:rom[p+7]};
      });
      linkStatus="contiguous-link-table-candidate";
    }else linkStatus="unknown-link-bound";
  }
  return {headerOffset,groups,links,linkStatus};
}
/** Recover a header by following references backwards from a distinctive
 * event rectangle array: events -> sector -> group -> script header.
 * Exact first-group counts, all geometry anchors and structural decoding
 * must agree. Ambiguous matches are never resolved by proximity. */
export function locateGroundScriptHeader(rom,anchor){
  const first=anchor.events[0],needle=Buffer.from([first[0],first[1],0,0,first[2],first[3],0,0]);
  const candidates=new Map();
  for(let event=rom.indexOf(needle);event>=0;event=rom.indexOf(needle,event+1)){
    if(event%4||!inRange(rom,event,anchor.events.length*12))continue;
    if(!anchor.events.every(([w,h,x,y],i)=>{
      const p=event+i*12;
      return rom.subarray(p,p+8).equals(Buffer.from([w,h,0,0,x,y,0,0]));
    }))continue;
    try{for(let i=0;i<anchor.events.length;i++)readEvent(rom,event+i*12);}catch{continue;}
    for(const ref of refs(rom,event)){
      const sector=ref-28;
      if(!inRange(rom,sector,40)||u32(rom,sector+24)!==anchor.events.length||
         u32(rom,sector+32)!==1)continue;
      for(const ref2 of refs(rom,sector)){
        const group=ref2-4;
        if(!inRange(rom,group,8)||u32(rom,group)!==anchor.sectors)continue;
        for(const ref3 of refs(rom,group)){
          const header=ref3-4;
          if(!inRange(rom,header,12)||u32(rom,header)!==anchor.groups)continue;
          try{candidates.set(header,decodeGroundScriptHeader(rom,header));}catch{/* not an authentic header */}
        }
      }
    }
  }
  return {id:anchor.id,mapId:anchor.mapId,candidateOffsets:[...candidates.keys()],
    data:candidates.size===1?[...candidates.values()][0]:null};
}
/** Verify ground map numeric IDs against the actual pointer table; a
 * graphic-map enum and a script-map enum are NOT interchangeable. */
export function locateGroundMapScriptTable(rom,located){
  const known=located.filter(x=>x.data);
  const square=known.find(x=>x.mapId===0);
  if(!square||known.length<5)return null;
  const candidates=refs(rom,square.data.headerOffset).filter(at=>{
    if(!inRange(rom,at,105*4))return false;
    if(!known.every(x=>u32(rom,at+x.mapId*4)===BASE+x.data.headerOffset))return false;
    if(u32(rom,at+8)!==u32(rom,at+12))return false;
    const outside=u32(rom,at+9*4),inside=u32(rom,at+12*4);
    if(outside===inside)return false;
    for(let i=9;i<105;i++)if(u32(rom,at+i*4)!==((i-9)%6<3?outside:inside))return false;
    return true;
  });
  return candidates.length===1?{offset:candidates[0],verifiedAnchors:known.length}:null;
}
/** Discover table candidates without assuming US numeric IDs.
 * Seven verified headers are independent evidence, not guessed offsets.
 * A candidate must contain them in order near the Square entry and expose
 * a long repeating outside/inside team-base pattern. */
export function inspectGroundMapTableCandidates(rom,located){
  const known=located.filter(x=>x.data).sort((a,b)=>a.mapId-b.mapId);
  const square=known.find(x=>x.mapId===0);
  if(!square||known.length<5)return [];
  const result=[];
  for(const at of refs(rom,square.data.headerOffset)){
    if(!inRange(rom,at,112*4))continue;
    const words=Array.from({length:112},(_,i)=>u32(rom,at+i*4)-BASE);
    const anchors=known.map(x=>({id:x.id,referenceMapId:x.mapId,
      indices:words.slice(0,20).flatMap((p,i)=>p===x.data.headerOffset?[i]:[])}));
    if(anchors.filter(a=>a.indices.length).length<5)continue;
    const patterns=[];
    for(let first=7;first<=12;first++){
      const outside=words[first],inside=words[first+3];
      if(outside===inside||!inRange(rom,outside,12)||!inRange(rom,inside,12))continue;
      let matched=0;
      for(;matched<96;matched++)if(words[first+matched]!==((matched%6)<3?outside:inside))break;
      if(matched>=18)patterns.push({first,outside,inside,matched});
    }
    result.push({offset:at,anchors,patterns,firstPointers:words.slice(0,18)});
  }
  return result.sort((a,b)=>b.anchors.filter(x=>x.indices.length).length-a.anchors.filter(x=>x.indices.length).length);
}
/** Recover the two missing town headers only through corroborated native
 * pointer-table slots, not by weakening the geometry fingerprints. */
export function recoverTownHeadersFromTable(rom,located){
  const candidates=inspectGroundMapTableCandidates(rom,located);
  const strong=candidates.filter(c=>c.anchors.every(a=>a.indices.includes(a.referenceMapId))&&
    c.patterns.some(p=>p.first===9&&p.matched===96));
  if(strong.length!==1)return {located,candidates};
  const at=strong[0].offset;
  const recovered=located.map(x=>{
    if(x.data)return x;
    const a=TOWN.find(t=>t.id===x.id);
    if(!a)return x;
    try{
      const header=ptr(rom,at+x.mapId*4,12);
      const data=decodeGroundScriptHeader(rom,header);
      const sector=data.groups[0]?.sectors[0];
      if(!sector||!sector.events.length||!a.events.some(([w,h,tx,ty])=>
        sector.events.some(e=>e.width===w*8&&e.height===h*8&&
          e.position.xTiles===tx&&e.position.yTiles===ty)))return x;
      return {...x,data,candidateOffsets:[header],verification:"native-table-and-event-anchor"};
    }catch{return x;}
  });
  return {located:recovered,candidates};
}
/** Trace the failing geometry anchors without accepting weaker matches.
 * Count mismatches and full-decoder errors are reported separately. */
function inspectMissingAnchor(rom,anchor){
  const [w,h,x,y]=anchor.events[0];
  const needle=Buffer.from([w,h,0,0,x,y,0,0]);
  const result=[];
  let hits=0,exactEventArrays=0;
  for(let event=rom.indexOf(needle);event>=0;event=rom.indexOf(needle,event+1)){
    if(event%4||!inRange(rom,event,anchor.events.length*12))continue;
    hits++;
    const matches=anchor.events.filter(([w,h,x,y],i)=>
      rom.subarray(event+i*12,event+i*12+8).equals(Buffer.from([w,h,0,0,x,y,0,0]))).length;
    if(matches===anchor.events.length)exactEventArrays++;
    if(matches<Math.min(2,anchor.events.length))continue;
    for(const ref of refs(rom,event)){
      const sector=ref-28;
      if(!inRange(rom,sector,40)||u32(rom,sector+24)>256||u32(rom,sector+32)!==1)continue;
      for(const r2 of refs(rom,sector)){
        const group=r2-4;
        if(!inRange(rom,group,8)||u32(rom,group)>128||!u32(rom,group))continue;
        for(const r3 of refs(rom,group)){
          const header=r3-4;
          if(!inRange(rom,header,12)||u32(rom,header)>256||!u32(rom,header))continue;
          let error=null;
          try{decodeGroundScriptHeader(rom,header);}catch(e){error=e.message;}
          if(result.length<12)result.push({event,sector,group,header,matches,
            eventCount:u32(rom,sector+24),sectorCount:u32(rom,group),
            groupCount:u32(rom,header),error});
        }
      }
    }
  }
  return {id:anchor.id,hits,exactEventArrays,chains:result};
}
/** Retain numeric command fields from a small set of known exit scripts.
 * These are diagnostic observations, not a claim about EU opcode meaning. */
function inspectExitPrefixes(rom,maps,stride=16){
  return maps.flatMap(m=>{
    const sector=m.groups[0]?.sectors[0];
    return (sector?.events??[]).map((e,index)=>({
      map:m.id,index,ref:e.ref,
      commands:Array.from({length:4},(_,i)=>{
        const p=e.ref.scriptOffset+i*stride;
        if(!inRange(rom,p,stride))return null;
        return {op:rom[p],argByte:rom[p+1],argShort:rom.readInt16LE(p+2),
          arg1:rom.readInt32LE(p+4),arg2:rom.readInt32LE(p+8),
          pointerPresent:u32(rom,p+12)!==0};
      }).filter(Boolean)
    }));
  });
}
/** B24P's native logical table differs from the US reference: two town
 * headers, two exterior-base headers, no US dojo interior. Each of the
 * four split headers must decode and match ALL of its reference rectangles.
 * The seven independent headers and 96-entry base pattern establish the
 * table, without accepting a hard-coded ROM address.
 */
export function resolveEuropeanNavigationProfile(rom,initial,candidates){
  if(rom.toString("ascii",0xac,0xb0)!=="B24P")return null;
  const rules=[
    ["SQUARE",0],["WHISCASH_POND",3],["PELIPPER_POST_OFFICE",5],
    ["PELIPPER_POST_OFFICE_INSIDE",6],["MAKUHITA_DOJO",7],
    ["LUMINOUS_CAVE",8],["TEAM_BASE_INSIDE",13]
  ];
  const known=new Map(initial.filter(x=>x.data).map(x=>[x.id,x]));
  if(!rules.every(([id])=>known.has(id)))return null;
  const strong=candidates.filter(c=>
    rules.every(([id,index])=>c.anchors.some(a=>a.id===id&&a.indices.includes(index)))&&
    c.anchors.some(a=>a.id==="WHISCASH_POND"&&a.indices.includes(4))&&
    c.patterns.some(p=>p.first===10&&p.matched===96));
  if(strong.length!==1)return null;
  const at=strong[0].offset;
  const variants=[
    {id:"POKEMON_SQUARE_EU_VARIANT",reference:"POKEMON_SQUARE",nativeMapId:1,groups:25},
    {id:"POKEMON_SQUARE",reference:"POKEMON_SQUARE",nativeMapId:2,groups:30},
    {id:"TEAM_BASE_OUTSIDE_EU_VARIANT",reference:"TEAM_BASE_OUTSIDE",nativeMapId:9,groups:48},
    {id:"TEAM_BASE_OUTSIDE",reference:"TEAM_BASE_OUTSIDE",nativeMapId:10,groups:60}
  ];
  try{
    const split=variants.map(v=>{
      const a=TOWN.find(t=>t.id===v.reference);
      const header=ptr(rom,at+v.nativeMapId*4,12);
      const data=decodeGroundScriptHeader(rom,header);
      const sector=data.groups[0]?.sectors[0];
      if(data.groups.length!==v.groups||data.groups[0].sectors.length!==a.sectors||
        !sector||sector.events.length!==a.events.length||
        !a.events.every(([w,h,x,y],i)=>{
          const e=sector.events[i];
          return e.width===w*8&&e.height===h*8&&e.position.xTiles===x&&
            e.position.yTiles===y&&e.position.xFlags===0&&e.position.yFlags===0;
        }))throw Error("Regional split header fingerprint mismatch");
      return {id:v.id,mapId:a.mapId,nativeMapId:v.nativeMapId,data,
        candidateOffsets:[header],verification:"native-regional-table-and-full-event-anchor"};
    });
    if(new Set([...rules.map(([id])=>known.get(id).data.headerOffset),
      ...split.map(x=>x.data.headerOffset)]).size!==11)return null;
    const located=[...rules.map(([id,nativeMapId])=>({...known.get(id),nativeMapId})),...split]
      .sort((a,b)=>a.nativeMapId-b.nativeMapId);
    // Independently corroborate the 24-byte EU command stride using seven
    // known simple exits. Their target IDs are from the observed native table.
    const exitChecks=[
      ["WHISCASH_POND",0,2],["PELIPPER_POST_OFFICE",0,2],
      ["PELIPPER_POST_OFFICE",1,6],["PELIPPER_POST_OFFICE_INSIDE",0,5],
      ["MAKUHITA_DOJO",0,2],["LUMINOUS_CAVE",0,3],["TEAM_BASE_INSIDE",0,10]
    ];
    const matched=exitChecks.filter(([id,index,target])=>{
      const e=known.get(id).data.groups[0]?.sectors[0]?.events[index];
      if(!e||e.ref.type!==2)return false;
      const cmd=readGroundExitScript(rom,e.ref.scriptOffset,24);
      return cmd.status==="direct-request"&&cmd.targetMapId===target&&
        cmd.requestMode===0&&cmd.requestArgument===-1&&cmd.prefix.length===2;
    }).length;
    const stride=matched===exitChecks.length?24:null;
    // Never decode EU commands as US instructions if calibration fails.
    for(const item of located){
      item.data=decodeGroundScriptHeader(rom,item.data.headerOffset,stride??16);
      if(!stride)for(const g of item.data.groups)for(const sector of g.sectors)
        for(const e of sector.events)if(e.transition)e.transition={status:"unverified-regional-command-format"};
    }
    const bindings=located.map(x=>({nativeMapId:x.nativeMapId,id:x.id,headerOffset:x.data.headerOffset}));
    bindings.push({nativeMapId:4,id:"WHISCASH_POND_OPEN",headerOffset:known.get("WHISCASH_POND").data.headerOffset});
    for(let i=10;i<106;i++){
      if(i===10||i===13)continue;
      const outside=(i-10)%6<3;
      bindings.push({nativeMapId:i,id:outside?"TEAM_BASE_OUTSIDE":"TEAM_BASE_INSIDE",
        headerOffset:ptr(rom,at+i*4,12)});
    }
    bindings.sort((a,b)=>a.nativeMapId-b.nativeMapId);
    return {located,table:{offset:at,verifiedAnchors:rules.length,profile:"B24P-split-town-and-base",
      verifiedBaseEntries:96,commandStride:stride,commandCalibration:{matched,expected:exitChecks.length},
      bindings}};
  }catch{return null;}
}
export function extractGroundNavigation(rom){
  const initial=TOWN.map(a=>locateGroundScriptHeader(rom,a));
  const fallback=recoverTownHeadersFromTable(rom,initial);
  const tableCandidates=fallback.candidates;
  const european=resolveEuropeanNavigationProfile(rom,initial,tableCandidates);
  const located=european?.located??fallback.located;
  const isEuropean=rom.toString("ascii",0xac,0xb0)==="B24P";
  const table=european?.table??(isEuropean?null:locateGroundMapScriptTable(rom,located));
  if(isEuropean&&!european)for(const item of located)if(item.data)
    for(const g of item.data.groups)for(const sector of g.sectors)for(const e of sector.events)
      if(e.transition)e.transition={status:"unverified-regional-command-format"};
  const mapIds=new Map(european?table.bindings.map(b=>[b.nativeMapId,b.id]):TOWN.map(a=>[a.mapId,a.id]));
  if(!european)mapIds.set(3,"WHISCASH_POND_OPEN");
  // Team base graphic variants have distinct logical IDs but shared scripts.
  // The exact target numeric ID is preserved; no arrival spawn is inferred.
  const maps=located.filter(x=>x.data).map(({id,mapId,nativeMapId,data})=>({
    id,referenceMapId:mapId,nativeMapId:nativeMapId??(table?mapId:null),...data,
    // kind 0 is the dynamic player in GroundLives sub_80A7B94.
    // Entry scripts select one sector depending on previous map and story.
    spawnCandidates:data.groups.flatMap(g=>g.sectors.flatMap(s=>s.lives
      .filter(l=>l.kind===0&&l.position.x!==null&&l.position.y!==null)
      .map(l=>({group:g.group,sector:s.sector,position:l.position,
        directionRaw:l.directionRaw,sourceOffset:l.offset,active:false})))),
    groups:data.groups.map(g=>({...g,sectors:g.sectors.map(s=>({...s,
      events:s.events.map(e=>({...e,transition:e.transition&&{
        ...e.transition,targetMap:table?mapIds.get(e.transition.targetMapId)??null:null,
        arrival:null,enabled:false
      }}))
    }))}))
  }));
  const events=maps.flatMap(m=>m.groups.flatMap(g=>g.sectors.flatMap(s=>s.events)));
  const arrivals=buildGroundArrivalEvidence(rom,maps,table);
  return {schemaVersion:1,source:"private-owner-GBA-ROM",scriptMapTable:table,
    anchors:located.map(({id,mapId,nativeMapId,candidateOffsets,data,verification})=>({id,mapId,nativeMapId:nativeMapId??null,candidateOffsets,verified:!!data,verification:verification??(data?"geometry-and-pointer-chain":null)})),
    diagnostics:{tableCandidates:tableCandidates.slice(0,8),
      missingAnchors:TOWN.filter(a=>!located.find(x=>x.id===a.id)?.data).map(a=>inspectMissingAnchor(rom,a)),
      exitPrefixes:inspectExitPrefixes(rom,maps,table?.commandStride??16)},
    maps,arrivals,summary:{verifiedHeaders:maps.length,expectedHeaders:isEuropean?11:TOWN.length,
      boundedStations:arrivals.summary.boundedStations,
      arrivalDispatches:arrivals.summary.dispatches,
      explicitArrivalCases:arrivals.summary.explicitArrivalCases,
      edgesWithArrivalEvidence:arrivals.summary.edgesWithArrivalEvidence,
      defaultArrivalCases:arrivals.summary.defaultArrivalCases??0,
      edgesWithExplicitEvidence:arrivals.summary.edgesWithExplicitEvidence??0,
      edgesWithFallthroughOnly:arrivals.summary.edgesWithFallthroughOnly??0,
      edgesWithRootOnly:arrivals.summary.edgesWithRootOnly??0,
      edgesWithConditionalOnly:arrivals.summary.edgesWithConditionalOnly??0,
      unresolvedArrivalEdges:arrivals.summary.unresolvedEdges??null,
      spawnCandidates:maps.reduce((n,m)=>n+m.spawnCandidates.length,0),
      eventCount:events.length,directRequests:events.filter(e=>e.transition?.status==="direct-request").length,
      resolvedTownTargets:events.filter(e=>e.transition?.targetMap).length,
      conditionalExits:events.filter(e=>e.transition?.status==="requires-script-interpreter").length,
      noGroundRequest:events.filter(e=>e.transition?.status==="no-ground-request").length,
      unverifiedCommandFormat:events.filter(e=>e.transition?.status==="unverified-regional-command-format").length},
    note:"Structural anchors from reference decomp; extracted from local ROM. All transitions disabled until scenario conditions and arrival selection are verified. Entity placements are sector-specific, not simultaneously active."};
}
