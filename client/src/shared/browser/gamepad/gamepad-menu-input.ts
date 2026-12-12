import {
  adjustGamepadMenuValue, closestGamepadControl, selectableGamepadControls, type GamepadMenuDirection,
} from "../gamepad-controls.js";

export function gamepadMenuDirection(pad: Gamepad): GamepadMenuDirection | null {
  const x = pad.axes[0] ?? 0;
  const y = pad.axes[1] ?? 0;
  if (pad.buttons[12]?.pressed || y < -0.5) return "up";
  if (pad.buttons[13]?.pressed || y > 0.5) return "down";
  if (pad.buttons[14]?.pressed || x < -0.5) return "left";
  if (pad.buttons[15]?.pressed || x > 0.5) return "right";
  return null;
}

export class GamepadMenuInput {
  private confirm = false;
  private cancel = false;
  private direction: GamepadMenuDirection | null = null;
  private lastMove = -Infinity;

  sample(pad: Gamepad | null, root: HTMLElement | null, now: number, onBack?: () => void): void {
    const confirm = !!pad?.buttons[0]?.pressed;
    const cancel = !!pad?.buttons[1]?.pressed;
    const direction = pad ? gamepadMenuDirection(pad) : null;
    const goBack = cancel && !this.cancel;
    const activate = confirm && !this.confirm;
    const move = direction && (direction !== this.direction || now - this.lastMove >= 190);
    this.confirm = confirm;
    this.cancel = cancel;
    this.direction = direction;
    if (!root) return;

    if (goBack && onBack) {
      onBack();
      return;
    }
    if (!move && !activate) return;
    const controls = selectableGamepadControls(root);
    const current = controls.find(control => control === root.ownerDocument.activeElement);
    if (move) {
      this.lastMove = now;
      if (current && adjustGamepadMenuValue(current, direction)) return;
      const next = current ? closestGamepadControl(controls, current, direction) : controls[0];
      next?.focus();
    } else if (activate) {
      if (!current) {
        controls[0]?.focus();
      } else if (!current.matches("input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), select, textarea")) {
        current.click();
      }
    }
  }
}
