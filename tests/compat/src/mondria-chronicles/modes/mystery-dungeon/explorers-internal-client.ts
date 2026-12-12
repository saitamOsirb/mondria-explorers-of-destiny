import { randomUUID } from "node:crypto";
import { WebSocket } from "ws";

/** Internal game-service control plane; never callable from a browser socket. */
export type ExplorersInternalOperation =
  | "compute" | "lobby" | "checkpoint.status" | "checkpoint.read"
  | "expedition.admit" | "expedition.cancel-unadmitted";

export interface ExplorersInternalClient {
  request(operation: ExplorersInternalOperation, payload: unknown): Promise<unknown>;
  /** Reject outstanding operations and terminate the private connection. */
  close(): void;
}

interface PendingRequest {
  readonly body: string;
  readonly resolve: (result: unknown) => void;
  readonly reject: (error: Error) => void;
  readonly timer: ReturnType<typeof setTimeout>;
}

const MAX_PENDING = 64;
const MAX_FRAME_BYTES = 1_048_576;
const MAX_BUFFERED_BYTES = 2 * MAX_FRAME_BYTES;
const REQUEST_TIMEOUT_MS = 5_000;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function internalUrl(endpoint: string): URL {
  const url = new URL(endpoint);
  if (url.protocol !== "wss:" && !(url.protocol === "ws:" &&
      ["127.0.0.1", "localhost", "::1", "[::1]"].includes(url.hostname)))
    throw new Error("explorers-internal-requires-wss-or-loopback");
  if (url.username || url.password || url.search || url.hash)
    throw new Error("explorers-internal-invalid-url");
  url.pathname = "/internal/explorers";
  return url;
}

/**
 * Chronicles-side service client. A lost connection never replays a mutation:
 * callers must reconcile an uncertain admission via checkpoint proof before
 * issuing cancellation or trying a new run.
 */
export function createExplorersInternalClient(
  endpoint: string, serviceToken: string,
  timeoutMs = REQUEST_TIMEOUT_MS,
): ExplorersInternalClient {
  if (Buffer.byteLength(serviceToken, "utf8") < 32)
    throw new Error("explorers-internal-token-too-short");
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30_000)
    throw new RangeError("explorers-internal-invalid-timeout");
  const url = internalUrl(endpoint);
  const pending = new Map<string, PendingRequest>();
  let connection: WebSocket | null = null;
  let stopped = false;

  function settle(id: string, error: Error | null, value?: unknown): void {
    const item = pending.get(id);
    if (!item) return;
    pending.delete(id);
    clearTimeout(item.timer);
    if (error) item.reject(error);
    else item.resolve(value);
  }
  function failAll(reason: string): void {
    for (const id of pending.keys())
      settle(id, new Error(reason));
  }
  function send(socket: WebSocket, item: PendingRequest): void {
    if (socket.readyState !== WebSocket.OPEN) return;
    if (socket.bufferedAmount + Buffer.byteLength(item.body, "utf8") > MAX_BUFFERED_BYTES) {
      socket.terminate();
      return;
    }
    try { socket.send(item.body); }
    catch { socket.terminate(); }
  }
  function ensureConnection(): WebSocket {
    if (connection && (connection.readyState === WebSocket.CONNECTING ||
        connection.readyState === WebSocket.OPEN)) return connection;
    const socket = new WebSocket(url.href, {
      headers: { "x-mondria-service-token": serviceToken },
      handshakeTimeout: timeoutMs,
      maxPayload: MAX_FRAME_BYTES,
      perMessageDeflate: false,
    });
    connection = socket;
    socket.on("open", () => {
      for (const item of pending.values()) send(socket, item);
    });
    socket.on("message", (raw, binary) => {
      if (binary) { socket.terminate(); return; }
      let decoded: unknown;
      try { decoded = JSON.parse(raw.toString()) as unknown; }
      catch { socket.terminate(); return; }
      if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) {
        socket.terminate(); return;
      }
      const message = decoded as Record<string, unknown>;
      if (message.version !== 1 || message.kind !== "internal.response" ||
          typeof message.requestId !== "string" || !ID.test(message.requestId) ||
          typeof message.ok !== "boolean" ||
          (message.ok === false && typeof message.error !== "string")) {
        socket.terminate(); return;
      }
      if (!pending.has(message.requestId)) return; // Timed-out response.
      if (message.ok) settle(message.requestId, null, message.result);
      else settle(message.requestId, new Error("explorers-" + String(message.error)));
    });
    socket.on("error", () => { failAll("explorers-internal-unavailable"); });
    socket.on("close", () => {
      if (connection === socket) connection = null;
      failAll("explorers-internal-disconnected");
    });
    return socket;
  }

  return {
    request(operation, payload) {
      if (stopped) return Promise.reject(new Error("explorers-internal-closed"));
      if (pending.size >= MAX_PENDING)
        return Promise.reject(new Error("explorers-internal-overloaded"));
      const requestId = randomUUID();
      const body = JSON.stringify({
        version: 1, kind: "internal.request", requestId, operation, payload,
      });
      if (Buffer.byteLength(body, "utf8") > MAX_FRAME_BYTES)
        return Promise.reject(new RangeError("explorers-internal-payload-too-large"));
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          settle(requestId, new Error("explorers-internal-timeout"));
        }, timeoutMs);
        timer.unref();
        const item: PendingRequest = { body, resolve, reject, timer };
        pending.set(requestId, item);
        try {
          const socket = ensureConnection();
          if (socket.readyState === WebSocket.OPEN) send(socket, item);
        } catch {
          settle(requestId, new Error("explorers-internal-unavailable"));
        }
      });
    },
    close() {
      stopped = true;
      failAll("explorers-internal-closed");
      connection?.terminate();
      connection = null;
    },
  };
}
