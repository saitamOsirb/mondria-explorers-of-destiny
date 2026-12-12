import {
  applyBattleDamage,
  type BattleFieldMechanicsState,
  type BattlePokemonState,
  type BattleSideFieldState,
} from "../battle-types.js";
import {
  applyMajorStatus,
  type StatusRandom,
} from "./status-engine.js";
import { applyStatChange } from "./stat-effect-engine.js";
import {
  getCombinedTypeEffectiveness,
  PokemonTypeId,
} from "./type-system.js";

export type HazardKind =
  | "spikes"
  | "toxic-spikes"
  | "stealth-rock"
  | "sticky-web";

export interface HazardSwitchResult {
  readonly damage: number;
  readonly appliedStatus:
    | "poison"
    | "toxic"
    | null;
  readonly absorbedToxicSpikes: boolean;
}

function createEmptySide(): BattleSideFieldState {
  return {
    spikesLayers: 0,
    toxicSpikesLayers: 0,
    stealthRock: false,
    stickyWeb: false,
    wideGuard: false, quickGuard: false, craftyShield: false, matBlock: false,
    mistTurns: 0,
    reflectTurns: 0,
    lightScreenTurns: 0,
    safeguardTurns: 0,
    luckyChantTurns: 0,
    tailwindTurns: 0,
    auroraVeilTurns: 0,
  };
}

export function createEmptyBattleFieldMechanics(): BattleFieldMechanicsState {
  return {
    sides: [
      createEmptySide(),
      createEmptySide(),
    ],
    trickRoomTurns: 0,
    wonderRoomTurns: 0,
    magicRoomTurns: 0,
    delayedDamage: [],
    delayedHealing: [],
    weather: "normal",
    weatherTurns: 0,
    extremeWeatherSourcePokemonId: null,
    terrain: "none",
    terrainTurns: 0,
    ionDeluge: false,
    fairyLockTurns: 0,
    gravityTurns: 0,
    mudSportTurns: 0,
    waterSportTurns: 0,
    mudSportSourcePokemonId: null,
    waterSportSourcePokemonId: null,
  };
}

export function addHazard(
  field: BattleFieldMechanicsState,
  targetSide: 0 | 1,
  kind: HazardKind,
): boolean {
  const side = field.sides[targetSide];

  if (kind === "spikes") {
    if (side.spikesLayers >= 3) return false;
    side.spikesLayers += 1;
    return true;
  }

  if (kind === "toxic-spikes") {
    if (side.toxicSpikesLayers >= 2) return false;
    side.toxicSpikesLayers += 1;
    return true;
  }

  if (kind === "sticky-web") {
    if (side.stickyWeb === true) return false;
    side.stickyWeb = true;
    return true;
  }

  if (side.stealthRock) return false;
  side.stealthRock = true;
  return true;
}

export function applyMist(
  field: BattleFieldMechanicsState,
  targetSide: 0 | 1,
): boolean {
  const side = field.sides[targetSide];
  if (side.mistTurns > 0) return false;
  side.mistTurns = 5;
  return true;
}

export function tickFieldEffects(
  field: BattleFieldMechanicsState,
): void {
  for (const side of field.sides) {
    if (side.mistTurns > 0) {
      side.mistTurns -= 1;
    }
    if (side.reflectTurns > 0) {
      side.reflectTurns -= 1;
    }
    if (side.lightScreenTurns > 0) {
      side.lightScreenTurns -= 1;
    }
    if (side.safeguardTurns > 0) {
      side.safeguardTurns -= 1;
    }
    if (side.luckyChantTurns > 0) {
      side.luckyChantTurns -= 1;
    }
    side.wideGuard = false;
    side.quickGuard = false;
    side.craftyShield = false;
    side.matBlock = false;
    if (side.tailwindTurns > 0) {
      side.tailwindTurns -= 1;
    }
    if ((side.auroraVeilTurns ?? 0) > 0) side.auroraVeilTurns = (side.auroraVeilTurns ?? 0) - 1;
  }

  field.ionDeluge = false;
  if ((field.fairyLockTurns ?? 0) > 0) field.fairyLockTurns = (field.fairyLockTurns ?? 0) - 1;
  if (field.trickRoomTurns > 0) {
    field.trickRoomTurns -= 1;
  }
  if ((field.wonderRoomTurns ?? 0) > 0) {
    field.wonderRoomTurns = (field.wonderRoomTurns ?? 0) - 1;
  }
  if ((field.magicRoomTurns ?? 0) > 0) {
    field.magicRoomTurns = (field.magicRoomTurns ?? 0) - 1;
  }
  if (field.weatherTurns > 0) {
    field.weatherTurns -= 1;
    if (field.weatherTurns === 0) {
      field.weather = "normal";
    }
  }
  if ((field.terrainTurns ?? 0) > 0) {
    field.terrainTurns = (field.terrainTurns ?? 0) - 1;
    if (field.terrainTurns === 0) field.terrain = "none";
  }
  if (field.gravityTurns > 0) {
    field.gravityTurns -= 1;
  }
  // Mud Sport / Water Sport do not expire by turn count in the recovered
  // implementation. They are removed when their source Pokemon switches out.
}

