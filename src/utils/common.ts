import { clearKoodoServiceConfig } from "./storage/koodoCleanup";
import { clearAppLock } from "./storage/removedFeatures";
import CryptoJS from "crypto-js";
import { CommonTool, ConfigService, CollectionUtil } from "./core";
import Book from "../models/Book";
import DatabaseService from "./storage/databaseService";
import i18n from "../i18n";
import localforage from "localforage";
import { isTauri } from "./opds/httpFetch";
import { openInUserBrowser } from "./desktop/externalLinks";
import DOMPurify, { type Config } from "dompurify";
declare var window: any;
/** Files the app imports: what the engine reads. */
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
export interface HighlightValue {
  styleType: string;
  color: string;
}
export const calculateFileMD5 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const arrayBuffer = event.target?.result as ArrayBuffer;
      const wordArray = CryptoJS.lib.WordArray.create(
        new Uint8Array(arrayBuffer) as any
      );
      resolve(CryptoJS.MD5(wordArray).toString());
    };
    reader.onerror = (error) => reject(error);
    reader.readAsArrayBuffer(file);
  });
};
export const vexPromptAsync = (message, placeholder = "", value = "") => {
  return new Promise((resolve) => {
    window.vex.dialog.buttons.YES.text = i18n.t("Confirm");
    window.vex.dialog.buttons.NO.text = i18n.t("Cancel");
    window.vex.dialog.prompt({
      message,
      placeholder,
      value,
      callback: function (input) {
        resolve(input);
      },
    });
  });
};
export const vexTextareaAsync = (message, value = "") => {
  return new Promise<string | false>((resolve) => {
    window.vex.dialog.buttons.YES.text = i18n.t("Confirm");
    window.vex.dialog.buttons.NO.text = i18n.t("Cancel");
    const textareaHtml = [
      `<div style="margin-bottom:10px">`,
      `<textarea name="vex-textarea" style="width:100%;height:200px;">${value}</textarea>`,
      `</div>`,
    ].join("");
    window.vex.dialog.open({
      unsafeMessage: message ? i18n.t(message).replace(/\n/g, "<br>") : "",
      input: textareaHtml,
      callback: function (data) {
        if (!data) {
          resolve(false);
        } else {
          resolve(data["vex-textarea"] ?? "");
        }
      },
    });
  });
};

export const vexComfirmAsync = (
  message: string,
  confirmText: string = "Confirm",
  cancelText: string = "Cancel",
  tutorialUrl?: string
) => {
  return new Promise((resolve) => {
    window.vex.dialog.buttons.YES.text = i18n.t(confirmText);
    window.vex.dialog.buttons.NO.text = i18n.t(cancelText);
    window.vex.dialog.open({
      unsafeMessage: i18n.t(message),
      contentClassName: "custom-confirm-width",
      buttons: [
        window.vex.dialog.buttons.YES,
        window.vex.dialog.buttons.NO,
        ...(tutorialUrl
          ? [
              {
                text: i18n.t("Tutorial"),
                type: "button",
                className: "vex-dialog-button-secondary",
                click: function () {
                  openExternalUrl(tutorialUrl);
                },
              },
            ]
          : []),
      ],
      callback: (value) => {
        if (value) {
          resolve(true);
        } else {
          resolve(false);
        }
      },
    });
  });
};
/**
 * Warn new web users that browser cache storage may be cleared by the system.
 * Resolves true when storing in the browser cache may proceed, false when the
 * user wants to go back to the storage location selection.
 */
