import {inRange,isTrack,scenarioCompare} from "./ground-story-simulation.mjs";

const verified=new Set(["verified-native-regional-variable-table","verified-native-reference-variable-table","verified-native-variable-prefix"]);
const blank=c=>c.trailingZero===true;
const scalar=r=>r&&r.arrayLength===1&&[1,2,3,4,5,6].includes(r.type);
const copy=v=>Array.isArray(v)?[...v]:v;
const warpList=r=>r?.name==="WARP_LIST"&&r.type===1&&r.arrayLength===16;
const bitArray=r=>r?.type===1&&Number.isInteger(r.arrayLength)&&r.arrayLength>1&&r.arrayLength<=96;
const fail=(reason,row)=>({kind:"blocked",reason,variable:row?.name??null,variableId:row?.id??null});
export function createGroundConcurrentState(table,initial={}){
  if(!verified.has(table?.status)||!Array.isArray(table.rows))throw new TypeError("unverified native variable table");
  if(!initial||typeof initial!=="object"||Array.isArray(initial))throw new TypeError("invalid initial state");
  const rows=table.rows.filter(r=>r.verification==="exact-native-name-type-length");
  const byId=new Map(rows.map(r=>[r.id,r])),byName=new Map(rows.map(r=>[r.name,r]));
  if(byId.size!==rows.length||byName.size!==rows.length)throw new Error("duplicate native variable row");
  const state=new Map(),writes=[];
  for(const [name,value] of Object.entries(initial)){
    const r=byName.get(name);
    if(!(isTrack(r)?Array.isArray(value)&&value.length===2&&value.every(v=>inRange(v,r.type)):
      bitArray(r)?Array.isArray(value)&&value.length===r.arrayLength&&value.every(v=>inRange(v,1)):
      scalar(r)&&inRange(value,r.type)))throw new TypeError("invalid initial variable: "+name);
    state.set(name,copy(value));
  }
  function apply(c){
    const r=byId.get([0xb4,0xb6].includes(c.op)?(c.arg1<<16)>>16:c.argShort);
    if(![0xc0,0xc4,0xc5,0xb8,0xb9,0xba,0xa5,0xa6,0xab,0xac,0xb3,0xb4,0xb6].includes(c.op))return null;
    if(!blank(c))return fail("invalid-variable-operands",r);
    if([0xc0,0xc4,0xc5].includes(c.op)){
      const component=c.op===0xc0?null:c.op===0xc4?0:1;
      if(c.argByte!==0||c.arg1!==0||c.arg2!==0)return fail("invalid-variable-operands",r);
      if(!(component===null?scalar(r):isTrack(r)))return fail("unsupported-variable-domain",r);
      if(!state.has(r.name))return fail("missing-initial-variable",r);
      const v=state.get(r.name);
      return {kind:"dispatch",variable:r.name,value:component===null?v:v[component],component};
    }
    if(c.op===0xb6){
      if(!bitArray(r))return fail("unsupported-variable-domain",r);
      if(c.argByte!==0||c.argShort<0||c.arg1!==r.id||c.arg2<0||c.arg2>=r.arrayLength)return fail("invalid-variable-operands",r);
      if(!state.has(r.name))return fail("missing-initial-variable",r);
      const value=state.get(r.name)[c.arg2];
      return {kind:"predicate",variable:r.name,index:c.arg2,value,label:c.argShort,taken:value!==0};
    }
    if(c.op===0xb4){
      if(!scalar(r))return fail("unsupported-variable-domain",r);
      if(![2,5,6].includes(c.argByte)||c.argShort<0)return fail("unsupported-variable-comparison",r);
      if(!state.has(r.name))return fail("missing-initial-variable",r);
      const v=state.get(r.name);
      return {kind:"predicate",variable:r.name,value:v,label:c.argShort,
        taken:c.argByte===2?v===c.arg2:c.argByte===5?v>=c.arg2:v<=c.arg2};
    }
    if([0xb8,0xb9,0xba,0xb3].includes(c.op)){
      const simple=c.op===0xb3;
      if(!(simple?scalar(r):isTrack(r)))return fail("unsupported-variable-domain",r);
      if(simple&&c.arg2!==0)return fail("invalid-variable-operands",r);
      if(!state.has(r.name))return fail("missing-initial-variable",r);
      const v=state.get(r.name);
      const taken=simple?v===c.arg1:scenarioCompare(v,{arg1:c.arg1,arg2:c.arg2,
        comparison:c.op===0xb8?"scenario-before":c.op===0xb9?"scenario-equal":"scenario-after"});
      return {kind:"predicate",variable:r.name,value:copy(v),taken,label:c.argByte};
    }
    if(c.argByte!==0||c.arg2!==0)return fail("unsupported-variable-operation",r);
    if(c.op===0xa5){
      if(c.arg1!==0)return fail("invalid-variable-operands",r);
      if(!scalar(r)&&!warpList(r))return fail("unsupported-variable-domain",r);
      const value=warpList(r)?Array(16).fill(0):0;
      const change={variable:r.name,value:copy(value),commandOffset:c.offset,active:false};
      state.set(r.name,copy(value));writes.push({...change,value:copy(value)});
      return {kind:"write",changes:[change]};
    }
    if(c.op===0xac&&c.arg1!==0)return fail("invalid-variable-operands",r);
    const updates=c.op===0xa6?[[r,c.arg1]]:c.op===0xac?[[byName.get("PLAYER_KIND"),c.argShort]]:
      [[byName.get("DUNGEON_ENTER"),c.arg1],[byName.get("DUNGEON_RESULT"),c.argShort]];
    if(updates.some(([row,value])=>!scalar(row)||!inRange(value,row.type)))
      return fail("unsupported-variable-write",r);
    const changes=updates.map(([row,value])=>({variable:row.name,value,commandOffset:c.offset,active:false}));
    for(const w of changes){state.set(w.variable,w.value);writes.push(w);}
    return {kind:"write",changes};
  }
  function readScalar(id){
    const row=byId.get(id);
    if(!scalar(row))return fail("unsupported-variable-domain",row);
    if(!state.has(row.name))return fail("missing-initial-variable",row);
    return {kind:"value",variable:row.name,value:state.get(row.name)};
  }
  function readNamedScalar(name){
    const row=byName.get(name);
    return row?readScalar(row.id):fail("unsupported-variable-domain",null);
  }
  function readNamedBit(name,index){
    const row=byName.get(name);
    if(!bitArray(row))return fail("unsupported-variable-domain",row);
    if(!Number.isInteger(index)||index<0||index>=row.arrayLength)return fail("invalid-variable-operands",row);
    if(!state.has(name))return fail("missing-initial-variable",row);
    return {kind:"value",variable:name,index,value:state.get(name)[index]};
  }
  function writeNamedScalar(name,value,commandOffset){
    const row=byName.get(name);
    if(!scalar(row)||!inRange(value,row.type))return fail("unsupported-variable-write",row);
    const change={variable:name,value,commandOffset,active:false};
    state.set(name,value);writes.push(change);
    return {kind:"write",changes:[change]};
  }
  function selectMap(map,place,commandOffset){
    const updates=[["GROUND_MAP",map],["GROUND_PLACE",place],["MAP_LOCAL",0],["MAP_LOCAL_DOOR",Array(8).fill(0)]];
    if(updates.some(([name,value])=>{
      const row=byName.get(name);
      return Array.isArray(value)?row?.type!==1||row.arrayLength!==8:!scalar(row)||!inRange(value,row.type);
    }))return fail("unverified-map-variable-writes",null);
    const changes=updates.map(([variable,value])=>({variable,value:copy(value),commandOffset,active:false}));
    for(const w of changes){state.set(w.variable,copy(w.value));writes.push({...w,value:copy(w.value)});}
    return {kind:"write",changes};
  }
  // SPECIAL_TEXT_UNK_22 reads SCENARIO_SELECT and searches the remaining
  // rescue request slots. Only the observed outcome and the SELECT pair
  // are modeled here; the request database remains external.
  function rescueRequestResult(observation,commandOffset){
    const row=byName.get("SCENARIO_SELECT");
    if(!isTrack(row))return fail("unsupported-variable-domain",row);
    if(!state.has(row.name))return fail("missing-initial-variable",row);
    const [chapter,phase]=state.get(row.name);
    let value,result;
    if(observation.found===false){
      value=[0,0];result=0;
    }else{
      if(!Number.isInteger(observation.selectedPhase)||observation.selectedPhase<phase||observation.selectedPhase>=8)
        return fail("invalid-rescue-request-phase",row);
      value=[chapter,observation.selectedPhase];
      result=(observation.clientPresent?1:0)+(observation.targetPresent?2:0)||3;
    }
    const change={variable:row.name,value:copy(value),commandOffset,active:false};
    state.set(row.name,copy(value));writes.push({...change,value:copy(value)});
    return {kind:"service-result",result,changes:[change],requiresRequestRuntime:true};
  }
  return {apply,readScalar,readNamedScalar,readNamedBit,writeNamedScalar,selectMap,rescueRequestResult,snapshot:()=>({values:Object.fromEntries([...state].map(([k,v])=>[k,copy(v)])),
    writes:writes.map(w=>({...w,value:copy(w.value)})),active:false})};
}
