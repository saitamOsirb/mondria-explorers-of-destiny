// Structural inventory only; no reachability or scheduling is inferred.
const names=new Map([
 [0x08,"SELECT_MAP"],[0x0c,"SELECT_ENTITIES"],[0x0d,"SELECT_LIVES"],
 [0x2e,"PORTRAIT"],[0x2f,"PORTRAIT_POS"],[0x3e,"RENAME_TEAM"],
 [0x44,"BGM_SWITCH"],[0x45,"BGM_FADEIN"],[0x46,"BGM_QUEUE"],[0x47,"BGM_STOP"],[0x48,"BGM_FADEOUT"],
 [0x49,"FANFARE_PLAY"],[0x4a,"FANFARE_STOP"],[0x4b,"FANFARE_FADEOUT"],
 [0x4c,"FANFARE_PLAY2"],[0x4d,"FANFARE_STOP2"],[0x4e,"FANFARE_FADEOUT2"],
 [0x54,"SELECT_ANIMATION"],[0x6a,"WALK_RELATIVE"],[0x6b,"WALK_GRID"],[0x7a,"WALK_DIRECT"],
 [0x91,"ROTATE_TO"],[0xcf,"MSG_VAR"],[0xd0,"VARIANT"],[0xd1,"VARIANT_DEFAULT"],
 [0xd8,"ASK3_VAR"],[0xd9,"CHOICE"],[0xdb,"WAIT"],[0xdd,"STOP_ANIMATION_ON_CURRENT_FRAME"],
 [0xe3,"AWAIT_CUE"],[0xe4,"ALERT_CUE"],[0xe8,"CALL_SCRIPT"],[0xe9,"JUMP_SCRIPT"],[0xef,"RET"],[0xf0,"HALT"]
]);
export function verifyObservedReunion(discovery){
 const c=discovery?.candidates?.[0];
 return discovery?.status==="unique-placement-and-self-select-candidate"&&
 discovery.candidates.length===1&&c.headerOffset===5065696&&c.stationOffset===5053428&&
 c.group===3&&c.sector===0&&c.referenceTopology===true&&c.stationStatus==="bounded"&&
 c.nativeMapIds.length===1&&c.nativeMapIds[0]===183&&
 c.selectMapIds.length===1&&c.selectMapIds[0]===183&&
 c.selectedAliases.length===1&&c.selectedAliases[0]===183;
}
export function auditPostRescueGroup(group){
 const sources=[],cues=new Map(),opcodeCounts=new Map(),missing=[];
 function inspect(script,identity){
  if(script.scriptOffset==null)return;
  const source={...identity,scriptOffset:script.scriptOffset,status:script.status,
   commandCount:script.commands?.length??0,active:false};
  sources.push(source);
  if(!source.commandCount){missing.push(source);return;}
  for(const c of script.commands){
   opcodeCounts.set(c.opcode,(opcodeCounts.get(c.opcode)??0)+1);
   if([0xe3,0xe4].includes(c.opcode)&&c.argByte===0&&c.arg1===0&&c.arg2===0&&c.argShort>0&&c.argShort<129){
    if(!cues.has(c.argShort))cues.set(c.argShort,{cueId:c.argShort,waits:[],emitters:[]});
    cues.get(c.argShort)[c.opcode===0xe3?"waits":"emitters"].push({...identity,scriptOffset:script.scriptOffset,commandOffset:c.offset});
   }
  }
 }
 for(const s of group.sectors??[]){
  for(const station of s.stations??[])inspect(station,{sector:s.sector,category:"station"});
  for(const category of ["actors","objects","effects"])for(const actor of s[category]??[])
   for(const slot of actor.slots??[])inspect(slot,{sector:s.sector,category,actorKind:actor.kind,actorOffset:actor.offset,role:slot.role});
 }
 return {status:"static-group-inventory",active:false,sources,missing,
  opcodeCounts:[...opcodeCounts].sort((a,b)=>a[0]-b[0]).map(([opcode,count])=>({opcode,count,referenceName:names.get(opcode)??null})),
  cues:[...cues.values()].sort((a,b)=>a.cueId-b.cueId).map(c=>({...c,status:c.waits.length&&c.emitters.length?"both-occurrences-observed":"unmatched-in-decoded-subset",active:false})),
  note:"Group-wide static occurrences (including alternate sectors and repeated placements); not a runtime cue graph or playable timeline."};
}
