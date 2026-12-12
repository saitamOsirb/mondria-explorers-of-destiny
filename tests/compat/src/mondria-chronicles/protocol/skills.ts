import {
  frameLegacyBody,
} from "./frame.js";
import {
  ServerOpcode,
} from "./opcodes.js";
import {
  LegacyPacketWriter,
} from "./writer.js";

export interface LegacySkillLevels {
  readonly training: number;
  readonly breeding: number;
  readonly fishing: number;
  readonly coordinating: number;
}

/**
 * Construye el paquete histórico SKILL_LVL_UP.
 *
 * El Java original enviaba siempre cuatro enteros en este orden exacto:
 * Training, Breeding, Fishing y Coordinating.
 */
export function buildSkillLevelsFrame(
  levels: LegacySkillLevels,
): Uint8Array {
  return frameLegacyBody(
    new LegacyPacketWriter(
      ServerOpcode.SkillLevelUp,
    )
      .writeInt32(levels.training)
      .writeInt32(levels.breeding)
      .writeInt32(levels.fishing)
      .writeInt32(levels.coordinating)
      .finishBody(),
  );
}