export const confirmBrowserStorageWarningAsync = async (
  isChoosingBrowserStorage = false
): Promise<boolean> => {
  if (
    isTauri() ||
    ConfigService.getItem("isNewUser") !== "yes" ||
    ConfigService.getItem("isStorageWarningShown") === "yes"
  ) {
    return true;
  }
  const message =
    "Your data is stored in the browser cache and may be cleared by the system at any time. To reduce the risk of data loss, please download the desktop app, or switch to a Chromium-based browser such as Chrome or Edge and save your data in a local folder.";
  if (isChoosingBrowserStorage) {
    const reconsider = await vexComfirmAsync(
      message,
      "Think about it",
      "Still insist"
    );
    if (reconsider) {
      // Keep the warning for the next attempt, the user has not decided yet.
      return false;
    }
  } else {
    const confirmed = await vexComfirmAsync(
      message,
      "Download desktop app",
      "I understand"
    );
    if (confirmed) {
      openExternalUrl(RELEASES_URL);
    }
  }
  ConfigService.setItem("isStorageWarningShown", "yes");
  return true;
};
export const vexOpenAsync = (
  config: Record<string, any>,
  message: string,
  labels?: Record<string, string>,
  tutorialUrl?: string
) => {
  return new Promise<Record<string, any> | false>((resolve) => {
    window.vex.dialog.buttons.YES.text = i18n.t("Confirm");
    window.vex.dialog.buttons.NO.text = i18n.t("Cancel");
    const escapeAttr = (value: string) =>
      value
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    const keys = Object.keys(config).filter((k) => k && k.trim());
    const inputHtml = keys
      .map((key) => {
        const raw = config[key] ?? "";
        let placeholder = "";
        let value = "";
        let inputType = "text";
        if (typeof raw === "string") {
          placeholder = raw.indexOf("[") > -1 ? raw : "";
          value = raw.indexOf("[") === -1 ? raw : "";
        } else if (raw && typeof raw === "object") {
          placeholder = raw.placeholder || "";
          value = raw.value || "";
          inputType = raw.type || "text";
        }
        const displayLabel = labels?.[key] ?? key;
        return [
          `<div style="margin-bottom:10px">`,
          `<label style="display:block;margin-bottom:4px;font-weight:500">${displayLabel}</label>`,
          `<input name="${key}" type="${escapeAttr(
            inputType
          )}" placeholder="${escapeAttr(placeholder)}" value="${escapeAttr(
            value
          )}" style="width:100%" required />`,
          `</div>`,
        ].join("");
      })
      .join("");
    const buttons = [
      window.vex.dialog.buttons.YES,
      window.vex.dialog.buttons.NO,
      ...(tutorialUrl
        ? [
            {
              text: i18n.t("Tutorial"),
              type: "button",
              className: "vex-dialog-button-secondary",
              click: function () {
                openExternalUrl(tutorialUrl!);
              },
            },
          ]
        : []),
    ];
    window.vex.dialog.open({
      unsafeMessage: message ? i18n.t(message).replace(/\n/g, "<br>") : "",
      input: inputHtml,
      buttons,
      callback: function (data) {
        if (!data) {
          resolve(false);
        } else {
          const result: Record<string, any> = {};
          for (const key of keys) {
            result[key] = data[key] ?? "";
          }
          resolve(result);
        }
      },
    });
  });
};
/**
 * Returns the file name (no directory) without the last extension from a path or name.
 * Normalizes `/` and `\`, strips trailing separators, and leaves leading-dot names
 * (e.g. `.gitignore`) unchanged when there is no extension segment to remove.
 */
export const getFileNameWithoutExtension = (
  filePathOrName: string,
  fallback = ""
): string => {
  if (filePathOrName == null) {
    return fallback;
  }
  let normalized = String(filePathOrName).trim();
  if (!normalized) {
    return fallback;
  }

  normalized = normalized.replace(/[/\\]+$/, "");

  const lastSlash = Math.max(
    normalized.lastIndexOf("/"),
    normalized.lastIndexOf("\\")
  );
  const baseName =
    lastSlash >= 0 ? normalized.slice(lastSlash + 1) : normalized;

  if (!baseName) {
    return fallback;
  }
  if (baseName === "." || baseName === "..") {
    return baseName;
  }

  const lastDot = baseName.lastIndexOf(".");
  if (lastDot > 0) {
    return baseName.slice(0, lastDot);
  }
  return baseName;
};

/** Default interval (ms) for window resize handlers. */
export const RESIZE_THROTTLE_MS = 300;

