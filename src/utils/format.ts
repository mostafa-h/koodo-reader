/** Small conversions of text and dates for showing them. */
import { getShownDateLocale } from "./dateLocale";

export const getFileNameWithoutExtension = (
  path?: string | null,
  fallback = ""
): string => {
  const name = (path || "")
    .trim()
    .replace(/[/\\]+$/, "")
    .split(/[/\\]/)
    .pop()!;
  // The first letter may be a dot: ".gitignore" has no extension.
  return name.replace(/^(.+)\.[^.]+$/, "$1") || fallback;
};

/** The local short date, or "" for nothing. */
export const formatTimestamp = (time?: number): string =>
  time ? new Date(time).toLocaleDateString(getShownDateLocale()) : "";

/** 2024/1/2… → 2024-01-02; other text stays as it is. */
export const formatDateToDay = (text?: string): string => {
  const match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(text || "");
  if (!match) return text || "";
  const [, year, month, day] = match;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
};

/** Without signs and spaces at either end. */
export const trimSpecialCharacters = (text: string): string =>
  text.replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, "");

/** #rgb, #rrggbb, rgb() and rgba() → #rrggbb; null for anything else. */
export const parseColorInput = (text: string): string | null => {
  const value = text.trim().toLowerCase();
  if (/^#[\da-f]{6}$/.test(value)) return value;
  if (/^#[\da-f]{3}$/.test(value)) return value.replace(/[\da-f]/g, "$&$&");
  const match =
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(,\s*[\d.]+%?\s*)?\)$/.exec(
      value
    );
  if (!match) return null;
  const toHex = (part: string) =>
    Math.min(255, Number(part)).toString(16).padStart(2, "0");
  return "#" + match.slice(1, 4).map(toHex).join("");
};
