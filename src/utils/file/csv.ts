/** Tables as CSV text: a header row, commas, and quotes where needed. */

const cell = (value: unknown) => {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** With a byte order mark, so that spreadsheets read it as UTF-8. */
export const writeCsv = (rows: Record<string, unknown>[]): string => {
  const names = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const lines = [names, ...rows.map((row) => names.map((name) => row[name]))];
  return "\ufeff" + lines.map((line) => line.map(cell).join(",")).join("\n");
};

const readCells = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let isQuoted = false;
  const endCell = () => {
    row.push(value);
    value = "";
  };
  const endRow = () => {
    endCell();
    // A line with nothing on it isn't a row.
    if (row.length > 1 || row[0]) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const sign = text[i];
    if (isQuoted) {
      if (sign !== '"') value += sign;
      else if (text[i + 1] === '"') value += text[++i];
      else isQuoted = false;
    } else if (sign === '"' && !value) isQuoted = true;
    else if (sign === ",") endCell();
    else if (sign === "\n") endRow();
    else if (sign !== "\r") value += sign;
  }
  endRow();
  return rows;
};

/** The rows as objects, named by the header. */
export const readCsv = (text: string): Record<string, string>[] => {
  const [header = [], ...rows] = readCells(text.replace(/^\ufeff/, ""));
  const names = header.map((name) => name.trim());
  return rows.map((row) =>
    Object.fromEntries(names.map((name, i) => [name, row[i] ?? ""]))
  );
};
