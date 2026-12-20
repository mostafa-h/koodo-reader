// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { speechRate, speechText, ssmlSegments } from "./speech";
import { pageTextDocument } from "../pdfBook";

const SSML = (body: string) =>
  `<speak xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en">${body}</speak>`;

describe("ssmlSegments", () => {
  it("splits a block at its marks", () => {
    const segments = ssmlSegments(
      SSML(
        `<mark name="0"/>Call me Ishmael. <mark name="1"/>Some years ago,\n   never mind how long. `
      )
    );
    expect(segments).toEqual([
      { mark: "0", text: "Call me Ishmael." },
      { mark: "1", text: "Some years ago, never mind how long." },
    ]);
  });

  it("keeps text inside emphasis and language tags, and reads breaks as spaces", () => {
    const segments = ssmlSegments(
      SSML(
        `<mark name="0"/>It was <emphasis>very</emphasis> cold<break/>outside, <lang xml:lang="fr">mon ami</lang>.`
      )
    );
    expect(segments).toEqual([
      { mark: "0", text: "It was very cold outside, mon ami." },
    ]);
  });

  it("keeps text before the first mark without a mark, and drops empty parts", () => {
    const segments = ssmlSegments(
      SSML(
        `Chapter 1 <mark name="0"/> <mark name="1"/>— <mark name="2"/>Loomings.`
      )
    );
    expect(segments).toEqual([
      { mark: null, text: "Chapter 1" },
      { mark: "2", text: "Loomings." },
    ]);
  });

  it("gives nothing for empty or broken input", () => {
    expect(ssmlSegments(undefined)).toEqual([]);
    expect(ssmlSegments("")).toEqual([]);
    expect(ssmlSegments("<speak><mark name='0'>")).toEqual([]);
  });
});

describe("speech settings", () => {
  it("collapses white space", () => {
    expect(speechText("  a \n\t b  ")).toBe("a b");
  });

  it("reads the stored speed, or 1", () => {
    expect(speechRate("1.5")).toBe(1.5);
    expect(speechRate("")).toBe(1);
    expect(speechRate(null)).toBe(1);
    expect(speechRate("abc")).toBe(1);
    expect(speechRate("-2")).toBe(1);
    expect(speechRate("9")).toBe(4);
  });
});

describe("pageTextDocument", () => {
  it("joins a PDF page's text in order, with spaces at line ends", () => {
    const doc = pageTextDocument([
      { str: "Trace-based", hasEOL: true },
      { str: "Just-in-Time ", hasEOL: false },
      { str: "Type Specialization", hasEOL: true },
      { str: "", hasEOL: true },
      {} as any,
      { str: "for Dynamic Languages", hasEOL: false },
    ]);
    expect(doc.body.textContent).toBe(
      "Trace-based Just-in-Time Type Specialization  for Dynamic Languages"
    );
    expect(doc.querySelectorAll("p")).toHaveLength(1);
  });
});
