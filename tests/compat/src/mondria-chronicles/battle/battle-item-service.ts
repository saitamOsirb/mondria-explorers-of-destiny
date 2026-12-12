import type {
  BattleState,
} from "./battle-types.js";

export type BattleItemExecutionOutcome =
  | "continue"
  | "capture";

export interface BattleItemSnapshot {
  readonly itemId: number;
  readonly name: string;
  readonly quantity: number;
  readonly kind:
    | "poke-ball"
    | "item";
  readonly usable: boolean;
}

export interface BattleItemHandler {
  /**
   * Validation runs while the action is queued. Inventory ownership, battle
   * restrictions and item targeting belong here, outside BattleEngine.
   */
  readonly canUse: (
    state: BattleState,
    partyIndex: 0 | 1,
    itemId: number,
    targetPokemonIndex?: number,
  ) => boolean;

  /**
   * Execution runs in turn order. The handler owns inventory consumption and
   * item-specific side effects. BattleEngine only understands whether battle
   * continues or ended through a successful wild capture.
   */
  readonly execute: (
    state: BattleState,
    partyIndex: 0 | 1,
    itemId: number,
    targetPokemonIndex?: number,
  ) => BattleItemExecutionOutcome;

  /**
   * Optional authoritative inventory projection for the web battle UI.
   * This exposes only battle-relevant items and never grants permission by
   * itself; canUse() remains the final server-side gate.
   */
  readonly listAvailable?: (
    state: BattleState,
    partyIndex: 0 | 1,
  ) => readonly BattleItemSnapshot[];
}
