// @vitest-environment jsdom
/**
 * Checks the open note and word sync. The snapshots were recorded from
 * Koodo's closed originals before they were removed: given the same settings
 * and server answers, the same requests must be sent and the same data
 * stored. The only intended difference is the app name.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const axiosCalls: any[] = [];
let axiosAnswer: (method: string, url: string, body?: any) => any = () => ({});
vi.mock("axios", () => {
  const call = (method: string) => async (url: string, a?: any, b?: any) => {
    const body = method === "get" ? undefined : a;
    const config = method === "get" ? a : b;
    axiosCalls.push({ method, url, body, headers: config?.headers });
    return { data: axiosAnswer(method, url, body) };
  };
  const axios = { get: call("get"), post: call("post") };
  return { default: axios, ...axios };
});

import { ConfigService } from "../core";
import { syncNote } from "./noteSync";
import { syncWordToAnki, syncWordToEudic, syncWordToMaiMemo } from "./wordSync";

type Answer = (url: string, init: any) => { status?: number; body?: any };
const fetchCalls: any[] = [];
const installFetch = (answer: Answer) => {
  fetchCalls.length = 0;
  vi.stubGlobal("fetch", async (url: string, init: any = {}) => {
    fetchCalls.push({
      url,
      method: init.method,
      headers: init.headers,
      body: init.body ? JSON.parse(init.body) : undefined,
    });
    const { status = 200, body = {} } = answer(url, init);
    return new Response(JSON.stringify(body), { status });
  });
};

const snapshot = () => {
  const out: Record<string, any> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)!;
    if (key === "syncRecord") continue; // holds Date.now() values
    out[key] = localStorage.getItem(key);
  }
  return out;
};

/** Runs from a known start; returns what was requested and stored. */
const record = async (seed: Record<string, string>, fn: () => Promise<any>) => {
  localStorage.clear();
  for (const key in seed) localStorage.setItem(key, seed[key]);
  fetchCalls.length = 0;
  axiosCalls.length = 0;
  await fn();
  return JSON.parse(
    JSON.stringify({ fetch: fetchCalls, axios: axiosCalls, state: snapshot() })
  );
};

