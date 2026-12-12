import { randomUUID } from "node:crypto";
import { WebSocket } from "ws";

const PATH = "/internal/chronicles-session";
const SESSION_ID = /^[A-Za-z0-9._:-]{8,128}$/;
const MAX_PENDING = 128;
const QUERY_TIMEOUT_MS = 1_000;

interface PendingQuery {
  readonly payload: string;
  readonly resolve: (accepted: boolean) => void;
  readonly timer: ReturnType<typeof setTimeout>;
}

export interface ChroniclesSessionVerifier {
  (playerId: number, sessionId: string): Promise<boolean>;
  /** Called on Explorers shutdown; outstanding checks fail closed. */
  close(): void;
}

/**
 * Persistent service-to-service WebSocket. An unavailable or replaced
 * connection never grants a session. Correlation IDs isolate concurrent checks.
 */
export function createChroniclesSessionVerifier(
  endpoint: string, secret: string,
): ChroniclesSessionVerifier {
  if (Buffer.byteLength(secret, "utf8") < 32)
    throw new Error("session-verifier-secret-too-short");
  const url = new URL(endpoint);
  if (url.protocol !== "wss:" && !(url.protocol === "ws:" &&
      ["127.0.0.1", "localhost", "[::1]", "::1"].includes(url.hostname)))
    throw new Error("session-verifier-requires-wss-or-loopback");
  if (url.username || url.password || url.search || url.hash)
    throw new Error("session-verifier-invalid-url");
  url.pathname = PATH;

  const pending = new Map<string, PendingQuery>();
  let connection: WebSocket | null = null;
  let stopped = false;

  function finish(id: string, accepted: boolean): void {
    const item = pending.get(id);
    if (!item) return;
    pending.delete(id);
    clearTimeout(item.timer);
    item.resolve(accepted);
  }
  function failAll(): void {
    for (const id of pending.keys()) finish(id, false);
  }
  function send(socket: WebSocket, item: PendingQuery): void {
    if (socket.readyState !== WebSocket.OPEN) return;
    try {
      if (socket.bufferedAmount > 16 * 1024) { socket.terminate(); return; }
      socket.send(item.payload);
    } catch { socket.terminate(); }
  }

  function ensureConnection(): WebSocket {
    if (connection && (connection.readyState === WebSocket.CONNECTING ||
        connection.readyState === WebSocket.OPEN)) return connection;
    const socket = new WebSocket(url.href, {
      headers: { "x-mondria-service-token": secret },
      handshakeTimeout: QUERY_TIMEOUT_MS,
      maxPayload: 1_024,
      perMessageDeflate: false,
    });
    connection = socket;
    socket.on("open", () => {
      for (const item of pending.values()) send(socket, item);
    });
    socket.on("message", (raw, binary) => {
      if (binary) { socket.terminate(); return; }
      let data: unknown;
      try { data = JSON.parse(raw.toString()) as unknown; }
      catch { socket.terminate(); return; }
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        socket.terminate(); return;
      }
      const response = data as { version?: unknown; kind?: unknown;
        requestId?: unknown; live?: unknown };
      if (response.version !== 1 || response.kind !== "session.answer" ||
          typeof response.requestId !== "string" || typeof response.live !== "boolean") {
        socket.terminate(); return;
      }
      finish(response.requestId, response.live);
    });
    socket.on("error", () => { failAll(); });
    socket.on("close", () => {
      if (connection === socket) connection = null;
      failAll();
    });
    return socket;
  }

  const verify = (playerId: number, sessionId: string): Promise<boolean> => {
    if (stopped || !Number.isSafeInteger(playerId) || playerId < 1 ||
        !SESSION_ID.test(sessionId) || pending.size >= MAX_PENDING)
      return Promise.resolve(false);
    return new Promise(resolve => {
      const requestId = randomUUID();
      const timer = setTimeout(() => finish(requestId, false), QUERY_TIMEOUT_MS);
      timer.unref();
      const item: PendingQuery = { resolve, timer,
        payload: JSON.stringify({ version: 1, kind: "session.query", requestId, playerId, sessionId }) };
      pending.set(requestId, item);
      try {
        const socket = ensureConnection();
        if (socket.readyState === WebSocket.OPEN) send(socket, item);
      } catch { finish(requestId, false); }
    });
  };

  return Object.assign(verify, { close: () => {
    stopped = true;
    failAll();
    connection?.terminate();
    connection = null;
  } });
}
