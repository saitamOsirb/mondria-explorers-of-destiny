// QA adapter over the same deterministic solo reducer and projection as the server.
// No accounts, storage, rewards, WebSocket or production admission are involved.
import {withStoryCompanion,shareStoryExperience} from "../../server/test/compat/src/mondria-explorers-of-destiny/contexts/expeditions/engine/rescue-team-progress.js";
import {beginSkyDungeon,stepSkyDungeon} from "../../server/test/compat/src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import {projectDungeonClientView} from "../../server/test/compat/src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
import {dtefRuleIndex,dungeonWallProximity,dungeonMapCamera} from "./reference-client/expedition/dungeon-map-art.js";
export {dtefRuleIndex,dungeonWallProximity,dungeonMapCamera};
export function startTinyWoods(speciesId:number,seed:number,partnerId?:number){
 const run=beginSkyDungeon({runId:"qa-tiny-woods",seed,stageId:"tiny-woods",pokemon:{individualId:"qa-hero",speciesId}});
 return partnerId===undefined?run:withStoryCompanion(run,partnerId);
}
export const projectTinyWoods=projectDungeonClientView;
export const stepTinyWoods=(run:Parameters<typeof stepSkyDungeon>[0],action:Parameters<typeof stepSkyDungeon>[1])=>shareStoryExperience(run,stepSkyDungeon(run,action,{rescueTeamRules:true}));

export {dungeonNextWalkLeg,dungeonWalkPosition,DUNGEON_WALK_MS} from "./reference-client/expedition/dungeon-visual-motion.js";
