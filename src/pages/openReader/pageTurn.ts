import type { WordBox } from "./pageWords";
import type { TurnEffect, TurnScene } from "./turnEffects";
import "./pageTurn.css";

/**
 * Shows an effect while a page turns. The browser's view transitions hold a
 * picture of the page that goes while the book already shows the other one;
 * turnEffects.ts says how both look on the way.
 */
export interface PageTurnPlan {
  stage: HTMLElement;
  paper: string;
  effect: TurnEffect;
  isForward: boolean;
  /** Books that are read from right to left turn from the left edge. */
  isMirrored: boolean;
  isFromTop: boolean;
  /** The words that show now, for effects that need them. */
  words?: () => WordBox[];
  /** Shows the other page. */
  change: () => Promise<unknown>;
  /** Shows the first page again, after a swipe that was given up. */
  undo: () => Promise<unknown>;
  /** The turn is over. */
  onEnd: () => void;
}

type TransitionDocument = Document & {
  startViewTransition?: (change: () => Promise<unknown>) => {
    ready: Promise<void>;
    finished: Promise<void>;
    updateCallbackDone: Promise<void>;
    skipTransition: () => void;
  };
};

export const canAnimateTurns = () =>
  typeof document !== "undefined" &&
  !!(document as TransitionDocument).startViewTransition;

/** On from the start where pages are turned with a finger. */
export const isAnimatedByDefault = () =>
  typeof matchMedia === "function" &&
  matchMedia("(pointer: coarse)").matches &&
  !matchMedia("(prefers-reduced-motion: reduce)").matches;

const MAX_WAITING = 3;

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

export class RunningTurn {
  private readonly canvas = document.createElement("canvas");
  private readonly sheet = new CSSStyleSheet();
  private readonly transition;
  private readonly scene: TurnScene;
  private progress = 0;
  private frame = 0;
  private settle: (() => void) | null = null;
  private isEnding = false;
  private isHurried = false;
  /** Resolves when the pages can move: true if there is something to see. */
  private readonly ready: Promise<boolean>;
  readonly done: Promise<void>;

  constructor(private readonly plan: PageTurnPlan) {
    const { stage, paper, isForward, isMirrored, isFromTop } = plan;
    const box = stage.getBoundingClientRect();
    this.scene = {
      width: box.width,
      height: box.height,
      paper,
      isForward,
      isMirrored,
      isFromTop,
      words: { old: plan.words?.() ?? [], new: [] },
    };
    const scale = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.className = "page-turn-canvas";
    this.canvas.width = Math.round(box.width * scale);
    this.canvas.height = Math.round(box.height * scale);
    Object.assign(this.canvas.style, {
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
    });
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, this.sheet];
    this.show();
    stage.classList.add("is-turning");
    document.documentElement.classList.add("is-page-turning");
    this.transition = (document as TransitionDocument).startViewTransition!(
      async () => {
        document.body.append(this.canvas);
        await plan.change();
        this.scene.words.new = plan.words?.() ?? [];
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

  /** Follows a finger that moved this far. */
  follow(distance: number) {
    const { follow } = this.plan.effect;
    if (this.isEnding || !follow) return;
    const progress = follow(Math.max(0, distance), this.scene);
    this.progress = Math.max(0, Math.min(1, progress));
    if (!this.frame)
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.show();
      });
  }

  /** Turns the page the rest of the way, or puts it back. */
  async end(isTurned: boolean) {
    if (this.isEnding) return;
    this.isEnding = true;
    if (await this.ready) await this.moveTo(isTurned ? 1 : 0);
    if (!isTurned) await this.plan.undo();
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
    const { milliseconds, isEven } = this.plan.effect;
    const start = this.progress;
    const time = milliseconds * Math.max(0.35, Math.abs(target - start));
    return new Promise<void>((resolve) => {
      const from = performance.now();
      this.settle = () => {
        cancelAnimationFrame(this.frame);
        this.progress = target;
        this.show();
        resolve();
      };
      if (this.isHurried) return this.settle();
      const step = (now: number) => {
        const t = Math.max(0, Math.min(1, (now - from) / time));
        if (t === 1) return this.settle?.();
        this.progress = start + (target - start) * (isEven ? t : ease(t));
        this.show();
        this.frame = requestAnimationFrame(step);
      };
      this.frame = requestAnimationFrame(step);
    });
  }

  private show() {
    const { effect } = this.plan;
    const look = effect.look(this.progress, this.scene);
    this.sheet.replaceSync(
      `::view-transition-old(reader-page) { ${look.old} }
       ::view-transition-new(reader-page) { ${look.new} }`
    );
    const context = effect.draw && this.canvas.getContext("2d");
    if (!context) return;
    const { width, height } = this.canvas;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalAlpha = 1;
    context.clearRect(0, 0, width, height);
    context.scale(width / this.scene.width, height / this.scene.height);
    effect.draw?.(context, this.progress, this.scene);
  }

  private clean() {
    cancelAnimationFrame(this.frame);
    this.settle?.();
    this.canvas.remove();
    this.plan.stage.classList.remove("is-turning");
    document.documentElement.classList.remove("is-page-turning");
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
      (sheet) => sheet !== this.sheet
    );
  }
}

/** One page turn at a time. */
export class PageTurner {
  private running: RunningTurn | null = null;
  private waiting = 0;

  get isRunning() {
    return !!this.running;
  }

  /** Turns a page by itself, after a tap or a key. */
  async turn(plan: PageTurnPlan) {
    // Quick taps all count; a key that is held down doesn't pile up.
    if (this.waiting >= MAX_WAITING) return;
    this.waiting++;
    while (this.running) {
      this.running.hurry();
      await this.running.done;
    }
    this.waiting--;
    await this.begin(plan)?.end(true);
  }

  /** Starts a turn that follows a finger; null while another one ends. */
  begin(plan: PageTurnPlan) {
    if (this.running) {
      this.running.hurry();
      return null;
    }
    const turn = new RunningTurn(plan);
    this.running = turn;
    void turn.done.then(() => {
      if (this.running === turn) this.running = null;
      plan.onEnd();
    });
    return turn;
  }
}
