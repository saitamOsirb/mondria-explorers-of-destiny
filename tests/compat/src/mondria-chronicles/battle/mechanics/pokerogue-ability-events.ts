import type {
  BattleMajorStatusKind,
  BattlePokemonState,
  BattleSideFieldState,
  BattleState,
} from "../battle-types.js";
import {
  applyMajorStatus,
} from "./status-engine.js";
import {
  applyAdditionalSwitchInAbilities,
  type ConfirmedEntryAbilityEffects,
} from "./pokerogue-entry-abilities.js";
import {
  applyStatChange,
} from "./stat-effect-engine.js";
import { applyEntryTerrainAbility, type EntryTerrainChange } from "./pokerogue-terrain-entry-abilities.js";
import { clearFieldOnTeraformZeroEntry, type TeraformZeroClearedField } from "./pokerogue-teraform-zero.js";
import { entryThreatWarning, type EntryThreatWarning } from "./pokerogue-entry-threat-warnings.js";
import { setExtremeWeatherOnEntry, type ExtremeWeather } from "./pokerogue-extreme-weather-abilities.js";
import { switchInAbilityAnnouncement } from "./pokerogue-field-ability-announcements.js";
import { applyMajorStatusEntryCure, type ConfirmedEntryCure } from "./pokerogue-entry-status-cures.js";
import {
  getStatStageMultiplier,
} from "./stat-stage.js";
import {
  applyAttract,
  ensureVolatileState,
  getTypeOverride,
  setTypeOverride,
} from "./volatile-status-engine.js";
import {
  PokemonTypeId,
} from "./type-system.js";

export interface AbilityEventRandom {
  nextInt(maxExclusive: number): number;
  nextDouble(): number;
}

export interface SwitchOutAbilityResult {
  readonly healed: number;
  readonly curedStatus: boolean;
}

export interface SwitchInAbilityResult {
  readonly tracedAbility: string | null;
  readonly curedMajorStatusOnEntry?: ConfirmedEntryCure | null;
  /** True PostSummonRemoveBattlerTagAbAttr outcome, never inferred from an equipped ability alone. */
  readonly cleansedOnEntry?: { readonly ability: "Own Tempo" | "Oblivious"; readonly condition: string } | null;
  /** Only actual pinned PostSummonMessageAbAttr abilities. */
  readonly entryAnnouncement?: string | null;
  readonly weatherActivated: "rain" | "sun" | "hail" | "snow" | "sandstorm" | null;
  readonly weatherAbility: string | null;
  /** Distinct genuine weather transition; never reuse ordinary Rain/Sun art. */
  readonly extremeWeatherActivated?: ExtremeWeather | null;
  readonly terrainActivated: EntryTerrainChange | null;
  readonly fieldClearedOnEntry?: TeraformZeroClearedField | null;
  /** Server-resolved entry warning; never an unconditional ability banner. */
  readonly threatWarning?: EntryThreatWarning | null;
  /** Deprecated: upstream Frisk reveals the enemy ability, not an item. */
  readonly friskedItem: string | null;
  /** Pinned FriskAbAttr: opposing Pokemon.getAbility().name. */
  readonly friskedAbility?: string | null;
  readonly intimidatedStages: number;
  readonly guardDogBoosted: boolean;
  /** An opposing ability actually prevented Intimidate's stat drop. */
  readonly blockedByAbility: string | null;
  /** An opposing ability was successfully triggered by an actual stat drop. */
  readonly opponentReactiveAbility: "Defiant" | "Competitive" | "Rattled" | null;
  readonly opponentReactiveDetail: string | null;
  readonly downloadStat: "attack" | "specialAttack" | null;
  /** Outcome-confirmed PokéRogue entry boosts/drops and real screen removal. */
  readonly extraEntry: ConfirmedEntryAbilityEffects;
}

export interface DamageReactiveAbilityInput {
  readonly state?: BattleState;
  readonly attacker: BattlePokemonState;
  readonly defender: BattlePokemonState;
  readonly directHpDamage: number;
  readonly moveIndex: number;
  readonly moveType: PokemonTypeId;
  readonly moveSpecial: boolean;
  readonly moveTags: readonly string[] | undefined;
  /** Actual effective defender types at attack start (weather/forms included). */
  readonly defenderEffectiveTypes?: readonly PokemonTypeId[];
  /** Color Change queues only after the last actual multi-hit strike. */
  readonly finalHit?: boolean;
  /** PokéRogue disables Color Change on eligible Sheer Force attacks. */
  readonly suppressedBySheerForce?: boolean;
  /** Needed for Mist's authoritative stat-drop prevention. */
  readonly attackerSide?: BattleSideFieldState;
  readonly random: AbilityEventRandom;
}

export interface DamageReactiveAbilityResult {
  readonly statusApplied: BattleMajorStatusKind | null;
  /** Actual Cute Charm tag change after a successful contact roll. */
  readonly infatuationApplied: boolean;
  readonly cursedBody: boolean;
  readonly weakArmor: boolean;
  readonly justified: boolean;
  readonly rattled: boolean;
  /** Defender's Gooey/Tangling Hair: true only after actual attacker speed loss. */
  readonly contactSpeedDrop: number;
  /** Attacker's Poison Touch successfully poisoned its live target. */
  readonly poisonTouchApplied: boolean;
  /** A confirmed post-defend contact ability replacement or swap. */
  readonly contactAbilityChange: {
    readonly ability: "Mummy" | "Lingering Aroma" | "Wandering Spirit";
    readonly effect: "transfer" | "swap";
    readonly detail: string;
  } | null;
  /** Defiant/Competitive resulting from an effective contact speed drop. */
  readonly attackerCounterBoostDetail: string | null;
  /** Measured defender stat increase from Stamina/Water Compaction/etc. */
  readonly defenderBoost: {
    readonly stat: "defense" | "speed" | "attack";
    readonly delta: number;
  } | null;
  /** Cotton Down affects the attacker even if the move is not contact. */
  readonly cottonDownSpeedDrop: number;
  /** Confirmed, newly changed type from Color Change. */
  readonly colorChangeType: PokemonTypeId | null;
  /** Perish Body newly placed a countdown on the live attacker. */
  readonly perishBodyTriggered: boolean;
}

function abilityEquals(
  value: string | null | undefined,
  expected: string,
): boolean {
  return value?.toLowerCase() === expected.toLowerCase();
}

