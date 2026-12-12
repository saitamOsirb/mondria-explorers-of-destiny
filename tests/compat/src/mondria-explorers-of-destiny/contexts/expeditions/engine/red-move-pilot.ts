/** Internal opt-in bridge into the real expedition reducer. Campaign entry
 * must not enable this until the original starter coverage, transitions and
 * client protocol/presentation are ready. No catalog IO or client authority.
 */
import {redActiveWeather,redInitialWeatherClock,redWeatherClockValid} from "./red-weather-rules.js";
import {attachRedTerrain,requireRedTerrain,redWallCombatAllowed} from "./red-terrain-persistence.js";
import type {RedMovementCatalog} from "./red-movement-catalog.js";
import {redOriginalFloorEnvironment,redFloorChargeTerrain,redOriginalChargeTerrain} from "./red-floor-environment.js";
import {redLeaderRoomSupported,redNaturePowerSupported} from "./red-room-rules.js";
import {redLeaderChargeSupported,redTerrainChargeMove} from "./red-charge-rules.js";
import {executeRedChargeTurn,executeRedAutonomousDispatch} from "./red-charge-turn.js";
import {redMultiplierFields} from "./red-stat-multipliers.js";
import {redStageFields,redDefensiveStages} from "./red-stat-effects.js";
import {RED_PROJECTILE_RANGE} from "./red-projectile.js";
import {createHash} from "node:crypto";
import {redEnemyInitialSlots} from "./red-enemy-ai.js";
import {chooseRedCompanionMove} from "./red-companion-ai.js";
import {advanceRedMoveLearning,decideRedMoveLearning,redCanEquip,validateRedLearning,type RedLearningState,type RedLearningChoice,type RedLearningChange} from "./red-move-learning.js";
import {redInitialMoveSlots,type RedMoveCatalog} from "./red-move-catalog.js";
import {redProgressAt,type RedCatalog} from "./red-rescue-catalog.js";
import {redFrozenFields} from "./red-frozen-links.js";
import {executeRedMove,redSelfConditionPatch,redMoveHealing,redSelfStagePatch,redSpeedPatches,type RedMoveTarget,type RedMoveRollKind,type RedMoveExecution} from "./red-move-execution.js";
import type {RedCombatWeights} from "./red-combat-weights.js";
import type {RedCombatTypes} from "./red-combat-types.js";
import type {DungeonRun,DungeonHero,DungeonEnemy,DungeonPoint,DungeonEvent,DungeonMove,DungeonStepResult,DungeonCompanionProgress} from "./types.js";
export interface RedMovePilotContext{readonly moves:RedMoveCatalog;readonly types:RedCombatTypes;readonly weights?:RedCombatWeights;readonly terrainMovement?:RedMovementCatalog;readonly waterTraversalEnabled?:true;readonly lavaTraversalEnabled?:true;readonly leaderWallTraversalEnabled?:true;readonly wallCombatEnabled?:true;readonly wallActorsEnabled?:true;readonly enemyMovesEnabled?:true;readonly speedClockEnabled?:true;readonly heroChargeEnabled?:true;readonly enemyChargeEnabled?:true;readonly companionChargeEnabled?:true;readonly weatherEnabled?:true;readonly weatherClockEnabled?:true;readonly heroTerrainChargeEnabled?:true;readonly heroRoomEnabled?:true;readonly heroNatureEnabled?:true}
const LABELS:Readonly<Record<number,string>>={154:"Tackle",260:"Scratch",250:"Pound",182:"Vine Whip",190:"Quick Attack",217:"Growl",122:"Tail Whip",224:"Leer",188:"Thundershock",192:"Thunder Wave",92:"Low Kick",307:"Water Sport",185:"Helping Hand",262:"Ember",157:"Fire Blast",292:"Fire Punch",47:"Will-O-Wisp",196:"Poison Gas",199:"Poisonpowder",200:"Poison Sting",147:"Smog",111:"Hypnosis",84:"Grasswhistle",231:"Sleep Powder",79:"Spore",197:"Toxic",198:"Poison Fang",101:"Powder Snow",270:"Blizzard",344:"Ice Punch",13:"Confuse Ray",171:"Supersonic",234:"Confusion",107:"Psybeam",114:"Signal Beam",310:"Water Pulse",345:"Ice Beam",53:"Flamethrower",251:"Razor Leaf",353:"Aeroblast",30:"Rock Slide",32:"Whirlpool",46:"Astonish",63:"Bite",69:"Clamp",76:"Giga Drain",80:"Leech Life",125:"Bind",135:"Absorb",139:"Headbutt",143:"Sand Tomb",221:"Needle Arm",226:"Fake Out",261:"Hyper Fang",271:"Stomp",289:"Bone Club",291:"Fire Spin",303:"Rolling Kick",320:"Mega Drain",2:"Ice Ball",39:"Doubleslap",105:"Rollout",163:"Bullet Seed",164:"Twineedle",168:"Barrage",175:"Arm Thrust",180:"Icicle Spear",201:"Spike Cannon",210:"Triple Kick",222:"Double Kick",285:"Bone Rush",290:"Bonemerang",306:"Pin Missile",311:"Fury Attack",312:"Fury Swipes",346:"Fury Cutter",347:"Comet Punch",350:"Rock Blast",55:"Sharpen",56:"Double Team",58:"Harden",70:"Withdraw",99:"Cosmic Power",148:"Growth",169:"Minimize",181:"Swords Dance",186:"Iron Defense",195:"Howl",202:"Acid Armor",215:"Amnesia",258:"Barrier",265:"Bulk Up",288:"Tail Glow",302:"Defense Curl",319:"Calm Mind",333:"Meditate",33:"Fake Tears",83:"Metal Sound",142:"Sand Attack",146:"Kinesis",273:"Flash",1:"Iron Tail",62:"Crunch",109:"Psychic",127:"Shadow Ball",275:"Crush Claw",335:"Luster Purge",11:"Charm",27:"Screech",42:"Aurora Beam",16:"Bubble",23:"String Shot",71:"Constrict",73:"Rock Tomb",95:"Agility",97:"Icy Wind",106:"Scary Face",255:"Bubblebeam",299:"Mud Shot",343:"Dragon Dance",351:"Cotton Spore",86:"Spider Web",89:"Mean Look",194:"Block",329:"Leech Seed",294:"Wrap",233:"Ingrain",60:"Razor Wind",75:"Focus Punch",100:"Sky Attack",151:"SolarBeam",348:"Skull Bash",153:"Fly",205:"Bounce",8:"Dig",156:"Dive",57:"Gust",64:"Thunder",136:"Sky Uppercut",162:"Twister",219:"Surf",118:"Earthquake",296:"Magnitude",124:"Stun Spore",145:"Swift",119:"Nature Power"};
function verify(run:DungeonRun,red:RedCatalog,context:RedMovePilotContext){
 if(context.weatherClockEnabled!==undefined&&(context.weatherClockEnabled!==true||!context.weatherEnabled))throw Error("red-weather-clock-requires-weather");
 if(run.redMovePilot&&run.redMovePilot.weatherClockEnabled!==context.weatherClockEnabled)throw Error("red-weather-clock-context-mismatch");
 if(run.redMovePilot?.weatherClockEnabled?!redWeatherClockValid(run.redWeatherClock):run.redWeatherClock!==undefined)throw Error("invalid-red-weather-clock");
 if(context.weatherEnabled!==undefined&&(context.weatherEnabled!==true||!context.companionChargeEnabled))throw Error("red-weather-requires-charge-pilot");
 if(run.redMovePilot&&run.redMovePilot.weatherEnabled!==context.weatherEnabled)throw Error("red-weather-context-mismatch");
 if(context.companionChargeEnabled!==undefined&&(context.companionChargeEnabled!==true||!context.enemyChargeEnabled))throw Error("red-companion-charge-requires-enemy-pilot");
 if(run.redMovePilot&&run.redMovePilot.companionChargeEnabled!==context.companionChargeEnabled)throw Error("red-companion-charge-context-mismatch");
 if(run.redCompanionCharge!==undefined&&!run.redMovePilot?.companionChargeEnabled)throw Error("red-companion-charge-state-without-pilot");
 if(context.enemyChargeEnabled!==undefined&&(context.enemyChargeEnabled!==true||!context.heroChargeEnabled||!context.speedClockEnabled||!context.enemyMovesEnabled))throw Error("red-enemy-charge-requires-temporal-pilot");
 if(run.redMovePilot&&run.redMovePilot.enemyChargeEnabled!==context.enemyChargeEnabled)throw Error("red-enemy-charge-context-mismatch");
 if(!run.redMovePilot?.enemyChargeEnabled&&run.enemies.some(e=>e.redCharge!==undefined))throw Error("red-enemy-charge-state-without-pilot");
 if(context.heroTerrainChargeEnabled!==undefined&&(context.heroTerrainChargeEnabled!==true||!context.heroChargeEnabled||!context.heroRoomEnabled||!context.heroNatureEnabled||!context.lavaTraversalEnabled))throw Error("red-terrain-charge-requires-combat-and-terrain-pilots");
 if(run.redMovePilot&&run.redMovePilot.heroTerrainChargeEnabled!==context.heroTerrainChargeEnabled)throw Error("red-terrain-charge-context-mismatch");
 if(run.redHeroCharge&&redTerrainChargeMove(run.redHeroCharge.moveId)&&!context.heroTerrainChargeEnabled)throw Error("red-terrain-charge-state-without-pilot");
 if(context.wallActorsEnabled&&!context.wallCombatEnabled)throw Error("red-wall-actors-require-combat");
 if(run.redMovePilot&&run.redMovePilot.wallActorsEnabled!==context.wallActorsEnabled)throw Error("red-wall-actors-context-mismatch");
 if(context.wallCombatEnabled&&!context.leaderWallTraversalEnabled)throw Error("red-wall-combat-requires-leader");
 if(run.redMovePilot&&run.redMovePilot.wallCombatEnabled!==context.wallCombatEnabled)throw Error("red-wall-combat-context-mismatch");
 if(context.leaderWallTraversalEnabled&&!context.lavaTraversalEnabled)throw Error("red-wall-requires-liquid-pilot");
 if(run.redMovePilot&&run.redMovePilot.leaderWallTraversalEnabled!==context.leaderWallTraversalEnabled)throw Error("red-wall-context-mismatch");
 if(context.lavaTraversalEnabled&&(!context.waterTraversalEnabled||!context.enemyMovesEnabled))throw Error("red-lava-requires-water-and-status-pilot");
 if(run.redMovePilot&&run.redMovePilot.lavaTraversalEnabled!==context.lavaTraversalEnabled)throw Error("red-lava-context-mismatch");
 if(context.waterTraversalEnabled&&!context.terrainMovement)throw Error("red-water-requires-terrain-pilot");
 if(run.redMovePilot&&run.redMovePilot.waterTraversalEnabled!==context.waterTraversalEnabled)throw Error("red-water-context-mismatch");
 if(context.terrainMovement&&context.terrainMovement.speciesDigest!==red.digest)throw Error("red-terrain-movement-species-mismatch");
 if(run.redMovePilot&&run.redMovePilot.terrainMovementDigest!==context.terrainMovement?.digest)throw Error("red-terrain-context-mismatch");
 requireRedTerrain(run);
 if(context.heroNatureEnabled&&!context.heroRoomEnabled)throw Error("red-nature-requires-room-pilot");
 if(run.redMovePilot&&!!run.redMovePilot.heroNatureEnabled!==!!context.heroNatureEnabled)throw Error("red-nature-context-mismatch");
 if(context.heroRoomEnabled&&!context.speedClockEnabled)throw Error("red-room-requires-speed-pilot");
 if(run.redMovePilot&&!!run.redMovePilot.heroRoomEnabled!==!!context.heroRoomEnabled)throw Error("red-room-context-mismatch");
 if(context.heroChargeEnabled&&!context.speedClockEnabled)throw Error("red-charge-requires-speed-pilot");
 if(run.redMovePilot&&!!run.redMovePilot.heroChargeEnabled!==!!context.heroChargeEnabled)throw Error("red-charge-context-mismatch");
 if(run.redHeroCharge&&!run.redMovePilot?.heroChargeEnabled)throw Error("red-charge-state-without-pilot");
 if(context.speedClockEnabled&&!context.enemyMovesEnabled)throw Error("red-speed-requires-hostile-pilot");
 if(run.redMovePilot&&((run.redSpeedPhase!==undefined)!==!!context.speedClockEnabled))throw Error("red-speed-context-mismatch");
 if(run.redProgression!==red.digest||context.types.speciesDigest!==red.digest)throw Error("red-move-pilot-species-mismatch");
 if(context.weights&&context.weights.speciesDigest!==red.digest)throw Error("red-move-pilot-weight-species-mismatch");
 if(run.redMovePilot&&(run.redMovePilot.moveDigest!==context.moves.digest||run.redMovePilot.typeDigest!==context.types.digest||(run.redMovePilot.weightDigest!==undefined&&run.redMovePilot.weightDigest!==context.weights?.digest)))throw Error("red-move-pilot-catalog-mismatch");
}
function displayMove(context:RedMovePilotContext,id:number,pp:number,maxPp:number):DungeonMove{
 const def=context.moves.move(id),name=LABELS[id];
 if(!name||!redCanEquip(context.moves,id,!!context.weights,!!context.speedClockEnabled,!!context.heroChargeEnabled,!!context.heroRoomEnabled,!!context.heroNatureEnabled,!!context.heroTerrainChargeEnabled))throw Error("unsupported-red-pilot-starter-move-"+id);
 return {name,pp,maxPp,power:def.rangeID==="MOVE_RANGE_USER"||[124,233,294,86,89,194,329,23,95,106,351,11,27,33,83,142,146,273,217,122,224,192,307,185,47,196,199,111,84,231,79,197,13,171].includes(id)?0:def.basePower,range:def.rangeID==="MOVE_RANGE_STRAIGHT_LINE"?RED_PROJECTILE_RANGE:def.rangeID==="MOVE_RANGE_TWO_TILES_FOE"?2:1};
}
/** Explicitly initializes a new level-five run, never migrates a saved run.
 * Unsupported initial moves reject the pilot rather than silently dropping
 * or substituting an original move. Names are provisional English labels.
 */
