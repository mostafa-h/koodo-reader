import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import IconButton from "../iconButton";
import "./bookRail.css";

export interface BookRailProps {
  /** Accessible name of the list, usually the section title. */
  label: string;
  children: React.ReactNode;
  gap?: number;
}

/**
 * Horizontally scrolling row. Swipe on touch screens; on devices with a
 * mouse, arrow buttons appear at the edges when there is more to see.
 */
const BookRail: React.FC<BookRailProps> = ({ label, children, gap = 24 }) => {
  const { t } = useTranslation();
  const ref = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(true);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= 2);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 2);
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update, children]);

  const scroll = (dir: -1 | 1) => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div className="ui-rail">
      <ul
        ref={ref}
        className="ui-rail__track"
        aria-label={label}
        style={{ gap }}
        onScroll={update}
      >
        {React.Children.map(children, (child) =>
          child ? <li className="ui-rail__item">{child}</li> : null
        )}
      </ul>
      {!atStart && (
        <IconButton
          className="ui-rail__arrow ui-rail__arrow--prev"
          icon="chevron-left"
          label={t("Scroll left")}
          onClick={() => scroll(-1)}
          tabIndex={-1}
        />
      )}
      {!atEnd && (
        <IconButton
          className="ui-rail__arrow ui-rail__arrow--next"
          icon="chevron-right"
          label={t("Scroll right")}
          onClick={() => scroll(1)}
          tabIndex={-1}
        />
      )}
    </div>
  );
};

export default BookRail;
