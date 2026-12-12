import { ClientOpcode } from "./opcodes.js";

export enum LegacyMovementDirection {
  Down = 0,
  Up = 1,
  Left = 2,
  Right = 3,
}

export function movementDirectionForClientOpcode(
  opcode: ClientOpcode,
): LegacyMovementDirection | null {
  switch (opcode) {
    case ClientOpcode.MoveDown:
      return LegacyMovementDirection.Down;
    case ClientOpcode.MoveUp:
      return LegacyMovementDirection.Up;
    case ClientOpcode.MoveLeft:
      return LegacyMovementDirection.Left;
    case ClientOpcode.MoveRight:
      return LegacyMovementDirection.Right;
    default:
      return null;
  }
}
