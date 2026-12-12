import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export const EXPLORERS_HANDOFF_AUDIENCE = "mondria-explorers";
export const EXPLORERS_HANDOFF_TTL_MS = 45_000;

export interface ExplorersHandoffClaims {
  readonly version: 1;
  readonly issuer: "mondria-chronicles";
  readonly audience: typeof EXPLORERS_HANDOFF_AUDIENCE;
  readonly playerId: number;
  /** An opaque, server-derived identifier for the current authenticated login. */
  readonly sessionId: string;
  readonly nonce: string;
  readonly issuedAt: number;
  readonly expiresAt: number;
}

function validClaims(value: unknown, now: number): value is ExplorersHandoffClaims {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const data = value as Partial<ExplorersHandoffClaims>;
  return data.version === 1 && data.issuer === "mondria-chronicles" &&
    data.audience === EXPLORERS_HANDOFF_AUDIENCE &&
    Number.isSafeInteger(data.playerId) && (data.playerId ?? 0) > 0 &&
    typeof data.sessionId === "string" && /^[a-zA-Z0-9._:-]{8,128}$/.test(data.sessionId) &&
    typeof data.nonce === "string" && /^[0-9a-f-]{36}$/.test(data.nonce) &&
    typeof data.issuedAt === "number" && Number.isSafeInteger(data.issuedAt) &&
    typeof data.expiresAt === "number" && Number.isSafeInteger(data.expiresAt) &&
    data.issuedAt <= now + 5_000 && data.expiresAt > now &&
    data.expiresAt - data.issuedAt <= EXPLORERS_HANDOFF_TTL_MS &&
    data.expiresAt > data.issuedAt;
}

export function signExplorersHandoff(
  secret: string, playerId: number, sessionId: string, now = Date.now(),
): string {
  if (secret.length < 32) throw new Error("handoff-secret-too-short");
  const claims: ExplorersHandoffClaims = {
    version: 1, issuer: "mondria-chronicles",
    audience: EXPLORERS_HANDOFF_AUDIENCE,
    playerId, sessionId, nonce: randomUUID(),
    issuedAt: now, expiresAt: now + EXPLORERS_HANDOFF_TTL_MS,
  };
  if (!validClaims(claims, now)) throw new Error("invalid-handoff-claims");
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return payload + "." + signature;
}

/**
 * Cryptographic verification alone does not consume a ticket.
 * Caller MUST atomically consume the nonce in shared server storage and verify
 * that the original world session is still live before authorizing access.
 */
export function verifyExplorersHandoff(
  secret: string, token: string, now = Date.now(),
): ExplorersHandoffClaims | null {
  if (secret.length < 32 || token.length > 1200) return null;
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [payload, signature] = parts;
  if (!/^[A-Za-z0-9_-]+$/.test(payload) || !/^[A-Za-z0-9_-]+$/.test(signature)) return null;
  const expected = createHmac("sha256", secret).update(payload).digest();
  const supplied = Buffer.from(signature, "base64url");
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
  try {
    const value: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return validClaims(value, now) ? value : null;
  } catch {
    return null;
  }
}
