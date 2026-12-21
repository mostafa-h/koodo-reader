// @vitest-environment jsdom
/** Reading an imported book's details, and the PDF password prompt. */
import { describe, expect, it, vi } from "vitest";
import { readImportRecord, UnsupportedFormatError } from "./importRecord";
import { readBookMetadata } from "./metadata";
import { PdfPasswordError } from "./pdf";

/** A pdf.js stand-in whose only document opens with "secret". */
const fakePdfJs = {
  PasswordResponses: { NEED_PASSWORD: 1, INCORRECT_PASSWORD: 2 },
  getDocument: ({ password }: { password?: string }) => ({
    promise:
      password === "secret"
        ? Promise.resolve({
            numPages: 0,
            getMetadata: async () => ({ info: { Title: "Locked" } }),
            destroy: async () => {},
          })
        : Promise.reject(
            Object.assign(new Error("password"), {
              name: "PasswordException",
              code: password ? 2 : 1,
            })
          ),
  }),
};

const params = (overrides: Record<string, unknown>) => ({
  fileTitle: "file",
  extension: "epub",
  md5: "abc",
  size: 3,
  path: "file.epub",
  data: new ArrayBuffer(3),
  ...overrides,
});

describe("readImportRecord", () => {
  it("refuses formats the engine does not read", async () => {
    await expect(
      readImportRecord(params({ extension: "umd" }))
    ).rejects.toBeInstanceOf(UnsupportedFormatError);
  });

  it("reports a broken file instead of hiding it", async () => {
    // Three bytes are not an EPUB.
    await expect(readImportRecord(params({}))).rejects.toThrow();
  });
});

describe("PDF passwords", () => {
  it("asks until the password is right and remembers it", async () => {
    const askPassword = vi
      .fn()
      .mockResolvedValueOnce("wrong")
      .mockResolvedValueOnce("secret");
    const meta = await readBookMetadata(new ArrayBuffer(8), "pdf", "file", {
      askPassword,
      pdfjs: fakePdfJs,
    });
    expect(askPassword.mock.calls).toEqual([[false], [true]]);
    expect(meta.name).toBe("Locked");
    expect(meta.description).toBe("\nprotected PDF: #secret#");
  });

  it("stops when the user gives no password", async () => {
    await expect(
      readBookMetadata(new ArrayBuffer(8), "pdf", "file", {
        askPassword: async () => "",
        pdfjs: fakePdfJs,
      })
    ).rejects.toBeInstanceOf(PdfPasswordError);
  });
});
