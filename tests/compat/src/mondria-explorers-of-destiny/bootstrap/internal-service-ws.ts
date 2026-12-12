import { timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import { WebSocket, WebSocketServer, type RawData } from "ws";
import { computeDungeonRequest, isDungeonComputeRequest } from "../contexts/expeditions/compute-engine.js";
import { ExplorersRemoteLobby } from "../contexts/lobby/lobby-service.js";
import { validLobbyServiceRequest } from "../contexts/lobby/lobby-protocol.js";
import type { ExplorersRunSnapshot } from "../contexts/expeditions/postgres-run-store.js";

export const EXPLORERS_INTERNAL_WS_PATH = "/internal/explorers";
const TOKEN = process.env.MONDRIA_EXPLORERS_SERVICE_TOKEN?.trim() || "";
const MAX_FRAME_BYTES = 1_048_576;
const MAX_IN_FLIGHT = 64;
const SAFE_ERRORS = new Set([
  "invalid-compute-request", "invalid-lobby-request", "invalid-checkpoint-query",
  "invalid-admission-request", "invalid-cancellation-request",
  "checkpoint-store-unavailable", "admission-disabled", "cancellation-disabled",
]);
const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RUN_ID = REQUEST_ID;
const SESSION_ID = /^[A-Za-z0-9._:-]{8,128}$/;

export interface ExplorersCheckpointQuery {
  readonly playerId: number;
  readonly sessionId: string;
  readonly runId: string;
}

type InternalOperation =
  "compute" | "lobby" | "checkpoint.status" | "checkpoint.read" |
  "expedition.admit" | "expedition.cancel-unadmitted";

interface InternalRequest {
  readonly version: 1;
  readonly kind: "internal.request";
  readonly requestId: string;
  readonly operation: InternalOperation;
  readonly payload: unknown;
}

export interface InternalServiceReply {
  readonly version: 1;
  readonly kind: "internal.response";
  readonly requestId: string;
  readonly ok: boolean;
  readonly result?: unknown;
  readonly error?: string;
}

const OPERATIONS: readonly InternalOperation[] = [
  "compute", "lobby", "checkpoint.status", "checkpoint.read",
  "expedition.admit", "expedition.cancel-unadmitted",
];

function validEnvelope(value: unknown): value is InternalRequest {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const data = value as Partial<InternalRequest>;
  return Object.keys(data).length === 5 && data.version === 1 &&
    data.kind === "internal.request" &&
    typeof data.requestId === "string" && REQUEST_ID.test(data.requestId) &&
    typeof data.operation === "string" &&
    OPERATIONS.includes(data.operation as InternalOperation) &&
    Object.hasOwn(data, "payload");
}

function checkpointQuery(value: unknown): value is ExplorersCheckpointQuery {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const data = value as Partial<ExplorersCheckpointQuery>;
  return Object.keys(data).length === 3 &&
    Number.isSafeInteger(data.playerId) && (data.playerId ?? 0) > 0 &&
    typeof data.sessionId === "string" && SESSION_ID.test(data.sessionId) &&
    typeof data.runId === "string" && RUN_ID.test(data.runId);
}

function cancellation(value: unknown): value is { cancellationToken: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const data = value as { cancellationToken?: unknown };
  return Object.keys(data).length === 1 &&
    typeof data.cancellationToken === "string" && data.cancellationToken.length <= 1200;
}

function admission(value: unknown): value is { permit: string; snapshot: object } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const data = value as { permit?: unknown; snapshot?: unknown };
  return Object.keys(data).length === 2 &&
    typeof data.permit === "string" && data.permit.length <= 1200 &&
    !!data.snapshot && typeof data.snapshot === "object" && !Array.isArray(data.snapshot);
}

function authorized(request: IncomingMessage): boolean {
  const provided = request.headers["x-mondria-service-token"];
  if (typeof provided !== "string" || Buffer.byteLength(TOKEN, "utf8") < 32) return false;
  const expected = Buffer.from(TOKEN, "utf8");
  const actual = Buffer.from(provided, "utf8");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function textFrame(data: RawData, binary: boolean): string | null {
  if (binary) return null;
  const bytes = Buffer.isBuffer(data) ? data :
    Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data);
  return bytes.length <= MAX_FRAME_BYTES ? bytes.toString("utf8") : null;
}

function send(socket: WebSocket, value: InternalServiceReply): void {
  if (socket.readyState !== WebSocket.OPEN) return;
  const body = JSON.stringify(value);
  if (Buffer.byteLength(body, "utf8") > MAX_FRAME_BYTES) {
    socket.send(JSON.stringify({ version: 1, kind: "internal.response",
      requestId: value.requestId, ok: false, error: "response-too-large" }));
    return;
  }
  if (socket.bufferedAmount > 2 * MAX_FRAME_BYTES) {
    socket.close(1013, "internal-backpressure");
    return;
  }
  socket.send(body);
}

