/** Value object: the authenticated Chronicles identity controls Explorer runs. */
export interface ExplorersRunOwner {
  readonly playerId: number;
  readonly sessionId: string;
}

/** Never construct run ownership from a public WebSocket message. */
export function validateExplorersRunOwner(owner: ExplorersRunOwner): void {
  if (!Number.isSafeInteger(owner.playerId) || owner.playerId < 1 ||
      typeof owner.sessionId !== "string" || owner.sessionId.length < 1 ||
      owner.sessionId.length > 128)
    throw new RangeError("invalid-explorers-run-owner");
}
