/**
 * What the new reader shows around the page: the running head, page
 * numbers, the progress bar, the page buttons and when the buttons show.
 * Stored with the other reader settings as strings.
 */

export type ProgressMode = "both" | "book" | "chapter" | "none";
/** How pages turn; pages/openReader/turnEffects.ts shows them. */
export const PAGE_TURNS = [
  "curl",
  "cover",
  "slide",
  "fade",
  "words",
  "randomWords",
  "depth",
  "none",
] as const;
export type PageTurnStyle = (typeof PAGE_TURNS)[number];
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
  /** "auto": buttons show when the mouse moves or a finger drags. */
  buttons: ButtonsMode;
  /** Distraction-free: buttons, title, numbers and progress on demand. */
  focus: boolean;
  pageTurn: PageTurnStyle;
  /** The screen stays on while a book is read. */
  keepAwake: boolean;
}

export const DISPLAY_KEYS: Record<keyof DisplayOptions, string> = {
  showTitle: "openReaderShowTitle",
  showPages: "openReaderShowPages",
  showTimeLeft: "openReaderShowTimeLeft",
  showNavButtons: "openReaderNavButtons",
  progress: "openReaderProgress",
  buttons: "openReaderButtons",
  focus: "openReaderFocus",
  pageTurn: "openReaderPageTurn",
  keepAwake: "openReaderKeepAwake",
};

const PROGRESS_MODES: ProgressMode[] = ["both", "book", "chapter", "none"];

export const loadDisplay = (
  read: (key: string) => string | null | undefined,
  defaultTurn: PageTurnStyle = "none"
): DisplayOptions => {
  const flag = (key: keyof DisplayOptions, fallback: boolean) => {
    const value = read(DISPLAY_KEYS[key]);
    return value === "yes" ? true : value === "no" ? false : fallback;
  };
  const pageTurn = read(DISPLAY_KEYS.pageTurn) as PageTurnStyle;
  // Before there was a choice, the paper curl was on or off.
  const isCurl = read("openReaderPageCurl");
  const progress = read(DISPLAY_KEYS.progress) as ProgressMode;
  return {
    showTitle: flag("showTitle", true),
    showPages: flag("showPages", true),
    showTimeLeft: flag("showTimeLeft", true),
    showNavButtons: flag("showNavButtons", true),
    progress: PROGRESS_MODES.includes(progress) ? progress : "both",
    buttons: read(DISPLAY_KEYS.buttons) === "auto" ? "auto" : "always",
    focus: flag("focus", false),
    pageTurn: PAGE_TURNS.includes(pageTurn)
      ? pageTurn
      : isCurl === "yes"
        ? "curl"
        : isCurl === "no"
          ? "none"
          : defaultTurn,
    keepAwake: flag("keepAwake", true),
  };
};

export const storedDisplayValue = (
  value: DisplayOptions[keyof DisplayOptions]
) => (typeof value === "boolean" ? (value ? "yes" : "no") : value);

/** How long buttons stay after the last mouse move or drag (ms). */
export const BUTTONS_IDLE_MS = 2500;

/** How far a finger moves before a touch counts as a drag (px). */
const DRAG_PX = 10;

/**
 * Calls back when the mouse really moves or a finger drags, in the window
 * and in the book's frames. Taps don't count, nor do the mouse events
 * browsers send when the page changes under a mouse that lies still.
 */
export class MoveWatcher {
  private mouse: { x: number; y: number } | null = null;
  private touch: { x: number; y: number } | null = null;
  private touchedAt = -Infinity;

  constructor(private readonly onMove: () => void) {}

  /** Whether a click now comes from a finger rather than a mouse. */
  isTouch() {
    return Date.now() - this.touchedAt < 1000;
  }

  /** Returns a function that stops watching. */
  watch(target: Window | Document) {
    const pairs = [
      ["pointermove", this.pointerMove],
      ["touchstart", this.touchStart],
      ["touchmove", this.touchMove],
    ] as [string, EventListener][];
    const options = { passive: true, capture: true };
    pairs.forEach(([type, fn]) => target.addEventListener(type, fn, options));
    return () =>
      pairs.forEach(([type, fn]) =>
        target.removeEventListener(type, fn, options)
      );
  }

  private pointerMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    const { screenX: x, screenY: y } = e;
    if (this.mouse && this.mouse.x === x && this.mouse.y === y) return;
    this.mouse = { x, y };
    this.onMove();
  };

  private touchStart = (e: TouchEvent) => {
    const { screenX: x, screenY: y } = e.touches[0];
    this.touch = { x, y };
    this.touchedAt = Date.now();
  };

  private touchMove = (e: TouchEvent) => {
    if (!this.touch) return;
    const { screenX: x, screenY: y } = e.touches[0];
    if (Math.hypot(x - this.touch.x, y - this.touch.y) >= DRAG_PX)
      this.onMove();
  };
}

/** The side of the page a tap is on; the middle third is neither. */
export const tapSide = (
  x: number,
  page: { left: number; width: number }
): "left" | "right" | null => {
  const at = (x - page.left) / page.width;
  return at < 1 / 3 ? "left" : at > 2 / 3 ? "right" : null;
};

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
