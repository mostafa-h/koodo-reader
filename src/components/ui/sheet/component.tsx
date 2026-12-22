import React, { useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import IconButton from "../iconButton";
import "./sheet.css";

export interface SheetProps {
  /** Accessible name; also shown as the heading unless `hideTitle` is set. */
  title: string;
  hideTitle?: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}

/**
 * A panel that slides in from the right (full screen on phones).
 * Closes with Escape or a click on the backdrop and gives focus back to
 * the element that opened it.
 */
const Sheet: React.FC<SheetProps> = ({
  title,
  hideTitle,
  onClose,
  children,
  className,
}) => {
  const { t } = useTranslation();
  const headingId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      // Leave Escape to a dialog opened on top of the sheet.
      if (
        e.key === "Escape" &&
        !document.querySelector(".vex, .ui-modal-layer")
      ) {
        e.stopPropagation();
        closeRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  return (
    <div className="ui-sheet-layer">
      <div className="ui-sheet-backdrop" onClick={onClose} />
      <aside
        ref={panelRef}
        tabIndex={-1}
        className={"ui-sheet" + (className ? " " + className : "")}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
      >
        <div className="ui-sheet__head">
          <h2
            id={headingId}
            className={"ui-sheet__title" + (hideTitle ? " ui-visually-hidden" : "")}
          >
            {title}
          </h2>
          <IconButton icon="close" label={t("Close")} onClick={onClose} />
        </div>
        {children}
      </aside>
    </div>
  );
};

export default Sheet;
