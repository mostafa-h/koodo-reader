/** The keys chosen in Settings → Shortcuts. */
import {
  DEFAULT_SHORTCUTS,
  SHORTCUTS,
  type KeyBinding,
  type ShortcutAction,
  type StoredAction,
} from "../../constants/shortcuts";
import { ConfigService } from "../core";

const SETTING = "shortcutConfig";

export type Shortcuts = Record<StoredAction, KeyBinding[]>;

const isBinding = (value: any): value is KeyBinding =>
  Number.isInteger(value?.keyCode) && value.keyCode > 0;

const clean = ({ keyCode, ctrl, alt, shift }: KeyBinding): KeyBinding => ({
  keyCode,
  ...(ctrl && { ctrl: true }),
  ...(alt && { alt: true }),
  ...(shift && { shift: true }),
});

const readStored = (): Record<string, any> => {
  try {
    const stored = JSON.parse(ConfigService.getReaderConfig(SETTING) || "{}");
    return stored && typeof stored === "object" ? stored : {};
  } catch {
    return {};
  }
};

/** An action that isn't stored has its default keys; an empty list has none. */
export const readShortcuts = (): Shortcuts => {
  const stored = readStored();
  const result = {} as Shortcuts;
  for (const action of Object.keys(DEFAULT_SHORTCUTS) as StoredAction[]) {
    const keys = stored[action];
    result[action] = Array.isArray(keys)
      ? keys.filter(isBinding).map(clean)
      : DEFAULT_SHORTCUTS[action];
  }
  return result;
};

export const saveShortcuts = (shortcuts: Shortcuts) =>
  ConfigService.setReaderConfig(
    SETTING,
    // Other versions may know more actions.
    JSON.stringify({ ...readStored(), ...shortcuts })
  );

export const resetShortcuts = (): Shortcuts => {
  ConfigService.setReaderConfig(SETTING, JSON.stringify(DEFAULT_SHORTCUTS));
  return readShortcuts();
};

export const isSameBinding = (a: KeyBinding, b: KeyBinding): boolean =>
  a.keyCode === b.keyCode &&
  !a.ctrl === !b.ctrl &&
  !a.alt === !b.alt &&
  !a.shift === !b.shift;

/** Which of the shown actions has these keys. */
export const findAction = (
  shortcuts: Shortcuts,
  binding: KeyBinding
): ShortcutAction | null =>
  SHORTCUTS.find(({ action }) =>
    shortcuts[action].some((other) => isSameBinding(other, binding))
  )?.action ?? null;

const isMac = () =>
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);

/** Shift, Ctrl, Alt, the system keys, and text that is being composed. */
const NOT_ALONE = [16, 17, 18, 91, 92, 93, 224, 225, 229];

export type KeyPress = Pick<
  KeyboardEvent,
  "keyCode" | "ctrlKey" | "altKey" | "shiftKey" | "metaKey"
>;

/** Null for a key that can't be a shortcut. Command counts as Ctrl on Macs. */
export const toBinding = (
  event: KeyPress,
  onMac = isMac()
): KeyBinding | null => {
  if (!event.keyCode || NOT_ALONE.includes(event.keyCode)) return null;
  if (event.metaKey && !onMac) return null;
  return clean({
    keyCode: event.keyCode,
    ctrl: event.ctrlKey || event.metaKey,
    alt: event.altKey,
    shift: event.shiftKey,
  });
};

const KEY_NAMES: Record<number, string> = {
  8: "Backspace",
  9: "Tab",
  13: "Enter",
  19: "Pause",
  20: "CapsLock",
  27: "Esc",
  32: "Space",
  33: "PageUp",
  34: "PageDown",
  35: "End",
  36: "Home",
  37: "←",
  38: "↑",
  39: "→",
  40: "↓",
  45: "Insert",
  46: "Delete",
  106: "Num *",
  107: "Num +",
  109: "Num -",
  110: "Num .",
  111: "Num /",
  144: "NumLock",
  145: "ScrollLock",
  186: ";",
  187: "=",
  188: ",",
  189: "-",
  190: ".",
  191: "/",
  192: "`",
  219: "[",
  220: "\\",
  221: "]",
  222: "'",
};

const nameKey = (code: number): string => {
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  const isDigitOrLetter =
    (code >= 48 && code <= 57) || (code >= 65 && code <= 90);
  if (isDigitOrLetter) return String.fromCharCode(code);
  if (code >= 96 && code <= 105) return `Num ${code - 96}`;
  if (code >= 112 && code <= 135) return `F${code - 111}`;
  return `Key${code}`;
};

/** "Ctrl + Shift + B" */
export const describeBinding = (binding: KeyBinding): string =>
  [
    binding.ctrl && "Ctrl",
    binding.alt && "Alt",
    binding.shift && "Shift",
    nameKey(binding.keyCode),
  ]
    .filter(Boolean)
    .join(" + ");
