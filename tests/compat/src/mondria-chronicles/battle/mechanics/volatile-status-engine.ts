import type {
  BattlePokemonMechanicsState,
  BattlePokemonState,
  BattleVolatileState,
} from "../battle-types.js";
import { clampStatStage } from "./stat-stage.js";
import { abilityBlocksDrowsy } from "./pokerogue-status-immunity-rules.js";
import { hasPokerogueIgnoresProtectFlag } from "./pokerogue-interaction-move-flags.js";

export interface VolatileRandom {
  readonly nextInt: (maxExclusive: number) => number;
  readonly nextDouble: () => number;
}

export interface VolatileActionResult {
  readonly canAct: boolean;
  readonly selfHit: boolean;
  readonly reason:
    | "flinch"
    | "confusion"
    | "confusion-self-hit"
    | null;
}

function abilityEquals(
  value: string | null | undefined,
  expected: string,
): boolean {
  return value?.toLowerCase() === expected.toLowerCase();
}

export function createEmptyVolatileState(): BattleVolatileState {
  return {
    confusionTurns: 0,
    flinchRounds: 0,
    healBlockRounds: 0,
    saltCured: false,
    protectChain: 0,
    protectedThisRound: false,
    protectionVariant: null,
    electrified: false, powdered: false, telekinesisTurns: 0, shedTailSubstituteHp: 0,
    endureThisRound: false,
    substituteHp: 0,
    trappedRounds: 0,
    trappedByPokemonId: null,
    trapResidualFraction: 0,
    trapName: null,
    tauntRounds: 0,
    perishCount: -1,
    leechSeededByParty: -1,
    ingrain: false,
    magnetRiseTurns: 0,
    stockpileLevels: 0,
    stockpileDefenseStages: 0,
    stockpileSpecialDefenseStages: 0,
    damageListenerArmed: false,
    damageTakenThisRound: 0,
    lastDamageWasSpecial: true,
    rechargeTurns: 0,
    rechargeMoveIndex: -1,
    lastMoveIndex: -1,
    lastMoveId: null,
    tormentActive: false,
    tormentMoveIndex: -1,
    encoreMoveIndex: -1,
    encoreTurns: 0,
    disableMoveIndex: -1,
    disableTurns: 0,
    imprisoned: false,
    focusEnergy: false,
    laserFocusTurns: 0,
    autotomizeUses: 0,
    noRetreat: false,
    noRetreatUsed: false,
    sharedStats: {},
    defenseCurl: false,
    minimized: false,
    aquaRing: false,
    yawnTurns: 0,
    roosting: false,
    chargePowerTurns: 0,
    typeOverride: null,
    typeOverrideSecondary: null,
    addedType: null,
    addedTypeSecondary: null,
    powerTrick: false,
    nightmare: false,
    miracleEye: false,
    attractedByPokemonId: null,
    bideTurns: 0,
    bideDamage: 0,
    destinyBond: false,
    grudge: false,
    turnsActive: 0,
    failedRunAwayThisRound: false,
    unburdenActivated: false,
    supremeOverlordFaintCount: 0,
    cudChewPendingBerries: [],
    furyCutterCount: 0,
    rampageTurns: 0,
    rampageMoveIndex: -1,
    rolloutTurns: 0,
    rolloutMoveIndex: -1,
    uproarTurns: 0,
    uproarMoveIndex: -1,
    rageActive: false,
    embargo: false,
    gastroAcid: false,
    flashFireCharged: false,
    magicCoat: false,
    lastResortInitialPp: null,
    mimicMoveName: null,
    meFirstMoveName: null,
    snatchActive: false,
    suckerPunchReady: false,
    upperHandReady: false,
    positiveStatEffectInstances: 0,
    positiveStatEffectInstancesByStat: {
      attack: 0,
      defense: 0,
      specialAttack: 0,
      specialDefense: 0,
      speed: 0,
      accuracy: 0,
      evasion: 0,
    },
    cursed: false,
    batonPassPending: false,
    switchHealMode: "none",
  };
}

export function ensureVolatileState(
  mechanics: BattlePokemonMechanicsState,
): BattleVolatileState {
  if (mechanics.volatile === undefined) {
    mechanics.volatile = createEmptyVolatileState();
  }
  return mechanics.volatile;
}

export function applyConfusion(
  pokemon: BattlePokemonState,
  random: VolatileRandom,
  activeAbility?: string | null,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return false;
  if (abilityEquals(
    activeAbility === undefined
      ? (mechanics.volatile?.gastroAcid === true ? null : mechanics.ability)
      : activeAbility,
    "Own Tempo",
  )) return false;

  const volatile = ensureVolatileState(mechanics);
  if (volatile.confusionTurns > 0) return false;

  volatile.confusionTurns = random.nextInt(4) + 2;
  return true;
}