export function throttle<T extends (...args: any[]) => void>(
  func: T,
  wait: number = RESIZE_THROTTLE_MS
): (...args: Parameters<T>) => void {
  let lastCall = 0;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  return function (this: unknown, ...args: Parameters<T>) {
    const now = Date.now();
    const invoke = () => {
      lastCall = Date.now();
      func.apply(this, args);
    };

    if (now - lastCall >= wait) {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      invoke();
    } else if (!timeoutId) {
      timeoutId = setTimeout(
        () => {
          timeoutId = null;
          invoke();
        },
        wait - (now - lastCall)
      );
    }
  };
}
export const getStorageLocation = () => {
  return ConfigService.getItem("storageLocation");
};
export const reloadManager = () => {
  window.location.reload();
};
export const openExternalUrl = (
  url: string,
  isPlugin: boolean = false,
  type: string = "link"
) => {
  isTauri()
      ? void openInUserBrowser(url)
      : window.open(url);
};
const escapeExternalLinkText = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
let isConfirmingExternalUrl = false;
export const confirmOpenExternalUrl = async (url: string) => {
  // The installed app has its own message, which can be turned off.
  if (isTauri()) return openInUserBrowser(url);
  if (isConfirmingExternalUrl) {
    return;
  }
  isConfirmingExternalUrl = true;
  try {
    const confirmed = await vexComfirmAsync(
      i18n.t("Do you want to open this link in browser") +
        "<br><span style='word-break:break-all'>" +
        escapeExternalLinkText(url) +
        "</span>"
    );
    if (confirmed) {
      openExternalUrl(url);
    }
  } finally {
    isConfirmingExternalUrl = false;
  }
};
export const initExternalLinkGuard = () => {
  const handleExternalLinkClick = (event: MouseEvent) => {
    if (event.type === "auxclick" && event.button !== 1) {
      return;
    }
    const anchor = (event.target as Element | null)?.closest?.("a[href]");
    if (!anchor) {
      return;
    }
    const href = anchor.getAttribute("href")?.trim();
    if (!href || href.startsWith("#")) {
      return;
    }
    let targetUrl: URL;
    try {
      targetUrl = new URL(href, window.location.href);
    } catch (_) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (!/^(https?|mailto):$/i.test(targetUrl.protocol)) {
      return;
    }
    void confirmOpenExternalUrl(targetUrl.href);
  };
  document.addEventListener("click", handleExternalLinkClick, true);
  document.addEventListener("auxclick", handleExternalLinkClick, true);
};

/**
 * Element names a dictionary is allowed to invent. MDict entries are full of
 * custom tags (<dp>, <ranks>, <ri>, <t>, <itb>, ...) that carry the layout via
 * the dictionary's own stylesheet. They are inert, but DOMPurify's allowlist
 * drops them - and with the wrappers gone the stylesheet selectors no longer
 * match, so entries render as one plain run of text.
 *
 * Anything that can execute, load, submit or restyle the document is excluded.
 */
const DICT_EXTRA_TAG_DENYLIST = new Set([
  "script",
  "style",
  "link",
  "meta",
  "base",
  "title",
  "head",
  "html",
  "body",
  "iframe",
  "frame",
  "frameset",
  "object",
  "embed",
  "applet",
  "param",
  "form",
  "input",
  "button",
  "select",
  "option",
  "optgroup",
  "textarea",
  "keygen",
  "isindex",
  "template",
  "noscript",
  "slot",
  "svg",
  "math",
]);

const DICT_TAG_NAME = /^[a-z][a-z0-9-]*$/;
const DICT_ATTR_NAME = /^[a-z][a-z0-9-]*$/;

/**
 * Attributes a dictionary may add to its markup. DOMPurify already keeps the
 * presentational ones (align, width, bgcolor, nowrap, ...), but it drops
 * anything it does not recognise - and dictionaries use their own hooks such as
 * `sid`, `mid`, `addr` or `para`, which their stylesheets and scripts target.
 *
 * Navigation, submission and code attributes stay out of the allow list.
 */
const DICT_EXTRA_ATTR_DENYLIST = new Set([
  "style",
  "href",
  "src",
  "srcset",
  "target",
  "srcdoc",
  "action",
  "formaction",
  "method",
  "enctype",
  "http-equiv",
  "is",
  "xmlns",
]);

type DictMarkup = { tags: string[]; attrs: string[] };

/**
 * Tags and attributes used by a dictionary entry. Parsing goes through an inert
 * <template>, so nothing in the markup is executed, loaded or applied.
 */
const collectDictionaryMarkup = (html: string): DictMarkup => {
  const tags = new Set<string>();
  const attrs = new Set<string>();
  if (typeof document === "undefined") return { tags: [], attrs: [] };

  const template = document.createElement("template");
  template.innerHTML = html;
  for (const element of template.content.querySelectorAll("*")) {
    const tag = element.localName;
    if (DICT_TAG_NAME.test(tag) && !DICT_EXTRA_TAG_DENYLIST.has(tag)) {
      tags.add(tag);
    }
    for (const attribute of element.attributes) {
      const name = attribute.name.toLowerCase();
      if (!DICT_ATTR_NAME.test(name)) continue;
      if (name.startsWith("on")) continue;
      if (DICT_EXTRA_ATTR_DENYLIST.has(name)) continue;
      attrs.add(name);
    }
  }
  return { tags: [...tags], attrs: [...attrs] };
};

