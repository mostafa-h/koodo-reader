/** Library tables as SQLite files. Each file holds one table. */
import { SqlStatement } from "../core";

export type TableName = "books" | "notes" | "bookmarks" | "words" | "plugins";
export const TABLES: TableName[] = [
  "books",
  "notes",
  "bookmarks",
  "words",
  "plugins",
];

const { sqlStatement, jsonToSqlite, sqliteToJson } = SqlStatement;

let engine: Promise<any> | null = null;

/** Starts sql.js, which index.html loads, once. */
const getEngine = () => {
  engine ??= (window as any)
    .initSqlJs({ locateFile: (file: string) => `./lib/sqljs-wasm/${file}` })
    .catch((error: unknown) => {
      engine = null;
      throw error;
    });
  return engine!;
};

/** One open table file. close() it, or its memory is never given back. */
export class TableFile {
  private constructor(
    private db: any,
    private table: TableName
  ) {}

  static async create(table: TableName) {
    const SQL = await getEngine();
    const file = new TableFile(new SQL.Database(), table);
    file.db.run(sqlStatement.createTableStatement[table]);
    return file;
  }

  /** Throws when the data isn't a database with this table in it. */
  static async open(data: ArrayBuffer, table: TableName) {
    // What a write that was cut off leaves behind: there is nothing in it.
    if (!data.byteLength) return TableFile.create(table);
    const SQL = await getEngine();
    const file = new TableFile(new SQL.Database(new Uint8Array(data)), table);
    try {
      if (!file.columns().length) throw new Error(`No table ${table} in file`);
    } catch (error) {
      file.close();
      throw error;
    }
    return file;
  }

  private columns(): string[] {
    const [info] = this.db.exec(`PRAGMA table_info(${this.table})`);
    return info ? info.values.map((row: any[]) => String(row[1])) : [];
  }

  /** Runs a query and gives its rows as objects. */
  private rows(sql: string, values?: any[]): any[] {
    const statement = this.db.prepare(sql);
    try {
      if (values) statement.bind(values);
      const rows: any[] = [];
      while (statement.step()) rows.push(statement.getAsObject());
      return rows;
    } finally {
      statement.free();
    }
  }

  records(): any[] {
    return this.rows(sqlStatement.getAllStatement[this.table]).map(
      sqliteToJson[this.table]
    );
  }

  get isEmpty() {
    return !this.rows(sqlStatement.getCountStatement[this.table])[0].count;
  }

  /** Files from older versions lack the newest columns. */
  private addMissingColumns() {
    const known = this.columns();
    for (const sql of sqlStatement.migrateStatement[this.table] || []) {
      const name = /ADD COLUMN "(\w+)"/.exec(sql)?.[1];
      if (name && !known.includes(name)) this.db.run(sql);
    }
  }

  /** Runs a statement for each record, with its fields as @name. */
  private write(sql: string, records: any[]) {
    if (!records.length) return;
    this.addMissingColumns();
    const columns = this.columns();
    this.db.run("BEGIN");
    const statement = this.db.prepare(sql);
    try {
      for (const record of records) {
        const row = jsonToSqlite[this.table](record);
        const values: Record<string, any> = {};
        for (const name of columns) {
          const value = row[name] ?? null;
          values["@" + name] =
            value !== null && typeof value === "object"
              ? JSON.stringify(value)
              : value;
        }
        statement.run(values);
      }
    } finally {
      statement.free();
    }
    this.db.run("COMMIT");
  }

  add(records: any[]) {
    this.write(sqlStatement.saveStatement[this.table], records);
  }

  /** Changes a record where it stands; false when it isn't there. */
  replace(record: any): boolean {
    const [old] = this.rows(sqlStatement.getStatement[this.table], [
      record.key,
    ]);
    if (!old) return false;
    // Covers are files next to the database. One that is in here all the same
    // may be the only copy.
    const next =
      this.table === "books" ? { ...record, cover: old.cover || "" } : record;
    this.write(sqlStatement.updateStatement[this.table], [next]);
    return true;
  }

  remove(keys: string[]) {
    for (const key of keys)
      this.db.run(sqlStatement.deleteStatement[this.table], [key]);
  }

  toBuffer(): ArrayBuffer {
    return this.db.export().slice().buffer;
  }

  close() {
    this.db.close();
  }
}

/** The records of a table file, which is left as it is. */
export const readTableFile = async (data: ArrayBuffer, table: TableName) => {
  const file = await TableFile.open(data, table);
  try {
    return file.records();
  } finally {
    file.close();
  }
};

/** A new file with these records. */
export const makeTableFile = async (records: any[], table: TableName) => {
  const file = await TableFile.create(table);
  try {
    file.add(records);
    return file.toBuffer();
  } finally {
    file.close();
  }
};
