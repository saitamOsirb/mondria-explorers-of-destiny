export const PLAZA_TILE = 16;

const BUILDINGS = {
  B: ["#aa513d", "#77372c", "#ffdfa0"],
  P: ["#577b91", "#364f6b", "#fff0bb"],
  S: ["#b6833e", "#78502f", "#fce7a0"],
  M: ["#96749e", "#654764", "#f7cc92"],
  D: ["#597b56", "#354f40", "#eac489"],
} as const;

export function paintTownPlaza(canvas: HTMLCanvasElement, terrain: readonly string[], onReady:()=>void=()=>{}): void {
  // The shared server now sends a 120x90 collision map matching the supplied
  // Pokémon Square sheet. Keep its reference labels/animation strips out of play.
  if (terrain.length === 90 && terrain[0]?.length === 120) {
    canvas.width = 960;
    canvas.height = 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#264b37";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const image = canvas.ownerDocument.createElement("img");
    image.decoding = "async";
    image.onload = () => {
      if (image.naturalWidth !== 1064 || image.naturalHeight !== 1007) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 45, 24, 958, 719, 0, 0, canvas.width, canvas.height);
      onReady();
    };
    image.onerror=()=>onReady();
    image.src = "/ui/mystery-dungeon/official-square/square-sheet.png";
    return;
  }
  canvas.width = (terrain[0]?.length ?? 0) * PLAZA_TILE;
  canvas.height = terrain.length * PLAZA_TILE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const tile = (x: number, y: number) => terrain[y]?.[x];
  for (const [y, row] of terrain.entries()) {
    for (let x = 0; x < row.length; x++) {
      const kind = row[x];
      const px = x * PLAZA_TILE, py = y * PLAZA_TILE;
      const noise = (x * 67 + y * 53 + x * y * 11) % 19;
      const road = kind === "=" || kind === "E";
      rect(road ? "#cbb27c" : "#76a261", px, py, 16, 16);
      rect(road ? "#b39a6b" : "#5e8b53", px + noise % 11, py + noise % 13, 3, 1);
      if (!road && noise < 4) {
        rect("#eac465", px + 5, py + 8, 2, 2);
        rect("#f1db9b", px + 9, py + 12, 1, 2);
      }
      if (kind === "E") {
        rect("#7f6850", px, py + 2, 16, 10);
        rect("#b7976a", px + 1, py + 3, 14, 7);
        rect("#f4d797", px + 7, py + 5, 2, 4);
      }
      if (kind === "~") {
        rect("#676d66", px, py, 16, 16);
        rect("#a4b1a1", px + (tile(x - 1, y) === "~" ? 0 : 2), py + 1,
          tile(x - 1, y) === "~" && tile(x + 1, y) === "~" ? 16 : 14, 14);
        rect("#478b9d", px + (tile(x - 1, y) === "~" ? 0 : 4), py + 3,
          tile(x - 1, y) === "~" && tile(x + 1, y) === "~" ? 16 : 12, 10);
        rect("#9cddd6", px + 5, py + 5 + noise % 4, 5, 1);
        if (tile(x - 1, y) === "~" && tile(x + 1, y) === "~" && tile(x, y - 1) !== "~") {
          rect("#c6cbb1", px + 6, py + 4, 5, 10);
          rect("#cff2da", px + 7, py + 1, 3, 8);
        }
      }
    }
  }
  for (const [y, row] of terrain.entries()) {
    for (let x = 0; x < row.length; x++) {
      const kind = row[x];
      const px = x * PLAZA_TILE, py = y * PLAZA_TILE;
      if (kind === "#") {
        rect("#47714b", px + 1, py + 5, 15, 12);
        rect("#765b42", px + 7, py + 10, 3, 6);
        rect("#315d47", px + 1, py + 2, 14, 11);
        rect("#3e774c", px + 3, py, 10, 10);
        rect("#609659", px + 4, py + 1, 6, 3);
      }
      if (!kind || !Object.hasOwn(BUILDINGS, kind) ||
          tile(x - 1, y) === kind || tile(x, y - 1) === kind) continue;
      const [roof, shade, wall] = BUILDINGS[kind as keyof typeof BUILDINGS];
      let width = 1, height = 1;
      while (tile(x + width, y) === kind) width++;
      while (tile(x, y + height) === kind) height++;
      const w = width * PLAZA_TILE, h = height * PLAZA_TILE;
      rect("#354f3c", px + 2, py + 5, w, h - 3);
      rect(wall, px + 4, py + 18, w - 8, h - 21);
      rect(shade, px + 2, py + 8, w - 4, h - 24);
      rect(roof, px + 6, py + 3, w - 12, h - 25);
      for (let line = 10; line < h - 26; line += 6) {
        rect(shade, px + 6, py + line, w - 12, 1);
      }
      const entranceY = kind === "D" ? py + 3 : py + h - 17;
      rect("#493b35", px + (w >> 1) - 7, entranceY, 14, 14);
      rect("#9f7553", px + (w >> 1) - 5, entranceY + 2, 10, 12);
      for (const wx of [12, w - 23]) {
        rect("#694e43", px + wx, py + h - 16, 11, 9);
        rect("#9cd5d0", px + wx + 2, py + h - 14, 7, 5);
      }
    }
  }
  onReady();
}