export function applyFlinch(
  pokemon: BattlePokemonState,
  rounds = 1,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return false;
  // A suppressed Inner Focus no longer supplies Flinch immunity.
  if (mechanics.volatile?.gastroAcid !== true &&
      abilityEquals(mechanics.ability, "Inner Focus")) return false;

  const volatile = ensureVolatileState(mechanics);
  volatile.flinchRounds = Math.max(
    volatile.flinchRounds,
    Math.max(1, Math.trunc(rounds)),
  );
  return true;
}

export function applyHealBlock(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return false;

  const volatile = ensureVolatileState(mechanics);
  if (volatile.healBlockRounds > 0) return false;

  // Legacy HealBlockEffect starts at 5 and removes only when m_turns-- <= 0,
  // which yields the application round plus five full following rounds.
  volatile.healBlockRounds = 6;
  return true;
}

export function isHealBlocked(
  mechanics: BattlePokemonMechanicsState,
): boolean {
  return (mechanics.volatile?.healBlockRounds ?? 0) > 0;
}

export function isLegacyHealingMoveName(name: string): boolean {
  const normalized = name.toLowerCase().replace(/[^a-z]/g, "");
  return (
    normalized === "rest" ||
    normalized === "wish" ||
    normalized === "recover" ||
    normalized === "softboiled" ||
    normalized === "milkdrink" ||
    normalized === "moonlight" ||
    normalized === "morningsun" ||
    normalized === "synthesis"
  );
}

export function applyRecharge(
  pokemon: BattlePokemonState,
  moveIndex: number,
  turns: number,
): boolean {
  const mechanics = pokemon.mechanics;
  if (
    mechanics === undefined ||
    pokemon.fainted
  ) {
    return false;
  }

  const volatile = ensureVolatileState(
    mechanics,
  );

  const normalizedTurns = Math.max(
    0,
    Math.trunc(turns),
  );

  if (normalizedTurns <= 0) {
    return false;
  }

  // RechargeEffect(1) is applied during the move, then receives an immediate
  // end-of-round tick: 1 -> 0 but remains installed because Java removes it
  // only when the *pre-decrement* value is <= 0. Storing turns+1 reproduces
  // the same one full skipped turn with a primitive counter.
  volatile.rechargeTurns =
    normalizedTurns + 1;
  volatile.rechargeMoveIndex =
    moveIndex;
  return true;
}

export function isRecharging(
  mechanics: BattlePokemonMechanicsState,
): boolean {
  return (
    (mechanics.volatile?.rechargeTurns ?? 0) >
    0
  );
}

export function getRechargeMoveIndex(
  mechanics: BattlePokemonMechanicsState,
): number | null {
  const volatile = mechanics.volatile;
  if (
    volatile === undefined ||
    volatile.rechargeTurns <= 0 ||
    volatile.rechargeMoveIndex < 0
  ) {
    return null;
  }

  return volatile.rechargeMoveIndex;
}

export function getVolatileEvasionStageBonus(
  mechanics: BattlePokemonMechanicsState,
): number {
  return (
    (mechanics.volatile?.confusionTurns ?? 0) > 0 &&
    abilityEquals(mechanics.ability, "Tangled Feet")
  )
    ? 1
    : 0;
}

export function rollVolatileAction(
  pokemon: BattlePokemonState,
  random: VolatileRandom,
  /** Field-effective ability; null explicitly suppresses Steadfast. */
  activeAbility?: string | null,
): VolatileActionResult {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) {
    return {
      canAct: true,
      selfHit: false,
      reason: null,
    };
  }

  const volatile = ensureVolatileState(mechanics);

  volatile.turnsActive += 1;

  if (volatile.magicCoat) {
    volatile.magicCoat = false;
  }
  volatile.snatchActive = false;
  volatile.suckerPunchReady = false;
  volatile.upperHandReady = false;
  volatile.meFirstMoveName = null;

  if (volatile.flinchRounds > 0) {
    volatile.flinchRounds = 0;
    if (mechanics.volatile?.gastroAcid !== true &&
        abilityEquals(
          activeAbility === undefined ? mechanics.ability : activeAbility,
          "Steadfast",
        )) {
      mechanics.speedStage = clampStatStage(
        mechanics.speedStage + 1,
      );
    }

    return {
      canAct: false,
      selfHit: false,
      reason: "flinch",
    };
  }

  if (volatile.confusionTurns > 0) {
    volatile.confusionTurns -= 1;

    if (volatile.confusionTurns <= 0) {
      volatile.confusionTurns = 0;
      return {
        canAct: true,
        selfHit: false,
        reason: "confusion",
      };
    }

    // Legacy ConfuseEffect: <= 0.5 means the Pokemon continues normally.
    if (random.nextDouble() <= 0.5) {
      return {
        canAct: true,
        selfHit: false,
        reason: "confusion",
      };
    }

    return {
      canAct: false,
      selfHit: true,
      reason: "confusion-self-hit",
    };
  }

  return {
    canAct: true,
    selfHit: false,
    reason: null,
  };
}

