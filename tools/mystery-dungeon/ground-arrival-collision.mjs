/**
 * Read-only arrival collision audit. Graphic resources must match an exact
 * native B24P map-table row; script header aliases are not graphic aliases.
 * A clear cell is evidence, not proof of script reachability or a safe warp.
 */
// Reference: pret/pmd-red include/ground_map_conversion_table.h and
// src/ground_map.c. GroundConversionStruct is 12 bytes, file table ID
// at +4. A script map ID is not necessarily a map file table ID.
export function locateEuropeanGroundConversion(rom){
  const stride=12,count=106,townTypes=[1,1,1,1,1,5,2,1,2];
  const candidates=[];
  for(let at=0;at+count*stride<=rom.length;at+=4){
    if(rom.readInt16LE(at)!==1||rom.readInt16LE(at+4)!==0||
       rom.readInt16LE(at+stride+4)!==1||rom.readInt16LE(at+2*stride+4)!==2)continue;
    const read=id=>{
      const p=at+id*stride;
      return {nativeMapId:id,type:rom.readInt16LE(p),placeId:rom.readInt16LE(p+2),
        fileId:rom.readInt16LE(p+4),parameter:rom.readInt16LE(p+6),
        textPointer:rom.readUInt32LE(p+8)};
    };
    const rows=Array.from({length:count},(_,i)=>read(i));
    const townMatches=townTypes.filter((type,id)=>rows[id].type===type&&rows[id].fileId===id).length;
    const baseMatches=rows.slice(10).filter(r=>r.type===((r.nativeMapId-10)%6<3?1:2)&&
      r.fileId>=0&&r.fileId<512).length;
    const outsidePlaces=new Set(rows.slice(10).filter(r=>(r.nativeMapId-10)%6<3).map(r=>r.placeId));
    const insidePlaces=new Set(rows.slice(10).filter(r=>(r.nativeMapId-10)%6>=3).map(r=>r.placeId));
    const placePattern=outsidePlaces.size===1&&insidePlaces.size===1&&
      [...outsidePlaces][0]>=0&&[...insidePlaces][0]>=0&&
      [...outsidePlaces][0]!==[...insidePlaces][0];
    if(townMatches<6)continue;
    candidates.push({offset:at,townMatches,baseMatches,placePattern,rows});
  }
  const strong=candidates.filter(c=>c.townMatches===9&&c.baseMatches===96&&c.placePattern);
  return {status:strong.length===1?"verified-conversion-pattern":strong.length?"ambiguous-conversion-table":"unverified-conversion-table",
    offset:strong.length===1?strong[0].offset:null,
    rows:strong.length===1?strong[0].rows:[],
    candidates:candidates.map(({offset,townMatches,baseMatches,placePattern})=>
      ({offset,townMatches,baseMatches,placePattern})).sort((a,b)=>b.townMatches-a.townMatches||b.baseMatches-a.baseMatches).slice(0,10)};
}

export function bindEuropeanArrivalGraphics(rom,profile,table,catalog,archive,conversion=null,diagnostics=null){
  const bindings=new Map();
  if(!profile||table?.profile!=="B24P-split-town-and-base"||
    table.commandStride!==24||!Array.isArray(table.bindings))return bindings;
  const extra=profile.extraMaps.find(m=>m.id==="POKEMON_SQUARE_EU_T01P00");
  if(!extra||!Number.isInteger(profile.tableOffset))return bindings;
  const records=[...catalog,...profile.extraMaps];
  const namesFor=r=>[r.bpl,r.bpc,r.bma,...Array.from({length:4},(_,i)=>
    r.bpa.find(n=>n.endsWith(String(i+1)))??null)];
  const nameAt=at=>{
    if(at<0||at+4>rom.length)return undefined;
    const raw=rom.readUInt32LE(at);
    if(raw===0)return null;
    const ptr=raw-0x08000000;
    if(ptr<0||ptr>=rom.length)return undefined;
    const end=rom.indexOf(0,ptr);
    if(end<=ptr||end-ptr>48)return undefined;
    return rom.toString("ascii",ptr,end);
  };
  const verified=conversion?.status==="verified-conversion-pattern";
  const nativeRows=new Map(verified?conversion.rows.map(r=>[r.nativeMapId,r]):[]);
  for(const b of table.bindings){
    const id=b.nativeMapId;
    if(!Number.isInteger(id)||id<0||id>=106)continue;
    const row=nativeRows.get(id);
    // Keep the independently corroborated town prefix; no identity
    // fallback for base indices, even when a catalog row happens to match.
    const diagnostic={nativeMapId:id,scriptMap:b.id,headerOffset:b.headerOffset??null,
      conversion:row??null,status:"pending"};
    if(diagnostics)diagnostics.set(id,diagnostic);
    const reject=reason=>{diagnostic.status=reason;};
    if(id>=9&&!row){reject("missing-native-conversion");continue;}
    const fileId=row?.fileId??id;
    diagnostic.fileId=fileId;
    if(!Number.isInteger(fileId)||fileId<0||fileId>=512){reject("no-static-file-index");continue;}
    const offset=profile.tableOffset+fileId*28;
    const actual=Array.from({length:7},(_,i)=>nameAt(offset+i*4));
    diagnostic.mapTableOffset=offset;
    diagnostic.resourceNames=actual;
    if(actual.some(n=>n===undefined||n!==null&&!archive.has(n))){reject("invalid-native-resource-row");continue;}
    const matches=records.filter(r=>namesFor(r).every((n,i)=>actual[i]===n));
    diagnostic.catalogMatches=matches.map(r=>r.id);
    if(matches.length!==1){reject(matches.length===0?"missing-catalog-resource-row":"nonunique-catalog-resource-row");continue;}
    const r=matches[0];
    const expectedId=id===1?extra.id:b.id;
    const inside=b.id==="TEAM_BASE_INSIDE";
    const outside=b.id==="TEAM_BASE_OUTSIDE"||b.id==="TEAM_BASE_OUTSIDE_EU_VARIANT";
    // Never attach the regional palette variant to another script alias.
    if((id===9)!==(r.id==="TEAM_BASE_OUTSIDE_EU_B01P00A")){
      reject("script-resource-semantic-mismatch");continue;
    }
    if(id<9?r.id!==expectedId:
      inside?row.type!==2||!r.id.startsWith("TEAM_BASE_INSIDE_"):
      !outside||row.type!==1||!r.id.startsWith("TEAM_BASE_")||r.id.startsWith("TEAM_BASE_INSIDE_")){
      reject("script-resource-semantic-mismatch");continue;
    }
    diagnostic.status="verified";
    bindings.set(id,{nativeMapId:id,graphicMap:r.id,bma:r.bma,mapTableOffset:offset,
      mapFileTableId:fileId,conversionTableOffset:row?conversion.offset:null,
      associationSource:row?"native-conversion-and-exact-resource-row":"verified-town-prefix"});
  }
  return bindings;
}

