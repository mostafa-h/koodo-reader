import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../../store/useAppStore";
import { ConfigService } from "../../../utils/core";
import { clampMenuPosition } from "../../../utils/ui/menuPosition";
import { Icon } from "../../ui";
import { moveFocus } from "../../ui/menu/moveFocus";
import "../../ui/menu/menu.css";

interface SortCode {
  sort: number;
  order: number;
}

/** The stored numbers are places in these lists, from 1. */
const BOOK_FIELDS = [
  "Recently read",
  "Book name",
  "Sort by Date",
  "Reading duration",
  "Author name",
  "Reading progress",
  "File size",
];
const NOTE_FIELDS = ["Sort by Date", "Reading progress"];
const ORDERS = ["Ascend", "Descend"];

interface ChoicesProps {
  names: string[];
  chosen: number;
  onChoose: (value: number) => void;
}

const Choices = ({ names, chosen, onChoose }: ChoicesProps) => {
  const { t } = useTranslation();
  return (
    <div role="group">
      {names.map((name, index) => {
        const isOn = chosen === index + 1;
        return (
          <button
            key={name}
            type="button"
            role="menuitemradio"
            aria-checked={isOn}
            tabIndex={-1}
            className={"ui-menu__item" + (isOn ? " is-on" : "")}
            onClick={() => onChoose(index + 1)}
          >
            <span className="ui-menu__text">{t(name)}</span>
            {isOn && <Icon name="check" size={16} />}
          </button>
        );
      })}
    </div>
  );
};

/**
 * How books or notes are sorted. The header's button places it, and closes it
 * on Escape and on a press outside.
 */
const SortMenu = () => {
  const { t } = useTranslation();
  const isNotes = useAppStore((s) =>
    ["note", "highlight"].includes(s.sidebar.mode)
  );
  const code: SortCode = useAppStore((s) =>
    isNotes ? s.manager.noteSortCode : s.manager.bookSortCode
  );
  const handleSortDisplay = useAppStore((s) => s.handleSortDisplay);
  const menuRef = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState<number>();

  // Long texts make it wider than the header expects.
  useLayoutEffect(() => {
    const { x, y, width, height } = menuRef.current!.getBoundingClientRect();
    setLeft(clampMenuPosition(x, y, width, height).left);
  }, []);

  useEffect(() => {
    const opener = document.activeElement;
    menuRef.current
      ?.querySelector<HTMLElement>("[role=menuitemradio]")
      ?.focus({ preventScroll: true });
    return () => {
      if (opener instanceof HTMLElement && opener !== document.body)
        opener.focus({ preventScroll: true });
    };
  }, []);

  const choose = (change: Partial<SortCode>) => {
    const { sort, order } = { ...code, ...change };
    const store = useAppStore.getState();
    ConfigService.setReaderConfig(
      isNotes ? "noteSortCode" : "bookSortCode",
      JSON.stringify({ sort, order })
    );
    if (isNotes) {
      store.handleNoteSortCode({ sort, order });
      store.handleFetchNotes();
    } else {
      store.handleBookSortCode({ sort, order });
      store.handleFetchBooks();
    }
  };

  const handleKey = (event: KeyboardEvent) => {
    if (event.key === "Tab") handleSortDisplay(false);
    else if (!moveFocus(menuRef.current!, event.key)) return;
    event.preventDefault();
  };

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={t("Sort by")}
      className="ui-menu sort-dialog-container"
      style={{ left }}
      onKeyDown={handleKey}
      onPointerLeave={(event) => {
        // A finger leaves with every tap.
        if (event.pointerType === "mouse") handleSortDisplay(false);
      }}
    >
      <Choices
        names={isNotes ? NOTE_FIELDS : BOOK_FIELDS}
        chosen={code.sort}
        onChoose={(sort) => choose({ sort })}
      />
      <div className="ui-menu__line" role="separator" />
      <Choices
        names={ORDERS}
        chosen={code.order}
        onChoose={(order) => choose({ order })}
      />
    </div>
  );
};

export default SortMenu;
