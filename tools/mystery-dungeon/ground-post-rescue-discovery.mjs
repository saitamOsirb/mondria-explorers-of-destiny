// Reference: pret/pmd-red 69fd3c11, ground_data_d01p01_station.h,
// GS178 g3 s0 (Tiny Woods ENTRY, after rescue). Native IDs may differ.
// Scan only the observed B24P table window; this is not a table-length claim.
import {decodeGroundScriptHeader} from "./ground-navigation-reader.mjs";
import {readBoundedStationCommands} from "./ground-arrival-reader.mjs";

const FIRST=105,LAST=240;
const actors=[[0,25,24,4],[34,29,24,4],[53,29,21,0],[54,25,21,0]];
const placement=(a,[kind,x,y,direction])=>a?.kind===kind&&a.directionRaw===direction&&
 a.position?.xTiles===x&&a.position?.yTiles===y&&a.position.xFlags===0&&a.position.yFlags===2&&
 Number.isInteger(a.scriptOffsets?.[0]);
export function matchesReunionSector(s){
 return s?.lives?.length===4&&actors.every((a,i)=>placement(s.lives[i],a))&&
 s.stations?.length===1&&s.stations[0].type===7&&s.effects?.length===1&&
 s.effects[0].kind===0&&s.effects[0].position?.xTiles===27&&
 s.effects[0].position?.yTiles===23&&s.effects[0].position?.xFlags===0&&
 s.effects[0].position?.yFlags===2&&s.objects?.length===0&&s.events?.length===0;
}
export function discoverPostRescueReunion(rom,table,{decode=decodeGroundScriptHeader}={}){
 const report={status:"no-reference-placement-match",active:false,window:[FIRST,LAST],
  scannedSlots:0,uniqueHeaders:0,unreadableHeaders:0,candidates:[]};
 if(table?.profile!=="B24P-split-town-and-base"||table.commandStride!==24||
  !Number.isInteger(table.offset)||table.offset<0||table.offset%4){
  return {...report,status:"unverified-table"};
 }
 const headers=new Map();
 for(let id=FIRST;id<=LAST;id++){
  const at=table.offset+id*4;
  if(at+4>rom.length)break;
  report.scannedSlots++;
  const offset=rom.readUInt32LE(at)-0x08000000;
  if(offset<0||offset%4||offset+12>rom.length)continue;
  if(!headers.has(offset))headers.set(offset,[]);
  headers.get(offset).push(id);
 }
 report.uniqueHeaders=headers.size;
 for(const [headerOffset,nativeMapIds] of headers){
  let h;
  try{h=decode(rom,headerOffset,24);}catch{report.unreadableHeaders++;continue;}
  for(const g of h.groups)for(const s of g.sectors){
   if(!matchesReunionSector(s))continue;
   const ref=s.stations[0],decoded=readBoundedStationCommands(rom,ref,24);
   const selectMapIds=[...new Set((decoded.commands??[]).filter(c=>c.op===8&&c.argByte===0&&c.argShort===0&&c.arg2===0).map(c=>c.arg1))];
   const selectedAliases=nativeMapIds.filter(id=>selectMapIds.includes(id));
   report.candidates.push({headerOffset,nativeMapIds,group:g.group,sector:s.sector,
    referenceTopology:h.groups.length===4&&g.group===3&&s.sector===0&&g.sectors.length===1,
    stationOffset:ref.scriptOffset,stationStatus:decoded.status,selectMapIds,selectedAliases,active:false});
  }
 }
 if(report.candidates.length===1){
  const c=report.candidates[0];
  report.status=c.referenceTopology&&c.selectedAliases.length===1?
   "unique-placement-and-self-select-candidate":"unique-placement-candidate";
 }else if(report.candidates.length>1)report.status="ambiguous-placement-candidates";
 return report;
}
