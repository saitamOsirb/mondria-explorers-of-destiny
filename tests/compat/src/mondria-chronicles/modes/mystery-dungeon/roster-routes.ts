import { ClientOpcode, type OpcodeRouter } from "../../protocol/index.js";
import { dungeonEventFrame, validDungeonRequestId } from "./recovery-protocol.js";
import { ServerSession, ServerSessionPhase } from "../../session/server-session.js";
import type { OwnedDungeonPokemon } from "./postgres-dungeon-store.js";
import type { DungeonStarterProfile } from "./postgres-dungeon-store.js";
import { dungeonComputeUnavailable } from "./dungeon-compute-port.js";
import type { DungeonPresence } from "../../mode-integrations.js";
import type { DungeonClientView } from "../../../shared/dungeon-client-view.js";
import type { DungeonRun } from "./types.js";
import { validPokemonIndividualId } from "../../world/pokemon-individual-id.js";
import type { DungeonWorldActionFence } from "./world-action-fence.js";
import { validDungeonStarterNickname } from "./starter-nickname.js";
import { decodeDungeonActiveCommand } from "./active-command-protocol.js";
import { dungeonGameErrorFrame } from "./active-event-protocol.js";
import { RESCUE_STORY_REUNION_FLAG } from "../../../shared/pmdo-story-flags.js";
import { rescueBaseArrivalPending, fugitiveStoryStatus, isFugitiveCheckpoint } from "../../../shared/rescue-story-admission.js";
import { handleRescueCinematic, isRescueCinematicId, rescueCinematicStepCount, pendingMagnemiteCinematic, pendingDiglettCinematic, pendingMetapodCinematic, pendingJumpluffCinematic, pendingShiftryCinematic, pendingXatuCinematic, pendingLapisCinematic, pendingBlazeCinematic, pendingFrostyCinematic,
  type RescueCinematicId, type RescueCinematicCommand } from "../../../shared/rescue-cinematic-controller.js";
import { decodeDistributedDungeonEntry, type DistributedDungeonEntryRequest } from "./distributed-entry-wire.js";
import { decodeDistributedDungeonReconnect, type DistributedDungeonReconnectRequest } from "./distributed-reconnect-wire.js";
import { isDirectBaseCampJoin } from "../../../shared/dungeon-town-wire.js";
import { acceptPmdoTownMail } from "./pmdo-town-mail.js";

export interface DungeonRosterRouteHooks {
  /** Missing when PostgreSQL is disabled. Never accepts client-provided owner IDs. */
  readonly repository: { listOwned(playerId: number): Promise<readonly OwnedDungeonPokemon[]>;
    resume(playerId: number): Promise<DungeonRun | null>;
    projectView?(run: DungeonRun): Promise<DungeonClientView>;
    checkAdmission(playerId: number, individualId: string): Promise<
      { readonly eligible: true } |
      { readonly eligible: false; readonly reason: "RUN_ACTIVE" | "PROGRESS_OWNER_MISMATCH" }
    >;
    getStarter?(playerId: number): Promise<DungeonStarterProfile | null>;
    getStoryUnlockedIndex?(playerId:number):Promise<number>;
    getGroundInventory?(playerId: number): Promise<{
      items: readonly {itemId: number; quantity: number}[]; truncated: boolean
    }>;
    getGroundStoryFlags?(playerId: number): Promise<ReadonlySet<string>>;
    grantGroundStoryFlag?(playerId: number, flag: string): Promise<boolean>;
    chooseStarter?(playerId: number, individualId: string, nickname: string,
      isChoiceActive: () => boolean): Promise<DungeonStarterProfile>;
    isStageUnlocked?(playerId: number, stageId: string): Promise<boolean> } | null;
  /** A connection-specific world-action lease during asynchronous preflight. */
  readonly admissionFence?: Pick<DungeonWorldActionFence, "reserve" | "isOwner" | "isLocked" | "release">;
  /** Reject admission while story, trainer battle or recovery owns this character. */
  readonly isWorldIdle: (playerId: number) => boolean;
  /** Synchronously invalidate queued world inputs once the fence is acquired. */
  readonly onReserved: (playerId: number) => void;
  /** Complete pending world writes and persist the current live PC/party first. */
  readonly syncWorldPlayer: (playerId: number) => Promise<void>;
  /** Bound to this single world WebSocket connection. */
  readonly send: (payload: Uint8Array) => void;
  /** Revalidate character/socket identity after each asynchronous boundary. */
  readonly isActive: (session: ServerSession) => boolean;
  /** Optional write dispatcher. Must be explicitly enabled by the server. */
  readonly onActiveCommand?: (session: ServerSession, raw: string) => boolean;
  /** Deployment capability, not an authorization grant. Never trust a client toggle. */
  readonly liveGameplayAvailable?: boolean;
  /** Disabled unless a trusted server-side distributed handoff is configured. */
  readonly onDistributedEntry?: ((session: ServerSession, request: DistributedDungeonEntryRequest) => void) | undefined;
  readonly onDistributedReconnect?: ((session: ServerSession, request: DistributedDungeonReconnectRequest) => void) | undefined;
  /** Authenticated, distinct rescue-lobby command family. */
  readonly onLobbyCommand?: (session: ServerSession, raw: string) => boolean;
  /** A pre-world choice may only target the validated pending socket. */
  readonly onRecoveryCommand?: (session: ServerSession, raw: string) => void;
  readonly isDungeonActive?: (session: ServerSession) => boolean;
}

