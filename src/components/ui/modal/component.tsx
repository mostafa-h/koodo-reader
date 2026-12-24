import React, { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import IconButton from "../iconButton";
import "./modal.css";

export interface ModalProps {
  title: string;
  onClose: () => void;
  /** While something inside, such as a field, takes Escape for itself. */
  onEscape?: () => void;
  children?: React.ReactNode;
  /** Buttons at the bottom, main action last. */
  footer?: React.ReactNode;
  /** Shown beside the title. */
  headerAction?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  /** False while something runs or typed text would be lost. */
  closeOnBackdrop?: boolean;
  hideClose?: boolean;
  /** "alertdialog" for a question about deleting. */
  role?: "dialog" | "alertdialog";
  className?: string;
}

const FOCUSABLE =
  'button:not(:disabled), [href], input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

/**
 * A dialog in the middle of the window. Keeps the keyboard inside, closes
 * with Escape and gives focus back to the element that opened it. Dialogs can
 * be opened on top of each other; Escape closes the top one.
 */
const Modal: React.FC<ModalProps> = ({
  title,
  onClose,
  onEscape,
  children,
  footer,
  headerAction,
  size = "sm",
  closeOnBackdrop = true,
  hideClose,
  role = "dialog",
  className,
}) => {
  const { t } = useTranslation();
  const headingId = useId();
  const layerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pressedBackdrop = useRef(false);
  const escapeRef = useRef(onClose);
  escapeRef.current = onEscape ?? onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) panel.focus();
    const isOnTop = () => {
      const layers = document.querySelectorAll(".ui-modal-layer");
      return (
        layers[layers.length - 1] === layerRef.current &&
        !document.querySelector(".vex")
      );
    };
    const onKey = (e: KeyboardEvent) => {
      if (!isOnTop() || !panel) return;
      // A menu inside closes first, and has the arrow and Tab keys.
      if (panel.querySelector("[role=menu]")) return;
      // So does a field that says so.
      if (
        e.key === "Escape" &&
        (e.target as HTMLElement).matches?.("[data-takes-escape]")
      )
        return;
      if (e.key === "Escape" && !e.isComposing) {
        e.preventDefault();
        e.stopImmediatePropagation();
        escapeRef.current();
      } else if (e.key === "Tab") {
        const items = Array.from(
          panel.querySelectorAll<HTMLElement>(FOCUSABLE)
        ).filter((item) => item.offsetParent !== null);
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (!first) {
          e.preventDefault();
        } else if (!panel.contains(active)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && (active === first || active === panel)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  return createPortal(
    <div
      ref={layerRef}
      className="ui-modal-layer"
      // Selecting text and letting go outside the dialog must not close it.
      onMouseDown={(e) => {
        pressedBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (
          closeOnBackdrop &&
          pressedBackdrop.current &&
          e.target === e.currentTarget
        )
          onClose();
      }}
      // The library behind it takes dropped files.
      onDragEnter={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`ui-modal ui-modal--${size}${className ? " " + className : ""}`}
        role={role}
        aria-modal="true"
        aria-labelledby={headingId}
      >
        <div className="ui-modal__head">
          <h2 id={headingId} className="ui-modal__title">
            {title}
          </h2>
          {headerAction}
          {!hideClose && (
            <IconButton icon="close" label={t("Close")} onClick={onClose} />
          )}
        </div>
        {children && <div className="ui-modal__body">{children}</div>}
        {footer && <div className="ui-modal__foot">{footer}</div>}
      </div>
    </div>,
    document.body
  );
};

export default Modal;
