import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { isHeadingTo, placeSubmenu } from "../../../utils/ui/menuPosition";
import Icon, { type IconName } from "../icon";
import { moveFocus } from "./moveFocus";
import "./menu.css";

export type MenuEntry = { label: string; icon?: IconName } & (
  | { onSelect: () => void; entries?: undefined }
  | { entries: MenuEntry[] }
);

interface Props {
  /** For screen readers. */
  label: string;
  entries: MenuEntry[];
  style?: CSSProperties;
  className?: string;
  /** Closes everything. */
  onClose: () => void;
}

/** How long the pointer rests on an item before its submenu opens. */
const REST = 120;
/** And how long another one stays open meanwhile. */
const LINGER = 280;

interface LevelProps extends Props {
  /** Back to the menu it belongs to; the first one has none. */
  onBack?: () => void;
  isFocused: boolean;
  /** Its own submenus go to the left as well. */
  isLeft?: boolean;
  onPointerEnter?: () => void;
}

const Level = ({
  label,
  entries,
  style,
  className,
  onClose,
  onBack,
  isFocused,
  isLeft,
  onPointerEnter,
}: LevelProps) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const submenuRef = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const pointer = useRef({ x: 0, y: 0 });
  const [open, setOpen] = useState<{ index: number; byKey: boolean } | null>(
    null
  );
  const [place, setPlace] = useState<CSSProperties>({ visibility: "hidden" });
  const isSubmenuLeft =
    typeof place.left === "number" &&
    place.left < (menuRef.current?.getBoundingClientRect().left ?? 0);
  const submenu = open && entries[open.index];

  const itemAt = (index: number) =>
    menuRef.current!.querySelectorAll<HTMLElement>("[role=menuitem]")[index];

  useEffect(() => {
    if (isFocused) itemAt(0)?.focus({ preventScroll: true });
    return () => clearTimeout(timer.current);
  }, [isFocused]);

  useLayoutEffect(() => {
    const box = submenuRef.current?.querySelector<HTMLElement>("[role=menu]");
    if (!open || !box) return;
    const { offsetWidth, offsetHeight } = box;
    setPlace(
      placeSubmenu(
        menuRef.current!.getBoundingClientRect(),
        itemAt(open.index).getBoundingClientRect(),
        offsetWidth,
        offsetHeight,
        isLeft
      )
    );
  }, [open, isLeft]);

  const show = (index: number, byKey = false) => {
    clearTimeout(timer.current);
    if (open?.index !== index) setPlace({ visibility: "hidden" });
    setOpen({ index, byKey });
  };

  const back = () => {
    if (open) itemAt(open.index)?.focus({ preventScroll: true });
    setOpen(null);
  };

  /** The mouse opens and closes submenus by resting on an item. */
  const point = (event: PointerEvent, index: number) => {
    if (event.pointerType === "touch") return;
    const from = pointer.current;
    const to = { x: event.clientX, y: event.clientY };
    pointer.current = to;
    if (open?.index === index) {
      clearTimeout(timer.current);
      return;
    }
    const box = submenuRef.current?.querySelector("[role=menu]");
    const isOnItsWay =
      !!box && isHeadingTo(box.getBoundingClientRect(), from, to);
    if (event.type === "pointermove" && !isOnItsWay) return;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => (entries[index].entries ? show(index) : setOpen(null)),
      open ? LINGER : REST
    );
  };

  const choose = (entry: MenuEntry, index: number, byKey = false) => {
    if (entry.entries) {
      show(index, byKey);
      return;
    }
    onClose();
    entry.onSelect();
  };

  const handleKey = (event: KeyboardEvent) => {
    const index = [
      ...menuRef.current!.querySelectorAll("[role=menuitem]"),
    ].indexOf(document.activeElement!);
    const entry = entries[index];
    if (event.key === "Tab") onClose();
    else if (event.key === "ArrowLeft" && onBack) onBack();
    else if (event.key === "ArrowRight" && entry?.entries) show(index, true);
    else if ((event.key === "Enter" || event.key === " ") && entry)
      choose(entry, index, true);
    else if (!moveFocus(menuRef.current!, event.key)) return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <>
      <div
        ref={menuRef}
        role="menu"
        aria-label={label}
        className={"ui-menu" + (className ? ` ${className}` : "")}
        style={style}
        onKeyDown={handleKey}
        onPointerEnter={onPointerEnter}
      >
        {entries.map((entry, index) => (
          <button
            key={entry.label}
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="ui-menu__item"
            aria-haspopup={entry.entries ? "menu" : undefined}
            aria-expanded={entry.entries ? open?.index === index : undefined}
            onClick={() => choose(entry, index)}
            onPointerEnter={(event) => point(event, index)}
            onPointerMove={(event) => point(event, index)}
          >
            {entry.icon && <Icon name={entry.icon} size={18} />}
            <span className="ui-menu__text">{entry.label}</span>
            {entry.entries && <Icon name="chevron-right" size={14} />}
          </button>
        ))}
      </div>
      {open && submenu?.entries && (
        <div ref={submenuRef} role="none">
          <Level
            key={open.index}
            label={submenu.label}
            entries={submenu.entries}
            className={className}
            style={place}
            isFocused={open.byKey && place.visibility !== "hidden"}
            isLeft={isSubmenuLeft}
            onClose={onClose}
            onBack={back}
            onPointerEnter={() => clearTimeout(timer.current)}
          />
        </div>
      )}
    </>
  );
};

/** A menu with submenus, for the mouse, the keyboard and touch. */
const Menu = (props: Props) => {
  // Before the first item takes the focus.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(
    () => () => {
      if (opener?.isConnected && opener !== document.body)
        opener.focus({ preventScroll: true });
    },
    [opener]
  );
  return <Level {...props} isFocused />;
};

export default Menu;
