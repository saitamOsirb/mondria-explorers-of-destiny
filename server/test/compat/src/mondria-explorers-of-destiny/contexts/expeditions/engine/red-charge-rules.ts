// Reference: pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8.
// Shared cartridge policy; only explicitly gated profiles may enter the reducer.
export type RedChargeMode = "start" | "release" | "immediate";
export type RedChargeKind = "solar-beam" | "sky-attack" | "razor-wind" | "focus-punch" | "skull-bash" | "flying" | "bouncing" | "diving" | "digging";
export type RedChargeWeather = "clear" | "sunny" | "sandstorm" | "rain" | "hail" | "cloudy" | "fog" | "snow" | "other";
export type RedChargeTerrain = Readonly<{ isGround: boolean; isNormalTerrain: boolean }>;
export type RedChargeProfile = Readonly<{
  moveId: number;
  kind: RedChargeKind;
  basePp: number;
  secondary: Readonly<{ status: "flinch" | "paralysis"; chance: number }> | null;
}>;

const profile = (moveId: number, kind: RedChargeKind, basePp: number, secondary: RedChargeProfile["secondary"] = null): RedChargeProfile =>
  Object.freeze({ moveId, kind, basePp, secondary: secondary ? Object.freeze(secondary) : null });

// IDs and PP are internal indices from data/move/move_data.json, not national move IDs.
export const RED_CHARGE_PROFILES: readonly RedChargeProfile[] = Object.freeze([
  profile(151, "solar-beam", 9),
  profile(100, "sky-attack", 9, { status: "flinch", chance: 25 }),
  profile(60, "razor-wind", 13),
  profile(75, "focus-punch", 10),
  profile(348, "skull-bash", 15),
  profile(153, "flying", 12),
  profile(205, "bouncing", 11, { status: "paralysis", chance: 30 }),
  profile(156, "diving", 12),
  profile(8, "digging", 12),
]);

const profilesById = new Map(RED_CHARGE_PROFILES.map(p => [p.moveId, p]));
export function redChargeProfile(moveId: number): RedChargeProfile | undefined {
  return profilesById.get(moveId);
}

/** Terrain-dependent charges need an additional persisted leader-only gate. */
export function redTerrainChargeMove(moveId:number):boolean{return moveId===8||moveId===156;}
export function redLeaderChargeSupported(moveId:number,hasTerrainCharge=false):boolean {
  return !!redChargeProfile(moveId)&&(!redTerrainChargeMove(moveId)||hasTerrainCharge);
}

// Dig requires ground with normal terrain flags; Dive rejects ground.
// Callers must derive these predicates from actual terrain, not merely water sprites.
export function redChargeTerrainAllowed(kind: RedChargeKind, terrain: RedChargeTerrain): boolean {
  if (kind === "digging") return terrain.isGround && terrain.isNormalTerrain;
  if (kind === "diving") return !terrain.isGround;
  return true;
}

export function redChargeImmediate(kind: RedChargeKind, weather: RedChargeWeather): boolean {
  return kind === "solar-beam" && weather === "sunny";
}

// Original g*Modifier constants are Q8 2.0; adverse SolarBeam weather halves it.
export function redChargeReleaseMultiplierQ8(kind: RedChargeKind, weather: RedChargeWeather): number {
  return kind === "solar-beam" && (weather === "sandstorm" || weather === "rain" || weather === "hail") ? 256 : 512;
}

export type RedChargeHitPolicy = Readonly<{ allowed: boolean; multiplierQ8: number }>;

// sub_80571F0 and corresponding move actions. Nature Power is permitted against Dig
// only when the actual called move is Earthquake; caller supplies resolved identity.
// Magnitude uses fixed damage in the cartridge: its multiplier applies to that
// fixed amount, not to base power or a second ordinary damage calculation.
export function redChargeHitPolicy(kind: RedChargeKind | null, moveId: number, naturePowerCalledMoveId?: number): RedChargeHitPolicy {
  if (kind === "flying" || kind === "bouncing") {
    const allowed = moveId === 136 || moveId === 162 || moveId === 57 || moveId === 64;
    return { allowed, multiplierQ8: moveId === 162 || moveId === 57 ? 512 : 256 };
  }
  if (kind === "diving") {
    const allowed = moveId === 32 || moveId === 219;
    return { allowed, multiplierQ8: allowed ? 512 : 256 };
  }
  if (kind === "digging") {
    const allowed = moveId === 118 || moveId === 296 || (moveId === 119 && naturePowerCalledMoveId === 118);
    return { allowed, multiplierQ8: allowed ? 512 : 256 };
  }
  return { allowed: true, multiplierQ8: 256 };
}

/** Read the transient combat target's active charge from the original move ID.
 * Zero incoming ID denotes the pilot's ordinary/basic attack, never an exception. */
export function redIncomingChargePolicy(activeMoveId:number|undefined,incomingMoveId:number):RedChargeHitPolicy {
  return redChargeHitPolicy(activeMoveId===undefined?null:redChargeProfile(activeMoveId)?.kind??null,incomingMoveId);
}
