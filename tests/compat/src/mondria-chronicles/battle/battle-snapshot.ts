import { shinyVariantFields } from "../world/pokemon-shiny.js";
import {gulpMissileBattleForm,type GulpMissileBattleForm} from "./mechanics/pokerogue-gulp-missile.js";
import {
  getActivePokemon,
  type BattleEndReason,
  type BattleKind,
  type BattleMajorStatusKind,
  type BattlePokemonState,
  type BattleState,
} from "./battle-types.js";
import {
  expectedBattleTurnId,
} from "./battle-command-gate.js";
import type {
  BattleItemSnapshot,
} from "./battle-item-service.js";
import {
  validateMoveSelection,
  type MoveSelectionBlockReason,
} from "./mechanics/move-selection-lock-engine.js";

export interface BattlePokemonPresentation {
  readonly partyIndex: number;
  /** Updated progression level; combat mechanics stay fixed for the active turn. */
  readonly level?: number;
  readonly gender: number;
  readonly exp: number;
  readonly currentLevelExp: number;
  readonly nextLevelExp: number;
  readonly pokedexNumber: number;
  readonly shiny: boolean;
  readonly shinyVariant?: import("../world/pokemon-shiny.js").ShinyVariant;
}

export interface BattleSnapshotOptions {
  /** Intermediate presentation snapshot; the synchronous turn is still resolving. */
  readonly resolvingMove?: boolean;
  readonly biome?: string | null;
  readonly presentationBySide?: readonly [
    readonly BattlePokemonPresentation[],
    readonly BattlePokemonPresentation[],
  ];
  readonly bagItems?: readonly BattleItemSnapshot[];
  readonly safariBattle?: boolean;
}

export interface BattleActiveSnapshot {
  readonly activeIndex: number;
  readonly pokemonId: number;
  readonly species: string;
  readonly hp: number;
  readonly maxHp: number;
  readonly fainted: boolean;
  readonly status: BattleMajorStatusKind;
  readonly level: number;
  readonly gender: number;
  readonly exp: number;
  readonly currentLevelExp: number;
  readonly nextLevelExp: number;
  readonly pokedexNumber: number;
  readonly shiny: boolean;
  readonly shinyVariant?: import("../world/pokemon-shiny.js").ShinyVariant;
  readonly battleForm?: GulpMissileBattleForm;
}

export type BattleMoveLockReason =
  | MoveSelectionBlockReason
  | "no-pp"
  | "input-locked"
  | "replacement-required"
  | "recharge"
  | "charge";

export interface BattleMoveSnapshot {
  readonly index: number;
  readonly id: number;
  readonly name: string;
  readonly typeId: number;
  readonly pp: number;
  readonly maxPp: number;
  readonly enabled: boolean;
  readonly lockReason: BattleMoveLockReason | null;
}

export interface BattlePartyPokemonSnapshot
  extends BattleActiveSnapshot {
  readonly partyIndex: number;
  readonly active: boolean;
}

export interface BattleAuthoritativeSnapshot {
  readonly battleId: number;
  readonly serverSequence: number;
  readonly round: number;
  readonly turnId: number;
  readonly kind: BattleKind;
  readonly biome?: string | null;
  readonly safariBattle?: boolean;
  readonly playerParty: 0 | 1;
  readonly finished: boolean;
  readonly winner: -1 | 0 | 1 | null;
  readonly endReason: BattleEndReason | null;
  readonly waitingReplacement: boolean;
  readonly inputLocked: boolean;
  readonly inputLockReason: BattleMoveLockReason | null;
  readonly canRun: boolean;
  readonly canUseBag: boolean;
  readonly sides: readonly [
    BattleActiveSnapshot,
    BattleActiveSnapshot,
  ];
  readonly pp: readonly [
    number,
    number,
    number,
    number,
  ];
  readonly moves: readonly [
    BattleMoveSnapshot,
    BattleMoveSnapshot,
    BattleMoveSnapshot,
    BattleMoveSnapshot,
  ];
  readonly party: readonly BattlePartyPokemonSnapshot[];
  readonly bagItems: readonly BattleItemSnapshot[];
}

function presentationFor(
  options: BattleSnapshotOptions,
  partyIndex: 0 | 1,
  slotIndex: number,
): BattlePokemonPresentation | null {
  const entries =
    options.presentationBySide?.[
      partyIndex
    ] ?? [];

  for (const entry of entries) {
    if (entry.partyIndex === slotIndex) {
      return entry;
    }
  }

  return null;
}

function snapshotPokemon(
  pokemon: BattlePokemonState,
  slotIndex: number,
  presentation: BattlePokemonPresentation | null,
): Omit<BattleActiveSnapshot, "activeIndex"> {
  const battleForm=gulpMissileBattleForm(pokemon,presentation?.pokedexNumber??0);
  return {
    ...(battleForm===undefined?{}:{battleForm}),
    pokemonId: pokemon.id,
    species: pokemon.species,
    hp: pokemon.hp,
    maxHp: pokemon.maxHp,
    fainted:
      pokemon.fainted ||
      pokemon.hp <= 0,
    status:
      pokemon.mechanics?.status.kind ??
      "none",
    level:
      presentation?.level ??
      pokemon.mechanics?.level ??
      0,
    gender:
      presentation?.gender ?? -1,
    exp:
      presentation?.exp ?? 0,
    currentLevelExp:
      presentation?.currentLevelExp ?? 0,
    nextLevelExp:
      presentation?.nextLevelExp ?? 0,
    pokedexNumber:
      presentation?.pokedexNumber ?? 0,
    shiny:
      presentation?.shiny ?? false,
    ...shinyVariantFields(presentation?.shiny === true, presentation?.shinyVariant),
  };
}

