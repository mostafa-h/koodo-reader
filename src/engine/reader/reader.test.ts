import { describe, expect, it } from "vitest";
import { nextRecord, startLocation } from "./position";
import { bookCSS, layoutAttributes, loadSettings } from "./settings";

describe("open reader positions", () => {
  it("opens at its own spot", () => {
    const record = {
      percentage: "0.4",
      open: { cfi: "epubcfi(/6/4!/4)", fraction: 0.4 },
    };
    expect(startLocation(record)).toEqual({
      kind: "cfi",
      cfi: "epubcfi(/6/4!/4)",
    });
  });

  it("follows the old reader when it moved on", () => {
    const record = {
      percentage: "0.7",
      open: { cfi: "epubcfi(/6/4!/4)", fraction: 0.4 },
    };
    expect(startLocation(record)).toEqual({ kind: "fraction", fraction: 0.7 });
  });

  it("uses the shared percentage, then the chapter, then the start", () => {
    expect(startLocation({ percentage: "0.25" })).toEqual({
      kind: "fraction",
      fraction: 0.25,
    });
    expect(startLocation({ chapterDocIndex: "3" })).toEqual({
      kind: "section",
      index: 3,
    });
    expect(startLocation({})).toEqual({ kind: "start" });
    expect(startLocation(undefined)).toEqual({ kind: "start" });
  });

  it("keeps the old reader's fields when saving", () => {
    const old = {
      text: "Call me",
      count: "2",
      chapterDocIndex: "1",
      percentage: "0.1",
    };
    const next = nextRecord(
      old,
      {
        cfi: "epubcfi(/6/8!/4/2)",
        fraction: 0.3,
        tocItem: { label: " Chapter 2 " },
      },
      5
    );
    expect(next).toEqual({
      text: "Call me",
      count: "2",
      chapterDocIndex: "1",
      percentage: "0.3",
      chapterTitle: "Chapter 2",
      open: { cfi: "epubcfi(/6/8!/4/2)", fraction: 0.3, updatedAt: 5 },
    });
    expect(old.percentage).toBe("0.1");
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
