/** Fonts the user added. */
import localforage from "localforage";
import { ConfigService } from "../core";
import { askFontList } from "../desktop/permissions";
import { loadFontData, type FontOption } from "../desktop/systemFonts";
import {
  BUNDLED_READING_FONT,
  BUNDLED_READING_FONT_LABEL,
} from "../reader/readingDefaults";
import { isFolderMode } from "../storage/databaseService";
import { makeDataUrl, readDataUrl } from "./dataUrl";
import { deleteNamedFiles, LocalFileManager, saveNamedFile } from "./localFile";

export interface FontItem extends FontOption {
  /** The file's ending. */
  type: string;
}

const LIST = "fontList";
const DETAILS = "customFonts";
const FOLDER = "font";
const NO_FONT = "Built-in font";
const storageKey = (key: string) => `font_${key}`;

class FontUtil {
  static normalizeFontName(fileName: string): string {
    return fileName.replace(/\.[^.]*$/, "").replace(/[\s.-]/g, "_");
  }

  static getFontExtension(fileName: string): string {
    return fileName.split(".").pop()!.toLowerCase();
  }

  static isValidFontExtension(extension: string): boolean {
    return ["ttf", "otf", "woff"].includes(extension.toLowerCase());
  }

  /** Whether the browser can use it. */
  static async isValidFont(buffer: ArrayBuffer): Promise<boolean> {
    try {
      await new FontFace("ebuck-font-check", buffer).load();
      return true;
    } catch {
      return false;
    }
  }

  /** Fails when the font could not be stored. */
  static async saveFont(
    key: string,
    buffer: ArrayBuffer,
    type: string
  ): Promise<void> {
    if (isFolderMode()) await saveNamedFile(key, type, buffer, FOLDER);
    else
      await localforage.setItem(
        storageKey(key),
        makeDataUrl(`font/${type}`, buffer)
      );
  }

  static async loadFontArrayBuffer(
    key: string,
    type?: string
  ): Promise<ArrayBuffer | null> {
    if (!isFolderMode()) {
      const url = await localforage.getItem<string>(storageKey(key));
      return (url && readDataUrl(url)?.data) || null;
    }
    const ending = type || this.getFontMeta(key)?.type;
    return ending
      ? LocalFileManager.readFile(`${key}.${ending}`, FOLDER)
      : null;
  }

  static async getFontUrl(key: string): Promise<string> {
    const data = await this.loadFontArrayBuffer(key);
    if (!data) return "";
    const type = this.getFontMeta(key)?.type || "ttf";
    return URL.createObjectURL(new Blob([data], { type: `font/${type}` }));
  }

  static async deleteFont(key: string): Promise<void> {
    if (isFolderMode()) await deleteNamedFiles(key, FOLDER);
    else await localforage.removeItem(storageKey(key));
  }

  static saveFontMeta(key: string, meta: FontItem) {
    ConfigService.setObjectConfig(key, meta, DETAILS);
  }

  static getFontMeta(key: string): FontItem | null {
    return ConfigService.getObjectConfig(key, DETAILS, null);
  }

  static deleteFontMeta(key: string) {
    ConfigService.deleteObjectConfig(key, DETAILS);
  }

  static getFontIds(): string[] {
    return ConfigService.getAllListConfig(LIST);
  }

  static addFontId(key: string) {
    ConfigService.setListConfig(key, LIST);
  }

  static removeFontId(key: string) {
    ConfigService.deleteListConfig(key, LIST);
  }

  static getInstalledFonts(): FontItem[] {
    return this.getFontIds().flatMap((key) => this.getFontMeta(key) ?? []);
  }

  static isCustomFont(value?: string): boolean {
    // Values of system fonts start with a quote.
    if (!value || value === NO_FONT || value.startsWith('"')) return false;
    return this.getFontIds().includes(value);
  }

  /** Settings that use this font go back to none. */
  static clearFontReferences(key: string) {
    for (const name of ["fontFamily", "subFontFamily", "systemFont"])
      if (ConfigService.getReaderConfig(name) === key)
        ConfigService.setReaderConfig(name, "");
  }

  static async getMergedFontOptions(): Promise<FontOption[]> {
    const installed = this.getInstalledFonts()
      .filter((font) => font.value !== BUNDLED_READING_FONT)
      .map(({ label, value }) => ({ label, value }));
    return [
      { label: NO_FONT, value: NO_FONT },
      { label: BUNDLED_READING_FONT_LABEL, value: BUNDLED_READING_FONT },
      ...installed,
      ...((await askFontList()) ? await loadFontData() : []),
    ];
  }

  static notifyFontListChanged() {
    window.dispatchEvent(new CustomEvent("font-list-changed"));
  }
}

export default FontUtil;