function abilityEquals(
  value: string | null | undefined,
  expected: string,
): boolean {
  return value?.toLowerCase() === expected.toLowerCase();
}

function isGrounded(
  pokemon: BattlePokemonState,
  types: readonly PokemonTypeId[],
  gravityActive = false,
  activeAbility?: string | null,
): boolean {
  if (gravityActive) return true;

  if (abilityEquals(activeAbility === undefined ? pokemon.mechanics?.ability : activeAbility, "Levitate")) {
    return false;
  }

  if ((pokemon.mechanics?.volatile?.magnetRiseTurns ?? 0) > 0) {
    return false;
  }

  return getCombinedTypeEffectiveness(
    PokemonTypeId.Ground,
    types,
  ) !== 0;
}

export function applySwitchInHazards(
  field: BattleFieldMechanicsState,
  sideIndex: 0 | 1,
  pokemon: BattlePokemonState,
  effectiveTypes: readonly PokemonTypeId[],
  random: StatusRandom,
  activeAbility?: string | null,
): HazardSwitchResult {
  const side = field.sides[sideIndex];
  let damage = 0;
  let appliedStatus: "poison" | "toxic" | null = null;
  let absorbedToxicSpikes = false;

  const grounded = isGrounded(
    pokemon,
    effectiveTypes,
    field.gravityTurns > 0,
    activeAbility,
  );

  if (
    grounded &&
    side.spikesLayers > 0 &&
    !pokemon.fainted
  ) {
    const factor = [
      0,
      0.125,
      0.1875,
      0.25,
    ][side.spikesLayers] ?? 0;

    const amount = Math.max(
      1,
      Math.trunc(pokemon.maxHp * factor),
    );
    damage += amount;
    applyBattleDamage(
      pokemon,
      amount,
    );
  }

  if (
    side.stealthRock &&
    !pokemon.fainted
  ) {
    const effectiveness =
      getCombinedTypeEffectiveness(
        PokemonTypeId.Rock,
        effectiveTypes,
      );

    const amount = Math.max(
      1,
      Math.trunc(
        pokemon.maxHp / 8 *
        effectiveness,
      ),
    );

    damage += amount;
    applyBattleDamage(
      pokemon,
      amount,
    );
  }

  if (grounded && side.stickyWeb === true && !pokemon.fainted &&
      pokemon.mechanics !== undefined &&
      !(pokemon.mechanics.item?.toLowerCase() === "heavy-duty boots" &&
        pokemon.mechanics.volatile?.embargo !== true)) {
    // Sticky Web obeys the effective ability after Neutralizing Gas.
    applyStatChange(pokemon.mechanics, "speed", -1, false, side, false, activeAbility);
  }

  if (
    grounded &&
    side.toxicSpikesLayers > 0 &&
    !pokemon.fainted &&
    pokemon.mechanics !== undefined
  ) {
    const types =
      effectiveTypes;

    if (types.includes(PokemonTypeId.Poison)) {
      side.toxicSpikesLayers = 0;
      absorbedToxicSpikes = true;
    } else if (
      !types.includes(PokemonTypeId.Steel) &&
      side.safeguardTurns <= 0
    ) {
      const status =
        side.toxicSpikesLayers >= 2
          ? "toxic"
          : "poison";

      const applied = applyMajorStatus(
        pokemon.mechanics.status,
        status,
        {
          maxHp: pokemon.maxHp,
          types,
          ability: activeAbility === undefined ? pokemon.mechanics.ability : activeAbility,
        },
        random,
      );

      if (applied) {
        appliedStatus = status;
      }
    }
  }

  return {
    damage,
    appliedStatus,
    absorbedToxicSpikes,
  };
}


export type BattleSideCondition =
  | "reflect"
  | "light-screen"
  | "safeguard"
  | "lucky-chant";

