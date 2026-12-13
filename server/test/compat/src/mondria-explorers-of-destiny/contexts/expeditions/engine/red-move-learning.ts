/** Deterministic Mondria learning policy over original level-up tables.
 * Original dungeon_leveling.c picks one random move per level; this pilot
 * queues every distinct eligible entry in source order instead. Unsupported
 * effects are recorded separately, never equipped as fake damage moves.
 */
import {redLearnedBetween, type RedMoveCatalog,type RedMoveSlot} from "./red-move-catalog.js";
import {redLeaderRoomSupported,redNaturePowerSupported} from "./red-room-rules.js";
import {redLeaderChargeSupported} from "./red-charge-rules.js";
import {redMoveEffect} from "./red-move-planner.js";
export interface RedLearningState{
 readonly slots:readonly RedMoveSlot[];
 readonly pending:readonly number[];
 readonly deferred:readonly number[];
}
export type RedLearningOutcome="learned"|"pending"|"deferred"|"declined"|"replaced";
export interface RedLearningChange{readonly moveId:number;readonly outcome:RedLearningOutcome}
export const RED_PILOT_IQ=1;
export function redCanEquip(catalog:RedMoveCatalog,id:number,hasWeights:boolean,hasSpeed=false,hasLeaderCharge=false,hasLeaderRoom=false,hasLeaderNature=false,hasTerrainCharge=false){
 const move=catalog.move(id);
 return (!!redMoveEffect(move,hasSpeed)||(hasLeaderCharge&&redLeaderChargeSupported(id,hasTerrainCharge)&&move.targetingFlags===0x74&&move.numberOfChainedHits===1)||(hasLeaderRoom&&redLeaderRoomSupported(catalog,id))||(hasSpeed&&hasLeaderRoom&&hasLeaderNature&&redNaturePowerSupported(move)))&&(id!==92||hasWeights);
}
function validId(id:number){return Number.isInteger(id)&&id>=1&&id<=412;}
function makeSlot(catalog:RedMoveCatalog,id:number):RedMoveSlot{
 const maxPp=catalog.move(id).basePP;return {moveId:id,pp:maxPp,maxPp};
}
export function validateRedLearning(catalog:RedMoveCatalog,state:RedLearningState,hasWeights:boolean,hasSpeed=false,hasLeaderCharge=false,hasLeaderRoom=false,hasLeaderNature=false,hasTerrainCharge=false){
 const ids=[...state.slots.map(s=>s.moveId),...state.pending,...state.deferred];
 if(state.slots.length>4||new Set(ids).size!==ids.length||ids.some(id=>!validId(id))||
  state.slots.some(s=>s.maxPp!==catalog.move(s.moveId).basePP||!Number.isInteger(s.pp)||s.pp<0||s.pp>s.maxPp||!redCanEquip(catalog,s.moveId,hasWeights,hasSpeed,hasLeaderCharge,hasLeaderRoom,hasLeaderNature,hasTerrainCharge)))
  throw Error("invalid-red-learning-state");
}
export function advanceRedMoveLearning(input:{
 readonly catalog:RedMoveCatalog;readonly pmdId:number;readonly state:RedLearningState;
 readonly fromLevel:number;readonly toLevel:number;readonly hasWeights:boolean;readonly hasSpeed?:boolean;readonly hasLeaderCharge?:boolean;readonly hasLeaderRoom?:boolean;readonly hasLeaderNature?:boolean;readonly hasTerrainCharge?:boolean;
}):{state:RedLearningState;changes:readonly RedLearningChange[]}{
 const {catalog,pmdId,state,fromLevel,toLevel,hasWeights}=input;
 validateRedLearning(catalog,state,hasWeights,input.hasSpeed,input.hasLeaderCharge,input.hasLeaderRoom,input.hasLeaderNature,input.hasTerrainCharge);
 const slots=[...state.slots],pending=[...state.pending],deferred=[...state.deferred],changes:RedLearningChange[]=[];
 const seen=new Set([...slots.map(s=>s.moveId),...pending,...deferred]);
 for(const entry of redLearnedBetween(catalog,pmdId,fromLevel,toLevel,RED_PILOT_IQ)){
  const id=entry.moveId;
  if(seen.has(id))continue;
  seen.add(id);
  if(!redCanEquip(catalog,id,hasWeights,input.hasSpeed,input.hasLeaderCharge,input.hasLeaderRoom,input.hasLeaderNature,input.hasTerrainCharge)){deferred.push(id);changes.push({moveId:id,outcome:"deferred"});}
  else if(slots.length<4){slots.push(makeSlot(catalog,id));changes.push({moveId:id,outcome:"learned"});}
  else {pending.push(id);changes.push({moveId:id,outcome:"pending"});}
 }
 return {state:{slots,pending,deferred},changes};
}
export type RedLearningChoice={readonly kind:"decline"}|{readonly kind:"replace";readonly slot:number};
/** Only the first pending move is offered. No arbitrary ID injection; other PP
 * remain unchanged. A declined move may be offered again at a later source level.
 */
export function decideRedMoveLearning(input:{
 readonly catalog:RedMoveCatalog;readonly pmdId:number;readonly level:number;
 readonly state:RedLearningState;readonly moveId:number;readonly choice:RedLearningChoice;readonly hasWeights:boolean;readonly hasSpeed?:boolean;readonly hasLeaderCharge?:boolean;readonly hasLeaderRoom?:boolean;readonly hasLeaderNature?:boolean;readonly hasTerrainCharge?:boolean;
}):{state:RedLearningState;change:RedLearningChange}|undefined{
 const {catalog,pmdId,level,state,moveId,choice,hasWeights}=input;
 validateRedLearning(catalog,state,hasWeights,input.hasSpeed,input.hasLeaderCharge,input.hasLeaderRoom,input.hasLeaderNature,input.hasTerrainCharge);
 if(state.pending[0]!==moveId||!redCanEquip(catalog,moveId,hasWeights,input.hasSpeed,input.hasLeaderCharge,input.hasLeaderRoom,input.hasLeaderNature,input.hasTerrainCharge)||
  !redLearnedBetween(catalog,pmdId,0,level,RED_PILOT_IQ).some(e=>e.moveId===moveId))return undefined;
 const pending=state.pending.slice(1);
 if(choice.kind==="decline")return {state:{...state,pending},change:{moveId,outcome:"declined"}};
 if(choice.kind!=="replace"||!Number.isInteger(choice.slot)||choice.slot<0||choice.slot>=state.slots.length)return undefined;
 const slots=state.slots.map((s,i)=>i===choice.slot?makeSlot(catalog,moveId):s);
 return {state:{...state,slots,pending},change:{moveId,outcome:"replaced"}};
}
