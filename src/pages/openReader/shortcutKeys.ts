/** Which key does what in the reader. */
import type { ShortcutAction } from "../../constants/shortcuts";
import {
  findAction,
  toBinding,
  type KeyPress,
  type Shortcuts,
} from "../../utils/reader/shortcuts";

/** What has the focus, and so may use some keys itself. */
export type Focus = "page" | "field" | "button" | "slider" | "panel";

export type ReaderKey = KeyPress &
  Pick<KeyboardEvent, "key" | "repeat"> & {
    /** The right Alt key that writes signs. */
    altGraph?: boolean;
  };

export type KeyMeaning =
  /** Closes what is open; with nothing open it is the action. */
  | { kind: "escape"; action: ShortcutAction | null }
  | { kind: "action"; action: ShortcutAction }
  /** A few lines up or down when the book scrolls, or else a page. */
  | { kind: "step"; direction: 1 | -1 }
  /** A shortcut that must not run again while its key is held down. */
  | { kind: "held" };

const MOVE_KEYS = [33, 34, 35, 36, 37, 38, 39, 40];
const PRESS_KEYS = [13, 32];
/** With Ctrl these edit text or move in it: A, C, V, X, Y, Z and others. */
const EDIT_KEYS = [...MOVE_KEYS, 8, 13, 45, 46, 65, 67, 86, 88, 89, 90];

const UP = 38;
const DOWN = 40;

/** Whether Alt, or Ctrl and Alt, make this key write a sign. */
const writesSign = ({ key, keyCode, altKey, altGraph }: ReaderKey) =>
  !!altGraph ||
  (altKey &&
    (key === "Dead" ||
      (key.length === 1 && key.toUpperCase() !== String.fromCharCode(keyCode))));

/** Whether the key belongs to what has the focus. */
const isTaken = (press: ReaderKey, focus: Focus): boolean => {
  const { keyCode, ctrlKey, metaKey, altKey } = press;
  const isPlain = !ctrlKey && !metaKey && !altKey;
  switch (focus) {
    case "field":
      return (
        isPlain ||
        writesSign(press) ||
        (!altKey && EDIT_KEYS.includes(keyCode))
      );
    case "button":
      return isPlain && PRESS_KEYS.includes(keyCode);
    case "slider":
      return isPlain && [...MOVE_KEYS, ...PRESS_KEYS].includes(keyCode);
    case "panel":
      // Moves through its list.
      return MOVE_KEYS.includes(keyCode) || (isPlain && keyCode === 32);
    default:
      return false;
  }
};

/** Null when the key is not for the reader. */
export const readKey = (
  press: ReaderKey,
  shortcuts: Shortcuts,
  focus: Focus[],
  onMac?: boolean
): KeyMeaning | null => {
  const binding = toBinding(press, onMac);
  if (!binding) return null;
  const action = findAction(shortcuts, binding);
  const { keyCode, ctrl, alt, shift } = binding;
  const isPlain = !ctrl && !alt && !shift;

  if (press.key === "Escape" && isPlain)
    return press.repeat ? { kind: "held" } : { kind: "escape", action };
  if (!action || focus.some((use) => isTaken(press, use))) return null;

  if (isPlain && keyCode === DOWN && action === "nextPage")
    return { kind: "step", direction: 1 };
  if (isPlain && keyCode === UP && action === "prevPage")
    return { kind: "step", direction: -1 };
  if (press.repeat && action !== "nextPage" && action !== "prevPage")
    return { kind: "held" };
  return { kind: "action", action };
};

const FOCUS: [Focus, string][] = [
  ["field", "input, textarea, select, [contenteditable]:not([contenteditable=false])"],
  ["slider", "[role=slider], [role=tab], [role=radio], [role=listbox], [role=menu]"],
  ["button", "button, a[href], summary, audio, video, [role=button]"],
];
const PANEL = ".open-reader-panel, .open-reader-tools, [role=dialog]";

/** Every use the element with the focus has for keys, the closest first. */
export const focusOf = (target: EventTarget | null): Focus[] => {
  const element = target as Element | null;
  // The document itself, when nothing has the focus.
  if (!element?.closest) return ["page"];
  const own = FOCUS.find(([, selector]) => element.closest(selector))?.[0];
  const uses: Focus[] = own ? [own] : [];
  if (element.closest(PANEL)) uses.push("panel");
  return uses.length ? uses : ["page"];
};
