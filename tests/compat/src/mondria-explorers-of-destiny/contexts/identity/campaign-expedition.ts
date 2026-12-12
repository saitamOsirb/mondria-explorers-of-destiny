import {ensureStoryCompanionCombat,growCompanionVitals} from "../expeditions/engine/story-companion-combat.js";
import {configuredRedCatalog,requireRedCatalog} from "../expeditions/engine/red-rescue-catalog.js";
import { randomInt, randomUUID } from "node:crypto";
import { withStoryCompanion, shareStoryExperience } from "../expeditions/engine/rescue-team-progress.js";
import { beginSkyDungeon, stepSkyDungeon } from "../expeditions/engine/engine.js";
import { withDungeonExitTile } from "../expeditions/engine/layout.js";
import { projectDungeonClientView } from "../expeditions/engine/client-projection.js";
import type { DungeonRun } from "../expeditions/engine/types.js";
import type { ExplorersExpeditionCommand } from "../expeditions/expedition-wire.js";
import type { CampaignSave } from "./account-campaign-store.js";

/** Campaign ownership is checked by the store before constructing this actor. */
export function beginCampaignExpedition(save:CampaignSave, seed=randomInt(0,2147483647),runId=randomUUID(),existing?:DungeonRun):DungeonRun{
 // New runs receive B4F; existing persisted runs keep their original total.
 const red=existing?(existing.redProgression?requireRedCatalog(existing.redProgression):undefined):configuredRedCatalog();
 return withStoryCompanion({...beginSkyDungeon({runId,seed,stageId:"tiny-woods",pokemon:{individualId:save.id,speciesId:save.hero}},red),totalFloors:4},save.partner);
}
/** Resume from the completed first rescue without resetting earned XP. */
export function beginThunderwaveExpedition(save:CampaignSave,previous:DungeonRun,seed=randomInt(0,2147483647),runId=randomUUID()):DungeonRun{
 if(previous.dungeonId!=="tiny-woods"||previous.status!=="cleared"||previous.hero.individualId!==save.id||previous.hero.speciesId!==save.hero)throw Error("invalid-campaign-predecessor");
 const prior=withStoryCompanion(previous,save.partner);
 const next=beginSkyDungeon({runId,seed,stageId:"thunderwave-cave",pokemon:{individualId:save.id,speciesId:save.hero}},prior.redProgression?requireRedCatalog(prior.redProgression):undefined);
 return ensureStoryCompanionCombat({...next,totalFloors:6,hero:{...prior.hero,x:next.hero.x,y:next.hero.y,hp:prior.hero.maxHp,moves:prior.hero.moves.map(move=>({...move,pp:move.maxPp}))},bag:prior.bag,...(prior.companionProgress?{companionProgress:prior.companionProgress}:{})},next.redProgression?requireRedCatalog(next.redProgression):undefined);
}
export function campaignExpeditionView(run:DungeonRun){return projectDungeonClientView(run);}
export function applyCampaignExpedition(run:DungeonRun,command:ExplorersExpeditionCommand){
 const requestId=command.requestId;
 if(command.action==="state")return {run,event:{version:1,kind:"session",requestId,view:campaignExpeditionView(run)}};
 if(command.action==="abandon"){
  if(run.status!=="active"||run.revision!==command.expectedRevision)
   return {run,event:{version:1,kind:"error",requestId,code:"STALE"}};
  const next:DungeonRun={...run,status:"abandoned",revision:run.revision+1};
  return {run:next,event:{version:1,kind:"abandon",requestId,status:"abandoned",revision:next.revision}};
 }
 const result=shareStoryExperience(run,stepSkyDungeon(run,command.turn,{rescueTeamRules:true,...(run.redProgression?{redCatalog:requireRedCatalog(run.redProgression)}:{})}));
 return {run:result.run,event:{version:1,kind:"turn",requestId,accepted:result.accepted,
  closed:result.run.status!=="active",view:campaignExpeditionView(result.run),events:result.accepted?result.events:[],...(!result.accepted?{reason:result.reason}:{})}};
}