/**
 * Sanitize untrusted rich text that is rendered inside the application document.
 *
 * DOMPurify does not sanitize CSS: <style> elements and style attributes
 * survive by default and would apply to the whole app (hide or overlay the
 * UI, trigger url() requests). Strip both, keep semantic formatting.
 *
 * Do not use this for HTML written into an isolated book file or iframe,
 * where book styles must be preserved.
 */
export const sanitizeUnsafeHtml = (
  html: string,
  config?: Config,
  options?: {
    allowInlineStyle?: boolean;
    allowStyleTag?: boolean;
    allowUnknownTags?: boolean;
  }
): string => {
  const dictionaryMarkup = options?.allowUnknownTags
    ? collectDictionaryMarkup(html)
    : { tags: [], attrs: [] };
  const configuredTags = config?.ADD_TAGS;
  const configuredAttrs = config?.ADD_ATTR;
  return DOMPurify.sanitize(html, {
    ...config,
    ADD_TAGS: Array.isArray(configuredTags)
      ? [...configuredTags, ...dictionaryMarkup.tags]
      : configuredTags ?? dictionaryMarkup.tags,
    ADD_ATTR: Array.isArray(configuredAttrs)
      ? [...configuredAttrs, ...dictionaryMarkup.attrs]
      : configuredAttrs ?? dictionaryMarkup.attrs,
    // `allowStyleTag` is only for dictionary HTML: its stylesheet is scoped to
    // the entry container, so the rules cannot reach the rest of the app.
    FORBID_TAGS: [
      ...(options?.allowStyleTag ? [] : ["style"]),
      ...(config?.FORBID_TAGS ?? []),
    ],
    FORBID_ATTR: [
      ...(options?.allowInlineStyle ? [] : ["style"]),
      ...(config?.FORBID_ATTR ?? []),
    ],
  });
};
export const loadFontData = async () => {
  try {
    if (!window.queryLocalFonts) return [];
    const availableFonts = await window.queryLocalFonts();
    return availableFonts.map((font: any) => {
      return {
        label: font.fullName,
        value: `"${font.fullName}", "${font.postscriptName}", "${font.family}"`,
      };
    });
  } catch (error) {
    console.error(error);
  }
};
export const generateSyncRecord = async () => {
  ConfigService.setAllSyncRecord({});
  for (let database of CommonTool.databaseList) {
    let itemList = await DatabaseService.getAllRecords(database);
    for (let item of itemList) {
      ConfigService.setSyncRecord(
        {
          type: "database",
          catergory: "sqlite",
          name: database,
          key: item.key,
        },
        { operation: "save", time: Date.now() }
      );
    }
  }
  for (let config of CommonTool.configList) {
    if (
      config === "themeColors" ||
      config === "recentBooks" ||
      config === "deletedBooks" ||
      config === "favoriteBooks" ||
      config === "noteTags"
    ) {
      if (ConfigService.getAllListConfig(config).length > 0) {
        ConfigService.setSyncRecord(
          {
            type: "config",
            catergory: "listConfig",
            name: "general",
            key: config,
          },
          {
            operation: "update",
            time: Date.now(),
          }
        );
      }
    }
    if (
      config === "readingTime" ||
      config === "recordLocation" ||
      config === "pdfCrop"
    ) {
      let configItems: string[] = Object.keys(
        ConfigService.getAllObjectConfig(config)
      );
      for (let index = 0; index < configItems.length; index++) {
        let itemName = configItems[index];
        ConfigService.setSyncRecord(
          {
            type: "config",
            catergory: "objectConfig",
            name: config,
            key: itemName,
          },
          {
            operation: "update",
            time: Date.now(),
          }
        );
      }
    }
    if (config === "shelfList") {
      let itemMap = ConfigService.getAllMapConfig(config);
      let itemNameList = Object.keys(itemMap);
      for (let index = 0; index < itemNameList.length; index++) {
        let itemName = itemNameList[index];
        if (itemName === "New") continue;
        ConfigService.setSyncRecord(
          {
            type: "config",
            catergory: "mapConfig",
            name: config,
            key: itemName,
          },
          {
            operation: "update",
            time: Date.now(),
          }
        );
      }
    }
  }
  let collectionItems: string[] = Object.keys(
    ConfigService.getAllObjectConfig("bookCollection")
  );
  for (let index = 0; index < collectionItems.length; index++) {
    ConfigService.setSyncRecord(
      {
        type: "config",
        catergory: "objectConfig",
        name: "bookCollection",
        key: collectionItems[index],
      },
      {
        operation: "update",
        time: Date.now(),
      }
    );
  }
};
/** Where ebuck readeer's downloads are published. */
export const RELEASES_URL = "https://github.com/mostafa-h/koodo-reader/releases";
export const formatTimestamp = (timestamp) => {
  if (!timestamp) return "";

  const date = new Date(timestamp);
  // return date.toLocaleDateString() + " " + date.toLocaleTimeString();
  return date.toLocaleDateString();
};
export const formatDateToDay = (value?: string): string => {
  if (!value) return "";
  const match = String(value).match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (!match) return String(value);
  return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
};
export const getPdfPassword = (book: Book) => {
  if (book.format !== "PDF" || !book?.description) return "";
  // 匹配形如 protected PDF: #password# 的内容
  const match = book.description.match(/protected PDF: #(.+?)#/);
  return match ? match[1] : "";
};
export const clearAllData = async () => {
  let deviceUuid = "";
  deviceUuid = ConfigService.getItem("fingerPrint") || "";
  localStorage.clear();
  sessionStorage.clear();
  if (deviceUuid) {
    ConfigService.setItem("fingerPrint", deviceUuid);
  }
  await localforage.clear();
};
export interface TextRule {
  id: string;
  type: "replace" | "delete";
  pattern: string;
  replacement?: string;
  matchType: "regex" | "plain";
  scope: "all" | "book";
  bookKey?: string;
  bookName?: string;
}

export const getTextRules = (bookKey?: string): TextRule[] => {
  const ruleList: string[] =
    ConfigService.getAllListConfig("textRuleList") || [];
  return ruleList
    .map((id) => ConfigService.getObjectConfig(id, "textRules", null))
    .filter((rule): rule is TextRule => {
      if (!rule) return false;
      if (rule.scope === "all") return true;
      return !!bookKey && rule.bookKey === bookKey;
    });
};
export const parseColorInput = (input: string): string | null => {
  const trimmed = input.trim();
  // Hex format: #rgb or #rrggbb
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return (
      "#" +
      trimmed
        .slice(1)
        .split("")
        .map((c) => c + c)
        .join("")
        .toLowerCase()
    );
  }
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  // rgb/rgba format
  const match = trimmed.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*[\d.]+\s*)?\)$/
  );
  if (match) {
    return (
      "#" +
      [match[1], match[2], match[3]]
        .map((v) =>
          Math.max(0, Math.min(255, parseInt(v, 10)))
            .toString(16)
            .padStart(2, "0")
        )
        .join("")
    );
  }
  return null;
};
export const trimSpecialCharacters = (text: string) => {
  return text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
};
// Old name → new hex color mapping for config migration
const LEGACY_COLOR_MAP: Record<string, string> = {
  blue: "#0179CA",
  green: "#008F91",
  red: "#F16464",
  purple: "#6867D1",
};

