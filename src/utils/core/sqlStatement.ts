/**
 * SQLite statements and row conversions for the library databases (books,
 * notes, bookmarks, plugins, words). Used to read and write backup files.
 * Open replacement for Koodo's closed `SqlStatement`.
 */
type Table = "notes" | "bookmarks" | "books" | "plugins" | "words";
type PerTable<T> = Record<string, T>;

/** Every entry is also available as "temp-<table>" (used during restore). */
const withTemp = <T>(map: Partial<Record<Table, T>>): PerTable<T> => {
  const out: PerTable<T> = { ...map } as PerTable<T>;
  for (const key of Object.keys(map)) out[`temp-${key}`] = (map as any)[key];
  return out;
};
const forAll = <T>(make: (table: Table) => T, tables: Table[] = ["notes", "bookmarks", "books", "plugins", "words"]) =>
  withTemp(Object.fromEntries(tables.map((t) => [t, make(t)])) as Record<Table, T>);
const placeholders = (keys: string[]) => keys.map(() => "?").join(",");

const COLUMNS: Record<Table, string[]> = {
  notes: ["key", "bookKey", "chapter", "chapterIndex", "text", "cfi", "range", "notes", "date", "percentage", "color", "tag", "type"],
  bookmarks: ["key", "bookKey", "cfi", "label", "percentage", "chapter"],
  books: ["key", "name", "author", "description", "md5", "cover", "format", "publisher", "size", "page", "path", "charset", "published", "modified", "identifier", "language", "subject", "rights", "isbn", "layout"],
  plugins: ["key", "type", "displayName", "icon", "version", "config", "autoValue", "langList", "voiceList", "scriptSHA256", "script"],
  words: ["key", "bookKey", "date", "word", "sentence", "chapter"],
};

const CREATE: Record<Table, string> = {
  notes: `CREATE TABLE IF NOT EXISTS "notes" ("key" text PRIMARY KEY, "bookKey" text, "date" object, "chapter" text, "chapterIndex" integer, "text" text, "cfi" text, "range" text, "notes" text, "percentage" text, "color" integer, "tag" array, "type" text DEFAULT 'text')`,
  bookmarks: `CREATE TABLE IF NOT EXISTS "bookmarks" ("key" text PRIMARY KEY, "bookKey" text, "cfi" text, "label" text, "percentage" text, "chapter" text);`,
  books: `CREATE TABLE IF NOT EXISTS "books" ("key" text PRIMARY KEY, "name" text, "author" text, "description" text, "md5" text, "cover" text, "format" text, "publisher" text, "size" integer, "page" integer, "path" text, "charset" text, "published" text, "modified" text, "identifier" text, "language" text, "subject" text, "rights" text, "isbn" text, "layout" text);`,
  plugins: `CREATE TABLE IF NOT EXISTS "plugins" ("key" text PRIMARY KEY, "type" text, "displayName" text, "icon" text, "version" text, "config" object, "autoValue" string, "langList" text, "voiceList" text, "scriptSHA256" text, "script" text);`,
  words: `CREATE TABLE IF NOT EXISTS "words" ("key" text PRIMARY KEY, "bookKey" text, "date" object, "word" text, "sentence" text, "chapter" text);`,
};

/** Columns added in later versions (for upgrading old databases). */
const MIGRATIONS: Partial<Record<Table, string[]>> = {
  notes: [`ALTER TABLE notes ADD COLUMN "type" text DEFAULT 'text'`],
  books: ["published", "modified", "identifier", "language", "subject", "rights", "isbn", "layout"].map(
    (c) => `ALTER TABLE books ADD COLUMN "${c}" text`
  ),
  words: [`ALTER TABLE words ADD COLUMN "sentence" text`],
};

/** Book fields that are optional text and stored as "" when missing. */
const OPTIONAL_BOOK_FIELDS = ["published", "modified", "identifier", "language", "subject", "rights", "isbn", "layout"];
const NOTE_TYPES = ["text", "markdown", "html"];
const noteType = (type: any) => (NOTE_TYPES.includes(type) ? type : "text");

const BY_BOOK_TABLES: Table[] = ["notes", "bookmarks", "words", "books"];

