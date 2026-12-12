const DEFAULT_CAPACITY = 64;

/** Browser-safe writer matching Java DataOutputStream / Netty ChannelBuffer big-endian semantics. */
export class LegacyPacketWriter {
  private buffer: Uint8Array;
  private view: DataView;
  private offset = 0;

  public constructor(opcode: number, initialCapacity = DEFAULT_CAPACITY) {
    this.buffer = new Uint8Array(Math.max(initialCapacity, 1));
    this.view = new DataView(this.buffer.buffer);
    this.writeUint8(opcode);
  }

  public get length(): number {
    return this.offset;
  }

  public writeBoolean(value: boolean): this {
    return this.writeUint8(value ? 1 : 0);
  }

  public writeUint8(value: number): this {
    this.ensure(1);
    this.view.setUint8(this.offset, value & 0xff);
    this.offset += 1;
    return this;
  }

  public writeInt16(value: number): this {
    this.ensure(2);
    this.view.setInt16(this.offset, value, false);
    this.offset += 2;
    return this;
  }

  public writeInt32(value: number): this {
    this.ensure(4);
    this.view.setInt32(this.offset, value, false);
    this.offset += 4;
    return this;
  }

  /** Java String.length + writeChars => uint16 code-unit count + UTF-16BE. */
  public writeString(value: string): this {
    if (value.length > 0xffff) {
      throw new RangeError(`Legacy string exceeds uint16 code-unit limit: ${value.length}`);
    }

    this.ensure(2 + value.length * 2);
    this.view.setUint16(this.offset, value.length, false);
    this.offset += 2;

    for (let index = 0; index < value.length; index += 1) {
      this.view.setUint16(this.offset, value.charCodeAt(index), false);
      this.offset += 2;
    }
    return this;
  }

  public finishBody(): Uint8Array {
    return this.buffer.slice(0, this.offset);
  }

  private ensure(bytes: number): void {
    const required = this.offset + bytes;
    if (required <= this.buffer.length) return;

    let capacity = this.buffer.length;
    while (capacity < required) capacity *= 2;

    const next = new Uint8Array(capacity);
    next.set(this.buffer.subarray(0, this.offset));
    this.buffer = next;
    this.view = new DataView(next.buffer);
  }
}