function statusView(pokemon: BattlePokemonState) {
  const mechanics = pokemon.mechanics;
  return {
    maxHp: pokemon.maxHp,
    types: mechanics?.types ?? [],
    ability: resolveActiveBattleAbility(pokemon),
    uproarActive:
      (mechanics?.volatile?.uproarMoveIndex ?? -1) >= 0,
  };
}

/** Source-checked AbBuilder.uncopiable() roster at
 * PokéRogue b2c7c4d771d29efbf1f4f907db266946ca7fbc16.
 * Wonder Guard is deliberately omitted: PostSummonCopyAbilityAbAttr
 * explicitly permits copying Wonder Guard despite its uncopiable flag.
 * Use canonical normalized labels (including form names with parentheses).
 */
const TRACE_UNCOPIABLE = new Set([
  "trace", "forecast", "multitype", "flower gift", "illusion",
  "imposter", "zen mode", "stance change", "shields down", "schooling",
  "disguise", "battle bond", "power construct", "comatose", "receiver",
  "power of alchemy", "rks system", "gulp missile", "ice face",
  "neutralizing gas", "hunger switch", "as one glastrier",
  "as one spectrier", "zero to hero", "commander", "protosynthesis",
  "quark drive", "embody aspect teal", "embody aspect wellspring",
  "embody aspect hearthflame", "embody aspect cornerstone",
  "tera shift", "tera shell", "teraform zero", "poison puppeteer",
]);
function isTraceable(
  ability: string | null | undefined,
): ability is string {
  if (ability === null || ability === undefined || ability.trim().length === 0) return false;
  const label = ability.trim().toLowerCase()
    .replace(/[()]/g, "").replace(/[_-]/g, " ")
    .replace(/\s+/g, " ").trim();
  return !TRACE_UNCOPIABLE.has(label);
}

export function applyOpponentStatDropReaction(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined || pokemon.fainted || pokemon.hp <= 0) return false;

  if (abilityEquals(resolveActiveBattleAbility(pokemon), "Defiant")) {
    return applyStatChange(
      mechanics,
      "attack",
      2,
      true,
    ).changedStages !== 0;
  }

  if (abilityEquals(resolveActiveBattleAbility(pokemon), "Competitive")) {
    return applyStatChange(
      mechanics,
      "specialAttack",
      2,
      true,
    ).changedStages !== 0;
  }

  return false;
}

export function applySwitchOutAbilityEvents(
  pokemon: BattlePokemonState,
  activeAbility: string | null = resolveActiveBattleAbility(pokemon),
): SwitchOutAbilityResult {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined) {
    return { healed: 0, curedStatus: false };
  }

  let healed = 0;
  if (
    abilityEquals(activeAbility, "Regenerator") &&
    !pokemon.fainted &&
    pokemon.hp > 0 &&
    pokemon.hp < pokemon.maxHp
  ) {
    const before = pokemon.hp;
    pokemon.hp = Math.min(
      pokemon.maxHp,
      // Pinned PreSwitchOutHealAbAttr uses toDmgValue(maxHp * 0.33),
      // not maxHp / 3. For 300 maximum HP that is 99, not 100.
      pokemon.hp + Math.max(1, Math.trunc(pokemon.maxHp * 0.33)),
    );
    healed = pokemon.hp - before;
  }

  const naturalCure =
    !pokemon.fainted && pokemon.hp > 0 &&
    abilityEquals(activeAbility, "Natural Cure");
  const curedStatus =
    naturalCure && mechanics.status.kind !== "none";
  if (naturalCure) {
    mechanics.status.kind = "none";
    mechanics.status.sleepTurns = 0;
    mechanics.status.toxicTurns = 0;
  }

  restoreBattleAbilityOnExit(pokemon);

  return { healed, curedStatus };
}

/** The pinned PostSummon cure attributes fire both on switch-in and
 * when a Pokémon obtains an effective ability mid-battle. No speculative
 * visual event is returned: each entry describes an actual state mutation.
 * Pass the field-effective ability (Gastro Acid/Neutralizing Gas included).
 */
export interface ConfirmedAbilityGainCures {
  readonly curedMajorStatus: ConfirmedEntryCure | null;
  readonly cleansedVolatile: {
    readonly ability: "Own Tempo" | "Oblivious";
    readonly condition: string;
  } | null;
}
export function applyAbilityGainConditionCures(
  pokemon: BattlePokemonState,
  activeAbility: string | null,
): ConfirmedAbilityGainCures {
  const curedMajorStatus = applyMajorStatusEntryCure(pokemon, activeAbility);
  const mechanics = pokemon.mechanics;
  if (!mechanics || pokemon.fainted || pokemon.hp <= 0 || !activeAbility ||
      !mechanics.volatile) {
    return { curedMajorStatus, cleansedVolatile: null };
  }
  const ability = activeAbility.trim().toLowerCase();
  if (ability === "own tempo" && mechanics.volatile.confusionTurns > 0) {
    mechanics.volatile.confusionTurns = 0;
    return { curedMajorStatus, cleansedVolatile: {
      ability: "Own Tempo", condition: "confusion",
    } };
  }
  if (ability === "oblivious") {
    const removed: string[] = [];
    if (mechanics.volatile.attractedByPokemonId !== null) {
      mechanics.volatile.attractedByPokemonId = null;
      removed.push("attract");
    }
    if (mechanics.volatile.tauntRounds > 0) {
      mechanics.volatile.tauntRounds = 0;
      removed.push("taunt");
    }
    if (removed.length > 0) return { curedMajorStatus, cleansedVolatile: {
      ability: "Oblivious", condition: removed.join("+"),
    } };
  }
  return { curedMajorStatus, cleansedVolatile: null };
}

