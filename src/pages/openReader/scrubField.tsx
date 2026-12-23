import React, { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "../../components/ui";
import { clampToStep } from "./clampToStep";

/** How far to drag for one step. */
const PIXELS_PER_STEP = 5;
/** The book is laid out again at most this often while a value changes. */
const COMMIT_MS = 80;
/** A wheel turn that was scrolling the panel doesn't change the value. */
const SCROLL_REST_MS = 250;

interface Props {
  icon: IconName;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  lessLabel: string;
  moreLabel: string;
  onChange: (value: number) => void;
}

/**
 * A number to drag sideways, turn with the mouse wheel, type, or change with
 * the arrow keys and the − and + buttons.
 */
const ScrubField: React.FC<Props> = ({
  icon,
  label,
  value,
  min,
  max,
  step,
  unit = "",
  lessLabel,
  moreLabel,
  onChange,
}) => {
  const fieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{ x: number; from: number; moved: boolean } | null>(
    null
  );
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [shown, setShown] = useState(value);
  const [typed, setTypedState] = useState<string | null>(null);
  const typedRef = useRef<string | null>(null);
  const setTyped = (text: string | null) => {
    typedRef.current = text;
    setTypedState(text);
  };
  const shownRef = useRef(value);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (timerRef.current) return;
    shownRef.current = value;
    setShown(value);
  }, [value]);

  const commit = () => {
    timerRef.current = null;
    onChangeRef.current(shownRef.current);
  };
  useEffect(
    () => () => {
      if (!timerRef.current) return;
      clearTimeout(timerRef.current);
      commit();
    },
    []
  );

  const change = (next: number) => {
    const clamped = clampToStep(next, min, max, step);
    if (clamped === shownRef.current) return;
    shownRef.current = clamped;
    setShown(clamped);
    timerRef.current ??= setTimeout(commit, COMMIT_MS);
  };
  const changeRef = useRef(change);
  changeRef.current = change;

  // React's wheel listeners can't stop the panel from scrolling.
  useEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    let scrolledAt = 0;
    let travel = 0;
    // Only the panel counts: the book scrolls too when it is laid out again.
    const onScroll = (e: Event) => {
      if ((e.target as Node).contains(field)) scrolledAt = Date.now();
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Date.now() - scrolledAt < SCROLL_REST_MS) return;
      e.preventDefault();
      // A wheel notch is one step; a touchpad sends many small moves.
      const delta = e.deltaMode === 0 ? e.deltaY : e.deltaY * 40;
      if (Math.sign(delta) !== Math.sign(travel)) travel = 0;
      travel += delta;
      if (Math.abs(travel) < 30) return;
      changeRef.current(shownRef.current - Math.sign(travel) * step);
      travel = 0;
    };
    document.addEventListener("scroll", onScroll, true);
    field.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      document.removeEventListener("scroll", onScroll, true);
      field.removeEventListener("wheel", onWheel);
    };
  }, [step]);

  const finishTyping = () => {
    // Read from the ref: Enter and Escape also blur the field right after.
    if (typedRef.current === null) return;
    const next = parseFloat(typedRef.current.replace(",", "."));
    setTyped(null);
    if (Number.isFinite(next)) change(next);
  };

  return (
    <div
      ref={fieldRef}
      className="open-reader-scrub"
      role="group"
      aria-label={label}
      onPointerDown={(e) => {
        if (e.button !== 0 || (e.target as HTMLElement).closest("button"))
          return;
        if (document.activeElement === inputRef.current) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = {
          x: e.clientX,
          from: shownRef.current,
          moved: false,
        };
      }}
      onPointerMove={(e) => {
        const drag = dragRef.current;
        if (!drag) return;
        const steps = Math.trunc((e.clientX - drag.x) / PIXELS_PER_STEP);
        if (steps) drag.moved = true;
        if (drag.moved) change(drag.from + steps * step);
      }}
      onPointerUp={() => {
        const drag = dragRef.current;
        dragRef.current = null;
        if (drag && !drag.moved) {
          inputRef.current?.focus();
          inputRef.current?.select();
        }
      }}
      onPointerCancel={() => (dragRef.current = null)}
    >
      <Icon name={icon} size={18} />
      <span className="open-reader-scrub-value">
        <input
          ref={inputRef}
          role="spinbutton"
          inputMode="decimal"
          aria-label={label}
          aria-valuenow={shown}
          aria-valuemin={min}
          aria-valuemax={max}
          value={typed ?? String(shown)}
          style={{ width: `${(typed ?? String(shown)).length || 1}ch` }}
          onChange={(e) => setTyped(e.target.value)}
          onBlur={finishTyping}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              setTyped(null);
              change(shownRef.current + (e.key === "ArrowUp" ? step : -step));
            } else if (e.key === "Enter") {
              e.currentTarget.blur();
            } else if (e.key === "Escape") {
              setTyped(null);
              e.currentTarget.blur();
            }
          }}
        />
        {unit && <small>{unit}</small>}
      </span>
      <button
        type="button"
        aria-label={lessLabel}
        disabled={shown <= min}
        onClick={() => change(shownRef.current - step)}
      >
        <Icon name="minus" size={14} />
      </button>
      <button
        type="button"
        aria-label={moreLabel}
        disabled={shown >= max}
        onClick={() => change(shownRef.current + step)}
      >
        <Icon name="plus" size={14} />
      </button>
    </div>
  );
};

export default ScrubField;