export function isProtectFamilyMove(name: string): boolean {
  return (
    name === "Protect" ||
    name === "Detect" ||
    name === "Endure" ||
    name === "Spiky Shield" ||
    name === "Burning Bulwark" ||
    // Only these side guards extend upstream ProtectAttr history.
    name === "Wide Guard" || name === "Quick Guard"
  );
}

export function prepareProtectChainForMove(
  mechanics: BattlePokemonMechanicsState,
  moveName: string,
): void {
  const volatile = ensureVolatileState(mechanics);
  if (!isProtectFamilyMove(moveName)) {
    volatile.protectChain = 0;
  }
}

export interface ProtectAttemptResult {
  readonly success: boolean;
  readonly kind: "protect" | "endure";
}

export function attemptProtectFamily(
  mechanics: BattlePokemonMechanicsState,
  moveName: string,
  random: VolatileRandom,
): ProtectAttemptResult | null {
  if (!isProtectFamilyMove(moveName)) return null;
  if (["Wide Guard", "Quick Guard", "Crafty Shield", "Mat Block"].includes(moveName)) return null;

  const volatile = ensureVolatileState(mechanics);
  let success = true;

  if (volatile.protectChain > 0) {
    // ProtectAttr: consecutive successes use 1 / 3^timesUsed.
    success = random.nextDouble() < 1 / Math.pow(3, volatile.protectChain);
  }

  if (!success) {
    volatile.protectChain = 0;
    return {
      success: false,
      kind: moveName === "Endure" ? "endure" : "protect",
    };
  }

  volatile.protectChain += 1;
  if (moveName === "Endure") {
    volatile.endureThisRound = true;
  } else {
    volatile.protectedThisRound = true;
    volatile.protectionVariant = moveName === "Spiky Shield" ? "spiky" :
      moveName === "Burning Bulwark" ? "burning" : null;
  }

  return {
    success: true,
    kind: moveName === "Endure" ? "endure" : "protect",
  };
}

export function bypassesLegacyProtect(
  moveName: string,
  explicitBypass = false,
): boolean {
  if (explicitBypass) return true;

  return hasPokerogueIgnoresProtectFlag(moveName);
}

export function legacyProtectBlocksMove(
  target: BattlePokemonMechanicsState,
  moveName: string,
  attack: boolean,
  explicitBypass = false,
): boolean {
  if (target.volatile?.protectedThisRound !== true) return false;
  if (bypassesLegacyProtect(moveName, explicitBypass)) return false;

  return (
    attack ||
    moveName === "Roar" ||
    moveName === "Whirlwind"
  );
}

export function capDamageForEndure(
  target: BattlePokemonState,
  damage: number,
): number {
  if (
    target.mechanics?.volatile?.endureThisRound !== true
  ) {
    return damage;
  }

  if (target.hp <= 1) return 0;
  if (damage < target.hp) return damage;
  return target.hp - 1;
}

export function tickVolatileEndRound(
  mechanics: BattlePokemonMechanicsState,
): void {
  const volatile = mechanics.volatile;
  if (volatile === undefined) return;

  if (volatile.flinchRounds > 0) {
    volatile.flinchRounds -= 1;
  }

  if (volatile.healBlockRounds > 0) {
    volatile.healBlockRounds -= 1;
  }

  if (volatile.rechargeTurns > 0) {
    volatile.rechargeTurns -= 1;
    if (volatile.rechargeTurns === 0) {
      volatile.rechargeMoveIndex = -1;
    }
  }

  if (volatile.encoreTurns > 0) {
    volatile.encoreTurns -= 1;
    if (volatile.encoreTurns === 0) {
      volatile.encoreMoveIndex = -1;
    }
  }

  if (volatile.disableTurns > 0) {
    volatile.disableTurns -= 1;
    if (volatile.disableTurns === 0) {
      volatile.disableMoveIndex = -1;
    }
  }

  if ((volatile.laserFocusTurns ?? 0) > 0) {
    volatile.laserFocusTurns = (volatile.laserFocusTurns ?? 0) - 1;
  }

  if (volatile.chargePowerTurns > 0) {
    volatile.chargePowerTurns -= 1;
    if (volatile.chargePowerTurns === 0) {
      volatile.abilityChargePending = false;
    }
  }

  volatile.failedRunAwayThisRound = false;
  volatile.protectedThisRound = false;
  volatile.protectionVariant = null;
  // PokéRogue MagicCoatTag uses TURN_END expiry, even if the holder never
  // took another action. Do not depend on rollVolatileAction next turn.
  volatile.magicCoat = false;
  volatile.electrified = false;
  volatile.powdered = false;
  if ((volatile.telekinesisTurns ?? 0) > 0) volatile.telekinesisTurns = (volatile.telekinesisTurns ?? 0) - 1;
  volatile.endureThisRound = false;
  volatile.roosting = false;
  if (volatile.tauntRounds > 0) {
    volatile.tauntRounds -= 1;
  }
  // Perish Song has its own tick because reaching zero faints the Pokemon.
}

