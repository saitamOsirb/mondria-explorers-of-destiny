/** Public, serializable Dungeon view contract. Never includes seed, secret
 * rooms, unexplored cells, hidden traps or AI memory.
 * Projection and visibility logic are owned by Explorers, not shared.
 */
import type {
  DungeonEncounterState, DungeonBagEntry, DungeonEnemy, DungeonGroundItem, DungeonHero, DungeonStatus,
} from "./mystery-dungeon-contract.js";

export type DungeonClientEnemy = Pick<
  DungeonEnemy, "id" | "x" | "y" | "hp" | "maxHp" | "attack" | "defense" | "speciesId" | "boss"
>;

/** Team HUD metadata has no positions and never changes the fog projection. */
export interface DungeonTeamMember {
 readonly role:"companion"|"player";
 readonly playerId?:number;
 readonly speciesId:number;
 readonly dungeonLevel:number;
 readonly dungeonExperience:number;
 readonly expLevelStart?:number;
 readonly expNextLevel?:number|null;
 readonly hp?:number;
 readonly maxHp?:number;
}
export interface DungeonClientView {
  readonly version: 1;
  readonly wallActorsEnabled?:true;
  readonly runId: string;
  readonly dungeonId: string;
  readonly status: DungeonStatus;
  readonly floorNumber: number;
  readonly totalFloors: number;
  readonly turn: number;
  readonly revision: number;
  readonly belly: number;
  readonly hero: DungeonHero;
  readonly teamProgress?:readonly DungeonTeamMember[];
  /** Null means authoritative companion not currently visible. Absent = legacy. */
  readonly companionPosition?:{readonly x:number;readonly y:number}|null;
  readonly floor: {
    readonly width: number;
    readonly height: number;
    /** ? = unexplored; # = visible wall; . = floor; > = stairs; w = water; l = lava. Liquid traversal is opt-in; the restricted leader wall pilot may disclose a leader on #. */
    readonly rows: readonly string[];
  };
  readonly visibleEnemies: readonly DungeonClientEnemy[];
  readonly visibleItems: readonly DungeonGroundItem[];
  /** Only disclosed after the rescue NPC enters the hero's real field of view. */
  readonly rescueTarget?: { readonly x: number; readonly y: number } & (
    | { readonly speciesId: 10; readonly id: "caterpie" }
    | { readonly speciesId: 81; readonly id: "magnemite" }
    | { readonly speciesId: 50; readonly id: "diglett" }
    | { readonly speciesId: 11; readonly id: "metapod" }
    | { readonly speciesId: 189; readonly id: "jumpluff" }
    | { readonly speciesId: 275; readonly id: "shiftry" }
    | { readonly speciesId: 178; readonly id: "xatu" }
  );
  readonly encounter?: { readonly id: DungeonEncounterState["id"]; readonly step: number; readonly totalSteps: 3 };
  readonly rescueAssistant?: { readonly x: number; readonly y: number } & (
    | { readonly id: "magnemite"; readonly speciesId: 81 }
    | { readonly id: "zapdos"; readonly speciesId: 145 }
    | { readonly id: "moltres"; readonly speciesId: 146 }
    | { readonly id: "articuno"; readonly speciesId: 144 }
  );
  /** Shiftry is disclosed only during the abduction and in real field of view. */
  readonly rescueCaptive?: { readonly id: "shiftry"; readonly speciesId: 275; readonly x: number; readonly y: number };
  /** Noncombatant visitors are projected independently through fog. */
  readonly rescueVisitors?: readonly ({ readonly x: number; readonly y: number } & (
    | { readonly id: "alakazam"; readonly speciesId: 65 }
    | { readonly id: "charizard"; readonly speciesId: 6 }
    | { readonly id: "tyranitar"; readonly speciesId: 248 }
  ))[];
  readonly bag: readonly DungeonBagEntry[];
}
