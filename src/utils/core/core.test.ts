// @vitest-environment jsdom
/**
 * Checks the open replacements against Koodo's closed originals: same
 * inputs must give the same stored data and results.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as closed from "../../assets/lib/kookit-extra-browser.min";
import * as open from "./index";

const snapshot = () => {
  const out: Record<string, string | null> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)!;
    out[key] = localStorage.getItem(key);
  }
  return out;
};
/** syncRecord holds Date.now() values; compare without the times. */
const normalize = (state: Record<string, string | null>) => {
  const copy = { ...state };
  if (copy.syncRecord) {
    const records = JSON.parse(copy.syncRecord);
    for (const k in records) records[k].time = 0;
    copy.syncRecord = JSON.stringify(records);
  }
  return copy;
};
/** Runs the same steps on both implementations from the same start. */
const same = (steps: (cs: any) => any, seed: Record<string, string> = {}) => {
  const run = (cs: any) => {
    vi.setSystemTime(new Date(2026, 11, 19, 12, 0, 0));
    localStorage.clear();
    for (const k in seed) localStorage.setItem(k, seed[k]);
    const result = steps(cs);
    return { result, state: normalize(snapshot()) };
  };
  const a = run(closed.ConfigService);
  const b = run(open.ConfigService);
  expect(b.result).toEqual(a.result);
  expect(b.state).toEqual(a.state);
};

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => vi.useRealTimers());

describe("ConfigService", () => {
  it("reader config, lists, objects and maps", () => {
    same((cs) => {
      cs.setReaderConfig("fontSize", "18");
      cs.setReaderConfig("isBold", "yes", false);
      cs.setListConfig("a", "recentBooks");
      cs.setListConfig("b", "recentBooks");
      cs.setListConfig("a", "recentBooks");
      cs.deleteListConfig("b", "recentBooks");
      cs.setObjectConfig("k1", { percentage: "0.5" }, "recordLocation");
      cs.setObjectConfig("k2", 3, "readingTime", false);
      cs.deleteObjectConfig("k1", "recordLocation");
      cs.setMapConfig("Shelf", "k1", "shelfList");
      cs.setMapConfig("Shelf", "k2", "shelfList");
      cs.setMapConfig("Other", "k2", "shelfList");
      cs.deleteFromMapConfig("Shelf", "k1", "shelfList");
      cs.setOneMapConfig("2024-01-01", ["k2-60"], "readingStats");
      cs.deleteFromAllMapConfig("k2", "shelfList");
      cs.setMapConfig("Gone", "k3", "shelfList");
      cs.deleteMapConfig("Gone", "shelfList");
      return [
        cs.getReaderConfig("fontSize"),
        cs.getAllListConfig("recentBooks"),
        cs.getAllListConfig("missing"),
        cs.getObjectConfig("k2", "readingTime", 0),
        cs.getObjectConfig("nope", "readingTime", "fallback"),
        cs.getMapConfig("Shelf", "shelfList"),
        cs.getFromAllMapConfig("k2", "shelfList"),
        cs.getSyncRecord({ type: "config", catergory: "listConfig", name: "general", key: "recentBooks" }).operation,
      ];
    });
  });
  it("per-book reader settings", () => {
    same(
      (cs) => {
        (window as any).currentBookKey = "book1";
        cs.setReaderConfig("fontSize", "22");
        cs.setReaderConfig("readerFont", "x");
        const inside = [cs.getReaderConfig("fontSize"), cs.getReaderConfig("readerFont")];
        (window as any).currentBookKey = "";
        return [...inside, cs.getReaderConfig("fontSize")];
      },
      { seperateStyleBooks: JSON.stringify(["book1"]), readerConfig: JSON.stringify({ fontSize: "16" }) }
    );
  });
});

