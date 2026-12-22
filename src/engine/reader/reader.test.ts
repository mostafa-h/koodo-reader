import { describe, expect, it } from "vitest";
import {
  legacySignature,
  nextRecord,
  noteCFI,
  notePosition,
  startLocation,
} from "./position";
import {
  contrast,
  readCustomThemes,
  newThemeName,
  CUSTOM_THEMES_KEY,
  THEME_ID_KEY,
  toHex,
} from "./customTheme";
import { bookCSS, cssFamily, layoutAttributes, loadSettings } from "./settings";

describe("open reader positions", () => {
  const legacy = { chapterDocIndex: "1", text: "Call me Ishmael.", count: "4" };
  const own = (record: any) => ({
    ...record,
    open: {
      cfi: "epubcfi(/6/4!/4)",
      fraction: 0.4,
      updatedAt: 1,
      sig: legacySignature(record),
    },
  });

  it("opens at its own spot while the old fields are unchanged", () => {
    expect(startLocation(own(legacy))).toEqual({
      kind: "cfi",
      cfi: "epubcfi(/6/4!/4)",
    });
  });

  it("converts the old fields when another reader changed them", () => {
    const record = { ...own(legacy), text: "It was a dark night.", count: "9" };
    expect(startLocation(record)).toEqual({
      kind: "legacy",
      index: 1,
      text: "It was a dark night.",
      count: "9",
      page: "",
    });
  });

  it("reads records from the first preview by percentage", () => {
    const old = { open: { cfi: "epubcfi(/6/4!/4)", fraction: 0.4 } };
    expect(startLocation({ ...old, percentage: "0.41" })).toMatchObject({
      kind: "cfi",
    });
    expect(
      startLocation({ ...old, ...legacy, percentage: "0.7" })
    ).toMatchObject({ kind: "legacy", index: 1 });
  });

  it("falls back to a full CFI, the percentage, then the start", () => {
    expect(startLocation({ cfi: "epubcfi(/6/2!/4/2:3)" })).toEqual({
      kind: "cfi",
      cfi: "epubcfi(/6/2!/4/2:3)",
    });
    expect(startLocation({ percentage: "0.25" })).toEqual({
      kind: "fraction",
      fraction: 0.25,
    });
    expect(startLocation({})).toEqual({ kind: "start" });
    expect(startLocation(undefined)).toEqual({ kind: "start" });
  });

  it("writes the old reader's fields and signs them", () => {
    const old = { ...legacy, percentage: "0.1", cfi: "x", xpath: "/body" };
    const next = nextRecord(
      old,
      {
        cfi: "epubcfi(/6/8!/4/2)",
        fraction: 0.3,
        tocItem: { label: " Chapter 2 ", href: "ch2.xhtml#c2" },
      },
      { chapterDocIndex: 3, text: "Chapter 2 text", count: 7 },
      5000
    );
    expect(next).toEqual({
      chapterDocIndex: "3",
      text: "Chapter 2 text",
      count: "7",
      page: "",
      percentage: "0.3",
      chapterTitle: "Chapter 2",
      chapterHref: "ch2.xhtml#c2",
      timestamp: 5,
      open: {
        cfi: "epubcfi(/6/8!/4/2)",
        fraction: 0.3,
        updatedAt: 5000,
        sig: "3|7|Chapter 2 text|",
      },
    });
    expect(startLocation(next)).toEqual({
      kind: "cfi",
      cfi: "epubcfi(/6/8!/4/2)",
    });
    expect(old.percentage).toBe("0.1");
  });

  it("stores a note's position for both readers", () => {
    const position = notePosition(
      {
        chapterDocIndex: 2,
        text: "Some text",
        count: 5,
        chapterTitle: "II",
        chapterHref: "c2.xhtml",
        percentage: 0.2,
      },
      "epubcfi(/6/6!/4/10,/1:0,/1:9)"
    );
    expect(position).toMatchObject({
      chapterDocIndex: "2",
      text: "Some text",
      count: "5",
    });
    // Opening the note from the notes list goes to the highlight.
    expect(startLocation(position)).toEqual({
      kind: "cfi",
      cfi: "epubcfi(/6/6!/4/10,/1:0,/1:9)",
    });
    expect(noteCFI({ cfi: JSON.stringify(position) })).toBe(
      "epubcfi(/6/6!/4/10,/1:0,/1:9)"
    );
    expect(noteCFI({ cfi: '{"text":"old"}' })).toBeNull();
    expect(noteCFI({ cfi: "not json" })).toBeNull();
  });
});

