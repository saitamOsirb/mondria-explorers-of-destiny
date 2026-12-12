/**
 * Pure PMD Red rules; server-side, no mutable global state.
 * Reference pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8:
 * pokemon.c, dungeon_damage.c, dungeon_leveling.c, dungeon_config.c,
 * dungeon_data.c, dungeon_mon_recruit.c. Not a complete combat or AI port.
 */
export const RED_EXP_CAP=9_999_999;
export const RED_TACTIC_LEVELS={
 together:1, "go-after-foes":1, "avoid-first-hit":1, "get-away":10,
 "wait-there":15, "keep-distance":20, "go-other-way":25,
 "avoid-trouble":35, "be-patient":40,
} as const;
export type RedTactic=keyof typeof RED_TACTIC_LEVELS;
export function redUnlockedTactics(level:number):RedTactic[]{
 checkLevel(level);
 return (Object.keys(RED_TACTIC_LEVELS) as RedTactic[]).filter(t=>RED_TACTIC_LEVELS[t]<=level);
}
function checkLevel(level:number):void{
 if(!Number.isInteger(level)||level<1||level>100)throw new RangeError("invalid-red-level");
}
export type RedExpMultiplier="basic"|"move"|"linked";
export function redEnemyExperience(baseYield:number,level:number,multiplier:RedExpMultiplier):number{
 checkLevel(level);
 if(!Number.isSafeInteger(baseYield)||baseYield<0||baseYield>RED_EXP_CAP)throw new RangeError("invalid-red-exp-yield");
 if(!["basic","move","linked"].includes(multiplier))throw new RangeError("invalid-red-exp-multiplier");
 const exp=baseYield+Math.trunc(baseYield*(level-1)/10);
 return Math.max(1,multiplier==="basic"?Math.trunc(exp/2):multiplier==="linked"?Math.trunc(exp*3/2):exp);
}
export interface RedGrowthRow {
 readonly level:number;readonly experience:number;readonly hp:number;readonly attack:number;
 readonly specialAttack:number;readonly defense:number;readonly specialDefense:number;
}
export interface RedProgress {
 readonly level:number;readonly experience:number;readonly hp:number;readonly maxHp:number;
 readonly attack:number;readonly specialAttack:number;readonly defense:number;readonly specialDefense:number;
}
/** Applies every crossed threshold, including multiple level-ups in one turn.
 * The caller owns the Pokémon's initial stats, HP cap rules, events and learnsets.
 */
export function advanceRedProgress(current:RedProgress,growth:readonly RedGrowthRow[],gained:number):RedProgress{
 checkLevel(current.level);
 if(!Number.isSafeInteger(gained)||gained<0||!Number.isSafeInteger(current.experience)||current.experience<0||current.experience>RED_EXP_CAP||growth.length!==100)
  throw new RangeError("invalid-red-progress");
 let previous=-1;
 for(const [i,row] of growth.entries()){
  if(row.level!==i+1||!Number.isSafeInteger(row.experience)||row.experience<previous||row.experience<0||row.experience>RED_EXP_CAP||
    [row.hp,row.attack,row.specialAttack,row.defense,row.specialDefense].some(v=>!Number.isInteger(v)||v<0))throw new RangeError("invalid-red-growth-row");
  previous=row.experience;
 }
 if(current.level===100||gained===0)return current;
 const next={...current,experience:Math.min(RED_EXP_CAP,current.experience+gained)};
 while(next.level<100){
  const row=growth[next.level]!;
  if(row.experience>next.experience)break;
  next.level++;next.maxHp=Math.min(999,next.maxHp+row.hp);next.hp=Math.min(next.maxHp,next.hp+row.hp);
  next.attack=Math.min(255,next.attack+row.attack);next.specialAttack=Math.min(255,next.specialAttack+row.specialAttack);
  next.defense=Math.min(255,next.defense+row.defense);next.specialDefense=Math.min(255,next.specialDefense+row.specialDefense);
 }
 return next;
}
/** Recruitment chance in thousandths, before dungeon/story/party eligibility. */
export function redRecruitThreshold(baseRate:number,leaderLevel:number,friendBow:boolean):number{
 checkLevel(leaderLevel);
 if(!Number.isInteger(baseRate)||baseRate< -999||baseRate>1000)throw new RangeError("invalid-red-recruit-rate");
 if(baseRate===-999)return 0;
 const bonus=leaderLevel<30?0:leaderLevel<40?50:leaderLevel<50?75:leaderLevel<60?100:leaderLevel<70?125:leaderLevel<80?150:leaderLevel<90?175:240;
 return Math.max(0,Math.min(1000,baseRate+bonus+(friendBow?100:0)));
}
/** A deterministic server-supplied roll; never use client-supplied randomness. */
export function redRecruitRoll(baseRate:number,leaderLevel:number,friendBow:boolean,roll:number):boolean{
 if(!Number.isInteger(roll)||roll<0||roll>=1000)throw new RangeError("invalid-red-recruit-roll");
 return roll<redRecruitThreshold(baseRate,leaderLevel,friendBow);
}
