/** Transport-independent input accepted by the authoritative Battle Arena engine. */
export interface ArenaInput {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  cast: number | null;
  dodge: boolean;
}
