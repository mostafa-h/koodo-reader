// @vitest-environment jsdom
/**
 * Checks the open note and word sync against Koodo's closed
 * originals: given the same settings and the same server answers, both must
 * send the same requests and store the same data. The only intended
 * difference is the app name written to the services.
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

import * as closed from "../../assets/lib/kookit-extra-browser.min";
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

/** Runs the closed and the open version from the same start; returns both. */
const runBoth = async (
  seed: Record<string, string>,
  closedRun: () => Promise<any>,
  openRun: () => Promise<any>
) => {
  const run = async (fn: () => Promise<any>) => {
    localStorage.clear();
    for (const key in seed) localStorage.setItem(key, seed[key]);
    fetchCalls.length = 0;
    axiosCalls.length = 0;
    const result = await fn();
    return {
      result,
      fetch: JSON.parse(JSON.stringify(fetchCalls)),
      axios: JSON.parse(JSON.stringify(axiosCalls)),
      state: snapshot(),
    };
  };
  // The open versions write "ebuck readeer" where Koodo wrote its own name.
  const renamed = JSON.parse(
    JSON.stringify(await run(closedRun))
      .replace(/Koodo Reader/g, "ebuck readeer")
      .replace(/koodo-reader/g, "ebuck-readeer")
  );
  return { closed: renamed, open: await run(openRun) };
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

describe("note sync matches the closed NoteSyncManager", () => {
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
    const closedFs = fakeFs();
    const openFs = fakeFs();
    const seed = { readerConfig: allOn, thirdpartyToken: thirdparty };
    const both = await runBoth(
      seed,
      () =>
        new closed.NoteSyncManager(database, ConfigService, closedFs, path).syncNote(
          note,
          "book-1"
        ),
      () =>
        syncNote(note as any, "book-1", {
          getBook: database.getRecord,
          fs: openFs as any,
          path,
        })
    );
    // Promise.allSettled vs Promise.all can order the services differently.
    const sort = (calls: any[]) =>
      [...calls].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    expect(sort(both.open.fetch)).toEqual(sort(both.closed.fetch));
    expect(both.open.state).toEqual(both.closed.state);
    expect(openFs.files).toEqual(closedFs.files);
    return both;
  };

  it("creates the book's page, doc or notebook when it doesn't exist", async () => {
    const both = await compare((url, init) => {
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
    expect(both.open.fetch.length).toBeGreaterThan(10);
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

describe("word sync matches the closed WordSyncManager", () => {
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
    const words = new closed.WordSyncManager(ConfigService);
    const both = await runBoth(
      seed,
      async () => {
        await words.syncWordToEudic("tome", "A heavy tome.");
        await words.syncWordToAnki("tome", "A heavy tome.", "Book", "Ch 1", "big book");
        await words.syncWordToMaiMemo("tome");
      },
      async () => {
        await syncWordToEudic("tome", "A heavy tome.");
        await syncWordToAnki("tome", "A heavy tome.", "Book", "Ch 1", "big book");
        await syncWordToMaiMemo("tome");
      }
    );
    // Browsers drop a User-Agent header, so the closed one's is ignored.
    for (const call of both.closed.axios) delete call.headers?.["User-Agent"];
    expect(both.open.axios).toEqual(both.closed.axios);
    expect(both.open.state).toEqual(both.closed.state);
    expect(both.open.axios.length).toBeGreaterThan(6);
  });
});
