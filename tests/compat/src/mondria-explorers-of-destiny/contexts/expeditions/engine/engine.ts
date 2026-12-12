import {redActiveWeather,redInitialWeatherClock,redAdvanceWeatherClock,redWeatherBoundary,redWeatherResidualDamage} from "./red-weather-rules.js";
import {redOriginalChargeTerrain} from "./red-floor-environment.js";
import {attachRedTerrain,redWaterMovementPolicy,redLeaderWallTile,redAttackStep,redWallCombatAllowed,RED_LEADER_WALL_BELLY_COST} from "./red-terrain-persistence.js";
import {redLiquidContact} from "./red-liquid-contact.js";
import {redIncomingChargePolicy,redLeaderChargeSupported,redTerrainChargeMove,redChargeProfile,redChargeTerrainAllowed} from "./red-charge-rules.js";
import {redDirection} from "./red-projectile.js";
import {redConfusedStep,redConfusionSkipsAttack} from "./red-confusion.js";
import {resolveRedEnemyMove} from "./red-enemy-ai.js";
import type {RedMoveTarget} from "./red-move-execution.js";
import {redConstrictionTick,redResidualTick,redStatusBoundary,redIsFrozen,redIsPoisoned} from "./red-status.js";
import {redParalysisTurn} from "./red-paralysis.js";
import {initializeRedEnemySlots,redPilotRoll,progressRedPilotLearning,requireRedMovePilot,resolveRedPilotHeroMove,resolveRedPilotCompanionMove,type RedMovePilotContext} from "./red-move-pilot.js";
import {redActorCanAct,redNextActorPhase,redNextSpeedPhase,redTickActorSpeed} from "./red-speed-clock.js";
import {redFrozenFields,redFrozenPhase,redWrapLocked} from "./red-frozen-links.js";
import {redSeedPhase,type RedSeedActor} from "./red-linked-effects.js";
import {redMultiplierFields} from "./red-stat-multipliers.js";
import {redDefensiveStages} from "./red-stat-effects.js";
import {redScaledStat} from "./red-damage-rules.js";
import {chooseCompanionMelee,dungeonBasicDamage,enemyTargetsCompanion,growCompanionVitals,healCompanionTurn} from "./story-companion-combat.js";
import {companionObstacles,followStoryLeader,placeStoryCompanion,sameCompanionTile} from "./story-companion-movement.js";
import {redActorFields,redAwardCompanion,redProgressAt,type RedCatalog} from "./red-rescue-catalog.js";
import {advanceRedProgress,redEnemyExperience} from "./red-rescue-rules.js";
import {redOriginalSpawns} from "./red-rescue-encounter-reference.js";
import { beginRescueExitEncounter, dungeonRescueAssistant, dungeonEncounterDefinition, isNarrativeGuardian, pendingDungeonEncounter } from "./narrative-encounter.js";
import { canWalk, generateRedRescueInspiredFloor, generateTinyWoodsRescueChamber, initialDungeonEnemyPositions, withDungeonExitTile } from "./layout.js";
import { dungeonStepHeading, planDungeonEnemyMovement } from "./ai-movement.js";
import { dungeonStage, type DungeonStageId } from "./stages.js";
import { canRescueDungeonTarget, canSpeakToCaterpie, dungeonRescueTarget, isDungeonRescueStage } from "./rescue-objectives.js";
import {
  consumeDungeonSupply, generateDungeonFeatures, isDungeonSupply, stepOnDungeonTile,
} from "./features.js";
import type {
  DungeonAction, DungeonEnemy, DungeonEvent, DungeonFloor, DungeonHero,
  DungeonPoint, DungeonRun, DungeonStepResult,
} from "./types.js";

/** Provisional basic attacks honor pilot physical stat drops without changing legacy stats. */
const stagedEnemyStat=(value:number,stage:number|undefined,kind:"attack"|"defense",multiplier?:number)=>stage===undefined&&multiplier===undefined?value:redScaledStat(value,kind,stage??10,multiplier??256);
const positionKey = (p: DungeonPoint): string => p.x + ":" + p.y;
const samePoint = (a: DungeonPoint, b: DungeonPoint): boolean => a.x === b.x && a.y === b.y;
const insideDirection = (dx: number, dy: number): boolean =>
  Number.isInteger(dx) && Number.isInteger(dy) &&
  Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && (dx !== 0 || dy !== 0);

/** Keep the rescued child on a clear tile: no supply/trap may share its space. */
function safeDungeonFeatures(floor: DungeonFloor, seed: number, totalFloors?:number):
  ReturnType<typeof generateDungeonFeatures> {
  const features = generateDungeonFeatures(floor, seed);
  const stage = dungeonStage(floor.dungeonId);
  const target = dungeonRescueTarget({
    dungeonId: floor.dungeonId, floorNumber: floor.number,
    totalFloors: totalFloors ?? stage?.floors ?? 0, status: "active", floor,
  });
  if (!target) return features;
  return {
    groundItems: features.groundItems.filter(item => !samePoint(item, target)),
    traps: features.traps.filter(trap => !samePoint(trap, target)),
  };
}

function spawnEnemies(floor: DungeonFloor, totalFloors?:number, red?:RedCatalog, seed=0): DungeonEnemy[] {
  const stage = dungeonStage(floor.dungeonId);
  const mission = dungeonRescueTarget({ dungeonId: floor.dungeonId,
    floorNumber: floor.number, totalFloors: totalFloors ?? stage?.floors ?? 0, status: "active", floor });
  if(red){
    const table=redOriginalSpawns(floor.dungeonId,floor.number);
    if(!table.length)throw Error("missing-original-red-spawn-table");
    return initialDungeonEnemyPositions(floor).filter(point=>!mission||!samePoint(point,mission)).map((point,index)=>{
      // Deterministic weighted selection; not the cartridge RNG.
      let hash=(seed^Math.imul(floor.number,0x9e3779b1)^Math.imul(index+1,0x85ebca6b))>>>0;
      hash=Math.imul(hash^(hash>>>16),0x7feb352d)>>>0;hash=Math.imul(hash^(hash>>>15),0x846ca68b)>>>0;
      let roll=((hash^(hash>>>16))>>>0)%10000;
      const selected=table.find(row=>{roll-=row.weight;return roll<0;});
      if(!selected)throw Error("invalid-original-red-spawn-weights");
      const stats=redProgressAt(red.byPmd(selected.pmdId),selected.level);
      return {id:"enemy-"+floor.number+"-"+index,...point,speciesId:selected.dexId,redPmdId:selected.pmdId,
        redLevel:selected.level,hp:stats.hp,maxHp:stats.maxHp,attack:stats.attack,defense:stats.defense};
    });
  }
  const enemies: DungeonEnemy[] = initialDungeonEnemyPositions(floor)
    .filter(point => !mission || !samePoint(point, mission)).map((point, index) => ({
    id: "enemy-" + floor.number + "-" + index,
    ...point,
    ...(stage ? { speciesId: stage.enemies[(floor.number + index - 1) % stage.enemies.length]! } : {}),
    hp: 7 + floor.number * 2,
    maxHp: 7 + floor.number * 2,
    attack: 2 + Math.floor(floor.number / 3),
    defense: 1 + Math.floor(floor.number / 4),
  }));
  if (stage && floor.number === stage.floors && stage.bosses.length > 0) {
    const used = new Set(enemies.map(positionKey));
    used.add(positionKey(floor.spawn));
    used.add(positionKey(floor.stairs));
    if (mission) used.add(positionKey(mission));
    const exit = floor.stairs;
    const candidates: DungeonPoint[] = [
      { x: exit.x + 1, y: exit.y }, { x: exit.x - 1, y: exit.y },
      { x: exit.x, y: exit.y + 1 }, { x: exit.x, y: exit.y - 1 },
      ...floor.rooms.slice(1).reverse().map(room => ({
        x: room.x + Math.floor(room.width / 2),
        y: room.y + Math.floor(room.height / 2),
      })),
    ];
    // Additional chamber tiles are deterministic fallbacks if the rescue NPC
    // or ordinary enemies reserve one of the original guardian candidates.
    if (stage.bosses.length > 1) {
      const chamber = floor.rooms.find(room => exit.x >= room.x && exit.x < room.x + room.width &&
        exit.y >= room.y && exit.y < room.y + room.height);
      if (chamber) {
        const nearby: DungeonPoint[] = [];
        for (let y=chamber.y;y<chamber.y+chamber.height;y++)
          for (let x=chamber.x;x<chamber.x+chamber.width;x++) nearby.push({x,y});
        nearby.sort((a,b)=>Math.abs(a.x-exit.x)+Math.abs(a.y-exit.y)-
          Math.abs(b.x-exit.x)-Math.abs(b.y-exit.y) || a.y-b.y || a.x-b.x);
        candidates.push(...nearby);
      }
    }
    stage.bosses.forEach((speciesId, index) => {
      const point = candidates.find(candidate =>
        floor.rows[candidate.y]?.[candidate.x] === "." &&
        !used.has(positionKey(candidate)));
      if (!point) throw new Error("dungeon-boss-position-unavailable");
      used.add(positionKey(point));
      enemies.push({
        id: "guardian-" + floor.number + "-" + index, ...point,
        speciesId, boss: true, hp: 14, maxHp: 14,
        attack: 3, defense: 2,
      });
    });
  }
  return enemies;
}