describe("open reader settings", () => {
  const stored: Record<string, string> = {
    fontSize: "20",
    lineHeight: "1.75",
    fontFamily: "Built-in font",
    readerMode: "double",
    backgroundColor: "rgba(44,47,49,1)",
  };
  const settings = loadSettings((key) => stored[key]);

  it("reads the old reader's stored values", () => {
    expect(settings).toMatchObject({
      fontSize: 20,
      lineHeight: 1.75,
      fontFamily: "",
      readerMode: "double",
      backgroundColor: "rgba(44,47,49,1)",
      textColor: "rgba(43,39,34,1)",
    });
  });

  it("turns settings into page CSS and layout", () => {
    const css = bookCSS({ ...settings, fontFamily: "Noto Serif" });
    expect(css).toContain("font-size: 20px");
    expect(css).toContain("line-height: 1.75");
    expect(css).toContain('font-family: "Noto Serif" !important');
    expect(layoutAttributes(settings)).toMatchObject({
      flow: "paginated",
      maxColumnCount: 2,
    });
    expect(layoutAttributes({ ...settings, readerMode: "scroll" }).flow).toBe(
      "scrolled"
    );
  });
});

describe("book page scripts", () => {
  it("adds a Content-Security-Policy to book pages", async () => {
    const { addContentSecurityPolicy } = await import("../openBook");
    const page = addContentSecurityPolicy(
      '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title></head><body/></html>'
    );
    expect(page).toMatch(
      /<head><meta http-equiv="Content-Security-Policy" content="script-src 'none';[^"]*"\/><title>/
    );
    expect(addContentSecurityPolicy("<html><body>x</body></html>")).toContain(
      "<html><head><meta http-equiv"
    );
    expect(addContentSecurityPolicy("<p>x</p>").startsWith("<meta")).toBe(true);
  });
});

describe("cssFamily", () => {
  it("keeps plain names, quotes others and passes font lists", () => {
    expect(cssFamily("Lora")).toBe("Lora");
    expect(cssFamily("Noto Serif")).toBe('"Noto Serif"');
    expect(cssFamily('"Arial Bold", "Arial-BoldMT", "Arial"')).toBe(
      '"Arial Bold", "Arial-BoldMT", "Arial"'
    );
    expect(cssFamily("x; } body { color: red")).toBe('"x  body  color: red"');
  });
});

describe("custom theme", () => {
  const stored: Record<string, string> = {
    [THEME_ID_KEY]: "custom",
    [CUSTOM_THEMES_KEY]: JSON.stringify({
      background: "#102030",
      text: "#f0f0f0",
      heading: "",
      link: "#88ccff",
    }),
    backgroundColor: "rgba(16,32,48,1)",
    textColor: "rgba(240,240,240,1)",
  };
  it("colours the page while it is in use", () => {
    const css = bookCSS(loadSettings((key) => stored[key]));
    expect(css).toContain("a:any-link { color: #88ccff !important; }");
    expect(css).toMatch(/h6 { color: #f0f0f0 !important/);
  });
  it("steps back when the page colours were changed elsewhere", () => {
    const other = { ...stored, backgroundColor: "rgba(44,47,49,1)" };
    expect(loadSettings((key) => other[key]).customTheme).toBe(null);
  });
  it("ignores broken data and measures contrast", () => {
    const broken = { ...stored, [CUSTOM_THEMES_KEY]: '{"text":"red;}"}' };
    expect(loadSettings((key) => broken[key]).customTheme).toBe(null);
    expect(toHex("rgba(251,248,242,1)")).toBe("#fbf8f2");
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21);
  });
  it("keeps several themes and finds the one in use", () => {
    const theme = (id: string, text: string) => ({
      id,
      name: `My theme ${id}`,
      background: "#102030",
      text,
    });
    const list = [theme("1", "#ffffff"), { id: "x" }, theme("3", "#f0f0f0")];
    const many: Record<string, string> = {
      ...stored,
      [THEME_ID_KEY]: "3",
      [CUSTOM_THEMES_KEY]: JSON.stringify(list),
    };
    const themes = readCustomThemes((key) => many[key]);
    expect(themes.map((c) => c.id)).toEqual(["1", "3"]);
    expect(loadSettings((key) => many[key]).customTheme?.id).toBe("3");
    expect(newThemeName("My theme", themes)).toBe("My theme 2");
  });
});
