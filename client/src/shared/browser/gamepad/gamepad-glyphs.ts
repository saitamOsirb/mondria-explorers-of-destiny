export type GamepadFamily = "xbox" | "playstation" | "nintendo" | "steamdeck" | "generic";

export function gamepadFamily(id: string): GamepadFamily {
  if (/dualshock|dualsense|playstation|vendor:\s*054c|(?:^|\b)054c-[\da-f]{4}|sony interactive entertainment/i.test(id)) return "playstation";
  if (/nintendo|joy[ -]?con|switch pro|vendor:\s*057e|(?:^|\b)057e-[\da-f]{4}/i.test(id)) return "nintendo";
  if (/steam[ -]?deck|vendor:\s*28de\s+product:\s*1205/i.test(id)) return "steamdeck";
  return /xbox|xinput|x-box|vendor:\s*045e|(?:^|\b)045e-[\da-f]{4}/i.test(id) ? "xbox" : "generic";
}

const xboxLabels = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Menu", "L3", "R3", "↑", "↓", "←", "→", "Guide"] as const;
const playstationLabels = ["×", "○", "□", "△", "L1", "R1", "L2", "R2", "Share / Create", "Options", "L3", "R3", "↑", "↓", "←", "→", "PS"] as const;
const nintendoLabels = ["B", "A", "Y", "X", "L", "R", "ZL", "ZR", "−", "+", "L Stick", "R Stick", "↑", "↓", "←", "→", "Home"] as const;
const steamdeckLabels = ["A", "B", "X", "Y", "L1", "R1", "L2", "R2", "View", "Menu", "L3", "R3", "↑", "↓", "←", "→", "Steam"] as const;
const genericLabels = ["1", "2", "3", "4", "L1", "R1", "L2", "R2", "Select", "Start", "L3", "R3", "↑", "↓", "←", "→", "Home"] as const;

export function gamepadButtonGlyph(pad: Pick<Gamepad, "id">, index: number, family = gamepadFamily(pad.id)): string {
  const labels = family === "playstation" ? playstationLabels : family === "nintendo" ? nintendoLabels : family === "steamdeck" ? steamdeckLabels : family === "xbox" ? xboxLabels : genericLabels;
  return labels[index] ?? String(index + 1);
}

/** Physical button numbers are deliberately distinct from logical glyphs. */
export function gamepadPhysicalButtonLabel(index: number): string {
  return Number.isSafeInteger(index) && index >= 0 ? `#${index + 1}` : "—";
}
