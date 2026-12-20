/**
 * Sends each new highlight or note to the note apps the user switched on:
 * Notion, Yuque, Readwise, IMA, SiYuan and a Markdown folder (desktop only).
 *
 * Open replacement for Koodo's closed NoteSyncManager. Each service is
 * switched on with `isEnable<Name>Sync` and keeps its settings in
 * `thirdpartyToken.<name>SyncConfig`, exactly as before. The names written
 * to the services (the "Koodo Reader" SiYuan notebook, Readwise's
 * source_type) are kept too, so new notes land next to the old ones.
 * Failures are logged and never interrupt reading.
 */
import CryptoJS from "crypto-js";
import { ConfigService } from "../core";

/** The parts of a note this module reads. */
export interface SyncNote {
  key?: string;
  bookKey?: string;
  chapter?: string;
  text?: string;
  notes?: string;
  date: { year: number; month: number; day: number };
}

type ServiceSync = (note: SyncNote, bookName: string, author: string) => Promise<boolean>;

interface FileSystem {
  existsSync(path: string): boolean;
  writeFileSync(path: string, data: string, encoding: string): void;
  appendFileSync(path: string, data: string, encoding: string): void;
}
interface PathModule {
  join(...parts: string[]): string;
}

const NOTION_VERSION = "2022-06-28";
const YUQUE_API = "https://www.yuque.com/api/v2";
const READWISE_API = "https://readwise.io/api/v2";
const IMA_API = "https://ima.qq.com/openapi/note/v1";
const SIYUAN_NOTEBOOK = "Koodo Reader";

// ---- shared helpers ----

export const formatNoteDate = (date: SyncNote["date"]) =>
  `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;

const hasComment = (note: SyncNote) => !!note.notes && note.notes.length > 0;

/** The Markdown block added for one note (Yuque, SiYuan and Markdown files). */
export const formatNoteMarkdown = (note: SyncNote, leadingNewline = true) => {
  let text = leadingNewline ? "\n---\n\n" : "---\n\n";
  if (note.chapter) text += `### ${note.chapter}\n\n`;
  text += `> ${note.text || ""}\n\n`;
  if (hasComment(note)) text += `📝 ${note.notes}\n\n`;
  text += `*Added on ${formatNoteDate(note.date)}*\n\n`;
  return text;
};

/** Replaces characters that aren't allowed in file names. */
export const sanitizeFileName = (name: string) => name.replace(/[\\/:*?"<>|]/g, "_").trim();

const readConfig = (name: string): Record<string, any> | null => {
  try {
    const config = ConfigService.getObjectConfig(name, "thirdpartyToken", {});
    if (!config || Object.keys(config).length === 0) {
      console.error(`[NoteSync] ${name} is empty or not set`);
      return null;
    }
    return config;
  } catch (error) {
    console.error(`[NoteSync] Failed to read ${name}:`, error);
    return null;
  }
};

const isEnabled = (flag: string) => ConfigService.getReaderConfig(flag) === "yes";

const fail = async (service: string, what: string, response: Response): Promise<never> => {
  const body = await response.json().catch(() => null);
  console.error(`[${service}] ${what}: HTTP ${response.status} ${response.statusText}`, JSON.stringify(body));
  throw new Error(`${service} ${what}: ${response.status} ${response.statusText}`);
};

const sha256Hex = async (text: string) => {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }
  return CryptoJS.SHA256(text).toString();
};

// ---- Notion: one database page per book, a block group per note ----

const notionHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/json",
  "Notion-Version": NOTION_VERSION,
});