export function clearVolatileOnSwitch(
  mechanics: BattlePokemonMechanicsState,
): void {
  if (mechanics.volatile === undefined) return;
  mechanics.volatile.confusionTurns = 0;
  mechanics.volatile.flinchRounds = 0;
  mechanics.volatile.healBlockRounds = 0;
  mechanics.volatile.saltCured = false;
  mechanics.volatile.gulpMissilePrey = null;
  mechanics.volatile.protectChain = 0;
  mechanics.volatile.protectedThisRound = false;
  mechanics.volatile.protectionVariant = null;
  mechanics.volatile.electrified = false;
  mechanics.volatile.powdered = false;
  mechanics.volatile.telekinesisTurns = 0;
  mechanics.volatile.shedTailSubstituteHp = 0;
  mechanics.volatile.endureThisRound = false;
  mechanics.volatile.substituteHp = 0;
  mechanics.volatile.trappedRounds = 0;
  mechanics.volatile.trappedByPokemonId = null;
  mechanics.volatile.trapResidualFraction = 0;
  mechanics.volatile.trapName = null;
  mechanics.volatile.tauntRounds = 0;
  mechanics.volatile.perishCount = -1;
  mechanics.volatile.leechSeededByParty = -1;
  mechanics.volatile.ingrain = false;
  mechanics.volatile.magnetRiseTurns = 0;
  mechanics.volatile.stockpileLevels = 0;
  mechanics.volatile.stockpileDefenseStages = 0;
  mechanics.volatile.stockpileSpecialDefenseStages = 0;
  mechanics.volatile.damageListenerArmed = false;
  mechanics.volatile.damageTakenThisRound = 0;
  mechanics.volatile.lastDamageWasSpecial = true;
  mechanics.volatile.rechargeTurns = 0;
  mechanics.volatile.rechargeMoveIndex = -1;
  mechanics.volatile.lastMoveIndex = -1;
  mechanics.volatile.lastMoveId = null;
  mechanics.volatile.tormentActive = false;
  mechanics.volatile.tormentMoveIndex = -1;
  mechanics.volatile.encoreMoveIndex = -1;
  mechanics.volatile.encoreTurns = 0;
  mechanics.volatile.disableMoveIndex = -1;
  mechanics.volatile.disableTurns = 0;
  mechanics.volatile.imprisoned = false;
  mechanics.volatile.focusEnergy = false;
  mechanics.volatile.laserFocusTurns = 0;
  mechanics.volatile.autotomizeUses = 0;
  mechanics.volatile.noRetreat = false;
  mechanics.volatile.noRetreatUsed = false;
  mechanics.volatile.sharedStats = {};
  mechanics.volatile.defenseCurl = false;
  mechanics.volatile.minimized = false;
  mechanics.volatile.aquaRing = false;
  mechanics.volatile.yawnTurns = 0;
  mechanics.volatile.roosting = false;
  mechanics.volatile.chargePowerTurns = 0;
  mechanics.volatile.abilityChargePending = false;
  mechanics.volatile.typeOverride = null;
  mechanics.volatile.typeOverrideSecondary = null;
  mechanics.volatile.addedType = null;
  mechanics.volatile.addedTypeSecondary = null;
  mechanics.volatile.powerTrick = false;
  mechanics.volatile.nightmare = false;
  mechanics.volatile.miracleEye = false;
  mechanics.volatile.attractedByPokemonId = null;
  mechanics.volatile.bideTurns = 0;
  mechanics.volatile.bideDamage = 0;
  mechanics.volatile.destinyBond = false;
  mechanics.volatile.grudge = false;
  mechanics.volatile.turnsActive = 0;
  mechanics.volatile.failedRunAwayThisRound = false;
  delete mechanics.volatile.abilityEntryRound;
  mechanics.volatile.unburdenActivated = false;
  mechanics.volatile.supremeOverlordFaintCount = 0;
  mechanics.volatile.cudChewPendingBerries = [];
  mechanics.volatile.furyCutterCount = 0;
  mechanics.volatile.rampageTurns = 0;
  mechanics.volatile.rampageMoveIndex = -1;
  mechanics.volatile.rolloutTurns = 0;
  mechanics.volatile.rolloutMoveIndex = -1;
  mechanics.volatile.uproarTurns = 0;
  mechanics.volatile.uproarMoveIndex = -1;
  mechanics.volatile.rageActive = false;
  mechanics.volatile.embargo = false;
  mechanics.volatile.gastroAcid = false;
  mechanics.volatile.flashFireCharged = false;
  mechanics.volatile.magicCoat = false;
  mechanics.volatile.lastResortInitialPp = null;
  mechanics.volatile.mimicMoveName = null;
  mechanics.volatile.meFirstMoveName = null;
  mechanics.volatile.snatchActive = false;
  mechanics.volatile.suckerPunchReady = false;
  mechanics.volatile.upperHandReady = false;
  mechanics.volatile.positiveStatEffectInstances = 0;
  mechanics.volatile.positiveStatEffectInstancesByStat = {
    attack: 0,
    defense: 0,
    specialAttack: 0,
    specialDefense: 0,
    speed: 0,
    accuracy: 0,
    evasion: 0,
  };
  mechanics.volatile.cursed = false;
  mechanics.volatile.batonPassPending = false;
  mechanics.volatile.switchHealMode = "none";
}


