/**
 * What the new reader shows around the page: the running head, page
 * numbers, the progress bar, the page buttons and when the buttons show.
 * Stored with the other reader settings as strings.
 */

export type ProgressMode = "both" | "book" | "chapter" | "none";
export type ButtonsMode = "always" | "auto";

export interface DisplayOptions {
  /** Book and chapter title over the text. */
  showTitle: boolean;
  /** Page in the chapter (top) and in the book (bottom). */
  showPages: boolean;
  /** Minutes left in the chapter. */
  showTimeLeft: boolean;
  /** Previous/next page and chapter buttons beside the progress bar. */
  showNavButtons: boolean;
  progress: ProgressMode;
  /** "auto": buttons show when the mouse moves or the screen is touched. */
  buttons: ButtonsMode;
  /** Distraction-free: no title, numbers or progress; buttons on demand. */
  focus: boolean;
}

export const DISPLAY_KEYS: Record<keyof DisplayOptions, string> = {
  showTitle: "openReaderShowTitle",
  showPages: "openReaderShowPages",
  showTimeLeft: "openReaderShowTimeLeft",
  showNavButtons: "openReaderNavButtons",
  progress: "openReaderProgress",
  buttons: "openReaderButtons",
  focus: "openReaderFocus",
};

const PROGRESS_MODES: ProgressMode[] = ["both", "book", "chapter", "none"];

export const loadDisplay = (
  read: (key: string) => string | null | undefined
): DisplayOptions => {
  const flag = (key: keyof DisplayOptions, fallback: boolean) => {
    const value = read(DISPLAY_KEYS[key]);
    return value === "yes" ? true : value === "no" ? false : fallback;
  };
  const progress = read(DISPLAY_KEYS.progress) as ProgressMode;
  return {
    showTitle: flag("showTitle", true),
    showPages: flag("showPages", true),
    showTimeLeft: flag("showTimeLeft", true),
    showNavButtons: flag("showNavButtons", true),
    progress: PROGRESS_MODES.includes(progress) ? progress : "both",
    buttons: read(DISPLAY_KEYS.buttons) === "auto" ? "auto" : "always",
    focus: flag("focus", false),
  };
};

export const storedDisplayValue = (
  value: DisplayOptions[keyof DisplayOptions]
) => (typeof value === "boolean" ? (value ? "yes" : "no") : value);

/** How long buttons stay after the last mouse move or touch (ms). */
export const BUTTONS_IDLE_MS = 2500;

/**
 * Turns wheel events into page turns: one turn per wheel notch or per
 * trackpad swipe, ignoring the swipe's slowing tail.
 */
export class WheelPager {
  private sum = 0;
  private last = 0;
  private lockedUntil = 0;

  constructor(
    private readonly threshold = 40,
    private readonly cooldown = 400
  ) {}

  /** Returns 1 (next), -1 (previous) or 0 for a wheel event. */
  push(deltaX: number, deltaY: number, deltaMode: number, now: number) {
    let delta = Math.abs(deltaY) >= Math.abs(deltaX) ? deltaY : deltaX;
    if (deltaMode === 1) delta *= 16;
    else if (deltaMode === 2) delta *= 400;
    if (now - this.last > 250) this.sum = 0;
    this.last = now;
    if (now < this.lockedUntil) {
      // A trackpad's slowing tail keeps the lock on.
      if (Math.abs(delta) < 15) this.lockedUntil = now + 150;
      return 0;
    }
    this.sum += delta;
    if (Math.abs(this.sum) < this.threshold) return 0;
    const direction = this.sum > 0 ? 1 : -1;
    this.sum = 0;
    this.lockedUntil = now + this.cooldown;
    return direction;
  }
}
