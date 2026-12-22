/** The app's own window, when the page draws its title bar. */
import { useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import type { Window } from "@tauri-apps/api/window";

declare var window: any;

/** Set by src-tauri/src/window.rs where the native frame is off. */
export const hasCustomTitleBar = (): boolean =>
  typeof window !== "undefined" && window.__EBUCK_CUSTOM_TITLE_BAR__ === true;

const appWindow = async (): Promise<Window> =>
  (await import("@tauri-apps/api/window")).getCurrentWindow();

const run = (action: (w: Window) => Promise<void>) => () => {
  appWindow()
    .then(action)
    .catch((error) => console.error("Window control failed", error));
};
export const minimizeWindow = run((w) => w.minimize());
export const toggleMaximizeWindow = run((w) => w.toggleMaximize());
export const closeWindow = run((w) => w.close());

const startDragging = run((w) => w.startDragging());

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [contenteditable], [role], [tabindex]";
/** Pixels the pointer moves before a press becomes a drag. */
const DRAG_THRESHOLD = 3;

/**
 * Makes an element move the window, and maximize or restore it on a double
 * click. Tauri's own data-tauri-drag-region starts the drag on the press,
 * which can swallow the second click; this waits until the pointer moves.
 */
export const useDragRegion = () => {
  const press = useRef<{ x: number; y: number } | null>(null);
  const isEmptyArea = (event: MouseEvent<HTMLElement>) => {
    const target = event.target as Element;
    return (
      event.button === 0 &&
      // Menus rendered elsewhere on the page still bubble here in React.
      event.currentTarget.contains(target) &&
      !target.closest(INTERACTIVE)
    );
  };
  return {
    onMouseDown: (event: MouseEvent<HTMLElement>) => {
      press.current = isEmptyArea(event)
        ? { x: event.screenX, y: event.screenY }
        : null;
    },
    onMouseMove: (event: MouseEvent<HTMLElement>) => {
      const from = press.current;
      if (!from) return;
      if (!(event.buttons & 1)) {
        press.current = null;
      } else if (
        Math.hypot(event.screenX - from.x, event.screenY - from.y) >=
        DRAG_THRESHOLD
      ) {
        press.current = null;
        startDragging();
      }
    },
    // A quick flick can leave the thin bar before it counts as a move.
    onMouseLeave: (event: MouseEvent<HTMLElement>) => {
      if (press.current && event.buttons & 1) startDragging();
      press.current = null;
    },
    onDoubleClick: (event: MouseEvent<HTMLElement>) => {
      if (isEmptyArea(event)) toggleMaximizeWindow();
    },
  };
};

/** Follows the real window, however its state was changed. */
export const useWindowState = () => {
  const [isMaximized, setMaximized] = useState(false);
  const [isFocused, setFocused] = useState(true);
  const [isFullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    let isGone = false;
    const stops: (() => void)[] = [];
    const read = async (w: Window) => {
      const [maximized, fullscreen] = await Promise.all([
        w.isMaximized(),
        w.isFullscreen(),
      ]);
      if (isGone) return;
      setMaximized(maximized);
      setFullscreen(fullscreen || !!document.fullscreenElement);
    };
    const init = async () => {
      const w = await appWindow();
      const added = await Promise.all([
        w.onResized(() => read(w)),
        w.onFocusChanged(({ payload }) => setFocused(payload)),
      ]);
      const onFullscreen = () => read(w);
      document.addEventListener("fullscreenchange", onFullscreen);
      added.push(() =>
        document.removeEventListener("fullscreenchange", onFullscreen)
      );
      if (isGone) added.forEach((stop) => stop());
      else stops.push(...added);
      await read(w);
    };
    init().catch((error) =>
      console.error("Could not follow the window", error)
    );
    return () => {
      isGone = true;
      stops.forEach((stop) => stop());
    };
  }, []);

  return { isMaximized, isFocused, isFullscreen };
};
