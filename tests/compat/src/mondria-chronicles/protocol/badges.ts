import {
  ServerOpcode,
} from "./opcodes.js";
import {
  LegacyPacketWriter,
} from "./writer.js";
import {
  frameLegacyBody,
} from "./frame.js";

export function buildBadgesInitFrame(
  badgeData: string,
): Uint8Array {
  const body =
    new LegacyPacketWriter(
      ServerOpcode.BadgesPacket,
    )
      .writeInt32(0)
      .writeString(badgeData)
      .finishBody();

  return frameLegacyBody(body);
}

export function buildBadgeAddedFrame(
  badgeId: number,
): Uint8Array {
  const body =
    new LegacyPacketWriter(
      ServerOpcode.BadgesPacket,
    )
      .writeInt32(1)
      .writeInt32(badgeId)
      .finishBody();

  return frameLegacyBody(body);
}

/** Modes 2 and 3 extend the existing badge packet without changing legacy modes. */
export function buildLeagueTrophiesInitFrame(
  regions: readonly ("kanto" | "johto")[],
): Uint8Array {
  return frameLegacyBody(new LegacyPacketWriter(ServerOpcode.BadgesPacket)
    .writeInt32(2)
    .writeString(regions.join(","))
    .finishBody());
}

export function buildLeagueTrophyAddedFrame(
  region: "kanto" | "johto",
): Uint8Array {
  return frameLegacyBody(new LegacyPacketWriter(ServerOpcode.BadgesPacket)
    .writeInt32(3)
    .writeString(region)
    .finishBody());
}
