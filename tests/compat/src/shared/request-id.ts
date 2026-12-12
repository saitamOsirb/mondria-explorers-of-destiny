/** Strictly bounded id used by Dungeon and rescue commands. */
export function validDungeonRequestId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,48}$/.test(value);
}
