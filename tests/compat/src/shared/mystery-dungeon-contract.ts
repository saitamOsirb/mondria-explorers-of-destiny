/** Serializable, transport-neutral Dungeon run and action contract shared by
 * Chronicles' authenticated world boundary and the Explorers authority.
 * No engine functions or world persistence imports belong in this module.
 */
import type { DungeonBossEncounterId } from "./dungeon-boss-encounters.js";

/** Pure server-side Mystery Dungeon domain. No world-level Pokémon state. */
export interface DungeonPoint {
  readonly x: number;
  readonly y: number;
}
export interface DungeonRoom extends DungeonPoint {
  readonly id: number;
  readonly width: number;
  readonly height: number;
}
export type DungeonCell = "#" | "." | ">";
/** Only this independent mode can own or consume dungeon supplies. */
export type DungeonSupplyKind = "ration" | "healing-herb" | "pp-tonic";
export type DungeonTrapKind = "spikes" | "empty-belly";
export interface DungeonGroundItem extends DungeonPoint {
  readonly id: string;
  readonly kind: DungeonSupplyKind;
}
export interface DungeonTrap extends DungeonPoint {
  readonly id: string;
  readonly kind: DungeonTrapKind;
}
export interface DungeonBagEntry {
  readonly kind: DungeonSupplyKind;
  readonly quantity: number;
}
export interface DungeonFloor {
  readonly dungeonId: string;
  readonly number: number;
  readonly width: number;
  readonly height: number;
  readonly rows: readonly string[];
  /** Server-only V1 terrain overlay. Not part of the client view. */
  readonly redSecondaryTerrain?:{readonly version:1;readonly waterTraversal?:true;readonly lavaTraversal?:true;readonly leaderWallTraversal?:true;readonly wallCombat?:true;readonly wallActors?:true;readonly cells:readonly (DungeonPoint&{readonly kind:"water"|"lava"})[]};
  readonly rooms: readonly DungeonRoom[];
  readonly spawn: DungeonPoint;
  readonly stairs: DungeonPoint;
}
export interface DungeonMove {
  readonly name: string;
  readonly power: number;
  readonly range: number;
  readonly pp: number;
  readonly maxPp: number;
}
export interface DungeonHero extends DungeonPoint {
  /** ID assigned by persistent ownership storage, never a mutable party slot. */
  readonly individualId: string;
  readonly speciesId: number;
  readonly dungeonLevel: number;
  readonly dungeonExperience: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly attack: number;
  readonly defense: number;
  readonly specialAttack?:number;
  readonly specialDefense?:number;
  readonly expLevelStart?:number;
  readonly expNextLevel?:number|null;
  readonly moves: readonly DungeonMove[];
}
/** Persisted only inside the authoritative run; never projected to the browser. */
export interface DungeonEnemyLastSeen extends DungeonPoint {
  readonly turn: number;
}
export type RedStatStage="attack"|"defense"|"specialAttack"|"specialDefense"|"accuracy"|"evasion";
export type RedMultiplierStat="attack"|"defense"|"specialAttack"|"specialDefense";
export interface RedStatMultipliers {
 readonly attackMultiplierQ8?:number;
 readonly defenseMultiplierQ8?:number;
 readonly specialAttackMultiplierQ8?:number;
 readonly specialDefenseMultiplierQ8?:number;
}
export interface RedStatStages {
 readonly attackStage?:number;
 readonly defenseStage?:number;
 readonly specialAttackStage?:number;
 readonly specialDefenseStage?:number;
 readonly accuracyStage?:number;
 readonly evasionStage?:number;
}
export interface RedStatusState {
 readonly wrap?:{readonly peerId:string;readonly role:"source"|"target";readonly turns:number;readonly countdown:number}|null;
 readonly ingrain?:{readonly turns:number;readonly countdown:number}|null;
 readonly immobilizedTurns?:number;
 readonly leechSeed?:{readonly sourceId:string;readonly turns:number;readonly countdown:number}|null;
 /** Internal original-speed pilot timers, absent in legacy runs. */
 readonly redSpeed?:{readonly up:readonly number[];readonly down:readonly number[]};
 readonly paralysisTurns?:number;
 readonly sleepTurns?:number;
 readonly frozenTurns?:number;
 readonly confusionTurns?:number;
 readonly flinchTurns?:number;
 readonly constrictionTurns?:number;
 readonly constrictionCountdown?:number;
 readonly residualStatus?:"burn"|"poison"|"bad-poison"|null;
 readonly residualCountdown?:number;
}
export interface DungeonEnemy extends DungeonPoint, RedStatusState, RedStatStages, RedStatMultipliers {
  readonly id: string;
  /** Encounter metadata; absent in legacy Deepwood saves. */
  readonly speciesId?: number;
  readonly boss?: boolean;
  readonly redPmdId?:number;
  readonly redLevel?:number;
  readonly redMoveHit?:true;
  /** Experimental original-combat stages; absent on ordinary expeditions. */
  readonly attackStage?:number;
  readonly defenseStage?:number;
  /** Remaining enemy-turn boundaries for the internal original-move pilot. */
  readonly paralysisTurns?:number;
  readonly specialAttackStage?:number;
  /** Internal, per-spawn move slots; absent when enemy pilot is disabled. */
  readonly redCharge?:{readonly moveId:number;readonly slot:number;readonly dx:number;readonly dy:number}|null;
  readonly redMoves?:readonly {readonly moveId:number;readonly pp:number;readonly maxPp:number}[];
  readonly hp: number;
  readonly maxHp: number;
  readonly attack: number;
  readonly defense: number;
  /** Previous movement direction (0=N, 2=E, 4=S, 6=W) for corridor inertia. */
  readonly patrolHeading?: number;
  /** Last actually observed leader position, expiring after a bounded number of turns. */
  readonly lastSeen?: DungeonEnemyLastSeen | null;
}
export type DungeonStatus = "active" | "cleared" | "fainted" | "abandoned";
/** Safe, reward-free terminal exit; never exposes a corrupted run snapshot. */
export interface DungeonAbandonResult {
  readonly runId: string;
  readonly revision: number;
  readonly status: "abandoned";
  readonly alreadyAbandoned: boolean;
}
/** Persisted ordered dialogue within an expedition, independent of combat turns. */
export type DungeonEncounterState =
  | { readonly id: DungeonBossEncounterId; readonly step: number }
  | { readonly id: "magnemite-assist"; readonly step: number; readonly actor: DungeonPoint }
  /** Captive is absent only in historical Zapdos snapshots. */
  | { readonly id: "zapdos-abduction"; readonly step: number; readonly actor: DungeonPoint; readonly captive?: DungeonPoint }
  | { readonly id: "alakazam-intervention"; readonly step: number; readonly actors: readonly DungeonPoint[] }
  | { readonly id: "xatu-revelation"; readonly step: number }
  | { readonly id: "moltres-truce"; readonly step: number; readonly actor: DungeonPoint }
  | { readonly id: "articuno-truce"; readonly step: number; readonly actor: DungeonPoint };