export function initializeRedMovePilot(run:DungeonRun,red:RedCatalog,context:RedMovePilotContext):DungeonRun{
 verify(run,red,context);
 if(run.redMovePilot||run.turn!==0||run.revision!==0||run.hero.dungeonLevel!==5||run.floorNumber!==1||run.status!=="active")throw Error("red-move-pilot-new-run-required");
 const profile=red.byDex(run.hero.speciesId);
 context.types.byPmd(profile.pmdId);
 const slots=redInitialMoveSlots(context.moves,profile.pmdId);
 const moves=slots.map(s=>displayMove(context,s.moveId,s.pp,s.maxPp));
 const initialized:DungeonRun={...run,...(context.terrainMovement?{floor:attachRedTerrain(run.floor,run.seed,!!context.waterTraversalEnabled,!!context.lavaTraversalEnabled,!!context.leaderWallTraversalEnabled,!!context.wallCombatEnabled,!!context.wallActorsEnabled)}:{}),...(context.speedClockEnabled?{redSpeedPhase:3}:{}),...(context.weatherClockEnabled?{redWeatherClock:redInitialWeatherClock()}:{}),hero:{...run.hero,moves},redMovePilot:{moveDigest:context.moves.digest,typeDigest:context.types.digest,...(context.weights?{weightDigest:context.weights.digest}:{}),...(context.terrainMovement?{terrainMovementDigest:context.terrainMovement.digest}:{}),...(context.waterTraversalEnabled?{waterTraversalEnabled:true as const}:{}),...(context.lavaTraversalEnabled?{lavaTraversalEnabled:true as const}:{}),...(context.leaderWallTraversalEnabled?{leaderWallTraversalEnabled:true as const}:{}),...(context.wallCombatEnabled?{wallCombatEnabled:true as const}:{}),...(context.wallActorsEnabled?{wallActorsEnabled:true as const}:{}),heroMoveIds:slots.map(s=>s.moveId),heroLearning:{pending:[],deferred:[]},...(context.heroChargeEnabled?{heroChargeEnabled:true as const}:{}),...(context.enemyChargeEnabled?{enemyChargeEnabled:true as const}:{}),...(context.companionChargeEnabled?{companionChargeEnabled:true as const}:{}),...(context.weatherEnabled?{weatherEnabled:true as const}:{}),...(context.weatherClockEnabled?{weatherClockEnabled:true as const}:{}),...(context.heroTerrainChargeEnabled?{heroTerrainChargeEnabled:true as const}:{}),...(context.heroRoomEnabled?{heroRoomEnabled:true as const}:{}),...(context.heroNatureEnabled?{heroNatureEnabled:true as const}:{}),...(context.enemyMovesEnabled?{enemyMovesEnabled:true as const}:{})}};
 const learning=progressRedPilotLearning(initialized,initialized.hero,initialized.companionProgress,red,context);
 return initializeRedEnemySlots({...initialized,hero:learning.hero,redMovePilot:learning.pilot},context);
}
export function requireRedMovePilot(run:DungeonRun,red:RedCatalog|undefined,context:RedMovePilotContext|undefined){
 if(!run.redMovePilot){requireRedTerrain(run);if(run.redWeatherClock!==undefined)throw Error("invalid-red-weather-clock");if(run.redCompanionCharge!==undefined)throw Error("red-companion-charge-state-without-pilot");if(run.enemies.some(e=>e.redCharge!==undefined))throw Error("red-enemy-charge-state-without-pilot");return;}
 if(!red||!context)throw Error("missing-red-move-pilot-context");
 verify(run,red,context);
}
function targetFrom(enemy:DungeonEnemy,red:RedCatalog,context:RedMovePilotContext):RedMoveTarget{
 if(enemy.redPmdId===undefined||enemy.redLevel===undefined)throw Error("missing-red-enemy-profile");
 const stats=redProgressAt(red.byPmd(enemy.redPmdId),enemy.redLevel);
 return {...enemy,...(enemy.redCharge?{activeChargeMoveId:enemy.redCharge.moveId}:{}),level:enemy.redLevel,teamMember:false,specialAttack:stats.specialAttack,specialDefense:stats.specialDefense,types:context.types.byPmd(enemy.redPmdId),...(context.weights?{weightQ8:context.weights.byPmd(enemy.redPmdId)}:{})};
}
/** Stable server-owned rolls scoped to the action and target. This is
 * Mondria replay determinism, NOT the original cartridge RNG stream.
 */
