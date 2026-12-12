import { activeGamepad } from "./gamepad-device.js";
import { GamepadMenuInput } from "./gamepad-menu-input.js";
import { inputGlyphLabel, inputGlyphSet, inputPrompt, syncInputGlyphSet } from "./input-prompts.js";
import { DISCONNECTED_GAMEPAD_POLL_MS, GamepadPollingScheduler } from "../gamepad-polling-scheduler.js";
import "./input-prompts.css";

export interface GamepadShellActions {
  onBack?: () => void;
  onMenu?: () => void;
}

export function mountGamepadShell(start: HTMLButtonElement | null, menu: () => HTMLElement | null, actions: GamepadShellActions = {}): void {
  start?.querySelector(".intro-start__label")?.before(inputPrompt(document, "Enter", 0));
  syncInputGlyphSet(document, null);
  // Same-origin static Explorers screens run outside the Vite module graph.
  Object.assign(window, { mondriaInput: {
    sample: activeGamepad,
    glyph: (pad: Gamepad | null, keyboard: string, button: number) =>
      inputGlyphLabel(inputGlyphSet(pad), keyboard, button),
  } });
  const titleVisible = () => !!start && !start.disabled && !start.closest("[hidden]");
  const modal = () => document.querySelector<HTMLElement>("dialog[open], .mondria-settings-backdrop");
  document.addEventListener("keydown", event => {
    if (!titleVisible() || event.repeat || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    if (event.target instanceof Element && event.target.closest("input,textarea,select,button,a,[contenteditable='true']")) return;
    if (modal()) return;
    event.preventDefault();
    start?.click();
  });

  const shellMenu = new GamepadMenuInput();
  let previousStart = false;
  let previousMenu = false;
  new GamepadPollingScheduler(window, document, () => {
    const pad = activeGamepad(window);
    syncInputGlyphSet(document, pad);
    const startPressed = !!(pad?.buttons[0]?.pressed || pad?.buttons[9]?.pressed);
    const activate = startPressed && !previousStart;
    previousStart = startPressed;
    const menuPressed = !!pad?.buttons[9]?.pressed;
    const menuActivated = menuPressed && !previousMenu;
    previousMenu = menuPressed;
    const overlay = modal();
    const focused = document.hasFocus();
    const surface = focused ? menu() : null;
    if (menuActivated && focused && surface && !overlay && actions.onMenu) {
      actions.onMenu();
      return pad ? null : DISCONNECTED_GAMEPAD_POLL_MS;
    }
    const inputRoot = focused && (surface || titleVisible()) && !overlay?.hasAttribute("data-own-gamepad")
      ? overlay ?? surface : null;
    shellMenu.sample(pad, inputRoot, performance.now(), () => {
      if (overlay instanceof HTMLDialogElement) {
        if (overlay.dispatchEvent(new Event("cancel", { cancelable: true }))) overlay.close();
      } else if (!overlay) actions.onBack?.();
    });
    if (activate && focused && titleVisible() && !overlay) start?.click();
    return pad ? null : DISCONNECTED_GAMEPAD_POLL_MS;
  }).mount();
}