describe("CollectionUtil", () => {
  it("create, add, move, dissolve", () => {
    same(
      (cs) => {
        const Util = cs === closed.ConfigService ? closed.CollectionUtil : open.CollectionUtil;
        const util: any = new Util(cs);
        const a = util.createCollection("Series A", ["b1", "b2"]);
        const b = util.createCollection("Series B", ["b3"]);
        const dup = util.createCollection(" Series A ");
        const moved = util.addBooksToCollection(b.key, ["b2", b.key]);
        util.updateCollection(a.key, "Renamed");
        cs.setListConfig(b.key, "favoriteBooks");
        const out = [
          dup,
          moved,
          util.getCollectionByBook("b2")?.name,
          util.isCollectionFavorite(util.getCollection(b.key)),
          util.getCollectionReadingStatus(util.getCollection(b.key)),
          util.getCollectionPercentage(util.getCollection(b.key)),
          util.getRecentBookKey("b3") === b.key,
          util.removeBooksFromAllCollections(["b1"]),
          util.getCollectionAsBook(util.getCollection(a.key)).format,
          util.isCollectionNameExists("Renamed"),
        ];
        util.dissolveCollection(b.key);
        return [...out, util.getCollectionKeys().length, util.isCollection(b.key)];
      },
      { recordLocation: JSON.stringify({ b2: { percentage: "1" }, b3: { percentage: "0.5" } }) }
    );
  });
});

describe("HighlightUtil", () => {
  it("values and styles", () => {
    const a: any = new closed.HighlightUtil(closed.ConfigService);
    const b: any = new open.HighlightUtil(open.ConfigService);
    for (const v of [0, 3, 5, 7, 9, "underline-#FF0000", "wavy-#00AA00", "strikethrough-#123456", "background-#abc"]) {
      expect(b.getHighlightValue(v)).toEqual(a.getHighlightValue(v));
      for (const overlay of [false, true])
        for (const vertical of [false, true])
          expect(b.buildHighlightStyleForType(v, overlay, vertical)).toBe(
            a.buildHighlightStyleForType(v, overlay, vertical)
          );
    }
    for (const t of ["background", "underline", "strikethrough", "wavy", "x"])
      expect(b.buildHighlightPreviewStyle(t, "#111")).toEqual(a.buildHighlightPreviewStyle(t, "#111"));
    expect(b.getNoteHighlightValue()).toEqual(a.getNoteHighlightValue());
    expect(b.getTtsHighlightValue()).toEqual(a.getTtsHighlightValue());
    expect(b.getSearchHighlightValue()).toEqual(a.getSearchHighlightValue());
    expect(b.buildTtsHighlightStyle(true)).toBe(a.buildTtsHighlightStyle(true));
  });
});

describe("ReadingTimeUtil", () => {
  it("stats queries match", () => {
    const seed = {
      readingStats: JSON.stringify({
        "2026-12-10": ["1700000000000-120", "abc-def-30"],
        "2026-12-11": ["1700000000000-600"],
        "2026-11-02": ["abc-def-3600"],
      }),
      readingTime: JSON.stringify({ "1700000000000": 720 }),
    };
    same((cs) => {
      const Util: any = cs === closed.ConfigService ? closed.ReadingTimeUtil : open.ReadingTimeUtil;
      const util = new Util(cs, { registerUnloadHandler: () => () => {} });
      const today = new Date(2026, 11, 19);
      return [
        util.getTotalSeconds("1700000000000"),
        util.getDayStats("2026-12-10"),
        util.getAllBookKeys().sort(),
        util.getBookTotals(),
        util.getDailyTotals("abc-def"),
        util.getRangeStats("2026-12-08", "2026-12-12"),
        ["7d", "30d", "3m", "6m", "1y"].map((p) => util.getDateRange(p, today)),
        util.getLongestStreak(undefined, new Date(2026, 11, 11)),
        util.getChartPoints("2026-01-01", "2026-12-19", undefined, { lang: "en" }),
        util.getChartPoints("2026-09-01", "2026-12-19"),
        Util.formatDuration(59),
        Util.formatDuration(3725),
        Util.getWeekdayLabels("en", "short"),
        Util.formatMonthYearLabel(new Date(2026, 0, 1), "fr"),
      ];
    }, seed);
  });
});

