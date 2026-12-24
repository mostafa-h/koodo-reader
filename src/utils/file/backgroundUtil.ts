/** Background pictures the user added. */
import localforage from "localforage";
import { ConfigService } from "../core";
import { isFolderMode } from "../storage/databaseService";
import { imageType, makeDataUrl, readDataUrl, typeEnding } from "./dataUrl";
import {
  deleteNamedFiles,
  filesNamed,
  LocalFileManager,
  saveNamedFile,
} from "./localFile";
import { findMainColor, readableTextColor, readSmall } from "./mainColor";

export interface BackgroundMeta {
  id: string;
  name: string;
  extension: string;
  textColor?: string;
  backgroundColor?: string;
}

const LIST = "backgroundList";
const DETAILS = "customBackgrounds";
const FOLDER = "background";
const storageKey = (id: string) => `background_${id}`;

const toHex = (rgb: number[]) =>
  "#" + rgb.map((value) => value.toString(16).padStart(2, "0")).join("");

/** For pictures that can't be read. Earlier versions stored it for every one. */
const NO_COLORS = { backgroundColor: "#ffffff", textColor: "#000000" };

class BackgroundUtil {
  static convertDataUrl(url: string): {
    extension: string;
    arrayBuffer: ArrayBuffer;
  } {
    const content = readDataUrl(url);
    if (!content) throw new Error("Not a picture");
    const extension = typeEnding(content.type) || "png";
    return {
      extension: extension === "jpeg" ? "jpg" : extension,
      arrayBuffer: content.data,
    };
  }

  /** Fails when the picture could not be stored. */
  static async saveImage(id: string, url: string): Promise<void> {
    if (!isFolderMode()) {
      await localforage.setItem(storageKey(id), url);
      return;
    }
    const { extension, arrayBuffer } = this.convertDataUrl(url);
    await saveNamedFile(id, extension, arrayBuffer, FOLDER);
  }

  /** A data URL, or "" when there is no such picture. */
  static async loadImage(id: string, extension?: string): Promise<string> {
    if (!isFolderMode())
      return (await localforage.getItem<string>(storageKey(id))) || "";
    const file = extension
      ? `${id}.${extension}`
      : (await filesNamed(id, FOLDER))[0];
    const data = file && (await LocalFileManager.readFile(file, FOLDER));
    return data ? makeDataUrl(imageType(file), data) : "";
  }

  static async deleteImage(id: string): Promise<void> {
    if (isFolderMode()) await deleteNamedFiles(id, FOLDER);
    else await localforage.removeItem(storageKey(id));
  }

  static saveImageMeta(id: string, meta: Omit<BackgroundMeta, "id">) {
    ConfigService.setObjectConfig(id, { id, ...meta }, DETAILS);
  }

  static getImageMeta(id: string): BackgroundMeta | null {
    return ConfigService.getObjectConfig(id, DETAILS, null);
  }

  static deleteImageMeta(id: string) {
    ConfigService.deleteObjectConfig(id, DETAILS);
  }

  static getImageIds(): string[] {
    return ConfigService.getAllListConfig(LIST);
  }

  static addImageId(id: string) {
    ConfigService.setListConfig(id, LIST);
  }

  static removeImageId(id: string) {
    ConfigService.deleteListConfig(id, LIST);
  }

  /** Whether the colours may never have been worked out. */
  static lacksColors(meta: Partial<BackgroundMeta>): boolean {
    return (
      !meta.backgroundColor ||
      !meta.textColor ||
      (meta.backgroundColor === NO_COLORS.backgroundColor &&
        meta.textColor === NO_COLORS.textColor)
    );
  }

  /** The picture's main colour, and black or white for text on it. */
  static async analyzeImageColors(
    url: string
  ): Promise<{ backgroundColor: string; textColor: string }> {
    try {
      const color = findMainColor(await readSmall(url));
      if (color)
        return {
          backgroundColor: toHex(color),
          textColor: readableTextColor(color),
        };
    } catch (error) {
      console.error("The picture's colours could not be read", error);
    }
    return { ...NO_COLORS };
  }
}

export default BackgroundUtil;