type DungeonReadRequest = {
  readonly version: 1;
  readonly kind: "roster";
  readonly requestId: string;
} | {
  readonly version: 1;
  readonly kind: "town-save";
  readonly requestId: string;
} | {
  readonly version: 1;
  readonly kind: "starter-choice";
  readonly requestId: string;
  readonly individualId: string;
  readonly nickname: string;
} | {
  readonly version: 1;
  readonly kind: "admission-check";
  readonly requestId: string;
  readonly individualId: string;
} | {
  readonly version: 1;
  readonly kind: "rescue-story";
  readonly requestId: string;
  readonly sceneId: "caterpie-reunion";
} | ({
  readonly version: 1;
  readonly kind: "rescue-cinematic";
  readonly requestId: string;
  readonly sceneId: RescueCinematicId;
} & RescueCinematicCommand);

export function decodeDungeonReadRequest(raw: string): DungeonReadRequest | null {
  if (raw.length > 192) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const data = parsed as Record<string, unknown>;
  if (data.version !== 1 || !validDungeonRequestId(data.requestId)) return null;
  if (data.kind === "roster" &&
      Object.keys(data).every(key =>
        key === "version" || key === "kind" || key === "requestId"))
    return { version: 1, kind: "roster", requestId: data.requestId };
  if (data.kind === "town-save" &&
      Object.keys(data).every(key =>
        key === "version" || key === "kind" || key === "requestId"))
    return { version: 1, kind: "town-save", requestId: data.requestId };
  if (data.kind === "starter-choice" &&
      typeof data.individualId === "string" && validPokemonIndividualId(data.individualId) &&
      validDungeonStarterNickname(data.nickname) &&
      Object.keys(data).every(key =>
        key === "version" || key === "kind" || key === "requestId" ||
        key === "individualId" || key === "nickname"))
    return { version: 1, kind: "starter-choice", requestId: data.requestId,
      individualId: data.individualId, nickname: data.nickname };
  if (data.kind === "rescue-story" && data.sceneId === "caterpie-reunion" &&
      Object.keys(data).every(key =>
        key === "version" || key === "kind" || key === "requestId" || key === "sceneId"))
    return { version: 1, kind: "rescue-story", requestId: data.requestId,
      sceneId: "caterpie-reunion" };
  if (data.kind === "rescue-cinematic" && isRescueCinematicId(data.sceneId)) {
    const base = { version: 1 as const, kind: "rescue-cinematic" as const,
      requestId: data.requestId, sceneId: data.sceneId };
    const keys = ["version", "kind", "requestId", "sceneId", "action"];
    if (data.action === "resume" && Object.keys(data).every(key => keys.includes(key)))
      return { ...base, action: "resume" };
    if (data.action === "advance" && typeof data.expectedStep === "number" &&
        Number.isSafeInteger(data.expectedStep) && data.expectedStep >= 0 &&
        data.expectedStep < rescueCinematicStepCount(data.sceneId) &&
        Object.keys(data).every(key => keys.includes(key) || key === "expectedStep"))
      return { ...base, action: "advance", expectedStep: data.expectedStep };
    return null;
  }
  if (data.kind === "admission-check" &&
      typeof data.individualId === "string" &&
      validPokemonIndividualId(data.individualId) &&
      Object.keys(data).every(key =>
        key === "version" || key === "kind" || key === "requestId" ||
        key === "individualId"))
    return { version: 1, kind: "admission-check",
      requestId: data.requestId, individualId: data.individualId };
  return null;
}

