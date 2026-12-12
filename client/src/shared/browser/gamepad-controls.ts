const CONTROL_SELECTOR = [
  "button:not(:disabled)", "select:not(:disabled)",
  "input:not(:disabled):not([type=hidden])", "textarea:not(:disabled)",
  "details > summary:first-of-type", "a[href]",
  "[role='button']:not([aria-disabled='true'])", "[tabindex]:not([tabindex='-1'])",
].join(",");

export type GamepadMenuDirection = "up" | "down" | "left" | "right";

export function isGamepadControlVisible(element: HTMLElement): boolean {
  return !element.hidden && !element.closest("[hidden], [inert], [aria-hidden='true'], [aria-disabled='true']") &&
    element.getClientRects().length > 0 &&
    getComputedStyle(element).visibility !== "hidden" &&
    getComputedStyle(element).display !== "none";
}

export function selectableGamepadControls(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(CONTROL_SELECTOR))
    .filter(element => isGamepadControlVisible(element) &&
      !("disabled" in element && (element as HTMLButtonElement).disabled));
}

export function closestGamepadControl(
  controls: readonly HTMLElement[], current: HTMLElement, direction: GamepadMenuDirection,
): HTMLElement | null {
  const origin = current.getBoundingClientRect();
  const ox = origin.left + origin.width / 2;
  const oy = origin.top + origin.height / 2;
  let best: HTMLElement | null = null;
  let score = Infinity;
  for (const control of controls) {
    if (control === current) continue;
    const rect = control.getBoundingClientRect();
    const dx = rect.left + rect.width / 2 - ox;
    const dy = rect.top + rect.height / 2 - oy;
    const primary = direction === "left" ? -dx : direction === "right" ? dx :
      direction === "up" ? -dy : dy;
    if (primary <= 2) continue;
    const secondary = direction === "left" || direction === "right" ? Math.abs(dy) : Math.abs(dx);
    const candidate = primary + secondary * 2.7;
    if (candidate < score) { score = candidate; best = control; }
  }
  return best;
}

export function adjustGamepadMenuValue(element: HTMLElement, direction: GamepadMenuDirection): boolean {
  if (direction !== "left" && direction !== "right") return false;
  const step = direction === "left" ? -1 : 1;
  if (element.matches(":disabled") || element.closest("[aria-disabled='true'], [inert]")) return false;
  if (element instanceof HTMLInputElement && element.readOnly) return false;
  if (element instanceof HTMLInputElement && element.type === "number") {
    const min = element.min === "" ? 0 : Number(element.min);
    const max = element.max === "" ? Number.MAX_SAFE_INTEGER : Number(element.max);
    const increment = Number(element.step || 1);
    const delta = Number.isFinite(increment) && increment > 0 ? increment : 1;
    const next = Math.max(min, Math.min(max, (Number(element.value) || 0) + step * delta));
    element.value = String(next);
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }
  if (element instanceof HTMLInputElement && element.type === "range") {
    const min = Number(element.min || 0), max = Number(element.max || 100);
    const increment = Number(element.step || 1);
    const amount = Number.isFinite(increment) && increment > 0 ? increment : 1;
    element.value = String(Math.max(min, Math.min(max, Number(element.value) + step * amount)));
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }
  if (element instanceof HTMLSelectElement) {
    const options = Array.from(element.options).filter(option => !option.disabled && !option.closest("optgroup[disabled]"));
    const position = options.findIndex(option => option.value === element.value);
    const next = options[Math.max(0, Math.min(options.length - 1, position + step))];
    if (next) {
      element.value = next.value;
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return true;
  }
  return false;
}
