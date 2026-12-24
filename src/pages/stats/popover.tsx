import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLatest } from "../../utils/hooks/useLatest";

/** Kept free at the edges, and between the button and its list. */
const EDGE = 12;
const GAP = 8;
/** A shorter list opens on the side with more room instead. */
const SHORTEST = 240;

interface Place {
  left: number;
  top?: number;
  bottom?: number;
  maxHeight?: number;
}

interface Props {
  className: string;
  popoverClassName: string;
  label: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Which edge of the button it is level with. */
  align?: "left" | "right";
  /** Its list can be made shorter to fit. */
  isFlexible?: boolean;
  /** Placed again when this changes. */
  layoutKey?: string;
  button: (props: {
    ref: React.Ref<HTMLButtonElement>;
    onClick: () => void;
    "aria-expanded": boolean;
    "aria-haspopup": "dialog";
  }) => ReactNode;
  children: ReactNode;
}

const findPlace = (
  anchor: DOMRect,
  room: DOMRect,
  width: number,
  height: number,
  align: "left" | "right",
  isFlexible: boolean
): Place => {
  const wanted = align === "right" ? anchor.right - width : anchor.left;
  const left =
    Math.max(
      room.left + EDGE,
      Math.min(wanted, room.right - width - EDGE)
    ) - anchor.left;
  const below = room.bottom - EDGE - (anchor.bottom + GAP);
  const above = anchor.top - GAP - (room.top + EDGE);
  const under = { left, top: anchor.height + GAP };
  const over = { left, bottom: anchor.height + GAP };
  if (height <= below) return under;
  if (isFlexible && below >= SHORTEST) return { ...under, maxHeight: below };
  if (height <= above) return over;
  if (isFlexible)
    return above > below
      ? { ...over, maxHeight: above }
      : { ...under, maxHeight: Math.max(below, 0) };
  // Fits on neither side: over the button.
  return {
    left,
    top: Math.max(room.bottom - EDGE - height, room.top + EDGE) - anchor.top,
    maxHeight: room.height - 2 * EDGE,
  };
};

/** A button and what it opens, which stays inside the page. */
const Popover = ({
  className,
  popoverClassName,
  label,
  isOpen,
  onOpenChange,
  align = "left",
  isFlexible = false,
  layoutKey,
  button,
  children,
}: Props) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const change = useLatest(onOpenChange);

  const putInPlace = useCallback(() => {
    const box = boxRef.current;
    const popover = popoverRef.current;
    const page = box?.closest(".stats-page");
    if (!box || !popover || !page) return;
    popover.style.maxHeight = "";
    setPlace(
      findPlace(
        box.getBoundingClientRect(),
        page.getBoundingClientRect(),
        popover.offsetWidth,
        popover.offsetHeight,
        align,
        isFlexible
      )
    );
  }, [align, isFlexible]);

  useLayoutEffect(() => {
    if (isOpen) putInPlace();
    else setPlace(null);
  }, [isOpen, layoutKey, putInPlace]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePress = (event: PointerEvent) => {
      if (!boxRef.current?.contains(event.target as Node))
        change.current(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      change.current(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", handlePress, true);
    window.addEventListener("keydown", handleKey, true);
    window.addEventListener("resize", putInPlace);
    return () => {
      document.removeEventListener("pointerdown", handlePress, true);
      window.removeEventListener("keydown", handleKey, true);
      window.removeEventListener("resize", putInPlace);
      // Chosen with something that is gone now: don't lose the focus.
      if (document.activeElement === document.body) buttonRef.current?.focus();
    };
  }, [isOpen, putInPlace, change]);

  return (
    <div
      ref={boxRef}
      className={className}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (isOpen && next && !event.currentTarget.contains(next as Node))
          onOpenChange(false);
      }}
    >
      {button({
        ref: buttonRef,
        onClick: () => onOpenChange(!isOpen),
        "aria-expanded": isOpen,
        "aria-haspopup": "dialog",
      })}
      {isOpen && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={label}
          className={`stats-popover ${popoverClassName}`}
          style={place ?? { left: 0 }}
        >
          {children}
        </div>
      )}
    </div>
  );
};

export default Popover;
