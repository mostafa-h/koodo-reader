/** Gets a book from an address: the file itself, or an article as a book. */
import { Readability } from "@mozilla/readability";
import DOMPurify from "dompurify";
import toast from "react-hot-toast";
import i18n from "../../i18n";
import { httpFetch } from "../opds/httpFetch";
import { escapeHtml } from "../ui/sanitize";
import { blobToDataUrl } from "./dataUrl";
import { fileEnding, isSupportedFile } from "./formats";

const TOAST = "url-download";
const LAZY = ["data-src", "data-original", "data-lazy-src"];

const load = async (url: string) => {
  const response = await httpFetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
};

const showProgress = (name: string, done: number, total: number) => {
  const part = total
    ? `${Math.min(100, Math.round((done / total) * 100))}%`
    : `${Math.round(done / 1024)} KB`;
  toast.loading(`${i18n.t("Downloading")}: ${name} ${part}`, {
    id: TOAST,
    position: "bottom-center",
  });
};

const downloadFile = async (url: string, name: string): Promise<File> => {
  showProgress(name, 0, 0);
  const response = await load(url);
  const total = Number(response.headers.get("content-length")) || 0;
  const parts: BlobPart[] = [];
  const reader = response.body?.getReader();
  if (reader) {
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      size += value.length;
      showProgress(name, size, total);
    }
  } else {
    parts.push(await response.arrayBuffer());
  }
  return new File(parts, name);
};

/** The page's text, in the encoding that it says it has. */
const readText = async (response: Response) => {
  const type = response.headers.get("content-type") || "";
  if (type && !/text\/|xml/i.test(type))
    throw new Error(
      `${i18n.t("Unsupported file format")}: ${type.split(";")[0].trim()}`
    );
  const data = await response.arrayBuffer();
  const start = new TextDecoder("latin1").decode(data.slice(0, 2048));
  const encoding =
    /charset=["']?([\w-]+)/i.exec(type)?.[1] ||
    /<meta[^>]+charset=["']?([\w-]+)/i.exec(start)?.[1];
  try {
    return new TextDecoder(encoding || "utf-8").decode(data);
  } catch {
    return new TextDecoder().decode(data);
  }
};

/** Pictures become part of the page: a book never loads them itself. */
const embedPicture = async (image: Element) => {
  for (const name of ["srcset", "sizes", "loading", ...LAZY])
    image.removeAttribute(name);
  const url = image.getAttribute("src");
  if (!url || !/^https?:/.test(url)) return;
  try {
    const blob = await (await load(url)).blob();
    if (blob.type.startsWith("image/"))
      image.setAttribute("src", await blobToDataUrl(blob));
  } catch (error) {
    console.error("A picture could not be loaded", error);
  }
};

const makeAbsolute = (root: ParentNode, name: string, base: string) => {
  for (const element of root.querySelectorAll(`[${name}]`)) {
    const address = element.getAttribute(name)!.trim();
    if (address.startsWith("#")) continue;
    try {
      element.setAttribute(name, new URL(address, base).href);
    } catch {
      element.removeAttribute(name);
    }
  }
};

/** A page as an HTML book: its main text, or all of it. */
export const makeArticle = async (
  html: string,
  address: string
): Promise<{ title: string; html: string }> => {
  const page = new DOMParser().parseFromString(html, "text/html");
  const given = page.querySelector("base[href]")?.getAttribute("href");
  const base = new URL(given || "", address).href;
  for (const image of page.querySelectorAll("img")) {
    const lazy = LAZY.map((name) => image.getAttribute(name)).find(Boolean);
    if (lazy) image.setAttribute("src", lazy);
  }
  // Before Readability, which would take the app's own address for the page's.
  makeAbsolute(page, "src", base);
  makeAbsolute(page, "href", base);

  const article = new Readability(page.cloneNode(true) as Document).parse();
  const title =
    article?.title?.trim() || page.title.trim() || new URL(address).hostname;
  const content = new DOMParser().parseFromString(
    DOMPurify.sanitize(article?.content || page.body.innerHTML),
    "text/html"
  );
  content.querySelectorAll("picture source").forEach((node) => node.remove());
  await Promise.all([...content.querySelectorAll("img")].map(embedPicture));
  return {
    title,
    html: `<!doctype html><html><head><meta charset="utf-8"/><title>${escapeHtml(title)}</title></head><body>${content.body.innerHTML}</body></html>`,
  };
};

const downloadArticle = async (url: string): Promise<File> => {
  showProgress(new URL(url).hostname, 0, 0);
  const { title, html } = await makeArticle(
    await readText(await load(url)),
    url
  );
  const name = title.replace(/[/\\]/g, "_");
  const file = new File([html], `${name}.html`, { type: "text/html" });
  file.path = url;
  return file;
};

const isWebPage = (name: string) =>
  [".html", ".htm", ".xhtml"].includes(fileEnding(name));

export const downloadBook = async (url: URL): Promise<File> => {
  let name = url.pathname.split("/").pop() || "";
  try {
    name = decodeURIComponent(name);
  } catch {
    // Not encoded properly: as it is.
  }
  try {
    return isSupportedFile(name) && !isWebPage(name)
      ? await downloadFile(url.href, name)
      : await downloadArticle(url.href);
  } finally {
    toast.dismiss(TOAST);
  }
};
