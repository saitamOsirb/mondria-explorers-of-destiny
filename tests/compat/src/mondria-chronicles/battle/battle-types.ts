export type BattleKind = "wild" | "npc" | "pvp";

export type BattleEndReason =
  | "knockout"
  | "run"
  | "capture"
  | "draw"
  | "manual";

export type BattleMoveEffectTarget =
  | "source"
  | "target";

export type BattleMoveStat =
  | "attack"
  | "defense"
  | "specialAttack"
  | "specialDefense"
  | "speed"
  | "accuracy"
  | "evasion";

export type BattleMoveEffectDefinition =
  | {
      readonly kind: "major-status";
      readonly status: Exclude<BattleMajorStatusKind, "none">;
      readonly target: BattleMoveEffectTarget;
      readonly chance: number;
    }
  | {
      readonly kind: "stat-stage";
      readonly stat: BattleMoveStat;
      readonly stages: number;
      readonly target: BattleMoveEffectTarget;
      readonly chance: number;
    }
  | {
      readonly kind: "multi-stat-stage";
      /** Growth: effective sunshine doubles both stage increases. */
      readonly doubleStagesInSun?: boolean;
      readonly changes: readonly {
        readonly stat: BattleMoveStat;
        readonly stages: number;
      }[];
      readonly target: BattleMoveEffectTarget;
      readonly chance: number;
    }
  | {
      readonly kind: "confusion";
      readonly target: BattleMoveEffectTarget;
      readonly chance: number;
    }
  | {
      readonly kind: "flinch";
      readonly target: BattleMoveEffectTarget;
      readonly chance: number;
      readonly rounds?: number;
    }
  | {
      readonly kind: "trap";
      readonly target: "target";
      readonly chance: number;
      /** null means indefinite until source/target switch. */
      readonly minRounds: number | null;
      readonly maxRounds: number | null;
      readonly residualFraction: number;
      readonly name: string;
    };

export type BattleHitCountDefinition =
  | {
      readonly kind: "fixed";
      readonly hits: number;
    }
  | {
      readonly kind: "legacy-random-2-5";
    };

export type BattleFixedDamageDefinition =
  | {
      readonly kind: "level";
    }
  | {
      readonly kind: "constant";
      readonly amount: number;
    }
  | {
      readonly kind: "half-target-current-hp";
    }
  | {
      readonly kind: "endeavor";
    }
  | {
      readonly kind: "psywave";
    };

export type BattleDynamicPowerDefinition =
  | {
      readonly kind: "low-hp";
    }
  | {
      readonly kind: "high-hp";
    }
  | {
      readonly kind: "target-weight";
    }
  | {
      readonly kind: "gyro-ball";
    }
  | {
      readonly kind: "electro-ball";
    }
  | {
      readonly kind: "target-hp-threshold";
      readonly thresholdFraction: number;
      readonly multiplier: number;
    }
  | {
      readonly kind: "source-major-status";
      readonly multiplier: number;
    }
  | {
      readonly kind: "target-major-status";
      readonly status: Exclude<BattleMajorStatusKind, "none">;
      readonly multiplier: number;
      readonly blockedBySubstitute?: boolean;
    }
  | {
      /** Barb Barrage: either ordinary poison or badly poisoned doubles power. */
      readonly kind: "target-poisoned";
      readonly multiplier: number;
    }
  | {
      /** Hex: any major condition, or the Comatose ability, doubles power. */
      readonly kind: "target-afflicted";
      readonly multiplier: number;
    }
  | {
      /** Facade: burn/poison/toxic/paralysis only; not freeze or sleep. */
      readonly kind: "facade-status";
      readonly multiplier: number;
    }
  | {
      readonly kind: "damage-taken-this-round";
      readonly multiplier: number;
    }
  | {
      readonly kind: "magnitude";
    }
  | {
      readonly kind: "trump-card";
    };

