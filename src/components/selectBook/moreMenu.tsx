import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import type { ExportFormat } from "../../utils/file/export";
import { clampMenuPosition } from "../../utils/ui/menuPosition";
import Button from "../ui/button";
import Icon from "../ui/icon";
import type { ExportKind } from "./exports";

const FORMATS: [ExportFormat, string][] = [
  ["csv", "CSV"],
  ["md", "Markdown"],
  ["txt", "TXT"],
  ["html", "HTML"],
  ["pdf", "PDF"],
  ["json", "JSON"],
];

const EXPORTS: { kind: ExportKind; label: string; formats: typeof FORMATS }[] =
  [
    { kind: "books", label: "Export books", formats: [] },
    { kind: "notes", label: "Export notes", formats: FORMATS },
    { kind: "highlights", label: "Export highlights", formats: FORMATS },
    {
      kind: "words",
      label: "Export dictionary history",
      formats: FORMATS.filter(([format]) => ["csv", "json"].includes(format)),
    },
  ];

interface Props {
  onExport: (kind: ExportKind, format?: ExportFormat) => void;
  onDeleteCache: () => void;
}

/** "More actions" for the chosen books. */
const MoreMenu = ({ onExport, onDeleteCache }: Props) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [unfolded, setUnfolded] = useState<ExportKind | "">("");
  const [place, setPlace] = useState({ left: 0, top: 0 });
  const anchorRef = useRef<HTMLSpanElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const open = () => {
    setUnfolded("");
    setIsOpen(true);
  };
  const close = (isBack = true) => {
    setIsOpen(false);
    if (isBack) anchorRef.current?.querySelector("button")?.focus();
  };

  // Formats make it higher.
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!isOpen || !menu) return;
    const button = anchorRef.current!.getBoundingClientRect();
    setPlace(
      clampMenuPosition(
        button.left,
        button.bottom + 4,
        menu.offsetWidth,
        menu.offsetHeight
      )
    );
  }, [isOpen, unfolded]);

  useEffect(() => {
    if (!isOpen) return;
    menuRef.current?.querySelector("button")?.focus();
    const closeOutside = (event: Event) => {
      const target = event.target as Node;
      if (
        !menuRef.current?.contains(target) &&
        !anchorRef.current?.contains(target)
      )
        close(false);
    };
    // Before the page, where Escape would end the selection.
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    };
    const leave = () => close(false);
    document.addEventListener("pointerdown", closeOutside, true);
    window.addEventListener("keydown", closeOnEscape, true);
    window.addEventListener("resize", leave);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true);
      window.removeEventListener("keydown", closeOnEscape, true);
      window.removeEventListener("resize", leave);
    };
  }, [isOpen]);

  const moveFocus = (event: KeyboardEvent) => {
    const items = [
      ...menuRef.current!.querySelectorAll<HTMLElement>("[role=menuitem]"),
    ];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const kind = items[at]?.dataset.unfolds as ExportKind | undefined;
    const steps: Record<string, number> = {
      ArrowDown: at + 1,
      ArrowUp: at - 1,
      Home: 0,
      End: -1,
    };
    if (event.key === "ArrowRight" && kind) setUnfolded(kind);
    else if (event.key === "ArrowLeft") {
      menuRef
        .current!.querySelector<HTMLElement>(`[data-unfolds="${unfolded}"]`)
        ?.focus();
      setUnfolded("");
    } else if (event.key === "Tab") close();
    else if (event.key in steps)
      items.at(steps[event.key] % items.length)?.focus();
    else return;
    event.preventDefault();
  };

  const choose = (action: () => void) => () => {
    close();
    action();
  };

  return (
    <span ref={anchorRef} className="select-more">
      <Button
        variant="quiet"
        size="sm"
        icon="more"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => (isOpen ? close() : open())}
        onKeyDown={(event) => {
          if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
          event.preventDefault();
          open();
        }}
      >
        {t("More actions")}
      </Button>
      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            className="select-menu"
            role="menu"
            aria-label={t("More actions")}
            style={place}
            onKeyDown={moveFocus}
          >
            {EXPORTS.map(({ kind, label, formats }) => (
              <div key={kind} role="none">
                <button
                  type="button"
                  role="menuitem"
                  className="select-menu__item"
                  tabIndex={-1}
                  data-unfolds={formats.length ? kind : undefined}
                  aria-expanded={
                    formats.length ? unfolded === kind : undefined
                  }
                  onClick={
                    formats.length
                      ? () => setUnfolded(unfolded === kind ? "" : kind)
                      : choose(() => onExport(kind))
                  }
                >
                  {t(label)}
                  {formats.length > 0 && <Icon name="chevron-down" size={14} />}
                </button>
                {unfolded === kind && (
                  <div role="group" aria-label={t(label)}>
                    {formats.map(([format, name]) => (
                      <button
                        key={format}
                        type="button"
                        role="menuitem"
                        className="select-menu__item is-format"
                        tabIndex={-1}
                        onClick={choose(() => onExport(kind, format))}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <button
              type="button"
              role="menuitem"
              className="select-menu__item"
              tabIndex={-1}
              onClick={choose(onDeleteCache)}
            >
              {t("Delete pre-cache")}
            </button>
          </div>,
          document.body
        )}
    </span>
  );
};

export default MoreMenu;
