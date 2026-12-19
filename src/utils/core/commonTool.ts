/**
 * Shared constants and small helpers. Open replacement for Koodo's closed
 * `CommonTool` (only the parts this app uses).
 */

const MIME_TYPES: Record<string, string> = {
  json: "application/json",
  jpg: "image/jpg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  bmp: "image/bmp",
  zip: "application/zip",
  epub: "application/epub+zip",
  kdz: "application/vnd.koodo.kdz",
  txt: "text/plain",
  md: "text/markdown",
  pdf: "application/pdf",
  mobi: "application/x-mobipocket-ebook",
  azw3: "application/vnd.amazon.ebook",
  azw: "application/vnd.amazon.ebook",
  cbz: "application/x-cbz",
  cbr: "application/x-cbr",
  cbt: "application/x-cbt",
  cb7: "application/x-cb7",
  fb2: "application/x-fictionbook+xml",
  umd: "application/x-umd",
  chm: "application/vnd.ms-htmlhelp",
  rtf: "application/rtf",
  ofd: "application/ofd",
  caj: "application/caj",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ppt: "application/vnd.ms-powerpoint",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xps: "application/vnd.ms-xpsdocument",
  oxps: "application/oxps",
  djvu: "image/vnd.djvu",
  djv: "image/vnd.djvu",
  html: "text/html",
  htm: "text/html",
  mhtml: "multipart/related",
  css: "text/css",
  js: "application/javascript",
  xml: "application/xml",
  xhtml: "application/xhtml+xml",
  opf: "application/oebps-package+xml",
  ncx: "application/x-dtbncx+xml",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  mp4: "video/mp4",
  webm: "video/webm",
  avi: "video/x-msvideo",
  wmv: "video/x-ms-wmv",
  flv: "video/x-flv",
  m3u8: "application/x-mpegURL",
  ts: "video/MP2T",
  "3gp": "video/3gpp",
  "3g2": "video/3gpp2",
  db: "application/x-sqlite3",
};

/** MIME type for a file extension, or undefined. */
export const getMimeType = (extension: string): string | undefined =>
  MIME_TYPES[extension];

const EXTENSIONS: Record<string, string> = {
  "application/json": "json",
  "application/zip": "zip",
  "application/epub+zip": "epub",
  "text/plain": "txt",
  "application/pdf": "pdf",
  "application/x-mobipocket-ebook": "mobi",
  "application/vnd.amazon.ebook": "azw3",
  "application/x-cbz": "cbz",
  "application/x-cbr": "cbr",
  "application/x-cbt": "cbt",
  "application/x-cb7": "cb7",
  "application/x-fictionbook+xml": "fb2",
  "application/x-umd": "umd",
  "application/vnd.ms-htmlhelp": "chm",
  "application/rtf": "rtf",
  "text/rtf": "rtf",
  "application/ofd": "ofd",
  "application/x-ofd": "ofd",
  "application/caj": "caj",
  "application/x-caj": "caj",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
  "application/vnd.ms-powerpoint": "ppt",
  "application/msword": "doc",
  "application/vnd.ms-xpsdocument": "xps",
  "application/oxps": "oxps",
  "text/html": "html",
  "text/css": "css",
  "application/javascript": "js",
  "application/xml": "xml",
  "application/xhtml+xml": "xhtml",
  "application/oebps-package+xml": "opf",
  "application/x-dtbncx+xml": "ncx",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/ogg": "ogg",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/x-msvideo": "avi",
  "video/x-ms-wmv": "wmv",
  "video/x-flv": "flv",
  "application/x-mpegURL": "m3u8",
  "video/MP2T": "ts",
  "video/3gpp": "3gp",
  "video/3gpp2": "3g2",
  "application/x-sqlite3": "db",
  "image/vnd.djvu": "djvu",
};

export const getExtension = (mimeType: string): string =>
  mimeType.startsWith("image/") && mimeType !== "image/vnd.djvu"
    ? mimeType.split("/")[1]
    : EXTENSIONS[mimeType] || "";

/** IndexedDB / SQLite tables. */
export const databaseList = ["books", "notes", "bookmarks", "plugins", "words"];

/** localStorage keys included in backups and sync. */
export const configList = [
  "themeColors",
  "readingTime",
  "appVersion",
  "cloudSyncTime",
  "lastSyncTime",
  "recentBooks",
  "koreaderBooks",
  "recentAdd",
  "deletedBooks",
  "favoriteBooks",
  "bookCollection",
  "shelfList",
  "txtParsers",
  "aiModelConfig",
  "readingStats",
  "noteTags",
  "recordLocation",
  "thirdpartyToken",
  "sortedShelfList",
  "kindleDeviceList",
  "opdsCatalogs",
  "opdsCatalogList",
];

