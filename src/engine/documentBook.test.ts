import { describe, expect, it } from "vitest";
import { decodeText, guessLanguage, textToHTML } from "./documentBook";

describe("textToHTML", () => {
  it("joins wrapped lines into paragraphs and finds chapter headings", () => {
    const text = [
      "Frankenstein",
      "",
      "Letter 1",
      "",
      "You will rejoice to hear that no disaster",
      "has accompanied the commencement.",
      "",
      "Letter 2",
      "",
      "How slowly the time passes here.",
      "",
      "Chapter 1",
      "",
      "I am by birth a Genevese.",
    ].join("\r\n");
    expect(textToHTML(text)).toBe(
      [
        "<p>Frankenstein</p>",
        "<h2>Letter 1</h2>",
        "<p>You will rejoice to hear that no disaster has accompanied the commencement.</p>",
        "<h2>Letter 2</h2>",
        "<p>How slowly the time passes here.</p>",
        "<h2>Chapter 1</h2>",
        "<p>I am by birth a Genevese.</p>",
      ].join("\n")
    );
  });

  it("keeps a heading's title line with it", () => {
    const html = textToHTML(
      "CHAPTER I.\nThe Beginning\n\nText.\n\nCHAPTER II.\nThe End\n\nMore."
    );
    expect(html).toContain("<h2>CHAPTER I. — The Beginning</h2>");
    expect(html).toContain("<h2>CHAPTER II. — The End</h2>");
  });

  it("takes each line as a paragraph when there are no blank lines", () => {
    const html = textToHTML(
      "第一章 开始\n他走了。\n她来了。\n第二章 结束\n完。"
    );
    expect(html).toBe(
      "<h2>第一章 开始</h2>\n<p>他走了。</p>\n<p>她来了。</p>\n<h2>第二章 结束</h2>\n<p>完。</p>"
    );
  });

  it("joins Chinese lines without spaces", () => {
    expect(textToHTML("一二三\n四五六\n\n七\n\n八\n\n九")).toContain(
      "<p>一二三四五六</p>"
    );
  });

  it("does not take a lone heading-like line for chapters", () => {
    expect(textToHTML("Part one of the plan\n\nWe went home.")).not.toContain(
      "<h2>"
    );
  });

  it("escapes markup in the text", () => {
    expect(textToHTML('<script>alert("x")</script>')).toBe(
      "<p>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;</p>"
    );
  });
});

describe("decodeText", () => {
  it("reads UTF-8, byte-order marks and UTF-16", async () => {
    const utf8 = new TextEncoder().encode("héllo");
    expect(await decodeText(utf8)).toBe("héllo");
    expect(await decodeText(new Uint8Array([0xef, 0xbb, 0xbf, ...utf8]))).toBe(
      "héllo"
    );
    expect(
      await decodeText(new Uint8Array([0xff, 0xfe, 0x68, 0x00, 0x69, 0x00]))
    ).toBe("hi");
  });

  it("uses the stored charset, else a guess, for other encodings", async () => {
    // "中文小说" in GBK
    const gbk = new Uint8Array([
      0xd6, 0xd0, 0xce, 0xc4, 0xd0, 0xa1, 0xcb, 0xb5,
    ]);
    expect(await decodeText(gbk, "gbk")).toBe("中文小说");
    // "café" in Windows-1252
    expect(await decodeText(new Uint8Array([0x63, 0x61, 0x66, 0xe9]))).toBe(
      "café"
    );
  });
});

describe("guessLanguage", () => {
  it("names scripts that matter for voices and direction", () => {
    expect(guessLanguage("这是一本中文小说。")).toBe("zh");
    expect(guessLanguage("これは日本語の本です。")).toBe("ja");
    expect(guessLanguage("هذا كتاب عربي")).toBe("ar");
    expect(guessLanguage("این یک کتاب فارسی است که چاپ شد")).toBe("fa");
    expect(guessLanguage("Это русская книга")).toBe("ru");
    expect(guessLanguage("An English book")).toBe("");
  });
});