export function migrateConfig(): void {
  const current = ConfigService.getReaderConfig("themeColor");
  if (current && LEGACY_COLOR_MAP[current]) {
    ConfigService.setReaderConfig("themeColor", LEGACY_COLOR_MAP[current]);
  }
  const isUseLocal = ConfigService.getReaderConfig("isUseLocal");
  if (isUseLocal) {
    ConfigService.setItem("isUseLocal", isUseLocal);
    ConfigService.setReaderConfig("isUseLocal", "");
  }
  clearKoodoServiceConfig();
  clearAppLock().catch(console.error);
}
export const TEXT_COLORS = [
  "#E53131",
  "#F08C00",
  "#F5C400",
  "#1FA861",
  "#1B8CF0",
  "#6C5CE7",
  "#E54394",
  "#2C2C2C",
];
export const CONTEXT_MENU_WIDTH = 200;
export const CONTEXT_MENU_ITEM_HEIGHT = 33;
export const CONTEXT_MENU_PADDING = 5;
export const CONTEXT_MENU_MARGIN = 8;
export const SUBMENU_GAP = 195; // 子菜单相对主菜单的水平偏移（约等于主菜单宽度）

export interface Viewport {
  width: number;
  height: number;
}

export function estimateMenuHeight(itemCount: number): number {
  return itemCount * CONTEXT_MENU_ITEM_HEIGHT + CONTEXT_MENU_PADDING * 2;
}