export const sqlStatement = {
  createTableStatement: withTemp(CREATE),
  migrateStatement: withTemp(MIGRATIONS),
  getAllStatement: forAll((t) => `SELECT * FROM ${t}`),
  getPagedStatement: forAll((t) => `SELECT * FROM ${t} LIMIT ? OFFSET ?`),
  getCountStatement: forAll((t) => `SELECT COUNT(*) as count FROM ${t}`),
  saveStatement: forAll(
    (t) => `INSERT OR REPLACE INTO ${t} (${COLUMNS[t].join(", ")}) VALUES (${COLUMNS[t].map((c) => "@" + c).join(", ")})`
  ),
  deleteAllStatement: forAll((t) => `DELETE FROM ${t}`),
  updateStatement: forAll(
    (t) =>
      `UPDATE ${t} SET ${COLUMNS[t].filter((c) => c !== "key").map((c) => `${c} = @${c}`).join(", ")} WHERE key = @key`
  ),
  deleteStatement: forAll((t) => `DELETE FROM ${t} WHERE key = ?`),
  dropStatement: forAll((t) => `DROP TABLE IF EXISTS ${t}`),
  getStatement: forAll((t) => `SELECT * FROM ${t} WHERE key = ?`),
  getByBookKeyStatement: forAll(
    (t) => (t === "books" ? "SELECT * FROM books WHERE key = ?" : `SELECT * FROM ${t} WHERE bookKey = ?`),
    BY_BOOK_TABLES
  ),
  getByBookKeysStatement: forAll(
    (t) => (keys: string[]) =>
      t === "books"
        ? `SELECT * FROM books WHERE key IN (${placeholders(keys)})`
        : `SELECT * FROM ${t} WHERE bookKey IN (${placeholders(keys)})`,
    BY_BOOK_TABLES
  ),
  getKeysStatement: forAll((t) => `SELECT key FROM ${t}`),
  getWithSortAndPageStatement: forAll(
    (t) => (sort: string, order: string, limit: number, offset: number) =>
      `SELECT * FROM ${t} ORDER BY ${sort} ${order} LIMIT ${limit} OFFSET ${offset}`
  ),
  getByKeysStatement: forAll((t) => (keys: string[]) => `SELECT * FROM ${t} WHERE key IN (${placeholders(keys)})`),
  deleteByBookKeyStatement: forAll((t) => `DELETE FROM ${t} WHERE bookKey = ?`, ["notes", "bookmarks", "words"]),
};

/** App object → SQLite row (objects and arrays become JSON text). */
export const jsonToSqlite = withTemp<(item: any) => any>({
  notes: (item) => ({ ...item, date: JSON.stringify(item.date), tag: JSON.stringify(item.tag), type: noteType(item.type) }),
  bookmarks: (item) => item,
  books: (item) => {
    const row = { ...item, page: item.page || 0 };
    for (const field of OPTIONAL_BOOK_FIELDS) row[field] = typeof row[field] === "string" ? row[field] : "";
    return row;
  },
  plugins: (item) => ({
    ...item,
    autoValue: item.autoValue || null,
    langList: item.langList ? JSON.stringify(item.langList) : null,
    voiceList: item.voiceList ? JSON.stringify(item.voiceList) : null,
    config: JSON.stringify(item.config),
  }),
  words: (item) => ({ ...item, date: JSON.stringify(item.date), sentence: item.sentence ?? "" }),
});

/** SQLite row → app object. */
export const sqliteToJson = withTemp<(row: any) => any>({
  notes: (row) => ({ ...row, date: JSON.parse(row.date), tag: JSON.parse(row.tag), type: noteType(row.type) }),
  bookmarks: (row) => row,
  books: (row) => {
    if (!row) return row;
    const item = { ...row };
    for (const field of OPTIONAL_BOOK_FIELDS) item[field] = item[field] ?? "";
    return item;
  },
  plugins: (row) => {
    const item = { ...row };
    if (!row.autoValue) delete item.autoValue;
    if (row.langList) item.langList = JSON.parse(row.langList);
    else delete item.langList;
    if (row.voiceList) item.voiceList = JSON.parse(row.voiceList);
    else delete item.voiceList;
    item.config = JSON.parse(row.config);
    return item;
  },
  words: (row) => ({ ...row, date: JSON.parse(row.date), sentence: row.sentence ?? "" }),
});

export const SqlStatement = { sqlStatement, jsonToSqlite, sqliteToJson };
export default SqlStatement;
