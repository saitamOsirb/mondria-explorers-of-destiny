import {rescueCinematicStepCount} from "../../../shared/rescue-cinematic-controller.js";
import type {DungeonRun} from "../expeditions/engine/types.js";

/** Reuse the existing shot counts, but persist progress in the independent save.
 * The old Chronicles flags and roster are deliberately not involved. */
export const ACCOUNT_RESCUE_SCENES=["caterpie-reunion","base-camp-arrival","magnemite-briefing"] as const;
// Two independent camp shots (night and dawn) precede the Magnemite briefing.
export const ACCOUNT_REST_STEPS=2;
export const ACCOUNT_RESCUE_STEPS=ACCOUNT_REST_STEPS+ACCOUNT_RESCUE_SCENES.reduce((n,id)=>n+rescueCinematicStepCount(id),0);
export function accountRescueStoryStep(run:DungeonRun|undefined,campaignId:string,step:number,expectedStep?:number):number|null{
 if(!run||run.hero.individualId!==campaignId||run.dungeonId!=="tiny-woods"||run.status!=="cleared")return null;
 if(!Number.isSafeInteger(step)||step<0||step>ACCOUNT_RESCUE_STEPS)return null;
 if(expectedStep===undefined)return step;
 // Stale requests return the current step instead of advancing twice.
 if(!Number.isSafeInteger(expectedStep)||expectedStep<0||expectedStep>=ACCOUNT_RESCUE_STEPS)return null;
 return expectedStep===step?step+1:step;
}

/** Separate sequence: old saves keep the original eleven introductory shots. */
export const ACCOUNT_THUNDERWAVE_STEPS=5;
export const THUNDERWAVE_REWARD={poke:500,items:[{kind:"reviver-seed",quantity:1},{kind:"rawst-berry",quantity:1}]} as const;
export function accountThunderwaveStoryStep(run:DungeonRun|undefined,campaignId:string,step:number,expectedStep?:number):number|null{
 if(!run||run.hero.individualId!==campaignId||run.dungeonId!=="thunderwave-cave"||run.status!=="cleared")return null;
 if(!Number.isSafeInteger(step)||step<0||step>ACCOUNT_THUNDERWAVE_STEPS)return null;
 if(expectedStep===undefined)return step;
 if(!Number.isSafeInteger(expectedStep)||expectedStep<0||expectedStep>=ACCOUNT_THUNDERWAVE_STEPS)return null;
 return expectedStep===step?step+1:step;
}
