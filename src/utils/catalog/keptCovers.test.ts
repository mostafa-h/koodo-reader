// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const stored = new Map<string, any>();
let covers: (string | undefined)[] = [];
const downloadPicture = vi.fn(async (url: string) => {
  if (url.includes("bad")) throw new Error("404");
  return `data:image/png;base64,${btoa(url)}`;
});

vi.mock("localforage", () => ({
  default: {
    getItem: async (key: string) => stored.get(key) ?? null,
    setItem: async (key: string, value: any) => void stored.set(key, value),
    removeItem: async (key: string) => void stored.delete(key),
  },
}));
vi.mock("./bookCovers", () => ({
  downloadPicture: (url: string) => downloadPicture(url),
}));
vi.mock("./catalogStore", () => ({
  CATALOG_CHANGE_EVENT: "change",
  listCatalogBooks: () => covers.map((cover) => ({ cover })),
}));

import { loadKeptCover, makeCoverKeeper } from "./keptCovers";

const A = "https://covers.test/a.jpg";
const B = "https://covers.test/b.jpg";
const BAD = "https://covers.test/bad.jpg";

beforeEach(() => {
  stored.clear();
  covers = [];
  downloadPicture.mockClear();
});

describe("copies of covers", () => {
  it("are downloaded once, also for entries that were there before", async () => {
    covers = [A, B, A, undefined, "", "data:image/png;base64,AAAA"];
    await makeCoverKeeper(0).run();
    expect(downloadPicture.mock.calls).toEqual([[A], [B]]);
    expect(await loadKeptCover(A)).toBe(`data:image/png;base64,${btoa(A)}`);
    // Another start of the app.
    await makeCoverKeeper(0).run();
    expect(downloadPicture).toHaveBeenCalledTimes(2);
  });

  it("go on after one that can't be had, and try it again when online", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    covers = [BAD, A];
    const keeper = makeCoverKeeper(0);
    await keeper.run();
    await keeper.run();
    expect(downloadPicture.mock.calls).toEqual([[BAD], [A]]);
    expect(await loadKeptCover(BAD)).toBe("");
    await keeper.retry();
    expect(downloadPicture).toHaveBeenLastCalledWith(BAD);
  });

  it("go with the last entry that uses them", async () => {
    covers = [A, A, B];
    const keeper = makeCoverKeeper(0);
    await keeper.run();
    covers = [A, B];
    await keeper.run();
    expect(stored.size).toBe(2);
    covers = [B];
    await keeper.run();
    expect(await loadKeptCover(A)).toBe("");
    expect(await loadKeptCover(B)).not.toBe("");
  });

  it("include entries added while it is working", async () => {
    covers = [A];
    const keeper = makeCoverKeeper(0);
    downloadPicture.mockImplementationOnce(async () => {
      covers = [A, B];
      keeper.run();
      return "data:image/png;base64,AAAA";
    });
    await keeper.run();
    expect(await loadKeptCover(B)).not.toBe("");
  });

  it("wait while the device is offline", async () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    covers = [A];
    const keeper = makeCoverKeeper(0);
    await keeper.run();
    expect(downloadPicture).not.toHaveBeenCalled();
    online.mockRestore();
    await keeper.retry();
    expect(downloadPicture).toHaveBeenCalledTimes(1);
  });
});
