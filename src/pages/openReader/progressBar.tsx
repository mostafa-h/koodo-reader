/**
 * The chapter magnifier: one bar for the whole book, split into chapters.
 * The chapter being read is drawn wider and fills as it is read, so the
 * bar shows progress in the book and in the chapter at once. Hovering
 * names the chapter under the pointer; dragging or clicking goes there.
 *
 * Mode "book" draws the chapters at their true sizes; mode "chapter" uses
 * the whole bar for the chapter being read.
 */
import React, { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  chapterFraction,
  fractionToX,
  magnify,
  segmentAt,
  xToFraction,
  type DrawnSegment,
  type Segment,
} from "../../engine/reader/progressMap";

interface Props {
  segments: Segment[];
  /** The chapter name of a segment. */
  labelOf: (segment: Segment) => string;
  fraction: number;
  onSeek: (fraction: number) => void;
  mode?: "both" | "book" | "chapter";
}

const WHOLE: Segment[] = [{ index: 0, start: 0, size: 1 }];
const pct = (n: number) => `${Math.round(n * 100)}%`;

const ProgressBar: React.FC<Props> = ({
  segments,
  labelOf,
  fraction,
  onSeek,
  mode = "both",
}) => {
  const { t } = useTranslation();
  const trackRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ x: number; fraction: number } | null>(
    null
  );
  const [drag, setDrag] = useState<{
    layout: DrawnSegment[];
    fraction: number;
  } | null>(null);

  const segs = segments.length ? segments : WHOLE;
  const current = segmentAt(segs, fraction);
  const layout = useMemo<DrawnSegment[]>(() => {
    if (mode === "chapter" && current)
      return [{ ...current, left: 0, width: 1 }];
    return magnify(segs, current, mode === "book" ? 0 : 0.25);
  }, [segs, current, mode]);
  const drawn = drag?.layout ?? layout;
  const shown = drag?.fraction ?? fraction;
  const shownSegment = segmentAt(drawn, shown);

  const xOf = (event: React.PointerEvent) => {
    const box = trackRef.current!.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    return { x, box };
  };

  const describe = (f: number) => {
    const s = segmentAt(drawn, f);
    const label = s ? labelOf(s) : "";
    const inChapter = pct(chapterFraction(s, f));
    return label
      ? t("{{chapter}} · {{percent}} of chapter", {
          chapter: label,
          percent: inChapter,
        })
      : pct(f);
  };

  // Arrow keys move 1% of what the bar shows.
  const step = (delta: number) =>
    onSeek(
      Math.min(
        1,
        Math.max(
          0,
          fraction +
            (mode === "chapter" && current ? delta * current.size : delta)
        )
      )
    );
  const goChapter = (direction: 1 | -1) => {
    const i = current ? segs.indexOf(current) : 0;
    const target = segs[i + direction];
    if (direction < 0 && current && chapterFraction(current, fraction) > 0.02)
      onSeek(current.start);
    else if (target) onSeek(target.start);
  };

  return (
    <div
      className="open-reader-progress"
      onPointerLeave={() => !drag && setHover(null)}
    >
      <div
        ref={trackRef}
        className={"open-reader-progress-track" + (drag ? " is-dragging" : "")}
        role="slider"
        tabIndex={0}
        aria-label={t("Reading progress")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(
          (mode === "chapter" ? chapterFraction(current, fraction) : fraction) *
            100
        )}
        aria-valuetext={`${pct(fraction)} · ${describe(fraction)}`}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const { x } = xOf(e);
          setDrag({ layout, fraction: xToFraction(layout, x) });
          setHover({ x, fraction: xToFraction(layout, x) });
        }}
        onPointerMove={(e) => {
          const { x } = xOf(e);
          const f = xToFraction(drawn, x);
          setHover({ x, fraction: f });
          if (drag) setDrag({ ...drag, fraction: f });
        }}
        onPointerUp={(e) => {
          if (!drag) return;
          e.currentTarget.releasePointerCapture?.(e.pointerId);
          const f = drag.fraction;
          setDrag(null);
          onSeek(f);
        }}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowUp") step(0.01);
          else if (e.key === "ArrowLeft" || e.key === "ArrowDown") step(-0.01);
          else if (e.key === "PageDown") goChapter(1);
          else if (e.key === "PageUp") goChapter(-1);
          else if (e.key === "Home") onSeek(0);
          else if (e.key === "End") onSeek(1);
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        {drawn.map((s) => {
          const isCurrent = s === shownSegment;
          const fill =
            s.start + s.size <= shown
              ? 1
              : isCurrent
                ? chapterFraction(s, shown)
                : 0;
          return (
            <div
              key={s.index}
              className={
                "open-reader-progress-segment" +
                (isCurrent && mode === "both" && segs.length > 1
                  ? " is-current"
                  : "") +
                (s.width > 0.012 ? " is-wide" : "")
              }
              style={{ left: `${s.left * 100}%`, width: `${s.width * 100}%` }}
            >
              <div
                className="open-reader-progress-fill"
                style={{ width: `${fill * 100}%` }}
              />
            </div>
          );
        })}
        <div
          className="open-reader-progress-thumb"
          style={{ left: `${fractionToX(drawn, shown) * 100}%` }}
        />
      </div>
      {hover && (
        <div
          className="open-reader-progress-tip"
          role="tooltip"
          style={{
            left: `${hover.x * 100}%`,
            // Kept inside the bar near its ends.
            transform: `translateX(-${Math.min(100, Math.max(0, (hover.x - 0.1) / 0.8) * 100)}%)`,
          }}
        >
          {mode !== "chapter" && <strong>{pct(hover.fraction)}</strong>}{" "}
          {describe(hover.fraction)}
        </div>
      )}
    </div>
  );
};

export default ProgressBar;
