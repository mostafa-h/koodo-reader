// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_SHORTCUTS } from "../../constants/shortcuts";
import type { Shortcuts } from "../../utils/reader/shortcuts";
import { focusOf, readKey, type Focus, type ReaderKey } from "./shortcutKeys";

const press = (
  keyCode: number,
  key = "",
  more: Partial<ReaderKey> = {}
): ReaderKey => ({
  keyCode,
  key,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  repeat: false,
  ...more,
});
const ctrl = { ctrlKey: true };
const read = (
  event: ReaderKey,
  focus: Focus = "page",
  changes: Partial<Shortcuts> = {}
) => readKey(event, { ...DEFAULT_SHORTCUTS, ...changes }, [focus], false);
const act = (action: string) => ({ kind: "action", action });

describe("keys in the reader", () => {
  it("do their default actions", () => {
    expect(read(press(39))).toEqual(act("nextPage"));
    expect(read(press(37, "", ctrl))).toEqual(act("prevChapter"));
    expect(read(press(70, "f", ctrl))).toEqual(act("searchInBook"));
    expect(read(press(117))).toEqual(act("openLeftPanel"));
    expect(read(press(39, "", { shiftKey: true }))).toBeNull();
    expect(read(press(65, "a"))).toBeNull();
    // Tab and F12 have no meaning any more.
    expect(read(press(9))).toBeNull();
    expect(read(press(123))).toBeNull();
  });

  it("up and down go a few lines only on their own actions", () => {
    expect(read(press(40))).toEqual({ kind: "step", direction: 1 });
    expect(read(press(38))).toEqual({ kind: "step", direction: -1 });
    const swapped = { nextPage: [{ keyCode: 38 }], prevPage: [{ keyCode: 40 }] };
    expect(read(press(38), "page", swapped)).toEqual(act("nextPage"));
    expect(read(press(40), "page", swapped)).toEqual(act("prevPage"));
  });

  it("Escape always closes, whatever Exit reader is set to", () => {
    const escape = press(27, "Escape");
    for (const focus of ["page", "field", "panel"] as Focus[])
      expect(read(escape, focus)).toEqual({
        kind: "escape",
        action: "exitReader",
      });
    expect(read(escape, "page", { exitReader: [{ keyCode: 81 }] })).toEqual({
      kind: "escape",
      action: null,
    });
    expect(read({ ...escape, repeat: true })).toEqual({ kind: "held" });
  });

  it("held down repeat only page turns", () => {
    expect(read(press(39, "", { repeat: true }))).toEqual(act("nextPage"));
    expect(read(press(117, "", { repeat: true }))).toEqual({ kind: "held" });
  });

  it("count as Ctrl with Command on Macs", () => {
    const event = press(70, "f", { metaKey: true });
    expect(readKey(event, DEFAULT_SHORTCUTS, ["page"], true)).toEqual(
      act("searchInBook")
    );
    expect(readKey(event, DEFAULT_SHORTCUTS, ["page"], false)).toBeNull();
  });
});

describe("keys that belong to what has the focus", () => {
  it("fields keep what writes and edits", () => {
    const letter = { nextPage: [{ keyCode: 78 }] };
    expect(read(press(78, "n"), "field", letter)).toBeNull();
    expect(read(press(117), "field")).toBeNull();
    expect(read(press(39, "", ctrl), "field")).toBeNull();
    const paste = { openToc: [{ keyCode: 86, ctrl: true }] };
    expect(read(press(86, "v", ctrl), "field", paste)).toBeNull();
    expect(read(press(70, "f", ctrl), "field")).toEqual(act("searchInBook"));
    const ctrlAlt = { ctrlKey: true, altKey: true };
    expect(read(press(78, "n", ctrlAlt), "field")).toEqual(act("openNoteList"));
    // Polish keyboards write ń with these keys.
    expect(read(press(78, "ń", ctrlAlt), "field")).toBeNull();
    expect(
      read(press(78, "n", { ...ctrlAlt, altGraph: true }), "field")
    ).toBeNull();
  });

  it("buttons, sliders and panels keep theirs", () => {
    expect(read(press(32, " "), "button")).toBeNull();
    expect(read(press(39), "button")).toEqual(act("nextPage"));
    expect(read(press(39), "slider")).toBeNull();
    expect(read(press(40), "panel")).toBeNull();
    expect(read(press(118), "panel")).toEqual(act("openRightPanel"));
  });
});

describe("what has the focus", () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <p id="text"></p><button><span id="inButton"></span></button>
      <div class="open-reader-panel">
        <input id="field"><button id="item"></button><i id="empty"></i>
        <div role="slider" id="slider"></div>
      </div>
      <div contenteditable="true"><b id="editable"></b></div>`;
  });

  it("is found from the element", () => {
    const uses = (id: string) => focusOf(document.getElementById(id));
    expect(uses("text")).toEqual(["page"]);
    expect(focusOf(document)).toEqual(["page"]);
    expect(uses("inButton")).toEqual(["button"]);
    expect(uses("field")).toEqual(["field", "panel"]);
    expect(uses("item")).toEqual(["button", "panel"]);
    expect(uses("empty")).toEqual(["panel"]);
    expect(uses("slider")).toEqual(["slider", "panel"]);
    expect(uses("editable")).toEqual(["field"]);
  });
});