export function applyFocusEnergy(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return false;

  const volatile =
    ensureVolatileState(
      mechanics,
    );

  if (volatile.focusEnergy) {
    return false;
  }

  // Historical AdvanceMechanics leaves Focus Energy's critical bonus as TODO.
  // Preserve the status marker without inventing modern critical behavior.
  volatile.focusEnergy = true;
  return true;
}

export function applyDefenseCurl(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return false;

  const volatile =
    ensureVolatileState(
      mechanics,
    );
  const changed =
    !volatile.defenseCurl;
  volatile.defenseCurl = true;
  return changed;
}

export function applyMinimize(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return false;

  const volatile =
    ensureVolatileState(
      mechanics,
    );
  const changed =
    !volatile.minimized;
  volatile.minimized = true;
  return changed;
}

export function applyAquaRing(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return false;

  const volatile =
    ensureVolatileState(
      mechanics,
    );

  if (volatile.aquaRing) {
    return false;
  }

  volatile.aquaRing = true;
  return true;
}

export function tickAquaRing(
  pokemon: BattlePokemonState,
): number {
  const mechanics = pokemon.mechanics;
  if (
    mechanics === undefined ||
    pokemon.fainted ||
    mechanics.volatile?.aquaRing !== true
  ) {
    return 0;
  }

  return Math.max(
    1,
    Math.trunc(
      pokemon.maxHp / 16,
    ),
  );
}

export function applyYawn(
  pokemon: BattlePokemonState,
  activeAbility?: string | null,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return false;
  // The pinned BattlerTagImmunityAbAttr also excludes Comatose from
  // Drowsy; do not wait for a delayed Sleep status before rejecting it.
  // Insomnia, Vital Spirit and Sweet Veil have the same tag protection.
  const ability = (activeAbility === undefined
    ? (mechanics.volatile?.gastroAcid === true ? null : mechanics.ability)
    : activeAbility)?.toLowerCase();
  if (abilityBlocksDrowsy(ability)) return false;

  const volatile =
    ensureVolatileState(
      mechanics,
    );

  if (volatile.yawnTurns > 0) {
    return false;
  }

  // Java starts m_turns at 1 and receives an end-of-round tick immediately.
  // A two-step primitive counter reproduces sleep on the following round.
  volatile.yawnTurns = 2;
  return true;
}

export function tickYawn(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  const volatile =
    mechanics?.volatile;

  if (
    volatile === undefined ||
    volatile.yawnTurns <= 0 ||
    pokemon.fainted
  ) {
    return false;
  }

  volatile.yawnTurns -= 1;
  return volatile.yawnTurns === 0;
}

export function applyRoost(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return false;

  const volatile =
    ensureVolatileState(
      mechanics,
    );
  volatile.roosting = true;
  return true;
}

export function isRoosting(
  mechanics: BattlePokemonMechanicsState,
): boolean {
  return mechanics.volatile?.roosting === true;
}

export function hasDefenseCurl(
  mechanics: BattlePokemonMechanicsState,
): boolean {
  return mechanics.volatile?.defenseCurl === true;
}

export function isMinimized(
  mechanics: BattlePokemonMechanicsState,
): boolean {
  return mechanics.volatile?.minimized === true;
}

export function applyChargePower(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return false;

  const volatile =
    ensureVolatileState(
      mechanics,
    );
  volatile.chargePowerTurns = 2;
  return true;
}

export function hasChargePower(
  mechanics: BattlePokemonMechanicsState,
): boolean {
  return (mechanics.volatile?.chargePowerTurns ?? 0) > 0;
}

export function setTypeOverride(
  mechanics: BattlePokemonMechanicsState,
  type: number,
): void {
  const volatile =
    ensureVolatileState(
      mechanics,
    );
  volatile.typeOverride =
    Math.trunc(type);
  volatile.typeOverrideSecondary = null;
  volatile.addedType = null;
  volatile.addedTypeSecondary = null;
}

export function getTypeOverride(
  mechanics: BattlePokemonMechanicsState,
): number | null {
  return mechanics.volatile?.typeOverride ?? null;
}

export function togglePowerTrick(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return false;

  const volatile =
    ensureVolatileState(
      mechanics,
    );
  volatile.powerTrick =
    !volatile.powerTrick;
  return volatile.powerTrick;
}

