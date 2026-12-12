import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { WebSocket, WebSocketServer } from "ws";
import { attachChroniclesSessionAuthority, CHRONICLES_SESSION_WS_PATH } from
  "../src/mondria-chronicles/session/chronicles-session-authority.js";
import { createChroniclesSessionVerifier } from
  "../src/mondria-explorers-of-destiny/contexts/identity/chronicles-session-verifier.js";
import { ServerSession, ServerSessionPhase } from
  "../src/mondria-chronicles/session/server-session.js";

const TOKEN = "chronicles-explorers-private-service-test-token";

test("one persistent WebSocket verifies only the current authenticated world/Dungeon session", async () => {
  const session = new ServerSession(1001, "127.0.0.1");
  const newer = new ServerSession(1002, "127.0.0.1");
  session.beginAuthentication();
  session.authenticate(42);
  const active = new Map<number, ServerSession>([[42, session]]);
  let connections = 0;
  const server = new WebSocketServer({ host: "127.0.0.1", port: 0, perMessageDeflate: false });
  server.on("connection", (socket, request) => {
    if (request.url !== CHRONICLES_SESSION_WS_PATH) { socket.close(1008); return; }
    connections++;
    attachChroniclesSessionAuthority(socket, request, {
      serviceToken: TOKEN,
      isSessionLive: (playerId, sessionId) => {
        const current = active.get(playerId);
        return current?.attestationId === sessionId && current.playerId === playerId &&
          (current.phase === ServerSessionPhase.Authenticated ||
           current.phase === ServerSessionPhase.DungeonActive);
      },
    });
  });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const endpoint = `ws://127.0.0.1:${address.port}`;
  const verify = createChroniclesSessionVerifier(endpoint, TOKEN);
  const invalidToken = createChroniclesSessionVerifier(endpoint, "other-internal-token-of-at-least-32-characters");
  try {
    assert.notEqual(session.attestationId, newer.attestationId);
    assert.deepEqual(await Promise.all([
      verify(42, session.attestationId),
      verify(42, session.attestationId),
      verify(43, session.attestationId),
      verify(42, newer.attestationId),
    ]), [true, true, false, false]);
    assert.equal(connections, 1);
    assert.equal(await invalidToken(42, session.attestationId), false);
    session.transferWorldToDungeon(42);
    assert.equal(await verify(42, session.attestationId), true);
    active.set(42, newer);
    assert.equal(await verify(42, session.attestationId), false);
    active.set(42, session);
    session.close();
    assert.equal(await verify(42, session.attestationId), false);
    assert.equal(await verify(42, "bad"), false);
    assert.equal(connections, 2); // one rejected private WebSocket, no extra poll sockets

    const malformed = new WebSocket(endpoint + CHRONICLES_SESSION_WS_PATH, {
      headers: { "x-mondria-service-token": TOKEN },
      perMessageDeflate: false,
    });
    await once(malformed, "open");
    malformed.send(JSON.stringify({ playerId: 42, sessionId: session.attestationId }));
    const [code] = await once(malformed, "close");
    assert.equal(code, 1008);
  } finally {
    verify.close();
    invalidToken.close();
    await new Promise<void>((resolve, reject) =>
      server.close(error => error ? reject(error) : resolve()));
  }
});

test("session verifier requires a strong token and TLS except on loopback", () => {
  assert.throws(() => createChroniclesSessionVerifier("ws://127.0.0.1:4000", "short"),
    /secret-too-short/);
  assert.throws(() => createChroniclesSessionVerifier("ws://public.example:4000", TOKEN),
    /requires-wss-or-loopback/);
});