export const copyArrayBuffer = (buffer: ArrayBuffer): ArrayBuffer =>
  new Uint8Array(buffer).slice().buffer;

export const base64ToArrayBuffer = (base64: string): ArrayBuffer => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
};

export const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  // In chunks: String.fromCharCode has an argument limit.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
};

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/**
 * SHA-256 in plain JavaScript, for places without `crypto.subtle`
 * (pages served over plain http). Returns the 32-byte digest.
 */
export const jsDigestSHA256 = (data: Uint8Array): ArrayBuffer => {
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  const hash = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  // Pad: 0x80, zeros, then the bit length as a 64-bit big-endian number.
  const paddedLength = Math.ceil((data.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(data);
  padded[data.length] = 0x80;
  new DataView(padded.buffer).setBigUint64(paddedLength - 8, BigInt(data.length) * BigInt(8), false);

  const w = new Uint32Array(64);
  const view = new DataView(padded.buffer);
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = hash;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    hash[0] = (hash[0] + a) >>> 0;
    hash[1] = (hash[1] + b) >>> 0;
    hash[2] = (hash[2] + c) >>> 0;
    hash[3] = (hash[3] + d) >>> 0;
    hash[4] = (hash[4] + e) >>> 0;
    hash[5] = (hash[5] + f) >>> 0;
    hash[6] = (hash[6] + g) >>> 0;
    hash[7] = (hash[7] + h) >>> 0;
  }
  const out = new ArrayBuffer(32);
  const outView = new DataView(out);
  hash.forEach((value, i) => outView.setUint32(i * 4, value, false));
  return out;
};

/** Hex SHA-256 of a string. */
export const generateSHA256Hash = async (text: string): Promise<string> => {
  const bytes = new TextEncoder().encode(text);
  const digest =
    typeof crypto !== "undefined" && crypto.subtle
      ? await crypto.subtle.digest("SHA-256", bytes)
      : jsDigestSHA256(bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
};

/**
 * Light obfuscation (XOR with SHA-256 of the key), compatible with data
 * saved by earlier versions. Not real encryption.
 */
export const simpleEncrypt = (text: string, key: string): string => {
  if (!text || !key) return "";
  const pad = new Uint8Array(jsDigestSHA256(new TextEncoder().encode(key)));
  const bytes = new TextEncoder().encode(text);
  const out = bytes.map((b, i) => b ^ pad[i % pad.length]);
  return arrayBufferToBase64(out.buffer);
};
export const simpleDecrypt = (text: string, key: string): string => {
  if (!text || !key) return "";
  try {
    const pad = new Uint8Array(jsDigestSHA256(new TextEncoder().encode(key)));
    const bytes = new Uint8Array(base64ToArrayBuffer(text));
    return new TextDecoder().decode(bytes.map((b, i) => b ^ pad[i % pad.length]));
  } catch (error) {
    console.error("Decryption failed:", error);
    return "";
  }
};

/** Request options that turn off "thinking" for AI providers that have it. */
export const getDisableThinkingParams = (provider?: string): Record<string, any> => {
  if (!provider || provider === "custom") return {};
  if (["anthropic", "zhipu", "doubao", "moonshot", "deepseek", "minimax", "minimaxi"].includes(provider))
    return { thinking: { type: "disabled" } };
  if (["qwen", "hunyuan", "siliconflow", "siliconflowglobal", "infini"].includes(provider))
    return { enable_thinking: false };
  if (["sensenova", "openai"].includes(provider)) return { reasoning_effort: "none" };
  if (provider === "ollama") return { think: false };
  return {};
};

export const EmailProviders = [
  "gmail.com", "qq.com", "163.com", "yahoo.com", "sina.com", "sina.cn", "126.com",
  "outlook.com", "yeah.net", "foxmail.com", "hotmail.com", "protonmail.com", "proton.me",
  "icloud.com", "mail.com", "live.com", "live.cn", "msn.cn", "msn.com", "aliyun.com",
  "sohu.com", "yandex.com", "naver.com", "mail.ru", "yahoo.co.jp", "139.com", "189.com",
  "yandex.ru", "189.cn", "pm.me", "googlemail.com",
];

export const CommonTool = {
  getMimeType,
  getExtension,
  databaseList,
  configList,
  copyArrayBuffer,
  base64ToArrayBuffer,
  arrayBufferToBase64,
  generateSHA256Hash,
  simpleEncrypt,
  simpleDecrypt,
  jsDigestSHA256,
  getDisableThinkingParams,
  EmailProviders,
};

export default CommonTool;
