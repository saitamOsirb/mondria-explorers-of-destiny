/** Original move action planning, deliberately independent of damage resolution.
 * Reference: pret/pmd-red@69fd3c1 data/move/move_data.json,
 * dungeon_move.c, dungeon_range.c, move_orb_actions_3.c.
 * Uses Mondria's current walkability and room visibility rules. Does not
 * claim full cartridge parity (accuracy, immunities, statuses, PP-on-miss).
 */
import {redNaturePowerDefinition,redRoomDefinition,redRoomTargetIds,type RedRoomCombatContext} from "./red-room-rules.js";
import {redChargeProfile,redIncomingChargePolicy,type RedChargeMode} from "./red-charge-rules.js";
import {redLinkedPolicy} from "./red-linked-effects.js";
import {redSpeedPolicy} from "./red-speed-effects.js";
import {redMultiplierPolicy} from "./red-stat-multipliers.js";
import {redStagePolicy} from "./red-stat-effects.js";
import {redChainKind} from "./red-multi-hit.js";
import {traceRedProjectile} from "./red-projectile.js";
import {isWalkable,roomAt} from "./layout.js";
import {redAttackStep,redLeaderWallTile,redWallActorTile} from "./red-terrain-persistence.js";
import {canSeeDungeonPosition} from "./vision.js";
import type {DungeonFloor,DungeonPoint,DungeonEnemy} from "./types.js";
import type {RedMoveCatalog,RedMoveDefinition,RedMoveSlot} from "./red-move-catalog.js";

export type RedPlannedEffect="damage"|"lower-attack"|"lower-defense"|"damage-paralysis"|"paralysis"|"weight-damage"|"water-sport"|"helping-hand"|"burn"|"poison"|"sleep"|"damage-burn"|"damage-poison"|"bad-poison"|"damage-bad-poison"|"damage-freeze"|"confusion"|"damage-confusion"|"damage-flinch"|"damage-constriction"|"drain"|"multi-hit"|"self-stage"|"target-stage"|"damage-stage"|"target-multiplier"|"damage-multiplier"|"self-speed"|"team-speed"|"target-speed"|"damage-speed"|"leech-seed"|"immobilize"|"wrap"|"ingrain"|"charge-start"|"charge-release"|"room-earthquake"|"room-magnitude";
export type RedMovePlan=
 | {readonly accepted:false;readonly reason:"invalid"|"no-pp"|"unsupported"|"no-target"}
 | {readonly accepted:true;readonly definition:RedMoveDefinition;readonly effect:RedPlannedEffect;
    readonly targetIds:readonly string[];readonly nextSlots:readonly RedMoveSlot[]};

