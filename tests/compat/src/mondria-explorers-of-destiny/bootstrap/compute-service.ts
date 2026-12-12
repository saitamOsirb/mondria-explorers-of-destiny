import { Pool } from "pg";
import { AccountCampaignStore, initializeCampaignSaves } from "../contexts/identity/account-campaign-store.js";
import { createAccountCampaignGateway } from "../contexts/identity/account-campaign-gateway.js";
import { ExplorersRemoteLobby } from "../contexts/lobby/lobby-service.js";
import { decodeDungeonRescueLobbyCommand } from "../contexts/lobby/rescue-lobby-gateway.js";
import { explorersDatabaseUrlFromEnvironment, initializeExplorersPersistence } from "../shared/explorers-database.js";
import { createExplorersSocketGateway } from "../contexts/identity/explorers-socket-gateway.js";
import { ExplorersSocketPresence } from "../contexts/identity/explorers-presence.js";
import { PostgresExplorersHandoffAuthority } from "../contexts/identity/postgres-handoff-authority.js";
import { PostgresExplorersRunStore } from "../contexts/expeditions/postgres-run-store.js";
import { PostgresExplorersAdmissionAuthority } from "../contexts/expeditions/postgres-admission-authority.js";
import { decodeExplorersExpeditionCommand } from "../contexts/expeditions/expedition-wire.js";
import { ExplorersExpeditionCommandRuntime } from "../contexts/expeditions/expedition-command-runtime.js";
import type { ExplorersRunSnapshot } from "../contexts/expeditions/postgres-run-store.js";
import { createChroniclesSessionVerifier } from "../contexts/identity/chronicles-session-verifier.js";
import { createExplorersComputeServer, type ExplorersCheckpointQuery } from "./internal-service-ws.js";

export { createExplorersComputeServer };

const HOST = process.env.MONDRIA_EXPLORERS_HOST?.trim() || "127.0.0.1";
const PORT = Number(process.env.MONDRIA_EXPLORERS_PORT || "4001");
const SECRET = process.env.MONDRIA_EXPLORERS_SERVICE_TOKEN?.trim() || "";

