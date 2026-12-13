// GroundLink candidates from the native navigation decoder, not PMDO portals.
// Reference GS178 links 14–17: pret/pmd-red 69fd3c11, ground_data_d01p01_station.h.
// CPOS_CURRENT (bit 2) preserves the actor's current axis; do not turn it into a fixed coordinate.
const reunionReference=new Map([[14,[52,21,0,6]],[15,[49,21,0,6]],[16,[49,24,0,6]],[17,[52,24,0,6]]]);
const ops=new Map([[0x6b,"walk-to-link"],[0x95,"face-link"]]);
export function auditPostRescueLinks(header,scene){
 const references=[];
 for(const g of scene.groups??[])for(const s of g.sectors??[])for(const a of s.actors??[])for(const slot of a.slots??[]){
  for(const c of slot.commands??[]){
   if(!ops.has(c.opcode))continue;
   const id=c.arg1;
   const records=header.linkStatus==="contiguous-link-table-candidate"?header.links.filter(l=>l.index===id):[];
   const link=records.length===1?records[0]:null;
   const p=link?.position;
   const valid=p&&[p.xTiles,p.yTiles,p.xFlags,p.yFlags].every(Number.isInteger)&&
     [p.xFlags,p.yFlags].every(f=>f>=0&&f<=255);
   const ref=scene.label==="reunion"&&scene.nativeMapId===183&&g.group===3&&s.sector===0?reunionReference.get(id):null;
   const matchesReference=ref&&valid?[p.xTiles,p.yTiles,p.xFlags,p.yFlags].every((v,i)=>v===ref[i])&&
     link.widthRaw===1&&link.heightRaw===1&&link.ret===2&&link.flags===1:null;
   const axis=(tile,flags)=>flags&4?{mode:"current-axis",pixel:null,flagsRaw:flags}:
    flags&~2?{mode:"unresolved-flags",pixel:null,flagsRaw:flags}:
    {mode:"fixed",pixel:tile*8+(flags&2?4:0),flagsRaw:flags};
   references.push({group:g.group,sector:s.sector,actorKind:a.kind,role:slot.role,scriptOffset:slot.scriptOffset,
    commandOffset:c.offset,opcode:c.opcode,operation:ops.get(c.opcode),linkId:id,
    status:!valid?"unresolved-link":matchesReference===true?"reference-matched-link-candidate":
     matchesReference===false?"regional-link-difference":"native-link-candidate",
    matchesReference,position:valid?{...p}:null,axes:valid?{x:axis(p.xTiles,p.xFlags),y:axis(p.yTiles,p.yFlags)}:null,
    active:false});
  }
 }
 return {status:header.linkStatus,tableCount:header.links?.length??0,references,active:false,
 note:"Links belong to this script header; runtime selected map, actor position, hitbox, movement and timing remain unverified."};
}