import type { NewDungeonRun } from "../../../../shared/dungeon-compute-contract.js";
export type { NewDungeonRun, TrustedDungeonAdmission } from "../../../../shared/dungeon-compute-contract.js";

/**
 * Creates a separate level-0 dungeon actor. World level/stats/moves are not
 * accepted as input, so they cannot accidentally be mutated or carried over.
 * Not an admission endpoint: a DB-backed ownership check is still required.
 */
export function beginSkyDungeon(input: NewDungeonRun, red?:RedCatalog): DungeonRun {
  if (!input.runId.trim() || input.runId.length > 128 ||
      !input.pokemon.individualId.trim() || input.pokemon.individualId.length > 128 ||
      !Number.isInteger(input.pokemon.speciesId) ||
      input.pokemon.speciesId < 1 || input.pokemon.speciesId > 2000 ||
      !Number.isSafeInteger(input.seed)) throw new RangeError("invalid-dungeon-admission");
  const stage = input.stageId === undefined ? undefined : dungeonStage(input.stageId);
  if (input.stageId !== undefined && !stage) throw new RangeError("invalid-dungeon-stage");
  if (stage && input.floors !== undefined && input.floors !== stage.floors)
    throw new RangeError("dungeon-stage-floor-count-mismatch");
  const totalFloors = stage?.floors ?? input.floors ?? 3;
  if (!Number.isInteger(totalFloors) || totalFloors < 1 || totalFloors > 100)
    throw new RangeError("invalid-dungeon-floor-count");
  const floor = generateRedRescueInspiredFloor(input.seed, 1, stage?.id);
  const features = safeDungeonFeatures(floor, input.seed);
  const hero: DungeonHero = {
    ...floor.spawn,
    individualId: input.pokemon.individualId,
    speciesId: input.pokemon.speciesId,
    dungeonLevel: 0, dungeonExperience: 0,
    hp: 20, maxHp: 20, attack: 5, defense: 2,
    ...(red?redActorFields(red.byDex(input.pokemon.speciesId),redProgressAt(red.byDex(input.pokemon.speciesId),5)):{}),
    moves: [{ name: "Dungeon Strike", power: 5, range: 1, pp: 10, maxPp: 10 }],
  };
  return {
    ...(red?{redProgression:red.digest}:{}),
    runId: input.runId, dungeonId: floor.dungeonId, seed: input.seed,
    floorNumber: 1, totalFloors, floor,
    turn: 0, revision: 0, belly: 100, status: "active",
    // Isolated expedition kit, initialized once per run. Never transferred to world inventory.
    hero, enemies: spawnEnemies(floor,undefined,red,input.seed), bag: stage?.id === "lapis-cave" || stage?.id === "mt-blaze"
      ? [{kind:"ration",quantity:1},{kind:"healing-herb",quantity:1},{kind:"pp-tonic",quantity:1}]
      : [],
    groundItems: features.groundItems, traps: features.traps,
  };
}

function fail(run: DungeonRun, reason: Extract<DungeonStepResult, { accepted: false }>["reason"]): DungeonStepResult {
  return { accepted: false, reason, run };
}

/** Finds the nearest enemy along a straight 8-way ray, stopping at walls. */
function enemyInLine(
  floor: DungeonFloor, hero: DungeonPoint, enemies: readonly DungeonEnemy[],
  dx: number, dy: number, range: number, companion?:DungeonPoint|null,wallAttacker=false,
): number {
  let position = hero;
  for (let distance = 1; distance <= range; distance++) {
    if (!redAttackStep(floor, position, dx, dy,wallAttacker&&distance===1)) break;
    position = { x: position.x + dx, y: position.y + dy };
    if(companion&&samePoint(companion,position))break;
    const index = enemies.findIndex(enemy => samePoint(enemy, position));
    if (index >= 0) return index;
  }
  return -1;
}