export interface BattleMoveDefinition {
  readonly id: number;
  readonly name: string;
  /** Canonical move classifications, taking precedence over legacy name fallback. */
  readonly tags?: readonly ("punch" | "bite" | "pulse" | "slice" | "sound" | "contact")[];
  readonly priority: number;
  readonly power?: number;
  readonly accuracy?: number;
  /** PerfectAccuracyMove-style accuracy that bypasses normal accuracy/evasion rolls. */
  readonly alwaysHits?: boolean;
  /** PokemonMove.isAttack()/StatusMove targeting semantics. */
  readonly attack?: boolean;
  /** PokemonMove.isDamaging(); distinct from attack for target status moves. */
  readonly damaging?: boolean;
  readonly typeId?: number;
  /** JewelMechanics move category. Falls back to legacy type category when absent. */
  readonly special?: boolean;
  readonly highCriticalHitRate?: boolean;
  /** Opt-in critical odds/damage from FireRed; absence preserves modern rules. */
  readonly criticalHitProfile?: "fire-red";
  /** Opt-in Gen III paralysis type immunity and Speed from Silph Co. */
  readonly statusRulesProfile?: "fire-red";
  readonly canCriticalHit?: boolean;
  /** Explicit metadata for positive PercentEffect-style recovery moves. */
  readonly healing?: boolean;
  /** Legacy exceptions such as Feint/Shadow Force that bypass Protect. */
  readonly bypassesProtect?: boolean;
  /** Move/effects are allowed to hit through Substitute. */
  readonly bypassesSubstitute?: boolean;
  /** Declarative legacy secondary/primary effects. */
  readonly effects?: readonly BattleMoveEffectDefinition[];
  /** Multi-hit behavior resolved after the single accuracy gate. */
  readonly hitCount?: BattleHitCountDefinition;
  /** Fixed-damage behavior such as Seismic Toss / Dragon Rage. */
  readonly fixedDamage?: BattleFixedDamageDefinition;
  /** Recoil as a fraction of damage dealt. */
  readonly recoilFraction?: number;
  /** Healing as a fraction of damage dealt. */
  readonly drainFraction?: number;
  /** Direct recovery as a fraction of max HP. */
  readonly healFraction?: number;
  /** Power calculated from current battle state. */
  readonly dynamicPower?: BattleDynamicPowerDefinition;
  /** Cure this target major status before damage when no Substitute is active. */
  readonly cureTargetStatus?: Exclude<BattleMajorStatusKind, "none">;
  /** Cap direct HP damage so the target remains at one HP. */
  readonly leaveTargetAtOneHp?: boolean;
  /** Post-accuracy random resolution that can transform power or produce another outcome. */
  readonly randomOutcome?: "present";
  /** Legacy OneHitKillMove semantics. */
  readonly oneHitKnockout?: boolean;
  /** User faints after resolution unless Damp prevents the move. */
  readonly selfDestruct?: boolean;
  /** Explosion/Selfdestruct halve the target's physical defence for damage. */
  readonly halveTargetDefense?: boolean;
  /** Legacy CounterMove response category. */
  readonly counterMode?: "physical" | "special" | "both";
  /** Schedule precomputed damage against the target party after N field ticks. */
  readonly delayedDamageTurns?: number;
  /** Number of full turns the user must spend recharging after a successful hit. */
  readonly rechargeTurns?: number;
}

export type BattleMajorStatusKind =
  | "none"
  | "burn"
  | "paralysis"
  | "poison"
  | "toxic"
  | "sleep"
  | "freeze";

export type BattleInvulnerabilityState =
  | "fly"
  | "dig"
  | "dive"
  | "bounce"
  | "shadow-force";

export interface BattleChargeState {
  readonly moveIndex: number;
  readonly moveName: string;
  turnsRemaining: number;
  readonly releasePower: number;
  readonly releaseAccuracy: number;
  readonly releaseTypeId: number;
  readonly releaseSpecial: boolean;
  readonly releaseHighCriticalHitRate: boolean;
  readonly invulnerability: BattleInvulnerabilityState | null;
}