export interface DungeonCompanionProgress {
 readonly speciesId:number;
 readonly dungeonLevel:number;
 readonly dungeonExperience:number;
 readonly expLevelStart?:number;
 readonly expNextLevel?:number|null;
}
export interface DungeonCompanionVitals {
 readonly hp:number;
 readonly maxHp:number;
 readonly recoveryCarry?:number;
}
/** Server-only move learning state; the ordinary wire command does not expose it. */
export interface DungeonRedLearningQueue {
 readonly pending:readonly number[];
 readonly deferred:readonly number[];
}
export interface DungeonRedCompanionMoves extends DungeonRedLearningQueue {
 readonly speciesId:number;
 readonly slots:readonly {readonly moveId:number;readonly pp:number;readonly maxPp:number}[];
}
export interface DungeonRun {
 /** Next leader-input phase in the opt-in original fractional clock (0..23). */
 readonly redSpeedPhase?:number;
  /** Optional account-campaign exploration; not a narrative rescue. */
  readonly campaignRevisit?: true;
  /** Exact server-local catalog digest. */
  readonly redProgression?:string;
  /** Internal leader charge, with the authoritative direction captured at start. */
  readonly redCompanionCharge?:{readonly moveId:number;readonly slot:number;readonly dx:number;readonly dy:number}|null;
  readonly redHeroCharge?:{readonly moveId:number;readonly slot:number;readonly dx:number;readonly dy:number}|null;
  /** Server-only opt-in pilot binding; the current campaign entry does not create it. */
  readonly redMovePilot?:{readonly moveDigest:string;readonly typeDigest:string;readonly weightDigest?:string;readonly terrainMovementDigest?:string;readonly waterTraversalEnabled?:true;readonly lavaTraversalEnabled?:true;readonly leaderWallTraversalEnabled?:true;readonly wallCombatEnabled?:true;readonly wallActorsEnabled?:true;readonly enemyMovesEnabled?:true;readonly heroChargeEnabled?:true;readonly enemyChargeEnabled?:true;readonly companionChargeEnabled?:true;readonly weatherEnabled?:true;readonly weatherClockEnabled?:true;readonly heroTerrainChargeEnabled?:true;readonly heroRoomEnabled?:true;readonly heroNatureEnabled?:true;readonly heroMoveIds:readonly number[];readonly heroLearning?:DungeonRedLearningQueue;readonly companionLearning?:DungeonRedCompanionMoves};
  readonly runId: string;
  readonly dungeonId: string;
  readonly seed: number;
  readonly floorNumber: number;
  readonly totalFloors: number;
  readonly turn: number;
  /** Strictly increasing, used to reject duplicate/stale client commands. */
  readonly revision: number;
  readonly belly: number;
  /** Fractional consumption, retained only in the independent rescue rules. */
  readonly bellyDebtTenths?: number;
  /** Accumulated numerator of passive HP recovery (denominator 200). */
  readonly recoveryCarry?: number;
  readonly status: DungeonStatus;
  readonly floor: DungeonFloor;
  readonly hero: DungeonHero;
  readonly companionProgress?:DungeonCompanionProgress;
  /** Server-owned pilot companion; null when no free starting tile is available. */
  readonly storyCompanionPosition?:DungeonPoint|null;
  readonly storyCompanionVitals?:DungeonCompanionVitals;
  readonly redHeroConditions?:RedStatusState & RedStatMultipliers & Omit<RedStatStages,"attackStage"|"specialAttackStage">;
  readonly redCompanionConditions?:RedStatusState & RedStatMultipliers & Omit<RedStatStages,"attackStage"|"specialAttackStage">;
  readonly redHeroOffense?:{readonly attackStage:number;readonly specialAttackStage:number};
  readonly redCompanionOffense?:{readonly attackStage:number;readonly specialAttackStage:number};
  readonly redWaterSportTurns?:number;
  readonly redWeatherClock?:{readonly version:1;readonly damageCounter:number;readonly timers:readonly number[]};
  readonly enemies: readonly DungeonEnemy[];
  readonly groundItems: readonly DungeonGroundItem[];
  readonly traps: readonly DungeonTrap[];
  readonly encounter?: DungeonEncounterState;
  /** Supplies earned and consumed entirely inside Mystery Dungeon. */
  readonly bag: readonly DungeonBagEntry[];
}
export type DungeonAction =
  | { readonly type: "scene-next"; readonly expectedRevision: number; readonly expectedStep: number }
  | { readonly type: "walk"; readonly dx: number; readonly dy: number; readonly expectedRevision: number }
  | { readonly type: "attack"; readonly dx: number; readonly dy: number; readonly expectedRevision: number }
  | { readonly type: "move"; readonly slot: number; readonly dx: number; readonly dy: number; readonly expectedRevision: number }
  | { readonly type: "use-item"; readonly kind: DungeonSupplyKind; readonly expectedRevision: number }
  | { readonly type: "wait"; readonly expectedRevision: number }
  | { readonly type: "stairs"; readonly expectedRevision: number };
