/** Server-internal adapter for the two dispatches of a charge move.
 * Source: pret/pmd-red@69fd3c1 dungeon_move_util.c (TryUseChosenMove,
 * SetTargetsForMove, matching charge permits zero PP), status_checks.c.
 * Not a public command: the scheduler supplies eligibility, interruption,
 * direction, terrain and weather. Call once per eligible actor opportunity.
 */
import {redChargeProfile,redChargeTerrainAllowed,redChargeImmediate,type RedChargeTerrain,type RedChargeWeather} from "./red-charge-rules.js";
import {executeRedMove,type RedMoveExecution} from "./red-move-execution.js";

export type RedPendingCharge=Readonly<{moveId:number;slot:number}>;
type Accepted=Extract<RedMoveExecution,{accepted:true}>;
type Failure=Extract<RedMoveExecution,{accepted:false}>;
export type RedChargeTurnInput=Omit<Parameters<typeof executeRedMove>[0],"chargeMode"|"chargeWeather">&{
 readonly pending:RedPendingCharge|null;
 readonly eligible:boolean;
 readonly interrupted:boolean;
 readonly terrain:RedChargeTerrain;
 readonly weather:RedChargeWeather;
};
export type RedChargeTurnResult=
 | {readonly kind:"skipped";readonly pending:RedPendingCharge|null}
 | {readonly kind:"cancelled";readonly pending:null}
 | {readonly kind:"rejected";readonly pending:RedPendingCharge|null;readonly reason:Failure["reason"]}
 | {readonly kind:"started";readonly pending:RedPendingCharge;readonly execution:Accepted}
 | {readonly kind:"released"|"immediate";readonly pending:null;readonly execution:Accepted};

export function executeRedChargeTurn(input:RedChargeTurnInput):RedChargeTurnResult{
 const {pending,eligible,interrupted,terrain,weather}=input;
 if(!eligible)return {kind:"skipped",pending};
 if(interrupted)return {kind:"cancelled",pending:null};
 const slot=pending?.slot??input.slot;
 const selected=Number.isInteger(slot)&&slot>=0?input.slots[slot]:undefined;
 if(pending&&(!selected||selected.moveId!==pending.moveId||!redChargeProfile(pending.moveId)))return {kind:"cancelled",pending:null};
 if(!selected)return {kind:"rejected",pending,reason:"invalid"};
 const profile=redChargeProfile(selected.moveId);
 if(!profile)return {kind:"rejected",pending,reason:"unsupported"};
 // Terrain failure policy remains an explicit pilot choice: reject before
 // spending initial PP, or clear an existing charge without further PP.
 if(!redChargeTerrainAllowed(profile.kind,terrain))return pending?{kind:"cancelled",pending:null}:{kind:"rejected",pending,reason:"invalid"};
 const mode=pending?"release":redChargeImmediate(profile.kind,weather)?"immediate":"start";
 const execution=executeRedMove({...input,slot,chargeMode:mode,chargeWeather:weather});
 if(!execution.accepted)return {kind:"rejected",pending,reason:execution.reason};
 if(mode==="start")return {kind:"started",pending:{moveId:selected.moveId,slot},execution};
 return {kind:mode==="release"?"released":"immediate",pending:null,execution};
}

export type RedDirectedCharge=RedPendingCharge&{readonly dx:number;readonly dy:number};
/** Shared autonomous dispatch. Undefined means no execution; the scheduler
 * consumes a pending opportunity even if the slot or terrain became invalid. */
export function executeRedAutonomousDispatch(
 dispatch:Parameters<typeof executeRedMove>[0],pending:RedDirectedCharge|null|undefined,
 terrainFor:(moveId:number)=>RedChargeTerrain|undefined,
 mismatch:string,
):{execution:Accepted;nextCharge:RedDirectedCharge|null|undefined}|undefined{
 const selected=dispatch.slots[dispatch.slot];
 if(pending||(selected&&redChargeProfile(selected.moveId))){
  const terrain=selected?terrainFor(selected.moveId):undefined;
  if(!terrain)return;
  const step=executeRedChargeTurn({...dispatch,pending:pending??null,eligible:true,interrupted:false,terrain,weather:dispatch.weather??"clear"});
  if(step.kind!=="started"&&step.kind!=="released"&&step.kind!=="immediate")return;
  return {execution:step.execution,nextCharge:step.kind==="started"?{...step.pending,dx:dispatch.dx,dy:dispatch.dy}:null};
 }
 const execution=executeRedMove(dispatch);
 if(!execution.accepted)throw Error(mismatch);
 return {execution,nextCharge:undefined};
}