const note = {
  key: "note-1",
  bookKey: "book-1",
  chapter: "Chapter 2",
  text: "A highlighted sentence.",
  notes: "My thought",
  date: { year: 2026, month: 3, day: 7 },
};
const book = { key: "book-1", name: "Nice Book: Part/1", author: "Ann Author" };
const database = { getRecord: async () => book, getAllRecords: async () => [book] };

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.setSystemTime(new Date(2026, 2, 7, 12, 0, 0));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("note sync matches the closed original", () => {
  const thirdparty = JSON.stringify({
    notionSyncConfig: { token: "n-token", databaseId: "db-1" },
    yuqueSyncConfig: { token: "y-token", namespace: "me/notes" },
    readwiseSyncConfig: { accessToken: "r-token" },
    imaSyncConfig: { clientId: "ima-id", apiKey: "ima-key", folderId: "f1" },
    siyuanSyncConfig: { serverUrl: "http://127.0.0.1:6806", token: "s-token" },
    markdownSyncConfig: { folder: "/notes" },
  });
  const allOn = JSON.stringify({
    isEnableNotionSync: "yes",
    isEnableYuqueSync: "yes",
    isEnableReadwiseSync: "yes",
    isEnableImaSync: "yes",
    isEnableSiYuanSync: "yes",
    isEnableMarkdownSync: "yes",
  });

  const fakeFs = () => {
    const files: Record<string, string> = {};
    return {
      files,
      existsSync: (path: string) => path in files,
      writeFileSync: (path: string, data: string) => (files[path] = data),
      appendFileSync: (path: string, data: string) => (files[path] = (files[path] || "") + data),
    };
  };
  const path = { join: (...parts: string[]) => parts.join("/") };

  const compare = async (answer: Answer) => {
    installFetch(answer);
    const fs = fakeFs();
    const seed = { readerConfig: allOn, thirdpartyToken: thirdparty };
    const run = await record(seed, () =>
      syncNote(note as any, "book-1", {
        getBook: database.getRecord,
        fs: fs as any,
        path,
      })
    );
    // The services run side by side, so their order isn't fixed.
    run.fetch.sort((a: any, b: any) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
    expect({ fetch: run.fetch, state: run.state, files: fs.files }).toMatchSnapshot();
    return run;
  };

  it("creates the book's page, doc or notebook when it doesn't exist", async () => {
    const run = await compare((url, init) => {
      if (url.includes("notion.com/v1/databases")) return { body: { results: [] } };
      if (url.endsWith("notion.com/v1/pages")) return { body: { id: "page-1" } };
      if (url.includes("yuque.com") && init.method === "GET") return { status: 404 };
      if (url.endsWith("/docs") && init.method === "POST")
        return { body: { data: { id: 9, slug: "s", body: "# Nice\n\n" } } };
      if (url.includes("ima.qq.com") && url.endsWith("search_note"))
        return { body: { code: 0, data: { search_note_infos: [] } } };
      if (url.includes("ima.qq.com")) return { body: { code: 0, data: { note_id: "n1" } } };
      if (url.endsWith("lsNotebooks")) return { body: { code: 0, data: { notebooks: [] } } };
      if (url.endsWith("createNotebook"))
        return { body: { code: 0, data: { notebook: { id: "nb1" } } } };
      if (url.endsWith("query/sql")) return { body: { code: 0, data: [] } };
      if (url.endsWith("createDocWithMd")) return { body: { code: 0, data: "doc1" } };
      if (url.includes("127.0.0.1:6806")) return { body: { code: 0, data: null } };
      return { body: {} };
    });
    expect(run.fetch.length).toBeGreaterThan(10);
  });

  it("adds to the existing page, doc or notebook", async () => {
    await compare((url, init) => {
      if (url.includes("notion.com/v1/databases")) return { body: { results: [{ id: "p" }] } };
      if (url.includes("yuque.com") && init.method === "GET")
        return { body: { data: { id: 5, slug: "s", body: "old" } } };
      if (url.endsWith("search_note"))
        return {
          body: {
            code: 0,
            data: { search_note_infos: [{ note_book_info: { title: "Nice Book", note_id: "x" } }] },
          },
        };
      if (url.includes("ima.qq.com")) return { body: { code: 0 } };
      if (url.endsWith("lsNotebooks"))
        return { body: { code: 0, data: {
            notebooks: [
              { name: "Koodo Reader", id: "nb" },
              { name: "ebuck readeer", id: "nb" },
            ],
          } } };
      if (url.endsWith("query/sql")) return { body: { code: 0, data: [{ id: "d" }] } };
      if (url.includes("127.0.0.1:6806")) return { body: { code: 0 } };
      return { body: {} };
    });
  });

  it("uses the database inside a Notion page given instead of a database", async () => {
    await compare((url, init) => {
      if (url.includes("databases/db-1"))
        return {
          status: 400,
          body: { code: "validation_error", message: "db-1 is a page, not a database" },
        };
      if (url.includes("blocks/db-1/children") && init.method === "GET")
        return { body: { results: [{ type: "child_database", id: "db-2" }] } };
      if (url.includes("databases/db-2")) return { body: { results: [{ id: "p" }] } };
      return { body: {} };
    });
  });
});

describe("word sync matches the closed original", () => {
  const seed = {
    readerConfig: JSON.stringify({
      isEnableEudicSync: "yes",
      isEnableAnkiSync: "yes",
      isEnableMaiMemoSync: "yes",
    }),
    thirdpartyToken: JSON.stringify({
      eudicSyncConfig: { accessToken: "e", language: "en", categoryName: "Books" },
      ankiSyncConfig: { deckName: "Words", apiKey: "k" },
      maimemoSyncConfig: { accessToken: "m", notepadName: " Reading " },
    }),
  };

  it("sends the same requests on first use and saves the same ids", async () => {
    axiosAnswer = (method, url) => {
      if (url.includes("studylist/category")) return { data: [{ name: "Books", id: "c7" }] };
      if (url.includes("modelNames") || (method === "post" && url.includes("8765")))
        return { result: [] };
      if (method === "get" && url.endsWith("/notepads")) return { data: { notepads: [] } };
      if (method === "post" && url.endsWith("/notepads"))
        return { data: { notepad: { id: "np1" } } };
      if (method === "get" && url.includes("/notepads/"))
        return { data: { notepad: { content: "apple\n" } } };
      return {};
    };
    const run = await record(seed, async () => {
      await syncWordToEudic("tome", "A heavy tome.");
      await syncWordToAnki("tome", "A heavy tome.", "Book", "Ch 1", "big book");
      await syncWordToMaiMemo("tome");
    });
    expect({ axios: run.axios, state: run.state }).toMatchSnapshot();
    expect(run.axios.length).toBeGreaterThan(6);
  });
});
