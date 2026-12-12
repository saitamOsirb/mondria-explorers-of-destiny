import type { CreatureId, Skill } from "./battle-arena-skill.js";
import type { ArenaPokemonProfile } from "./battle-arena-profile.js";

export type TeamId = "player" | "rival";

export interface Combatant {
  team: TeamId; creature: CreatureId; x: number; y: number; facing: number; hp: number;
  cooldowns: number[]; pp: number[]; invulnerable: number; shield: number; defenseStage: number; attackStage: number; specialAttackStage: number; specialDefenseStage: number; speedStage: number;
  burn: number; slow: number; stun: number; poison: number; toxicStage: number;
  sleep: number; paralysis: number; safeguard: number; mist: number; endure: number;
  regen: number; seeded: number; physicalScreen: number; specialScreen: number; healBlock: number;
  flashFire: boolean;
  reflectClass: "physical" | "special" | null; reflectWindow: number; dodgeCooldown: number; animation: "idle" | "run" | "attack" | "hurt" | "faint";
  animationLeft: number; distanceWalked: number;
  /** Arena-only match-scoped replicas, never edits original equipped move metadata. */
  copiedSkills: (Skill | null)[];
  /** The last real movement this actor successfully cast; observed by its rival only. */
  lastUsedSkill: Skill | null;
}

export interface ArenaPreparedFighter {
  readonly slot: number;
  readonly speciesId: string;
  readonly profile: ArenaPokemonProfile;
  readonly loadout: readonly (Skill | null)[];
  readonly startingHp: number;
  /** Last battlefield state, detached from and unrelated to world persistence. */
  stored: Combatant | null;
}
export interface ArenaRosterDescriptor {
  readonly slot: number;
  readonly species: string;
  readonly pokedexNumber: number;
  readonly level: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly active: boolean;
  readonly pp: readonly number[];
}