export function redPilotRoll(run:DungeonRun,kind:RedMoveRollKind|"ai-choice"|"enemy-spawn"|"confusion-direction"|"confusion-ai",id:string,upper:number){
 return createHash("sha256").update(JSON.stringify([run.runId,run.seed,run.floorNumber,run.turn,run.revision,kind,id,...(run.redSpeedPhase!==undefined?[run.redSpeedPhase]:[])])).digest().readUInt32LE(0)%upper;
}
export function resolveRedPilotHeroMove(run:DungeonRun,hero:DungeonHero,enemies:readonly DungeonEnemy[],slot:number,dx:number,dy:number,allies:readonly DungeonPoint[],red:RedCatalog,context:RedMovePilotContext,allowEmptyTarget=false,roomProtectedIds?:readonly string[]){
 verify(run,red,context);
 const pilot=run.redMovePilot;
 if(!pilot||pilot.heroMoveIds.length!==hero.moves.length)throw Error("invalid-red-move-pilot-state");
 const slots=hero.moves.map((s,i)=>({moveId:pilot.heroMoveIds[i]!,pp:s.pp,maxPp:s.maxPp}));
 const profile=red.byDex(hero.speciesId);
 if(hero.specialAttack===undefined||hero.specialDefense===undefined)throw Error("missing-red-hero-stats");
 const natureMove=!!context.heroNatureEnabled&&slots[slot]?.moveId===119&&redNaturePowerSupported(context.moves.move(119));
 const environment=natureMove&&run.dungeonId===run.floor.dungeonId&&run.floorNumber===run.floor.number?redOriginalFloorEnvironment(run.dungeonId,run.floorNumber):undefined;
 if(natureMove&&!environment)return {accepted:false as const,reason:"invalid" as const};
 const roomMove=natureMove||!!context.heroRoomEnabled&&redLeaderRoomSupported(context.moves,slots[slot]?.moveId??0);
 // Undefined means a caller has not supplied a complete authoritative registry.
 if(roomMove&&roomProtectedIds===undefined)return {accepted:false as const,reason:"invalid" as const};
 const partner=run.companionProgress,position=run.storyCompanionPosition,vitals=run.storyCompanionVitals;
 if(roomMove&&position&&(!partner||!vitals))return {accepted:false as const,reason:"invalid" as const};
 const roomPartner:RedMoveTarget|undefined=roomMove&&partner&&position&&vitals?{
  ...redProgressAt(red.byDex(partner.speciesId),partner.dungeonLevel),...position,...run.redCompanionOffense,...run.redCompanionConditions,
  id:"story-companion",hp:vitals.hp,maxHp:vitals.maxHp,...(run.redCompanionCharge?{activeChargeMoveId:run.redCompanionCharge.moveId}:{}),level:partner.dungeonLevel,teamMember:true,types:context.types.byPmd(red.byDex(partner.speciesId).pmdId)
 }:undefined;
 const input:Parameters<typeof executeRedMove>[0]={catalog:context.moves,slots,slot,floor:run.floor,weather:redActiveWeather(run.floor,context.weatherEnabled,run.redWeatherClock),dx,dy,allies,allowEmptyTarget,wallAttacker:redWallCombatAllowed(run.floor,context.terrainMovement?.byPmd(profile.pmdId)),actorId:hero.individualId,hasSpeed:!!context.speedClockEnabled,
  speedAllies:run.storyCompanionPosition&&run.storyCompanionVitals?[{...run.storyCompanionPosition,...run.redCompanionConditions,id:"story-companion",hp:run.storyCompanionVitals.hp}]:[],
  actor:{...hero,...run.redHeroOffense,...run.redHeroConditions,level:hero.dungeonLevel,teamMember:true,specialAttack:hero.specialAttack,specialDefense:hero.specialDefense,types:context.types.byPmd(profile.pmdId)},
  targets:[...enemies.map(e=>targetFrom(e,red,context)),...(roomPartner?[roomPartner]:[])],
  ...(roomMove?{roomCombat:{actorId:hero.individualId,protectedIds:roomProtectedIds!,...(environment?{originalTilesetId:environment.tilesetId}:{})}}:{}),
  ...(run.storyCompanionPosition&&run.storyCompanionVitals?{companion:{...run.storyCompanionPosition,hp:run.storyCompanionVitals.hp,...run.redCompanionOffense}}:{}),waterSport:(run.redWaterSportTurns??0)>0,roll:(kind,id,upper)=>redPilotRoll(run,kind,id,upper)};
 let execution:RedMoveExecution;
 let pendingCharge:DungeonRun["redHeroCharge"]=undefined;
 if(context.heroChargeEnabled&&(run.redHeroCharge||redLeaderChargeSupported(slots[slot]?.moveId??0,!!context.heroTerrainChargeEnabled))){
  const terrain=redTerrainChargeMove(run.redHeroCharge?.moveId??slots[slot]?.moveId??0)?redOriginalChargeTerrain(run.floor,hero):redFloorChargeTerrain(run.floor,hero);
  if(!terrain)return {accepted:false as const,reason:"invalid" as const};
  const charge=executeRedChargeTurn({...input,pending:run.redHeroCharge??null,eligible:true,interrupted:false,terrain,weather:redActiveWeather(run.floor,context.weatherEnabled,run.redWeatherClock)});
  if(charge.kind==="rejected")return {accepted:false as const,reason:charge.reason};
  if(charge.kind==="cancelled"||charge.kind==="skipped")return {accepted:false as const,reason:"invalid" as const};
  execution=charge.execution;
  pendingCharge=charge.kind==="started"?{...charge.pending,dx,dy}:null;
 }else execution=executeRedMove(input);
 if(!execution.accepted)return execution;
 const nextEnemies=mergeRedMoveTargets(enemies,execution);
 const updatedPartner=roomPartner?execution.targets.find(t=>t.id===roomPartner.id):undefined;
 const partnerHp=updatedPartner?.hp;
 const partnerConditions=natureMove&&updatedPartner?redNaturePartnerConditions(updatedPartner):undefined;
 const healing=redMoveHealing(execution,hero.hp,hero.maxHp);
 const events=redExecutionEvents(execution,"hero",hero.individualId,healing);
 const floor=execution.outcomes.find(o=>o.kind==="floor-effect"),boost=execution.outcomes.find(o=>o.kind==="ally-boost");
 return {accepted:true as const,...(partnerHp!==undefined?{partnerHp}:{}),...(partnerConditions?{partnerConditions}:{}),...(pendingCharge!==undefined?{pendingCharge}:{}),selfStages:redSelfStagePatch(execution),selfConditions:redSelfConditionPatch(execution),speedPatches:redSpeedPatches(execution),...(floor?{waterSportTurns:floor.turns}:{}),...(boost?{companionOffense:{attackStage:boost.attackStage,specialAttackStage:boost.specialAttackStage}}:{}),hero:{...hero,hp:hero.hp+healing,moves:hero.moves.map((m,i)=>({...m,pp:execution.slots[i]!.pp}))},enemies:nextEnemies,events,targetIds:[...new Set(execution.outcomes.flatMap(o=>"targetId" in o?[o.targetId]:[]))]};
}
/** Persist defensive/speed effects of the current Nature Power projectiles.
 * Do not copy transient actor identity, combat stats, or enemy EXP markers. */