/** Enemy AI only mutates run-local copies and consumes at most one action. */
function enemyTurn(
  floor: DungeonFloor, hero: DungeonHero, enemies: DungeonEnemy[],
  events: DungeonEvent[], seed: number, turn: number,
  occupiedAllies: readonly DungeonPoint[] = [],
  companion?:DungeonPoint & {readonly hp:number;readonly defense:number},
  pilot?:{run:DungeonRun;red:RedCatalog;context:RedMovePilotContext;obstacles:readonly DungeonPoint[]},
  turnRun?:DungeonRun,
  movementFor:(enemy:DungeonEnemy)=>typeof canWalk=()=>canWalk,
  contactEnemy:(enemy:DungeonEnemy)=>DungeonEnemy=enemy=>enemy,
  wallAttackFor:(enemy:DungeonEnemy)=>boolean=()=>false,
) {
  let heroOffense=pilot?.run.redHeroOffense,companionOffense=pilot?.run.redCompanionOffense;
  let heroConditions=pilot?.run.redHeroConditions??turnRun?.redHeroConditions,companionConditions=pilot?.run.redCompanionConditions??turnRun?.redCompanionConditions;
  let waterSportTurns=pilot?.run.redWaterSportTurns;
  let nextHero = hero;
  let companionHp=companion?.hp;
  const occupied = new Set([...enemies.map(positionKey),
    ...occupiedAllies.map(positionKey)]);
  enemies.forEach((originalEnemy, index) => {
    let enemy=originalEnemy;
    const stepAllowed=movementFor(enemy);
    const wallAttacker=wallAttackFor(enemy);
    const attackAllowed:typeof canWalk=(f,from,dx,dy)=>redAttackStep(f,from,dx,dy,wallAttacker);
    occupied.delete(positionKey(enemy));
    if (nextHero.hp === 0 || companionHp===0) {
      occupied.add(positionKey(enemy));
      return;
    }
    if(!redActorCanAct(enemy,turnRun?.redSpeedPhase)){occupied.add(positionKey(enemy));return;}
    if(turnRun?.redSpeedPhase!==undefined)enemy=redTickActorSpeed(enemy);
    const sleep=redStatusBoundary(enemy);
    const paralysis=redParalysisTurn(sleep.state);
    enemy=paralysis.enemy;
    if(sleep.flinchEnded)events.push({type:"status-ended",entityId:enemy.id,status:"flinch"});
    if(sleep.immobilizeEnded)events.push({type:"status-ended",entityId:enemy.id,status:"immobilize"});
    if(sleep.constrictionEnded)events.push({type:"status-ended",entityId:enemy.id,status:"constriction"});
    if(sleep.clearheaded)events.push({type:"status-ended",entityId:enemy.id,status:"confusion"});
    if(sleep.thawed)events.push({type:"status-ended",entityId:enemy.id,status:"freeze"});
    if(sleep.woke)events.push({type:"status-ended",entityId:enemy.id,status:"sleep"});
    enemies[index]=enemy;
    if(paralysis.ended)events.push({type:"status-ended",entityId:enemy.id,status:"paralysis"});
    const wrapped=redWrapLocked(enemy.id,enemy,[
      {id:nextHero.individualId,hp:nextHero.hp,wrap:heroConditions?.wrap},
      {id:"story-companion",hp:companionHp??0,wrap:companionConditions?.wrap},
      ...enemies
    ]);
    if(wrapped||sleep.frozen||sleep.asleep||paralysis.blocksMovement||(enemy.redCharge&&(sleep.flinched||paralysis.blocksAttack||sleep.confused))){if(enemy.redCharge)enemies[index]={...enemy,redCharge:null};occupied.add(positionKey(enemy));return;}
    const confusedRun=sleep.confused?(pilot?.run??turnRun):undefined;
    const confusedStart=confusedRun?redPilotRoll(confusedRun,"confusion-direction",enemy.id,8):undefined;
    const forcedDirection=confusedStart===undefined?undefined:redDirection(confusedStart);
    const skipsAttack=confusedRun?redConfusionSkipsAttack(redPilotRoll(confusedRun,"confusion-ai",enemy.id,100)):false;
    if(pilot&&!skipsAttack&&!sleep.flinched&&!paralysis.blocksAttack&&enemy.redMoves?.length){
      const {run,red,context,obstacles}=pilot;
      const profile=red.byDex(nextHero.speciesId);
      const team:RedMoveTarget[]=[{...nextHero,...heroOffense,...heroConditions,...(run.redHeroCharge?{activeChargeMoveId:run.redHeroCharge.moveId}:{}),id:nextHero.individualId,level:nextHero.dungeonLevel,teamMember:true,
        specialAttack:nextHero.specialAttack!,specialDefense:nextHero.specialDefense!,types:context.types.byPmd(profile.pmdId),
        ...(context.weights?{weightQ8:context.weights.byPmd(profile.pmdId)}:{})}];
      if(companion&&companionHp!==undefined&&run.companionProgress){
        const p=run.companionProgress,profile=red.byDex(p.speciesId),stats=redProgressAt(profile,p.dungeonLevel);
        team.push({...stats,...companion,...companionOffense,...companionConditions,...(run.redCompanionCharge?{activeChargeMoveId:run.redCompanionCharge.moveId}:{}),id:"story-companion",hp:companionHp,level:p.dungeonLevel,teamMember:true,
         types:context.types.byPmd(profile.pmdId),...(context.weights?{weightQ8:context.weights.byPmd(profile.pmdId)}:{})});
      }
      const resolved=resolveRedEnemyMove({enemy,enemies,floor,team,obstacles,red,context,...(run.redWeatherClock?{weatherClock:run.redWeatherClock}:{}),...(forcedDirection?{forcedDirection}:{}),waterSport:(waterSportTurns??0)>0,roll:(kind,id,upper)=>redPilotRoll(run,kind,JSON.stringify(["enemy",id]),upper)});
      if(resolved){
        if(forcedDirection)events.push({type:"confused-action",entityId:enemy.id,...forcedDirection});
        const leader=resolved.team[0]!,partner=resolved.team[1];
        nextHero={...nextHero,hp:leader.hp};
        const offense=(t:RedMoveTarget)=>({attackStage:t.attackStage??10,specialAttackStage:t.specialAttackStage??10});
        const conditions=(t:RedMoveTarget)=>({...redDefensiveStages(t),...redMultiplierFields(t),...redFrozenFields(t),...(t.redSpeed?{redSpeed:t.redSpeed}:{}),...(t.immobilizedTurns!==undefined?{immobilizedTurns:t.immobilizedTurns}:{}),...(t.leechSeed!==undefined?{leechSeed:t.leechSeed}:{}),defenseStage:t.defenseStage??10,paralysisTurns:t.paralysisTurns??0,...(t.sleepTurns!==undefined?{sleepTurns:t.sleepTurns}:{}),...(t.frozenTurns!==undefined?{frozenTurns:t.frozenTurns}:{}),...(t.confusionTurns!==undefined?{confusionTurns:t.confusionTurns}:{}),...(t.flinchTurns!==undefined?{flinchTurns:t.flinchTurns}:{}),...(t.constrictionTurns!==undefined?{constrictionTurns:t.constrictionTurns,constrictionCountdown:t.constrictionCountdown??0}:{}),...(t.residualStatus!==undefined?{residualStatus:t.residualStatus,residualCountdown:t.residualCountdown??0}:{})});
        heroOffense=offense(leader);heroConditions=conditions(leader);
        if(partner){companionHp=partner.hp;companionOffense=offense(partner);companionConditions=conditions(partner);}
        events.push(...resolved.events);
        if(companionHp===0)events.push({type:"companion-fainted",entityId:"story-companion"});
        if(resolved.waterSportTurns!==undefined)waterSportTurns=resolved.waterSportTurns;
        enemies[index]=resolved.enemy;
        for(const patch of resolved.speedPatches.allies){const ally=enemies.findIndex(e=>e.id===patch.id);if(ally>=0)enemies[ally]={...enemies[ally]!,redSpeed:patch.speed};}
        if(resolved.boost){
          const ally=enemies.findIndex(e=>e.id===resolved.boost!.id);
          if(ally>=0)enemies[ally]={...enemies[ally]!,attackStage:resolved.boost.attackStage,specialAttackStage:resolved.boost.specialAttackStage};
        }
        occupied.add(positionKey(enemy));return;
      }
    }
    // A pending dispatch that cannot execute still consumes this opportunity.
    if(enemy.redCharge){enemies[index]={...enemy,redCharge:null};occupied.add(positionKey(enemy));return;}
    if(confusedStart!==undefined){
      const step=(sleep.constricted||sleep.immobilized||!!enemy.ingrain)?enemy:redConfusedStep(floor,enemy,confusedStart,[...occupiedAllies,...enemies.filter(e=>e.id!==enemy.id&&e.hp>0),nextHero],stepAllowed);
      events.push({type:"confused-action",entityId:enemy.id,...(samePoint(step,enemy)?redDirection(confusedStart):{dx:step.x-enemy.x,dy:step.y-enemy.y})});
      enemies[index]=samePoint(step,enemy)?enemy:contactEnemy({...enemy,...step});occupied.add(positionKey(step));return;
    }
    const partnerTarget=companion&&companionHp!==undefined&&enemyTargetsCompanion(floor,enemy,nextHero,companion,attackAllowed)?companion:undefined;
    const target=partnerTarget??nextHero;
    const dx = target.x - enemy.x;
    const dy = target.y - enemy.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) === 1 &&
        attackAllowed(floor, enemy, dx, dy)) {
      if(paralysis.blocksAttack||sleep.flinched){occupied.add(positionKey(enemy));return;}
      const frozen=redIsFrozen((partnerTarget?companionConditions:heroConditions)??{});
      const chargeRun=pilot?.run??turnRun;
      const chargeBlocked=!redIncomingChargePolicy(partnerTarget?chargeRun?.redCompanionCharge?.moveId:chargeRun?.redHeroCharge?.moveId,0).allowed;
      const blocked=frozen||chargeBlocked;
      const damage = blocked?0:Math.max(1, stagedEnemyStat(enemy.attack,enemy.attackStage,"attack",enemy.attackMultiplierQ8) - Math.floor(stagedEnemyStat(target.defense,partnerTarget?companionConditions?.defenseStage:heroConditions?.defenseStage,"defense",partnerTarget?companionConditions?.defenseMultiplierQ8:heroConditions?.defenseMultiplierQ8) / 2));
      if(blocked)events.push({type:"status-blocked",entityId:partnerTarget?"story-companion":nextHero.individualId,status:chargeBlocked?"charge":"freeze"});
      if(partnerTarget){
        companionHp=Math.max(0,companionHp!-damage);
        if(!blocked)events.push({type:"enemy-hit-companion",entityId:enemy.id,amount:damage});
        if(companionHp===0)events.push({type:"companion-fainted",entityId:"story-companion"});
      }else{
        nextHero = { ...nextHero, hp: Math.max(0, nextHero.hp - damage) };
        if(!blocked)events.push({ type: "enemy-hit", entityId: enemy.id, amount: damage });
      }
      enemies[index] = { ...enemy, lastSeen: { x: target.x, y: target.y, turn } };
      occupied.add(positionKey(enemy));
      return;
    }

    if(sleep.constricted||sleep.immobilized||!!enemy.ingrain){occupied.add(positionKey(enemy));return;}
    const heroWasOccupied=occupied.has(positionKey(nextHero));
    if(partnerTarget)occupied.add(positionKey(nextHero));
    const plan = planDungeonEnemyMovement(
      floor, enemy, target, occupied, seed, turn, index,stepAllowed,attackAllowed,
    );
    if(partnerTarget&&!heroWasOccupied)occupied.delete(positionKey(nextHero));
    const nextHeading = plan.step
      ? dungeonStepHeading(enemy, plan.step) ?? enemy.patrolHeading
      : enemy.patrolHeading;
    const moved = {
      ...enemy,
      x: plan.step?.x ?? enemy.x,
      y: plan.step?.y ?? enemy.y,
      ...(nextHeading === undefined ? {} : { patrolHeading: nextHeading }),
      lastSeen: plan.lastSeen,
    };
    enemies[index] = samePoint(moved,enemy)?moved:contactEnemy(moved);
    occupied.add(positionKey(moved));
  });
  return {hero:nextHero,...(companionHp!==undefined?{companionHp}:{}),heroOffense,companionOffense,heroConditions,companionConditions,waterSportTurns};
}

type DungeonStepOptions={readonly occupiedAllies?:readonly DungeonPoint[];readonly encounterObservers?:readonly DungeonPoint[];readonly rescueTeamRules?:boolean;readonly redCatalog?:RedCatalog;readonly redMoveCombat?:RedMovePilotContext};
/** One public input, one revision. Extra actor opportunities are atomic and
 * never consume a player action or increment the public turn counter. */