export async function startExplorersComputeServer(): Promise<void> {
  if (SECRET.length < 32) throw new Error("MONDRIA_EXPLORERS_SERVICE_TOKEN must be at least 32 characters.");
  if (!Number.isSafeInteger(PORT) || PORT < 1 || PORT > 65535)
    throw new Error("MONDRIA_EXPLORERS_PORT must be a valid port.");

  // Internal checkpoint proof is unavailable until the dedicated DB is ready.
  // The public socket never receives the persistence connection.
  let lookupCheckpoint: ((query: ExplorersCheckpointQuery) => Promise<boolean>) | undefined;
  let readCheckpoint: ((query: ExplorersCheckpointQuery) => Promise<ExplorersRunSnapshot | null>) | undefined;
  let acceptAdmission: ((permit: string, snapshot: unknown) => Promise<boolean>) | undefined;
  let cancelUnadmitted: ((cancellationToken: string) => Promise<boolean>) | undefined;
  let sessionVerifier: ReturnType<typeof createChroniclesSessionVerifier> | null = null;
  const lobby = new ExplorersRemoteLobby();
  // Account campaigns are independent from the optional legacy handoff socket.
  let campaignPool:Pool|null=null;
  try{
    campaignPool=new Pool({connectionString:explorersDatabaseUrlFromEnvironment(),max:4,connectionTimeoutMillis:5000});
    await initializeCampaignSaves(campaignPool);
    campaignPool.on("error",()=>console.error("[explorers-campaign] PostgreSQL connection lost"));
    console.info("[explorers-campaign] independent campaign database ready");
  }catch{
    if(campaignPool)await campaignPool.end().catch(()=>undefined);
    campaignPool=null;
    console.error("[explorers-campaign] database unavailable: configure MONDRIA_EXPLORERS_DATABASE_URL with an accessible independent PostgreSQL database, then restart Explorers");
  }
  const campaign = createAccountCampaignGateway(campaignPool ? new AccountCampaignStore(campaignPool) : null);
  const server = createExplorersComputeServer(
    async query => {
      if (!lookupCheckpoint) throw new Error("explorers-checkpoint-store-unavailable");
      return lookupCheckpoint(query);
    },
    async query => {
      if (!readCheckpoint) throw new Error("explorers-checkpoint-store-unavailable");
      return readCheckpoint(query);
    },
    async (permit, snapshot) => {
      if (!acceptAdmission) throw new Error("explorers-admission-disabled");
      return acceptAdmission(permit, snapshot);
    },
    async token => {
      if (!cancelUnadmitted) throw new Error("explorers-cancellation-disabled");
      return cancelUnadmitted(token);
    },
    lobby,
    campaign,
  );
  if(campaignPool){const pool=campaignPool;server.once("close",()=>{void pool.end();});}
  server.headersTimeout = 5_000;
  server.requestTimeout = 10_000;

  // The dedicated socket/database are opt-in until command migration is complete.
  const socketPortRaw = process.env.MONDRIA_EXPLORERS_WS_PORT?.trim();
  if (socketPortRaw) {
    const socketPort = Number(socketPortRaw);
    if (!Number.isSafeInteger(socketPort) || socketPort < 1 || socketPort > 65535)
      throw new Error("invalid-explorers-ws-port");
    const handoffSecret = process.env.MONDRIA_EXPLORERS_HANDOFF_SECRET?.trim() || "";
    const authorityUrl = process.env.MONDRIA_CHRONICLES_SESSION_AUTH_URL?.trim() || "";
    if (handoffSecret.length < 32 || !authorityUrl)
      throw new Error("Explorers WebSocket requires a handoff secret and Chronicles authority.");

    // Never use the Chronicles database for Explorers nonce/presence state.
    const pool = new Pool({
      connectionString: explorersDatabaseUrlFromEnvironment(),
      max: 2, connectionTimeoutMillis: 2_000,
    });
    try {
      await initializeExplorersPersistence(pool);
      const runStore = new PostgresExplorersRunStore(pool);
      lookupCheckpoint = async query => (await runStore.read({
        playerId: query.playerId, sessionId: query.sessionId,
      }, query.runId)) !== null;
      readCheckpoint = async query => runStore.read({
        playerId: query.playerId, sessionId: query.sessionId,
      }, query.runId);
      const verifyLive = createChroniclesSessionVerifier(authorityUrl, SECRET);
      sessionVerifier = verifyLive;
      const admissionSecret = process.env.MONDRIA_EXPLORERS_ADMISSION_SECRET?.trim() || "";
      if (admissionSecret && admissionSecret.length < 32)
        throw new Error("explorers-admission-secret-too-short");
      if (admissionSecret) {
        const admissions = new PostgresExplorersAdmissionAuthority(
          pool, admissionSecret, verifyLive,
        );
        acceptAdmission = (permit, snapshot) => admissions.accept(permit, snapshot);
        cancelUnadmitted = token => admissions.cancelIfUnadmitted(token);
      }
      const authority = new PostgresExplorersHandoffAuthority(pool, verifyLive);
      const presence = new ExplorersSocketPresence();
      // Only enable in a deliberately configured integration environment.
      // World reservations, the terminal settlement worker and login gate
      // must be running before any mutating game socket is allowed.
      const directTurns = process.env.MONDRIA_EXPLORERS_DIRECT_TURNS === "1" &&
        admissionSecret.length >= 32;
      if (process.env.MONDRIA_EXPLORERS_DIRECT_TURNS === "1" && !directTurns)
        throw new Error("explorers-direct-turns-require-admission-authority");
      const expedition = new ExplorersExpeditionCommandRuntime(runStore, directTurns);
      const socketServer = createExplorersSocketGateway({
        port: socketPort, host: "127.0.0.1", handoffSecret,
        consumeAndAuthorize: claims => authority.consumeAndAuthorize(claims),
        isSessionLive: claims => verifyLive(claims.playerId, claims.sessionId),
        onAuthenticated: (claims, socket) => presence.register(claims, socket),
        onDisconnected: (claims, socket) => presence.disconnect(claims, socket),
        onMessage: async (claims, raw, socket) => {
          const direct = decodeExplorersExpeditionCommand(raw);
          if (direct) {
            const owner = { playerId: claims.playerId, sessionId: claims.sessionId };
            const isCurrent = async (): Promise<boolean> =>
              presence.isCurrent(claims.playerId, claims.sessionId, socket) &&
              await verifyLive(claims.playerId, claims.sessionId);
            const response = await expedition.execute(owner, direct, isCurrent);
            if (presence.isCurrent(claims.playerId, claims.sessionId, socket))
              socket.send(JSON.stringify(response));
            return true;
          }
          const command = decodeDungeonRescueLobbyCommand(raw);
          // Selection and mutating lobby operations still require Chronicles
          // ownership checks; only a read-only snapshot is accepted here.
          if (!command || command.action !== "state" ||
              !presence.isCurrent(claims.playerId, claims.sessionId, socket))
            return false;
          socket.send(JSON.stringify(lobby.readState(claims.playerId, command.requestId)));
          return true;
        },
      });
      const maintenance = setInterval(() => {
        void authority.purgeExpired().catch(() => undefined);
      }, 15 * 60_000);
      maintenance.unref();
      process.once("SIGTERM", () => {
        clearInterval(maintenance);
        verifyLive.close();
        presence.closeAll();
        socketServer.close();
        void pool.end();
        server.close();
      });
    } catch (error) {
      sessionVerifier?.close();
      await pool.end();
      throw error;
    }
  }

  server.listen(PORT, HOST, () => {
    process.stdout.write(`[explorers-compute] listening on ${HOST}:${PORT}\\n`);
  });
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href)
  void startExplorersComputeServer().catch(error => {
    console.error("[explorers-compute] startup failed:", error);
    process.exitCode = 1;
  });
