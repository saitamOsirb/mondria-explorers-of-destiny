/** Pure restricted port of pret/pmd-red@69fd3c1 CalcDamage/sub_806E100.
 * Sources: dungeon_damage.c, dungeon_config.c, dungeon_data.c, math.c,
 * number_util.h, move_orb_effects_1.c.
 * Optional natural weather and Water Sport; no ability, equipment, IQ or special-form adjustments.
 * Explicit rolls are supplied by the authoritative caller; no RNG or persistence here.
 */
import {redWeatherDamageMultiplierQ16,redWeatherAccuracyStage} from "./red-weather-rules.js";
import type {RedChargeWeather} from "./red-charge-rules.js";
import {redMultiplyQ8,redValidateMultiplier} from "./red-stat-multipliers.js";
import type {RedStatMultipliers} from "./types.js";
const Q8=256,Q16=65536;
const ATTACK=[64,69,74,79,84,89,102,115,128,179,256,332,384,409,422,435,448,460,473,486,512] as const;
const DEFENSE=[64,69,74,79,84,89,102,140,179,222,256,332,384,409,422,435,448,460,473,486,512] as const;
const ACCURACY=[84,89,94,102,110,115,140,153,179,204,256,320,384,409,422,435,448,460,473,486,512] as const;
const EVASION=[512,486,473,460,448,435,422,409,384,345,256,204,179,153,128,102,89,76,64,51,38] as const;
export type RedStatKind="attack"|"defense"|"accuracy"|"evasion";
const TABLES={attack:ATTACK,defense:DEFENSE,accuracy:ACCURACY,evasion:EVASION};
function integer(value:number,min:number,max:number,label:string):number{
 if(!Number.isInteger(value)||value<min||value>max)throw new RangeError("invalid-red-"+label);
 return value;
}
/** Neutral is 10; the original stat-drop routine clamps to 0. */
export function redStageMultiplierQ8(kind:RedStatKind,stage:number):number{
 return TABLES[kind][integer(stage,0,20,"stage")]!;
}
export function redLowerStage(stage:number,amount=1):number{
 return Math.max(0,integer(stage,0,20,"stage")-integer(amount,1,20,"stage-drop"));
}
function mulFixed(a:number,b:number,scale:number):number{
 const product=a*b;
 if(!Number.isSafeInteger(product))throw new RangeError("red-fixed-overflow");
 return Math.sign(product)*Math.floor((Math.abs(product)+scale/2)/scale);
}
export const RED_TYPES=["TYPE_NONE","TYPE_NORMAL","TYPE_FIRE","TYPE_WATER","TYPE_GRASS","TYPE_ELECTRIC","TYPE_ICE","TYPE_FIGHTING","TYPE_POISON","TYPE_GROUND","TYPE_FLYING","TYPE_PSYCHIC","TYPE_BUG","TYPE_ROCK","TYPE_GHOST","TYPE_DRAGON","TYPE_DARK","TYPE_STEEL"] as const;
export type RedType=typeof RED_TYPES[number];
const PHYSICAL=new Set<RedType>(["TYPE_NONE","TYPE_NORMAL","TYPE_FIGHTING","TYPE_POISON","TYPE_GROUND","TYPE_FLYING","TYPE_BUG","TYPE_ROCK","TYPE_GHOST","TYPE_STEEL"]);
const CHART=[
 "222222222222222222","222222222222212221","221132322222312123","223112222322232122",
 "221312221312132121","222311222032222122","221132122332222321","232222321211132233",
 "222232221122211220","223213223202132223","222231232222312221","222222233221222201",
 "221232211213221231","223222312132322221","202222222223223211","222222222222222321",
 "222222212223223211","221121322222232221"
] as const;
type Effect=0|1|2|3;
const EFFECT_Q16=[0x8000,0xE666,0x10000,0x18000] as const;
const COMBINED=[[0,0,0,1],[0,1,1,2],[0,1,2,3],[1,2,3,3]] as const;
function typeIndex(type:RedType):number{
 const index=RED_TYPES.indexOf(type);
 if(index<0)throw new RangeError("invalid-red-type");
 return index;
}
export function redIsPhysical(type:RedType):boolean{
 typeIndex(type);return PHYSICAL.has(type);
}
/** 'Immune' in the original type chart is 0.5x, not zero.
 * Ability immunities are a different branch, intentionally not implemented.
 */
export function redTypeEffect(move:RedType,target:readonly [RedType,RedType],exposed=false){
 const row=CHART[typeIndex(move)]!;
 const one=(type:RedType):Effect=>{
  const index=typeIndex(type);
  return !exposed&&type==="TYPE_GHOST"&&(move==="TYPE_NORMAL"||move==="TYPE_FIGHTING")?0:Number(row[index]) as Effect;
 };
 const first=one(target[0]),second=one(target[1]);
 return {effectiveness:COMBINED[first][second],multiplierQ16:mulFixed(EFFECT_Q16[first],EFFECT_Q16[second],Q16)};
}
export interface RedDamageActor extends RedStatMultipliers{
 readonly level:number;readonly teamMember:boolean;
 readonly attack:number;readonly specialAttack:number;
 readonly defense:number;readonly specialDefense:number;
 readonly attackStage?:number;readonly specialAttackStage?:number;
 readonly defenseStage?:number;readonly specialDefenseStage?:number;
 readonly types:readonly [RedType,RedType];
}
export interface RedDamageInput{
 readonly attacker:RedDamageActor;readonly target:RedDamageActor;
 readonly moveType:RedType;readonly power:number;
 readonly critChance:number;readonly critRoll:number;readonly varianceRoll:number;
 readonly targetExposed?:boolean;
 readonly moveModifierQ8?:number;
 readonly waterSport?:boolean;
 readonly weather?:RedChargeWeather;
}
function validateActor(actor:RedDamageActor){
 integer(actor.level,1,100,"level");
 for(const v of [actor.attack,actor.specialAttack,actor.defense,actor.specialDefense])integer(v,0,255,"stat");
 for(const v of [actor.attackStage,actor.specialAttackStage,actor.defenseStage,actor.specialDefenseStage])integer(v??10,0,20,"stage");
 for(const v of [actor.attackMultiplierQ8,actor.defenseMultiplierQ8,actor.specialAttackMultiplierQ8,actor.specialDefenseMultiplierQ8])redValidateMultiplier(v??256);
 if(actor.types.length!==2)throw new RangeError("invalid-red-types");
 actor.types.forEach(typeIndex);
}
/** Core neutral-condition damage only: exact original constants/rounding in
 * the bounded supported stat domain. Base clamped BEFORE modifiers and variance.
 * Accuracy, status move resolution and ability immunities must precede this call.
 */
