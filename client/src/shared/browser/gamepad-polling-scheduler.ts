/** Maximum delay between checks when no usable controller is connected. */
export const DISCONNECTED_GAMEPAD_POLL_MS = 500;

/**
 * Share browser sampling, connection events and visibility lifecycle between
 * world and battle gamepad inputs. A sample returns null for a responsive
 * animation-frame follow-up, or a delay in ms for a low-frequency recheck.
 * Input state and button interpretation remain owned by each consumer.
 */
export class GamepadPollingScheduler {
  private mounted = false;
  private frame: number | null = null;
  private idleTimer: number | null = null;

  constructor(
    private readonly windowRef: Window,
    private readonly documentRef: Document | undefined,
    private readonly sample: () => number | null,
    private readonly onSuspend?: () => void,
  ) {}

  mount(): void {
    if (this.mounted) return;
    this.mounted = true;
    this.windowRef.addEventListener("gamepadconnected", this.wake);
    this.windowRef.addEventListener("gamepaddisconnected", this.wake);
    this.documentRef?.addEventListener("visibilitychange", this.onVisibilityChange);
    this.wake();
  }

  /** Release both scheduled callbacks and external listeners. */
  destroy(): void {
    if (!this.mounted) return;
    this.mounted = false;
    this.windowRef.removeEventListener("gamepadconnected", this.wake);
    this.windowRef.removeEventListener("gamepaddisconnected", this.wake);
    this.documentRef?.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.stopScheduled();
  }

  private stopScheduled(): void {
    if (this.frame !== null) this.windowRef.cancelAnimationFrame(this.frame);
    if (this.idleTimer !== null) this.windowRef.clearTimeout(this.idleTimer);
    this.frame = null;
    this.idleTimer = null;
  }

  private readonly tick = (): void => {
    if (!this.mounted || this.frame === null) return;
    this.frame = null; // The browser has consumed this callback.
    if (this.documentRef?.hidden) {
      this.onSuspend?.();
      return;
    }

    const delayMs = this.sample();
    // A sampled action can synchronously unmount/destroy the input.
    if (!this.mounted) return;
    if (delayMs === null) {
      this.wake();
    } else if (this.idleTimer === null) {
      this.idleTimer = this.windowRef.setTimeout(this.wake, Math.max(0, delayMs));
    }
  };

  /** Events interrupt idle waits so plugging in a controller responds at once. */
  private readonly wake = (): void => {
    if (!this.mounted || this.documentRef?.hidden) return;
    if (this.idleTimer !== null) this.windowRef.clearTimeout(this.idleTimer);
    this.idleTimer = null;
    if (this.frame === null) {
      this.frame = this.windowRef.requestAnimationFrame(this.tick);
    }
  };

  /** A background tab never keeps a gamepad animation frame or timer alive. */
  private readonly onVisibilityChange = (): void => {
    if (this.documentRef?.hidden) {
      this.stopScheduled();
      this.onSuspend?.();
    } else {
      this.wake();
    }
  };
}