export type CampaignRevisitStage="tiny-woods"|"thunderwave-cave";
export function campaignRevisitStages(main:DungeonRun,first:DungeonRun|null,firstStoryDone:boolean,caveStoryDone:boolean):CampaignRevisitStage[]{
 const stages:CampaignRevisitStage[]=[];
 // The saved first-rescue snapshot survives every later main-story run.
 if(firstStoryDone&&((main.dungeonId==="tiny-woods"&&main.status==="cleared")||(first?.dungeonId==="tiny-woods"&&first.status==="cleared")))stages.push("tiny-woods");
 if(caveStoryDone&&main.dungeonId==="thunderwave-cave"&&main.status==="cleared")stages.push("thunderwave-cave");
 // Finish pending mandatory dialogue before starting optional expeditions.
 if(main.status==="cleared"&&((main.dungeonId==="tiny-woods"&&!firstStoryDone)||(main.dungeonId==="thunderwave-cave"&&!caveStoryDone)))return [];
 return stages;
}
export function beginCampaignRevisit(save:CampaignSave,main:DungeonRun,stage:CampaignRevisitStage,seed=randomInt(0,2147483647),runId=randomUUID()):DungeonRun{
 if(main.hero.individualId!==save.id||main.hero.speciesId!==save.hero||!["tiny-woods","thunderwave-cave"].includes(stage))throw Error("invalid-revisit-identity");
 const prior=withStoryCompanion(main,save.partner);
 const next=beginSkyDungeon({runId,seed,stageId:stage,pokemon:{individualId:save.id,speciesId:save.hero}},prior.redProgression?requireRedCatalog(prior.redProgression):undefined);
 return ensureStoryCompanionCombat({...next,campaignRevisit:true,totalFloors:stage==="tiny-woods"?4:6,hero:{...prior.hero,x:next.hero.x,y:next.hero.y,hp:prior.hero.maxHp,moves:prior.hero.moves.map(move=>({...move,pp:move.maxPp}))},bag:prior.bag,...(prior.companionProgress?{companionProgress:prior.companionProgress}:{})},next.redProgression?requireRedCatalog(next.redProgression):undefined);
}
/** Only a successful revisit commits progression; main location, story and run ID stay unchanged. */
export function finishCampaignRevisit(main:DungeonRun,revisit:DungeonRun):DungeonRun{
 if(main.redProgression!==revisit.redProgression||revisit.status!=="cleared"||main.hero.individualId!==revisit.hero.individualId||main.hero.speciesId!==revisit.hero.speciesId||revisit.hero.dungeonExperience<main.hero.dungeonExperience)throw Error("invalid-revisit-result");
 const {hero}=revisit;
 const vitals=revisit.storyCompanionVitals;
 const merged=vitals?growCompanionVitals(main.storyCompanionVitals??{hp:vitals.maxHp,maxHp:vitals.maxHp},vitals.maxHp):main.storyCompanionVitals;
 return {...main,...(merged?{storyCompanionVitals:merged}:{}),revision:main.revision+1,hero:{...hero,x:main.hero.x,y:main.hero.y,hp:Math.min(hero.maxHp,main.hero.hp+Math.max(0,hero.maxHp-main.hero.maxHp)),moves:main.hero.moves},bag:revisit.bag,...(revisit.companionProgress?{companionProgress:revisit.companionProgress}:{})};
}

/** Upgrade existing optional runs, including a save already inside the final chamber. */
export function normalizeCampaignRevisit(run:DungeonRun):DungeonRun{
 const floor=run.floorNumber===run.totalFloors?withDungeonExitTile(run.floor):run.floor;
 return ensureStoryCompanionCombat(run.campaignRevisit&&floor===run.floor?run:{...run,campaignRevisit:true,floor},run.redProgression?requireRedCatalog(run.redProgression):undefined);
}