/** When the user gave a page id, uses the first database inside that page. */
const notionResolveDatabaseId = async (token: string, pageId: string) => {
  const response = await fetch(`https://api.notion.com/v1/blocks/${pageId}/children`, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}`, "Notion-Version": NOTION_VERSION },
  });
  if (!response.ok) await fail("Notion", "resolve database", response);
  const data = await response.json();
  const database = (data.results || []).find((block: any) => block.type === "child_database");
  if (!database) {
    throw new Error(`No child database found in page ${pageId}. Please provide a Database ID directly.`);
  }
  return database.id as string;
};

const notionFindOrCreatePage = async (
  token: string,
  databaseId: string,
  bookName: string
): Promise<string> => {
  const query = await fetch(`https://api.notion.com/v1/databases/${databaseId}/query`, {
    method: "POST",
    headers: notionHeaders(token),
    body: JSON.stringify({ filter: { property: "title", title: { equals: bookName } } }),
  });
  if (!query.ok) {
    const body = await query.clone().json().catch(() => ({}));
    if (
      query.status === 400 &&
      body?.code === "validation_error" &&
      typeof body?.message === "string" &&
      body.message.includes("is a page, not a database")
    ) {
      const childId = await notionResolveDatabaseId(token, databaseId);
      return notionFindOrCreatePage(token, childId, bookName);
    }
    await fail("Notion", "database query", query);
  }
  const found = await query.json();
  if (found.results && found.results.length > 0) return found.results[0].id;

  const created = await fetch("https://api.notion.com/v1/pages", {
    method: "POST",
    headers: notionHeaders(token),
    body: JSON.stringify({
      parent: { database_id: databaseId },
      properties: { title: { title: [{ text: { content: bookName } }] } },
    }),
  });
  if (!created.ok) await fail("Notion", "create page", created);
  return (await created.json()).id;
};

const notionAppendBlocks = async (token: string, pageId: string, note: SyncNote) => {
  const text = (content: string) => [{ type: "text", text: { content } }];
  const children: any[] = [{ object: "block", type: "divider", divider: {} }];
  if (note.chapter) {
    children.push({ object: "block", type: "heading_3", heading_3: { rich_text: text(note.chapter) } });
  }
  children.push({ object: "block", type: "quote", quote: { rich_text: text(note.text || "") } });
  if (hasComment(note)) {
    children.push({ object: "block", type: "paragraph", paragraph: { rich_text: text(`📝 ${note.notes}`) } });
  }
  children.push({
    object: "block",
    type: "paragraph",
    paragraph: {
      rich_text: [
        {
          type: "text",
          text: { content: `Added on ${formatNoteDate(note.date)}` },
          annotations: { italic: true, color: "gray" },
        },
      ],
    },
  });
  const response = await fetch(`https://api.notion.com/v1/blocks/${pageId}/children`, {
    method: "PATCH",
    headers: notionHeaders(token),
    body: JSON.stringify({ children }),
  });
  if (!response.ok) await fail("Notion", "append blocks", response);
};

const syncToNotion: ServiceSync = async (note, bookName) => {
  const config = readConfig("notionSyncConfig");
  if (!config) return false;
  const pageId = await notionFindOrCreatePage(config.token, config.databaseId, bookName);
  await notionAppendBlocks(config.token, pageId, note);
  return true;
};

// ---- Yuque: one Markdown doc per book in the chosen repo ----

/** A readable, stable doc slug: the title in Latin letters plus part of its hash. */
export const yuqueDocSlug = async (bookName: string) => {
  const title = (bookName || "").trim() || "untitled";
  const readable =
    title
      .toLowerCase()
      .replace(/[^a-z0-9_.-]/g, "-")
      .replace(/[-_.]{2,}/g, "-")
      .replace(/^[-_.]+|[-_.]+$/g, "") || "book";
  const hash = (await sha256Hex(title)).slice(0, 16);
  const maxLength = 190 - hash.length - 1;
  const head = readable.substring(0, maxLength).replace(/^[-_.]+|[-_.]+$/g, "") || "book";
  return `${head}-${hash}`;
};

