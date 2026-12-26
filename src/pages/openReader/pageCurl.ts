import { curlShape, rollLength, type Point } from "./curlShape";
import "./pageCurl.css";

/**
 * Turns pages like paper: the page rolls up from its corner and shows the next
 * one below. The browser's view transitions hold a picture of the page that
 * goes while the book already shows the other one; the back of the page and
 * the shadows are drawn on a canvas over both.
 */
export interface CurlTurn {
  /** Forward takes the page away; back lays the previous one down again. */
  isForward: boolean;
  /** Books that are read from right to left turn from the left edge. */
  isMirrored: boolean;
  isFromTop?: boolean;
  /** Shows the other page. */
  change: () => Promise<unknown>;
  /** Shows the first page again, after a swipe that was given up. */
  undo?: () => Promise<unknown>;
  /** The turn is over. */
  onEnd?: () => void;
}

const TURN_MS = 520;

type TransitionDocument = Document & {
  startViewTransition?: (change: () => Promise<unknown>) => {
    ready: Promise<void>;
    finished: Promise<void>;
    updateCallbackDone: Promise<void>;
    skipTransition: () => void;
  };
};

export const canCurl = () =>
  typeof document !== "undefined" &&
  !!(document as TransitionDocument).startViewTransition;

/** On from the start where pages are turned with a finger. */
export const isCurlDefault = () =>
  typeof matchMedia === "function" &&
  matchMedia("(pointer: coarse)").matches &&
  !matchMedia("(prefers-reduced-motion: reduce)").matches;

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

class RunningCurl {
  private readonly canvas = document.createElement("canvas");
  private readonly sheet = new CSSStyleSheet();
  private readonly transition;
  private readonly width: number;
  private readonly height: number;
  private rolled: number;
  private frame = 0;
  private settle: (() => void) | null = null;
  /** Resolves when the page can move: true if there is something to see. */
  readonly ready: Promise<boolean>;
  readonly done: Promise<void>;
  isEnding = false;
  private isHurried = false;