export function redNaturePartnerConditions(target:RedMoveTarget):NonNullable<DungeonRun["redCompanionConditions"]>{
 return {...redDefensiveStages(target),...(target.redSpeed?{redSpeed:target.redSpeed}:{})};
}
type AcceptedExecution=Extract<RedMoveExecution,{accepted:true}>;
function mergeRedMoveTargets(enemies:readonly DungeonEnemy[],execution:AcceptedExecution){
 return enemies.map((e,i)=>{
  const t=execution.targets[i]!;
  return {...e,hp:t.hp,...(t.redMoveHit?{redMoveHit:true as const}:{}),
   ...redStageFields(t),...redMultiplierFields(t),...redFrozenFields(t),...(t.immobilizedTurns!==undefined?{immobilizedTurns:t.immobilizedTurns}:{}),...(t.leechSeed!==undefined?{leechSeed:t.leechSeed}:{}),...(t.redSpeed?{redSpeed:t.redSpeed}:{}),...(t.paralysisTurns!==undefined?{paralysisTurns:t.paralysisTurns}:{}),...(t.sleepTurns!==undefined?{sleepTurns:t.sleepTurns}:{}),...(t.frozenTurns!==undefined?{frozenTurns:t.frozenTurns}:{}),...(t.confusionTurns!==undefined?{confusionTurns:t.confusionTurns}:{}),...(t.flinchTurns!==undefined?{flinchTurns:t.flinchTurns}:{}),...(t.constrictionTurns!==undefined?{constrictionTurns:t.constrictionTurns,constrictionCountdown:t.constrictionCountdown??0}:{}),...(t.residualStatus!==undefined?{residualStatus:t.residualStatus,residualCountdown:t.residualCountdown??0}:{})};
 });
}
function redExecutionEvents(execution:AcceptedExecution,role:"hero"|"companion",actorId:string,healing:number):DungeonEvent[]{
 return execution.outcomes.flatMap((o):DungeonEvent[]=>{
  if(o.kind==="heal")return healing>0?[{type:"move-heal",entityId:actorId,moveId:execution.moveId,amount:healing}]:[];
  if(o.kind==="self-condition")return [{type:"status-applied",entityId:actorId,status:o.status,turns:o.turns}];
  if(o.kind==="speed-change")return [{type:"speed-changed",entityId:o.recipient==="self"?actorId:o.targetId,moveId:execution.moveId,previous:o.previous,next:o.next}];
  if(o.kind==="self-stat-change")return [{type:"stat-changed",entityId:actorId,moveId:execution.moveId,stat:o.stat,previous:o.previous,next:o.next}];
  return [redExecutionEvent(o,execution,role)];
 });
}
function redExecutionEvent(o:Exclude<AcceptedExecution["outcomes"][number],{kind:"heal"|"self-stat-change"|"speed-change"|"self-condition"}>,execution:AcceptedExecution,role:"hero"|"companion"):DungeonEvent{
  if(o.kind==="multiplier-change")return {type:"stat-multiplier-changed",entityId:o.targetId,moveId:execution.moveId,stat:o.stat,previousQ8:o.previousQ8,nextQ8:o.nextQ8};
  if(o.kind==="floor-effect")return {type:"floor-effect",effect:o.effect,turns:o.turns};
  if(o.kind==="ally-boost")return {type:"ally-boost",entityId:o.targetId,attackStage:o.attackStage,specialAttackStage:o.specialAttackStage};
  if(o.kind==="damage")return {type:role==="hero"?"hit":"companion-hit",entityId:o.targetId,amount:o.damage};
  if(o.kind==="miss")return {type:"move-missed",entityId:o.targetId,moveId:execution.moveId,check:o.check};
  if(o.kind==="status-blocked")return {type:"status-blocked",entityId:o.targetId,status:o.status,moveId:execution.moveId};
  if(o.kind==="status-ended")return {type:"status-ended",entityId:o.targetId,status:o.status};
  if(o.kind==="status-applied")return {type:"status-applied",entityId:o.targetId,status:o.status,turns:o.turns};
  return {type:"stat-changed",entityId:o.targetId,moveId:execution.moveId,stat:o.stat,previous:o.previous,next:o.next};
}
/** One authoritative companion action, sharing the hero's original executor.
 * Protected narrative actors remain obstacles even when not eligible targets.
 */