export function applySwitchInAbilityEvents(
  state: BattleState,
  partyIndex: 0 | 1,
  pokemon: BattlePokemonState,
  opponent: BattlePokemonState,
  /** Caller passes the seeded battle RNG for unbiased Forewarn ties. */
  drawRandom: () => number = () => 0,
): SwitchInAbilityResult {
  const mechanics = pokemon.mechanics;
  const opponentMechanics = pokemon.id === opponent.id ? undefined : opponent.mechanics;
  if (
    mechanics === undefined ||
    pokemon.fainted || pokemon.hp <= 0
  ) {
    return {
      tracedAbility: null,
      weatherActivated: null, weatherAbility: null, terrainActivated: null,
      friskedItem: null,
      intimidatedStages: 0,
      guardDogBoosted: false,
      blockedByAbility: null,
      opponentReactiveAbility: null,
      opponentReactiveDetail: null,
      downloadStat: null,
      extraEntry: { statChanges: [], screensRemoved: 0 },
    };
  }

  // Only an active field ability can fire on entry. This includes
  // temporary Gastro Acid and an opposing active Neutralizing Gas.
  // Neutralizing Gas itself remains active under another Gas holder.
  if (resolveFieldBattleAbility(state, pokemon) === null) {
    return {
      tracedAbility: null, weatherActivated: null, weatherAbility: null, terrainActivated: null, friskedItem: null,
      intimidatedStages: 0, guardDogBoosted: false,
      blockedByAbility: null, opponentReactiveAbility: null,
      opponentReactiveDetail: null, downloadStat: null,
      extraEntry: { statChanges: [], screensRemoved: 0 },
    };
  }
  let tracedAbility: string | null = null;
  const opponentAbility = pokemon.id !== opponent.id
    ? resolveFieldBattleAbility(state, opponent)?.trim() ?? null : null;
  if (
    abilityEquals(mechanics.ability, "Trace") &&
    isTraceable(opponentAbility)
  ) {
    if (mechanics.originalAbility === undefined) {
      mechanics.originalAbility = mechanics.ability;
    }
    mechanics.ability = opponentAbility;
    tracedAbility = opponentAbility;
  }

  // PokéRogue PostSummonRemoveBattlerTagAbAttr. Resolve after Trace so a
  // newly copied ability may clear its own matching volatile condition.
  // Do not clear anything while Gastro Acid suppresses the ability.
  const entryAbilityResolved = resolveFieldBattleAbility(state, pokemon);
  const gainCures = applyAbilityGainConditionCures(pokemon, entryAbilityResolved);
  const curedMajorStatusOnEntry = gainCures.curedMajorStatus;
  const cleansedOnEntry = gainCures.cleansedVolatile;

  const extremeWeatherActivated = setExtremeWeatherOnEntry(
    state.field, entryAbilityResolved, pokemon.id,
  );
  const entryWeather = new Map<string, "rain" | "sun" | "hail" | "snow" | "sandstorm">([
    ["drizzle", "rain"], ["drought", "sun"],
    // PokéRogue beta uses SNOW; hail would inflict unintended residual damage.
    ["snow warning", "snow"], ["sand stream", "sandstorm"],
    ["orichalcum pulse", "sun"],
  ]);
  const weather = entryWeather.get(mechanics.ability?.trim().toLowerCase() ?? "");
  let weatherActivated: SwitchInAbilityResult["weatherActivated"] = null;
  let weatherAbility: string | null = null;
  if (weather !== undefined && state.field !== undefined &&
      !state.field.extremeWeather &&
      (state.field.weather !== weather || (state.field.weatherTurns ?? 0) <= 0)) {
    // Weather abilities do not replay a field-change animation when the
    // exact same weather is already in effect. Keep the existing duration
    // and suppress a fabricated server presentation event.
    state.field.weather = weather;
    weatherActivated = weather;
    weatherAbility = mechanics.ability?.trim() ?? null;
    const rock = weather === "rain" ? "Damp Rock" :
      weather === "sun" ? "Heat Rock" :
      weather === "hail" || weather === "snow" ? "Icy Rock" : "Smooth Rock";
    state.field.weatherTurns = abilityEquals(mechanics.item, rock) ? 8 : 5;
  }

  const terrainActivated = applyEntryTerrainAbility(
    state.field, entryAbilityResolved, mechanics.item,
  );
  const fieldClearedOnEntry = clearFieldOnTeraformZeroEntry(state.field, entryAbilityResolved);
  const threatWarning = entryThreatWarning(entryAbilityResolved, pokemon, opponent, drawRandom);

  // FriskAbAttr reveals opponent.getAbility().name, not a held item.
  const friskedItem: string | null = null; // retained as inert legacy field
  const friskedAbility =
    abilityEquals(entryAbilityResolved, "Frisk") &&
    opponentMechanics !== undefined && !opponent.fainted && opponent.hp > 0
      ? opponentMechanics.ability : null;

  let intimidatedStages = 0;
  let guardDogBoosted = false;
  let blockedByAbility: string | null = null;
  let opponentReactiveAbility: SwitchInAbilityResult["opponentReactiveAbility"] = null;
  let opponentReactiveDetail: string | null = null;
  if (
    abilityEquals(mechanics.ability, "Intimidate") &&
    opponentMechanics !== undefined && !opponent.fainted && opponent.hp > 0
  ) {
    const opponentParty: 0 | 1 = partyIndex === 0 ? 1 : 0;
    // Intimidate guards must use the field-effective ability: Neutralizing
    // Gas can suppress Oblivious/Own Tempo/Guard Dog and other guards.
    const opponentAbility = resolveFieldBattleAbility(state, opponent)?.trim() ?? null;
    if (abilityEquals(opponentAbility, "Guard Dog")) {
      guardDogBoosted = applyStatChange(opponentMechanics, "attack", 1, true).changedStages > 0;
      // Guard Dog also blocks Intimidate at the attack-stage ceiling.
      if (!guardDogBoosted) blockedByAbility = opponentAbility;
    } else if (["inner focus", "oblivious", "own tempo", "scrappy"].includes(
      opponentAbility?.toLowerCase() ?? "",
    )) {
      blockedByAbility = opponentAbility;
    } else if ((opponentMechanics.volatile?.substituteHp ?? 0) > 0) {
      // Pinned PostSummonStatStageChangeAbAttr resolves IntimidateImmunity
      // and PostIntimidateStatStageChange FIRST, then Substitute cancels
      // only the ordinary attack drop. Guard Dog still raises Attack.
    } else {
      const beforeAttack = opponentMechanics.attackStage;
      const beforeSpecialAttack = opponentMechanics.specialAttackStage;
      const lowered = applyStatChange(
        opponentMechanics, "attack", -1, false,
        state.field?.sides[opponentParty],
        false,
        opponentAbility,
      );
      intimidatedStages = lowered.changedStages;
      if (lowered.changedStages === 0 &&
          lowered.blockedBy !== null && lowered.blockedBy !== "mist") {
        blockedByAbility = opponentAbility;
      }
      if (lowered.changedStages < 0) {
        // applyStatChange already processed Defiant and Competitive.
        if (abilityEquals(opponentAbility, "Defiant") &&
            opponentMechanics.attackStage > beforeAttack + lowered.changedStages) {
          opponentReactiveAbility = "Defiant";
          opponentReactiveDetail = "attack:+" +
            String(opponentMechanics.attackStage - (beforeAttack + lowered.changedStages));
        } else if (abilityEquals(opponentAbility, "Competitive") &&
                   opponentMechanics.specialAttackStage > beforeSpecialAttack) {
          opponentReactiveAbility = "Competitive";
          opponentReactiveDetail = "specialAttack:+" +
            String(opponentMechanics.specialAttackStage - beforeSpecialAttack);
        } else if (abilityEquals(opponentAbility, "Rattled") &&
                   applyStatChange(opponentMechanics, "speed", 1, true).changedStages > 0) {
          opponentReactiveAbility = "Rattled";
          opponentReactiveDetail = "speed:+1";
        }
      }
    }
  }

  let downloadStat: "attack" | "specialAttack" | null = null;
  if (
    abilityEquals(mechanics.ability, "Download") &&
    opponentMechanics !== undefined && !opponent.fainted && opponent.hp > 0
  ) {
    const defense =
      opponentMechanics.defense *
      getStatStageMultiplier(opponentMechanics.defenseStage);
    const specialDefense =
      opponentMechanics.specialDefense *
      getStatStageMultiplier(opponentMechanics.specialDefenseStage);
    const chosenStat = defense < specialDefense ? "attack" : "specialAttack";
    const applied = applyStatChange(
      mechanics,
      chosenStat,
      1,
      true,
      state.field?.sides[partyIndex],
    );
    downloadStat = applied.changedStages > 0 ? chosenStat : null;
  }

  // PokéRogue's PostSummonStatStageChangeAbAttr and screen-clearing
  // trigger only on entry. Report actual stage/screen mutations so
  // client visuals cannot fire for capped or already-empty state.
  const extraEntry = applyAdditionalSwitchInAbilities(
    state, partyIndex, pokemon, opponent,
    opponentAbility, entryAbilityResolved,
  );
  if (extraEntry.opponentCounter && opponentReactiveAbility === null) {
    opponentReactiveAbility = extraEntry.opponentCounter.ability;
    opponentReactiveDetail = extraEntry.opponentCounter.detail;
  }

  return {
    tracedAbility,
    curedMajorStatusOnEntry,
    cleansedOnEntry,
    entryAnnouncement: switchInAbilityAnnouncement(mechanics.ability),
    weatherActivated,
    weatherAbility,
    extremeWeatherActivated,
    terrainActivated,
    fieldClearedOnEntry,
    threatWarning,
    friskedItem,
    friskedAbility,
    intimidatedStages,
    guardDogBoosted,
    blockedByAbility,
    opponentReactiveAbility,
    opponentReactiveDetail,
    downloadStat,
    extraEntry,
  };
}

