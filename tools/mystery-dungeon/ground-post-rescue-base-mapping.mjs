// US reference: pret/pmd-red 69fd3c11, ground_data_b01p01a_station.h.
// Compare actual placements, not a presumed constant group-number shift.
const refGroups=[
 {referenceGroup:17,actors:[[0,4,34,46,2,2],[34,4,37,46,2,2]],name:"team-formation"},
 {referenceGroup:18,actors:[[0,0,34,28,2,2],[34,0,34,31,2,2],[55,4,54,35,2,2]],name:"first-morning"},
 {referenceGroup:19,actors:[[34,4,34,32,2,2]],name:"partner-conversation"},
 {referenceGroup:20,actors:[[0,4,31,36,2,2],[34,0,34,38,0,2]],name:"first-rescue-request"}
];
const tuple=a=>[a.kind,a.directionRaw,a.position?.xTiles,a.position?.yTiles,a.position?.xFlags,a.position?.yFlags];
export function discoverBaseStoryGroups(header){
 return refGroups.map(ref=>{
  const candidates=[];
  for(const g of header.groups??[])for(const s of g.sectors??[]){
   if(s.sector!==0||s.lives?.length!==ref.actors.length||!s.stations?.length)continue;
   if(s.lives.every((a,i)=>tuple(a).every((v,j)=>v===ref.actors[i][j]))){
    candidates.push({group:g.group,sector:s.sector,stationOffsets:s.stations.map(x=>x.scriptOffset),active:false});
   }
  }
  return {referenceGroup:ref.referenceGroup,name:ref.name,candidates,active:false,
   status:candidates.length===1?"unique-placement-candidate":candidates.length?"ambiguous-placement-candidates":"no-placement-match"};
 });
}