export function isPowerTrickActive(
  mechanics: BattlePokemonMechanicsState,
): boolean {
  return mechanics.volatile?.powerTrick === true;
}

export function applyNightmare(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (
    mechanics === undefined ||
    pokemon.fainted ||
    mechanics.status.kind !== "sleep"
  ) {
    return false;
  }

  const volatile =
    ensureVolatileState(
      mechanics,
    );

  if (volatile.nightmare) {
    return false;
  }

  volatile.nightmare = true;
  return true;
}

export function tickNightmare(
  pokemon: BattlePokemonState,
): number {
  const mechanics = pokemon.mechanics;
  const volatile = mechanics?.volatile;
  if (
    mechanics === undefined ||
    volatile === undefined ||
    !volatile.nightmare ||
    pokemon.fainted
  ) {
    return 0;
  }

  if (
    mechanics.status.kind !== "sleep"
  ) {
    volatile.nightmare = false;
    return 0;
  }

  return Math.max(
    1,
    Math.trunc(
      pokemon.maxHp / 4,
    ),
  );
}

export function applyMiracleEye(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) {
    return false;
  }

  const volatile =
    ensureVolatileState(
      mechanics,
    );
  volatile.miracleEye = true;
  return true;
}

export function hasMiracleEye(
  mechanics: BattlePokemonMechanicsState,
): boolean {
  return mechanics.volatile?.miracleEye === true;
}

export function applyAttract(
  source: BattlePokemonState,
  target: BattlePokemonState,
  /** Optional field-effective ability; null means suppressed. */
  targetAbility?: string | null,
): boolean {
  const sourceGender = source.gender ?? -1;
  const targetGender = target.gender ?? -1;
  const mechanics = target.mechanics;
  if (
    mechanics === undefined ||
    source.fainted || source.hp <= 0 || target.fainted || target.hp <= 0 ||
    (sourceGender !== 0 && sourceGender !== 1) ||
    (targetGender !== 0 && targetGender !== 1) ||
    sourceGender === targetGender ||
    (mechanics.volatile?.attractedByPokemonId ?? null) !== null ||
    abilityEquals(targetAbility === undefined
      ? (mechanics.volatile?.gastroAcid === true ? null : mechanics.ability)
      : targetAbility, "Oblivious")
  ) return false;
  ensureVolatileState(mechanics).attractedByPokemonId = source.id;
  return true;
}

export function releaseAttractFromSource(
  target: BattlePokemonState,
  sourcePokemonId: number,
): boolean {
  const volatile =
    target.mechanics?.volatile;
  if (
    volatile === undefined ||
    volatile.attractedByPokemonId !== sourcePokemonId
  ) {
    return false;
  }
  volatile.attractedByPokemonId = null;
  return true;
}

export function rollAttractImmobilized(
  pokemon: BattlePokemonState,
  random: VolatileRandom,
): boolean {
  return (
    (pokemon.mechanics?.volatile?.attractedByPokemonId ?? null) !== null &&
    random.nextDouble() < 0.5
  );
}

export function applyBide(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return false;
  const volatile = ensureVolatileState(mechanics);
  volatile.bideTurns = 2;
  volatile.bideDamage = 0;
  return true;
}

export function recordBideDamage(
  pokemon: BattlePokemonState,
  damage: number,
): void {
  const volatile = pokemon.mechanics?.volatile;
  if (
    volatile === undefined ||
    volatile.bideTurns <= 0 ||
    damage <= 0
  ) {
    return;
  }
  volatile.bideDamage += Math.trunc(damage);
}

export function tickBideAction(
  pokemon: BattlePokemonState,
): { readonly active: boolean; readonly releaseDamage: number } {
  const volatile = pokemon.mechanics?.volatile;
  if (
    volatile === undefined ||
    volatile.bideTurns <= 0
  ) {
    return { active: false, releaseDamage: 0 };
  }

  volatile.bideTurns -= 1;
  if (volatile.bideTurns > 0) {
    return { active: true, releaseDamage: 0 };
  }

  const releaseDamage =
    Math.max(0, volatile.bideDamage * 2);
  volatile.bideDamage = 0;
  return { active: true, releaseDamage };
}

export function applyDestinyBond(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return false;
  ensureVolatileState(mechanics).destinyBond = true;
  return true;
}

export function consumeDestinyBondTurn(
  pokemon: BattlePokemonState,
): void {
  const volatile = pokemon.mechanics?.volatile;
  if (volatile !== undefined) {
    volatile.destinyBond = false;
  }
}

export function applyGrudge(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return false;
  ensureVolatileState(mechanics).grudge = true;
  return true;
}

export function isTrapped(
  mechanics: BattlePokemonMechanicsState,
): boolean {
  const volatile = mechanics.volatile;
  if (volatile === undefined) return false;
  return volatile.trappedRounds !== 0 || volatile.noRetreat === true;
}

