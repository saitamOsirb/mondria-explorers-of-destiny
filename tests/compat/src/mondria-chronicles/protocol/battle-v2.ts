import { canonicalShinyVariant } from "../world/pokemon-shiny.js";
import {
  frameLegacyBody,
} from "./frame.js";
import {
  ServerOpcode,
} from "./opcodes.js";
import {
  LegacyPacketReader,
} from "./reader.js";
import {
  LegacyPacketWriter,
} from "./writer.js";
import type {
  BattleCommandRejectReason,
  SequencedBattleCommand,
} from "../battle/battle-command-gate.js";
import type {
  BattleAuthoritativeSnapshot,
} from "../battle/battle-snapshot.js";

const COMMAND_MOVE = 0;
const COMMAND_SWITCH = 1;
const COMMAND_RUN = 2;
const COMMAND_ITEM = 3;

const SNAPSHOT_UI_EXTENSION_V1 = 1;

export function readSequencedBattleCommand(
  reader: LegacyPacketReader,
): SequencedBattleCommand {
  const battleId =
    reader.readInt32();
  const turnId =
    reader.readInt32();
  const actionId =
    reader.readInt32();
  const kind =
    reader.readInt32();
  const value =
    reader.readInt32();

  const action =
    kind === COMMAND_MOVE
      ? {
          kind: "move" as const,
          moveIndex: value,
        }
      : kind === COMMAND_SWITCH
        ? {
            kind: "switch" as const,
            pokemonIndex: value,
          }
        : kind === COMMAND_RUN
          ? {
              kind: "run" as const,
            }
          : kind === COMMAND_ITEM
            ? {
                kind: "item" as const,
                itemId: value,
                ...(reader.remaining >= 4
                  ? {
                      targetPokemonIndex:
                        reader.readInt32(),
                    }
                  : {}),
              }
            : null;

  if (action === null) {
    throw new RangeError(
      `Unknown battle command kind: ${kind}`,
    );
  }

  return {
    battleId,
    turnId,
    actionId,
    action,
  };
}

export function buildBattleSnapshotFrame(
  snapshot: BattleAuthoritativeSnapshot,
): Uint8Array {
  const writer =
    new LegacyPacketWriter(
      ServerOpcode.BattleSnapshotV2,
    )
      .writeInt32(snapshot.battleId)
      .writeInt32(snapshot.serverSequence)
      .writeInt32(snapshot.round)
      .writeInt32(snapshot.turnId)
      .writeBoolean(snapshot.finished)
      .writeInt32(
        snapshot.winner ?? -2,
      )
      .writeString(
        snapshot.endReason ?? "",
      )
      .writeBoolean(
        snapshot.waitingReplacement,
      )
      .writeBoolean(
        snapshot.inputLocked,
      );

  for (const side of snapshot.sides) {
    writer
      .writeInt32(side.activeIndex)
      .writeInt32(side.pokemonId)
      .writeString(side.species)
      .writeInt32(side.hp)
      .writeInt32(side.maxHp)
      .writeBoolean(side.fainted)
      .writeString(side.status);
  }

  for (const pp of snapshot.pp) {
    writer.writeInt32(pp);
  }

  /*
   * Append-only extension. Historical V2 clients stop reading after PP and
   * therefore remain compatible; web clients can consume this presentation
   * projection when present.
   */
  writer
    .writeInt32(
      SNAPSHOT_UI_EXTENSION_V1,
    )
    .writeString(snapshot.kind)
    .writeInt32(
      snapshot.playerParty,
    )
    .writeString(
      snapshot.inputLockReason ??
        "",
    )
    .writeBoolean(
      snapshot.canRun,
    )
    .writeBoolean(
      snapshot.canUseBag,
    );

  for (const side of snapshot.sides) {
    writer
      .writeInt32(side.level)
      .writeInt32(side.gender)
      .writeInt32(side.exp)
      .writeInt32(
        side.currentLevelExp,
      )
      .writeInt32(
        side.nextLevelExp,
      )
      .writeInt32(
        side.pokedexNumber,
      )
      .writeBoolean(
        side.shiny,
      );
  }

  writer.writeInt32(
    snapshot.moves.length,
  );
  for (const move of snapshot.moves) {
    writer
      .writeInt32(move.index)
      .writeInt32(move.id)
      .writeString(move.name)
      .writeInt32(move.typeId)
      .writeInt32(move.pp)
      .writeInt32(move.maxPp)
      .writeBoolean(move.enabled)
      .writeString(
        move.lockReason ?? "",
      );
  }

  writer.writeInt32(
    snapshot.party.length,
  );
  for (
    const pokemon of
      snapshot.party
  ) {
    writer
      .writeInt32(
        pokemon.partyIndex,
      )
      .writeInt32(
        pokemon.pokemonId,
      )
      .writeString(
        pokemon.species,
      )
      .writeInt32(
        pokemon.hp,
      )
      .writeInt32(
        pokemon.maxHp,
      )
      .writeBoolean(
        pokemon.fainted,
      )
      .writeString(
        pokemon.status,
      )
      .writeInt32(
        pokemon.level,
      )
      .writeInt32(
        pokemon.gender,
      )
      .writeInt32(
        pokemon.exp,
      )
      .writeInt32(
        pokemon.currentLevelExp,
      )
      .writeInt32(
        pokemon.nextLevelExp,
      )
      .writeInt32(
        pokemon.pokedexNumber,
      )
      .writeBoolean(
        pokemon.shiny,
      )
      .writeBoolean(
        pokemon.active,
      );
  }

  writer.writeInt32(
    snapshot.bagItems.length,
  );
  for (
    const item of
      snapshot.bagItems
  ) {
    writer
      .writeInt32(item.itemId)
      .writeString(item.name)
      .writeInt32(item.quantity)
      .writeString(item.kind)
      .writeBoolean(item.usable);
  }

  // Optional trailing V2 metadata; older clients can stop at the bag list.
  writer.writeString(snapshot.biome ?? "");
  // Extension 1 preserves the historical shiny-only payload. Extension 2
  // adds one form code per existing actor, only when a loaded form exists.
  const actors = [...snapshot.sides, ...snapshot.party];
  const variants = actors.map(p => canonicalShinyVariant(p.shiny, p.shinyVariant));
  const forms = actors.map(p => p.pokedexNumber===845 && p.species.trim().toLowerCase()==="cramorant"
    ? p.battleForm==="gulping"?1:p.battleForm==="gorging"?2:0 : 0);
  if (forms.some(v => v !== 0)) {
    writer.writeInt32(2);
    for (const variant of variants) writer.writeInt32(variant);
    for (const form of forms) writer.writeInt32(form);
  } else if (variants.some(v => v !== 0)) {
    writer.writeInt32(1);
    for (const variant of variants) writer.writeInt32(variant);
  }

  return frameLegacyBody(
    writer.finishBody(),
  );
}

export function buildBattleActionRejectedFrame(
  reason: BattleCommandRejectReason,
  expectedTurnId: number,
  lastAcceptedActionId: number,
): Uint8Array {
  return frameLegacyBody(
    new LegacyPacketWriter(
      ServerOpcode.BattleActionRejectedV2,
    )
      .writeString(reason)
      .writeInt32(expectedTurnId)
      .writeInt32(lastAcceptedActionId)
      .finishBody(),
  );
}
