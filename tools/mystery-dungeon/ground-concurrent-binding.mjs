import {readBoundedStationCommands} from "./ground-arrival-reader.mjs";
import {annotateConcurrentMessages} from "./ground-concurrent-scene.mjs";

// A verified placement plus a bounded direct initialization script is a
// candidate for a projected replay, not proof of native actor allocation.
export function buildGroundInitializationBindings(rom,entry,sceneCatalog){
  const station=entry?.station,plan=station?.cinematicPlan;
  if(rom.toString("ascii",0xac,0xb0)!=="B24P"||entry?.status!=="verified-station-reference"||station?.scriptStatus!=="bounded"||
    !plan||plan.status!=="linear-descriptor-complete")return [];
  const header=sceneCatalog?.find(h=>h.headerOffset===entry.headerOffset);
  if(!header)return [];
  const scope=header.sectors.find(s=>s.group===entry.groupRaw&&s.sector===entry.sectorSigned&&
    s.stations.some(r=>r.refOffset===station.refOffset&&r.scriptOffset===station.scriptOffset));
  if(!scope||!Number.isInteger(station.scriptOffset)||station.scriptOffset<0||
    !Number.isInteger(station.commandCount)||station.commandCount<1||
    station.boundaryOffset!==station.scriptOffset+24*station.commandCount||station.boundaryOffset>rom.length)return [];
  const bindings=new Map();
  for(const wait of station.cueEvidence?.waits??[])for(const source of wait.sources??[]){
    if(!["lives","objects","effects"].includes(source.category)||source.slot!==0||
      source.spanStatus!=="structural-span-candidate"||!Number.isInteger(source.selectionOffset)||
      !["map-default","explicit-entities"].includes(source.selectionKind))continue;
    const sector=header.sectors.find(s=>s.group===source.group&&s.sector===source.sector);
    const record=sector?.entities?.[source.category]?.find(e=>e.offset===source.actorOffset);
    const at=source.actorOffset+8,start=source.scriptOffset,end=source.boundaryOffset;
    if(!record||record.scriptOffsets[0]!==start||!Number.isInteger(at)||at<0||at+4>rom.length||
      !Number.isInteger(start)||start<0||!Number.isInteger(source.commandCount)||source.commandCount<1||
      end!==start+24*source.commandCount||end>rom.length||
      rom.readUInt32LE(at)!==0x08000000+start)continue;
    const p=source.selectionOffset;
    if(p<station.scriptOffset||p+24>station.boundaryOffset||(p-station.scriptOffset)%24!==0||
      rom.readInt32LE(p+8)!==0||!rom.subarray(p+12,p+24).every(v=>v===0))continue;
    const step=plan.steps.find(s=>s.offset===p);
    if(source.selectionKind==="map-default"?step?.kind!=="select-map"||
      source.group!==0||source.sector!==0||source.category==="effects":
      step?.kind!=="select-entities")continue;
    if(source.selectionKind==="map-default"){
      if(rom[p]!==0x08||rom[p+1]!==0||rom.readInt16LE(p+2)!==0||rom.readInt32LE(p+4)!==entry.mapIdRaw)continue;
    }else{
      const group=rom.readInt16LE(p+2),sector=rom.readInt8(p+1);
      if(rom[p]!==0x0c||rom.readInt32LE(p+4)!==0||
        (group<0?entry.groupRaw:group)!==source.group||(sector<0?entry.sectorSigned:sector)!==source.sector)continue;
    }
    const decoded=readBoundedStationCommands(rom,{scriptOffset:start,refOffset:end},24,
      {terminalOpcodes:[0xe9,0xeb,0xee,0xef,0xf0,0xf1]});
    if(decoded.status!=="bounded")continue;
    const id=[station.scriptOffset,source.selectionOffset,source.category,record.offset].join(":");
    if(!bindings.has(id))bindings.set(id,{
      id,stationOffset:station.scriptOffset,selectionOffset:source.selectionOffset,
      selectionKind:source.selectionKind,headerOffset:entry.headerOffset,
      group:source.group,sector:source.sector,category:source.category,
      actorOffset:record.offset,actorKindRaw:record.kind,directionRaw:record.directionRaw,
      scriptOffset:start,commandCount:decoded.commands.length,
      program:{id:"actor:"+start,category:source.category,
        scriptScope:{group:source.group,sector:source.sector},
        commands:annotateConcurrentMessages(rom,decoded.commands)},active:false
    });
  }
  return [...bindings.values()];
}
