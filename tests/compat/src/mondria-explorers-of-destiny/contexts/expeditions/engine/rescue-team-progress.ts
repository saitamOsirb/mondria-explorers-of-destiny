import {ensureStoryCompanionCombat} from "./story-companion-combat.js";
import {requireRedCatalog,redProgressAt,redExpBounds} from "./red-rescue-catalog.js";
import type {DungeonRun,DungeonStepResult} from "./types.js";
/** Legacy story partner receives prior expedition EXP under shared XP policy. */
export function withStoryCompanion(run:DungeonRun,speciesId:number):DungeonRun{
 if(!Number.isSafeInteger(speciesId)||speciesId<1||speciesId>2000)throw Error("invalid-story-companion");
 if(run.companionProgress){
  if(run.companionProgress.speciesId!==speciesId)throw Error("story-companion-mismatch");
  return ensureStoryCompanionCombat(run,run.redProgression&&run.status==="active"?requireRedCatalog(run.redProgression):undefined);
 }
 if(run.redProgression){
  const red=requireRedCatalog(run.redProgression),profile=red.byDex(speciesId),progress=redProgressAt(profile,5);
  return ensureStoryCompanionCombat({...run,companionProgress:{speciesId,dungeonLevel:5,dungeonExperience:progress.experience,...redExpBounds(profile,5)}},red);
 }
 return {...run,companionProgress:{speciesId,dungeonLevel:run.hero.dungeonLevel,dungeonExperience:run.hero.dungeonExperience}};
}
/** Only accepted authoritative turns award shared experience. No simulated HP. */
export function shareStoryExperience(before:DungeonRun,result:DungeonStepResult):DungeonStepResult{
 const member=before.companionProgress;
 if(before.redProgression||!result.accepted||!member)return result;
 const gained=Math.max(0,result.run.hero.dungeonExperience-before.hero.dungeonExperience);
 if(!gained)return result;
 const dungeonExperience=member.dungeonExperience+gained;
 const dungeonLevel=Math.min(100,Math.max(member.dungeonLevel,Math.floor(dungeonExperience/10)));
 return {...result,run:{...result.run,companionProgress:{...member,dungeonLevel,dungeonExperience}}};
}