  constructor(
    private readonly stage: HTMLElement,
    private readonly paper: string,
    readonly turn: CurlTurn
  ) {
    const box = stage.getBoundingClientRect();
    this.width = box.width;
    this.height = box.height;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.className = "page-curl-canvas";
    this.canvas.width = Math.round(box.width * scale);
    this.canvas.height = Math.round(box.height * scale);
    Object.assign(this.canvas.style, {
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
    });
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, this.sheet];
    this.rolled = turn.isForward ? 0 : this.length;
    this.draw();
    stage.classList.add("is-curling");
    document.documentElement.classList.add("is-page-curling");
    this.transition = (document as TransitionDocument).startViewTransition!(
      async () => {
        document.body.append(this.canvas);
        await turn.change();
      }
    );
    this.ready = this.transition.ready.then(
      () => true,
      () => false
    );
    // The page itself has to be there even when nothing could be shown.
    this.done = Promise.allSettled([
      this.transition.updateCallbackDone,
      this.transition.finished,
    ]).then(([changed]) => {
      this.clean();
      if (changed.status === "rejected")
        console.error("Could not turn the page", changed.reason);
    });
  }

  get length() {
    return rollLength(this.width);
  }

  /** Follows a finger that moved this far. */
  follow(distance: number) {
    if (this.isEnding) return;
    const moved = Math.max(0, distance);
    this.rolled = this.turn.isForward
      ? // The corner stays under the finger.
        Math.min(this.length, moved * 0.62 + Math.min(moved, 60) * 0.5)
      : Math.max(0, this.length - moved * 1.1);
    if (!this.frame)
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.draw();
      });
  }

  /** Turns the page the rest of the way, or puts it back. */
  async end(isTurned: boolean) {
    if (this.isEnding) return;
    this.isEnding = true;
    if (await this.ready) {
      await this.moveTo(this.turn.isForward === isTurned ? this.length : 0);
    }
    if (!isTurned) await this.turn.undo?.();
    this.transition.skipTransition();
    await this.done;
  }

  /** Ends a running turn at once, for the next one. */
  hurry() {
    this.isHurried = true;
    this.settle?.();
  }

  private moveTo(target: number) {
    cancelAnimationFrame(this.frame);
    const start = this.rolled;
    const time =
      TURN_MS * Math.max(0.35, Math.abs(target - start) / this.length);
    return new Promise<void>((resolve) => {
      const from = performance.now();
      this.settle = () => {
        cancelAnimationFrame(this.frame);
        this.rolled = target;
        this.draw();
        resolve();
      };
      if (this.isHurried) return this.settle();
      const step = (now: number) => {
        const t = Math.max(0, Math.min(1, (now - from) / time));
        if (t === 1) return this.settle?.();
        this.rolled = start + (target - start) * ease(t);
        this.draw();
        this.frame = requestAnimationFrame(step);
      };
      this.frame = requestAnimationFrame(step);
    });
  }

  private draw() {
    const { width, height } = this;
    const { isForward, isMirrored, isFromTop } = this.turn;
    const { page, back, below, axis } = curlShape(width, height, this.rolled);
    const points = page.map(([x, y]) => {
      const px = isMirrored ? width - x : x;
      const py = isFromTop ? height - y : y;
      return `${px.toFixed(1)}px ${py.toFixed(1)}px`;
    });
    const top = isForward ? "old" : "new";
    this.sheet.replaceSync(
      `::view-transition-${top}(reader-page) { z-index: 1; clip-path: ${
        points.length > 2 ? `polygon(${points.join(",")})` : "inset(50%)"
      }; }`
    );

    const context = this.canvas.getContext("2d");
    if (!context) return;
    const scale = this.canvas.width / width;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (this.rolled < 0.5) return;
    context.setTransform(
      isMirrored ? -scale : scale,
      0,
      0,
      isFromTop ? -scale : scale,
      isMirrored ? this.canvas.width : 0,
      isFromTop ? this.canvas.height : 0
    );
    const trace = (shape: Point[]) => {
      context.beginPath();
      shape.forEach(([x, y]) => context.lineTo(x, y));
      context.closePath();
    };
    const { from, normal, radius, tail } = axis;
    const across = (start: number, end: number) =>
      context.createLinearGradient(
        from[0] + normal[0] * start,
        from[1] + normal[1] * start,
        from[0] + normal[0] * end,
        from[1] + normal[1] * end
      );
    // The shadow gets weaker as the page leaves.
    const strength = Math.min(1, (this.length - this.rolled) / (width * 0.2));

    const shade = across(radius, radius * 3.4);
    shade.addColorStop(0, `rgba(0,0,0,${0.24 * strength})`);
    shade.addColorStop(0.35, `rgba(0,0,0,${0.09 * strength})`);
    shade.addColorStop(1, "rgba(0,0,0,0)");
    trace(below);
    context.fillStyle = shade;
    context.fill();

    trace(back);
    context.save();
    context.shadowColor = `rgba(0,0,0,${0.3 * strength})`;
    context.shadowBlur = radius * 0.7 * scale;
    context.fillStyle = this.paper;
    context.fill();
    context.restore();
    // Light on the roll, a little shadow where it bends away.
    const light = across(-tail, radius);
    const bend = tail / (tail + radius);
    light.addColorStop(0, "rgba(0,0,0,0.05)");
    light.addColorStop(bend * 0.55, "rgba(255,255,255,0.12)");
    light.addColorStop(bend * 0.9, "rgba(0,0,0,0.07)");
    light.addColorStop(bend + (1 - bend) * 0.35, "rgba(255,255,255,0.3)");
    light.addColorStop(bend + (1 - bend) * 0.7, "rgba(0,0,0,0.05)");
    light.addColorStop(1, "rgba(0,0,0,0.2)");
    context.fillStyle = light;
    context.fill();
  }

  private clean() {
    cancelAnimationFrame(this.frame);
    this.settle?.();
    this.canvas.remove();
    this.stage.classList.remove("is-curling");
    document.documentElement.classList.remove("is-page-curling");
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
      (sheet) => sheet !== this.sheet
    );
  }
}

/** One page turn at a time. */
export class PageCurl {
  private running: RunningCurl | null = null;

  get isRunning() {
    return !!this.running;
  }

  /** Turns a page by itself, after a tap or a key. */
  async turn(stage: HTMLElement, paper: string, turn: CurlTurn) {
    const before = this.running;
    if (before) {
      before.hurry();
      await before.done;
      if (this.running) return;
    }
    await this.begin(stage, paper, turn)?.end(true);
  }

  /** Starts a turn that follows a finger; null while another one ends. */
  begin(stage: HTMLElement, paper: string, turn: CurlTurn) {
    if (this.running) {
      this.running.hurry();
      return null;
    }
    const curl = new RunningCurl(stage, paper, turn);
    this.running = curl;
    void curl.done.then(() => {
      if (this.running === curl) this.running = null;
      turn.onEnd?.();
    });
    return curl;
  }
}

export type { RunningCurl };
