/**
 * Generated, inactive Tiled inspection maps. Groups/sectors are alternatives,
 * not a live NPC population. Actor labels are inactive species candidates, not individual NPC names.
 */
const prop=(name,value)=>({name,type:typeof value==="boolean"?"bool":
  Number.isInteger(value)?"int":"string",value:typeof value==="object"?JSON.stringify(value):value});
const posValid=p=>Number.isInteger(p?.x)&&Number.isInteger(p?.y)&&
  [0,2].includes(p.xFlags)&&[0,2].includes(p.yFlags);

export function buildNavigationTiled(map,binding,layout,{image=null,edges=[]}={}){
  if(!Number.isInteger(layout.widthTiles)||!Number.isInteger(layout.heightTiles)||
    layout.widthTiles<=0||layout.heightTiles<=0)throw Error("Invalid navigation map dimensions");
  const layers=[],unplaced=[],counts={lives:0,objects:0,effects:0,events:0,spawnCandidates:0};
  let layerId=1,objectId=1;
  const baseLayer=(name,type)=>({id:layerId++,name,type,x:0,y:0,opacity:1,visible:false});
  if(image)layers.push({...baseLayer("Original ROM image (reference)","imagelayer"),visible:true,image});
  const byEvent=new Map(edges.filter(e=>e.sourceMap===map.id).map(e=>[
    [e.sourceGroup,e.sourceSector,e.eventOffset].join(":"),e]));
  const properties=[prop("source","private-owner-GBA-ROM"),prop("nativeMapId",binding.nativeMapId),
    prop("graphicMap",binding.graphicMap),prop("headerOffset",map.headerOffset),
    prop("active",false),prop("note","Inspection only. Sectors are alternatives; no script or warp is enabled.")];
  for(const g of map.groups){
    const group={...baseLayer("Group "+g.group,"group"),layers:[]};
    for(const s of g.sectors){
      const sector={...baseLayer("Sector "+s.sector,"group"),layers:[]};
      for(const kind of ["lives","objects","effects","events"]){
        const objects=[];
        for(const entity of s[kind]??[]){
          const p=entity.position,spawn=kind==="lives"&&entity.kind===0;
          const edge=kind==="events"?byEvent.get([g.group,s.sector,entity.offset].join(":")):null;
          const props=[prop("group",g.group),prop("sector",s.sector),
            prop("sourceOffset",entity.offset),prop("rawPosition",p??null),prop("active",false)];
          if(kind==="events"){
            const nativeArrivals=(edge?.arrivalEvidence??[]).filter(c=>c.sourceNativeMapId===binding.nativeMapId);
            const nativeRoots=(edge?.rootSelectionEvidence??[]).filter(c=>c.sourceNativeMapId===binding.nativeMapId);
            const nativeConditional=(edge?.conditionalSelectionEvidence??[]).filter(c=>c.sourceNativeMapId===binding.nativeMapId);
            const nativeStatus=nativeArrivals.some(c=>c.kind==="explicit-equality")?"explicit-case-candidate":
              nativeArrivals.some(c=>c.kind==="comparison-fallthrough")?"fallthrough-case-candidate":
              nativeArrivals.length?"conditional-case-candidate":nativeRoots.length?"root-selection-candidate":
              nativeConditional.length?"conditional-alternative-not-audited":edge?"no-candidate-for-native-source":"not-audited";
            props.push(prop("scriptRef",entity.ref??null),prop("transition",entity.transition??null),
              prop("enabled",false),prop("arrivalStatus",edge?.arrivalStatus??"not-audited"));
            if(edge)props.push(prop("nativeArrivalStatus",nativeStatus),
              prop("targetNativeMapId",edge.targetNativeMapId??null),
              prop("arrivalEvidence",nativeArrivals),prop("rootSelectionEvidence",nativeRoots),
              prop("conditionalSelectionEvidence",nativeConditional));
          }else props.push(prop("kindRaw",entity.kind),prop("directionRaw",entity.directionRaw),
            prop("widthRaw",entity.widthRaw),prop("heightRaw",entity.heightRaw),
            prop("scriptOffsets",entity.scriptOffsets??[]),prop("spawnCandidate",spawn));
          if(kind==="lives"&&entity.actor)props.push(prop("actorIdentity",entity.actor));
          if(kind==="lives"&&entity.actorScenario)props.push(prop("actorScenario",entity.actorScenario));
          if(kind==="lives"&&entity.actorScripts)props.push(prop("actorScripts",entity.actorScripts));
          if(!posValid(p)){
            unplaced.push({group:g.group,sector:s.sector,kind,reason:"relative-or-unsupported-position",record:entity});
            continue;
          }
          const width=kind==="events"?entity.width:0,height=kind==="events"?entity.height:0;
          const within=p.x>=0&&p.y>=0&&p.x<layout.widthTiles*8&&p.y<layout.heightTiles*8;
          props.push(prop("anchorWithinMap",within),
            prop("rectangleWithinMap",within&&p.x+width<=layout.widthTiles*8&&p.y+height<=layout.heightTiles*8));
          objects.push({id:objectId++,name:(spawn?"Player candidate":kind==="events"?"Event":
              kind==="lives"&&entity.actor?.speciesName?entity.actor.speciesName:
              kind==="lives"&&entity.actor?.role?entity.actor.role:kind+" "+entity.kind)+" @"+entity.offset,
            type:spawn?"spawn-candidate":kind==="events"?"event":kind,
            x:p.x,y:p.y,width,height,rotation:0,visible:true,...(kind==="events"?{}:{point:true}),properties:props});
          counts[kind]++;
          if(spawn)counts.spawnCandidates++;
        }
        if(objects.length)sector.layers.push({...baseLayer(kind,"objectgroup"),draworder:"topdown",objects,
          visible:true});
      }
      if(sector.layers.length)group.layers.push(sector);
    }
    if(group.layers.length)layers.push(group);
  }
  return {map:{type:"map",orientation:"orthogonal",renderorder:"right-down",tiledversion:"1.11.2",version:"1.10",
    infinite:false,width:layout.widthTiles,height:layout.heightTiles,tilewidth:8,tileheight:8,
    layers,tilesets:[],nextlayerid:layerId,nextobjectid:objectId,properties},
    counts,unplaced};
}