/**
 * One private WebSocket control plane for all Explorers internal operations.
 * Only GET /health stays HTTP; the gameplay service does not expose POST APIs.
 */
export function createExplorersComputeServer(
  lookupCheckpoint?: (query: ExplorersCheckpointQuery) => Promise<boolean>,
  readCheckpoint?: (query: ExplorersCheckpointQuery) => Promise<ExplorersRunSnapshot | null>,
  acceptAdmission?: (permit: string, snapshot: unknown) => Promise<boolean>,
  cancelUnadmitted?: (cancellationToken: string) => Promise<boolean>,
  lobby: ExplorersRemoteLobby = new ExplorersRemoteLobby(),
  campaign?: WebSocketServer,
) {
  let lobbyQueue: Promise<unknown> = Promise.resolve();
  const internal = new WebSocketServer({
    noServer: true, maxPayload: MAX_FRAME_BYTES, perMessageDeflate: false,
  });
  const server = createServer((request, response) => {
    if (request.url === "/health" && request.method === "GET") {
      response.writeHead(200, {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store", "x-content-type-options": "nosniff",
      });
      response.end(JSON.stringify({ status: "ok", service: "mondria-explorers-compute" }));
      return;
    }
    response.writeHead(404, { "cache-control": "no-store" });
    response.end();
  });

  const execute = async (command: InternalRequest): Promise<unknown> => {
    switch (command.operation) {
      case "compute":
        if (!isDungeonComputeRequest(command.payload)) throw new Error("invalid-compute-request");
        return computeDungeonRequest(command.payload);
      case "lobby": {
        if (!validLobbyServiceRequest(command.payload)) throw new Error("invalid-lobby-request");
        const result = lobbyQueue.then(() => lobby.execute(command.payload as Parameters<typeof lobby.execute>[0]));
        lobbyQueue = result.catch(() => undefined);
        return result;
      }
      case "checkpoint.status":
      case "checkpoint.read": {
        if (!checkpointQuery(command.payload)) throw new Error("invalid-checkpoint-query");
        const query = command.payload;
        if (command.operation === "checkpoint.status") {
          if (!lookupCheckpoint) throw new Error("checkpoint-store-unavailable");
          return { exists: await lookupCheckpoint(query) };
        }
        if (!readCheckpoint) throw new Error("checkpoint-store-unavailable");
        return { checkpoint: await readCheckpoint(query) };
      }
      case "expedition.admit": {
        if (!admission(command.payload)) throw new Error("invalid-admission-request");
        if (!acceptAdmission) throw new Error("admission-disabled");
        return { accepted: await acceptAdmission(command.payload.permit, command.payload.snapshot) };
      }
      case "expedition.cancel-unadmitted": {
        if (!cancellation(command.payload)) throw new Error("invalid-cancellation-request");
        if (!cancelUnadmitted) throw new Error("cancellation-disabled");
        return { cancelled: await cancelUnadmitted(command.payload.cancellationToken) };
      }
    }
  };

  internal.on("connection", socket => {
    let inFlight = 0;
    // ws closes oversized frames itself; the error must not crash the service.
    socket.on("error", () => undefined);
    socket.on("message", (raw, binary) => {
      let command: unknown;
      try { command = JSON.parse(textFrame(raw, binary) ?? "") as unknown; }
      catch { socket.close(1008, "invalid-internal-request"); return; }
      if (!validEnvelope(command)) {
        socket.close(1008, "invalid-internal-request"); return;
      }
      if (inFlight >= MAX_IN_FLIGHT) {
        socket.close(1013, "internal-overloaded"); return;
      }
      const request = command;
      inFlight++;
      void execute(request).then(result => {
        send(socket, { version: 1, kind: "internal.response",
          requestId: request.requestId, ok: true, result });
      }).catch(error => {
        send(socket, { version: 1, kind: "internal.response",
          requestId: request.requestId, ok: false,
          error: error instanceof Error && SAFE_ERRORS.has(error.message)
            ? error.message : "internal-operation-unavailable" });
      }).finally(() => { inFlight--; });
    });
  });

  server.on("upgrade", (request, socket, head) => {
    if (campaign && request.url === "/explorers-campaign") {
      campaign.handleUpgrade(request, socket, head, client => campaign.emit("connection", client, request));
      return;
    }
    const status = request.url !== EXPLORERS_INTERNAL_WS_PATH ? 404 :
      authorized(request) ? 101 : 401;
    if (status !== 101) {
      socket.end(`HTTP/1.1 ${status} ${status === 401 ? "Unauthorized" : "Not Found"}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
      return;
    }
    internal.handleUpgrade(request, socket, head, client => internal.emit("connection", client, request));
  });
  server.on("close", () => {
    for (const client of internal.clients) client.terminate();
    internal.close();
    if(campaign){for(const client of campaign.clients)client.terminate();campaign.close();}
  });
  server.headersTimeout = 5_000;
  server.requestTimeout = 10_000;
  return server;
}