export function stepSkyDungeon(run:DungeonRun,action:DungeonAction,options:DungeonStepOptions={}):DungeonStepResult{
 if(run.redSpeedPhase===undefined||action.type==="stairs"||action.type==="scene-next"||run.status!=="active"||action.expectedRevision!==run.revision)
  return stepSkyDungeonPhase(run,action,options);
 if(!redActorCanAct(run.redHeroConditions,run.redSpeedPhase))throw Error("red-speed-leader-phase-mismatch");
 const first=stepSkyDungeonPhase(run,action,options);
 if(!first.accepted)return first;
 // Scene steps and invalid actions must never consume a clock opportunity.
 if(first.run.turn===run.turn)return first;
 let state=first.run,phase=redNextSpeedPhase(run.redSpeedPhase);
 const events=[...first.events];
 const paused=()=>state.status!=="active"||!!pendingDungeonEncounter(state,[state.hero,...(options.encounterObservers??[])]);
 for(let n=0;n<24;n++){
  if(redActorCanAct(state.redHeroConditions,phase))return {accepted:true,run:{...state,redSpeedPhase:phase},events};
  if(paused())return {accepted:true,run:{...state,redSpeedPhase:redNextActorPhase(state.redHeroConditions,phase)},events};
  const hasActor=(!!state.storyCompanionPosition&&redActorCanAct(state.redCompanionConditions,phase))||state.enemies.some(e=>redActorCanAct(e,phase));
  if(hasActor||(state.redWeatherClock&&redWeatherBoundary(phase))){
   const result=stepSkyDungeonPhase({...state,redSpeedPhase:phase},{type:"wait",expectedRevision:state.revision},options,false);
   if(!result.accepted)throw Error("red-speed-autonomous-phase-rejected");
   state=result.run;events.push(...result.events);
  }
  phase=redNextSpeedPhase(phase);
 }
 throw Error("red-speed-phase-budget-exhausted");
}
/** Shared deterministic phase reducer. Invalid input never advances a turn. */
function stepSkyDungeonPhase(run:DungeonRun,action:DungeonAction,options:DungeonStepOptions,heroActs=true):DungeonStepResult {
  if (action.expectedRevision !== run.revision) return fail(run, "stale");
  if (!["walk", "attack", "move", "wait", "stairs", "use-item", "scene-next"].includes(action.type)) return fail(run, "invalid");
  if (run.status !== "active") return fail(run, "finished");

  const observers = (hero: DungeonPoint): readonly DungeonPoint[] => [hero, ...(options.encounterObservers ?? [])];
  const pending = pendingDungeonEncounter(run, observers(run.hero));
  if (pending || action.type === "scene-next") {
    if (action.type !== "scene-next") return fail(run, "blocked");
    if (!pending || action.expectedStep !== pending.step) return fail(run, "invalid");
    return { accepted: true, run: { ...run, encounter: { ...pending, step: pending.step + 1 },
      revision: run.revision + 1 }, events: [] };
  }

  let hero: DungeonHero = { ...run.hero, moves: [...run.hero.moves] };
  let companion=run.storyCompanionPosition;
  let swappedCompanion=false;
  let companionVitals=run.storyCompanionVitals;
  let companionOffense=run.redCompanionOffense;
  let heroOffense=run.redHeroOffense;
  let heroConditions=run.redHeroConditions;
  let heroCharge=run.redHeroCharge;
  let companionCharge=run.redCompanionCharge;
  const companionWasCharging=!!companionCharge;
  let companionConditions=run.redCompanionConditions;
  const phase=run.redSpeedPhase;
  const partnerActs=redActorCanAct(companionConditions,phase);
  let movePilot=run.redMovePilot;
  let waterSportTurns=run.redWaterSportTurns;
  let weatherClock=run.redWeatherClock;
  const enemies: DungeonEnemy[] = run.enemies.map(enemy => ({ ...enemy }));
  const events: DungeonEvent[] = [];
  const linkedPeers=()=>[
    {id:hero.individualId,hp:hero.hp,wrap:heroConditions?.wrap},
    {id:"story-companion",hp:companionVitals?.hp??0,wrap:companionConditions?.wrap},
    ...enemies
  ];
  const partnerWrapped=()=>redWrapLocked("story-companion",companionConditions,linkedPeers());
  const rescueRules=options.rescueTeamRules===true;
  const red=run.redProgression?options.redCatalog:undefined;
  if(run.redProgression&&red?.digest!==run.redProgression)throw Error("red-catalog-digest-mismatch");
  requireRedMovePilot(run,red,options.redMoveCombat);
  const movement=run.redMovePilot?.waterTraversalEnabled?options.redMoveCombat?.terrainMovement:undefined;
  if(movement&&options.occupiedAllies?.length)return fail(run,"blocked");
  if(run.redMovePilot?.leaderWallTraversalEnabled&&!rescueRules)return fail(run,"blocked");
  // The wall pilot is movement-only. Never invoke combat planners from inside solid terrain.
  if(!run.floor.redSecondaryTerrain?.wallCombat&&redLeaderWallTile(run.floor,hero)&&(action.type==="attack"||action.type==="move"))return fail(run,"blocked");
  const speciesStep=(speciesId:number|undefined,role:"leader"|"companion")=>movement?redWaterMovementPolicy(speciesId===undefined?undefined:movement.byPmd(red!.byDex(speciesId).pmdId),role):canWalk;
  const leaderStep=speciesStep(hero.speciesId,"leader"),partnerStep=speciesStep(run.companionProgress?.speciesId,"companion");
  const leaderWallAttack=redWallCombatAllowed(run.floor,movement?.byPmd(red!.byDex(hero.speciesId).pmdId));
  const wallActors=run.redMovePilot?.wallActorsEnabled===true;
  const partnerWallAttack=wallActors&&redWallCombatAllowed(run.floor,movement&&run.companionProgress?movement.byPmd(red!.byDex(run.companionProgress.speciesId).pmdId):undefined);
  const enemyWallAttack=(enemy:DungeonEnemy)=>wallActors&&!enemy.boss&&!isNarrativeGuardian(run,enemy)&&redWallCombatAllowed(run.floor,movement&&enemy.redPmdId!==undefined?movement.byPmd(enemy.redPmdId):undefined);
  const enemyStep=(enemy:DungeonEnemy)=>movement&&!(wallActors&&(enemy.boss||isNarrativeGuardian(run,enemy)))?redWaterMovementPolicy(enemy.redPmdId===undefined?undefined:movement.byPmd(enemy.redPmdId),"enemy"):canWalk;
  const liquidContext=run.redMovePilot?.lavaTraversalEnabled?options.redMoveCombat:undefined;
  const contact=<T extends import("./types.js").RedStatusState&{readonly hp:number}>(state:T,point:DungeonPoint,id:string,pmdId:number):T=>liquidContext?redLiquidContact(run.floor,point,state,id,pmdId,liquidContext.terrainMovement!.byPmd(pmdId),liquidContext.types.byPmd(pmdId),events):state;
  let belly = rescueRules ? (run.belly*10-(run.bellyDebtTenths??0))/10 : run.belly;
  let bag = [...run.bag];
  let groundItems = [...run.groundItems];
  let traps = [...run.traps];

  // Narrative scenes remain revision-only. Inventory and stairs cannot skip a pending dispatch.
  if(heroActs&&heroCharge&&(action.type==="stairs"||action.type==="use-item"))return fail(run,"blocked");
  if (action.type === "stairs") {
    const speakingToCaterpie=options.rescueTeamRules===true&&canSpeakToCaterpie(run);
    if (!samePoint(hero, run.floor.stairs)&&!speakingToCaterpie) return fail(run, "not-on-stairs");
    if (run.enemies.some(enemy => enemy.boss && enemy.hp > 0))
      return fail(run, "blocked");
    if (run.floorNumber === run.totalFloors) {
      // Story rescue missions require the server-owned, noncombatant objective
      // beside the actual exit; ordinary destinations retain staircase clears.
      const target = dungeonRescueTarget(run);
      if (!run.campaignRevisit && isDungeonRescueStage(run.dungeonId) &&
          (!target || (!canRescueDungeonTarget(run)&&!speakingToCaterpie)))
        return fail(run, "blocked");
      if ((run.dungeonId === "mt-steel" && run.encounter?.id !== "magnemite-assist") ||
          (run.dungeonId === "silent-chasm" && run.encounter?.id !== "zapdos-abduction") ||
          (run.dungeonId === "mt-thunder-peak" && run.encounter?.id !== "alakazam-intervention") ||
          (run.dungeonId === "great-canyon" && run.encounter?.id !== "xatu-revelation") ||
          (run.dungeonId === "mt-blaze-peak" && run.encounter?.id !== "moltres-truce") ||
          (run.dungeonId === "frosty-grotto" && run.encounter?.id !== "articuno-truce")) {
        const encounter = beginRescueExitEncounter(run, options.occupiedAllies);
        if (!encounter) return fail(run, "blocked");
        return { accepted: true, run: { ...run, encounter, revision: run.revision + 1 }, events: [] };
      }
      const cleared: DungeonRun = { ...run, status: "cleared", revision: run.revision + 1, turn: run.turn + 1 };
      return { accepted: true, run: cleared, events: [
        ...(target && target.id !== "xatu" ? [{ type: "rescued" as const, value: target.speciesId }] : []),
        { type: "cleared", value: run.floorNumber },
      ] };
    }
    const tinyChamber=rescueRules&&run.dungeonId==="tiny-woods"&&run.totalFloors===4&&run.floorNumber===3;
    const thunderChamber=rescueRules&&run.dungeonId==="thunderwave-cave"&&run.totalFloors===6&&run.floorNumber===5;
    const rescueChamber=tinyChamber||thunderChamber;
    const generatedFloor = thunderChamber?{...generateTinyWoodsRescueChamber(),dungeonId:run.dungeonId,number:6}:tinyChamber?generateTinyWoodsRescueChamber():generateRedRescueInspiredFloor(run.seed, run.floorNumber + 1, run.dungeonId);
    const baseFloor = run.campaignRevisit&&generatedFloor.number===run.totalFloors?withDungeonExitTile(generatedFloor):generatedFloor;
    const floor = run.redMovePilot?.terrainMovementDigest!==undefined?attachRedTerrain(baseFloor,run.seed,!!run.redMovePilot.waterTraversalEnabled,!!run.redMovePilot.lavaTraversalEnabled,!!run.redMovePilot.leaderWallTraversalEnabled,!!run.redMovePilot.wallCombatEnabled,!!run.redMovePilot.wallActorsEnabled):baseFloor;
    const features = rescueChamber?{groundItems:[],traps:[]}:safeDungeonFeatures(floor, run.seed,run.totalFloors);
    hero = { ...hero, ...floor.spawn };
    const next: DungeonRun = {
      ...run, ...(run.redMovePilot?.heroChargeEnabled?{redHeroCharge:null}:{}), ...(run.redMovePilot?.companionChargeEnabled?{redCompanionCharge:null}:{}), ...(phase!==undefined?{redSpeedPhase:3}:{}), ...(run.redMovePilot?.weatherClockEnabled?{redWeatherClock:redInitialWeatherClock()}:{}), ...(run.redMovePilot?{redWaterSportTurns:0,...(run.redMovePilot.enemyMovesEnabled||run.redHeroConditions?{redHeroConditions:{defenseStage:10,paralysisTurns:0}}:{}),...(run.redMovePilot.enemyMovesEnabled||run.redCompanionConditions?{redCompanionConditions:{defenseStage:10,paralysisTurns:0}}:{}),redHeroOffense:{attackStage:10,specialAttackStage:10},redCompanionOffense:{attackStage:10,specialAttackStage:10}}:{}), floor, floorNumber: floor.number, hero, enemies: rescueChamber?[]:spawnEnemies(floor,run.totalFloors,red,run.seed),
      groundItems: features.groundItems, traps: features.traps,
      revision: run.revision + 1, turn: run.turn + 1,
    };
    const prepared=next.redMovePilot?.enemyMovesEnabled&&options.redMoveCombat?initializeRedEnemySlots(next,options.redMoveCombat):next;
    const placed=companion!==undefined?{...prepared,storyCompanionPosition:placeStoryCompanion(prepared,options.occupiedAllies)}:prepared;
    return { accepted: true, run: placed, events: [{ type: "floor-changed", value: floor.number }] };
  }

  if (action.type === "walk" || action.type === "attack" || action.type === "move") {
    if (!insideDirection(action.dx, action.dy)) return fail(run, "invalid");
  }

  // Team paralysis uses the same two-boundary pilot policy as enemies.
  const heroSleep=redStatusBoundary(phase!==undefined&&heroActs?redTickActorSpeed({...heroConditions}):{...heroConditions});
  const partnerSleep=redStatusBoundary(phase!==undefined&&partnerActs?redTickActorSpeed({...companionConditions}):{...companionConditions});
  const heroParalysis=redParalysisTurn(heroSleep.state);
  const partnerParalysis=redParalysisTurn(partnerSleep.state);
  if(heroActs&&heroCharge){
    // Validate the submitted input before overriding it; stale/invalid requests never release.
    if(action.type==="move"&&(!Number.isInteger(action.slot)||action.slot<0||action.slot>=hero.moves.length))return fail(run,"invalid");
    const pending=heroCharge;
    const interrupted=heroSleep.frozen||heroSleep.asleep||heroSleep.flinched||heroParalysis.blocksAttack||
      redWrapLocked(hero.individualId,heroConditions,linkedPeers());
    const valid=Number.isInteger(pending.slot)&&pending.slot>=0&&pending.slot<hero.moves.length&&
      movePilot?.heroMoveIds[pending.slot]===pending.moveId&&redLeaderChargeSupported(pending.moveId,!!movePilot?.heroTerrainChargeEnabled)&&insideDirection(pending.dx,pending.dy);
    const terrain=redTerrainChargeMove(pending.moveId)?redOriginalChargeTerrain(run.floor,hero):undefined;
    const terrainInvalid=redTerrainChargeMove(pending.moveId)&&(!terrain||!redChargeTerrainAllowed(redChargeProfile(pending.moveId)!.kind,terrain));
    if(interrupted||!valid||terrainInvalid){heroCharge=null;action={type:"wait",expectedRevision:action.expectedRevision};}
    else action={type:"move",slot:pending.slot,dx:pending.dx,dy:pending.dy,expectedRevision:action.expectedRevision};
  }
  if(movePilot?.enemyMovesEnabled){
    if(heroActs&&heroConditions)heroConditions=heroParalysis.enemy;
    if(partnerActs&&companionConditions)companionConditions=partnerParalysis.enemy;
    if(heroActs&&heroSleep.flinchEnded)events.push({type:"status-ended",entityId:hero.individualId,status:"flinch"});
    if(partnerActs&&partnerSleep.flinchEnded)events.push({type:"status-ended",entityId:"story-companion",status:"flinch"});
    if(heroActs&&heroSleep.immobilizeEnded)events.push({type:"status-ended",entityId:hero.individualId,status:"immobilize"});
    if(heroActs&&heroSleep.constrictionEnded)events.push({type:"status-ended",entityId:hero.individualId,status:"constriction"});
    if(partnerActs&&partnerSleep.immobilizeEnded)events.push({type:"status-ended",entityId:"story-companion",status:"immobilize"});
    if(partnerActs&&partnerSleep.constrictionEnded)events.push({type:"status-ended",entityId:"story-companion",status:"constriction"});
    if(heroActs&&heroSleep.clearheaded)events.push({type:"status-ended",entityId:hero.individualId,status:"confusion"});
    if(partnerActs&&partnerSleep.clearheaded)events.push({type:"status-ended",entityId:"story-companion",status:"confusion"});
    if(heroActs&&heroSleep.thawed)events.push({type:"status-ended",entityId:hero.individualId,status:"freeze"});
    if(partnerActs&&partnerSleep.thawed)events.push({type:"status-ended",entityId:"story-companion",status:"freeze"});
    if(heroActs&&heroSleep.woke)events.push({type:"status-ended",entityId:hero.individualId,status:"sleep"});
    if(partnerActs&&partnerSleep.woke)events.push({type:"status-ended",entityId:"story-companion",status:"sleep"});
    if(heroActs&&heroParalysis.ended)events.push({type:"status-ended",entityId:hero.individualId,status:"paralysis"});
    if(partnerActs&&partnerParalysis.ended)events.push({type:"status-ended",entityId:"story-companion",status:"paralysis"});
    if(action.type==="move"&&(!Number.isInteger(action.slot)||action.slot<0||action.slot>=hero.moves.length))return fail(run,"invalid");
    if(heroSleep.frozen||heroSleep.asleep||((heroSleep.flinched||heroParalysis.blocksAttack)&&(action.type==="attack"||action.type==="move"))||((heroSleep.constricted||heroSleep.immobilized||heroParalysis.blocksMovement)&&action.type==="walk"))action={type:"wait",expectedRevision:action.expectedRevision};
  }

  if(movePilot&&heroActs){
    if(action.type==="move"&&(!Number.isInteger(action.slot)||action.slot<0||action.slot>=hero.moves.length))return fail(run,"invalid");
    const wrapped=redWrapLocked(hero.individualId,heroConditions,linkedPeers());
    if((wrapped&&(action.type==="walk"||action.type==="attack"||action.type==="move"))||(heroConditions?.ingrain&&action.type==="walk"))action={type:"wait",expectedRevision:action.expectedRevision};
  }
  const heroConfused=heroActs&&!!movePilot?.enemyMovesEnabled&&heroSleep.confused;
  const partnerConfused=partnerActs&&!!movePilot?.enemyMovesEnabled&&partnerSleep.confused;
  const partnerStart=partnerConfused?redPilotRoll(run,"confusion-direction","story-companion",8):undefined;
  const partnerDirection=partnerStart===undefined?undefined:redDirection(partnerStart);
  const partnerSkipsAttack=partnerConfused&&redConfusionSkipsAttack(redPilotRoll(run,"confusion-ai","story-companion",100));
  if(heroConfused&&(action.type==="walk"||action.type==="attack"||action.type==="move")){
    const start=redPilotRoll(run,"confusion-direction",hero.individualId,8),direction=redDirection(start);
    const rescueTarget=dungeonRescueTarget(run),assistant=dungeonRescueAssistant(run);
    const obstacles=[...(options.occupiedAllies??[]),...(companion?[companion]:[]),...(rescueTarget?[rescueTarget]:[]),...(assistant?[assistant]:[])];
    if(action.type==="walk"){
      const step=redConfusedStep(run.floor,hero,start,[...obstacles,...enemies],leaderStep);
      action=samePoint(step,hero)?{type:"wait",expectedRevision:action.expectedRevision}:{...action,dx:step.x-hero.x,dy:step.y-hero.y};
    }else if(action.type==="attack"){
      const index=enemyInLine(run.floor,hero,enemies,direction.dx,direction.dy,1,companion,leaderWallAttack);
      const guard=index>=0&&isNarrativeGuardian(run,enemies[index]!);
      action=index<0||guard||obstacles.some(p=>p.x===hero.x+direction.dx&&p.y===hero.y+direction.dy)?{type:"wait",expectedRevision:action.expectedRevision}:{...action,...direction};
    }else action={...action,...direction};
    events.push({type:"confused-action",entityId:hero.individualId,...(action.type==="wait"?direction:{dx:action.dx,dy:action.dy})});
  }

  if (action.type === "walk") {
    if (!leaderStep(run.floor, hero, action.dx, action.dy)) return fail(run, "blocked");
    const target = { x: hero.x + action.dx, y: hero.y + action.dy };
    const rescueTarget = dungeonRescueTarget(run);
    const assistant = dungeonRescueAssistant(run);
    if (rescueTarget && samePoint(rescueTarget, target) || assistant && samePoint(assistant, target)) return fail(run, "blocked");
    if (enemies.some(enemy => samePoint(enemy, target))) return fail(run, "blocked");
    if(companion&&sameCompanionTile(companion,target)){if(companionCharge)return fail(run,"blocked");if(movement&&!partnerStep(run.floor,companion,-action.dx,-action.dy))return fail(run,"blocked");if(movePilot&&(partnerWrapped()||companionConditions?.ingrain))return fail(run,"blocked");if(movePilot?.enemyMovesEnabled&&(!partnerActs||partnerSleep.frozen||partnerSleep.asleep||partnerSleep.constricted||partnerSleep.immobilized||partnerConfused||partnerParalysis.blocksMovement))return fail(run,"blocked");companion={x:hero.x,y:hero.y};swappedCompanion=true;}
    hero = { ...hero, ...target };
    events.push({ type: "walk", entityId: hero.individualId });
    if(liquidContext){const {hp,...conditions}=contact({...heroConditions,hp:hero.hp},hero,hero.individualId,red!.byDex(hero.speciesId).pmdId);heroConditions=conditions;}
    const entered = stepOnDungeonTile(hero, hero, belly, bag, groundItems, traps);
    hero = entered.hero;
    belly = redLeaderWallTile(run.floor,hero)?Math.max(0,entered.belly-RED_LEADER_WALL_BELLY_COST):entered.belly;
    bag = [...entered.bag];
    groundItems = [...entered.groundItems];
    traps = [...entered.traps];
    events.push(...entered.events);
  } else if (action.type === "use-item") {
    if (!isDungeonSupply(action.kind)) return fail(run, "invalid");
    if (!bag.some(entry => entry.kind === action.kind && entry.quantity > 0))
      return fail(run, "no-item");
    const effect = consumeDungeonSupply(action.kind, hero, belly, bag);
    if (!effect) return fail(run, "not-needed");
    hero = effect.hero;
    belly = effect.belly;
    bag = [...effect.bag];
    events.push(effect.event);
  } else if (action.type === "move" && run.redMovePilot) {
    if(!red||!options.redMoveCombat)throw Error("missing-red-move-pilot-context");
    const rescueTarget=dungeonRescueTarget(run),assistant=dungeonRescueAssistant(run);
    const allies=[...(options.occupiedAllies??[]),...(companion?[companion]:[]),...(rescueTarget?[rescueTarget]:[]),...(assistant?[assistant]:[])];
    // Other co-op bodies are positions only; fail closed for room attacks until their HP is in the same registry.
    const roomProtectedIds=options.occupiedAllies?.length?undefined:enemies.filter(e=>e.boss||isNarrativeGuardian(run,e)).map(e=>e.id);
    const resolved=resolveRedPilotHeroMove({...run,...(companion!==undefined?{storyCompanionPosition:companion}:{}),...(companionVitals?{storyCompanionVitals:companionVitals}:{}),...(heroCharge!==undefined?{redHeroCharge:heroCharge}:{}),...(heroOffense?{redHeroOffense:heroOffense}:{}),...(heroConditions?{redHeroConditions:heroConditions}:{}),...(companionOffense?{redCompanionOffense:companionOffense}:{}),...(companionConditions?{redCompanionConditions:companionConditions}:{}),...(waterSportTurns!==undefined?{redWaterSportTurns:waterSportTurns}:{})},hero,enemies,action.slot,action.dx,action.dy,heroConfused?[...allies,...enemies.filter(e=>e.boss||isNarrativeGuardian(run,e))]:allies,red,options.redMoveCombat,heroConfused,roomProtectedIds);
    if(!resolved.accepted)return fail(run,resolved.reason==="no-pp"?"no-pp":"invalid");
    const encounter=dungeonEncounterDefinition(run);
    if(encounter&&enemies.some(e=>resolved.targetIds.includes(e.id)&&isNarrativeGuardian(run,e))&&
       (run.encounter?.id!==encounter.id||run.encounter.step!==encounter.totalSteps))return fail(run,"blocked");
    hero=resolved.hero;
    if(resolved.partnerHp!==undefined&&companionVitals){
      if(companionVitals.hp>0&&resolved.partnerHp===0)events.push({type:"companion-fainted",entityId:"story-companion"});
      companionVitals={...companionVitals,hp:resolved.partnerHp};
    }
    if(resolved.partnerConditions)companionConditions={...companionConditions,...resolved.partnerConditions};
    if(resolved.pendingCharge!==undefined)heroCharge=resolved.pendingCharge;
    if(Object.keys(resolved.selfConditions).length)heroConditions={...heroConditions,...resolved.selfConditions};
    if(resolved.speedPatches.self)heroConditions={...heroConditions,redSpeed:resolved.speedPatches.self};
    const partnerSpeed=resolved.speedPatches.allies.find(p=>p.id==="story-companion");
    if(partnerSpeed)companionConditions={...companionConditions,redSpeed:partnerSpeed.speed};
    if(resolved.selfStages.attackStage!==undefined||resolved.selfStages.specialAttackStage!==undefined)heroOffense={attackStage:resolved.selfStages.attackStage??heroOffense?.attackStage??10,specialAttackStage:resolved.selfStages.specialAttackStage??heroOffense?.specialAttackStage??10};
    const selfDefense=redDefensiveStages(resolved.selfStages);
    if(Object.keys(selfDefense).length)heroConditions={...heroConditions,...selfDefense};
    enemies.splice(0,enemies.length,...resolved.enemies);
    events.push(...resolved.events);
    if(resolved.companionOffense)companionOffense=resolved.companionOffense;
    if(resolved.waterSportTurns!==undefined)waterSportTurns=resolved.waterSportTurns;
  } else if (action.type === "attack" || action.type === "move") {
    let power = 3;
    let range = 1;
    if (action.type === "move") {
      if (!Number.isInteger(action.slot) || action.slot < 0 || action.slot >= hero.moves.length) return fail(run, "invalid");
      const skill = hero.moves[action.slot]!;
      if (skill.pp <= 0) return fail(run, "no-pp");
      if (!Number.isInteger(skill.range) || skill.range < 1 || skill.range > 10) return fail(run, "invalid");
      power = skill.power;
      range = skill.range;
    }
    const targetIndex = enemyInLine(run.floor, hero, enemies, action.dx, action.dy, range,companion,leaderWallAttack);
    if (targetIndex < 0) return fail(run, "invalid");
    const target = enemies[targetIndex]!;
    const encounter = dungeonEncounterDefinition(run);
    if (encounter && isNarrativeGuardian(run, target) &&
        (run.encounter?.id !== encounter.id || run.encounter.step !== encounter.totalSteps)) return fail(run, "blocked");
    const defense=stagedEnemyStat(target.defense,target.defenseStage,"defense",target.defenseMultiplierQ8);
    const frozen=redIsFrozen(target);
    const chargeBlocked=!redIncomingChargePolicy(target.redCharge?.moveId,0).allowed;
    const damage = frozen||chargeBlocked?0:action.type==="attack"?dungeonBasicDamage(stagedEnemyStat(hero.attack,heroOffense?.attackStage,"attack",heroConditions?.attackMultiplierQ8),defense):Math.max(1,power+hero.attack-Math.floor(defense/2));
    enemies[targetIndex] = { ...target, hp: Math.max(0, target.hp - damage), ...(red&&action.type==="move"?{redMoveHit:true as const}:{}) };
    if(frozen||chargeBlocked)events.push({type:"status-blocked",entityId:target.id,status:chargeBlocked?"charge":"freeze"});
    else events.push({ type: "hit", entityId: target.id, amount: damage });
    if (action.type === "move") {
      const usedSlot=action.slot;
      hero = {
        ...hero,
        moves: hero.moves.map((skill, index) =>
          index === usedSlot ? { ...skill, pp: skill.pp - 1 } : skill),
      };
    }
  }

  let companionProgress=run.companionProgress;
  // A cancelled or failed pending dispatch consumes the companion opportunity.
  let pendingCompanionConsumed=false;
  if(partnerActs&&companionCharge&&(partnerSleep.frozen||partnerSleep.asleep||partnerSleep.flinched||partnerSleep.confused||partnerParalysis.blocksAttack||partnerParalysis.blocksMovement||partnerWrapped())){
    companionCharge=null;pendingCompanionConsumed=true;
  }
  // One action: exchange, attack, follow or wait. Only real pilot actors participate.
  if(partnerActs&&!pendingCompanionConsumed&&red&&companion&&companionVitals&&companionVitals.hp>0&&companionProgress&&!swappedCompanion&&!partnerWrapped()&&!partnerSkipsAttack&&hero.hp>0&&!(movePilot?.enemyMovesEnabled&&(partnerSleep.frozen||partnerSleep.asleep||partnerSleep.flinched||partnerParalysis.blocksAttack))&&
     !pendingDungeonEncounter({...run,hero,enemies},observers(hero))){
    const rescueTarget=dungeonRescueTarget(run),assistant=dungeonRescueAssistant(run);
    const protectedIds=movePilot?enemies.filter(e=>e.boss||isNarrativeGuardian(run,e)).map(e=>e.id):[];
    const allies=[...(options.occupiedAllies??[]),...(rescueTarget?[rescueTarget]:[]),...(assistant?[assistant]:[])];
    const resolved=movePilot&&options.redMoveCombat?
      resolveRedPilotCompanionMove({...run,...(companionCharge!==undefined?{redCompanionCharge:companionCharge}:{}),storyCompanionVitals:companionVitals,...(heroOffense?{redHeroOffense:heroOffense}:{}),...(heroConditions?{redHeroConditions:heroConditions}:{}),...(companionConditions?{redCompanionConditions:companionConditions}:{})},hero,companion,enemies,allies,protectedIds,red,options.redMoveCombat,companionOffense,(waterSportTurns??0)>0,partnerDirection):undefined;
    if(resolved){
      movePilot=resolved.pilot;
      if(resolved.nextCharge!==undefined)companionCharge=resolved.nextCharge;
      if(Object.keys(resolved.selfConditions).length)companionConditions={...companionConditions,...resolved.selfConditions};
      if(resolved.speedPatches.self)companionConditions={...companionConditions,redSpeed:resolved.speedPatches.self};
      const leaderSpeed=resolved.speedPatches.allies.find(p=>p.id===hero.individualId);
      if(leaderSpeed)heroConditions={...heroConditions,redSpeed:leaderSpeed.speed};
      if(resolved.selfStages.attackStage!==undefined||resolved.selfStages.specialAttackStage!==undefined)companionOffense={attackStage:resolved.selfStages.attackStage??companionOffense?.attackStage??10,specialAttackStage:resolved.selfStages.specialAttackStage??companionOffense?.specialAttackStage??10};
      const selfDefense=redDefensiveStages(resolved.selfStages);
      if(Object.keys(selfDefense).length)companionConditions={...companionConditions,...selfDefense};
      if(resolved.healing>0)companionVitals={...companionVitals,hp:Math.min(companionVitals.maxHp,companionVitals.hp+resolved.healing)};
      enemies.splice(0,enemies.length,...resolved.enemies);
      events.push(...resolved.events);
      if(resolved.heroOffense)heroOffense=resolved.heroOffense;
      if(resolved.waterSportTurns!==undefined)waterSportTurns=resolved.waterSportTurns;
    }
    if(partnerDirection&&resolved)events.push({type:"confused-action",entityId:"story-companion",...partnerDirection});
    if(companionWasCharging&&!resolved){companionCharge=null;pendingCompanionConsumed=true;}
    const index=resolved||partnerConfused||pendingCompanionConsumed?-1:chooseCompanionMelee(run.floor,companion,enemies.map(e=>protectedIds.includes(e.id)?{...e,hp:0}:e),partnerWallAttack);
    if(index>=0){
      const target=enemies[index]!,stats=redProgressAt(red.byDex(companionProgress.speciesId),companionProgress.dungeonLevel);
      const chargeBlocked=!redIncomingChargePolicy(target.redCharge?.moveId,0).allowed;
      const damage=redIsFrozen(target)||chargeBlocked?0:dungeonBasicDamage(stagedEnemyStat(stats.attack,companionOffense?.attackStage,"attack",companionConditions?.attackMultiplierQ8),stagedEnemyStat(target.defense,target.defenseStage,"defense",target.defenseMultiplierQ8));
      enemies[index]={...target,hp:Math.max(0,target.hp-damage)};
      // A blocked basic attack still consumes the companion action.
      events.push({type:"companion-hit",entityId:target.id,amount:damage});
      if(redIsFrozen(target)||chargeBlocked)events.push({type:"status-blocked",entityId:target.id,status:chargeBlocked?"charge":"freeze"});
    }
  }
  if(partnerActs&&companionWasCharging&&!events.some(e=>e.type==="companion-move")){companionCharge=null;pendingCompanionConsumed=true;}
  const companionAttacked=pendingCompanionConsumed||!!companionCharge||events.some(e=>e.type==="companion-hit"||e.type==="companion-move");
  const survivors: DungeonEnemy[] = [];
  let gained=0;
  for (const original of enemies) {
    const active=redActorCanAct(original,phase);
    const tick=active?redResidualTick(original):{target:original,damage:0,status:undefined},bound=active?redConstrictionTick(tick.target):{target:tick.target,damage:0},enemy=bound.target;
    if(bound.damage)events.push({type:"residual-damage",entityId:enemy.id,status:"constriction",amount:bound.damage});
    if(tick.status&&tick.damage)events.push({type:"residual-damage",entityId:enemy.id,status:tick.status,amount:tick.damage});
    if (enemy.hp > 0) { survivors.push(enemy); continue; }
    events.push({ type: "enemy-fainted", entityId: enemy.id });
    // Original DealDamageToEntity residual damage passes giveExp=FALSE.
    if(tick.damage>0||bound.damage>0)continue;
    if(red){
      if(enemy.redPmdId===undefined||enemy.redLevel===undefined)throw Error("missing-red-enemy-profile");
      gained+=redEnemyExperience(red.byPmd(enemy.redPmdId).expYield,enemy.redLevel,enemy.redMoveHit?"move":"basic");
    }else gained+=5;
  }
  if(red){
    if(gained>0){
      const profile=red.byDex(hero.speciesId),previous=hero.dungeonLevel;
      const progress=advanceRedProgress({level:previous,experience:hero.dungeonExperience,hp:hero.hp,maxHp:hero.maxHp,
        attack:hero.attack,defense:hero.defense,specialAttack:hero.specialAttack!,specialDefense:hero.specialDefense!},profile.growth,gained);
      hero={...hero,...redActorFields(profile,progress)};
      for(let level=previous+1;level<=hero.dungeonLevel;level++)events.push({type:"level-up",value:level});
      if(companionProgress&&companionVitals?.hp!==0){
        const partnerProfile=red.byDex(companionProgress.speciesId);
        companionProgress={...companionProgress,...redAwardCompanion(partnerProfile,companionProgress.dungeonLevel,companionProgress.dungeonExperience,gained)};
        if(companionVitals)companionVitals=growCompanionVitals(companionVitals,redProgressAt(partnerProfile,companionProgress.dungeonLevel).maxHp);
      }
    }
  }else{
    hero={...hero,dungeonExperience:hero.dungeonExperience+gained};
    const threshold=(hero.dungeonLevel+1)*10;
    if(hero.dungeonExperience>=threshold){
      hero={...hero,dungeonLevel:hero.dungeonLevel+1,maxHp:hero.maxHp+3,hp:Math.min(hero.maxHp+3,hero.hp+3),attack:hero.attack+1};
      events.push({type:"level-up",value:hero.dungeonLevel});
    }
  }
  if(movePilot&&red&&options.redMoveCombat){
    const learned=progressRedPilotLearning({...run,redMovePilot:movePilot},hero,companionProgress,red,options.redMoveCombat);
    hero=learned.hero;movePilot=learned.pilot;events.push(...learned.events);
  }
  const triggered = pendingDungeonEncounter({ ...run, hero, enemies: survivors }, observers(hero));
  if(companion!==undefined&&hero.hp>0&&companionVitals?.hp!==0&&!triggered){
    const state={...run,hero,enemies:survivors};
    if(!companion)companion=placeStoryCompanion(state,options.occupiedAllies);
    else if(partnerActs&&!swappedCompanion&&!companionAttacked&&!partnerWrapped()&&!companionConditions?.ingrain&&!(movePilot?.enemyMovesEnabled&&(partnerSleep.frozen||partnerSleep.asleep||partnerSleep.constricted||partnerSleep.immobilized||partnerParalysis.blocksMovement))){
      const obstacles=companionObstacles(state,options.occupiedAllies);
      if(partnerStart!==undefined&&partnerDirection){
        const step=redConfusedStep(run.floor,companion,partnerStart,[...obstacles,hero],partnerStep);
        events.push({type:"confused-action",entityId:"story-companion",...(samePoint(step,companion)?partnerDirection:{dx:step.x-companion.x,dy:step.y-companion.y})});
        companion=step;
      }else companion=followStoryLeader(run.floor,companion,hero,obstacles,partnerStep);
    }
  }
  if(liquidContext&&companion&&run.storyCompanionPosition&&!samePoint(companion,run.storyCompanionPosition)&&companionVitals&&companionProgress){
    const {hp,...conditions}=contact({...companionConditions,hp:companionVitals.hp},companion,"story-companion",red!.byDex(companionProgress.speciesId).pmdId);companionConditions=conditions;
  }
  const seedActive=new Set(survivors.filter(e=>redActorCanAct(e,phase)).map(e=>e.id));
  if (hero.hp > 0 && companionVitals?.hp!==0 && !triggered) {
    const rescueTarget = dungeonRescueTarget(run);
    const assistant = dungeonRescueAssistant(run);
    const occupied = [...(options.occupiedAllies ?? []), ...(rescueTarget ? [rescueTarget] : []),
      ...(assistant ? [assistant] : []),...(companion?[companion]:[])];
    const targetable=red&&companion&&companionProgress&&companionVitals
      ?{...companion,hp:companionVitals.hp,defense:redProgressAt(red.byDex(companionProgress.speciesId),companionProgress.dungeonLevel).defense}:undefined;
    const enemyPilot=movePilot?.enemyMovesEnabled&&red&&options.redMoveCombat?
      {run:{...run,hero,...(companionCharge!==undefined?{redCompanionCharge:companionCharge}:{}),...(heroCharge!==undefined?{redHeroCharge:heroCharge}:{}),...(companionProgress?{companionProgress}:{}),...(heroOffense?{redHeroOffense:heroOffense}:{}),...(companionOffense?{redCompanionOffense:companionOffense}:{}),...(heroConditions?{redHeroConditions:heroConditions}:{}),...(companionConditions?{redCompanionConditions:companionConditions}:{}),...(waterSportTurns!==undefined?{redWaterSportTurns:waterSportTurns}:{})},red,context:options.redMoveCombat,
       obstacles:[...(options.occupiedAllies??[]),...(rescueTarget?[rescueTarget]:[]),...(assistant?[assistant]:[])]}:undefined;
    const result=enemyTurn(run.floor,hero,survivors,events,run.seed,run.turn,occupied,targetable,enemyPilot,movePilot?{...run,...(companionCharge!==undefined?{redCompanionCharge:companionCharge}:{}),...(heroCharge!==undefined?{redHeroCharge:heroCharge}:{}),...(heroConditions?{redHeroConditions:heroConditions}:{}),...(companionConditions?{redCompanionConditions:companionConditions}:{})}:undefined,enemyStep,enemy=>liquidContext&&enemy.redPmdId!==undefined?contact(enemy,enemy,enemy.id,enemy.redPmdId):enemy,enemyWallAttack);
    if(enemyPilot){
      heroOffense=result.heroOffense;companionOffense=result.companionOffense;heroConditions=result.heroConditions;companionConditions=result.companionConditions;waterSportTurns=result.waterSportTurns;
    }
    hero=result.hero;
    if(companionVitals&&result.companionHp!==undefined)companionVitals={...companionVitals,hp:result.companionHp};
  }
  if(movePilot?.enemyMovesEnabled){
    if(heroActs){
    const tick=redResidualTick({...heroConditions,hp:hero.hp}),bound=redConstrictionTick(tick.target);
    if(bound.damage)events.push({type:"residual-damage",entityId:hero.individualId,status:"constriction",amount:bound.damage});
    if(heroConditions){const {hp,...condition}=bound.target;heroConditions=condition;hero={...hero,hp};}
    if(tick.status&&tick.damage)events.push({type:"residual-damage",entityId:hero.individualId,status:tick.status,amount:tick.damage});
    }
    if(partnerActs&&companionVitals&&companionVitals.hp>0&&companionConditions){
      const tick=redResidualTick({...companionConditions,hp:companionVitals.hp}),bound=redConstrictionTick(tick.target);
      if(bound.damage)events.push({type:"residual-damage",entityId:"story-companion",status:"constriction",amount:bound.damage});
      const {hp,...condition}=bound.target;companionConditions=condition;companionVitals={...companionVitals,hp};
      if(tick.status&&tick.damage)events.push({type:"residual-damage",entityId:"story-companion",status:tick.status,amount:tick.damage});
      if((tick.damage||bound.damage)&&hp===0)events.push({type:"companion-fainted",entityId:"story-companion"});
    }
  }
  // One global weather pulse per normal-speed boundary, including empty phases.
  // Do not reward environmental KOs or advance a narrative pause.
  if(weatherClock&&red&&options.redMoveCombat&&redWeatherBoundary(phase)&&!triggered&&hero.hp>0&&companionVitals?.hp!==0){
    const weather=redActiveWeather(run.floor,true,weatherClock);
    if(weatherClock.damageCounter===0&&(weather==="hail"||weather==="sandstorm")){
      const damage=(id:string,hp:number,pmdId:number)=>{
        const amount=redWeatherResidualDamage(weather,options.redMoveCombat!.types.byPmd(pmdId),hp);
        if(amount)events.push({type:"residual-damage",entityId:id,status:weather,amount});
        return hp-amount;
      };
      hero={...hero,hp:damage(hero.individualId,hero.hp,red.byDex(hero.speciesId).pmdId)};
      if(companionVitals&&companionProgress&&companionVitals.hp>0){
        companionVitals={...companionVitals,hp:damage("story-companion",companionVitals.hp,red.byDex(companionProgress.speciesId).pmdId)};
        if(companionVitals.hp===0)events.push({type:"companion-fainted",entityId:"story-companion"});
      }
      for(let i=survivors.length-1;i>=0;i--){
        const enemy=survivors[i]!;
        if(enemy.boss||isNarrativeGuardian(run,enemy)||enemy.redPmdId===undefined)continue;
        const hp=damage(enemy.id,enemy.hp,enemy.redPmdId);
        if(hp===0){survivors.splice(i,1);events.push({type:"enemy-fainted",entityId:enemy.id});}
        else survivors[i]={...enemy,hp};
      }
    }
    weatherClock=redAdvanceWeatherClock(weatherClock);
  }
  // Seed ticks use a shared actor registry so the source can be either faction.
  // Process after normal combat/EXP; residual KOs cannot acquire combat EXP.
  if(movePilot&&(heroConditions?.leechSeed||companionConditions?.leechSeed||heroConditions?.wrap||heroConditions?.ingrain||companionConditions?.wrap||companionConditions?.ingrain||survivors.some(e=>e.leechSeed||e.wrap||e.ingrain))){
    const actors:RedSeedActor[]=[
      {id:hero.individualId,hp:hero.hp,maxHp:hero.maxHp,active:heroActs,state:heroConditions??{}},
      ...(companionVitals?[{id:"story-companion",hp:companionVitals.hp,maxHp:companionVitals.maxHp,active:partnerActs,state:companionConditions??{}}]:[]),
      ...survivors.map(e=>({id:e.id,hp:e.hp,maxHp:e.maxHp,active:seedActive.has(e.id),state:e}))
    ];
    const frozen=redFrozenPhase(actors);
    const linked=redSeedPhase(frozen.actors);
    // Seed can defeat a wrap participant after frozen-class processing.
    const cleaned=redFrozenPhase(linked.actors.map(a=>({...a,active:false})));
    events.push(...frozen.events,...linked.events,...cleaned.events);
    const updatedActors=cleaned.actors;
    const leader=updatedActors[0]!;
    hero={...hero,hp:leader.hp};
    const leaderPatch=redFrozenFields(leader.state);
    if(Object.keys(leaderPatch).length||leader.state.leechSeed!==undefined)heroConditions={...heroConditions,...leaderPatch,...(leader.state.leechSeed!==undefined?{leechSeed:leader.state.leechSeed}:{})};
    const partner=updatedActors.find(a=>a.id==="story-companion");
    if(companionVitals&&partner){
      if(companionVitals.hp>0&&partner.hp===0)events.push({type:"companion-fainted",entityId:"story-companion"});
      companionVitals={...companionVitals,hp:partner.hp};
      const partnerPatch=redFrozenFields(partner.state);
      if(Object.keys(partnerPatch).length||partner.state.leechSeed!==undefined)companionConditions={...companionConditions,...partnerPatch,...(partner.state.leechSeed!==undefined?{leechSeed:partner.state.leechSeed}:{})};
    }
    for(let i=survivors.length-1;i>=0;i--){
      const enemy=survivors[i]!,updated=updatedActors.find(a=>a.id===enemy.id)!;
      if(updated.hp===0){survivors.splice(i,1);events.push({type:"enemy-fainted",entityId:enemy.id});}
      else survivors[i]={...enemy,hp:updated.hp,...redFrozenFields(updated.state),...(updated.state.leechSeed!==undefined?{leechSeed:updated.state.leechSeed}:{})};
    }
  }
  // Red Rescue Team ordinary turns cost one tenth; store integer tenths
  // separately from the rounded-up public Belly to preserve the wire contract.
  const remainingTenths=rescueRules?Math.max(0,Math.round(belly*10)-(heroActs?1:0)):0;
  belly = rescueRules ? Math.ceil(remainingTenths/10) : Math.max(0, belly - (heroActs?1:0));
  let recoveryCarry=heroActs?0:run.recoveryCarry??0;
  if(heroActs&&rescueRules&&remainingTenths>0&&hero.hp>0&&hero.hp<hero.maxHp&&!redIsPoisoned(heroConditions)){
    const recovery=(run.recoveryCarry??0)+hero.maxHp;
    const healed=Math.min(hero.maxHp-hero.hp,Math.floor(recovery/200));
    hero={...hero,hp:hero.hp+healed};
    recoveryCarry=hero.hp===hero.maxHp?0:recovery%200;
  }
  if (heroActs&&belly === 0 && hero.hp > 0) {
    hero = { ...hero, hp: Math.max(0, hero.hp - 1) };
    events.push({ type: "starved", entityId: hero.individualId, amount: 1 });
  }
  if(partnerActs&&companionVitals&&rescueRules&&hero.hp>0&&!redIsPoisoned(companionConditions))companionVitals=healCompanionTurn(companionVitals);
  const status = hero.hp === 0 || companionVitals?.hp===0 ? "fainted" : "active";
  if (status === "fainted") events.push({ type: "fainted", value: run.turn + (heroActs?1:0) });
  const next: DungeonRun = {
    ...run, ...(movePilot?{redMovePilot:movePilot}:{}), ...(heroCharge!==undefined?{redHeroCharge:status==="active"?heroCharge:null}:{}), ...(companionCharge!==undefined?{redCompanionCharge:status==="active"?companionCharge:null}:{}), hero, belly, bag, groundItems, traps, enemies: survivors, status,
    ...(companionProgress?{companionProgress}:{}),
    ...(companionOffense?{redCompanionOffense:companionOffense}:{}),
    ...(heroOffense?{redHeroOffense:heroOffense}:{}),
    ...(heroConditions?{redHeroConditions:heroConditions}:{}),
    ...(companionConditions?{redCompanionConditions:companionConditions}:{}),
    ...(waterSportTurns!==undefined?{redWaterSportTurns:Math.max(0,waterSportTurns-(heroActs?1:0))}:{}),
    ...(weatherClock?{redWeatherClock:weatherClock}:{}),
    ...(companion!==undefined?{storyCompanionPosition:companion}:{}),
    ...(companionVitals?{storyCompanionVitals:companionVitals}:{}),
    ...(rescueRules?{bellyDebtTenths:belly*10-remainingTenths,recoveryCarry}:{}),
    turn: run.turn + (heroActs?1:0), revision: run.revision + (heroActs?1:0),
  };
  const encounter = triggered ?? pendingDungeonEncounter(next, observers(hero));
  return { accepted: true, run: encounter && status === "active" ? { ...next, encounter } : next, events };
}