function tryApplyReactiveStatus(
  target: BattlePokemonState,
  status: Exclude<BattleMajorStatusKind, "none">,
  random: AbilityEventRandom,
  state?: BattleState,
): boolean {
  const mechanics = target.mechanics;
  if (mechanics === undefined || target.fainted || target.hp <= 0) return false;
  return applyMajorStatus(
    mechanics.status,
    status,
    state === undefined ? { ...statusView(target), fromOtherPokemon: true } : {
      ...statusView(target),
      fromOtherPokemon: true,
      ability: resolveFieldBattleAbility(state, target),
      weather: (state.field?.weatherTurns ?? 0) > 0 ? (state.field?.weather ?? "normal") : "normal",
    },
    random,
  );
}

export interface SynchronizeOutcome {
  /** PokéRogue SynchronizeStatusAbAttr triggers even when reflected status fails. */
  readonly activated: boolean;
  /** Whether the original status was actually reflected onto its inflictor. */
  readonly applied: boolean;
}

/**
 * PostSetStatusAbAttr.canApply checks status + a genuine external inflictor,
 * not whether that inflictor can actually receive the reflected condition.
 * Do not infer a successful status animation from the ability reveal alone.
 */
export function resolveSynchronizeStatus(
  source: BattlePokemonState,
  synchronizedPokemon: BattlePokemonState,
  status: Exclude<BattleMajorStatusKind, "none">,
  random: AbilityEventRandom,
  state?: BattleState,
): SynchronizeOutcome {
  const activated =
    source.id !== synchronizedPokemon.id &&
    !synchronizedPokemon.fainted && synchronizedPokemon.hp > 0 &&
    abilityEquals(
      state ? resolveFieldBattleAbility(state, synchronizedPokemon) : resolveActiveBattleAbility(synchronizedPokemon),
      "Synchronize",
    ) &&
    (status === "burn" || status === "paralysis" ||
     status === "poison" || status === "toxic");
  if (!activated) return { activated: false, applied: false };
  return {
    activated: true,
    applied: tryApplyReactiveStatus(source, status, random, state),
  };
}

/** Legacy boolean callers intentionally retain mutation-only semantics. */
export function applySynchronizeStatus(
  source: BattlePokemonState,
  synchronizedPokemon: BattlePokemonState,
  status: Exclude<BattleMajorStatusKind, "none">,
  random: AbilityEventRandom,
  state?: BattleState,
): boolean {
  return resolveSynchronizeStatus(
    source, synchronizedPokemon, status, random, state,
  ).applied;
}