export function redMoveEffect(move:RedMoveDefinition,hasSpeed=false):RedPlannedEffect|undefined{
 if(move.numberOfChainedHits!==1)return redChainKind(move)?"multi-hit":undefined;
 const linked=redLinkedPolicy(move);if(linked)return linked;
 const speed=redSpeedPolicy(move);
 if(speed)return hasSpeed?speed.mode==="self"?"self-speed":speed.mode==="team"?"team-speed":speed.mode==="target"?"target-speed":"damage-speed":undefined;
 const multiplier=redMultiplierPolicy(move);
 if(multiplier)return multiplier.chance===undefined?"target-multiplier":"damage-multiplier";
 const stages=redStagePolicy(move);
 if(stages)return stages.mode==="self"?"self-stage":stages.mode==="target"?"target-stage":"damage-stage";
 switch(move.symbol){
  case "MOVE_BITE":case "MOVE_STOMP":case "MOVE_NEEDLE_ARM":case "MOVE_ROLLING_KICK":
  case "MOVE_HEADBUTT":case "MOVE_ASTONISH":case "MOVE_HYPER_FANG":case "MOVE_BONE_CLUB":
   return move.effectKey==="MoveDescriptionCringe"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"damage-flinch":undefined;
  case "MOVE_ROCK_SLIDE":
   return move.effectKey==="MoveDescriptionRockSlide"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"damage-flinch":undefined;
  case "MOVE_FAKE_OUT":
   return move.effectKey==="MoveDescriptionFakeOut"&&move.rangeID==="MOVE_RANGE_TWO_TILES_FOE"?"damage-flinch":undefined;
  case "MOVE_CLAMP":case "MOVE_BIND":case "MOVE_SAND_TOMB":
   return move.effectKey==="MoveDescriptionConstriction"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"damage-constriction":undefined;
  case "MOVE_FIRE_SPIN":
   return move.effectKey==="MoveDescriptionFireSpin"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"damage-constriction":undefined;
  // Source move_orb_actions_1/2/3.c: aerial exceptions and Surf.
  case "MOVE_STUN_SPORE":
   return move.type==="TYPE_GRASS"&&move.effectKey==="MoveDescriptionStunSpore"&&move.rangeID==="MOVE_RANGE_ONE_TILE_FOE"&&move.targetingFlags===0x20?"paralysis":undefined;
  case "MOVE_SWIFT":
   return move.type==="TYPE_NORMAL"&&move.effectKey==="MoveDescriptionNeverMiss"&&move.rangeID==="MOVE_RANGE_CUTS_CORNERS_FOE"&&move.targetingFlags===0x80?"damage":undefined;
  case "MOVE_GUST":case "MOVE_SKY_UPPERCUT":case "MOVE_SURF":
   return move.rangeID==="MOVE_RANGE_FRONT_FOE"?"damage":undefined;
  case "MOVE_TWISTER":
   return move.rangeID==="MOVE_RANGE_FRONT_FOE"?"damage-flinch":undefined;
  case "MOVE_THUNDER":
   return move.rangeID==="MOVE_RANGE_FRONT_FOE"?"damage-paralysis":undefined;
  case "MOVE_WHIRLPOOL":
   return move.effectKey==="MoveDescriptionWhirlpool"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"damage-constriction":undefined;
  case "MOVE_ABSORB":case "MOVE_MEGA_DRAIN":case "MOVE_GIGA_DRAIN":case "MOVE_LEECH_LIFE":
   return move.effectKey==="MoveDescriptionDrain"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"drain":undefined;
  case "MOVE_CONFUSE_RAY":
   return move.type==="TYPE_GHOST"&&move.effectKey==="MoveDescriptionConfuseRay"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"confusion":undefined;
  case "MOVE_SUPERSONIC":
   return move.type==="TYPE_NORMAL"&&move.effectKey==="MoveDescriptionConfuse"&&move.rangeID==="MOVE_RANGE_CUTS_CORNERS_FOE"?"confusion":undefined;
  case "MOVE_CONFUSION":
   return move.type==="TYPE_PSYCHIC"&&move.effectKey==="MoveDescriptionConfuseChance"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"damage-confusion":undefined;
  case "MOVE_PSYBEAM":case "MOVE_SIGNAL_BEAM":
   return move.effectKey==="MoveDescriptionConfuseChanceDistance"&&move.rangeID==="MOVE_RANGE_STRAIGHT_LINE"?"damage-confusion":undefined;
  case "MOVE_WATER_PULSE":
   return move.type==="TYPE_WATER"&&move.effectKey==="MoveDescriptionWaterPulse"&&move.rangeID==="MOVE_RANGE_STRAIGHT_LINE"?"damage-confusion":undefined;
  case "MOVE_ICE_BEAM":
   return move.type==="TYPE_ICE"&&move.effectKey==="MoveDescriptionIceBeam"&&move.rangeID==="MOVE_RANGE_STRAIGHT_LINE"?"damage-freeze":undefined;
  case "MOVE_FLAMETHROWER":
   return move.type==="TYPE_FIRE"&&move.effectKey==="MoveDescriptionFlamethrower"&&move.rangeID==="MOVE_RANGE_STRAIGHT_LINE"?"damage-burn":undefined;
  case "MOVE_RAZOR_LEAF":case "MOVE_AEROBLAST":
   return move.effectKey==="MoveDescriptionHighCriticalDistance"&&move.rangeID==="MOVE_RANGE_STRAIGHT_LINE"?"damage":undefined;
  case "MOVE_TOXIC":
   return move.type==="TYPE_POISON"&&move.effectKey==="MoveDescriptionToxic"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"bad-poison":undefined;
  case "MOVE_POISON_FANG":
   return move.type==="TYPE_POISON"&&move.effectKey==="MoveDescriptionPoisonFang"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"damage-bad-poison":undefined;
  case "MOVE_POWDER_SNOW":
   return move.type==="TYPE_ICE"&&move.effectKey==="MoveDescriptionFreezeChanceRoom"&&move.rangeID==="MOVE_RANGE_ROOM_FOES"?"damage-freeze":undefined;
  case "MOVE_BLIZZARD":
   return move.type==="TYPE_ICE"&&move.effectKey==="MoveDescriptionFreezeChanceRoom"&&move.rangeID==="MOVE_RANGE_CUTS_CORNERS_FOE"?"damage-freeze":undefined;
  case "MOVE_ICE_PUNCH":
   return move.type==="TYPE_ICE"&&move.effectKey==="MoveDescriptionFreezeChanceRoom"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"damage-freeze":undefined;
  case "MOVE_EMBER":case "MOVE_FIRE_BLAST":
   return move.type==="TYPE_FIRE"&&move.effectKey==="MoveDescriptionBurnChance"&&move.rangeID==="MOVE_RANGE_CUTS_CORNERS_FOE"?"damage-burn":undefined;
  case "MOVE_FIRE_PUNCH":
   return move.type==="TYPE_FIRE"&&move.effectKey==="MoveDescriptionBurnChance"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"damage-burn":undefined;
  case "MOVE_WILL_O_WISP":
   return move.type==="TYPE_FIRE"&&move.effectKey==="MoveDescriptionWillOWisp"&&move.rangeID==="MOVE_RANGE_CUTS_CORNERS_FOE"?"burn":undefined;
  case "MOVE_POISON_GAS":case "MOVE_POISONPOWDER":
   return move.type==="TYPE_POISON"&&move.effectKey==="MoveDescriptionPoison"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"poison":undefined;
  case "MOVE_POISON_STING":
   return move.type==="TYPE_POISON"&&move.effectKey==="MoveDescriptionPoisonChance"&&move.rangeID==="MOVE_RANGE_CUTS_CORNERS_FOE"?"damage-poison":undefined;
  case "MOVE_SMOG":
   return move.type==="TYPE_POISON"&&move.effectKey==="MoveDescriptionPoisonChance"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"damage-poison":undefined;
  case "MOVE_HYPNOSIS":case "MOVE_GRASSWHISTLE":
   return move.effectKey==="MoveDescriptionSleep"&&move.rangeID==="MOVE_RANGE_CUTS_CORNERS_FOE"?"sleep":undefined;
  case "MOVE_SLEEP_POWDER":
   return move.type==="TYPE_GRASS"&&move.effectKey==="MoveDescriptionSleepPowder"&&move.rangeID==="MOVE_RANGE_ONE_TILE_FOE"?"sleep":undefined;
  case "MOVE_SPORE":
   return move.type==="TYPE_GRASS"&&move.effectKey==="MoveDescriptionSpore"&&move.rangeID==="MOVE_RANGE_ROOM_FOES"?"sleep":undefined;
  case "MOVE_TACKLE":case "MOVE_SCRATCH":case "MOVE_POUND":case "MOVE_VINE_WHIP":
   return move.effectKey==="MoveDescriptionDamage"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"damage":undefined;
  case "MOVE_QUICK_ATTACK":
   return move.effectKey==="MoveDescriptionTwoTilesAhead"&&move.rangeID==="MOVE_RANGE_TWO_TILES_FOE"?"damage":undefined;
  case "MOVE_THUNDERSHOCK":
   return move.type==="TYPE_ELECTRIC"&&move.effectKey==="MoveDescriptionParalyzeChance"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"damage-paralysis":undefined;
  case "MOVE_THUNDER_WAVE":
   return move.type==="TYPE_ELECTRIC"&&move.effectKey==="MoveDescriptionParalyze"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"paralysis":undefined;
  case "MOVE_LOW_KICK":
   return move.type==="TYPE_FIGHTING"&&move.effectKey==="MoveDescriptionLowKick"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"weight-damage":undefined;
  case "MOVE_WATER_SPORT":
   return move.type==="TYPE_WATER"&&move.effectKey==="MoveDescriptionWaterSport"&&move.rangeID==="MOVE_RANGE_FLOOR_POKEMON"?"water-sport":undefined;
  case "MOVE_HELPING_HAND":
   return move.type==="TYPE_NORMAL"&&move.effectKey==="MoveDescriptionHelpingHand"&&move.rangeID==="MOVE_RANGE_ROOM_ONLY"?"helping-hand":undefined;
  case "MOVE_GROWL":
   return move.effectKey==="MoveDescriptionGrowl"&&move.rangeID==="MOVE_RANGE_ROOM_FOES"?"lower-attack":undefined;
  case "MOVE_TAIL_WHIP":case "MOVE_LEER":
   return move.effectKey==="MoveDescriptionLowerDefense"&&move.rangeID==="MOVE_RANGE_FRONT_FOE"?"lower-defense":undefined;
  default:return undefined;
 }
}
const same=(a:DungeonPoint,b:DungeonPoint)=>a.x===b.x&&a.y===b.y;
const validDirection=(dx:number,dy:number)=>Number.isInteger(dx)&&Number.isInteger(dy)&&
 Math.abs(dx)<=1&&Math.abs(dy)<=1&&(dx!==0||dy!==0);