export function resolveRedPilotCompanionMove(run:DungeonRun,hero:DungeonHero,position:DungeonPoint,enemies:readonly DungeonEnemy[],allies:readonly DungeonPoint[],protectedIds:readonly string[],red:RedCatalog,context:RedMovePilotContext,offense:DungeonRun["redCompanionOffense"],waterSport:boolean,forcedDirection?:{readonly dx:number;readonly dy:number}){
 verify(run,red,context);
 const pilot=run.redMovePilot,learning=pilot?.companionLearning,partner=run.companionProgress;
 if(!pilot||!learning||!partner)return undefined;
 if(learning.speciesId!==partner.speciesId)throw Error("red-companion-learning-species-mismatch");
 validateRedLearning(context.moves,learning,!!pilot.weightDigest&&!!context.weights,!!context.speedClockEnabled,!!context.companionChargeEnabled,false,false,!!context.heroTerrainChargeEnabled);
 const profile=red.byDex(partner.speciesId),stats=redProgressAt(profile,partner.dungeonLevel);
 const actor={...position,...stats,...offense,...run.redCompanionConditions,level:partner.dungeonLevel,teamMember:true,types:context.types.byPmd(profile.pmdId)};
 const targets=enemies.map(e=>targetFrom(e,red,context));
 const input={actorId:"story-companion",catalog:context.moves,slots:learning.slots,floor:run.floor,weather:redActiveWeather(run.floor,context.weatherEnabled,run.redWeatherClock),actor,targets,wallAttacker:!!context.wallActorsEnabled&&redWallCombatAllowed(run.floor,context.terrainMovement?.byPmd(profile.pmdId)),allies:[hero,...allies],protectedIds,...(forcedDirection?{forcedDirection}:{}),companion:{...hero,...run.redHeroOffense,id:hero.individualId},hasSpeed:!!context.speedClockEnabled,speedAllies:[{...hero,...run.redHeroConditions,id:hero.individualId}],waterSport};
 const chargeTerrainFor=(moveId:number)=>context.companionChargeEnabled&&redLeaderChargeSupported(moveId,!!context.heroTerrainChargeEnabled)?
  (redTerrainChargeMove(moveId)?redOriginalChargeTerrain(run.floor,position):redFloorChargeTerrain(run.floor,position)):undefined;
 const pending=context.companionChargeEnabled?run.redCompanionCharge:undefined;
 const choice=pending?{slot:pending.slot,dx:pending.dx,dy:pending.dy}:chooseRedCompanionMove({...input,chargeTerrainFor,roll:upper=>redPilotRoll(run,"ai-choice","story-companion",upper)});
 if(!choice)return undefined;
 // A guardian that entered the persisted direction during charge is an
 // obstacle, not a target. Keep the full target array for immutable merging.
 const dispatch:Parameters<typeof executeRedMove>[0]={...input,...(pending?{allies:[...input.allies,...enemies.filter(e=>e.hp>0&&(e.boss||protectedIds.includes(e.id)))]}:{}),slot:choice.slot,dx:choice.dx,dy:choice.dy,roll:(kind,id,upper)=>redPilotRoll(run,kind,JSON.stringify(["story-companion",id]),upper)};
 const executed=executeRedAutonomousDispatch(dispatch,pending,chargeTerrainFor,"red-companion-plan-execution-mismatch");
 if(!executed)return undefined;
 const {execution,nextCharge}=executed;
 const floor=execution.outcomes.find(o=>o.kind==="floor-effect"),boost=execution.outcomes.find(o=>o.kind==="ally-boost");
 const vitals=run.storyCompanionVitals;
 const healing=vitals?redMoveHealing(execution,vitals.hp,vitals.maxHp):0;
 const events:DungeonEvent[]=[{type:"companion-move",moveId:execution.moveId,slot:choice.slot,targetIds:nextCharge?[]:pending?[...new Set(execution.outcomes.flatMap(o=>"targetId" in o?[o.targetId]:[]))]:"plan" in choice?choice.plan.targetIds:[]},...redExecutionEvents(execution,"companion","story-companion",healing)];
 return {healing,nextCharge,selfStages:redSelfStagePatch(execution),selfConditions:redSelfConditionPatch(execution),speedPatches:redSpeedPatches(execution),pilot:{...pilot,companionLearning:{...learning,slots:execution.slots}},enemies:mergeRedMoveTargets(enemies,execution),events,
  ...(floor?{waterSportTurns:floor.turns}:{}),...(boost?{heroOffense:{attackStage:boost.attackStage,specialAttackStage:boost.specialAttackStage}}:{})};
}

