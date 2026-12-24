/** The book files the app takes, as endings with a dot. */
export const supportedFormats = [
  ".epub",
  ".pdf",
  ".txt",
  ".mobi",
  ".azw3",
  ".azw",
  ".htm",
  ".html",
  ".xhtml",
  ".docx",
  ".md",
  ".fb2",
  ".fbz",
  ".cbz",
];

/** The ending in small letters, with its dot; "" without one. */
export const fileEnding = (name: string) =>
  /\.[^./\\]+$/.exec(name)?.[0].toLowerCase() || "";

export const isSupportedFile = (name: string) =>
  supportedFormats.includes(fileEnding(name));