export function applyDamageReactiveAbilityEvents(
  input: DamageReactiveAbilityInput,
): DamageReactiveAbilityResult {
  const {
    attacker,
    defender,
    state,
    directHpDamage,
    moveIndex,
    moveType,
    moveSpecial,
    moveTags,
    attackerSide,
    defenderEffectiveTypes,
    finalHit = true,
    suppressedBySheerForce = false,
    random,
  } = input;
  const defenderMechanics = defender.mechanics;

  const empty: DamageReactiveAbilityResult = {
    statusApplied: null,
    infatuationApplied: false,
    cursedBody: false,
    weakArmor: false,
    justified: false,
    rattled: false,
    contactSpeedDrop: 0,
    poisonTouchApplied: false,
    contactAbilityChange: null,
    attackerCounterBoostDetail: null,
    defenderBoost: null,
    cottonDownSpeedDrop: 0,
    colorChangeType: null,
    perishBodyTriggered: false,
  };

  if (
    directHpDamage <= 0 ||
    attacker.id === defender.id ||
    defenderMechanics === undefined
  ) {
    return empty;
  }

  // Long Reach and Protective Pads prevent contact-triggered effects, even
  // when the move itself carries the contact tag.
  // Protective Pads prevents contact retaliation against its holder, but
  // does NOT remove the move's contact flag for the holder's Poison Touch.
  // PokéRogue Move.doesFlagEffectApply(MAKES_CONTACT) only removes contact
  // for IgnoreContact (Long Reach) and moves absorbed by Substitute.
  const offensiveContact = moveTags?.includes("contact") === true &&
    !abilityEquals(state ? resolveFieldBattleAbility(state, attacker) : resolveActiveBattleAbility(attacker), "Long Reach");
  const contact = offensiveContact &&
    !abilityEquals(attacker.mechanics?.item, "Protective Pads");
  // Contact-triggered abilities can activate on the hit that faints their holder.
  // Do not use the active lookup here: it excludes fainted Pokémon.
  const ability = defenderMechanics.volatile?.gastroAcid === true ||
    (state !== undefined && isSuppressedByNeutralizingGas(state, defender))
    ? null : defenderMechanics.ability;
  let statusApplied: Exclude<BattleMajorStatusKind, "none"> | null = null;

  if (contact && !attacker.fainted && attacker.hp > 0) {
    if (
      abilityEquals(ability, "Static") &&
      random.nextDouble() < 0.3 &&
      tryApplyReactiveStatus(attacker, "paralysis", random, state)
    ) {
      statusApplied = "paralysis";
    } else if (
      abilityEquals(ability, "Flame Body") &&
      random.nextDouble() < 0.3 &&
      tryApplyReactiveStatus(attacker, "burn", random, state)
    ) {
      statusApplied = "burn";
    } else if (
      abilityEquals(ability, "Poison Point") &&
      random.nextDouble() < 0.3 &&
      tryApplyReactiveStatus(attacker, "poison", random, state)
    ) {
      statusApplied = "poison";
    } else if (
      abilityEquals(ability, "Effect Spore") &&
      !attacker.mechanics?.types.includes(PokemonTypeId.Grass) &&
      !abilityEquals(state ? resolveFieldBattleAbility(state, attacker) : resolveActiveBattleAbility(attacker), "Overcoat") &&
      !abilityEquals(attacker.mechanics?.item, "Safety Goggles") &&
      // Pinned EffectSporeAbAttr(10, Poison, Paralysis, Sleep): 10% total.
      random.nextDouble() < 0.1
    ) {
      const status = (
        ["poison", "paralysis", "sleep"] as const
      )[Math.max(0, Math.min(2, random.nextInt(3)))];
      if (
        status !== undefined &&
        tryApplyReactiveStatus(attacker, status, random, state)
      ) {
        statusApplied = status;
      }
    }
  }

  // Cute Charm: PostDefendContactApplyTagChanceAbAttr(30, INFATUATED).
  // Unlike Poison Point, the holder's attribute lacks bypassFaint.
  // Do not announce anything until the infatuation tag was truly applied.
  const infatuationApplied = contact && abilityEquals(ability, "Cute Charm") &&
    !defender.fainted && defender.hp > 0 &&
    !attacker.fainted && attacker.hp > 0 &&
    random.nextDouble() < 0.3 &&
    applyAttract(
      defender, attacker,
      state ? resolveFieldBattleAbility(state, attacker) : resolveActiveBattleAbility(attacker),
    );

  // Contact-based status may be reflected only once: this path does not recurse.
  if (statusApplied !== null) {
    // Synchronize belongs to the newly afflicted attacker. The inflictor may
    // have fainted from the same contact hit, so do not gate on its HP here.
    applySynchronizeStatus(defender, attacker, statusApplied, random, state);
  }

  let cursedBody = false;
  if (
    // The source attribute requires contact and a missing Disabled tag.
    offensiveContact && abilityEquals(ability, "Cursed Body") &&
    !attacker.fainted && attacker.hp > 0 &&
    moveIndex >= 0 &&
    attacker.moves[moveIndex] != null &&
    random.nextDouble() < 0.3 &&
    attacker.mechanics !== undefined
  ) {
    const volatile = ensureVolatileState(attacker.mechanics);
    if ((volatile.disableTurns ?? 0) <= 0) {
      volatile.disableMoveIndex = moveIndex;
      volatile.disableTurns = 5;
      cursedBody = true;
    }
  }

  let weakArmor = false;
  if (
    abilityEquals(ability, "Weak Armor") &&
    !defender.fainted && defender.hp > 0 &&
    !moveSpecial
  ) {
    const defenseDrop = applyStatChange(
      defenderMechanics,
      "defense",
      -1,
      true,
    );
    const speedBoost = applyStatChange(
      defenderMechanics,
      "speed",
      2,
      true,
    );
    weakArmor =
      defenseDrop.changedStages !== 0 ||
      speedBoost.changedStages !== 0;
  }

  let justified = false;
  if (
    abilityEquals(ability, "Justified") &&
    !defender.fainted && defender.hp > 0 &&
    moveType === PokemonTypeId.Dark
  ) {
    justified = applyStatChange(
      defenderMechanics,
      "attack",
      1,
      true,
    ).changedStages !== 0;
  }

  let rattled = false;
  if (
    abilityEquals(ability, "Rattled") &&
    !defender.fainted && defender.hp > 0 &&
    (
      moveType === PokemonTypeId.Bug ||
      moveType === PokemonTypeId.Dark ||
      moveType === PokemonTypeId.Ghost
    )
  ) {
    rattled = applyStatChange(
      defenderMechanics,
      "speed",
      1,
      true,
    ).changedStages !== 0;
  }

  // PostDefendStatStageChangeAbAttr: these four abilities trigger only
  // after a real damaging hit. All values come from the clamped, actual
  // authoritative stage change, not the advertised +1/+2/+6 amount.
  // None of these four abilities has PokéRogue's bypassFaint() modifier.
  let defenderBoost: DamageReactiveAbilityResult["defenderBoost"] = null;
  if (!defender.fainted && defender.hp > 0) {
    const boost: { stat: "defense" | "speed" | "attack"; stages: number } | null =
      abilityEquals(ability, "Stamina") ? { stat: "defense", stages: 1 } :
      abilityEquals(ability, "Water Compaction") && moveType === PokemonTypeId.Water
        ? { stat: "defense", stages: 2 } :
      abilityEquals(ability, "Steam Engine") &&
        (moveType === PokemonTypeId.Water || moveType === PokemonTypeId.Fire)
        ? { stat: "speed", stages: 6 } :
      abilityEquals(ability, "Thermal Exchange") && moveType === PokemonTypeId.Fire
        ? { stat: "attack", stages: 1 } : null;
    if (boost !== null) {
      const delta = applyStatChange(
        defenderMechanics, boost.stat, boost.stages, true,
      ).changedStages;
      if (delta > 0) defenderBoost = { stat: boost.stat, delta };
    }
  }

  // PostDefendStatStageChangeAbAttr: Cotton Down applies to all other
  // battlers after a damaging hit, without requiring contact, and has
  // bypassFaint(). In the main 1v1 battle the only other battler is the
  // attacker. Respect Mist, negative stage caps and defensive stat abilities.
  let contactSpeedDrop = 0;
  let cottonDownSpeedDrop = 0;
  let attackerCounterBoostDetail: string | null = null;
  const cottonDown = abilityEquals(ability, "Cotton Down");
  const contactDrop = contact &&
    (abilityEquals(ability, "Gooey") || abilityEquals(ability, "Tangling Hair"));
  if ((cottonDown || contactDrop) && !attacker.fainted && attacker.hp > 0 &&
      attacker.mechanics !== undefined) {
    const mechanics = attacker.mechanics;
    const attackBefore = mechanics.attackStage;
    const specialAttackBefore = mechanics.specialAttackStage;
    const changed = applyStatChange(
      mechanics, "speed", -1, false, attackerSide,
    ).changedStages;
    if (cottonDown) cottonDownSpeedDrop = changed;
    else contactSpeedDrop = changed;
    if (changed < 0) {
      const attackGain = mechanics.attackStage - attackBefore;
      const specialAttackGain = mechanics.specialAttackStage - specialAttackBefore;
      if (attackGain > 0) attackerCounterBoostDetail = `attack:+${attackGain}`;
      else if (specialAttackGain > 0) attackerCounterBoostDetail =
        `specialAttack:+${specialAttackGain}`;
    }
  }

  // PokéRogue's PostAttackContactApplyStatusEffectAbAttr belongs to the
  // attacking holder. Do not announce Poison Touch when status was
  // already present, the target fainted, status immunity prevented it,
  // or contact was suppressed. Synchronize reflects at most once.
  let poisonTouchApplied = false;
  // Poison Touch depends on the TARGET status, never on whether
  // its owner is already poisoned/burned/asleep.
  if (offensiveContact && !attacker.fainted && attacker.hp > 0 &&
      !defender.fainted && defender.hp > 0 &&
      abilityEquals(state ? resolveFieldBattleAbility(state, attacker) : resolveActiveBattleAbility(attacker), "Poison Touch") &&
      // Upstream PostAttackApplyStatusEffectAbAttr checks IgnoreMoveEffects:
      // Shield Dust denies an added status, without a false ability reveal.
      !abilityEquals(state ? resolveFieldBattleAbility(state, defender) : resolveActiveBattleAbility(defender), "Shield Dust") &&
      random.nextDouble() < 0.3 &&
      tryApplyReactiveStatus(defender, "poison", random, state)) {
    poisonTouchApplied = true;
    applySynchronizeStatus(attacker, defender, "poison", random, state);
  }

  // PokéRogue PostDefendAbilityGive/Swap: on a successful contact hit,
  // Mummy and Lingering Aroma GIVE the attacker the holder's ability;
  // Wandering Spirit exchanges both abilities. All three bypass the
  // holder's faint, so use the captured mechanics (not active lookup).
  // No event is sent if the attacker is fainted, has Long Reach, is
  // unreplaceable, already has the same ability, or the result was blocked.
  let contactAbilityChange: DamageReactiveAbilityResult["contactAbilityChange"] = null;
  if (offensiveContact && !attacker.fainted && attacker.hp > 0 &&
      attacker.mechanics !== undefined && canModifyAbility(attacker.mechanics.ability) &&
      (abilityEquals(ability, "Mummy") ||
       abilityEquals(ability, "Lingering Aroma") ||
       abilityEquals(ability, "Wandering Spirit"))) {
    const previous = attacker.mechanics.ability!;
    if (!abilityEquals(previous, ability!)) {
      if (abilityEquals(ability, "Wandering Spirit")) {
        // The ordinary Skill Swap helper rejects a fainted participant.
        // This specific post-defend attribute has upstream bypassFaint().
        const a = attacker.mechanics;
        const d = defenderMechanics;
        // The upstream contact flag checks a Substitute on the DEFENDER
        // through doesFlagEffectApply, not the attacker's own Substitute.
        // directHpDamage > 0 already guarantees a real hit reached the holder.
        if (canModifyAbility(d.ability)) {
          rememberNativeAbility(attacker);
          rememberNativeAbility(defender);
          a.ability = d.ability;
          d.ability = previous;
          clearAbilitySuppressionOnReplacement(attacker);
          clearAbilitySuppressionOnReplacement(defender);
          contactAbilityChange = {
            ability: "Wandering Spirit", effect: "swap",
            detail: `${previous} ↔ Wandering Spirit`,
          };
        }
      } else if (!abilityEquals(previous, "Mummy") &&
                 !abilityEquals(previous, "Lingering Aroma")) {
        // Upstream checks that the attacker does not already own another
        // PostDefendAbilityGiveAbAttr. Only ordinary explicit move-based
        // replacement (Role Play/Entrainment/etc.) uses the stricter
        // replaceBattleAbility target-Substitute guard: one's own
        // Substitute does not block a received contact ability.
        rememberNativeAbility(attacker);
        attacker.mechanics.ability = ability;
        clearAbilitySuppressionOnReplacement(attacker);
        contactAbilityChange = {
          ability: abilityEquals(ability, "Mummy") ? "Mummy" : "Lingering Aroma",
          effect: "transfer", detail: ability!,
        };
      }
    }
  }

  // Color Change: only the last strike can change the holder's type;
  // it must be a live target, an effective damaging hit, a real changed
  // type, and not an eligible Sheer Force hit. The volatile type override
  // participates in the engine's next effectiveness/STAB calculation.
  let colorChangeType: PokemonTypeId | null = null;
  if (abilityEquals(ability, "Color Change") &&
      !defender.fainted && defender.hp > 0 && finalHit &&
      !suppressedBySheerForce &&
      moveType !== PokemonTypeId.Typeless) {
    const currentTypes = defenderEffectiveTypes ??
      (getTypeOverride(defenderMechanics) === null
        ? defenderMechanics.types as PokemonTypeId[]
        : [getTypeOverride(defenderMechanics)! as PokemonTypeId]);
    if (!currentTypes.includes(moveType)) {
      setTypeOverride(defenderMechanics, moveType);
      colorChangeType = moveType;
    }
  }

  // Perish Body uses the same contact gate as PokéRogue's
  // PostDefendPerishSongAbAttr and has bypassFaint(). Soundproof is not
  // relevant: this is a contact ABILITY rather than a sound-based move.
  // Existing perishing tags are never reset to a new countdown.
  let perishBodyTriggered = false;
  if (contact && abilityEquals(ability, "Perish Body") &&
      !attacker.fainted && attacker.hp > 0 &&
      attacker.mechanics !== undefined) {
    const attackerVolatile = ensureVolatileState(attacker.mechanics);
    if ((attackerVolatile.perishCount ?? -1) < 0) {
      attackerVolatile.perishCount = 3;
      perishBodyTriggered = true;
      if (!defender.fainted && defender.hp > 0) {
        const defenderVolatile = ensureVolatileState(defenderMechanics);
        if ((defenderVolatile.perishCount ?? -1) < 0) defenderVolatile.perishCount = 3;
      }
    }
  }

  return {
    statusApplied,
    infatuationApplied,
    cursedBody,
    weakArmor,
    justified,
    rattled,
    contactSpeedDrop,
    poisonTouchApplied,
    contactAbilityChange,
    attackerCounterBoostDetail,
    defenderBoost,
    cottonDownSpeedDrop,
    colorChangeType,
    perishBodyTriggered,
  };
}