type Pilot=NonNullable<DungeonRun["redMovePilot"]>;
const emptyQueue=()=>({pending:[] as number[],deferred:[] as number[]});
function heroLearningState(pilot:Pilot,hero:DungeonHero):RedLearningState{
 if(pilot.heroMoveIds.length!==hero.moves.length)throw Error("invalid-red-move-pilot-state");
 return {...(pilot.heroLearning??emptyQueue()),slots:hero.moves.map((m,i)=>({moveId:pilot.heroMoveIds[i]!,pp:m.pp,maxPp:m.maxPp}))};
}
const queue=(s:RedLearningState)=>({pending:s.pending,deferred:s.deferred});
function applyHeroLearning(hero:DungeonHero,pilot:Pilot,state:RedLearningState,context:RedMovePilotContext){
 return {hero:{...hero,moves:state.slots.map(s=>displayMove(context,s.moveId,s.pp,s.maxPp))},
  pilot:{...pilot,heroMoveIds:state.slots.map(s=>s.moveId),heroLearning:queue(state)}};
}
function learningEvent(role:"hero"|"companion",change:RedLearningChange):DungeonEvent{
 return {type:"move-learning",role,...change};
}
/** Runs after EXP is awarded. An old pilot with no companion slot state
 * initializes it from the source table up to its current level. No retroactive
 * changes to the existing hero slots. Never reads client-provided levels.
 */
