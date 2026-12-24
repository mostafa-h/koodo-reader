import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { ConfigService } from "../../../utils/core";
import { throttle } from "../../../utils/throttle";
import {
  FIRST_PLACE,
  FIRST_SIZE,
  moveBy,
  readNumbers,
  resizeBy,
  toPlace,
  toRect,
  type Area,
  type Rect,
} from "./placement";
import { setPinned } from "./state";

const SIZE_KEY = "popupBoxSize";
const PLACE_KEY = "popupBoxPosition";
/** How far an arrow key moves it, or makes it larger. */
const STEP = 20;
/** Let go this close to the right edge, it is pinned there. */
const PIN_ZONE = 50;
/** Less is a click, not a drag. */
const SLACK = 4;

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, -STEP],
  ArrowDown: [0, STEP],
};

const readArea = (): Area => ({
  top: document.querySelector(".open-reader")?.getBoundingClientRect().top ?? 0,
  width: window.innerWidth,
  height: window.innerHeight,
});

const useArea = (): Area => {
  const [area, setArea] = useState(readArea);
  useEffect(() => {
    const update = throttle(() => setArea(readArea()), 50);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return area;
};

const readStored = (area: Area): Rect =>
  toRect(
    readNumbers(ConfigService.getReaderConfig(SIZE_KEY), FIRST_SIZE),
    readNumbers(ConfigService.getReaderConfig(PLACE_KEY), FIRST_PLACE),
    area
  );

const storePlace = (rect: Rect, area: Area) =>
  ConfigService.setReaderConfig(
    PLACE_KEY,
    JSON.stringify(toPlace(rect, area))
  );
const storeSize = ({ width, height }: Rect) =>
  ConfigService.setReaderConfig(SIZE_KEY, JSON.stringify({ width, height }));

interface Drag {
  kind: "move" | "resize";
  pointer: number;
  x: number;
  y: number;
  from: Rect;
  isMoving: boolean;
  wasPinned: boolean;
}

/** Moving, resizing and pinning Ask AI's window with pointers and keys. */
export const useWindow = (isPinned: boolean) => {
  const area = useArea();
  /** While it is dragged; afterwards what is stored counts. */
  const [dragged, setDragged] = useState<Rect | null>(null);
  const [willPin, setWillPin] = useState(false);
  const [, redraw] = useState(0);
  const drag = useRef<Drag | null>(null);
  const rect = dragged ?? readStored(area);

  const store = (next: Rect, kind: Drag["kind"]) => {
    if (kind === "resize") storeSize(next);
    storePlace(next, area);
    redraw((n) => n + 1);
  };

  const start = (kind: Drag["kind"]) => (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || drag.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      kind,
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      from: rect,
      isMoving: false,
      wasPinned: isPinned,
    };
  };

  /** Where the drag has taken it, or null while it is still a click. */
  const follow = (event: PointerEvent): Rect | null => {
    const now = drag.current;
    if (!now || now.pointer !== event.pointerId) return null;
    const x = event.clientX - now.x;
    const y = event.clientY - now.y;
    if (!now.isMoving) {
      if (Math.hypot(x, y) < SLACK) return null;
      now.isMoving = true;
      if (now.wasPinned) {
        // Comes off the edge, with its header under the pointer.
        now.from = {
          ...now.from,
          left: now.x - now.from.width / 2,
          top: area.top,
        };
        setPinned(false);
      }
    }
    return (now.kind === "move" ? moveBy : resizeBy)(now.from, x, y, area);
  };
  const isAtEdge = (event: PointerEvent) =>
    drag.current?.kind === "move" && event.clientX >= area.width - PIN_ZONE;

  const handlers = (kind: Drag["kind"]) => ({
    onPointerDown: start(kind),
    onPointerMove: (event: PointerEvent) => {
      const next = follow(event);
      if (!next) return;
      setDragged(next);
      setWillPin(isAtEdge(event));
    },
    onPointerUp: (event: PointerEvent) => {
      const next = follow(event);
      if (next) {
        if (isAtEdge(event)) setPinned(true);
        else store(next, kind);
      }
      end(event);
    },
    onPointerCancel: (event: PointerEvent) => end(event),
    onLostPointerCapture: (event: PointerEvent) => end(event),
  });
  const end = (event: PointerEvent) => {
    if (drag.current?.pointer !== event.pointerId) return;
    drag.current = null;
    setDragged(null);
    setWillPin(false);
  };

  const onArrow = (kind: Drag["kind"]) => (event: KeyboardEvent) => {
    const step = ARROWS[event.key];
    if (!step || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (isPinned) setPinned(false);
    store((kind === "move" ? moveBy : resizeBy)(rect, ...step, area), kind);
  };

  return {
    rect,
    willPin,
    header: handlers("move"),
    moveKeys: onArrow("move"),
    corner: { ...handlers("resize"), onKeyDown: onArrow("resize") },
  };
};
