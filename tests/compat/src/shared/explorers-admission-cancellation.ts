import { createHmac, timingSafeEqual } from "node:crypto";

/** Allow in-flight admissions and normal cross-host clock variation to finish. */
export const EXPLORERS_CANCELLATION_GRACE_MS = 10_000;

export interface ExplorersCancellationClaims {
  readonly version: 1;
  readonly issuer: "mondria-chronicles";
  readonly audience: "mondria-explorers-cancellation";
  readonly playerId: number;
  readonly sessionId: string;
  readonly runId: string;
  readonly pokemonIndividualId: string;
  readonly permitExpiresAt: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SESSION = /^[A-Za-z0-9._:-]{8,128}$/;

function validClaims(value: unknown): value is ExplorersCancellationClaims {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const c = value as Partial<ExplorersCancellationClaims>;
  return c.version === 1 && c.issuer === "mondria-chronicles" &&
    c.audience === "mondria-explorers-cancellation" &&
    Number.isSafeInteger(c.playerId) && (c.playerId ?? 0) > 0 &&
    typeof c.sessionId === "string" && SESSION.test(c.sessionId) &&
    typeof c.runId === "string" && UUID.test(c.runId) &&
    typeof c.pokemonIndividualId === "string" && UUID.test(c.pokemonIndividualId) &&
    Number.isSafeInteger(c.permitExpiresAt) && (c.permitExpiresAt ?? 0) > 0;
}

/** Signed only from a Chronicles journal row; no user input is trusted here. */
export function signExplorersCancellation(
  secret: string, entry: {
    readonly playerId: number; readonly sessionId: string; readonly runId: string;
    readonly pokemonIndividualId: string; readonly permitExpiresAt: Date;
  },
): string {
  if (secret.length < 32) throw new Error("explorers-cancellation-secret-too-short");
  const claims: ExplorersCancellationClaims = {
    version: 1, issuer: "mondria-chronicles", audience: "mondria-explorers-cancellation",
    playerId: entry.playerId, sessionId: entry.sessionId, runId: entry.runId,
    pokemonIndividualId: entry.pokemonIndividualId,
    permitExpiresAt: entry.permitExpiresAt.getTime(),
  };
  if (!validClaims(claims)) throw new Error("invalid-explorers-cancellation-claims");
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const mac = createHmac("sha256", secret).update(body).digest("base64url");
  return body + "." + mac;
}

/** Only after expiry + grace; never treat a naked HTTP error as absence. */
export function verifyExplorersCancellation(
  secret: string, token: string, now = Date.now(),
): ExplorersCancellationClaims | null {
  if (secret.length < 32 || typeof token !== "string" || token.length > 1_200)
    return null;
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1] ||
      !/^[A-Za-z0-9_-]+$/.test(parts[0]) ||
      !/^[A-Za-z0-9_-]+$/.test(parts[1])) return null;
  const expected = createHmac("sha256", secret).update(parts[0]).digest();
  const provided = Buffer.from(parts[1], "base64url");
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided))
    return null;
  try {
    const decoded: unknown = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    if (!validClaims(decoded) || now < decoded.permitExpiresAt + EXPLORERS_CANCELLATION_GRACE_MS)
      return null;
    return decoded;
  } catch { return null; }
}
