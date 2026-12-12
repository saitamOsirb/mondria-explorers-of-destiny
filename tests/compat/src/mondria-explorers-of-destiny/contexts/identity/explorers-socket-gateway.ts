import { WebSocketServer, WebSocket, type RawData } from "ws";
import { verifyExplorersHandoff, type ExplorersHandoffClaims } from "../../shared/handoff-ticket.js";

export interface ExplorersSocketGatewayOptions {
  readonly port: number;
  readonly host?: string;
  readonly handoffSecret: string;
  /**
   * This must atomically consume the nonce in shared storage AND confirm that
   * the originating Chronicles session is still live. A signature is not enough.
   */
  readonly consumeAndAuthorize: (claims: ExplorersHandoffClaims) => Promise<boolean>;
  /** Revalidate the source session while the secondary socket stays open. */
  readonly isSessionLive: (claims: ExplorersHandoffClaims) => Promise<boolean>;
  /** Test injection; defaults to 10 seconds. */
  readonly sessionCheckIntervalMs?: number;
  /** Authenticated, bounded text command. Unknown operations must return false. */
  readonly onMessage?: (claims: ExplorersHandoffClaims, raw: string, socket: WebSocket) =>
    boolean | Promise<boolean>;
  readonly onAuthenticated?: (claims: ExplorersHandoffClaims, socket: WebSocket) => void;
  readonly onDisconnected?: (claims: ExplorersHandoffClaims, socket: WebSocket) => void;
}

type ClientGreeting = { readonly version: 1; readonly kind: "authenticate"; readonly ticket: string };

function textFrame(raw: RawData, binary: boolean, maxLength: number): string | null {
  if (binary) return null;
  const text = Buffer.isBuffer(raw) ? raw.toString("utf8") :
    Array.isArray(raw) ? Buffer.concat(raw).toString("utf8") :
      Buffer.from(raw).toString("utf8");
  return text.length <= maxLength ? text : null;
}

function greeting(raw: RawData, binary: boolean): ClientGreeting | null {
  const text = textFrame(raw, binary, 2_000);
  if (text === null) return null;
  try {
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const v = value as Partial<ClientGreeting>;
    return v.version === 1 && v.kind === "authenticate" &&
      typeof v.ticket === "string" && v.ticket.length <= 1_200 ? v as ClientGreeting : null;
  } catch { return null; }
}

/**
 * Separate WebSocket process boundary, deliberately not an anonymous game socket.
 * No gameplay opcode is accepted until a dedicated verified routing layer exists.
 */
export function createExplorersSocketGateway(options: ExplorersSocketGatewayOptions): WebSocketServer {
  if (options.handoffSecret.length < 32 || !Number.isSafeInteger(options.port) ||
      options.port < 0 || options.port > 65535 ||
      (options.sessionCheckIntervalMs !== undefined &&
        (!Number.isSafeInteger(options.sessionCheckIntervalMs) ||
         options.sessionCheckIntervalMs < 10 || options.sessionCheckIntervalMs > 60_000)))
    throw new Error("invalid-explorers-socket-settings");
  const server = new WebSocketServer({
    port: options.port, host: options.host ?? "127.0.0.1",
    perMessageDeflate: false, maxPayload: 16 * 1024,
  });
  server.on("connection", socket => {
    let claims: ExplorersHandoffClaims | null = null;
    let authenticating = false;
    let checkingSession = false;
    let processingCommand = false;
    let sessionTimer: ReturnType<typeof setInterval> | null = null;
    const deadline = setTimeout(() => socket.close(1008, "authentication-required"), 5_000);
    socket.on("message", (raw, binary) => {
      if (claims !== null) {
        const rawText = textFrame(raw, binary, 360);
        if (!rawText || !options.onMessage) {
          socket.close(1008, "route-not-enabled");
          return;
        }
        if (processingCommand) { socket.close(1008, "command-in-progress"); return; }
        processingCommand = true;
        const sourceSession = claims;
        void Promise.resolve().then(() => options.isSessionLive(sourceSession)).then(live => {
          if (!live || socket.readyState !== WebSocket.OPEN) {
            if (socket.readyState === WebSocket.OPEN)
              socket.close(1008, "chronicles-session-ended");
            return false;
          }
          return options.onMessage!(sourceSession, rawText, socket);
        }).then(accepted => {
          if (accepted === false && socket.readyState === WebSocket.OPEN)
            socket.close(1008, "unsupported-command");
        }).catch(() => {
          if (socket.readyState === WebSocket.OPEN)
            socket.close(1011, "command-unavailable");
        }).finally(() => { processingCommand = false; });
        return;
      }
      if (authenticating) { socket.close(1008, "authentication-in-progress"); return; }
      const hello = greeting(raw, binary);
      if (!hello) { socket.close(1008, "invalid-authentication"); return; }
      const verified = verifyExplorersHandoff(options.handoffSecret, hello.ticket);
      if (!verified) { socket.close(1008, "invalid-ticket"); return; }
      authenticating = true;
      void Promise.resolve().then(() => options.consumeAndAuthorize(verified)).then(accepted => {
        if (socket.readyState !== WebSocket.OPEN) return;
        if (!accepted) { socket.close(1008, "expired-session"); return; }
        clearTimeout(deadline);
        claims = verified;
        socket.send(JSON.stringify({ version: 1, kind: "ready", playerId: verified.playerId }));
        sessionTimer = setInterval(() => {
          if (checkingSession || socket.readyState !== WebSocket.OPEN) return;
          checkingSession = true;
          void options.isSessionLive(verified).then(live => {
            if (!live && socket.readyState === WebSocket.OPEN)
              socket.close(1008, "chronicles-session-ended");
          }).catch(() => {
            if (socket.readyState === WebSocket.OPEN)
              socket.close(1011, "identity-authority-unavailable");
          }).finally(() => { checkingSession = false; });
        }, options.sessionCheckIntervalMs ?? 10_000);
        sessionTimer.unref();
        options.onAuthenticated?.(verified, socket);
      }).catch(() => socket.close(1011, "authorization-unavailable"));
    });
    socket.on("close", () => {
      clearTimeout(deadline);
      if (sessionTimer) clearInterval(sessionTimer);
      if (claims) options.onDisconnected?.(claims, socket);
    });
  });
  return server;
}
