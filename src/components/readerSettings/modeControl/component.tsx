import React from "react";
import "./modeControl.css";
import { ConfigService } from "../../../assets/lib/kookit-extra-browser.min";
import { isPaginatedBook } from "../../../utils/common";
import { Trans } from "react-i18next";
import { useAppStore } from "../../../store/useAppStore";

const ModeControl = () => {
  const renderBookFunc = useAppStore((s) => s.book.renderBookFunc);
  const readerMode = useAppStore((s) => s.reader.readerMode);
  const currentBook = useAppStore((s) => s.book.currentBook);
  const handleReaderMode = useAppStore((s) => s.handleReaderMode);
  const handleChangeMode = (mode: string) => {
    if (isPaginatedBook(currentBook)) {
      ConfigService.setReaderConfig("pdfReaderMode", mode);
    } else {
      ConfigService.setReaderConfig("readerMode", mode);
    }

    handleReaderMode(mode);
    renderBookFunc();
  };
  const modes = [
    { value: "single", icon: "icon-single-page", label: "Single page" },
    { value: "double", icon: "icon-two-page", label: "Two pages" },
    { value: "scroll", icon: "icon-scroll", label: "Scroll" },
  ];
  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    const next = modes[(index + step + modes.length) % modes.length];
    handleChangeMode(next.value);
    const group = (event.currentTarget as HTMLElement).parentElement;
    (group?.querySelector(`[data-mode="${next.value}"]`) as HTMLElement)?.focus();
  };
  return (
    <div className="reader-mode-control">
      <p className="reader-mode-control__title" id="reader-view-mode-label">
        <Trans>View mode</Trans>
      </p>
      <div
        className="reader-mode-control__options"
        role="radiogroup"
        aria-labelledby="reader-view-mode-label"
      >
        {modes.map((mode, index) => {
          const isActive = readerMode === mode.value;
          return (
            <button
              key={mode.value}
              type="button"
              role="radio"
              aria-checked={isActive}
              tabIndex={isActive ? 0 : -1}
              data-mode={mode.value}
              className={
                "reader-mode-control__option" + (isActive ? " is-active" : "")
              }
              onClick={() => handleChangeMode(mode.value)}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              <span className={mode.icon} aria-hidden="true"></span>
              <span className="reader-mode-control__label">
                <Trans>{mode.label}</Trans>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
export default ModeControl;