export function applySideCondition(
  field: BattleFieldMechanicsState,
  sideIndex: 0 | 1,
  condition: BattleSideCondition,
  sourceItem: string | null | undefined,
): boolean {
  const side = field.sides[sideIndex];

  if (condition === "reflect") {
    if (side.reflectTurns > 0) return false;
    // Legacy StatCutEffect uses m_turns-- <= 0, which makes a nominal
    // 5/8-turn wall persist for 6/9 field ticks including application round.
    side.reflectTurns =
      abilityEquals(sourceItem, "Light Clay")
        ? 9
        : 6;
    return true;
  }

  if (condition === "light-screen") {
    if (side.lightScreenTurns > 0) return false;
    side.lightScreenTurns =
      abilityEquals(sourceItem, "Light Clay")
        ? 9
        : 6;
    return true;
  }

  if (condition === "safeguard") {
    if (side.safeguardTurns > 0) return false;
    side.safeguardTurns = 5;
    return true;
  }

  if (side.luckyChantTurns > 0) return false;
  side.luckyChantTurns = 5;
  return true;
}

export function getScreenPowerMultiplier(
  field: BattleFieldMechanicsState | undefined,
  sideIndex: 0 | 1,
  special: boolean,
): number {
  if (field === undefined) return 1;

  const side = field.sides[sideIndex];
  if ((side.auroraVeilTurns ?? 0) > 0) return 0.5;
  if (special) {
    return side.lightScreenTurns > 0
      ? 0.5
      : 1;
  }

  return side.reflectTurns > 0
    ? 0.5
    : 1;
}

export function isSafeguardActive(
  field: BattleFieldMechanicsState | undefined,
  sideIndex: 0 | 1,
): boolean {
  return (
    field?.sides[sideIndex].safeguardTurns ??
    0
  ) > 0;
}

export function isLuckyChantActive(
  field: BattleFieldMechanicsState | undefined,
  sideIndex: 0 | 1,
): boolean {
  return (
    field?.sides[sideIndex].luckyChantTurns ??
    0
  ) > 0;
}


export function clearScreens(
  field: BattleFieldMechanicsState | undefined,
  sideIndex: 0 | 1,
): boolean {
  if (field === undefined) return false;

  const side = field.sides[sideIndex];
  const changed =
    side.reflectTurns > 0 ||
    side.lightScreenTurns > 0 || (side.auroraVeilTurns ?? 0) > 0;

  side.reflectTurns = 0;
  side.lightScreenTurns = 0;
  side.auroraVeilTurns = 0;
  return changed;
}


export function scheduleDelayedDamage(
  field: BattleFieldMechanicsState,
  targetParty: 0 | 1,
  turnsRemaining: number,
  damage: number,
  moveName: string,
): void {
  field.delayedDamage.push({
    targetParty,
    turnsRemaining: Math.max(
      1,
      Math.trunc(turnsRemaining),
    ),
    damage: Math.max(
      0,
      Math.trunc(damage),
    ),
    moveName,
  });
}

export function tickDelayedDamage(
  field: BattleFieldMechanicsState,
): readonly import("../battle-types.js").BattleDelayedDamageEvent[] {
  const ready:
    import("../battle-types.js").BattleDelayedDamageEvent[] = [];

  for (
    let index = field.delayedDamage.length - 1;
    index >= 0;
    index -= 1
  ) {
    const event = field.delayedDamage[index]!;
    event.turnsRemaining -= 1;

    if (event.turnsRemaining <= 0) {
      ready.push(event);
      field.delayedDamage.splice(
        index,
        1,
      );
    }
  }

  ready.reverse();
  return ready;
}


export function applyLegacyWeather(
  field: BattleFieldMechanicsState,
  weather: Exclude<BattleFieldMechanicsState["weather"], "normal">,
  sourceItem: string | null | undefined,
): void {
  // Extreme weather cannot be replaced by an ordinary weather move.
  if (field.extremeWeather) return;
  field.weather = weather;
  const extender =
    weather === "sun"
      ? "Heat Rock"
      : weather === "rain"
        ? "Damp Rock"
        : weather === "hail" || weather === "snow"
          ? "Icy Rock"
          : "Smooth Rock";
  field.weatherTurns =
    abilityEquals(sourceItem, extender)
      ? 8
      : 5;
}

export function applyTailwind(
  field: BattleFieldMechanicsState,
  sideIndex: 0 | 1,
): void {
  // TailwindEffect uses if (m_turns-- <= 0) from an initial 3,
  // so it survives the application tick plus three further field ticks.
  field.sides[sideIndex].tailwindTurns = 4;
}