export interface BattleVolatileState {
  confusionTurns: number;
  flinchRounds: number;
  healBlockRounds: number;
  /** SaltCuredTag; removed on switch, independent of trapping. */
  saltCured?: boolean;
  protectChain: number;
  protectedThisRound: boolean;
  endureThisRound: boolean;
  substituteHp: number;
  trappedRounds: number;
  trappedByPokemonId: number | null;
  trapResidualFraction: number;
  trapName: string | null;
  tauntRounds: number;
  perishCount: number;
  leechSeededByParty: -1 | 0 | 1;
  ingrain: boolean;
  magnetRiseTurns: number;
  /** MoveList.StockpileEffect level counter (0..3). */
  stockpileLevels: number;
  /** Defence stages contributed specifically by Stockpile. */
  stockpileDefenseStages: number;
  /** Sp. Defence stages contributed specifically by Stockpile. */
  stockpileSpecialDefenseStages: number;
  damageListenerArmed: boolean;
  damageTakenThisRound: number;
  lastDamageWasSpecial: boolean;
  /** Legacy RechargeEffect lifecycle counter; >0 means switching/action choice is locked. */
  rechargeTurns: number;
  /** Original move slot retained only to drive the server-forced recharge turn. */
  rechargeMoveIndex: number;
  /** Last intrinsic move selected since this Pokemon switched in. */
  lastMoveIndex: number;
  /** Identity of the actual selected move, independent of mutable slot content. */
  lastMoveId?: number | null;
  /** Torment persists until switch and prevents repeating this stored move. */
  tormentActive: boolean;
  tormentMoveIndex: number;
  /** Encore forces selection of one move while its round counter remains active. */
  encoreMoveIndex: number;
  encoreTurns: number;
  /** Disable vetoes one move while its round counter remains active. */
  disableMoveIndex: number;
  disableTurns: number;
  /** Historical Imprison status installed on the affected Pokemon until switch. */
  imprisoned: boolean;
  /** Focus Energy exists as a switch-cleared marker; legacy crit code never consumes it. */
  focusEnergy: boolean;
  /** Defense Curl doubles Rollout until switch. */
  defenseCurl: boolean;
  /** Minimize doubles incoming Stomp/Extrasensory until switch. */
  minimized: boolean;
  /** Aqua Ring restores 1/16 max HP on each residual tick until switch. */
  aquaRing: boolean;
  /** Yawn countdown: 2 on application, sleep when the counter reaches zero. */
  yawnTurns: number;
  /** Roost removes Flying typing for the remainder of the current round. */
  roosting: boolean;
  /** Charge doubles Electric move power while positive; application round ticks immediately. */
  chargePowerTurns: number;
  /** Ability-granted Charge is single-use, unlike the legacy Charge move. */
  abilityChargePending?: boolean;
  /** Combat-only Gulp Missile prey tag; no persistent species mutation. */
  gulpMissilePrey?: "arrokuda" | "pikachu" | null;
  /** AddTypeAttr (Trick-or-Treat/Forest's Curse), cleared on switch. */
  addedType?: number | null;
  /** A second additive type can coexist (Trick-or-Treat plus Forest's Curse). */
  addedTypeSecondary?: number | null;
  /** Reflect Type retains a second effective type while converted. */
  typeOverrideSecondary?: number | null;
  /** Historical Camouflage/Conversion family single-type override, cleared on switch. */
  typeOverride: number | null;
  /** Power Trick swaps effective raw Attack/Defense until switch. */
  powerTrick: boolean;
  /** Nightmare deals 1/4 max HP while the target remains asleep. */
  nightmare: boolean;
  /** Miracle Eye removes Psychic immunity from Dark and clears evasion boosts. */
  miracleEye: boolean;
  /** Pokemon id responsible for Attract; null when not infatuated. */
  attractedByPokemonId: number | null;
  /** Bide action countdown and accumulated direct HP damage. */
  bideTurns: number;
  bideDamage: number;
  /** Destiny Bond survives until the user's next selected turn. */
  destinyBond: boolean;
  /** Grudge listens until switch or battle end. */
  grudge: boolean;
  /** Number of completed active rounds since the most recent switch-in. */
  turnsActive: number;
  /** An unsuccessful wild escape disables Speed Boost for this round only. */
  failedRunAwayThisRound?: boolean;
  /** Round of ability entry, including the initial deployment (independent of Stakeout). */
  abilityEntryRound?: number;
  /** Authoritative round of this Pokémon\'s latest confirmed switch-in. */
  lastSwitchInRound?: number;
  /** Supreme Overlord fainted-party snapshot on entry (0..5). */
  supremeOverlordFaintCount?: number;
  /** Unburden doubles effective Speed only after a real held-item loss. */
  unburdenActivated?: boolean;
  /** Cud Chew: confirmed berries actually eaten, with their turn of consumption. */
  cudChewPendingBerries?: Array<{ readonly item: string; readonly eatenRound: number }>;
  /** Consecutive Fury Cutter successes; reset by another move, miss or switch. */
  furyCutterCount: number;
  /** Forced Rampage move lifecycle. */
  rampageTurns: number;
  rampageMoveIndex: number;
  /** Forced Rollout/Ice Ball lifecycle. */
  rolloutTurns: number;
  rolloutMoveIndex: number;
  /** Forced Uproar lifecycle. */
  uproarTurns: number;
  uproarMoveIndex: number;
  /** Rage listener remains active until the user's next selected action. */
  rageActive: boolean;
  /** Embargo suppresses held-item behavior until switch. */
  embargo: boolean;
  /** Gastro Acid suppresses the intrinsic ability until switch. */
  gastroAcid: boolean;
  /** Flash Fire boosts subsequent Fire attacks until switching out. */
  flashFireCharged?: boolean;
  /** Magic Coat redirects the next eligible hostile status move this round. */
  magicCoat: boolean;
  /** Initial PP snapshot used by Last Resort. */
  lastResortInitialPp: [number, number, number, number] | null;
  /** Mimic transforms future Mimic selections into this remembered move. */
  mimicMoveName: string | null;
  /** Me First stores the opponent move selected at turn start. */
  meFirstMoveName: string | null;
  /** Snatch intercepts one eligible self-status move this round. */
  snatchActive: boolean;
  /** Sucker Punch readiness is derived from the opponent's queued action. */
  suckerPunchReady: boolean;
  /** Upper Hand succeeds only against a queued priority attack that has yet to act. */
  upperHandReady: boolean;
  /** Positive StatChangeEffect instances per stat, needed by Punishment and stat swaps. */
  positiveStatEffectInstances: number;
  positiveStatEffectInstancesByStat: {
    attack: number;
    defense: number;
    specialAttack: number;
    specialDefense: number;
    speed: number;
    accuracy: number;
    evasion: number;
  };
  /** Guard Split / Power Split / Speed Swap temporary raw combat values. */
  sharedStats?: Partial<Record<"attack" | "defense" | "specialAttack" | "specialDefense" | "speed", number>>;
  /** Autotomize reduces effective battle weight by 100 kg per successful use. */
  autotomizeUses?: number;
  /** Laser Focus grants guaranteed critical hits during its next action window. */
  laserFocusTurns?: number;
  /** No Retreat prohibits voluntary switching until the user leaves battle. */
  noRetreat?: boolean;
  /** One-round targeted electrification and Powder trigger. */
  electrified?: boolean;
  powdered?: boolean;
  /** Telekinesis grants temporary floating and accuracy bypass. */
  telekinesisTurns?: number;
  /** Individual Protect-family retaliation marker. */
  protectionVariant?: "spiky" | "burning" | null;
  /** Shed Tail preserves a substitute for the selected replacement. */
  shedTailSubstituteHp?: number;
  /** No Retreat is usable only once even if a previous trap prevented its tag. */
  noRetreatUsed?: boolean;
  /** Ghost Curse residual survives independently of trapping. */
  cursed: boolean;
  /** Baton Pass preserves passable battle state into the requested switch. */
  batonPassPending: boolean;
  /** Healing Wish / Lunar Dance effect applied to the requested replacement. */
  switchHealMode: "none" | "healing-wish" | "lunar-dance";
}

