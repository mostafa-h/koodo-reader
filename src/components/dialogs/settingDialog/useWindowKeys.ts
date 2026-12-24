import { useEffect, type RefObject } from "react";
import { useLatest } from "../../../utils/hooks/useLatest";

const CAN_FOCUS =
  "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex='-1'])";

/**
 * Focus goes into the window while it is open and back afterwards, Tab goes
 * round in it, and Escape closes it.
 */
export const useWindowKeys = (
  windowRef: RefObject<HTMLElement | null>,
  onClose: () => void
) => {
  const closeRef = useLatest(onClose);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    windowRef.current?.focus();
    return () => {
      if (before?.isConnected && before !== document.body) before.focus();
    };
  }, [windowRef]);

  useEffect(() => {
    const keepInside = (event: KeyboardEvent) => {
      const box = windowRef.current;
      if (!box) return;
      const stops = [...box.querySelectorAll<HTMLElement>(CAN_FOCUS)].filter(
        (stop) => stop.getClientRects().length > 0
      );
      const at = document.activeElement;
      const [first, last] = [stops[0], stops[stops.length - 1]];
      const isLeaving = event.shiftKey
        ? at === first || at === box
        : at === last;
      if (!first || (box.contains(at) && !isLeaving)) return;
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    };
    const handleKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        document.querySelector(".vex, .ui-modal-layer")
      )
        return;
      if (event.key === "Tab") keepInside(event);
      if (event.key !== "Escape") return;
      event.preventDefault();
      closeRef.current();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [windowRef, closeRef]);
};