export function redCalculateDamage(input:RedDamageInput){
 const {attacker,target,moveType}=input;
 validateActor(attacker);validateActor(target);
 const power=integer(input.power,0,200,"power");
 const critChance=integer(input.critChance,0,100,"crit-chance");
 const critRoll=integer(input.critRoll,0,99,"crit-roll");
 const varianceRoll=integer(input.varianceRoll,0,0x3fff,"variance-roll");
 const physical=redIsPhysical(moveType);
 const rawAtk=physical?attacker.attack:attacker.specialAttack;
 const rawDef=physical?target.defense:target.specialDefense;
 const atkStage=(physical?attacker.attackStage:attacker.specialAttackStage)??10;
 const defStage=(physical?target.defenseStage:target.specialDefenseStage)??10;
 const atk=Math.min(999,redScaledStat(rawAtk+power,"attack",atkStage,(physical?attacker.attackMultiplierQ8:attacker.specialAttackMultiplierQ8)??256));
 const def=redScaledStat(rawDef,"defense",defStage,(physical?target.defenseMultiplierQ8:target.specialDefenseMultiplierQ8)??256);
 // /8 and /3 use original positive-magnitude fixed division; /8 is exact here.
 const term=(atk-def)*(Q16/8)+(attacker.teamMember?attacker.level*0xAAAA:Math.floor(rawAtk*Q16/3));
 const quadratic=mulFixed(mulFixed(term,term,Q16),0xCCC,Q16);
 const baseQ16=Math.max(Q16,Math.min(999*Q16,quadratic+2*term-def*Q16+10*Q16));
 const type=redTypeEffect(moveType,target.types,input.targetExposed);
 const stab=moveType!=="TYPE_NONE"&&attacker.types.includes(moveType);
 let multiplier=type.multiplierQ16;
 if(stab)multiplier=mulFixed(multiplier,0x18000,Q16);
 if(input.weather!==undefined)multiplier=mulFixed(multiplier,redWeatherDamageMultiplierQ16(input.weather,moveType),Q16);
 if(input.waterSport&&moveType==="TYPE_FIRE")multiplier=mulFixed(multiplier,0x8000,Q16);
 const critical=attacker.teamMember&&critRoll<critChance;
 if(critical)multiplier=mulFixed(multiplier,0x18000,Q16);
 const scaled=mulFixed(mulFixed(baseQ16,multiplier,Q16),integer(input.moveModifierQ8??256,0,65535,"move-modifier")*256,Q16);
 const damage=Math.floor((mulFixed(scaled,0xE000+varianceRoll,Q16)+Q16/2)/Q16);
 return {damage,critical:critical&&damage!==0,stab,physical,effectiveness:type.effectiveness,baseQ16,attack:atk,defense:def};
}

/** Restricted AccuracyCalc (dungeon_move_util.c). A value above 100
 * bypasses stages; otherwise each stage multiplication truncates separately.
 * The caller decides which original accuracy field/check is applicable.
 */
export function redAccuracyCheck(input:{
 readonly accuracy:number;readonly accuracyStage:number;readonly evasionStage:number;
 readonly roll:number;readonly targetExposed?:boolean;
 readonly moveSymbol?:string;readonly weather?:RedChargeWeather;
}){
 const accuracy=integer(input.accuracy,0,125,"accuracy");
 const roll=integer(input.roll,0,99,"accuracy-roll");
 integer(input.accuracyStage,0,20,"stage");
 const a=redStageMultiplierQ8("accuracy",redWeatherAccuracyStage(input.weather??"clear",input.moveSymbol,input.accuracyStage));
 integer(input.evasionStage,0,20,"stage");
 const e=redStageMultiplierQ8("evasion",input.targetExposed?10:input.evasionStage);
 if(accuracy>100)return {hit:true,threshold:accuracy};
 if(input.moveSymbol==="MOVE_THUNDER"&&input.weather==="rain")return {hit:true,threshold:100};
 const threshold=Math.floor(Math.floor(accuracy*a/Q8)*e/Q8);
 return {hit:roll<threshold,threshold};
}

/** Keep Q8 precision between stage and direct multiplier, then truncate to integer. */
export function redScaledStat(value:number,kind:"attack"|"defense",stage=10,multiplierQ8=256){
 return Math.floor(redMultiplyQ8(value*redStageMultiplierQ8(kind,stage),redValidateMultiplier(multiplierQ8))/256);
}
