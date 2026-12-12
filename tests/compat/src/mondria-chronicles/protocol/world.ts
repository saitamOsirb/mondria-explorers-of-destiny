import { isPackedCharacterAppearance } from "./character-appearance.js";
import { frameLegacyBody } from "./frame.js";
import { LegacyMovementDirection } from "./movement.js";
import { ServerOpcode } from "./opcodes.js";
import { LegacyPacketWriter } from "./writer.js";

export interface LegacyWorldEntityRecord {
  readonly name: string;
  readonly id: number;
  readonly sprite: number;
  readonly x: number;
  readonly y: number;
  readonly direction: LegacyMovementDirection;
  readonly adminLevel: number;
  readonly pokemonSprite: number;
  readonly appearance?: number;
}

export enum LegacyWeather {
  Normal = 0,
  Rain = 1,
  Hail = 2,
  Sandstorm = 3,
  Fog = 4,
}

export type LegacyMapTransitionDirection = "n" | "u" | "d" | "l" | "r";

export function legacyFacingCode(
  direction: LegacyMovementDirection,
): string {
  switch (direction) {
    case LegacyMovementDirection.Down:
      return "D";
    case LegacyMovementDirection.Up:
      return "U";
    case LegacyMovementDirection.Left:
      return "L";
    case LegacyMovementDirection.Right:
      return "R";
  }
}

export function encodeLegacyWorldEntityRecord(
  entity: LegacyWorldEntityRecord,
): string {
  const hmType =
    entity.name
      .trim()
      .toUpperCase();

  if (
    hmType === "CUT_TREE" ||
    hmType === "HEADBUTT_TREE" ||
    hmType === "ROCKSMASH_ROCK" ||
    hmType === "STRENGTH_BOULDER" ||
    hmType === "WHIRLPOOL"
  ) {
    return [
      hmType,
      entity.id,
      entity.sprite,
      entity.x,
      entity.y,
    ].join(",");
  }

  return [
    entity.name,
    entity.id,
    entity.appearance && isPackedCharacterAppearance(entity.appearance)
      ? `${entity.sprite}~${entity.appearance}` : entity.sprite,
    entity.x,
    entity.y,
    legacyFacingCode(entity.direction),
    entity.adminLevel,
    entity.pokemonSprite,
  ].join(",");
}

export function buildPlayerMovementFrame(
  entityId: number,
  direction: LegacyMovementDirection,
): Uint8Array {
  const body = new LegacyPacketWriter(ServerOpcode.PlayerMovement)
    .writeInt32(entityId)
    .writeInt32(direction)
    .finishBody();

  return frameLegacyBody(body);
}

export function buildTeleportControlFrame(
  canMove: boolean,
): Uint8Array {
  const body =
    new LegacyPacketWriter(
      ServerOpcode.TeleportControl,
    )
      .writeBoolean(canMove)
      .finishBody();

  return frameLegacyBody(body);
}

export function buildUpdateCoordinatesFrame(
  x: number,
  y: number,
): Uint8Array {
  const body = new LegacyPacketWriter(ServerOpcode.UpdateCoords)
    .writeInt32(x)
    .writeInt32(y)
    .finishBody();

  return frameLegacyBody(body);
}

export function buildAddWorldEntityFrame(
  entity: LegacyWorldEntityRecord,
): Uint8Array {
  const body = new LegacyPacketWriter(ServerOpcode.AddPlayerMap)
    .writeString(encodeLegacyWorldEntityRecord(entity))
    .finishBody();

  return frameLegacyBody(body);
}

export function buildRemoveWorldEntityFrame(
  entityId: number,
): Uint8Array {
  const body = new LegacyPacketWriter(ServerOpcode.RemovePlayerMap)
    .writeInt32(entityId)
    .finishBody();

  return frameLegacyBody(body);
}

export function buildSetMapFrame(
  direction: LegacyMapTransitionDirection,
  mapX: number,
  mapY: number,
  weather: LegacyWeather,
  outdoorKanto = false,
): Uint8Array {
  const body = new LegacyPacketWriter(ServerOpcode.SetMapAndWeather)
    .writeString(direction)
    .writeInt32(mapX)
    .writeInt32(mapY)
    .writeInt32(weather)
    // Optional trailing world-clock phase (milliseconds into the four-hour cycle).
    .writeInt32(Date.now() % 14_400_000)
    .writeBoolean(outdoorKanto)
    .finishBody();

  return frameLegacyBody(body);
}

/** Standalone WeatherPacket uses one-based IDs; value 5 extends it to fog. */
export function buildWeatherChangeFrame(weather: LegacyWeather): Uint8Array {
  return frameLegacyBody(new LegacyPacketWriter(ServerOpcode.WeatherPacket)
    .writeInt32(weather + 1)
    .finishBody());
}

export function buildInitWorldEntitiesFrame(
  entities: readonly LegacyWorldEntityRecord[],
): Uint8Array {
  const payload =
    entities
      .map(
        (entity) =>
          encodeLegacyWorldEntityRecord(
            entity,
          ),
      )
      .join(",") +
    (
      entities.length > 0
        ? ","
        : ""
    );

  const body = new LegacyPacketWriter(ServerOpcode.InitPlayers)
    .writeString(payload)
    .finishBody();

  return frameLegacyBody(body);
}

export function buildMapTransitionFrames(
  direction: LegacyMapTransitionDirection,
  mapX: number,
  mapY: number,
  weather: LegacyWeather,
  x: number,
  y: number,
  entities:
    readonly LegacyWorldEntityRecord[],
  outdoorKanto = false,
): readonly Uint8Array[] {
  return [
    buildSetMapFrame(
      direction,
      mapX,
      mapY,
      weather,
      outdoorKanto,
    ),
    buildInitWorldEntitiesFrame(
      entities,
    ),
    buildUpdateCoordinatesFrame(
      x,
      y,
    ),
  ];
}

