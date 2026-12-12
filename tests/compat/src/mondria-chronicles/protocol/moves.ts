import {
  frameLegacyBody,
} from "./frame.js";
import {
  ServerOpcode,
} from "./opcodes.js";
import {
  LegacyPacketWriter,
} from "./writer.js";

function frame(
  writer: LegacyPacketWriter,
): Uint8Array {
  return frameLegacyBody(
    writer.finishBody(),
  );
}

export function buildMoveLearnLevelFrame(
  pokemonIndex: number,
  moveName: string,
  detailsJson?: string,
): Uint8Array {
  const writer = new LegacyPacketWriter(ServerOpcode.MoveLearnLevel)
    .writeInt32(pokemonIndex).writeString(moveName);
  if (detailsJson !== undefined) writer.writeString(detailsJson);
  return frame(writer);
}

export function buildMoveLearnTmFrame(
  pokemonIndex: number,
  moveIndex: number,
  moveName: string,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(
      ServerOpcode.MoveLearnTm,
    )
      .writeInt32(pokemonIndex)
      .writeInt32(moveIndex)
      .writeString(moveName),
  );
}

export function buildMoveRetutorFrame(
  payload: string,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(
      ServerOpcode.MoveRetutor,
    ).writeString(payload),
  );
}

export function buildMoveInfoFrame(
  kind: string,
  payload: string,
): Uint8Array {
  return frame(
    new LegacyPacketWriter(
      ServerOpcode.SendInfo,
    )
      .writeString(kind)
      .writeString(payload),
  );
}
