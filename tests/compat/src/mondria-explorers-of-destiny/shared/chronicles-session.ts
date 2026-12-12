/** Cross-context port. Only Chronicles can attest a live world session. */
export type IsChroniclesSessionLive = (
  playerId: number,
  sessionId: string,
) => Promise<boolean>;