export function progressRedPilotLearning(run:DungeonRun,hero:DungeonHero,companion:DungeonCompanionProgress|undefined,red:RedCatalog,context:RedMovePilotContext){
 verify(run,red,context);
 let pilot=run.redMovePilot;
 if(!pilot)throw Error("missing-red-move-pilot");
 const hasWeights=!!pilot.weightDigest&&!!context.weights;
 const events:DungeonEvent[]=[];
 if(hero.dungeonLevel>run.hero.dungeonLevel){
  const learned=advanceRedMoveLearning({catalog:context.moves,pmdId:red.byDex(hero.speciesId).pmdId,state:heroLearningState(pilot,hero),fromLevel:run.hero.dungeonLevel,toLevel:hero.dungeonLevel,hasWeights,hasSpeed:!!context.speedClockEnabled,hasLeaderCharge:!!context.heroChargeEnabled,hasLeaderRoom:!!context.heroRoomEnabled,hasLeaderNature:!!context.heroNatureEnabled,hasTerrainCharge:!!context.heroTerrainChargeEnabled});
  const updated=applyHeroLearning(hero,pilot,learned.state,context);hero=updated.hero;pilot=updated.pilot;
  events.push(...learned.changes.map(c=>learningEvent("hero",c)));
 }
 if(companion){
  const old=pilot.companionLearning;
  if(old&&old.speciesId!==companion.speciesId)throw Error("red-companion-learning-species-mismatch");
  const previous=old?run.companionProgress?.dungeonLevel??companion.dungeonLevel:0;
  if(!old||companion.dungeonLevel>previous){
   const learned=advanceRedMoveLearning({catalog:context.moves,pmdId:red.byDex(companion.speciesId).pmdId,
    state:old??{slots:[],pending:[],deferred:[]},fromLevel:previous,toLevel:companion.dungeonLevel,hasWeights,hasSpeed:!!context.speedClockEnabled,hasLeaderCharge:!!context.companionChargeEnabled,hasTerrainCharge:!!context.heroTerrainChargeEnabled});
   pilot={...pilot,companionLearning:{speciesId:companion.speciesId,...learned.state}};
   events.push(...learned.changes.map(c=>learningEvent("companion",c)));
  }
 }
 return {hero,pilot,events};
}
/** Internal revision-only decision; not a public WebSocket command.
 * Does not advance enemies, hunger, RNG, or the expedition turn.
 */
