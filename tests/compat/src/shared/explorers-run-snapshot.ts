/** Authenticated private-IPC checkpoint envelope; payload is untrusted until restored. */
export interface ExplorersRunSnapshot {
  readonly revision: number;
  readonly status: "active" | "cleared" | "fainted" | "abandoned";
  readonly run: unknown;
}