/** Called once per confirmed direct-HP hit, with the holder's HP before
 * and after that exact hit. Non-HP Substitute damage, same-side/self damage,
 * and attacker faint side effects do not pass this threshold event gate.
 * PokéRogue beta: Berserk and Anger Shell use PostDefendHpGatedStatStageChangeAbAttr
 * at 50%, are not bypassFaint(), and are disabled on Sheer Force eligible hits.
 */
export function applyHalfHpReactiveAbilityEvent(
  holder: BattlePokemonState,
  attacker: BattlePokemonState,
  hpBeforeHit: number,
  directHpDamage: number,
  disabledBySheerForce = false,
  /** Optional authoritative field for Neutralizing Gas suppression. */
  state?: BattleState,
): string | null {
  const mechanics = holder.mechanics;
  if (
    holder.id === attacker.id || mechanics === undefined ||
    holder.fainted || holder.hp <= 0 || disabledBySheerForce ||
    directHpDamage <= 0 || holder.maxHp <= 0 ||
    hpBeforeHit <= holder.hp || hpBeforeHit > holder.maxHp
  ) return null;
  const threshold = Math.trunc(holder.maxHp / 2);
  if (hpBeforeHit <= threshold || holder.hp > threshold) return null;

  const ability = state ? resolveFieldBattleAbility(state, holder)
    : resolveActiveBattleAbility(holder);
  if (abilityEquals(ability, "Berserk")) {
    const changed = applyStatChange(mechanics, "specialAttack", 1, true).changedStages;
    return changed > 0 ? `specialAttack:+${changed}` : null;
  }
  if (!abilityEquals(ability, "Anger Shell")) return null;

  // Upstream groups Attack/Sp. Atk/Speed rises and Defense/Sp. Def drops.
  // Record only actual deltas: the original stat atlas should show two
  // phases only when both signs really changed after stage caps.
  const changes: string[] = [];
  const stats = [
    ["attack", 1],
    ["specialAttack", 1],
    ["speed", 1],
    ["defense", -1],
    ["specialDefense", -1],
  ] as const;
  for (const [stat, stages] of stats) {
    const actual = applyStatChange(mechanics, stat, stages, true).changedStages;
    if (actual !== 0) changes.push(`${stat}:${actual > 0 ? "+" : ""}${actual}`);
  }
  return changes.length > 0 ? changes.join(",") : null;
}

