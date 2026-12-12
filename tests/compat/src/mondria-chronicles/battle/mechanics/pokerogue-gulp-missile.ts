import type { BattlePokemonState } from "../battle-types.js";
import { ensureVolatileState } from "./volatile-status-engine.js";

export type GulpMissilePrey = "arrokuda" | "pikachu";

/** PokéRogue b2c7c4d771d29efbf1f4f907db266946ca7fbc16:
 * GulpMissileTagAttr (move.ts), GulpMissileTag (battler-tags.ts).
 * The legacy battle state only has a species name, not an authoritative
 * species/form index; use the combat-local tag as the loaded-form proxy.
 */
export function loadGulpMissile(
  holder: BattlePokemonState, moveName: string, effectiveAbility: string | null,
): GulpMissilePrey | null {
  const mechanics = holder.mechanics;
  if (!mechanics || holder.fainted || holder.hp <= 0 ||
      holder.species.trim().toLowerCase() !== "cramorant" ||
      effectiveAbility?.trim().toLowerCase() !== "gulp missile" ||
      (moveName !== "Surf" && moveName !== "Dive") ||
      mechanics.volatile?.gulpMissilePrey != null) return null;
  const prey = holder.hp * 2 >= holder.maxHp ? "arrokuda" : "pikachu";
  ensureVolatileState(mechanics).gulpMissilePrey = prey;
  return prey;
}

/** A real direct hit consumes the tag once, including a fatal hit.
 * Underwater and substitute hits leave the loaded prey intact.
 */
export function consumeGulpMissileOnHit(
  holder: BattlePokemonState, attacker: BattlePokemonState,
  directHpDamage: number, hitSubstitute: boolean,
): GulpMissilePrey | null {
  const volatile = holder.mechanics?.volatile;
  const prey = volatile?.gulpMissilePrey;
  if (!volatile || !prey || holder === attacker || holder.id === attacker.id ||
      directHpDamage <= 0 || hitSubstitute ||
      holder.mechanics?.charge?.invulnerability === "dive") return null;
  volatile.gulpMissilePrey = null;
  return prey;
}

/** Presentation projection only. The loaded tag is the single source of
 * truth; the combatant's persistent species, Pokedex ID and form stay intact.
 */
export type GulpMissileBattleForm = "gulping" | "gorging";
export function gulpMissileBattleForm(holder:BattlePokemonState,pokedexNumber:number):GulpMissileBattleForm|undefined {
  if(pokedexNumber!==845||holder.species.trim().toLowerCase()!=="cramorant")return undefined;
  const prey=holder.mechanics?.volatile?.gulpMissilePrey;
  return prey==="arrokuda"?"gulping":prey==="pikachu"?"gorging":undefined;
}