export function resolveRedPilotLearningChoice(run:DungeonRun,request:{
 readonly expectedRevision:number;readonly role:"hero"|"companion";readonly moveId:number;readonly choice:RedLearningChoice
},red:RedCatalog,context:RedMovePilotContext):DungeonStepResult{
 if(request.expectedRevision!==run.revision)return {accepted:false,run,reason:"stale"};
 if(run.status!=="active")return {accepted:false,run,reason:"finished"};
 const invalid=():DungeonStepResult=>({accepted:false,run,reason:"invalid"});
 const pilot=run.redMovePilot;
 if(!pilot||!["hero","companion"].includes(request.role))return invalid();
 verify(run,red,context);
 const isHero=request.role==="hero",partner=run.companionProgress;
 const activeCharge=isHero?run.redHeroCharge:run.redCompanionCharge;
 if(activeCharge&&request.choice.kind==="replace"&&request.choice.slot===activeCharge.slot)return invalid();
 const state=isHero?heroLearningState(pilot,run.hero):pilot.companionLearning;
 const actor=isHero?run.hero:partner;
 if(!state||!actor||(!isHero&&pilot.companionLearning?.speciesId!==actor.speciesId))return invalid();
 const decision=decideRedMoveLearning({catalog:context.moves,pmdId:red.byDex(actor.speciesId).pmdId,level:actor.dungeonLevel,
  state,moveId:request.moveId,choice:request.choice,hasWeights:!!pilot.weightDigest&&!!context.weights,hasSpeed:!!context.speedClockEnabled,hasLeaderCharge:isHero?!!context.heroChargeEnabled:!!context.companionChargeEnabled,hasLeaderRoom:isHero&&!!context.heroRoomEnabled,hasLeaderNature:isHero&&!!context.heroNatureEnabled,hasTerrainCharge:!!context.heroTerrainChargeEnabled&&(isHero||!!context.companionChargeEnabled)});
 if(!decision)return invalid();
 const updated=isHero?applyHeroLearning(run.hero,pilot,decision.state,context):
  {hero:run.hero,pilot:{...pilot,companionLearning:{speciesId:actor.speciesId,...decision.state}}};
 return {accepted:true,run:{...run,hero:updated.hero,redMovePilot:updated.pilot,revision:run.revision+1},events:[learningEvent(request.role,decision.change)]};
}

/** Initialize once per spawn, never refill persisted depleted slots. */
export function initializeRedEnemySlots(run:DungeonRun,context:RedMovePilotContext):DungeonRun{
 if(!run.redMovePilot?.enemyMovesEnabled)return run;
 const hasWeights=!!run.redMovePilot.weightDigest&&!!context.weights;
 return {...run,enemies:run.enemies.map(enemy=>{
  if(enemy.redMoves!==undefined||enemy.boss||enemy.redPmdId===undefined||enemy.redLevel===undefined)return enemy;
  const slots=redEnemyInitialSlots(context.moves,enemy.redPmdId,enemy.redLevel,hasWeights,index=>
   redPilotRoll({...run,turn:0,revision:0},"enemy-spawn",JSON.stringify([enemy.redPmdId,enemy.redLevel,index]),4),!!context.speedClockEnabled,!!context.enemyChargeEnabled,!!context.heroTerrainChargeEnabled);
  return {...enemy,redMoves:slots};
 })};
}