export interface BattleSideFieldState {
  spikesLayers: number;
  toxicSpikesLayers: number;
  stealthRock: boolean;
  /** Source-pinned Sticky Web, one layer per side. Optional for old fixtures. */
  stickyWeb?: boolean;
  mistTurns: number;
  reflectTurns: number;
  lightScreenTurns: number;
  safeguardTurns: number;
  luckyChantTurns: number;
  /** Aurora Veil reduces incoming damage, conditional on snow/hail on setup. */
  auroraVeilTurns?: number;
  /** One-turn side shields (cleared by field tick). */
  wideGuard?: boolean;
  quickGuard?: boolean;
  craftyShield?: boolean;
  matBlock?: boolean;
  /** Tailwind doubles this side's Speed while positive. */
  tailwindTurns: number;
}

export interface BattleDelayedHealEvent {
  targetParty: 0 | 1;
  turnsRemaining: number;
  fraction: number;
  moveName: string;
}

export interface BattleDelayedDamageEvent {
  targetParty: 0 | 1;
  turnsRemaining: number;
  damage: number;
  moveName: string;
}

export interface BattleFieldMechanicsState {
  readonly sides: readonly [
    BattleSideFieldState,
    BattleSideFieldState,
  ];
  trickRoomTurns: number;
  /** Mondria singles adaptation: effective raw defensive stats swap for five field ticks. */
  wonderRoomTurns?: number;
  /** Mondria adapter: held items are retained but their effects are suppressed. */
  magicRoomTurns?: number;
  delayedDamage: BattleDelayedDamageEvent[];
  delayedHealing: BattleDelayedHealEvent[];
  /** Weather created by a move; ability-provided weather may still come from hooks. */
  weather: "normal" | "rain" | "sun" | "hail" | "snow" | "sandstorm";
  weatherTurns: number;
  /** Weather modes with no ordinary turn count; source departure ends them. */
  extremeWeather?: "heavy-rain" | "harsh-sun" | "strong-winds";
  extremeWeatherSourcePokemonId?: number | null;
  /** Only one terrain is active at a time; legacy fixtures can omit fields. */
  terrain?: "none" | "electric" | "grassy" | "misty" | "psychic";
  terrainTurns?: number;
  /** Ion Deluge lasts until the end of the current round. */
  ionDeluge?: boolean;
  /** Fairy Lock prevents voluntary switching on its next active round. */
  fairyLockTurns?: number;
  /** Gravity applies to both sides. */
  gravityTurns: number;
  /** Historical Mud/Water Sport global type cuts. */
  mudSportTurns: number;
  waterSportTurns: number;
  mudSportSourcePokemonId: number | null;
  waterSportSourcePokemonId: number | null;
}

