// Read-only map bindings from the verified B24P navigation and conversion tables.
// Map 221 has independently verified station evidence, NOT a verified
// conversion row. It deliberately remains unavailable here.
export function buildGroundConcurrentMapCatalog(rom,table,conversion){
  if(rom.toString("ascii",0xac,0xb0)!=="B24P"||table?.profile!=="B24P-split-town-and-base"||
    table.commandStride!==24||table.verifiedAnchors!==7||table.verifiedBaseEntries!==96||
    !Number.isInteger(table.offset)||table.offset<0||conversion?.status!=="verified-conversion-pattern"||
    !Number.isInteger(conversion.offset)||conversion.offset<0)return [];
  const rows=[];
  for(const id of Array.from({length:106},(_,i)=>i)){
    const bindings=(table.bindings??[]).filter(b=>b.nativeMapId===id);
    const candidates=(conversion.rows??[]).filter(r=>r.nativeMapId===id);
    if(bindings.length!==1||candidates.length!==1)continue;
    const b=bindings[0],r=candidates[0],at=table.offset+id*4,p=conversion.offset+id*12;
    if(at+4>rom.length||p+12>rom.length||!Number.isInteger(b.headerOffset)||
      b.headerOffset<0||b.headerOffset+12>rom.length||rom.readUInt32LE(at)!==0x08000000+b.headerOffset||
      !Number.isInteger(r.placeId)||r.placeId<0||rom.readInt16LE(p)!==r.type||
      rom.readInt16LE(p+2)!==r.placeId||rom.readInt16LE(p+4)!==r.fileId||
      rom.readInt16LE(p+6)!==r.parameter||rom.readUInt32LE(p+8)!==r.textPointer)continue;
    rows.push({mapId:id,headerOffset:b.headerOffset,placeId:r.placeId});
  }
  return rows;
}
export function resolveConcurrentMap(rawId,rows,state,postgame){
  const find=id=>rows.find(r=>r.mapId===id);
  if(!Number.isInteger(rawId)||rawId<0||rawId>32767)return {reason:"invalid-map-id"};
  const raw=find(rawId);
  if(!raw)return {reason:"unverified-map-binding",rawMapId:rawId};
  let id=rawId;
  if(rawId===10||rawId===13){
    const kind=state.readNamedScalar("BASE_KIND"),level=state.readNamedScalar("BASE_LEVEL");
    if(kind.kind==="blocked")return {...kind,rawMapId:rawId};
    if(level.kind==="blocked")return {...level,rawMapId:rawId};
    if(kind.value<0||kind.value>15||level.value<0||level.value>2)
      return {reason:"invalid-base-adjustment",rawMapId:rawId};
    id+=kind.value*6+level.value;
  }else if(rawId===3){
    if(typeof postgame!=="boolean")return {reason:"missing-postgame-quest-state",rawMapId:rawId};
    if(postgame)id=4;
  }
  const adjusted=find(id);
  if(!adjusted)return {reason:"unverified-adjusted-map-binding",rawMapId:rawId,adjustedMapId:id};
  return {rawMapId:rawId,adjustedMapId:id,placeId:raw.placeId,headerOffset:adjusted.headerOffset};
}
