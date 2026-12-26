/** Minimize, maximize/restore and close, at the right of the title bar. */
import React from "react";
import { useTranslation } from "react-i18next";
import {
  closeWindow,
  minimizeWindow,
  toggleMaximizeWindow,
} from "../../utils/desktop/appWindow";

const GLYPHS = {
  minimize: <path d="M.5 5.5h9" />,
  maximize: <rect x=".5" y=".5" width="9" height="9" rx="1.5" />,
  restore: (
    <>
      <rect x=".5" y="2.5" width="7" height="7" rx="1.5" />
      <path d="M2.5 2.5V2A1.5 1.5 0 014 .5h4A1.5 1.5 0 019.5 2v4A1.5 1.5 0 018 7.5h-.5" />
    </>
  ),
  close: <path d="M.75.75l8.5 8.5M9.25.75l-8.5 8.5" />,
};

const Control: React.FC<{
  glyph: keyof typeof GLYPHS;
  label: string;
  onClick: () => void;
}> = ({ glyph, label, onClick }) => (
  <button
    type="button"
    className={`title-bar__control is-${glyph}`}
    aria-label={label}
    title={label}
    // Like the native buttons, never part of the page's tab order.
    tabIndex={-1}
    onClick={onClick}
  >
    <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
      {GLYPHS[glyph]}
    </svg>
  </button>
);

const WindowControls: React.FC<{ isMaximized: boolean }> = ({
  isMaximized,
}) => {
  const { t } = useTranslation();
  return (
    <div className="title-bar__controls">
      <Control
        glyph="minimize"
        label={t("Minimize")}
        onClick={minimizeWindow}
      />
      <Control
        glyph={isMaximized ? "restore" : "maximize"}
        label={isMaximized ? t("Restore window") : t("Maximize")}
        onClick={toggleMaximizeWindow}
      />
      <Control glyph="close" label={t("Close")} onClick={closeWindow} />
    </div>
  );
};

export default WindowControls;