export function validateArrivalPosition(position,layout){
  const {x,y,xFlags,yFlags}=position??{};
  if(!Number.isInteger(x)||!Number.isInteger(y)||
    ![0,2].includes(xFlags)||![0,2].includes(yFlags))
    return {status:"unsupported-position"};
  if(!layout)return {status:"collision-unavailable"};
  const tileX=Math.floor(x/8),tileY=Math.floor(y/8);
  const cell={tileX,tileY};
  if(tileX<0||tileY<0||tileX>=layout.widthTiles||tileY>=layout.heightTiles)
    return {...cell,status:"out-of-bounds"};
  const layers=layout.collisionLayers;
  if(!Array.isArray(layers)||!layers.length||
    layers.length!==layout.declaredCollisionLayers)
    return {...cell,status:"collision-unavailable"};
  const values=layers.map(l=>l[tileY]?.[tileX]);
  if(values.some(v=>v!==0&&v!==1))return {...cell,status:"collision-unavailable"};
  return {...cell,layerValues:values,status:values.every(v=>v===0)?"clear-on-all-layers":
    values.every(v=>v===1)?"blocked-on-all-layers":"layer-dependent"};
}

export function auditArrivalCollisions(edges,bindings,loadLayout){
  const cache=new Map(),counts={};
  const auditEdges=edges.map(edge=>{
    const binding=bindings.get(edge.targetNativeMapId)??null;
    let layout=null,reason=null;
    if(binding){
      if(!cache.has(binding.bma)){
        try{cache.set(binding.bma,{layout:loadLayout(binding.bma),reason:null});}
        catch(e){cache.set(binding.bma,{layout:null,reason:String(e.message??e)});}
      }
      ({layout,reason}=cache.get(binding.bma));
    }
    const inspect=(candidates,kind)=>candidates.flatMap((candidate,candidateIndex)=>
      candidate.placements.map((placement,placementIndex)=>{
        const result=binding?validateArrivalPosition(placement.position,layout):
          {status:"unverified-graphic-binding"};
        counts[result.status]=(counts[result.status]??0)+1;
        return {kind,candidateIndex,placementIndex,sourceOffset:placement.sourceOffset,
          position:placement.position,...result};
      }));
    const checks=[...inspect(edge.arrivalEvidence??[],"source-specific"),
      ...inspect(edge.rootSelectionEvidence??[],"root-only")];
    return {...edge,collisionAudit:{binding,reason,checks,
      status:!binding?"unverified-graphic-binding":!checks.length?"no-candidate":
        checks.every(c=>c.status==="clear-on-all-layers")?"all-candidates-clear":
        checks.some(c=>c.status==="clear-on-all-layers")?"some-candidates-clear":"no-clear-candidate"}};
  });
  return {edges:auditEdges,summary:{collisionBoundEdges:auditEdges.filter(e=>e.collisionAudit.binding).length,
    collisionCheckedPlacements:Object.values(counts).reduce((a,b)=>a+b,0),
    collisionPlacementStatuses:counts,
    edgesWithClearCollisionCandidate:auditEdges.filter(e=>e.collisionAudit.checks.some(c=>
      c.status==="clear-on-all-layers")).length,
    edgesWithClearSourceSpecificCandidate:auditEdges.filter(e=>e.collisionAudit.checks.some(c=>
      c.kind==="source-specific"&&c.status==="clear-on-all-layers")).length},
    note:"Static cell audit only; active collision layer, actor footprint, scenario and script reachability are not certified. No transition is enabled."};
}
