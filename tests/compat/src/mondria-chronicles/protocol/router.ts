import { LegacyPacketReader } from "./reader.js";

export type OpcodeHandler<TContext> = (context: TContext, reader: LegacyPacketReader) => void;

/** Fixed 8-bit opcode table: O(1), allocation-free dispatch after registration. */
export class OpcodeRouter<TContext> {
  private readonly handlers: Array<OpcodeHandler<TContext> | undefined> = new Array(256);

  public register(opcode: number, handler: OpcodeHandler<TContext>): this {
    this.assertOpcode(opcode);
    if (this.handlers[opcode] !== undefined) {
      throw new Error(`Opcode ${opcode} is already registered`);
    }
    this.handlers[opcode] = handler;
    return this;
  }

  public has(opcode: number): boolean {
    return Number.isInteger(opcode) && opcode >= 0 && opcode <= 0xff && this.handlers[opcode] !== undefined;
  }

  public dispatch(opcode: number, context: TContext, payload: Uint8Array): boolean {
    if (!Number.isInteger(opcode) || opcode < 0 || opcode > 0xff) return false;
    const handler = this.handlers[opcode];
    if (handler === undefined) return false;
    handler(context, new LegacyPacketReader(payload));
    return true;
  }

  private assertOpcode(opcode: number): void {
    if (!Number.isInteger(opcode) || opcode < 0 || opcode > 0xff) {
      throw new RangeError(`Opcode must fit in one unsigned byte: ${opcode}`);
    }
  }
}
