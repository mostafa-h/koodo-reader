import type { RunningTurn } from "./pageTurn";

/** How far a finger moves before the page comes along (px). */
const START_PX = 8;
/** Letting go turns the page after this part of its width… */
const TURN_PART = 0.25;
/** …or with a flick of this speed (px per ms). */
const FLICK = 0.35;

export interface SwipePage {
  /** Whether a swipe turns pages now, on this part of the book. */
  isOn: (target: EventTarget | null) => boolean;
  /** False for effects that only play after the finger has gone. */
  canFollow: () => boolean;
  turn: (side: "left" | "right") => void;
  /** Lifts the page; null when that isn't possible (yet). */
  lift: (side: "left" | "right", isFromTop: boolean) => RunningTurn | null;
  width: () => number;
  /** The height of a finger on the page, from 0 (top) to 1. */
  heightOf: (touch: Touch) => number;
}

/**
 * Lets a finger take the page along. Works with screen positions, as the
 * touches come from inside the book's frames too.
 */
export class PageSwipe {
  private start: { x: number; y: number; at: number } | null = null;
  private last = { x: 0, y: 0, time: 0, speed: 0 };
  private lifted: RunningTurn | null = null;
  private direction: 1 | -1 = 1;

  constructor(private readonly page: SwipePage) {}

  /** Returns a function that stops watching. */
  watch(
    target: Document,
    isOnPage: (event: TouchEvent) => boolean = () => true
  ) {
    const onStart = (event: TouchEvent) => {
      if (isOnPage(event)) this.onStart(event);
    };
    const pairs = [
      ["touchstart", onStart],
      ["touchmove", this.onMove],
      ["touchend", this.onEnd],
      ["touchcancel", this.onCancel],
    ] as [string, EventListener][];
    const options = { passive: false };
    pairs.forEach(([type, fn]) => target.addEventListener(type, fn, options));
    return () =>
      pairs.forEach(([type, fn]) => target.removeEventListener(type, fn));
  }

  private onStart = (event: TouchEvent) => {
    if (event.touches.length > 1) {
      this.finish(false);
      return;
    }
    if (this.lifted) return;
    const touch = event.touches[0];
    this.start = this.page.isOn(event.target)
      ? { x: touch.screenX, y: touch.screenY, at: this.page.heightOf(touch) }
      : null;
    this.last = {
      x: touch.screenX,
      y: touch.screenY,
      time: event.timeStamp,
      speed: 0,
    };
  };

  private onMove = (event: TouchEvent) => {
    const { start, last } = this;
    if (!start || event.touches.length > 1) return;
    if ((window.visualViewport?.scale ?? 1) > 1.01) return;
    if (event.cancelable) event.preventDefault();
    const { screenX: x, screenY: y } = event.touches[0];
    const time = Math.max(1, event.timeStamp - last.time);
    this.last = {
      x,
      y,
      time: event.timeStamp,
      speed: (x - last.x) / time,
    };
    if (!this.page.canFollow()) return;
    const moved = x - start.x;
    if (!this.lifted) {
      if (Math.abs(moved) < START_PX || Math.abs(moved) < Math.abs(y - start.y))
        return;
      this.direction = moved < 0 ? -1 : 1;
      this.lifted = this.page.lift(
        moved < 0 ? "right" : "left",
        start.at < 0.3
      );
      if (!this.lifted) return;
    }
    this.lifted.follow(moved * this.direction);
  };

  private onEnd = (event: TouchEvent) => {
    if (event.touches.length) return;
    const { start, last, lifted } = this;
    const moved = start ? last.x - start.x : 0;
    const direction = lifted ? this.direction : Math.sign(moved);
    // A finger that rested before it let go doesn't flick.
    const rested = event.timeStamp - last.time > 80;
    const speed = rested ? 0 : last.speed * direction;
    const way = moved * direction;
    const isTurned =
      speed > FLICK || (speed > -FLICK && way > this.page.width() * TURN_PART);
    const isSideways =
      !!start && way >= START_PX && way >= Math.abs(last.y - start.y);
    this.finish(isTurned);
    if (!lifted && isTurned && isSideways && !this.page.canFollow())
      this.page.turn(moved < 0 ? "right" : "left");
  };

  private onCancel = () => this.finish(false);

  private finish(isTurned: boolean) {
    const { lifted } = this;
    this.start = null;
    this.lifted = null;
    void lifted?.end(isTurned);
  }
}