const syncToYuque: ServiceSync = async (note, bookName) => {
  const config = readConfig("yuqueSyncConfig");
  if (!config) return false;
  const headers = { "X-Auth-Token": config.token, "Content-Type": "application/json" };
  const repo = `${YUQUE_API}/repos/${config.namespace}/docs`;
  const slug = await yuqueDocSlug(bookName);

  let doc: { id: string; body: string } | null = null;
  try {
    const response = await fetch(`${repo}/${slug}`, { method: "GET", headers });
    if (response.ok) {
      const data = (await response.json()).data;
      doc = { id: data.id, body: data.body || "" };
    } else if (response.status !== 404) {
      console.error(`[Yuque] Unexpected error fetching doc "${slug}": HTTP ${response.status}`);
    }
  } catch (error) {
    console.error(`[Yuque] Network error fetching doc "${slug}":`, error);
  }
  if (!doc) {
    const created = await fetch(repo, {
      method: "POST",
      headers,
      body: JSON.stringify({ title: bookName, slug, body: `# ${bookName}\n\n`, format: "markdown" }),
    });
    if (!created.ok) await fail("Yuque", "create doc", created);
    const data = (await created.json()).data;
    doc = { id: data.id, body: data.body || "" };
  }

  const updated = await fetch(`${repo}/${doc.id}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ body: doc.body + formatNoteMarkdown(note), format: "markdown" }),
  });
  if (!updated.ok) await fail("Yuque", "update doc", updated);
  return true;
};

// ---- Readwise: one highlight per note ----

const syncToReadwise: ServiceSync = async (note, bookName, author) => {
  const config = readConfig("readwiseSyncConfig");
  if (!config) return false;
  const highlight: Record<string, any> = {
    text: note.text || "",
    title: bookName,
    author: author || "Unknown",
    source_type: "koodo-reader",
    category: "books",
    highlighted_at: formatNoteDate(note.date),
  };
  if (hasComment(note)) highlight.note = note.notes;
  if (note.chapter) {
    const order = parseInt(note.chapter, 10);
    if (!isNaN(order)) {
      highlight.location_type = "order";
      highlight.location = order;
    }
  }
  const response = await fetch(`${READWISE_API}/highlights/`, {
    method: "POST",
    headers: { Authorization: `Token ${config.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ highlights: [highlight] }),
  });
  if (!response.ok) await fail("Readwise", "add highlight", response);
  return true;
};

// ---- IMA (Tencent): one note per book ----

const imaHeaders = (config: Record<string, any>) => ({
  "Content-Type": "application/json",
  "ima-openapi-clientid": config.clientId,
  "ima-openapi-apikey": config.apiKey,
});

const imaCall = async (config: Record<string, any>, path: string, body: unknown) => {
  try {
    const response = await fetch(`${IMA_API}/${path}`, {
      method: "POST",
      headers: imaHeaders(config),
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      console.error(`[IMA] ${path} failed: HTTP ${response.status} ${response.statusText}`);
      return null;
    }
    const data = await response.json();
    if (data.code !== 0) {
      console.error(`[IMA] ${path} returned error code ${data.code}:`, JSON.stringify(data.msg ?? data));
      return null;
    }
    return data;
  } catch (error) {
    console.error(`[IMA] Network error in ${path}:`, error);
    return null;
  }
};

const formatImaMarkdown = (note: SyncNote) => {
  let text = "\n---\n\n";
  if (note.chapter) text += `### ${note.chapter}\n\n`;
  text += `> ${note.text || ""}\n\n`;
  if (hasComment(note)) text += `**Note:** ${note.notes}\n\n`;
  text += `*${formatNoteDate(note.date)}*\n`;
  return text;
};

const syncToIma: ServiceSync = async (note, bookName) => {
  const config = readConfig("imaSyncConfig");
  if (!config) return false;
  const content = formatImaMarkdown(note);

  const search = await imaCall(config, "search_note", {
    search_type: 0,
    query_info: { title: bookName },
    start: 0,
    end: 20,
  });
  const trimEdges = (title: string) => title.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  const match = (search?.data?.search_note_infos || []).find((item: any) =>
    bookName.includes(trimEdges(item.note_book_info?.title || ""))
  );
  const noteId = match?.note_book_info?.note_id;
  if (noteId) {
    const appended = await imaCall(config, "append_doc", { note_id: noteId, content_format: 1, content });
    return !!appended;
  }
  const body: Record<string, any> = { content_format: 1, content: `# ${bookName}\n\n${content}` };
  if (config.folderId) body.folder_id = config.folderId;
  const created = await imaCall(config, "import_doc", body);
  return !!created?.data?.note_id;
};

// ---- SiYuan: a "Koodo Reader" notebook, one doc per book ----

const siyuanCall = async (serverUrl: string, token: string, path: string, body: unknown) => {
  const response = await fetch(`${serverUrl}/api/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Token ${token}` },
    body: JSON.stringify(body),
  });
  if (!response.ok) await fail("SiYuan", path, response);
  const data = await response.json();
  if (data.code !== 0) throw new Error(`SiYuan ${path} error: ${data.msg}`);
  return data.data;
};

