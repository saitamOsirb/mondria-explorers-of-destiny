import { resolveFieldBattleAbility } from "./pokerogue-ability-events.js";
import type {
  BattlePokemonMechanicsState,
  BattlePokemonState,
  BattleState,
} from "../battle-types.js";
import {
  ensureVolatileState,
  type VolatileRandom,
} from "./volatile-status-engine.js";

function normalizeMoveName(
  name: string,
): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function getMoveName(
  pokemon: BattlePokemonState,
  moveIndex: number,
): string | null {
  if (
    !Number.isInteger(moveIndex) ||
    moveIndex < 0 ||
    moveIndex >= pokemon.moves.length
  ) {
    return null;
  }

  return (
    pokemon.moves[moveIndex]
      ?.definition.name ??
    null
  );
}

export function rememberSelectedMove(
  pokemon: BattlePokemonState,
  moveIndex: number,
  selectedMoveId?: number,
): void {
  const mechanics =
    pokemon.mechanics;
  if (
    mechanics === undefined ||
    moveIndex < 0 ||
    moveIndex >= pokemon.moves.length
  ) {
    return;
  }

  const volatile =
    ensureVolatileState(
      mechanics,
    );

  volatile.lastMoveIndex =
    moveIndex;
  volatile.lastMoveId = selectedMoveId ?? pokemon.moves[moveIndex]?.definition.id ?? null;

  if (volatile.tormentActive) {
    volatile.tormentMoveIndex =
      moveIndex;
  }
}

export function applyTorment(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics =
    pokemon.mechanics;
  if (mechanics === undefined) {
    return false;
  }

  const volatile =
    ensureVolatileState(
      mechanics,
    );

  if (volatile.tormentActive) {
    return false;
  }

  volatile.tormentActive =
    true;
  volatile.tormentMoveIndex =
    volatile.lastMoveIndex;
  return true;
}

export function applyEncore(
  pokemon: BattlePokemonState,
  random: VolatileRandom,
): boolean {
  const mechanics =
    pokemon.mechanics;
  if (mechanics === undefined) {
    return false;
  }

  const volatile =
    ensureVolatileState(
      mechanics,
    );

  if (
    volatile.lastMoveIndex < 0 ||
    volatile.encoreTurns > 0
  ) {
    return false;
  }

  volatile.encoreMoveIndex =
    volatile.lastMoveIndex;
  volatile.encoreTurns =
    random.nextInt(5) + 5;
  return true;
}

export function applyDisable(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics =
    pokemon.mechanics;
  if (mechanics === undefined) {
    return false;
  }

  const volatile =
    ensureVolatileState(
      mechanics,
    );

  if (
    volatile.lastMoveIndex < 0 ||
    volatile.disableTurns > 0
  ) {
    return false;
  }

  volatile.disableMoveIndex =
    volatile.lastMoveIndex;
  volatile.disableTurns = 5;
  return true;
}

export function applyImprison(
  pokemon: BattlePokemonState,
): boolean {
  const mechanics =
    pokemon.mechanics;
  if (mechanics === undefined) {
    return false;
  }

  const volatile =
    ensureVolatileState(
      mechanics,
    );

  if (volatile.imprisoned) {
    return false;
  }

  volatile.imprisoned = true;
  return true;
}

export type MoveSelectionBlockReason =
  | "encore"
  | "disable"
  | "torment"
  | "imprison"
  | "gorilla-tactics";

export interface MoveSelectionResult {
  readonly allowed: boolean;
  readonly reason:
    MoveSelectionBlockReason | null;
}

function isMoveSharedWithOpponent(
  state: BattleState,
  partyIndex: 0 | 1,
  selectedMoveName: string,
): boolean {
  const opponentParty:
    0 | 1 =
    partyIndex === 0
      ? 1
      : 0;

  const opponent =
    state.parties[
      opponentParty
    ].pokemon[
      state.parties[
        opponentParty
      ].activeIndex
    ];

  if (opponent == null) {
    return false;
  }

  const selected =
    normalizeMoveName(
      selectedMoveName,
    );

  for (
    let index = 0;
    index < opponent.moves.length;
    index += 1
  ) {
    const move =
      opponent.moves[index];

    if (
      move != null &&
      normalizeMoveName(
        move.definition.name,
      ) === selected
    ) {
      return true;
    }
  }

  return false;
}

export function validateMoveSelection(
  state: BattleState,
  partyIndex: 0 | 1,
  pokemon: BattlePokemonState,
  moveIndex: number,
): MoveSelectionResult {
  const mechanics =
    pokemon.mechanics;
  if (mechanics === undefined) {
    return {
      allowed: true,
      reason: null,
    };
  }

  const volatile =
    mechanics.volatile;

  if (volatile === undefined) {
    return {
      allowed: true,
      reason: null,
    };
  }

  // Gorilla Tactics: after the first executed move, the user is locked
  // into that move until it leaves the field or loses the active ability.
  // Unlike Encore this is an ability lock, without a turn countdown.
  if (resolveFieldBattleAbility(state, pokemon)?.toLowerCase() === "gorilla tactics" &&
      volatile.lastMoveId !== null &&
      pokemon.moves[moveIndex]?.definition.id !== volatile.lastMoveId) {
    return { allowed: false, reason: "gorilla-tactics" };
  }

  if (
    volatile.encoreTurns > 0 &&
    volatile.encoreMoveIndex >= 0 &&
    moveIndex !==
      volatile.encoreMoveIndex
  ) {
    return {
      allowed: false,
      reason: "encore",
    };
  }

  if (
    volatile.disableTurns > 0 &&
    volatile.disableMoveIndex ===
      moveIndex
  ) {
    return {
      allowed: false,
      reason: "disable",
    };
  }

  if (
    volatile.tormentActive &&
    volatile.tormentMoveIndex >= 0 &&
    volatile.tormentMoveIndex ===
      moveIndex
  ) {
    return {
      allowed: false,
      reason: "torment",
    };
  }

  // Imprison is a self-applied effect: the opposing active Pokemon
  // cannot select moves also known by its user. The selected Pokemon's
  // own Imprison flag never restricts its moves.
  const opposingParty = state.parties[partyIndex === 0 ? 1 : 0];
  const opposingActive = opposingParty.pokemon[opposingParty.activeIndex];
  if (opposingActive?.mechanics?.volatile?.imprisoned && !opposingActive.fainted) {
    const name = getMoveName(pokemon, moveIndex);

    if (
      name !== null &&
      isMoveSharedWithOpponent(
        state,
        partyIndex,
        name,
      )
    ) {
      return {
        allowed: false,
        reason: "imprison",
      };
    }
  }

  return {
    allowed: true,
    reason: null,
  };
}

export function clearMoveSelectionLocks(
  mechanics: BattlePokemonMechanicsState,
): void {
  const volatile =
    mechanics.volatile;
  if (volatile === undefined) {
    return;
  }

  volatile.lastMoveIndex = -1;
  volatile.lastMoveId = null;
  volatile.tormentActive = false;
  volatile.tormentMoveIndex = -1;
  volatile.encoreMoveIndex = -1;
  volatile.encoreTurns = 0;
  volatile.disableMoveIndex = -1;
  volatile.disableTurns = 0;
  volatile.imprisoned = false;
}
