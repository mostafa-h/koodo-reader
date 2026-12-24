import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../../store/useAppStore";
import { ConfigService } from "../../../utils/core";
import Icon from "../../ui/icon";
import { moveFocus } from "../../ui/menu/moveFocus";
import "../../ui/menu/menu.css";

interface SortCode {
  sort: number;
  order: number;
}

/** Their numbers, from 1, are what is stored. */
const BOOK_SORTS = [
  "Recently read",
  "Book name",
  "Sort by Date",
  "Reading duration",
  "Author name",
  "Reading progress",
  "File size",
];
const NOTE_SORTS = ["Sort by Date", "Reading progress"];
const ORDERS = ["Ascend", "Descend"];

/** How the list is sorted. It stays open while one tries what suits. */
const SortBookDialog = () => {
  const { t } = useTranslation();
  const isNotes = useAppStore((s) =>
    ["note", "highlight"].includes(s.sidebar.mode)
  );
  const code: SortCode = useAppStore((s) =>
    isNotes ? s.manager.noteSortCode : s.manager.bookSortCode
  );
  const handleSortDisplay = useAppStore((s) => s.handleSortDisplay);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    menuRef.current
      ?.querySelector<HTMLElement>("[aria-checked=true]")
      ?.focus({ preventScroll: true });
    return () => {
      if (opener?.isConnected && opener !== document.body) opener.focus();
    };
  }, []);

  const change = (part: Partial<SortCode>) => {
    const next = { ...code, ...part };
    const store = useAppStore.getState();
    ConfigService.setReaderConfig(
      isNotes ? "noteSortCode" : "bookSortCode",
      JSON.stringify(next)
    );
    if (isNotes) {
      store.handleNoteSortCode(next);
      store.handleFetchNotes();
    } else {
      store.handleBookSortCode(next);
      store.handleFetchBooks();
    }
  };

  const choices = (labels: string[], name: keyof SortCode) =>
    labels.map((label, index) => {
      const isOn = code[name] === index + 1;
      return (
        <button
          key={label}
          type="button"
          role="menuitemradio"
          aria-checked={isOn}
          tabIndex={-1}
          className={"ui-menu__item" + (isOn ? " is-on" : "")}
          onClick={() => change({ [name]: index + 1 })}
        >
          <span className="ui-menu__text">{t(label)}</span>
          {isOn && <Icon name="check" size={16} />}
        </button>
      );
    });

  return (
    <div
      ref={menuRef}
      className="sort-dialog-container ui-menu"
      role="menu"
      aria-label={t("Sort by")}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") handleSortDisplay(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Tab") handleSortDisplay(false);
        else if (!moveFocus(menuRef.current!, event.key)) return;
        event.preventDefault();
      }}
    >
      <div role="group">
        {choices(isNotes ? NOTE_SORTS : BOOK_SORTS, "sort")}
      </div>
      <div className="ui-menu__line" role="separator" />
      <div role="group">{choices(ORDERS, "order")}</div>
    </div>
  );
};

export default SortBookDialog;
