/** Reader matching the legacy message primitives, but fail-fast on malformed data. */
export class LegacyPacketReader {
  private readonly view: DataView;
  private offset = 0;

  public constructor(private readonly payload: Uint8Array) {
    this.view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  }

  public get remaining(): number {
    return this.payload.byteLength - this.offset;
  }

  public readBoolean(): boolean {
    return this.readUint8() !== 0;
  }

  public readUint8(): number {
    this.require(1);
    const value = this.view.getUint8(this.offset);
    this.offset += 1;
    return value;
  }

  public readInt16(): number {
    this.require(2);
    const value = this.view.getInt16(this.offset, false);
    this.offset += 2;
    return value;
  }

  public readInt32(): number {
    this.require(4);
    const value = this.view.getInt32(this.offset, false);
    this.offset += 4;
    return value;
  }

  public readString(): string {
    this.require(2);
    const length = this.view.getUint16(this.offset, false);
    this.offset += 2;
    this.require(length * 2);

    const chunks: string[] = [];
    const chunkSize = 1024;
    for (let base = 0; base < length; base += chunkSize) {
      const end = Math.min(base + chunkSize, length);
      let text = "";
      for (let index = base; index < end; index += 1) {
        text += String.fromCharCode(this.view.getUint16(this.offset, false));
        this.offset += 2;
      }
      chunks.push(text);
    }
    return chunks.join("");
  }

  private require(bytes: number): void {
    if (this.offset + bytes > this.payload.byteLength) {
      throw new RangeError(`Malformed legacy packet: need ${bytes} bytes, have ${this.remaining}`);
    }
  }
}
