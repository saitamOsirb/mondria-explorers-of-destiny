import { ClientOpcode } from "./opcodes.js";
import { LegacyPacketReader } from "./reader.js";
import { LegacyPacketWriter } from "./writer.js";

export enum LegacyLanguageCode {
  English = 0,
  Portuguese = 1,
  Italian = 2,
  French = 3,
  Finnish = 4,
  Spanish = 5,
  Dutch = 6,
  German = 7,
}

export interface LegacyLoginFields {
  readonly language: LegacyLanguageCode;
  readonly username: string;
  /** Precomputed legacy Whirlpool hash; hashing stays isolated from the wire codec. */
  readonly passwordHash: string;
}

/** Exact payload shape recovered from UserManager.login in the supplied client bytecode. */
export function buildLegacyLoginBody(fields: LegacyLoginFields): Uint8Array {
  const writer = new LegacyPacketWriter(ClientOpcode.Login);
  writer.writeString(`${fields.language}${fields.username},${fields.passwordHash}`);
  return writer.finishBody();
}

/** Decode the single-string LOGIN/FORCE_LOGIN payload used by the original server. */
export function readLegacyLoginFields(reader: LegacyPacketReader): LegacyLoginFields {
  const encoded = reader.readString();
  if (encoded.length < 3) throw new Error("Malformed legacy login payload");

  const languageValue = encoded.charCodeAt(0) - 48;
  if (languageValue < LegacyLanguageCode.English || languageValue > LegacyLanguageCode.German) {
    throw new Error(`Unsupported legacy language code: ${encoded[0] ?? ""}`);
  }

  const separator = encoded.indexOf(",", 1);
  if (separator <= 1 || separator === encoded.length - 1) {
    throw new Error("Malformed legacy login credentials");
  }

  return {
    language: languageValue as LegacyLanguageCode,
    username: encoded.slice(1, separator),
    passwordHash: encoded.slice(separator + 1),
  };
}
