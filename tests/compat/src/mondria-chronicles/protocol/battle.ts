import { frameLegacyBody } from "./frame.js";
import { ServerOpcode } from "./opcodes.js";
import { LegacyPacketWriter } from "./writer.js";

export interface LegacyBattleEnemyData {
  readonly partyIndex: number;
  readonly name: string;
  readonly level: number;
  readonly gender: number;
  readonly currentHp: number;
  readonly maxHp: number;
  readonly pokedexNumber: number;
  readonly shiny: boolean;
  readonly shinyVariant?: import("../world/pokemon-shiny.js").ShinyVariant;
}

export type LegacyBattleResult = 0 | 1 | 2;

function frame(writer: LegacyPacketWriter): Uint8Array {
  return frameLegacyBody(writer.finishBody());
}

export function buildBattleStartedFrame(
  wild: boolean,
  opponentCount: number,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.BattleStarted)
      .writeBoolean(wild)
      .writeInt32(opponentCount),
  );
}

export function buildBattleEnemyDataFrame(
  data: LegacyBattleEnemyData,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.ReceivePokemonData)
      .writeInt32(data.partyIndex)
      .writeString(data.name)
      .writeInt32(data.level)
      .writeInt32(data.gender)
      .writeInt32(data.currentHp)
      .writeInt32(data.maxHp)
      .writeInt32(data.pokedexNumber)
      .writeBoolean(data.shiny),
  );
}

export function buildBattleTrainerNameFrame(name: string): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.EnemyTrainerName)
      .writeString(name),
  );
}

export function buildBattleMoveRequestedFrame(): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.MoveRequested),
  );
}

export function buildBattleNoPpFrame(moveName: string): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.NoPpLeft)
      .writeString(moveName),
  );
}

export function buildBattlePpUpdateFrame(
  pp0: number,
  pp1: number,
  pp2: number,
  pp3: number,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.BattlePpUpdate)
      .writeInt32(pp0)
      .writeInt32(pp1)
      .writeInt32(pp2)
      .writeInt32(pp3),
  );
}

export function buildPokemonCurrentPpFrame(
  pokemonIndex: number,
  moveIndex: number,
  currentPp: number,
  maxPp: number,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.PokemonCurrentPp)
      .writeInt32(pokemonIndex)
      .writeInt32(moveIndex)
      .writeInt32(currentPp)
      .writeInt32(maxPp),
  );
}

export function buildBattleMoveUsedFrame(
  pokemonName: string,
  moveName: string,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.MoveUsed)
      .writeString(pokemonName)
      .writeString(moveName),
  );
}

export function buildBattleActiveHpFrame(
  side: 0 | 1,
  value: number,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.PokemonHp)
      .writeInt32(side)
      .writeString(`${side},${value}`),
  );
}

export function buildPartyPokemonHpFrame(
  pokemonIndex: number,
  currentHp: number,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.PokemonHpChange)
      .writeInt32(pokemonIndex)
      .writeInt32(currentHp),
  );
}

export function buildBattleFaintedFrame(
  pokemonName: string,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.PokemonFainted)
      .writeString(pokemonName),
  );
}

export function buildBattleSwitchRequestFrame(): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.SwitchRequest),
  );
}

export function buildBattleSwitchedPokemonFrame(
  trainerName: string,
  pokemonName: string,
  side: 0 | 1,
  partyIndex: number,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.SwitchedPokemon)
      .writeString(trainerName)
      .writeString(pokemonName)
      .writeInt32(side)
      .writeInt32(partyIndex),
  );
}

export function buildBattleRunFrame(success: boolean): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.BattleRunEvent)
      .writeBoolean(success),
  );
}

export function buildBattleResultFrame(
  result: LegacyBattleResult,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.BattleResult)
      .writeInt32(result),
  );
}

export function buildBattleStatusFrame(
  received: boolean,
  side: 0 | 1,
  pokemonName: string,
  statusName: string,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(
      received
        ? ServerOpcode.StatusReceived
        : ServerOpcode.StatusRemoved,
    )
      .writeInt32(side)
      .writeString(pokemonName)
      .writeString(statusName),
  );
}

export function buildBattleEarningsFrame(amount: number): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.BattleEarnings)
      .writeInt32(amount),
  );
}


export function buildBattleWonItemFrame(itemId: number): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.ItemWonBattle)
      .writeInt32(itemId),
  );
}

export function buildBattleExpFrame(
  species: string,
  expGain: number,
  expUntilNextLevel: number,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.ExpGained)
      .writeString(`${species},${expGain},${expUntilNextLevel}`),
  );
}

export function buildPokemonExpGainedFrame(
  pokemonIndex: number,
  expGain: number,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.PokemonExpGained)
      .writeInt32(pokemonIndex)
      .writeInt32(expGain),
  );
}

export function buildPokemonLevelChangeFrame(
  pokemonIndex: number,
  level: number,
  nextLevelExp: number,
  currentLevelExp: number,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.PokemonLevelChange)
      .writeString(
        `${pokemonIndex},${level},${nextLevelExp},${currentLevelExp}`,
      ),
  );
}

export interface BattleLevelUpDetails {
  readonly slot: number;
  readonly pokedex: number;
  /** HP, attack, defense, special attack, special defense, speed. */
  readonly before: readonly number[];
  readonly after: readonly number[];
}
export function buildBattleLevelUpFrame(
  species: string,
  level: number,
  details?: BattleLevelUpDetails,
): Uint8Array {
  const fields = [species,level];
  const suffix = details ? ","+[details.slot,details.pokedex,...details.before,...details.after].join(",") : "";
  return frame(
    new LegacyPacketWriter(ServerOpcode.PokemonLevelUp)
      .writeString(fields.join(",")+suffix),
  );
}

export function buildMoneyChangedFrame(
  absoluteMoney: number,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(ServerOpcode.MoneyChanged)
      .writeInt32(absoluteMoney),
  );
}