/** Called once when a direct damaging hit newly faints its recipient.
 * Contact retaliation and KO-driven stat abilities resolve before replacement.
 */
export function applyDirectKnockoutAbilityEvents(
  attacker: BattlePokemonState,
  defender: BattlePokemonState,
  contact: boolean,
  /** Optional full field for Damp/Neutralizing Gas. */
  state?: BattleState,
  /** Effective defender ability captured before the KO impact. */
  defenderAbilityBeforeHit?: string | null,
): { aftermathDamage: number; boosted: boolean } {
  if (attacker.id === defender.id || !defender.fainted || defender.hp > 0) {
    return { aftermathDamage: 0, boosted: false };
  }
  let aftermathDamage = 0;
  const attackerAbility = state
    ? resolveFieldBattleAbility(state, attacker)
    : resolveActiveBattleAbility(attacker);
  // PostFaintContactDamageAbAttr has bypassFaint, so preserve the effective
  // defender ability from immediately before the fatal contact hit.
  const defenderAbility = defenderAbilityBeforeHit === undefined
    ? ((defender.mechanics?.volatile?.gastroAcid === true ||
        (state !== undefined && isSuppressedByNeutralizingGas(state, defender)))
      ? null : defender.mechanics?.ability)
    : defenderAbilityBeforeHit;
  // Original checks FieldPreventExplosiveMovesAbAttr on ALL field battlers.
  const dampPrevents = state
    ? state.parties.some(party => {
        const p = party.pokemon[party.activeIndex];
        return p != null && !p.fainted && p.hp > 0 &&
          abilityEquals(resolveFieldBattleAbility(state, p), "Damp");
      })
    : abilityEquals(attackerAbility, "Damp");
  if (
    contact &&
    !attacker.fainted && attacker.hp > 0 &&
    !abilityEquals(attackerAbility, "Long Reach") &&
    !abilityEquals(attacker.mechanics?.item, "Protective Pads") &&
    abilityEquals(defenderAbility, "Aftermath") &&
    !dampPrevents && !abilityEquals(attackerAbility, "Magic Guard")
  ) {
    const amount = Math.max(1, Math.trunc(attacker.maxHp / 4));
    const before = attacker.hp;
    attacker.hp = Math.max(0, attacker.hp - amount);
    if (attacker.hp === 0) attacker.fainted = true;
    aftermathDamage = before - attacker.hp;
  }
  const mechanics = attacker.mechanics;
  if (mechanics === undefined || attacker.fainted || attacker.hp <= 0) {
    return { aftermathDamage, boosted: false };
  }
  const ability = attackerAbility?.toLowerCase();
  const stat =
    ability === "moxie" || ability === "chilling neigh" ||
    ability === "as one (glastrier)" ? "attack" :
    ability === "grim neigh" || ability === "as one (spectrier)"
      ? "specialAttack" : null;
  const boosted = stat !== null &&
    applyStatChange(mechanics, stat, 1, true).changedStages > 0;
  return { aftermathDamage, boosted };
}