// 将菜单左上角 (left, top) 校正到视口内，菜单宽 menuWidth 高 menuHeight。
export function clampMenuPosition(
  left: number,
  top: number,
  menuWidth: number,
  menuHeight: number,
  viewport?: Viewport
): { left: number; top: number } {
  const vw = viewport || {
    width: window.innerWidth,
    height: window.innerHeight,
  };
  const clampedLeft = Math.max(
    CONTEXT_MENU_MARGIN,
    Math.min(left, vw.width - menuWidth - CONTEXT_MENU_MARGIN)
  );
  const clampedTop = Math.max(
    CONTEXT_MENU_MARGIN,
    Math.min(top, vw.height - menuHeight - CONTEXT_MENU_MARGIN)
  );
  return { left: clampedLeft, top: clampedTop };
}

// 定位子菜单：默认与触发项顶部对齐并向下展开；下方空间不足时向上展开，
// 让子菜单底部与触发项底部对齐，避免两者之间留下空隙，
// 否则鼠标从触发项移入子菜单时会先离开菜单区域导致菜单被关闭。
export function getSubmenuPosition(
  left: number,
  triggerTop: number,
  triggerHeight: number,
  menuWidth: number,
  menuHeight: number,
  viewport?: Viewport
): { left: number; top: number } {
  const vh = (
    viewport || {
      width: window.innerWidth,
      height: window.innerHeight,
    }
  ).height;
  const top =
    triggerTop + menuHeight + CONTEXT_MENU_MARGIN > vh
      ? triggerTop + triggerHeight - menuHeight
      : triggerTop;
  return clampMenuPosition(left, top, menuWidth, menuHeight, viewport);
}

// 子菜单(宽 subWidth)从 anchorLeft 处向右(先叠 SUBMENU_GAP)展开是否会超右缘。
// 若超界应改为向左展开。
export function shouldSubmenuOpenLeft(
  anchorLeft: number,
  subWidth: number,
  viewport?: Viewport
): boolean {
  const vw = viewport || {
    width: window.innerWidth,
    height: window.innerHeight,
  };
  return anchorLeft + SUBMENU_GAP + subWidth + CONTEXT_MENU_MARGIN > vw.width;
}
export const isReadingRawPDF = (book: Book) => {
  return (
    book.format === "PDF" &&
    !ConfigService.getAllListConfig("convertPDFBooks").includes(book.key)
  );
};
// 固定版式的 EPUB/MOBI/AZW3/AZW 与图片型 UMD 共用同一套多 iframe 分页渲染
export const isFixedLayoutComic = (book: Book) => {
  return (
    (book.format === "EPUB" ||
      book.format === "MOBI" ||
      book.format === "AZW3" ||
      book.format === "AZW" ||
      book.format === "UMD") &&
    book.layout === "pre-paginated"
  );
};
// PDF（原始版式）、漫画（CB 系列）、PPTX/PPT、XPS、OXPS、DjVu、OFD 共用多 iframe 分页结构
export const isPaginatedBook = (book: Book) => {
  if (!book || !book.format) {
    return false;
  }
  return (
    isReadingRawPDF(book) ||
    book.format.startsWith("CB") ||
    book.format === "PPTX" ||
    book.format === "PPT" ||
    book.format === "XPS" ||
    book.format === "OXPS" ||
    book.format === "DJVU" ||
    book.format === "DJV" ||
    book.format === "OFD" ||
    isFixedLayoutComic(book)
  );
};
export const removeCollectionToTrash = (collectionKey: string) => {
  const collectionUtil = new CollectionUtil(ConfigService);
  const collection = collectionUtil.getCollection(collectionKey);
  if (collection) {
    collection.books.forEach((bookKey) => {
      if (collectionUtil.isCollection(bookKey)) {
        removeCollectionToTrash(bookKey);
        return;
      }
      ConfigService.setListConfig(bookKey, "deletedBooks");
      ConfigService.deleteListConfig(bookKey, "favoriteBooks");
    });
  }
  collectionUtil.dissolveCollection(collectionKey);
};