export function applyTrap(
  source: BattlePokemonState,
  target: BattlePokemonState,
  name: string,
  minRounds: number | null,
  maxRounds: number | null,
  residualFraction: number,
  random: VolatileRandom,
): boolean {
  const mechanics = target.mechanics;
  if (mechanics === undefined) return false;

  const volatile = ensureVolatileState(mechanics);
  const rounds =
    minRounds === null || maxRounds === null
      ? -1
      : minRounds + random.nextInt(maxRounds - minRounds + 1);

  volatile.trappedRounds = rounds;
  volatile.trappedByPokemonId = source.id;
  volatile.trapResidualFraction = residualFraction;
  volatile.trapName = name;
  return true;
}

export function clearTrap(
  mechanics: BattlePokemonMechanicsState,
): void {
  const volatile = mechanics.volatile;
  if (volatile === undefined) return;

  volatile.trappedRounds = 0;
  volatile.trappedByPokemonId = null;
  volatile.trapResidualFraction = 0;
  volatile.trapName = null;
}

export function releaseTrapFromSource(
  target: BattlePokemonState,
  sourcePokemonId: number,
): boolean {
  const mechanics = target.mechanics;
  if (mechanics === undefined) return false;

  const volatile = mechanics.volatile;
  if (
    volatile === undefined ||
    volatile.trappedByPokemonId !== sourcePokemonId
  ) {
    return false;
  }

  clearTrap(mechanics);
  return true;
}

export function tickTrapResidual(
  pokemon: BattlePokemonState,
): number {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined || pokemon.fainted) return 0;

  const volatile = mechanics.volatile;
  if (
    volatile === undefined ||
    volatile.trappedRounds === 0 ||
    volatile.trapResidualFraction <= 0
  ) {
    return 0;
  }

  const damage = Math.max(
    1,
    Math.trunc(
      pokemon.maxHp *
      volatile.trapResidualFraction,
    ),
  );

  if (volatile.trappedRounds > 0) {
    volatile.trappedRounds -= 1;
    if (volatile.trappedRounds === 0) {
      volatile.trappedByPokemonId = null;
      volatile.trapResidualFraction = 0;
      volatile.trapName = null;
    }
  }

  return damage;
}

export function createSubstitute(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined || pokemon.fainted) return false;

  const volatile = ensureVolatileState(mechanics);
  if (volatile.substituteHp > 0) return false;

  const cost = Math.trunc(pokemon.maxHp / 4);
  if (cost >= pokemon.hp) return false;

  pokemon.hp -= cost;
  volatile.substituteHp = cost;
  return true;
}

export interface SubstituteDamageResult {
  readonly hpDamage: number;
  readonly substituteDamage: number;
  readonly substituteBroken: boolean;
}

export function applyDamageThroughSubstitute(
  target: BattlePokemonState,
  damage: number,
  bypassesSubstitute = false,
): SubstituteDamageResult {
  const mechanics = target.mechanics;
  const volatile = mechanics?.volatile;
  const normalized = Math.max(0, Math.trunc(damage));

  if (
    bypassesSubstitute ||
    volatile === undefined ||
    volatile.substituteHp <= 0
  ) {
    return {
      hpDamage: normalized,
      substituteDamage: 0,
      substituteBroken: false,
    };
  }

  const before = volatile.substituteHp;
  volatile.substituteHp = Math.max(
    0,
    before - normalized,
  );

  return {
    hpDamage: 0,
    substituteDamage: Math.min(before, normalized),
    substituteBroken: volatile.substituteHp === 0,
  };
}

export function applyTaunt(
  pokemon: BattlePokemonState,
  random: VolatileRandom,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined ||
      (mechanics.volatile?.gastroAcid !== true &&
        abilityEquals(mechanics.ability, "Oblivious"))) return false;
  const volatile = ensureVolatileState(mechanics);
  volatile.tauntRounds = random.nextInt(3) + 3;
  return true;
}

export function isTaunted(
  mechanics: BattlePokemonMechanicsState,
): boolean {
  return (mechanics.volatile?.tauntRounds ?? 0) > 0;
}

export function applyPerishSong(
  pokemon: BattlePokemonState,
  /** Effective field ability; null means Soundproof is suppressed. */
  effectiveAbility?: string | null,
  /** MoveImmunityAbAttr explicitly excludes the actual sound-move user. */
  isPerishSongUser = false,
): boolean {
  const mechanics = pokemon.mechanics;
  if (
    mechanics === undefined ||
    (!isPerishSongUser && mechanics.volatile?.gastroAcid !== true &&
      abilityEquals(effectiveAbility === undefined ? mechanics.ability : effectiveAbility, "Soundproof"))
  ) {
    return false;
  }

  const volatile = ensureVolatileState(mechanics);
  if (volatile.perishCount >= 0) return false;
  volatile.perishCount = 3;
  return true;
}