export type DungeonEvent =
  | {readonly type:"speed-changed";readonly entityId:string;readonly moveId:number;readonly previous:number;readonly next:number}
  | {readonly type:"stat-multiplier-changed";readonly entityId:string;readonly moveId:number;readonly stat:RedMultiplierStat;readonly previousQ8:number;readonly nextQ8:number}
  | {readonly type:"move-heal";readonly entityId:string;readonly moveId:number;readonly amount:number}
  | {readonly type:"confused-action";readonly entityId:string;readonly dx:number;readonly dy:number}
  | {readonly type:"status-blocked";readonly entityId:string;readonly status:"freeze"|"charge";readonly moveId?:number}
  | {readonly type:"residual-damage";readonly entityId:string;readonly status:"burn"|"poison"|"bad-poison"|"constriction"|"leech-seed"|"wrap"|"hail"|"sandstorm";readonly amount:number}
  | {readonly type:"enemy-move";readonly entityId:string;readonly moveId:number;readonly slot:number;readonly targetIds:readonly string[]}
  | {readonly type:"companion-move";readonly moveId:number;readonly slot:number;readonly targetIds:readonly string[]}
  | {readonly type:"move-learning";readonly role:"hero"|"companion";readonly moveId:number;readonly outcome:"learned"|"pending"|"deferred"|"declined"|"replaced"}
  | {readonly type:"floor-effect";readonly effect:"water-sport";readonly turns:number}
  | {readonly type:"ally-boost";readonly entityId:string;readonly attackStage:number;readonly specialAttackStage:number}
  | {readonly type:"status-applied";readonly entityId:string;readonly status:"paralysis"|"sleep"|"burn"|"poison"|"bad-poison"|"freeze"|"confusion"|"flinch"|"constriction"|"immobilize"|"leech-seed"|"wrap"|"ingrain";readonly turns:number}
  | {readonly type:"status-ended";readonly entityId:string;readonly status:"paralysis"|"sleep"|"burn"|"poison"|"bad-poison"|"freeze"|"confusion"|"flinch"|"constriction"|"immobilize"|"leech-seed"|"wrap"|"ingrain"}
  | {readonly type:"move-missed";readonly entityId:string;readonly moveId:number;readonly check:1|2}
  | {readonly type:"stat-changed";readonly entityId:string;readonly moveId:number;readonly stat:RedStatStage;readonly previous:number;readonly next:number}
  | { readonly type: "walk" | "hit" | "enemy-hit" | "enemy-fainted" | "starved" | "companion-hit" | "enemy-hit-companion" | "companion-fainted"; readonly entityId: string; readonly amount?: number }
  | { readonly type: "floor-changed" | "cleared" | "fainted" | "level-up" | "rescued"; readonly value: number }
  | { readonly type: "item-picked" | "item-used" | "trap-triggered"; readonly entityId: string; readonly kind: DungeonSupplyKind | DungeonTrapKind; readonly amount?: number };
export type DungeonStepResult =
  | { readonly accepted: true; readonly run: DungeonRun; readonly events: readonly DungeonEvent[] }
  | { readonly accepted: false; readonly run: DungeonRun; readonly reason: "stale" | "finished" | "invalid" | "blocked" | "no-pp" | "no-item" | "not-needed" | "not-on-stairs" };
