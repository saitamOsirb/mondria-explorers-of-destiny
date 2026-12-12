import { validDungeonRequestId } from "./recovery-protocol.js";

export interface DistributedDungeonReconnectRequest {
  readonly version: 1;
  readonly kind: "distributed-reconnect";
  readonly requestId: string;
}

/** No client-authored run, player, session or credentials. */
export function decodeDistributedDungeonReconnect(raw: string): DistributedDungeonReconnectRequest | null {
  if (raw.length > 180) return null;
  let value: unknown;
  try { value = JSON.parse(raw) as unknown; } catch { return null; }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (v.version !== 1 || v.kind !== "distributed-reconnect" ||
      !validDungeonRequestId(v.requestId) ||
      Object.keys(v).some(key => !["version", "kind", "requestId"].includes(key))) return null;
  return { version: 1, kind: "distributed-reconnect", requestId: v.requestId };
}
