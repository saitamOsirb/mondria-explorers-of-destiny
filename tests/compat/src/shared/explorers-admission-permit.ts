import { createHash, createHmac, timingSafeEqual } from "node:crypto";
/** Minimal signed-snapshot shape; the full dungeon engine belongs to Explorers. */
export interface ExplorersAdmissionRun {
  readonly runId: string;
  readonly revision: number;
  readonly status: string;
  readonly hero: { readonly individualId: string };
}

export const EXPLORERS_ADMISSION_TTL_MS = 30_000;
export const EXPLORERS_ADMISSION_AUDIENCE = "mondria-explorers-admission";

export interface ExplorersAdmissionClaims {
  readonly version: 1;
  readonly issuer: "mondria-chronicles";
  readonly audience: typeof EXPLORERS_ADMISSION_AUDIENCE;
  readonly playerId: number;
  readonly sessionId: string;
  readonly runId: string;
  readonly pokemonIndividualId: string;
  /** SHA-256 of the exact JSON snapshot approved in the world transaction. */
  readonly snapshotDigest: string;
  readonly issuedAt: number;
  readonly expiresAt: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SESSION = /^[a-zA-Z0-9._:-]{8,128}$/;
const DIGEST = /^[A-Za-z0-9_-]{43}$/;

function validRunIdentity(run: unknown): run is ExplorersAdmissionRun {
  if (!run || typeof run !== "object" || Array.isArray(run)) return false;
  const r = run as Partial<ExplorersAdmissionRun>;
  return typeof r.runId === "string" && UUID.test(r.runId) &&
    r.revision === 0 && r.status === "active" &&
    !!r.hero && typeof r.hero.individualId === "string" &&
    UUID.test(r.hero.individualId);
}

function stableJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableJson);
  if (!value || typeof value !== "object") return value;
  const fields = value as Record<string, unknown>;
  return Object.fromEntries(Object.keys(fields).sort()
    .filter(key => fields[key] !== undefined)
    .map(key => [key, stableJson(fields[key])]));
}

/** Canonical across PostgreSQL JSONB key reordering and HTTP JSON parsing. */
export function explorersAdmissionSnapshotDigest(run: ExplorersAdmissionRun): string {
  return createHash("sha256").update(JSON.stringify(stableJson(run))).digest("base64url");
}

function validClaims(value: unknown, now: number): value is ExplorersAdmissionClaims {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const c = value as Partial<ExplorersAdmissionClaims>;
  return c.version === 1 && c.issuer === "mondria-chronicles" &&
    c.audience === EXPLORERS_ADMISSION_AUDIENCE &&
    Number.isSafeInteger(c.playerId) && (c.playerId ?? 0) > 0 &&
    typeof c.sessionId === "string" && SESSION.test(c.sessionId) &&
    typeof c.runId === "string" && UUID.test(c.runId) &&
    typeof c.pokemonIndividualId === "string" && UUID.test(c.pokemonIndividualId) &&
    typeof c.snapshotDigest === "string" && DIGEST.test(c.snapshotDigest) &&
    Number.isSafeInteger(c.issuedAt) && Number.isSafeInteger(c.expiresAt) &&
    (c.issuedAt ?? 0) <= now + 5_000 &&
    (c.expiresAt ?? 0) > now &&
    (c.expiresAt ?? 0) > (c.issuedAt ?? 0) &&
    (c.expiresAt ?? 0) - (c.issuedAt ?? 0) <= EXPLORERS_ADMISSION_TTL_MS;
}

/**
 * World-side helper ONLY: the caller must already hold a transactional Pokémon
 * ownership reservation and a live Chronicles session. Signing a packet from
 * the browser is forbidden. Not wired to production admission yet.
 */
export function signExplorersAdmission(
  secret: string, playerId: number, sessionId: string,
  run: ExplorersAdmissionRun, now = Date.now(),
): string {
  if (secret.length < 32) throw new Error("admission-secret-too-short");
  if (!validRunIdentity(run)) throw new Error("invalid-admission-run");
  const claims: ExplorersAdmissionClaims = {
    version: 1, issuer: "mondria-chronicles",
    audience: EXPLORERS_ADMISSION_AUDIENCE,
    playerId, sessionId, runId: run.runId,
    pokemonIndividualId: run.hero.individualId,
    snapshotDigest: explorersAdmissionSnapshotDigest(run),
    issuedAt: now, expiresAt: now + EXPLORERS_ADMISSION_TTL_MS,
  };
  if (!validClaims(claims, now)) throw new Error("invalid-admission-claims");
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return payload + "." + signature;
}

export function verifyExplorersAdmission(
  secret: string, token: string, now = Date.now(),
): ExplorersAdmissionClaims | null {
  if (secret.length < 32 || typeof token !== "string" || token.length > 1_200) return null;
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1] ||
      !/^[A-Za-z0-9_-]+$/.test(parts[0]) ||
      !/^[A-Za-z0-9_-]+$/.test(parts[1])) return null;
  const expected = createHmac("sha256", secret).update(parts[0]).digest();
  const provided = Buffer.from(parts[1], "base64url");
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided))
    return null;
  try {
    const claims: unknown = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    return validClaims(claims, now) ? claims : null;
  } catch {
    return null;
  }
}

/** Entire snapshot, not just a client-supplied species or Pokémon slot. */
export function admissionSnapshotMatches(
  claims: ExplorersAdmissionClaims, snapshot: unknown,
): snapshot is ExplorersAdmissionRun {
  if (!validRunIdentity(snapshot) ||
      snapshot.runId !== claims.runId ||
      snapshot.hero.individualId !== claims.pokemonIndividualId) return false;
  try {
    const actual = Buffer.from(explorersAdmissionSnapshotDigest(snapshot), "utf8");
    const signed = Buffer.from(claims.snapshotDigest, "utf8");
    return actual.length === signed.length && timingSafeEqual(actual, signed);
  } catch {
    return false;
  }
}
