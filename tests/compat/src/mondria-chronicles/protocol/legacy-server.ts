import {
  LegacyFrameDecoder,
  LegacyPacketReader,
  LegacyPacketWriter,
  ServerOpcode,
  frameLegacyBody,
  type LegacyFrameConsumer,
} from "./index.js";

/** Stateless packet primitives plus one incremental decoder per connection. */
export class LegacyServerProtocol {
  private readonly inbound = new LegacyFrameDecoder();

  public receive(chunk: Uint8Array, consume: LegacyFrameConsumer): number {
    return this.inbound.push(chunk, consume);
  }

  public reader(payload: Uint8Array): LegacyPacketReader {
    return new LegacyPacketReader(payload);
  }

  public encode(opcode: ServerOpcode, write?: (packet: LegacyPacketWriter) => void): Uint8Array {
    const packet = new LegacyPacketWriter(opcode);
    write?.(packet);
    return frameLegacyBody(packet.finishBody());
  }
}
