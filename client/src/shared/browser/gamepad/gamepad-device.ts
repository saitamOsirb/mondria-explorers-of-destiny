export interface GamepadLayout {
  /** Standard button index -> physical button index. */
  readonly buttons: readonly number[];
  /** Standard axis index -> physical axis index. */
  readonly axes: readonly number[];
  readonly invertedAxes?: readonly boolean[];
  readonly deadZone?: number;
  readonly sensitivity?: number;
}

const layouts = new Map<string, GamepadLayout>();
const STORAGE_KEY = "mondria.gamepad.layouts.v1";
let loaded = false;

function loadLayouts(): void {
  if (loaded) return;
  loaded = true;
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return;
    const entries: unknown = JSON.parse(raw);
    if (!Array.isArray(entries)) return;
    for (const entry of entries) {
      if (!Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== "string") continue;
      try { setLayout(entry[0], entry[1]); } catch { /* Ignore invalid stored profiles individually. */ }
    }
  } catch { /* Storage may be unavailable or corrupted. */ }
}

function persistLayouts(): void {
  try { globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify([...layouts])); }
  catch { /* Keep the in-memory configuration if storage is unavailable. */ }
}
const released: GamepadButton = { pressed: false, touched: false, value: 0 };

function setLayout(id: string, layout: GamepadLayout): void {
  if (!id || !layout || !Array.isArray(layout.buttons) || !Array.isArray(layout.axes) ||
      (layout.invertedAxes !== undefined && !Array.isArray(layout.invertedAxes)) ||
      layout.buttons.length < 12 || layout.axes.length < 2 ||
      [...layout.buttons, ...layout.axes].some(index => !Number.isSafeInteger(index) || index < -1)) {
    throw new Error("Invalid gamepad layout");
  }
  const deadZone = layout.deadZone ?? 0;
  const sensitivity = layout.sensitivity ?? 1;
  if (!Number.isFinite(deadZone) || deadZone < 0 || deadZone >= 1 ||
      !Number.isFinite(sensitivity) || sensitivity < 0.25 || sensitivity > 3 ||
      layout.invertedAxes?.some(value => typeof value !== "boolean")) {
    throw new Error("Invalid gamepad calibration");
  }
  layouts.set(id, { buttons: [...layout.buttons], axes: [...layout.axes],
    invertedAxes: [...(layout.invertedAxes ?? [])], deadZone, sensitivity });
}

export function registerGamepadLayout(id: string, layout: GamepadLayout): void {
  loadLayouts();
  setLayout(id, layout);
  persistLayouts();
}

export function unregisterGamepadLayout(id: string): void {
  loadLayouts();
  if (layouts.delete(id)) persistLayouts();
}

export function getGamepadLayout(id: string): GamepadLayout | undefined {
  loadLayouts();
  const layout = layouts.get(id);
  return layout ? { ...layout, buttons: [...layout.buttons], axes: [...layout.axes],
    invertedAxes: [...(layout.invertedAxes ?? [])] } : undefined;
}

export function calibrateGamepadAxis(value: number, deadZone: number, sensitivity: number, inverted = false): number {
  if (!Number.isFinite(value)) return 0;
  const magnitude = Math.min(1, Math.abs(value));
  if (magnitude <= deadZone) return 0;
  return Math.sign(value) * (inverted ? -1 : 1) *
    Math.min(1, (magnitude - deadZone) / (1 - deadZone) * sensitivity);
}

let captureActive = false;
const pendingRelease = new Map<number, string>();

export function setGamepadCaptureActive(active: boolean, pad?: Pick<Gamepad, "index" | "id">): void {
  captureActive = active;
  if (active && pad) pendingRelease.set(pad.index, pad.id);
}

export function normalizeGamepad(pad: Gamepad, diagnostic = false): Gamepad | null {
  if (!diagnostic) {
    if (captureActive) return null;
    const pending = pendingRelease.get(pad.index);
    if (pending !== undefined) {
      if (!pad.connected || pending !== pad.id) pendingRelease.delete(pad.index);
      else {
        // Only digital controls need release; uncentered raw axes must not lock input.
        if (pad.buttons.every(button => !button.pressed && button.value < 0.25))
          pendingRelease.delete(pad.index);
        return null;
      }
    }
  }
  if (!pad.connected) return null;
  loadLayouts();
  const layout = layouts.get(pad.id);
  if (!layout && pad.mapping === "standard") {
    return pad.buttons.length >= 12 && pad.axes.length >= 2 ? pad : null;
  }
  if (!layout) return null;
  return {
    id: pad.id, index: pad.index, connected: pad.connected,
    mapping: "standard", timestamp: pad.timestamp,
    buttons: Array.from({ length: 17 }, (_, index) => pad.buttons[layout.buttons[index] ?? -1] ?? released),
    axes: Array.from({ length: 4 }, (_, index) => calibrateGamepadAxis(
      pad.axes[layout.axes[index] ?? -1] ?? 0, layout.deadZone ?? 0,
      layout.sensitivity ?? 1, layout.invertedAxes?.[index] ?? false)),
    vibrationActuator: pad.vibrationActuator,
  } as Gamepad;
}

/** Browsers can deny Gamepad API access through permissions policy. */
export function readGamepads(navigatorRef: Navigator | undefined): readonly (Gamepad | null)[] {
  try {
    return navigatorRef?.getGamepads?.() ?? [];
  } catch {
    return [];
  }
}

export function activeGamepad(win: Window): Gamepad | null {
  for (const pad of readGamepads(win.navigator)) {
    if (!pad) continue;
    const normalized = normalizeGamepad(pad);
    if (normalized) return normalized;
  }
  return null;
}
