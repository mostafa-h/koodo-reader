import type { PageTurnStyle } from "../../engine/reader/display";
import { curlShape, rollLength, type Point } from "./curlShape";
import type { WordBox } from "./pageWords";

/**
 * How pages look while they turn. An effect gets the browser's pictures of
 * two pages and says for each moment how they look, as CSS; it can also draw
 * on a canvas over both.
 */
export interface TurnScene {
  width: number;
  height: number;
  isForward: boolean;
  /** Books that are read from right to left turn from the left edge. */
  isMirrored: boolean;
  isFromTop: boolean;
  paper: string;
  /** The words of the page that goes and of the one that comes. */
  words: { old: WordBox[]; new: WordBox[] };
}

export interface TurnLook {
  /** CSS for the page that goes and for the one that comes. */
  old: string;
  new: string;
}

export interface TurnEffect {
  milliseconds: number;
  /** Even speed for fades; movement starts and ends gently. */
  isEven?: boolean;
  /** How far a finger's way takes the turn; left out where it can't lead. */
  follow?: (moved: number, scene: TurnScene) => number;
  /** `progress` goes from 0 (page before the turn) to 1 (page after it). */
  look: (progress: number, scene: TurnScene) => TurnLook;
  draw?: (
    context: CanvasRenderingContext2D,
    progress: number,
    scene: TurnScene
  ) => void;
}

const between = (value: number) => Math.max(0, Math.min(1, value));

/** Looks for the earlier and the later page of the book, whichever goes. */
const inBookOrder = (
  scene: TurnScene,
  earlier: string,
  later: string
): TurnLook =>
  scene.isForward ? { old: earlier, new: later } : { old: later, new: earlier };

/** How much of the earlier page is gone. */
const goneOf = (progress: number, { isForward }: TurnScene) =>
  isForward ? progress : 1 - progress;

const alongWidth = (moved: number, { width }: TurnScene) => moved / width;

const shift = (part: number, { width, isMirrored }: TurnScene) =>
  `transform: translateX(${((isMirrored ? -part : part) * width).toFixed(1)}px);`;

/* Paper curl */

const drawCurl: NonNullable<TurnEffect["draw"]> = (
  context,
  progress,
  scene
) => {
  const { width, height, isMirrored, isFromTop, paper } = scene;
  const length = rollLength(width);
  const rolled = goneOf(progress, scene) * length;
  if (rolled < 0.5) return;
  const { back, below, axis } = curlShape(width, height, rolled);
  context.translate(isMirrored ? width : 0, isFromTop ? height : 0);
  context.scale(isMirrored ? -1 : 1, isFromTop ? -1 : 1);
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
  const strength = Math.min(1, (length - rolled) / (width * 0.2));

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
  context.shadowBlur = (radius * 0.7 * context.canvas.width) / width;
  context.fillStyle = paper;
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
};

const curl: TurnEffect = {
  milliseconds: 520,
  follow: (moved, { width, isForward }) =>
    (isForward
      ? // The corner stays under the finger.
        moved * 0.62 + Math.min(moved, 60) * 0.5
      : moved * 1.1) / rollLength(width),
  look: (progress, scene) => {
    const { width, height, isMirrored, isFromTop } = scene;
    const rolled = goneOf(progress, scene) * rollLength(width);
    const points = curlShape(width, height, rolled).page.map(([x, y]) => {
      const px = isMirrored ? width - x : x;
      const py = isFromTop ? height - y : y;
      return `${px.toFixed(1)}px ${py.toFixed(1)}px`;
    });
    const clip =
      points.length > 2 ? `polygon(${points.join(",")})` : "inset(50%)";
    return inBookOrder(scene, `z-index: 1; clip-path: ${clip};`, "");
  },
  draw: drawCurl,
};

/* Pages that move */

const cover: TurnEffect = {
  milliseconds: 380,
  follow: alongWidth,
  look: (progress, scene) => {
    const gone = goneOf(progress, scene);
    const shadow = 0.28 * Math.min(1, (1 - gone) * 5, gone * 5);
    return inBookOrder(
      scene,
      `${shift(-gone * 0.18, scene)} opacity: ${1 - gone * 0.35};`,
      `z-index: 1; ${shift(1 - gone, scene)}
       box-shadow: 0 0 28px rgba(0,0,0,${shadow.toFixed(3)});`
    );
  },
};

const slide: TurnEffect = {
  milliseconds: 340,
  follow: alongWidth,
  look: (progress, scene) => {
    const gone = goneOf(progress, scene);
    return inBookOrder(scene, shift(-gone, scene), shift(1 - gone, scene));
  },
};

/* Pages that stay in their place */

/** One after the other, so that two texts never lie over each other. */
const fadeLook = (progress: number, middle = 0.5, length = 0.5): TurnLook => ({
  old: `opacity: ${between((middle - progress) / length).toFixed(3)};`,
  new: `opacity: ${between((progress - middle) / length).toFixed(3)};`,
});

const fade: TurnEffect = {
  milliseconds: 420,
  isEven: true,
  look: (progress) => fadeLook(progress),
};

const depth: TurnEffect = {
  milliseconds: 440,
  look: (progress, scene) => {
    const gone = goneOf(progress, scene);
    const { old, new: next } = fadeLook(progress, 0.45, 0.45);
    const [earlier, later] = scene.isForward ? [old, next] : [next, old];
    return inBookOrder(
      scene,
      `${earlier} transform: scale(${(1 - gone * 0.12).toFixed(4)});`,
      `${later} transform: scale(${(1.12 - gone * 0.12).toFixed(4)});`
    );
  },
};

/** How much of the time one word takes; the rest is waiting for its turn. */
const WORD_PART = 0.4;

/** Numbers from 0 to 1 in a mixed order that stays the same for a page. */
export const mixed = (count: number): number[] => {
  let seed = count * 7919 + 1;
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    seed = (seed * 48271) % 2147483647;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.map((at) => at / Math.max(1, count - 1));
};
const inOrder = (count: number) =>
  Array.from({ length: count }, (_, i) => i / Math.max(1, count - 1));

/** Words go and come one by one: paper covers them, more or less. */
const wordEffect = (orderOf: (count: number) => number[]): TurnEffect => {
  const orders = new WeakMap<WordBox[], number[]>();
  return {
    milliseconds: 640,
    isEven: true,
    // Pictures and lines around the text go in the middle.
    look: (progress, { words }) =>
      words.old.length || words.new.length
        ? {
            old: `opacity: ${between((0.5 - progress) / 0.12).toFixed(3)};`,
            new: `opacity: ${between((progress - 0.5) / 0.12).toFixed(3)};`,
          }
        : fadeLook(progress),
    draw: (context, progress, { words, paper }) => {
      const isGoing = progress < 0.5;
      const boxes = isGoing ? words.old : words.new;
      let order = orders.get(boxes);
      if (!order) orders.set(boxes, (order = orderOf(boxes.length)));
      const half = isGoing ? progress * 2 : progress * 2 - 1;
      context.fillStyle = paper;
      boxes.forEach((box, i) => {
        const done = between((half - order[i] * (1 - WORD_PART)) / WORD_PART);
        context.globalAlpha = isGoing ? done : 1 - done;
        if (context.globalAlpha > 0)
          context.fillRect(box.x - 1, box.y - 1, box.width + 2, box.height + 2);
      });
    },
  };
};

export const TURN_EFFECTS: Record<
  Exclude<PageTurnStyle, "none">,
  TurnEffect
> = {
  curl,
  cover,
  slide,
  fade,
  words: wordEffect(inOrder),
  randomWords: wordEffect(mixed),
  depth,
};