const syncToSiYuan: ServiceSync = async (note, bookName, author) => {
  const config = readConfig("siyuanSyncConfig");
  if (!config) return false;
  const { serverUrl, token } = config;
  if (!serverUrl || !token) {
    console.error("[SiYuan] Sync skipped: serverUrl or token is not set");
    return false;
  }

  const notebooks = (await siyuanCall(serverUrl, token, "notebook/lsNotebooks", {}))?.notebooks ?? [];
  let notebookId = notebooks.find((item: any) => item.name === SIYUAN_NOTEBOOK)?.id;
  if (!notebookId) {
    notebookId = (await siyuanCall(serverUrl, token, "notebook/createNotebook", { name: SIYUAN_NOTEBOOK }))
      .notebook.id;
  }

  const docPath = `/${sanitizeFileName(bookName)}`;
  let docId: string | undefined;
  try {
    const rows = await siyuanCall(serverUrl, token, "query/sql", {
      stmt: `SELECT id FROM blocks WHERE type='d' AND hpath='${docPath.replace(/'/g, "''")}' LIMIT 1`,
    });
    if (rows && rows.length > 0) docId = rows[0].id;
  } catch (error) {
    console.error(`[SiYuan] Looking up doc "${docPath}" failed:`, error);
  }
  if (!docId) {
    docId = await siyuanCall(serverUrl, token, "filetree/createDocWithMd", {
      notebook: notebookId,
      path: docPath,
      markdown: author ? `**Author:** ${author}\n` : "",
    });
  }

  await siyuanCall(serverUrl, token, "block/appendBlock", {
    data: formatNoteMarkdown(note, false),
    dataType: "markdown",
    parentID: docId,
  });
  return true;
};

// ---- Markdown: one .md file per book in a local folder (desktop) ----

const makeMarkdownSync =
  (fs?: FileSystem, path?: PathModule): ServiceSync =>
  async (note, bookName, author) => {
    const config = readConfig("markdownSyncConfig");
    if (!config) return false;
    if (!config.folder) {
      console.error("[Markdown] Sync skipped: folder is not set");
      return false;
    }
    if (!fs || !path) return false;
    const file = path.join(config.folder, `${sanitizeFileName(bookName)}.md`);
    if (!fs.existsSync(file)) {
      fs.writeFileSync(file, `# ${bookName}\n` + (author ? `**Author:** ${author}\n\n` : "\n"), "utf-8");
    }
    fs.appendFileSync(file, formatNoteMarkdown(note), "utf-8");
    return true;
  };

// ---- entry point ----

const getEnabledServices = (fs?: FileSystem, path?: PathModule) => {
  const services: { name: string; sync: ServiceSync }[] = [];
  if (isEnabled("isEnableNotionSync")) services.push({ name: "Notion", sync: syncToNotion });
  if (isEnabled("isEnableYuqueSync")) services.push({ name: "Yuque", sync: syncToYuque });
  if (isEnabled("isEnableReadwiseSync")) services.push({ name: "Readwise", sync: syncToReadwise });
  if (isEnabled("isEnableImaSync")) services.push({ name: "IMA", sync: syncToIma });
  if (isEnabled("isEnableSiYuanSync")) services.push({ name: "SiYuan", sync: syncToSiYuan });
  if (isEnabled("isEnableMarkdownSync")) {
    services.push({ name: "Markdown", sync: makeMarkdownSync(fs, path) });
  }
  return services;
};

/**
 * Sends one note to every enabled service at the same time.
 * `getBook` looks up the book's name and author.
 */
export const syncNote = async (
  note: SyncNote,
  bookKey: string,
  options: {
    getBook: (key: string) => Promise<{ name?: string; author?: string } | null | undefined>;
    fs?: FileSystem;
    path?: PathModule;
  }
): Promise<string[]> => {
  const services = getEnabledServices(options.fs, options.path);
  if (services.length === 0) return [];

  let bookName = "Unknown Book";
  let author = "";
  const key = bookKey || note.bookKey;
  if (key) {
    try {
      const book = await options.getBook(key);
      if (book?.name) bookName = book.name;
      if (book?.author) author = book.author;
    } catch (error) {
      console.error(`[NoteSync] Failed to read book ${key}:`, error);
    }
  }

  const results = await Promise.all(
    services.map(async (service) => {
      try {
        return (await service.sync(note, bookName, author)) ? null : service.name;
      } catch (error) {
        console.error(`[NoteSync] ${service.name} failed for "${bookName}":`, error);
        return service.name;
      }
    })
  );
  const failed = results.filter((name): name is string => !!name);
  if (failed.length > 0) {
    console.error(`[NoteSync] Sync failed for: ${failed.join(", ")} | book: "${bookName}"`);
  }
  return failed;
};
