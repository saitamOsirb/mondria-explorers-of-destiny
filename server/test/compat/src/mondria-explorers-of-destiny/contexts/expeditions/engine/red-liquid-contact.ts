/** Terrain contact after a legal displacement. Source pret/pmd-red@69fd3c1,
 * dungeon_misc.c sub_806A5B8 and move_orb_effects_1.c BurnedStatusTarget.
 * Existing residual executor owns damage timing. Abilities (Water Veil,
 * Synchronize), Safeguard, IQ and forced displacement are not modeled here.
 */
import {redInflictStatus} from "./red-status.js";
import type {RedMovementProfile} from "./red-movement-rules.js";
import type {RedType} from "./red-damage-rules.js";
import type {DungeonFloor,DungeonPoint,DungeonEvent,RedStatusState} from "./types.js";
export function redLiquidContact<T extends RedStatusState&{readonly hp:number}>(
 floor:DungeonFloor,point:DungeonPoint,state:T,entityId:string,pmdId:number,
 profile:RedMovementProfile,types:readonly RedType[],events:DungeonEvent[],
):T{
 if(!floor.redSecondaryTerrain?.lavaTraversal||state.hp<=0)return state;
 const kind=floor.redSecondaryTerrain.cells.find(c=>c.x===point.x&&c.y===point.y)?.kind;
 if(kind==="water"){
  if(state.residualStatus!=="burn")return state;
  events.push({type:"status-ended",entityId,status:"burn"});
  return {...state,residualStatus:null,residualCountdown:0};
 }
 if(kind!=="lava")return state;
 let next=state;
 if((next.frozenTurns??0)>0){
  next={...next,frozenTurns:0};
  events.push({type:"status-ended",entityId,status:"freeze"});
 }
 if(profile.movementType===4||pmdId===146||pmdId===275)return next;
 const target={...next,types};
 const burned=redInflictStatus(target,"burn",()=>0);
 if(burned===target)return next;
 events.push({type:"status-applied",entityId,status:"burn",turns:127});
 // Preserve all actor-specific fields and copy only the burn-class patch.
 return {...next,residualStatus:burned.residualStatus,residualCountdown:burned.residualCountdown,paralysisTurns:burned.paralysisTurns};
}
