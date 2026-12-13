/** Original profile stats, provisional Mondria basic damage and deterministic targeting.
 * Reference: pret/pmd-red@69fd3c1, dungeon_ai_attack.c (ChooseAIMove/TargetRegularAttack),
 * dungeon_damage.c (team EXP), run_dungeon.c (forced loss).
 */
import {canWalk} from "./layout.js";
import {redAttackStep} from "./red-terrain-persistence.js";
import {canSeeDungeonPosition} from "./vision.js";
import {redProgressAt,type RedCatalog} from "./red-rescue-catalog.js";
import {ensureStoryCompanionPosition} from "./story-companion-movement.js";
import type {DungeonEnemy,DungeonFloor,DungeonPoint,DungeonRun,DungeonCompanionVitals} from "./types.js";
export function ensureStoryCompanionCombat(run:DungeonRun,red:RedCatalog|undefined):DungeonRun{
 const positioned=ensureStoryCompanionPosition(run);
 if(!run.redProgression||!run.companionProgress||run.status!=="active"||run.storyCompanionVitals)return positioned;
 if(!red||red.digest!==run.redProgression)throw Error("red-catalog-digest-mismatch");
 const stats=redProgressAt(red.byDex(run.companionProgress.speciesId),run.companionProgress.dungeonLevel);
 return {...positioned,storyCompanionVitals:{hp:stats.maxHp,maxHp:stats.maxHp}};
}
export function dungeonBasicDamage(attack:number,defense:number):number{
 return Math.max(1,3+attack-Math.floor(defense/2));
}
export function chooseCompanionMelee(floor:DungeonFloor,position:DungeonPoint,enemies:readonly DungeonEnemy[],wallAttacker=false):number{
 return enemies.findIndex(e=>e.hp>0&&!e.boss&&canSeeDungeonPosition(floor,position,e)&&redAttackStep(floor,position,e.x-position.x,e.y-position.y,wallAttacker));
}
export function growCompanionVitals(vitals:DungeonCompanionVitals,maximum:number):DungeonCompanionVitals{
 return {...vitals,maxHp:maximum,hp:Math.min(maximum,vitals.hp+Math.max(0,maximum-vitals.maxHp))};
}
export function healCompanionTurn(vitals:DungeonCompanionVitals):DungeonCompanionVitals{
 if(vitals.hp===0||vitals.hp>=vitals.maxHp)return {...vitals,recoveryCarry:0};
 const recovery=(vitals.recoveryCarry??0)+vitals.maxHp;
 const hp=Math.min(vitals.maxHp,vitals.hp+Math.floor(recovery/200));
 return {...vitals,hp,recoveryCarry:hp===vitals.maxHp?0:recovery%200};
}
export function enemyTargetsCompanion(floor:DungeonFloor,enemy:DungeonPoint,hero:DungeonPoint,partner:DungeonPoint,attackAllowed:typeof canWalk=canWalk):boolean{
 const distance=(p:DungeonPoint)=>Math.max(Math.abs(enemy.x-p.x),Math.abs(enemy.y-p.y));
 const melee=(p:DungeonPoint)=>attackAllowed(floor,enemy,p.x-enemy.x,p.y-enemy.y);
 if(!canSeeDungeonPosition(floor,enemy,partner))return false;
 if(melee(partner)&&!melee(hero))return true;
 if(melee(hero))return false;
 return !canSeeDungeonPosition(floor,enemy,hero)||distance(partner)<distance(hero);
}
