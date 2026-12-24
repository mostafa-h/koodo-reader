import { beforeEach, describe, expect, it, vi } from "vitest";

const stored = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => stored.set(key, value),
  removeItem: (key: string) => stored.delete(key),
});

import en from "../../assets/locales/en.json";
import { DEFAULT_SHORTCUTS, SHORTCUTS } from "../../constants/shortcuts";
import { ConfigService } from "../core";
import {
  describeBinding,
  findAction,
  readShortcuts,
  resetShortcuts,
  saveShortcuts,
  toBinding,
  type KeyPress,
} from "./shortcuts";

const store = (value: string) =>
  ConfigService.setReaderConfig("shortcutConfig", value);
const read = () => JSON.parse(ConfigService.getReaderConfig("shortcutConfig"));
const press = (keyCode: number, ...held: string[]): KeyPress => ({
  keyCode,
  ctrlKey: held.includes("ctrl"),
  altKey: held.includes("alt"),
  shiftKey: held.includes("shift"),
  metaKey: held.includes("meta"),
});

describe("stored shortcuts", () => {
  beforeEach(() => stored.clear());

  it("are the default ones when there are none or they can't be read", () => {
    expect(readShortcuts()).toEqual(DEFAULT_SHORTCUTS);
    for (const text of ["{", "null", "3", '{"nextPage":"x"}']) {
      store(text);
      expect(readShortcuts()).toEqual(DEFAULT_SHORTCUTS);
    }
  });

  it("can be none for an action", () => {
    store('{"nextPage":[],"prevPage":[{"keyCode":80,"ctrl":false}]}');
    const { nextPage, prevPage, openToc } = readShortcuts();
    expect(nextPage).toEqual([]);
    expect(prevPage).toEqual([{ keyCode: 80 }]);
    expect(openToc).toEqual(DEFAULT_SHORTCUTS.openToc);
  });

  it("leave out what isn't a key", () => {
    store('{"nextPage":[null,{},{"keyCode":"a"},{"keyCode":78}]}');
    expect(readShortcuts().nextPage).toEqual([{ keyCode: 78 }]);
  });

  it("keep the actions that aren't shown, and unknown ones", () => {
    store('{"later":[{"keyCode":1}]}');
    saveShortcuts({ ...readShortcuts(), nextPage: [] });
    expect(read()).toEqual({
      ...DEFAULT_SHORTCUTS,
      nextPage: [],
      later: [{ keyCode: 1 }],
    });
    expect(resetShortcuts()).toEqual(DEFAULT_SHORTCUTS);
    expect(read()).toEqual(DEFAULT_SHORTCUTS);
  });
});

describe("keys", () => {
  it("belong to one of the shown actions at most", () => {
    const all = readShortcuts();
    expect(findAction(all, { keyCode: 39 })).toBe("nextPage");
    expect(findAction(all, { keyCode: 39, ctrl: true })).toBe("nextChapter");
    expect(findAction(all, { keyCode: 39, shift: true })).toBeNull();
    // Tab and F12 belonged to actions that are gone.
    expect(findAction(all, { keyCode: 9 })).toBeNull();
    expect(findAction(all, { keyCode: 123 })).toBeNull();
  });

  it("come from what is pressed", () => {
    expect(toBinding(press(74, "ctrl", "shift"), false)).toEqual({
      keyCode: 74,
      ctrl: true,
      shift: true,
    });
    for (const code of [16, 17, 18, 91, 93, 229, 0])
      expect(toBinding(press(code), false)).toBeNull();
    expect(toBinding(press(70, "meta"), false)).toBeNull();
    expect(toBinding(press(70, "meta"), true)).toEqual({
      keyCode: 70,
      ctrl: true,
    });
  });

  it("have names", () => {
    const name = (keyCode: number, more = {}) =>
      describeBinding({ keyCode, ...more });
    expect(name(88, { ctrl: true, alt: true, shift: true })).toBe(
      "Ctrl + Alt + Shift + X"
    );
    expect([37, 38, 39, 40].map((code) => name(code)).join("")).toBe("←↑→↓");
    expect([53, 101, 112, 122, 32, 27, 33, 34].map((code) => name(code))).toEqual(
      ["5", "Num 5", "F1", "F11", "Space", "Esc", "PageUp", "PageDown"]
    );
    expect(name(7)).toBe("Key7");
  });
});

describe("the list in the settings", () => {
  it("has every action once, and texts for them", () => {
    const actions = SHORTCUTS.map(({ action }) => action);
    expect([...actions, "bossKey", "toggleFishMode"].sort()).toEqual(
      Object.keys(DEFAULT_SHORTCUTS).sort()
    );
    for (const { title, hint } of SHORTCUTS) {
      expect(en).toHaveProperty([title]);
      expect(en).toHaveProperty([hint]);
    }
  });
});