/** Plans one move using only server-owned targets and PP. The caller must
 * commit nextSlots only after accepting the authoritative turn and resolving
 * its effect. Empty targets currently reject, preserving Mondria turn policy;
 * original empty/missed move consumption will need separate parity work.
 * Allies obstruct directional moves but never become hostile targets.
 */
export function planRedMove(input:{
 readonly catalog:RedMoveCatalog;readonly slots:readonly RedMoveSlot[];readonly slot:number;
 readonly floor:DungeonFloor;readonly actor:DungeonPoint;readonly dx:number;readonly dy:number;
 readonly allowEmptyTarget?:boolean;readonly hasSpeed?:boolean;readonly wallAttacker?:boolean;
 readonly chargeMode?:RedChargeMode;
 readonly roomCombat?:RedRoomCombatContext;
 readonly enemies:readonly (DungeonEnemy&{readonly teamMember?:boolean;readonly activeChargeMoveId?:number})[];readonly allies?:readonly DungeonPoint[];
 readonly companion?:DungeonPoint & {readonly hp:number;readonly id?:string};
}):RedMovePlan{
 const {catalog,slots,slot,floor,actor,dx,dy,enemies,allies=[]}=input;
 if(!Number.isInteger(slot)||slot<0||slot>=slots.length||slots.length>4||
    !validDirection(dx,dy)||(!isWalkable(floor,actor)&&!(input.wallAttacker&&floor.redSecondaryTerrain?.wallCombat&&redLeaderWallTile(floor,actor)))||
    new Set(slots.map(s=>s.moveId)).size!==slots.length)return {accepted:false,reason:"invalid"};
 for(const s of slots){
  if(!Number.isInteger(s.moveId)||s.moveId<1||s.moveId>412||
     !Number.isInteger(s.pp)||s.pp<0||s.pp>s.maxPp||
     s.maxPp!==catalog.move(s.moveId).basePP)return {accepted:false,reason:"invalid"};
 }
 const selected=slots[slot]!;
 if(selected.pp===0&&input.chargeMode!=="release")return {accepted:false,reason:"no-pp"};
 const selectedDefinition=catalog.move(selected.moveId);
 // Area targeting from solid terrain is not part of this first combat slice.
 if(!isWalkable(floor,actor)&&(selectedDefinition.id===119||[118,296].includes(selectedDefinition.id)||selectedDefinition.rangeID.startsWith("MOVE_RANGE_ROOM")||selectedDefinition.rangeID==="MOVE_RANGE_ONE_TILE_FOE"||selectedDefinition.rangeID==="MOVE_RANGE_FLOOR_POKEMON"||input.chargeMode))return {accepted:false,reason:"unsupported"};
 const nature=selectedDefinition.id===119;
 // Nature Power and room moves require an explicit complete registry.
 if(nature&&(!input.roomCombat||input.chargeMode))return {accepted:false,reason:"unsupported"};
 const definition=nature?redNaturePowerDefinition(catalog,selectedDefinition,input.roomCombat!):selectedDefinition;
 if(!definition)return {accepted:false,reason:"unsupported"};
 if(input.roomCombat&&[118,296].includes(definition.id)){
  if(input.chargeMode||!input.roomCombat.actorId)return {accepted:false,reason:"invalid"};
  if(!redRoomDefinition(catalog,definition,input.roomCombat))return {accepted:false,reason:"unsupported"};
  return {accepted:true,definition,effect:definition.id===296?"room-magnitude":"room-earthquake",
   targetIds:redRoomTargetIds(floor,actor,enemies,input.roomCombat),
   nextSlots:slots.map((s,i)=>i===slot?{...s,pp:s.pp-1}:s)};
 }
 if(nature&&!input.roomCombat!.actorId)return {accepted:false,reason:"invalid"};
 const charge=input.chargeMode?redChargeProfile(definition.id):undefined;
 if(input.chargeMode&&(!charge||charge.basePp!==definition.basePP||definition.numberOfChainedHits!==1||definition.targetingFlags!==0x74))return {accepted:false,reason:"unsupported"};
 const effect:RedPlannedEffect|undefined=charge?(input.chargeMode==="start"?"charge-start":"charge-release"):redMoveEffect(definition,input.hasSpeed);
 if(!effect)return {accepted:false,reason:"unsupported"};
 const living=enemies.filter(e=>e.hp>0&&(isWalkable(floor,e)||(input.wallAttacker&&redWallActorTile(floor,e)))&&!same(actor,e)&&!allies.some(a=>same(a,e)));
 // Called line moves use source target flag low nibble 2 (either faction).
 // A protected body stops the ray; semi-invulnerable bodies are transparent.
 // Other called moves use ordinary leader-vs-hostile targeting.
 const natureProtected=(e:typeof enemies[number])=>!!e.boss||input.roomCombat!.protectedIds.includes(e.id);
 const natureLine=nature&&definition.rangeID==="MOVE_RANGE_STRAIGHT_LINE"&&(definition.targetingFlags&15)===2;
 const eligible=nature?living.filter(e=>!natureProtected(e)&&!e.teamMember):living;
 if(natureLine){
  const bodies=enemies.filter(e=>e.hp>0&&isWalkable(floor,e)&&!same(actor,e)&&redIncomingChargePolicy(e.activeChargeMoveId,definition.id).allowed);
  const registered=(p:DungeonPoint)=>enemies.some(e=>e.hp>0&&same(e,p));
  const obstacles=[...allies.filter(a=>!registered(a)),...bodies.filter(natureProtected)];
  const ray=traceRedProjectile(floor,actor,dx,dy,bodies.filter(e=>!natureProtected(e)),obstacles);
  return {accepted:true,definition,effect,targetIds:ray.target?[ray.target.id]:[],nextSlots:slots.map((s,i)=>i===slot?{...s,pp:s.pp-1}:s)};
 }
 let targetIds:string[]=[];
 if(effect==="charge-start"||effect==="ingrain"||effect==="water-sport"||effect==="self-stage"||effect==="self-speed"||effect==="team-speed"){
  // Original floor move targets the user; no enemy is required.
 }else if(effect==="helping-hand"){
  const room=roomAt(floor,actor),partner=input.companion;
  if(partner&&partner.hp>0&&isWalkable(floor,partner)&&!same(actor,partner)&&
     (room!==null?roomAt(floor,partner)?.id===room.id:canSeeDungeonPosition(floor,actor,partner)))targetIds=[partner.id??"story-companion"];
 }else if(definition.rangeID==="MOVE_RANGE_ONE_TILE_FOE"){
  // Sleep Powder uses original targeting flag 0x20: all eight adjacent foes.
  targetIds=eligible.filter(e=>isWalkable(floor,e)&&Math.max(Math.abs(e.x-actor.x),Math.abs(e.y-actor.y))===1).map(e=>e.id);
 }else if(definition.rangeID==="MOVE_RANGE_ROOM_FOES"){
  const room=roomAt(floor,actor);
  targetIds=eligible.filter(e=>isWalkable(floor,e)&&(room!==null?roomAt(floor,e)?.id===room.id:
    canSeeDungeonPosition(floor,actor,e))).map(e=>e.id);
 }else if(definition.rangeID==="MOVE_RANGE_STRAIGHT_LINE"){
  const ray=traceRedProjectile(floor,actor,dx,dy,eligible,allies);
  if(ray.target)targetIds=[ray.target.id];
 }else{
  let point=actor;
  const range=definition.rangeID==="MOVE_RANGE_TWO_TILES_FOE"?2:1;
  for(let step=0;step<range;step++){
   const cuts=definition.rangeID==="MOVE_RANGE_CUTS_CORNERS_FOE"||(effect==="charge-release"&&definition.rangeID==="MOVE_RANGE_CUTS_CORNERS");
   // Preserve a solid intermediate wall for two-tile attacks.
   if(step>0&&!isWalkable(floor,point))break;
   if(!redAttackStep(floor,point,dx,dy,!!input.wallAttacker,cuts))break;
   point={x:point.x+dx,y:point.y+dy};
   if(allies.some(a=>same(a,point)))break;
   const target=eligible.find(e=>same(e,point));
   if(target){targetIds=[target.id];break;}
  }
 }
 if(!nature&&!targetIds.length&&effect!=="charge-start"&&effect!=="charge-release"&&effect!=="ingrain"&&effect!=="self-stage"&&effect!=="self-speed"&&effect!=="team-speed"&&effect!=="water-sport"&&(!input.allowEmptyTarget||effect==="helping-hand"))return {accepted:false,reason:"no-target"};
 return {accepted:true,definition,effect,targetIds,
  nextSlots:input.chargeMode==="release"?slots:slots.map((s,i)=>i===slot?{...s,pp:s.pp-1}:s)};
}