export interface BattlePokemonMechanicsState {
  readonly level: number;
  readonly attack: number;
  readonly defense: number;
  /** Historical species/base stats needed by Beat Up; raw battle stats remain the fallback. */
  readonly baseAttack?: number;
  readonly baseDefense?: number;
  readonly specialAttack: number;
  readonly specialDefense: number;
  types: readonly number[];
  /** Species mass used by Low Kick / Grass Knot. */
  weightKg?: number;
  /** Historical IV order: HP, Attack, Defense, Speed, SpAttack, SpDefense. */
  readonly ivs?: readonly [number, number, number, number, number, number];
  /** Stat lowered by the Pokemon's nature; used by flavor berries. */
  readonly natureLoweredStat?:
    | "attack"
    | "defense"
    | "specialAttack"
    | "specialDefense"
    | "speed"
    | null;
  attackStage: number;
  defenseStage: number;
  specialAttackStage: number;
  specialDefenseStage: number;
  speedStage: number;
  accuracyStage: number;
  evasionStage: number;
  ability: string | null;
  /** Original ability is needed for legacy Forecast parity after temporary ability changes. */
  originalAbility?: string | null;
  item: string | null;
  /** Last genuinely eaten eligible berry in this battle; not persistent inventory. */
  lastEatenBattleBerry?: string | null;
  /** Volatile two-turn/charge move state. */
  charge?: BattleChargeState | null;
  /** Short-lived combat state such as confusion, flinch and Protect. */
  volatile?: BattleVolatileState;
  criticalStage: number;
  criticalImmune: boolean;
  lockedOn: boolean;
  readonly status: {
    kind: BattleMajorStatusKind;
    sleepTurns: number;
    toxicTurns: number;
  };
}

export interface BattleMoveSlot {
  readonly definition: BattleMoveDefinition;
  pp: number;
  readonly maxPp: number;
}

export interface BattleTransformationSnapshot {
  readonly species: string;
  readonly gender?: number;
  readonly speed: number;
  readonly types: readonly number[];
  readonly weightKg?: number;
  readonly ability: string | null;
  readonly originalAbility?: string | null;
  /** PP remaining after paying for Transform; never replay an unpaid use. */
  readonly moves: [BattleMoveSlot | null, BattleMoveSlot | null, BattleMoveSlot | null, BattleMoveSlot | null];
}

