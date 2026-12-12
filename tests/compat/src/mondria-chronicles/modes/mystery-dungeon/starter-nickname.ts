/** Dungeon identity only: a short player-chosen display name, never SQL or markup. */
export function validDungeonStarterNickname(value: unknown): value is string {
  return typeof value === "string" && value === value.trim() &&
    [...value].length >= 1 && [...value].length <= 16 &&
    /^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u.test(value);
}
