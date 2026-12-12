// src/modes/explorers/expedition/dungeon-map-art.ts
function dungeonMapCamera(scene, compact) {
  const width = Math.min(scene.width, compact ? 9 : 10);
  const height = Math.min(scene.height, 7);
  return {
    x: Math.max(0, Math.min(scene.hero.x - Math.floor(width / 2), scene.width - width)),
    y: Math.max(0, Math.min(scene.hero.y - Math.floor(height / 2), scene.height - height)),
    width,
    height
  };
}
var DTEF_RULE_MASKS = [
  28,
  124,
  112,
  20,
  68,
  80,
  31,
  255,
  241,
  17,
  0,
  65,
  7,
  199,
  193,
  5,
  16,
  null,
  245,
  95,
  84,
  4,
  85,
  64,
  125,
  215,
  69,
  21,
  1,
  81,
  247,
  223,
  23,
  209,
  116,
  92,
  253,
  127,
  29,
  113,
  197,
  71,
  93,
  117,
  87,
  213,
  119,
  221
];
function connected(rows, x, y, wall) {
  const char = rows[y]?.[x] ?? "?";
  return wall ? char === "#" : char === "." || char === ">";
}
function dtefRuleIndex(rows, x, y) {
  const wall = rows[y]?.[x] === "#";
  if (!wall && !connected(rows, x, y, false)) return 10;
  const neighbors = [
    [0, -1, 1],
    [1, -1, 2],
    [1, 0, 4],
    [1, 1, 8],
    [0, 1, 16],
    [-1, 1, 32],
    [-1, 0, 64],
    [-1, -1, 128]
  ];
  let mask = 0;
  for (const [dx, dy, bit] of neighbors)
    if (connected(rows, x + dx, y + dy, wall)) mask |= bit;
  if (!(mask & 1) || !(mask & 64)) mask &= ~128;
  if (!(mask & 1) || !(mask & 4)) mask &= ~2;
  if (!(mask & 16) || !(mask & 64)) mask &= ~32;
  if (!(mask & 16) || !(mask & 4)) mask &= ~8;
  const index = DTEF_RULE_MASKS.indexOf(mask);
  return index < 0 ? 10 : index;
}
function dungeonWallProximity(rows, x, y) {
  let twoTilesAway = false;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    if (dx === 0 && dy === 0) continue;
    if (!connected(rows, x + dx, y + dy, false)) continue;
    if (Math.max(Math.abs(dx), Math.abs(dy)) === 1) return 1;
    twoTilesAway = true;
  }
  return twoTilesAway ? 2 : 0;
}

// src/modes/explorers/expedition/dungeon-visual-motion.ts
var DUNGEON_WALK_MS = 240;
function dungeonNextWalkLeg(previous, next, active, now, durationMs = DUNGEON_WALK_MS) {
  const dx = next.x - previous.x, dy = next.y - previous.y;
  if (dx === 0 && dy === 0)
    return active && now - active.startedAt < durationMs ? active : null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 1 || !Number.isFinite(now))
    return null;
  const from = active ? dungeonWalkPosition(
    active.from,
    active.to,
    now - active.startedAt,
    durationMs
  ) : { x: previous.x, y: previous.y };
  return { from, to: { x: next.x, y: next.y }, startedAt: now };
}
function dungeonWalkPosition(from, to, elapsedMs, durationMs = DUNGEON_WALK_MS) {
  const t = Number.isFinite(elapsedMs) && Number.isFinite(durationMs) && durationMs > 0 ? Math.max(0, Math.min(1, elapsedMs / durationMs)) : 1;
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t
  };
}
export {
  DUNGEON_WALK_MS,
  dtefRuleIndex,
  dungeonMapCamera,
  dungeonNextWalkLeg,
  dungeonWalkPosition,
  dungeonWallProximity
};
