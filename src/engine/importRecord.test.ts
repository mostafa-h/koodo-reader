// @vitest-environment jsdom
/** Which engine reads an imported book, and the PDF password prompt. */
import { describe, expect, it, vi } from "vitest";
import { readImportRecord } from "./importRecord";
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

const oldEngineBook = { key: "old", name: "From the old engine" } as any;

const params = (overrides: Record<string, unknown>) => ({
  fileTitle: "file",
  extension: "epub",
  md5: "abc",
  size: 3,
  path: "file.epub",
  data: new ArrayBuffer(3),
  useOpenEngine: true,
  readWithOldEngine: vi.fn(async () => oldEngineBook),
  ...overrides,
});

describe("readImportRecord", () => {
  it("uses the old engine for formats the open one does not read", async () => {
    const p = params({ extension: "txt" });
    await expect(readImportRecord(p)).resolves.toEqual({
      book: oldEngineBook,
      engine: "old",
    });
  });

  it("uses the old engine when the user chose it", async () => {
    const p = params({ useOpenEngine: false });
    expect((await readImportRecord(p)).engine).toBe("old");
    expect(p.readWithOldEngine).toHaveBeenCalledOnce();
  });

  it("falls back to the old engine when the open one fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    // Three bytes are not an EPUB.
    const p = params({});
    expect((await readImportRecord(p)).engine).toBe("old");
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
