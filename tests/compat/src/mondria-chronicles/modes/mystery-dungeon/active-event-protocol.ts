import type { DungeonClientView } from "../../../shared/dungeon-client-view.js";
import type { DungeonActiveReply } from "./active-session-coordinator.js";
import { dungeonEventFrame, validDungeonRequestId } from "./recovery-protocol.js";

/**
 * Canonical server-to-client Dungeon wire format.
 * The browser never sees the internal seed, unrevealed traps, room metadata
 * or any trainer identity. A snapshot comes from server-only projection.
 */
export function dungeonGameSessionFrame(
  view: DungeonClientView, requestId?: string,
): Uint8Array | null {
  if (requestId !== undefined && !validDungeonRequestId(requestId)) return null;
  return dungeonEventFrame("session", {
    view, ...(requestId === undefined ? {} : { requestId }),
  });
}

export function dungeonGameReplyFrame(
  requestId: string, requestedKind: "turn" | "abandon",
  reply: DungeonActiveReply,
): Uint8Array | null {
  if (!validDungeonRequestId(requestId)) return null;
  if (reply.kind === "rejected") return requestedKind === "abandon"
    ? dungeonEventFrame("error", { requestId, code: reply.reason })
    : dungeonEventFrame("turn", {
        requestId, accepted: false, closed: false,
        reason: reply.reason, view: reply.view,
      });
  if (reply.kind === "turn" && requestedKind === "turn")
    return dungeonEventFrame("turn", {
      requestId, accepted: reply.accepted, closed: reply.closed,
      view: reply.view, events: reply.events,
      ...(reply.reason === undefined ? {} : { reason: reply.reason }),
    });
  if (reply.kind === "abandon" && requestedKind === "abandon")
    return dungeonEventFrame("abandon", {
      requestId, status: reply.result.status, revision: reply.result.revision,
    });
  throw new Error("dungeon-command-reply-kind-mismatch");
}

/** Only fixed public error codes, not DB exception text. */
export function dungeonGameErrorFrame(
  requestId: string, code: "BUSY" | "STALE" | "UNAVAILABLE" | "WORLD_BUSY" | "FEATURE_DISABLED" | "STORY_LOCKED",
): Uint8Array | null {
  return validDungeonRequestId(requestId)
    ? dungeonEventFrame("error", { requestId, code }) : null;
}
