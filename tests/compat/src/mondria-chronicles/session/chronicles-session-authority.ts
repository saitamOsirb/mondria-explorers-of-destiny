import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { WebSocket, type RawData } from "ws";

export const CHRONICLES_SESSION_WS_PATH = "/internal/chronicles-session";
const SESSION_ID = /^[A-Za-z0-9._:-]{8,128}$/;
const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_QUERY_BYTES = 320;
// Match the bounded pending limit in the Explorers verifier.
const MAX_IN_FLIGHT = 128;

export interface ChroniclesSessionAuthorityOptions {
  readonly serviceToken: string;
  /** Evaluated only in the world process that owns the live socket registry. */
  readonly isSessionLive: (playerId: number, sessionId: string) => boolean | Promise<boolean>;
}

interface SessionQuery {
  readonly version: 1;
  readonly kind: "session.query";
  readonly requestId: string;
  readonly playerId: number;
  readonly sessionId: string;
}

function validQuery(value: unknown): value is SessionQuery {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const data = value as Partial<SessionQuery>;
  return Object.keys(data).length === 5 &&
    data.version === 1 && data.kind === "session.query" &&
    typeof data.requestId === "string" && REQUEST_ID.test(data.requestId) &&
    Number.isSafeInteger(data.playerId) && (data.playerId ?? 0) > 0 &&
    typeof data.sessionId === "string" && SESSION_ID.test(data.sessionId);
}

function receivedText(data: RawData, isBinary: boolean): string | null {
  if (isBinary) return null;
  const bytes = Buffer.isBuffer(data) ? data :
    Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data);
  return bytes.length <= MAX_QUERY_BYTES ? bytes.toString("utf8") : null;
}

/**
 * Dedicated control channel multiplexed on the EXISTING Chronicles WebSocket.
 * Browser game sockets never join this route. Authentication is checked before
 * installing a query handler; nothing is ever read from a browser session ID.
 */
export function attachChroniclesSessionAuthority(
  socket: WebSocket, request: IncomingMessage, options: ChroniclesSessionAuthorityOptions,
): void {
  const candidate = request.headers["x-mondria-service-token"];
  const expected = Buffer.from(options.serviceToken, "utf8");
  const supplied = typeof candidate === "string" ? Buffer.from(candidate, "utf8") : null;
  if (expected.length < 32 || !supplied || supplied.length !== expected.length ||
      !timingSafeEqual(supplied, expected)) {
    socket.close(1008, "service-authentication-required");
    return;
  }

  let inFlight = 0;
  socket.on("message", (raw, binary) => {
    const text = receivedText(raw, binary);
    let decoded: unknown;
    try { decoded = JSON.parse(text ?? "") as unknown; }
    catch { socket.close(1008, "invalid-session-query"); return; }
    const query = decoded;
    if (!validQuery(query)) { socket.close(1008, "invalid-session-query"); return; }
    if (inFlight >= MAX_IN_FLIGHT) {
      socket.close(1013, "session-verifier-overloaded");
      return;
    }
    inFlight++;
    void Promise.resolve().then(() => options.isSessionLive(query.playerId, query.sessionId))
      .then(live => {
        if (socket.readyState !== WebSocket.OPEN) return;
        if (socket.bufferedAmount > 16 * 1024) {
          socket.close(1013, "session-verifier-backpressure");
          return;
        }
        socket.send(JSON.stringify({ version: 1, kind: "session.answer",
          requestId: query.requestId, live: live === true }));
      }).catch(() => {
        if (socket.readyState === WebSocket.OPEN)
          socket.send(JSON.stringify({ version: 1, kind: "session.answer",
            requestId: query.requestId, live: false }));
      }).finally(() => { inFlight--; });
  });
}