/**
 * Owned roster, fog-filtered saved run, a fenced base-bed world save, and
 * a server-authoritative admission preflight for one individual Pokémon.
 * Dungeon gameplay writes are delegated only when an explicitly gated controller
 * is supplied; normal roster requests remain strictly read-only.
 * The client is never authorized to specify a trainer identity or species.
 */
export function registerMysteryDungeonRosterRoutes(
  router: OpcodeRouter<ServerSession>, hooks: DungeonRosterRouteHooks,
  presence?: DungeonPresence,
  projectFallback: (run: DungeonRun) => Promise<DungeonClientView> = dungeonComputeUnavailable,
): void {
  const townPresence = presence?.town;
  const pmdoPresence = presence?.ground;
  let busy = false;
  let nextAllowedAt = 0;
  const reply = (session: ServerSession, kind: DungeonReadRequest["kind"],
    response: Record<string, unknown>): void => {
    if (!hooks.isActive(session)) return;
    const packet = dungeonEventFrame(kind, response);
    if (packet) hooks.send(packet);
  };
  router.register(ClientOpcode.MysteryDungeonCommandV1, (session, reader) => {
    // Decode the bounded payload once. Neither recovery nor Dungeon gameplay
    // may ever fall through into the world read-only roster implementation.
    if (session.phase === ServerSessionPhase.DungeonRecovery) {
      if (!hooks.onRecoveryCommand) return;
      const raw = reader.readString();
      if (reader.remaining === 0) hooks.onRecoveryCommand(session, raw);
      return;
    }
    if (session.phase === ServerSessionPhase.DungeonActive) {
      if (session.playerId === null || !hooks.isDungeonActive?.(session)) return;
      const raw = reader.readString();
      if (reader.remaining !== 0) return;
      const reconnect = decodeDistributedDungeonReconnect(raw);
      if (reconnect) hooks.onDistributedReconnect?.(session, reconnect);
      else hooks.onActiveCommand?.(session, raw);
      return;
    }
    if (session.phase !== ServerSessionPhase.Authenticated ||
        session.playerId === null || !hooks.isActive(session)) return;
    const raw = reader.readString();
    if (reader.remaining !== 0) return;
    const playerIdForTown = session.playerId;
    const loadAvatar = async () => {
        const repository = hooks.repository;
        if (!repository?.getStarter || hooks.admissionFence?.isLocked(playerIdForTown) ||
            !hooks.isWorldIdle(playerIdForTown)) return null;
        const starter = await repository.getStarter(playerIdForTown);
        if (!starter?.nickname || !hooks.isActive(session)) return null;
        const owned = await repository.listOwned(playerIdForTown);
        const pokemon = owned.find(entry => entry.individualId === starter.individualId);
        if (!pokemon || !hooks.isWorldIdle(playerIdForTown) ||
            hooks.admissionFence?.isLocked(playerIdForTown)) return null;
        return { name: starter.nickname, species: pokemon.pokedexNumber, level: pokemon.worldLevel };
    };
    const loadPublicMailFlags = async (): Promise<ReadonlySet<string>> => {
      const repository = hooks.repository;
      if (!repository?.getGroundStoryFlags || !repository.getStoryUnlockedIndex)
        throw new Error("town-mail-store-unavailable");
      const checkpoint = await repository.getStoryUnlockedIndex(playerIdForTown);
      const flags = await repository.getGroundStoryFlags(playerIdForTown);
      if (!hooks.isActive(session) || !hooks.isWorldIdle(playerIdForTown) ||
          hooks.admissionFence?.isLocked(playerIdForTown) ||
          fugitiveStoryStatus(checkpoint, flags) !== "inactive")
        throw new Error("town-mail-unavailable");
      return flags;
    };
    if (acceptPmdoTownMail(raw, {
      live: () => hooks.isActive(session) && hooks.isWorldIdle(playerIdForTown) &&
        !hooks.admissionFence?.isLocked(playerIdForTown),
      loadFlags: loadPublicMailFlags,
      markRead: async flag => {
        await loadPublicMailFlags();
        if (!hooks.repository?.grantGroundStoryFlag) throw new Error("town-mail-store-unavailable");
        return hooks.repository.grantGroundStoryFlag(playerIdForTown, flag);
      },
      send: event => {
        const frame = dungeonEventFrame("town-mail", event);
        if (frame && hooks.isActive(session)) hooks.send(frame);
      },
    })) return;
    if (pmdoPresence && (process.env.MONDRIA_PMDO_GROUND_PREVIEW === "1" ||
      pmdoPresence.hasSession(session, playerIdForTown) ||
      townPresence?.hasGroundEntry(session, playerIdForTown) ||
      isDirectBaseCampJoin(raw)) && pmdoPresence.accept(raw, {
      owner: session,
      playerId: playerIdForTown,
      entryMapId: townPresence?.groundEntryMap(session, playerIdForTown) ?? "base_camp",
      live: () => hooks.isActive(session) && hooks.isWorldIdle(playerIdForTown) &&
        !hooks.admissionFence?.isLocked(playerIdForTown),
      loadAvatar,
      // Asset previews are intentionally non-story test scenes. Production
      // joins always verify the authenticated rescue prefix and reunion flag.
      ...(process.env.MONDRIA_PMDO_GROUND_PREVIEW === "1" ? {} : {
        loadStoryProgress: async () => {
          if (!hooks.repository?.getStoryUnlockedIndex || !hooks.isActive(session) ||
              !hooks.isWorldIdle(playerIdForTown)) return null;
          return hooks.repository.getStoryUnlockedIndex(playerIdForTown);
        },
      }),
      loadInventory: async () => {
        const repository = hooks.repository;
        if (!repository?.getGroundInventory || !hooks.isActive(session) ||
            !hooks.isWorldIdle(playerIdForTown) ||
            hooks.admissionFence?.isLocked(playerIdForTown))
          throw new Error("pmdo-storage-unavailable");
        return repository.getGroundInventory(playerIdForTown);
      },
      loadNpcFlags: async () => {
        const repository = hooks.repository;
        if (!repository?.getGroundStoryFlags || !hooks.isActive(session) ||
            !hooks.isWorldIdle(playerIdForTown) ||
            hooks.admissionFence?.isLocked(playerIdForTown)) throw new Error("rescue-story-flags-unavailable");
        return repository.getGroundStoryFlags(playerIdForTown);
      },
      grantStoryFlag: async flag => {
        const repository = hooks.repository;
        if (!repository?.grantGroundStoryFlag || !hooks.isActive(session) ||
            !hooks.isWorldIdle(playerIdForTown) ||
            hooks.admissionFence?.isLocked(playerIdForTown)) return false;
        return repository.grantGroundStoryFlag(playerIdForTown, flag);
      },
      send: event => {
        const frame = dungeonEventFrame("pmdo-ground", event);
        if (frame && hooks.isActive(session)) hooks.send(frame);
      },
    })) return;
    if (townPresence?.accept(raw, {
      owner: session,
      playerId: playerIdForTown,
      live: () => hooks.isActive(session),
      send: event => {
        const frame = dungeonEventFrame("town-presence", event);
        if (frame && hooks.isActive(session)) hooks.send(frame);
      },
      loadAvatar,
      loadStoryProgress: async () => {
        if(!hooks.repository?.getStoryUnlockedIndex||!hooks.isActive(session)||
           !hooks.isWorldIdle(playerIdForTown)) return null;
        return hooks.repository.getStoryUnlockedIndex(playerIdForTown);
      },
      loadStoryFlags: async () => {
        if (!hooks.repository?.getGroundStoryFlags || !hooks.isActive(session) ||
            !hooks.isWorldIdle(playerIdForTown))
          throw new Error("rescue-story-flags-unavailable");
        return hooks.repository.getGroundStoryFlags(playerIdForTown);
      },
    })) return;
    const distributed = decodeDistributedDungeonEntry(raw);
    if (distributed) {
      hooks.onDistributedEntry?.(session, distributed);
      return;
    }
    if (hooks.onActiveCommand?.(session, raw)) return;
    // A valid start against a world server without the opt-in live controller
    // used to disappear silently. Never manufacture a clear or local run.
    const disabledStart = decodeDungeonActiveCommand(raw);
    if (disabledStart?.kind === "start") {
      const response = dungeonGameErrorFrame(disabledStart.requestId, "FEATURE_DISABLED");
      if (response && hooks.isActive(session)) hooks.send(response);
      return;
    }
    if (hooks.onLobbyCommand?.(session, raw)) return;
    const request = decodeDungeonReadRequest(raw);
    if (!request) return;
    // Roster/preflight must not persist a world snapshot while a Dungeon
    // admission or active turn holds the exclusive character lease.
    if (hooks.admissionFence?.isLocked(session.playerId)) {
      reply(session, request.kind, {
        requestId: request.requestId, ok: false, error: "BUSY",
      });
      return;
    }
    if (busy) {
      reply(session, request.kind, { requestId: request.requestId, ok: false, error: "BUSY" });
      return;
    }
    const now = Date.now();
    if (now < nextAllowedAt) {
      reply(session, request.kind, { requestId: request.requestId, ok: false, error: "RATE_LIMITED" });
      return;
    }
    nextAllowedAt = now + 500;
    const repository = hooks.repository;
    if (!repository) {
      reply(session, request.kind, { requestId: request.requestId, ok: false, error: "UNAVAILABLE" });
      return;
    }
    const playerId = session.playerId;
    const requiresLease = request.kind === "admission-check" ||
      request.kind === "town-save" || request.kind === "starter-choice" ||
      request.kind === "rescue-story" || request.kind === "rescue-cinematic";
    if (requiresLease && !hooks.isWorldIdle(playerId)) {
      reply(session, request.kind,
        { requestId: request.requestId, ok: false, error: "WORLD_BUSY" });
      return;
    }
    const fence = requiresLease ? hooks.admissionFence : undefined;
    // Explicit saves and preflight must hold the global world-action fence.
    if (requiresLease && !fence) {
      reply(session, request.kind,
        { requestId: request.requestId, ok: false, error: "UNAVAILABLE" });
      return;
    }
    if ((request.kind === "rescue-story" || request.kind === "rescue-cinematic") &&
        (!repository.getStoryUnlockedIndex || !repository.getGroundStoryFlags ||
         !repository.grantGroundStoryFlag)) {
      reply(session, request.kind, {requestId: request.requestId,
        ok: false, error: "UNAVAILABLE"});
      return;
    }
    if (request.kind === "starter-choice" && !repository.chooseStarter) {
      reply(session, request.kind,
        { requestId: request.requestId, ok: false, error: "UNAVAILABLE" });
      return;
    }
    if (fence && !fence.reserve(playerId, session)) {
      reply(session, request.kind,
        { requestId: request.requestId, ok: false, error: "BUSY" });
      return;
    }
    busy = true;
    void (async () => {
      try {
        if (fence) hooks.onReserved(playerId);
        // Preflight checks the durable owner after every earlier world save.
        // The temporary lease blocks new incoming world actions during the save.
        await hooks.syncWorldPlayer(playerId);
        if (!hooks.isActive(session) || fence && !fence?.isOwner(playerId, session)) return;
        if (request.kind === "town-save") {
          // The ack is sent only after the durable world sync completed.
          reply(session, request.kind, { requestId: request.requestId, ok: true });
          return;
        }
        if (request.kind === "rescue-cinematic") {
          const active = () => hooks.isActive(session) &&
            Boolean(fence?.isOwner(playerId, session)) && hooks.isWorldIdle(playerId);
          // The opening is personal and only exists after an authenticated named starter.
          if (request.sceneId === "awakening-prologue") {
            if (!repository.getStarter) {
              reply(session, request.kind, {requestId: request.requestId, ok:false, error:"UNAVAILABLE"});
              return;
            }
            const starter = await repository.getStarter(playerId);
            if (!active()) {
              reply(session, request.kind, {requestId: request.requestId, ok:false, error:"WORLD_BUSY"});
              return;
            }
            if (!starter?.nickname) {
              reply(session, request.kind, {requestId: request.requestId, ok:false, error:"STORY_LOCKED"});
              return;
            }
          }
          const result = await handleRescueCinematic({
            getStoryUnlockedIndex: id => repository.getStoryUnlockedIndex!(id),
            getGroundStoryFlags: id => repository.getGroundStoryFlags!(id),
            grantGroundStoryFlag: (id, flag) => repository.grantGroundStoryFlag!(id, flag),
          }, playerId, request, active, request.sceneId);
          if (!result || !active()) {
            reply(session, request.kind, {requestId: request.requestId, ok:false, error:"WORLD_BUSY"});
            return;
          }
          if (result && active()) {
            if (request.sceneId === "fugitive-departure" && result.ok && result.state.completed) {
              const checkpoint = await repository.getStoryUnlockedIndex!(playerId);
              if (!active()) return;
              if (isFugitiveCheckpoint(checkpoint)) {
                townPresence?.revokePlayer(playerId, session);
                pmdoPresence?.revokePlayer(playerId);
              }
            }
            reply(session, request.kind, { requestId: request.requestId, ...result });
          }
          return;
        }
        if (request.kind === "rescue-story") {
          // Legacy clients may read a previously confirmed reunion, but no
          // longer bypass the ordered cinematic by writing its final flag.
          const cleared = await repository.getStoryUnlockedIndex!(playerId);
          if (!hooks.isActive(session) || !fence?.isOwner(playerId, session) ||
              !hooks.isWorldIdle(playerId)) return;
          if (!Number.isSafeInteger(cleared) || cleared < 1) {
            reply(session, request.kind, {requestId: request.requestId,
              ok: false, error: "STORY_LOCKED"});
            return;
          }
          const flags = await repository.getGroundStoryFlags!(playerId);
          if (!hooks.isActive(session) || !fence?.isOwner(playerId, session) ||
              !hooks.isWorldIdle(playerId)) return;
          reply(session, request.kind, {requestId: request.requestId,
            ok: flags.has(RESCUE_STORY_REUNION_FLAG),
            ...(flags.has(RESCUE_STORY_REUNION_FLAG) ? {seen:true} : {error:"STORY_LOCKED"})});
          return;
        }
        if (request.kind === "starter-choice") {
          const isChoiceActive = () => hooks.isActive(session) &&
            Boolean(fence?.isOwner(playerId, session)) && hooks.isWorldIdle(playerId);
          const starter = await repository.chooseStarter!(playerId,
            request.individualId, request.nickname, isChoiceActive);
          if (!isChoiceActive()) return;
          reply(session, request.kind, { requestId: request.requestId, ok: true, starter });
          return;
        }
        if (request.kind === "admission-check") {
          if (!hooks.isWorldIdle(playerId)) {
            reply(session, request.kind,
              { requestId: request.requestId, ok: false, error: "WORLD_BUSY" });
            return;
          }
          const admission = await repository.checkAdmission(playerId, request.individualId);
          if (!hooks.isActive(session) || fence && !fence?.isOwner(playerId, session)) return;
          if (!hooks.isWorldIdle(playerId)) {
            reply(session, request.kind,
              { requestId: request.requestId, ok: false, error: "WORLD_BUSY" });
            return;
          }
          reply(session, request.kind, { requestId: request.requestId, ok: true, ...admission });
          return;
        }
        const roster = await repository.listOwned(playerId);
        if (roster.length > 276) throw new Error("dungeon-roster-limit");
        if (!hooks.isActive(session)) return;
        // A failed historical run must not hide an otherwise valid owned collection.
        let savedRun: DungeonClientView | null = null;
        let resumeError = false;
        try {
          const run = await repository.resume(playerId);
          savedRun = run === null ? null : repository.projectView
            ? await repository.projectView(run) : await projectFallback(run);
          if (!hooks.isActive(session)) return;
        } catch {
          resumeError = true;
        }
        const starter = repository.getStarter ? await repository.getStarter(playerId) : undefined;
        // Return the same persisted cleared-run prefix used by the town story.
        // Never infer progress from client previews or the chosen starter.
        const unlockedStageIndex = repository.getStoryUnlockedIndex
          ? await repository.getStoryUnlockedIndex(playerId) : undefined;
        // An unavailable optional story-flag read must not hide a valid
        // authenticated starter, roster or saved Dungeon run.
        let storyFlags: ReadonlySet<string> | undefined;
        if (repository.getGroundStoryFlags) {
          try { storyFlags = await repository.getGroundStoryFlags(playerId); }
          catch { storyFlags = undefined; }
        }
        if (!hooks.isActive(session)) return;
        reply(session, request.kind, { requestId: request.requestId, ok: true, roster,
          savedRun, ...(starter !== undefined ? { starter } : {}),
          ...(unlockedStageIndex !== undefined ? { unlockedStageIndex,
            fugitiveStatus: fugitiveStoryStatus(unlockedStageIndex, storyFlags) } : {}),
          ...(hooks.liveGameplayAvailable !== undefined
            ? { liveGameplayAvailable: hooks.liveGameplayAvailable } : {}),
          ...(storyFlags !== undefined ? { caterpieReunionSeen:
            storyFlags.has(RESCUE_STORY_REUNION_FLAG),
            baseArrivalPending: rescueBaseArrivalPending(storyFlags),
            magnemiteCinematic: pendingMagnemiteCinematic(unlockedStageIndex, storyFlags),
            diglettCinematic: pendingDiglettCinematic(unlockedStageIndex, storyFlags),
            metapodCinematic: savedRun || resumeError ? null : pendingMetapodCinematic(unlockedStageIndex, storyFlags),
            jumpluffCinematic: savedRun || resumeError ? null : pendingJumpluffCinematic(unlockedStageIndex, storyFlags),
            shiftryCinematic: savedRun || resumeError ? null : pendingShiftryCinematic(unlockedStageIndex, storyFlags),
            xatuCinematic: savedRun || resumeError ? null : pendingXatuCinematic(unlockedStageIndex, storyFlags),
            lapisCinematic: savedRun || resumeError ? null : pendingLapisCinematic(unlockedStageIndex, storyFlags),
            blazeCinematic: savedRun || resumeError ? null : pendingBlazeCinematic(unlockedStageIndex, storyFlags),
            frostyCinematic: savedRun || resumeError ? null : pendingFrostyCinematic(unlockedStageIndex, storyFlags) } : {}),
          ...(resumeError ? { resumeError: true } : {}) });
      } catch (error) {
        const notOwned = request.kind === "admission-check" &&
          error instanceof Error &&
          error.message === "dungeon-pokemon-not-owned-or-ambiguous";
        const choiceError = request.kind === "starter-choice" && error instanceof Error ?
          error.message === "dungeon-starter-already-chosen" ? "ALREADY_CHOSEN" :
            error.message === "dungeon-pokemon-not-owned-or-ambiguous" ? "NOT_OWNED" :
              error.message === "dungeon-starter-session-stale" ? "BUSY" :
                "UNAVAILABLE" : null;
        reply(session, request.kind, { requestId: request.requestId, ok: false,
          error: choiceError ?? (notOwned ? "NOT_OWNED" : "UNAVAILABLE") });
      } finally {
        if (fence) fence.release(playerId, session);
        busy = false;
      }
    })();
  });
}