/**
 * Soul-Heart observes any newly confirmed faint on the field.
 * This routine must be called once per faint event, not once per hit.
 */
export function applySoulHeartFaintEvent(
  active: readonly [BattlePokemonState, BattlePokemonState],
  newlyFainted: BattlePokemonState,
  /** Full field is required to honor Neutralizing Gas; old fixtures omit it. */
  state?: BattleState,
): number {
  if (!newlyFainted.fainted || newlyFainted.hp > 0) return 0;
  let activations = 0;
  const processedIds = new Set<number>();
  for (const pokemon of active) {
    if (processedIds.has(pokemon.id) ||
        pokemon === newlyFainted || pokemon.id === newlyFainted.id ||
        pokemon.fainted || pokemon.hp <= 0 ||
        !abilityEquals(
          state ? resolveFieldBattleAbility(state, pokemon) : resolveActiveBattleAbility(pokemon),
          "Soul-Heart",
        ) ||
        pokemon.mechanics === undefined) continue;
    processedIds.add(pokemon.id);
    if (applyStatChange(pokemon.mechanics, "specialAttack", 1, true).changedStages > 0) {
      activations += 1;
    }
  }
  return activations;
}

const IMMUTABLE_ABILITIES = new Set([
  "multitype", "rks system", "schooling", "stance change",
  "shields down", "comatose", "disguise", "battle bond",
  "power construct", "ice face", "gulp missile", "hunger switch",
  "zero to hero", "commander", "wonder guard",
]);
/** A temporary ability change keeps the native ability for restoration on exit. */
export function canModifyAbility(ability: string | null | undefined): boolean {
  return ability !== null && ability !== undefined &&
    ability.trim().length > 0 &&
    !IMMUTABLE_ABILITIES.has(ability.toLowerCase());
}
function rememberNativeAbility(pokemon: BattlePokemonState): void {
  const m = pokemon.mechanics;
  if (m !== undefined && m.originalAbility === undefined) m.originalAbility = m.ability;
}
export function suppressBattleAbility(target: BattlePokemonState): boolean {
  const m = target.mechanics;
  if (m === undefined || target.fainted || target.hp <= 0 || !canModifyAbility(m.ability) || (m.volatile?.substituteHp ?? 0) > 0) return false;
  rememberNativeAbility(target);
  ensureVolatileState(m).gastroAcid = true;
  m.ability = null;
  return true;
}
export function replaceBattleAbility(target: BattlePokemonState, next: string | null): boolean {
  const m = target.mechanics;
  if (m === undefined || target.fainted || target.hp <= 0 || !canModifyAbility(m.ability) || !canModifyAbility(next) ||
    (m.volatile?.substituteHp ?? 0) > 0) return false;
  rememberNativeAbility(target);
  m.ability = next;
  clearAbilitySuppressionOnReplacement(target);
  return true;
}
export function swapBattleAbilities(a: BattlePokemonState, b: BattlePokemonState): boolean {
  // A swap requires two distinct battlers; never record a temporary change for self-targeting.
  if (a === b || a.id === b.id || a.fainted || b.fainted || a.hp <= 0 || b.hp <= 0) return false;
  const ma = a.mechanics, mb = b.mechanics;
  if (ma === undefined || mb === undefined || !canModifyAbility(ma.ability) ||
      !canModifyAbility(mb.ability) || (ma.volatile?.substituteHp ?? 0) > 0 ||
      (mb.volatile?.substituteHp ?? 0) > 0) return false;
  rememberNativeAbility(a); rememberNativeAbility(b);
  const current = ma.ability; ma.ability = mb.ability; mb.ability = current;
  clearAbilitySuppressionOnReplacement(a);
  clearAbilitySuppressionOnReplacement(b);
  return true;
}
export function restoreBattleAbilityOnExit(pokemon: BattlePokemonState): void {
  const m = pokemon.mechanics;
  if (m?.originalAbility !== undefined) m.ability = m.originalAbility;
  if (m?.volatile?.gastroAcid === true) m.volatile.gastroAcid = false;
}

/** The holder's current ability determines whether an entry effect can fire. */
export function resolveActiveBattleAbility(pokemon: BattlePokemonState): string | null {
  const mechanics = pokemon.mechanics;
  if (mechanics === undefined || pokemon.fainted || pokemon.hp <= 0 ||
      mechanics.volatile?.gastroAcid === true) return null;
  return mechanics.ability;
}
/** The pinned upstream explicitly marks these abilities as unsuppressable. */
const UNSUPPRESSABLE_ABILITIES = new Set([
  "pickup", "honeygather", "multitype", "zenmode", "stancechange",
  "shieldsdown", "schooling", "disguise", "battlebond", "powerconstruct",
  "comatose", "rkssystem", "gulpmissile", "iceface",
  "asoneglastrier", "asonespectrier", "zerotohero", "terashift",
]);

export function isUnsuppressableBattleAbility(value: string | null | undefined): boolean {
  return value !== null && value !== undefined &&
    UNSUPPRESSABLE_ABILITIES.has(value.toLowerCase().replace(/[^a-z0-9]/g, ""));
}

/** Read suppression independently of the faint check: contact and
 * other PostFaint attributes can trigger on their holder's KO hit.
 * The 18 unsuppressable ability IDs from the pinned source are exempt.
 */
export function isSuppressedByNeutralizingGas(
  state: BattleState, pokemon: BattlePokemonState,
): boolean {
  const own = pokemon.mechanics?.ability;
  if (!own || own.trim().toLowerCase() === "neutralizing gas" ||
      isUnsuppressableBattleAbility(own)) return false;
  return state.parties.some(party => {
    const active = party.pokemon[party.activeIndex];
    return active != null && active !== pokemon && active.id !== pokemon.id &&
      resolveActiveBattleAbility(active)?.trim().toLowerCase() === "neutralizing gas";
  });
}

/** Active field ability, or null when suppressed by Gastro Acid or gas. */
export function resolveFieldBattleAbility(state: BattleState, pokemon: BattlePokemonState): string | null {
  const own = resolveActiveBattleAbility(pokemon);
  return own !== null && isSuppressedByNeutralizingGas(state, pokemon) ? null : own;
}

/** Clears a temporary suppression flag when the holder receives a new ability. */
export function clearAbilitySuppressionOnReplacement(pokemon: BattlePokemonState): void {
  if (pokemon.mechanics?.volatile?.gastroAcid === true &&
      pokemon.mechanics.ability !== null) {
    pokemon.mechanics.volatile.gastroAcid = false;
  }
}
