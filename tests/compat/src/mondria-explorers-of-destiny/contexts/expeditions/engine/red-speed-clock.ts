/** Pure clock and counters from pret/pmd-red@69fd3c1.
 * dungeon_engine.c gSpeedTurns / RunFractionalTurn_Async (phase 0..23);
 * dungeon_logic.c CalcSpeedStage; move_orb_effects_1.c BoostSpeed/LowerSpeed.
 * Used only in the opt-in fractional expedition clock.
 */
export const RED_SPEED_COUNTERS=5,RED_SPEED_PHASES=24;
export interface RedSpeedState{
 readonly up:readonly number[];
 readonly down:readonly number[];
}
export const redInitialSpeed=():RedSpeedState=>({up:Array<number>(5).fill(0),down:Array<number>(5).fill(0)});
const validate=(state:RedSpeedState)=>{
 for(const counters of [state.up,state.down]){
  if(counters.length!==RED_SPEED_COUNTERS||counters.some(n=>!Number.isInteger(n)||n<0||n>255))throw new RangeError("invalid-red-speed-counters");
 }
};
export function redSpeedStage(state:RedSpeedState,baseSpeed=1,paralyzed=false){
 validate(state);
 if(!Number.isInteger(baseSpeed)||baseSpeed<0||baseSpeed>4)throw new RangeError("invalid-red-base-speed");
 return Math.max(0,Math.min(4,baseSpeed+state.up.filter(n=>n>0).length-state.down.filter(n=>n>0).length-(paralyzed?1:0)));
}
/** One independent timer, cap checked before insertion; roll upper bound 2. */
export function redApplySpeed(state:RedSpeedState,direction:"up"|"down",roll:()=>number,baseSpeed=1,paralyzed=false):RedSpeedState{
 const stage=redSpeedStage(state,baseSpeed,paralyzed);
 if(direction==="up"?stage===4:stage===0)return state;
 const index=state[direction].indexOf(0);
 if(index<0)return state;
 const n=roll();
 if(!Number.isInteger(n)||n<0||n>=2)throw new RangeError("invalid-red-speed-roll");
 return {...state,[direction]:state[direction].map((v,i)=>i===index?(direction==="up"?9:7)+n:v)};
}
/** Called at an actor status-update opportunity, not every fractional phase. */
export function redTickSpeed(state:RedSpeedState):RedSpeedState{
 validate(state);
 return {up:state.up.map(n=>Math.max(0,n-1)),down:state.down.map(n=>Math.max(0,n-1))};
}
const activePhases=[
 [7,15,23],
 [3,7,11,15,19,23],
 [1,3,5,7,9,11,13,15,17,19,21,23],
 [1,2,3,5,6,7,9,10,11,13,14,15,17,18,19,21,22,23],
 Array.from({length:24},(_,i)=>i)
] as const;
export function redSpeedCanAct(stage:number,phase:number){
 if(!Number.isInteger(stage)||stage<0||stage>4||!Number.isInteger(phase)||phase<0||phase>=RED_SPEED_PHASES)throw new RangeError("invalid-red-speed-phase");
 return (activePhases[stage]! as readonly number[]).includes(phase);
}
export function redNextSpeedPhase(phase:number){
 if(!Number.isInteger(phase)||phase<0||phase>=RED_SPEED_PHASES)throw new RangeError("invalid-red-speed-phase");
 return (phase+1)%RED_SPEED_PHASES;
}

/** A missing phase is the legacy one-action-per-request policy. */
export function redActorCanAct(state:{readonly redSpeed?:RedSpeedState;readonly paralysisTurns?:number}|undefined,phase:number|undefined){
 if(phase===undefined)return true;
 return redSpeedCanAct(redSpeedStage(state?.redSpeed??redInitialSpeed(),1,(state?.paralysisTurns??0)>0),phase);
}
export function redTickActorSpeed<T extends {readonly redSpeed?:RedSpeedState}>(state:T):T{
 return state.redSpeed?{...state,redSpeed:redTickSpeed(state.redSpeed)}:state;
}
/** Find the next eligible phase without consuming a status opportunity. */
export function redNextActorPhase(state:{readonly redSpeed?:RedSpeedState;readonly paralysisTurns?:number}|undefined,phase:number){
 for(let n=0;n<24;n++){
  phase=redNextSpeedPhase(phase);
  if(redActorCanAct(state,phase))return phase;
 }
 throw Error("red-speed-no-action-phase");
}