export function tickPerishSong(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined || pokemon.fainted) return false;

  const volatile = mechanics.volatile;
  if (
    volatile === undefined ||
    volatile.perishCount < 0
  ) {
    return false;
  }

  if (volatile.perishCount === 0) {
    pokemon.hp = 0;
    pokemon.fainted = true;
    volatile.perishCount = -1;
    return true;
  }

  volatile.perishCount -= 1;
  return false;
}


export function applyLeechSeed(
  target: BattlePokemonState,
  sourceParty: 0 | 1,
  targetIsGrass: boolean,
): boolean {
  const mechanics = target.mechanics;
  if (mechanics === undefined || target.fainted) return false;
  if (targetIsGrass) return false;

  const volatile = ensureVolatileState(mechanics);
  if (volatile.leechSeededByParty !== -1) {
    return false;
  }

  volatile.leechSeededByParty = sourceParty;
  return true;
}

export function applyIngrain(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined || pokemon.fainted) return false;

  const volatile = ensureVolatileState(mechanics);
  if (volatile.ingrain) return false;
  volatile.ingrain = true;
  return true;
}

export function applyMagnetRise(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined || pokemon.fainted) return false;

  const volatile = ensureVolatileState(mechanics);
  if (volatile.magnetRiseTurns > 0) return false;
  volatile.magnetRiseTurns = 5;
  return true;
}

export function isMagnetRiseActive(
  mechanics: BattlePokemonMechanicsState,
): boolean {
  return (mechanics.volatile?.magnetRiseTurns ?? 0) > 0;
}

export interface PersistentVolatileTick {
  readonly ingrainHealing: number;
  readonly leechSeedDamage: number;
  readonly opponentParty: -1 | 0 | 1;
  readonly opponentHpDelta: number;
}

export function tickPersistentVolatile(
  pokemon: BattlePokemonState,
  opponent: BattlePokemonState | null,
  /** Null explicitly suppresses Magic Guard and Liquid Ooze on this field. */
  activeAbility?: string | null,
): PersistentVolatileTick {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined || pokemon.fainted) {
    return {
      ingrainHealing: 0,
      leechSeedDamage: 0,
      opponentParty: -1,
      opponentHpDelta: 0,
    };
  }

  const volatile = ensureVolatileState(mechanics);
  const resolvedAbility = activeAbility === undefined
    ? mechanics.volatile?.gastroAcid === true ? null : mechanics.ability
    : activeAbility;
  const ingrainHealing =
    volatile.ingrain
      ? Math.max(
          1,
          Math.trunc(pokemon.maxHp / 16),
        )
      : 0;

  let leechSeedDamage = 0;
  let opponentParty: -1 | 0 | 1 = -1;
  let opponentHpDelta = 0;

  if (
    volatile.leechSeededByParty !== -1 &&
    opponent !== null &&
    !opponent.fainted &&
    !abilityEquals(resolvedAbility, "Magic Guard")
  ) {
    const amount = Math.max(
      1,
      Math.trunc(pokemon.maxHp / 8),
    );

    leechSeedDamage = amount;
    opponentParty =
      volatile.leechSeededByParty;

    opponentHpDelta =
      abilityEquals(resolvedAbility, "Liquid Ooze")
        ? -amount
        : amount;
  }

  if (volatile.magnetRiseTurns > 0) {
    volatile.magnetRiseTurns -= 1;
  }

  return {
    ingrainHealing,
    leechSeedDamage,
    opponentParty,
    opponentHpDelta,
  };
}


export function armDamageListener(
  pokemon: BattlePokemonState,
): void {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return;

  const volatile = ensureVolatileState(
    mechanics,
  );

  volatile.damageListenerArmed = true;
  volatile.damageTakenThisRound = 0;
  volatile.lastDamageWasSpecial = true;
}

export function recordTurnDamage(
  pokemon: BattlePokemonState,
  damage: number,
  special: boolean,
): void {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) return;

  const volatile = ensureVolatileState(
    mechanics,
  );

  const normalized = Math.max(
    0,
    Math.trunc(damage),
  );

  if (normalized <= 0) return;

  volatile.damageTakenThisRound +=
    normalized;
  volatile.lastDamageWasSpecial =
    special;
}

export function readTurnDamage(
  pokemon: BattlePokemonState,
): {
  readonly armed: boolean;
  readonly damage: number;
  readonly special: boolean;
} {
  const volatile =
    pokemon.mechanics?.volatile;

  return {
    armed:
      volatile?.damageListenerArmed ??
      false,
    damage:
      volatile?.damageTakenThisRound ??
      0,
    special:
      volatile?.lastDamageWasSpecial ??
      true,
  };
}

export function clearDamageListener(
  pokemon: BattlePokemonState,
): void {
  const volatile =
    pokemon.mechanics?.volatile;

  if (volatile === undefined) return;

  volatile.damageListenerArmed = false;
  volatile.damageTakenThisRound = 0;
  volatile.lastDamageWasSpecial = true;
}
