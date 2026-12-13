import { locateGroundGetoutVariable } from "./ground-arrival-reader.mjs";

// Reference: pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8,
// src/script_vars_info.c and include/script_vars_info.h.
// Only native table rows matching names, types and array lengths are assigned.
const REFERENCE=[["VERSION",6,1],["CONDITION",6,1],["SCENARIO_SELECT",2,2],["SCENARIO_MAIN",2,2],["SCENARIO_SUB1",2,2],["SCENARIO_SUB2",2,2],["SCENARIO_SUB3",2,2],["SCENARIO_SUB4",2,2],["SCENARIO_SUB5",2,2],["SCENARIO_SUB6",2,2],["SCENARIO_SUB7",2,2],["SCENARIO_SUB8",2,2],["SCENARIO_SUB9",2,2],["GROUND_ENTER",5,1],["GROUND_ENTER_LINK",2,1],["GROUND_GETOUT",5,1],["GROUND_MAP",5,1],["GROUND_PLACE",5,1],["DUNGEON_SELECT",5,1],["DUNGEON_ENTER",5,1],["DUNGEON_ENTER_INDEX",5,1],["DUNGEON_ENTER_FREQUENCY",4,1],["DUNGEON_RESULT",2,1],["SCRIPT_MODE",8,1],["START_MODE",2,1],["CLEAR_COUNT",2,1],["CONDITION_KIND",2,1],["WEATHER_KIND",3,1],["PLAYER_KIND",2,1],["PARTNER1_KIND",2,1],["PARTNER2_KIND",2,1],["NEW_FRIEND_KIND",5,1],["FRIEND_SUM",8,1],["UNIT_SUM",8,1],["GOLD",8,1],["BANK_GOLD",8,1],["WARP_LIST",1,16],["WARP_LOCK",3,1],["PARTNER_TALK_KIND",3,1],["BASE_KIND",3,1],["BASE_LEVEL",3,1],["FLAG_KIND",3,1],["FLAG_KIND_CHANGE_REQUEST",3,1],["RESCUE_SCENARIO_ORDER_LIST",1,64],["RESCUE_SCENARIO_JOB_LIST",1,64],["RESCUE_SCENARIO_CONQUEST_LIST",1,64],["TRAINING_CONQUEST_LIST",1,32],["TRAINING_PRESENT_LIST",1,32],["DUNGEON_ENTER_LIST",1,96],["DUNGEON_CLEAR_LIST",1,96],["POSITION_X",6,3],["POSITION_Y",6,3],["POSITION_HEIGHT",6,3],["POSITION_DIRECTION",3,3],["GROUND_LOCAL",5,1],["MAP_LOCAL",5,1],["MAP_LOCAL_DOOR",1,8],["EVENT_LOCAL",5,1],["STATION_ITEM_STATIC",1,32],["STATION_ITEM_TEMP",1,32],["DELIVER_ITEM_STATIC",1,16],["DELIVER_ITEM_TEMP",1,16],["SHOP_TEMP",5,8],["INN_TEMP",1,16],["EVENT_S07E01",1,16],["EVENT_S08E01",5,2],["EVENT_GONBE",5,4],["EVENT_ORNAMENT_01",3,1],["EVENT_ORNAMENT_02",3,1],["EVENT_ORNAMENT_03",3,1],["EVENT_ORNAMENT_04",3,1],["EVENT_B01P01",1,16],["EVENT_T01P01",1,16],["EVENT_T01P02",1,16],["EVENT_T01P03",1,16],["EVENT_M01E09A_2N",1,8],["EVENT_M01E09A_8N",1,8],["EVENT_M01E10A_1N",1,8],["EVENT_M01E10A_3N",1,8],["EVENT_M01E10A_5N",1,8],["EVENT_M02E01A_2N",1,8],["SUM",0,0]];
const BASE=0x08000000,STRIDE=16;
// Regional tables can contain additional rows. Locate the VERSION record
// independently, then verify ordered names/types/lengths across the ground
// anchors. Only named records are used to assign IDs.
function nativeVariableRow(rom,at,id){
  if(at<0||at+STRIDE>rom.length)return null;
  const nameOffset=rom.readUInt32LE(at+12)-BASE;
  if(nameOffset<0||nameOffset>=rom.length)return null;
  const end=rom.indexOf(0,nameOffset);
  if(end<0||end-nameOffset>64)return null;
  const name=rom.toString("ascii",nameOffset,end);
  if(!/^[A-Z][A-Z0-9_]*$/.test(name))return null;
  const type=rom.readInt16LE(at),arrayLength=rom.readInt16LE(at+8);
  if(type<0||type>8||arrayLength<0||arrayLength>4096)return null;
  return {id,name,type,arrayLength,recordOffset:at,nameOffset,
    storageClassRaw:rom.readInt16LE(at+2),bufferOffsetRaw:rom.readInt16LE(at+4),
    bitOffsetRaw:rom.readInt16LE(at+6),defaultValueRaw:rom.readInt16LE(at+10)};
}
function namePointers(rom,name){
  const offsets=[],records=[],needle=Buffer.from(name+"\0","ascii");
  for(let p=rom.indexOf(needle);p>=0;p=rom.indexOf(needle,p+1)){
    offsets.push(p);
    const ptr=Buffer.alloc(4);ptr.writeUInt32LE(BASE+p);
    for(let r=rom.indexOf(ptr);r>=0;r=rom.indexOf(ptr,r+1)){
      if(r>=12&&(r-12)%4===0)records.push(r-12);
    }
  }
  return {offsets,records:[...new Set(records)]};
}
export function locateGroundStoryVariables(rom){
  const legacyAnchor=locateGroundGetoutVariable(rom);
  const version=namePointers(rom,"VERSION");
  const getout=namePointers(rom,"GROUND_GETOUT");
  const scenario=namePointers(rom,"SCENARIO_MAIN");
  const referenceNames=new Set(REFERENCE.map(r=>r[0]));
  const candidates=[];
  for(const tableOffset of version.records){
    let referenceId=0,extras=0;
    const rows=[],regionalRows=[],names=new Set();
    let firstUnmatchedReference=null;
    for(let id=0;id<REFERENCE.length+4&&referenceId<REFERENCE.length;id++){
      const at=tableOffset+id*STRIDE,row=nativeVariableRow(rom,at,id);
      const [name,type,length]=REFERENCE[referenceId];
      if(row&&row.name===name&&row.type===type&&row.arrayLength===length&&!names.has(row.name)){
        rows.push({...row,referenceId,verification:"exact-native-name-type-length"});
        names.add(row.name);referenceId++;continue;
      }
      if(referenceId>0&&row&&!referenceNames.has(row.name)&&!names.has(row.name)&&extras<4&&row.type>0&&row.arrayLength>0){
        rows.push({...row,referenceId:null,verification:"native-regional-extra-row"});
        regionalRows.push(row);names.add(row.name);extras++;continue;
      }
      firstUnmatchedReference={id:referenceId,name,nativeId:id,nativeRow:row,
        reason:"name-type-or-length-mismatch"};break;
    }
    const ground=["GROUND_ENTER","GROUND_ENTER_LINK","GROUND_GETOUT","GROUND_MAP","GROUND_PLACE"];
    const index=rows.findIndex(r=>r.name==="GROUND_ENTER");
    const anchored=index>=0&&ground.every((n,i)=>rows[index+i]?.name===n);
    if(rows.length)candidates.push({tableOffset,rows,regionalRows,matchedReferenceRows:referenceId,
      firstUnmatchedReference,anchored});
  }
  const verified=candidates.filter(c=>c.anchored);
  const diagnostics={nameHits:{VERSION:version.offsets,GROUND_GETOUT:getout.offsets,SCENARIO_MAIN:scenario.offsets},
    pointerRecordCounts:{VERSION:version.records.length,GROUND_GETOUT:getout.records.length,SCENARIO_MAIN:scenario.records.length},
    candidateTables:candidates.map(c=>({tableOffset:c.tableOffset,matchedReferenceRows:c.matchedReferenceRows,
      anchored:c.anchored,regionalRows:c.regionalRows,firstUnmatchedReference:c.firstUnmatchedReference})),
    groundNameRecordCandidates:getout.records.slice(0,24).map(at=>({recordOffset:at,
      neighbors:Array.from({length:7},(_,i)=>nativeVariableRow(rom,at+(i-3)*STRIDE,i-3))}))};
  // If names were stripped or layout differs, report structural candidates
  // separately. Never resolve variable IDs from these diagnostics alone.
  if(verified.length===0){
    const prefix=Buffer.from([6,0,2,0,0,0,0,0,1,0]);
    const structural=[];
    for(let at=rom.indexOf(prefix);at>=0;at=rom.indexOf(prefix,at+1)){
      if(at%4||at+18*STRIDE>rom.length)continue;
      let matched=0,extra=0;
      for(let id=0;id<REFERENCE.length+4&&matched<REFERENCE.length&&at+(id+1)*STRIDE<=rom.length;id++){
        const pos=at+id*STRIDE,type=rom.readInt16LE(pos),len=rom.readInt16LE(pos+8);
        const [,expectedType,expectedLen]=REFERENCE[matched];
        if(type===expectedType&&len===expectedLen){matched++;continue;}
        if(matched>0&&extra<4&&type>=1&&type<=8&&len>=1&&len<=4096){extra++;continue;}
        break;
      }
      if(matched>=18)structural.push({tableOffset:at,matchedReferenceShapeRows:matched,extraShapeRows:extra,
        rawPrefix:Array.from({length:Math.min(matched+extra,24)},(_,id)=>{
          const pos=at+id*STRIDE;
          return {id,halfwords:Array.from({length:6},(_,i)=>rom.readInt16LE(pos+i*2)),
            tailWord:rom.readUInt32LE(pos+12),name:nativeVariableRow(rom,pos,id)?.name??null};
        })});
    }
    diagnostics.structuralCandidates=structural.sort((a,b)=>b.matchedReferenceShapeRows-a.matchedReferenceShapeRows).slice(0,12);
    diagnostics.structuralCandidateCount=structural.length;
  }
  const result={status:verified.length>1?"ambiguous-native-variable-table":"unverified-native-variable-table",
    expectedRows:REFERENCE.length,tableOffset:null,anchor:legacyAnchor,rows:[],regionalRows:[],
    firstUnmatchedReference:null,diagnostics};
  if(verified.length!==1)return result;
  const c=verified[0],anchorRow=c.rows.find(r=>r.name==="GROUND_GETOUT");
  return {...result,status:c.matchedReferenceRows===REFERENCE.length?
    (c.regionalRows.length?"verified-native-regional-variable-table":"verified-native-reference-variable-table"):
    "verified-native-variable-prefix",tableOffset:c.tableOffset,rows:c.rows,regionalRows:c.regionalRows,
    matchedReferenceRows:c.matchedReferenceRows,firstUnmatchedReference:c.firstUnmatchedReference,
    anchor:{variableId:anchorRow.id,tableOffset:c.tableOffset,recordOffset:anchorRow.recordOffset,
      source:"ordered-native-named-variable-table"}};
}
const CALC=["set","subtract","add","multiply","divide","modulo","and","or","xor","set-bit","clear-bit","random"];
const JUDGE=["true","false","equal","greater-than","less-than","greater-or-equal","less-or-equal","not-equal","and-nonzero","xor-nonzero","bit-set"];
const s16=v=>(v<<16)>>16;
export function annotateGroundStoryVariables(entries,table){
  const byId=new Map(table.rows.map(r=>[r.id,r])),byName=new Map(table.rows.map(r=>[r.name,r]));
  const usage=new Map(),unresolved=new Set();
  let resolved=0,unresolvedCount=0;
  for(const entry of entries){
    const debug=entry.classification==="reference-debug-event-test";
    function bind(id,role,commandOffset,implicitName=null){
      const row=implicitName?byName.get(implicitName):byId.get(id);
      const key=row?.name??(implicitName??"raw:"+id);
      const value={idRaw:id,name:row?.name??null,verifiedId:row?.id??null,implicitName,role,
        status:row?"verified-native-variable":"unresolved-variable"};
      if(!debug){
        if(row)resolved++;else{unresolvedCount++;unresolved.add(key);}
        if(!usage.has(key))usage.set(key,{key,name:row?.name??null,id:row?.id??id,reads:0,writes:0,sites:[]});
        const record=usage.get(key);
        if(role.includes("read"))record.reads++;
        if(role.includes("write"))record.writes++;
        record.sites.push({scope:entry.scope,scriptOffset:entry.scriptOffset,commandOffset,role});
      }
      return value;
    }
    for(const q of entry.predicates){
      if(q.opcode===0xb3||q.opcode===0xb4||q.opcode>=0xb8&&q.opcode<=0xba){
        q.variable=bind(q.opcode===0xb4?s16(q.arg1):q.argShort,"read",q.commandOffset);
        if(q.opcode===0xb4)q.comparison=JUDGE[q.argByte]??null;
      }
    }
    for(const q of entry.dispatches){
      if(q.variableIdRaw!=null)q.variable=bind(q.variableIdRaw,"read",q.commandOffset);
      for(const c of q.cases){
        if(c.operandKind==="variable")c.variable=bind(s16(c.operandRaw),"read",c.commandOffset);
        if(c.comparisonRaw!=null)c.comparison=JUDGE[c.comparisonRaw]??null;
      }
    }
    for(const q of entry.effects){
      if(q.opcode===0xab){
        q.variables=[bind(null,"write",q.commandOffset,"DUNGEON_ENTER"),bind(null,"write",q.commandOffset,"DUNGEON_RESULT")];
        continue;
      }
      if(q.opcode===0xad)continue; // friend-area identifier, not a variable
      const role=q.opcode===0xaa||((q.opcode===0xa6||q.opcode===0xa7)&&q.argByte!==0)?"read-write":"write";
      q.variable=bind(q.argShort,role,q.commandOffset);
      if(q.opcode===0xa6||q.opcode===0xa7)q.operation=CALC[q.argByte]??null;
      if(q.opcode===0xa7)q.sourceVariable=bind(s16(q.arg1),"read",q.commandOffset);
      if(q.opcode===0xa8)q.arrayIndex=q.arg1&0xffff;
    }
    for(const q of entry.dungeons)if(q.dungeonSource==="DUNGEON_ENTER-variable")
      q.variable=bind(null,"read",q.commandOffset,"DUNGEON_ENTER");
  }
  return {variableUsage:[...usage.values()].sort((a,b)=>a.key.localeCompare(b.key)),
    unresolvedVariables:[...unresolved].sort(),
    summary:{storyNativeVariableRows:table.rows.length,storyVariableReferencesResolved:resolved,
      storyVariableReferencesUnresolved:unresolvedCount,
      storyDistinctVerifiedVariables:[...usage.values()].filter(u=>u.name!==null).length}};
}
