import { gamepadButtonGlyph, gamepadFamily, type GamepadFamily } from "./gamepad-glyphs.js";

export type InputGlyphSet = GamepadFamily | "keyboard";
type GlyphMode = "auto" | "keyboard" | "xbox" | "nintendo" | "playstation";
type GamepadGlyph = number | "dpad" | "left-stick" | "right-stick" | "share" | "touchpad";

export function parseInputGlyphMode(value: unknown): GlyphMode {
  switch (typeof value === "string" ? value.trim().toLowerCase() : "") {
    case "keyboard": return "keyboard";
    case "xbox": return "xbox";
    case "switch": return "nintendo";
    case "playstation": return "playstation";
    default: return "auto";
  }
}

const mode = parseInputGlyphMode(import.meta.env?.VITE_MONDRIA_INPUT_GLYPHS);
const sets: readonly InputGlyphSet[] = ["keyboard", "xbox", "nintendo", "playstation", "steamdeck", "generic"];

export function inputGlyphSet(pad: Pick<Gamepad, "id"> | null, preference = mode): InputGlyphSet {
  return preference === "auto" ? (pad ? gamepadFamily(pad.id) : "keyboard") : preference;
}

export function syncInputGlyphSet(doc: Document, pad: Pick<Gamepad, "id"> | null): void {
  const set = inputGlyphSet(pad);
  if (doc.documentElement.dataset.inputGlyphs !== set) doc.documentElement.dataset.inputGlyphs = set;
}

export function inputGlyphLabel(set: InputGlyphSet, keyboard: string, control: GamepadGlyph): string {
  if (set === "keyboard") return keyboard;
  if (control === "dpad") return "✚";
  if (control === "left-stick") return "LS";
  if (control === "right-stick") return "RS";
  if (control === "share") return set === "nintendo" ? "Capture" : set === "xbox" ? "Share" : "";
  if (control === "touchpad") return set === "playstation" ? "Touchpad" : "";
  return gamepadButtonGlyph({ id: "" }, control, set);
}

/** CSS selects the visible glyph even when menus rebuild their controls. */
export function inputPrompt(doc: Document, keyboard: string, control: GamepadGlyph): HTMLElement {
  const prompt = doc.createElement("span");
  prompt.className = "mondria-input-prompt";
  for (const set of sets) {
    const glyph = doc.createElement("kbd");
    glyph.dataset.inputGlyph = set;
    glyph.textContent = inputGlyphLabel(set, keyboard, control);
    if (glyph.textContent) prompt.append(glyph);
  }
  return prompt;
}
