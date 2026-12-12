export interface LegacyFrameView {
  readonly opcode: number;
  /** Ephemeral zero-copy view. Do not retain it after the callback returns without copying. */
  readonly payload: Uint8Array;
}

export type LegacyFrameConsumer = (frame: LegacyFrameView) => void;

export const LEGACY_LENGTH_PREFIX_BYTES = 4;
export const LEGACY_OPCODE_BYTES = 1;
export const DEFAULT_MAX_FRAME_BYTES = 1024 * 1024;

export function frameLegacyBody(body: Uint8Array): Uint8Array {
  if (body.byteLength < LEGACY_OPCODE_BYTES) {
    throw new RangeError("Legacy body must contain at least one opcode byte");
  }
  const framed = new Uint8Array(LEGACY_LENGTH_PREFIX_BYTES + body.byteLength);
  new DataView(framed.buffer).setUint32(0, body.byteLength, false);
  framed.set(body, LEGACY_LENGTH_PREFIX_BYTES);
  return framed;
}

export function coalesceLegacyFrames(
  frames: readonly Uint8Array[],
): Uint8Array {
  const totalBytes =
    frames.reduce(
      (total, frame) =>
        total +
        frame.byteLength,
      0,
    );
  const packet =
    new Uint8Array(
      totalBytes,
    );
  let offset = 0;

  for (const frame of frames) {
    packet.set(
      frame,
      offset,
    );
    offset +=
      frame.byteLength;
  }

  return packet;
}

/**
 * Incremental uint32BE-length decoder.
 * The callback receives a zero-copy view bounded to exactly one frame.
 */
export class LegacyFrameDecoder {
  private storage = new Uint8Array(4096);
  private start = 0;
  private end = 0;

  public constructor(private readonly maxFrameBytes = DEFAULT_MAX_FRAME_BYTES) {}

  public push(chunk: Uint8Array, consume: LegacyFrameConsumer): number {
    if (chunk.byteLength === 0) return 0;
    this.append(chunk);

    let decoded = 0;
    while (this.end - this.start >= LEGACY_LENGTH_PREFIX_BYTES) {
      const length = new DataView(
        this.storage.buffer,
        this.storage.byteOffset + this.start,
        LEGACY_LENGTH_PREFIX_BYTES,
      ).getUint32(0, false);

      if (length < LEGACY_OPCODE_BYTES) {
        throw new RangeError(`Invalid legacy frame length: ${length}`);
      }
      if (length > this.maxFrameBytes) {
        throw new RangeError(`Legacy frame exceeds limit: ${length} > ${this.maxFrameBytes}`);
      }

      const total = LEGACY_LENGTH_PREFIX_BYTES + length;
      if (this.end - this.start < total) break;

      const bodyStart = this.start + LEGACY_LENGTH_PREFIX_BYTES;
      const opcode = this.storage[bodyStart]!;
      const payload = this.storage.subarray(bodyStart + LEGACY_OPCODE_BYTES, this.start + total);
      consume({ opcode, payload });
      this.start += total;
      decoded += 1;
    }

    if (this.start === this.end) {
      this.start = 0;
      this.end = 0;
    } else if (this.start > this.storage.length / 2) {
      this.storage.copyWithin(0, this.start, this.end);
      this.end -= this.start;
      this.start = 0;
    }

    return decoded;
  }

  private append(chunk: Uint8Array): void {
    const unread = this.end - this.start;
    const required = unread + chunk.byteLength;

    if (required > this.storage.length) {
      let capacity = this.storage.length;
      while (capacity < required) capacity *= 2;
      const next = new Uint8Array(capacity);
      next.set(this.storage.subarray(this.start, this.end), 0);
      this.storage = next;
      this.start = 0;
      this.end = unread;
    } else if (this.end + chunk.byteLength > this.storage.length) {
      this.storage.copyWithin(0, this.start, this.end);
      this.start = 0;
      this.end = unread;
    }

    this.storage.set(chunk, this.end);
    this.end += chunk.byteLength;
  }
}
