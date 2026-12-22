// @vitest-environment jsdom
/**
 * Checks the open replacements for Koodo's closed library. The snapshots were
 * recorded from the closed originals before they were removed: same inputs
 * must give the same stored data and results. Don't update them to make a
 * test pass, or existing libraries may stop working.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as open from "./index";

const lib: any = open;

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
/** Plain data only, so snapshots don't depend on class or undefined fields. */
const plain = (value: any) => JSON.parse(JSON.stringify(value ?? null));
/** Runs the steps from a known start; result and stored data must match. */
const same = (steps: (cs: any) => any, seed: Record<string, string> = {}) => {
  vi.setSystemTime(Date.UTC(2026, 11, 19, 12));
  localStorage.clear();
  for (const k in seed) localStorage.setItem(k, seed[k]);
  const result = steps(lib.ConfigService);
  expect(plain({ result, state: normalize(snapshot()) })).toMatchSnapshot();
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
        const Util = lib.CollectionUtil;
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
    const util = new lib.HighlightUtil(lib.ConfigService);
    const out: Record<string, any> = {};
    for (const v of [0, 3, 5, 7, 9, "underline-#FF0000", "wavy-#00AA00", "strikethrough-#123456", "background-#abc"]) {
      out[v] = [
        util.getHighlightValue(v),
        ...[false, true].flatMap((overlay) =>
          [false, true].map((vertical) => util.buildHighlightStyleForType(v, overlay, vertical))
        ),
      ];
    }
    for (const t of ["background", "underline", "strikethrough", "wavy", "x"])
      out["preview " + t] = util.buildHighlightPreviewStyle(t, "#111");
    out.note = util.getNoteHighlightValue();
    out.tts = [util.getTtsHighlightValue(), util.buildTtsHighlightStyle(true)];
    out.search = util.getSearchHighlightValue();
    expect(plain(out)).toMatchSnapshot();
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
      const Util: any = lib.ReadingTimeUtil;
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
    const tool = lib.CommonTool;
    const bytes = new TextEncoder().encode("héllo wörld ".repeat(30));
    const encrypted = tool.simpleEncrypt("secret token", "key");
    expect(tool.simpleDecrypt(encrypted, "key")).toBe("secret token");
    expect(
      plain({
        mime: ["epub", "jpg", "azw", "docx", "djv", "nope"].map((ext) => tool.getMimeType(ext)),
        extension: ["application/pdf", "image/png", "text/rtf", "x/y"].map((mime) => tool.getExtension(mime)),
        databases: tool.databaseList,
        configs: [...new Set(tool.configList)],
        digest: [...new Uint8Array(tool.jsDigestSHA256(bytes))].join(),
        hash: await tool.generateSHA256Hash("abc"),
        base64: tool.arrayBufferToBase64(bytes.buffer),
        encrypted,
        thinking: ["anthropic", "qwen", "openai", "ollama", "custom", "x"].map((p) => tool.getDisableThinkingParams(p)),
      })
    ).toMatchSnapshot();
  });

  it("database statements and records match", () => {
    const { sqlStatement, jsonToSqlite, sqliteToJson } = lib.SqlStatement;
    const squash = (s: any): any =>
      Array.isArray(s)
        ? s.map(squash)
        : typeof s === "string"
          ? s.replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")").trim()
          : s;
    const statements: Record<string, any> = {};
    for (const group of Object.keys(sqlStatement))
      for (const table of Object.keys(sqlStatement[group])) {
        const x = sqlStatement[group][table];
        const args = x.length === 1 ? [["a", "b"]] : ["key", "ASC", 10, 0];
        statements[`${group}.${table}`] = squash(typeof x === "function" ? x(...args) : x);
      }
    expect(plain(statements)).toMatchSnapshot();

    const note = jsonToSqlite.notes({ key: "n", bookKey: "b", date: { year: 2026 }, tag: ["x"], type: "weird" });
    const plugin = jsonToSqlite.plugins({ key: "p", config: { a: 1 }, langList: ["en"] });
    expect(
      plain([
        note,
        sqliteToJson.notes(note),
        jsonToSqlite.books({ key: "b", name: "N", page: undefined, isbn: 5 }),
        sqliteToJson.books({ key: "b", isbn: null }),
        plugin,
        sqliteToJson.plugins(plugin),
        jsonToSqlite.words({ key: "w", date: { y: 1 } }),
      ])
    ).toMatchSnapshot();
  });
});

describe("AppConfig", () => {
  it("has Koodo's reader data, without its server and sign-in settings", () => {
    expect(plain(open.AppConfig)).toMatchSnapshot();
    for (const key of ["CloudConfig", "ThirdpartyConfig", "LoginAuthRequest", "CloudMode"]) {
      expect(key in open.AppConfig).toBe(false);
    }
  });
});