describe("CommonTool and SqlStatement", () => {
  it("helpers match", async () => {
    const a: any = closed.CommonTool;
    const b: any = open.CommonTool;
    for (const ext of ["epub", "jpg", "azw", "docx", "djv", "nope"]) expect(b.getMimeType(ext)).toBe(a.getMimeType(ext));
    for (const mime of ["application/pdf", "image/png", "text/rtf", "x/y"]) expect(b.getExtension(mime)).toBe(a.getExtension(mime));
    expect(b.databaseList).toEqual(a.databaseList);
    expect([...new Set(b.configList)]).toEqual([...new Set(a.configList)]);
    const bytes = new TextEncoder().encode("héllo wörld ".repeat(30));
    expect(new Uint8Array(b.jsDigestSHA256(bytes))).toEqual(new Uint8Array(a.jsDigestSHA256(bytes)));
    expect(await b.generateSHA256Hash("abc")).toBe(await a.generateSHA256Hash("abc"));
    expect(b.arrayBufferToBase64(bytes.buffer)).toBe(a.arrayBufferToBase64(bytes.buffer));
    const enc = a.simpleEncrypt("secret token", "key");
    expect(b.simpleEncrypt("secret token", "key")).toBe(enc);
    expect(b.simpleDecrypt(enc, "key")).toBe("secret token");
    for (const p of ["anthropic", "qwen", "openai", "ollama", "custom", "x"])
      expect(b.getDisableThinkingParams(p)).toEqual(a.getDisableThinkingParams(p));

    const sa: any = closed.SqlStatement;
    const sb: any = open.SqlStatement;
    const squash = (s: any) => (typeof s === "string" ? s.replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")").trim() : s);
    for (const group of Object.keys(sa.sqlStatement)) {
      expect(Object.keys(sb.sqlStatement[group]).sort()).toEqual(Object.keys(sa.sqlStatement[group]).sort());
      for (const t of Object.keys(sa.sqlStatement[group])) {
        const x = sa.sqlStatement[group][t];
        const y = sb.sqlStatement[group][t];
        if (typeof x === "function") {
          const args = x.length === 1 ? [["a", "b"]] : ["key", "ASC", 10, 0];
          expect(squash(y(...args))).toBe(squash(x(...args)));
        }
        else expect(Array.isArray(x) ? y.map(squash) : squash(y)).toEqual(Array.isArray(x) ? x.map(squash) : squash(x));
      }
    }
    const note = { key: "n", bookKey: "b", date: { year: 2026 }, tag: ["x"], type: "weird" };
    expect(sb.jsonToSqlite.notes(note)).toEqual(sa.jsonToSqlite.notes(note));
    expect(sb.sqliteToJson.notes(sa.jsonToSqlite.notes(note))).toEqual(sa.sqliteToJson.notes(sa.jsonToSqlite.notes(note)));
    const book = { key: "b", name: "N", page: undefined, isbn: 5 };
    expect(sb.jsonToSqlite.books(book)).toEqual(sa.jsonToSqlite.books(book));
    expect(sb.sqliteToJson.books({ key: "b", isbn: null })).toEqual(sa.sqliteToJson.books({ key: "b", isbn: null }));
    const plugin = { key: "p", config: { a: 1 }, langList: ["en"] };
    expect(sb.jsonToSqlite.plugins(plugin)).toEqual(sa.jsonToSqlite.plugins(plugin));
    expect(sb.sqliteToJson.plugins(sa.jsonToSqlite.plugins(plugin))).toEqual(sa.sqliteToJson.plugins(sa.jsonToSqlite.plugins(plugin)));
    const word = { key: "w", date: { y: 1 } };
    expect(sb.jsonToSqlite.words(word)).toEqual(sa.jsonToSqlite.words(word));
  });
});

describe("AppConfig", () => {
  it("has the same reader data as KookitConfig", () => {
    const original: any = (closed as any).KookitConfig;
    for (const [key, value] of Object.entries(open.AppConfig)) {
      expect(value, key).toEqual(original[key]);
    }
    // Koodo's own server and sign-in settings are left out on purpose.
    for (const key of ["CloudConfig", "ThirdpartyConfig", "LoginAuthRequest", "CloudMode"]) {
      expect(key in open.AppConfig).toBe(false);
    }
  });
});