export function applyGravity(
  field: BattleFieldMechanicsState,
): void {
  field.gravityTurns = 5;
}

export function applyTypeCut(
  field: BattleFieldMechanicsState,
  kind: "mud-sport" | "water-sport",
  sourcePokemonId: number,
): void {
  if (kind === "mud-sport") {
    field.mudSportTurns = Number.MAX_SAFE_INTEGER;
    field.mudSportSourcePokemonId = sourcePokemonId;
  } else {
    field.waterSportTurns = Number.MAX_SAFE_INTEGER;
    field.waterSportSourcePokemonId = sourcePokemonId;
  }
}

export function clearTypeCutsFromSource(
  field: BattleFieldMechanicsState | undefined,
  sourcePokemonId: number,
): void {
  if (field === undefined) return;

  if (
    field.mudSportSourcePokemonId ===
      sourcePokemonId
  ) {
    field.mudSportTurns = 0;
    field.mudSportSourcePokemonId = null;
  }
  if (
    field.waterSportSourcePokemonId ===
      sourcePokemonId
  ) {
    field.waterSportTurns = 0;
    field.waterSportSourcePokemonId = null;
  }
}

export function scheduleDelayedHealing(
  field: BattleFieldMechanicsState,
  targetParty: 0 | 1,
  turnsRemaining: number,
  fraction: number,
  moveName: string,
): void {
  field.delayedHealing.push({
    targetParty,
    turnsRemaining: Math.max(1, Math.trunc(turnsRemaining)),
    fraction: Math.max(0, fraction),
    moveName,
  });
}

export function tickDelayedHealing(
  field: BattleFieldMechanicsState,
): readonly import("../battle-types.js").BattleDelayedHealEvent[] {
  const ready:
    import("../battle-types.js").BattleDelayedHealEvent[] = [];

  for (
    let index = field.delayedHealing.length - 1;
    index >= 0;
    index -= 1
  ) {
    const event = field.delayedHealing[index]!;
    event.turnsRemaining -= 1;
    if (event.turnsRemaining <= 0) {
      ready.push(event);
      field.delayedHealing.splice(index, 1);
    }
  }

  ready.reverse();
  return ready;
}

export function clearHazards(
  field: BattleFieldMechanicsState | undefined,
  sideIndex: 0 | 1,
): boolean {
  if (field === undefined) return false;
  const side = field.sides[sideIndex];
  const changed =
    side.spikesLayers > 0 ||
    side.toxicSpikesLayers > 0 ||
    side.stealthRock || side.stickyWeb === true;
  side.spikesLayers = 0;
  side.toxicSpikesLayers = 0;
  side.stealthRock = false;
  side.stickyWeb = false;
  return changed;
}

/** PokéRogue terrains are globally exclusive; Terrain Extender applies 8 turns. */
export function applyPokerogueTerrain(
  field: BattleFieldMechanicsState,
  terrain: Exclude<NonNullable<BattleFieldMechanicsState["terrain"]>, "none">,
  sourceItem: string | null | undefined,
): void {
  field.terrain = terrain;
  field.terrainTurns = abilityEquals(sourceItem, "Terrain Extender") ? 8 : 5;
}

/** Target grounding for terrain. Uses active battle overrides, not original-only typing. */
export function isGroundedForTerrain(
  pokemon: BattlePokemonState,
  field: BattleFieldMechanicsState | undefined,
  /** Effective holder ability supplied by the authoritative battle field; explicit null is suppressed. */
  effectiveAbility?: string | null,
): boolean {
  const m = pokemon.mechanics;
  if (!m || pokemon.fainted) return false;
  const t = m.volatile?.typeOverride;
  const types = t == null ? [...m.types] : [t, ...(
    m.volatile?.typeOverrideSecondary == null ? [] : [m.volatile.typeOverrideSecondary])];
  for (const add of [m.volatile?.addedType, m.volatile?.addedTypeSecondary])
    if (add != null && !types.includes(add)) types.push(add);
  if ((field?.gravityTurns ?? 0) > 0 || m.volatile?.ingrain === true || m.volatile?.roosting === true) return true;
  if ((m.volatile?.magnetRiseTurns ?? 0) > 0) return false;
  if ((m.volatile?.telekinesisTurns ?? 0) > 0) return false;
  if (m.item?.toLowerCase() === "air balloon" && m.volatile?.embargo !== true) return false;
  if (m.volatile?.gastroAcid !== true &&
      abilityEquals(effectiveAbility === undefined ? m.ability : effectiveAbility, "Levitate")) return false;
  return !types.includes(PokemonTypeId.Flying);
}
