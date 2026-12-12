import type { DungeonClientView } from "./dungeon-client-view.js";
import type { DungeonStageId } from "./dungeon-stages-catalog.js";
import type { DungeonEvent, DungeonHero, DungeonRun, DungeonStepResult } from "./mystery-dungeon-contract.js";

export interface TrustedDungeonAdmission {
  /** The caller MUST validate this ID against the authenticated owner's DB rows. */
  readonly individualId: string;
  readonly speciesId: number;
}

export interface NewDungeonRun {
  readonly runId: string;
  readonly seed: number;
  readonly floors?: number;
  readonly stageId?: DungeonStageId;
  readonly pokemon: TrustedDungeonAdmission;
}

/** Server-verified identities: no team slot, species or trainer ID comes from the turn packet. */
export interface TrustedDungeonCoopPokemon {
  readonly playerId: number;
  readonly individualId: string;
  readonly speciesId: number;
}

export interface DungeonCoopHero extends DungeonHero {
  readonly playerId: number;
}

export interface DungeonCoopExpedition {
  readonly instanceId: string;
  readonly stageId: DungeonStageId;
  /** Internal shared terrain/AI/items/seed, never sent directly to a browser. */
  readonly dungeon: DungeonRun;
  readonly heroes: readonly DungeonCoopHero[];
}

export type DungeonCoopStep = {
  readonly accepted: true;
  readonly expedition: DungeonCoopExpedition;
  readonly events: readonly DungeonEvent[];
} | {
  readonly accepted: false;
  readonly expedition: DungeonCoopExpedition;
  readonly reason: Extract<DungeonStepResult, { readonly accepted: false }>["reason"] |
    "not-member" | "fainted" | "team-not-ready";
};

export interface DungeonCoopClientView extends DungeonClientView {
  readonly instanceId: string;
  readonly playerId: number;
  readonly allies: readonly Pick<DungeonCoopHero,
    "playerId" | "x" | "y" | "speciesId" | "hp" | "maxHp">[];
}