function activeSnapshot(
  state: BattleState,
  partyIndex: 0 | 1,
  options: BattleSnapshotOptions,
): BattleActiveSnapshot {
  const party = state.parties[partyIndex];
  const pokemon =
    getActivePokemon(
      state,
      partyIndex,
    );
  const presentation =
    presentationFor(
      options,
      partyIndex,
      party.activeIndex,
    );

  return {
    activeIndex: party.activeIndex,
    ...snapshotPokemon(
      pokemon,
      party.activeIndex,
      presentation,
    ),
  };
}

function globalInputLockReason(
  state: BattleState,
  playerParty: 0 | 1,
): BattleMoveLockReason | null {
  if (
    state.waitingReplacement[
      playerParty
    ]
  ) {
    return "replacement-required";
  }

  const active =
    getActivePokemon(
      state,
      playerParty,
    );
  const volatile =
    active.mechanics?.volatile;

  if (
    (volatile?.rechargeTurns ?? 0) >
    0
  ) {
    return "recharge";
  }

  if (
    (
      active.mechanics?.charge
        ?.turnsRemaining ?? 0
    ) > 0
  ) {
    return "charge";
  }

  if (
    state.finished ||
    state.queued[
      playerParty
    ] !== null
  ) {
    return "input-locked";
  }

  return null;
}

function moveSnapshot(
  state: BattleState,
  playerParty: 0 | 1,
  pokemon: BattlePokemonState,
  moveIndex: number,
  inputLockReason: BattleMoveLockReason | null,
): BattleMoveSnapshot {
  const slot =
    pokemon.moves[
      moveIndex
    ];

  if (slot == null) {
    return {
      index: moveIndex,
      id: 0,
      name: "",
      typeId: -1,
      pp: 0,
      maxPp: 0,
      enabled: false,
      lockReason: "no-pp",
    };
  }

  let lockReason:
    BattleMoveLockReason | null =
      inputLockReason;

  if (
    lockReason === null &&
    slot.pp <= 0
  ) {
    lockReason = "no-pp";
  }

  if (lockReason === null) {
    const selection =
      validateMoveSelection(
        state,
        playerParty,
        pokemon,
        moveIndex,
      );

    if (!selection.allowed) {
      lockReason =
        selection.reason;
    }
  }

  return {
    index: moveIndex,
    id: slot.definition.id,
    name: slot.definition.name,
    typeId:
      slot.definition.typeId ??
      -1,
    pp: slot.pp,
    maxPp: slot.maxPp,
    enabled:
      lockReason === null,
    lockReason,
  };
}

function partySnapshot(
  state: BattleState,
  playerParty: 0 | 1,
  options: BattleSnapshotOptions,
): readonly BattlePartyPokemonSnapshot[] {
  const party =
    state.parties[
      playerParty
    ];
  const result:
    BattlePartyPokemonSnapshot[] =
      [];

  for (
    let index = 0;
    index < party.pokemon.length;
    index += 1
  ) {
    const pokemon =
      party.pokemon[index];

    if (pokemon == null) {
      continue;
    }

    result.push({
      partyIndex: index,
      active:
        index ===
        party.activeIndex,
      activeIndex:
        party.activeIndex,
      ...snapshotPokemon(
        pokemon,
        index,
        presentationFor(
          options,
          playerParty,
          index,
        ),
      ),
    });
  }

  return result;
}

export function createBattleSnapshot(
  state: BattleState,
  playerParty: 0 | 1,
  serverSequence = 0,
  options: BattleSnapshotOptions = {},
): BattleAuthoritativeSnapshot {
  const active =
    getActivePokemon(
      state,
      playerParty,
    );

  const inputLockReason = options.resolvingMove === true
    ? "input-locked"
    : globalInputLockReason(
      state,
      playerParty,
    );

  const moves = [
    moveSnapshot(
      state,
      playerParty,
      active,
      0,
      inputLockReason,
    ),
    moveSnapshot(
      state,
      playerParty,
      active,
      1,
      inputLockReason,
    ),
    moveSnapshot(
      state,
      playerParty,
      active,
      2,
      inputLockReason,
    ),
    moveSnapshot(
      state,
      playerParty,
      active,
      3,
      inputLockReason,
    ),
  ] as const;

  const bagItems =
    options.bagItems ?? [];

  return {
    battleId: state.id,
    serverSequence,
    round: state.round,
    turnId:
      expectedBattleTurnId(
        state,
        playerParty,
      ),
    kind: state.kind,
    biome: options.biome ?? state.biome ?? null,
    safariBattle: options.safariBattle === true,
    playerParty,
    finished: state.finished,
    winner: state.winner,
    endReason:
      state.endReason ?? null,
    waitingReplacement:
      state.waitingReplacement[
        playerParty
      ],
    inputLocked:
      options.resolvingMove === true || state.finished ||
      state.queued[
        playerParty
      ] !== null,
    inputLockReason,
    canRun:
      state.kind === "wild" &&
      inputLockReason === null,
    canUseBag:
      inputLockReason === null &&
      bagItems.some(
        (item) =>
          item.usable &&
          item.quantity > 0,
      ),
    sides: [
      activeSnapshot(
        state,
        0,
        options,
      ),
      activeSnapshot(
        state,
        1,
        options,
      ),
    ],
    pp: [
      active.moves[0]?.pp ?? 0,
      active.moves[1]?.pp ?? 0,
      active.moves[2]?.pp ?? 0,
      active.moves[3]?.pp ?? 0,
    ],
    moves,
    party:
      partySnapshot(
        state,
        playerParty,
        options,
      ),
    bagItems,
  };
}
