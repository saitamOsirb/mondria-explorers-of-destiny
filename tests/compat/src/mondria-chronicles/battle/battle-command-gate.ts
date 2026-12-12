import type {
  BattleAction,
  BattleQueueResult,
  BattleState,
} from "./battle-types.js";

export type SequencedBattleCommandAction =
  | {
      readonly kind: "move";
      readonly moveIndex: number;
    }
  | {
      readonly kind: "switch";
      readonly pokemonIndex: number;
    }
  | {
      readonly kind: "run";
    }
  | {
      readonly kind: "item";
      readonly itemId: number;
      readonly targetPokemonIndex?: number;
    };

export interface SequencedBattleCommand {
  readonly battleId: number;
  readonly turnId: number;
  readonly actionId: number;
  readonly action: SequencedBattleCommandAction;
}

export type BattleCommandRejectReason =
  | "battle-mismatch"
  | "turn-mismatch"
  | "invalid-action-id"
  | "duplicate-action"
  | "stale-action"
  | "engine-rejected"
  | "run-not-allowed";

export interface BattleCommandResult {
  readonly accepted: boolean;
  readonly reason: BattleCommandRejectReason | null;
  readonly expectedTurnId: number;
  readonly lastAcceptedActionId: number;
  readonly queueResult?: BattleQueueResult;
}

export function expectedBattleTurnId(
  state: BattleState,
  partyIndex: 0 | 1,
): number {
  return state.waitingReplacement[partyIndex]
    ? state.round
    : state.round + 1;
}

export function commandToBattleAction(
  command: SequencedBattleCommand,
): BattleAction | null {
  switch (command.action.kind) {
    case "move":
      return {
        kind: "move",
        moveIndex: command.action.moveIndex,
      };
    case "switch":
      return {
        kind: "switch",
        pokemonIndex: command.action.pokemonIndex,
      };
    case "item":
      return {
        kind: "item",
        itemId: command.action.itemId,
        ...(command.action
          .targetPokemonIndex ===
        undefined
          ? {}
          : {
              targetPokemonIndex:
                command.action
                  .targetPokemonIndex,
            }),
      };
    case "run":
      return null;
  }
}

export class BattleCommandGate {
  private lastAccepted = 0;

  public get lastAcceptedActionId(): number {
    return this.lastAccepted;
  }

  public validate(
    state: BattleState,
    partyIndex: 0 | 1,
    command: SequencedBattleCommand,
  ): BattleCommandRejectReason | null {
    if (command.battleId !== state.id) {
      return "battle-mismatch";
    }

    if (
      !Number.isInteger(command.actionId) ||
      command.actionId <= 0
    ) {
      return "invalid-action-id";
    }

    if (command.actionId === this.lastAccepted) {
      return "duplicate-action";
    }

    if (command.actionId < this.lastAccepted) {
      return "stale-action";
    }

    if (
      command.turnId !==
      expectedBattleTurnId(
        state,
        partyIndex,
      )
    ) {
      return "turn-mismatch";
    }

    return null;
  }

  public accept(
    command: SequencedBattleCommand,
  ): void {
    this.lastAccepted =
      command.actionId;
  }

  public result(
    state: BattleState,
    partyIndex: 0 | 1,
    accepted: boolean,
    reason: BattleCommandRejectReason | null,
    queueResult?: BattleQueueResult,
  ): BattleCommandResult {
    return {
      accepted,
      reason,
      expectedTurnId:
        expectedBattleTurnId(
          state,
          partyIndex,
        ),
      lastAcceptedActionId:
        this.lastAccepted,
      ...(queueResult === undefined
        ? {}
        : { queueResult }),
    };
  }
}