export interface BattlePokemonState {
  readonly id: number;
  species: string;
  /** Historical Pokemon gender: 0/1, with negative values representing genderless. */
  gender?: number;
  /** Combat-local reversible Transform snapshot, never persistent inventory. */
  transformation?: BattleTransformationSnapshot | null;
  hp: number;
  readonly maxHp: number;
  speed: number;
  fainted: boolean;
  readonly mechanics?: BattlePokemonMechanicsState;
  readonly moves: [
    BattleMoveSlot | null,
    BattleMoveSlot | null,
    BattleMoveSlot | null,
    BattleMoveSlot | null,
  ];
}

export interface BattlePartyState {
  readonly pokemon: [
    BattlePokemonState | null,
    BattlePokemonState | null,
    BattlePokemonState | null,
    BattlePokemonState | null,
    BattlePokemonState | null,
    BattlePokemonState | null,
  ];
  activeIndex: number;
}

export type BattleAction =
  | {
      readonly kind: "move";
      readonly moveIndex: number;
    }
  | {
      readonly kind: "switch";
      readonly pokemonIndex: number;
    }
  | {
      readonly kind: "item";
      readonly itemId: number;
      readonly targetPokemonIndex?: number;
    }
  | {
      readonly kind: "pass";
    };

export interface BattleState {
  readonly id: number;
  /** Optional explicit environment from encounter context. */
  biome?: string | null;
  readonly kind: BattleKind;
  readonly parties: readonly [
    BattlePartyState,
    BattlePartyState,
  ];
  readonly queued: [
    BattleAction | null,
    BattleAction | null,
  ];
  readonly waitingReplacement: [
    boolean,
    boolean,
  ];
  finished: boolean;
  /** Internal Teleport escape request; BattleEngine alone finalizes the result. */
  requestedEscapeByMove?: 0 | 1 | null;
  /** Ability-triggered healthy replacement, consumed after the damaging action. */
  requestedAbilitySwitch?: 0 | 1 | null;
  winner: -1 | 0 | 1 | null;
  /** Explicit terminal cause; absent on legacy fixtures until the battle ends. */
  endReason?: BattleEndReason | null;
  round: number;
  /** Optional field mechanics preserve compatibility with existing fixtures. */
  field?: BattleFieldMechanicsState;
}

export type BattleRejectReason =
  | "finished"
  | "invalid-party"
  | "already-queued"
  | "invalid-move"
  | "invalid-item"
  | "no-pp"
  | "invalid-switch"
  | "replacement-required";

export interface BattleQueueResult {
  readonly accepted: boolean;
  readonly reason: BattleRejectReason | null;
  readonly roundResolved: boolean;
}

export function getActivePokemon(
  state: BattleState,
  partyIndex: 0 | 1,
): BattlePokemonState {
  const party = state.parties[partyIndex];
  const pokemon = party.pokemon[party.activeIndex];
  if (pokemon === undefined || pokemon === null) {
    throw new Error(
      `Battle ${state.id} has no active Pokemon for party ${partyIndex}`,
    );
  }
  return pokemon;
}

export function getAliveCount(
  party: BattlePartyState,
): number {
  let alive = 0;
  for (let index = 0; index < party.pokemon.length; index += 1) {
    const pokemon = party.pokemon[index];
    if (pokemon !== undefined && pokemon !== null && !pokemon.fainted && pokemon.hp > 0) {
      alive += 1;
    }
  }
  return alive;
}

export function hasUsableMove(
  pokemon: BattlePokemonState,
): boolean {
  for (let index = 0; index < pokemon.moves.length; index += 1) {
    const slot = pokemon.moves[index];
    if (slot !== undefined && slot !== null && slot.pp > 0) return true;
  }
  return false;
}

export function applyBattleDamage(
  pokemon: BattlePokemonState,
  damage: number,
): boolean {
  if (!Number.isFinite(damage) || damage < 0) {
    throw new RangeError(`Invalid battle damage: ${damage}`);
  }

  if (pokemon.fainted) return false;

  pokemon.hp = Math.max(0, pokemon.hp - Math.trunc(damage));
  if (pokemon.hp === 0) {
    pokemon.fainted = true;
    return true;
  }
  return false;
}

export function healBattlePokemon(
  pokemon: BattlePokemonState,
  amount: number,
): void {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new RangeError(`Invalid battle healing: ${amount}`);
  }

  if (pokemon.fainted) return;
  pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + Math.trunc(amount));
}
