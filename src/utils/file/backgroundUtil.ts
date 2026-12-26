/** Background pictures the user added. */
import { ConfigService } from "../core";
import { findMainColor, readableTextColor, readSmall } from "./mainColor";
import { pictureStore, readPicture } from "./pictureStore";

export interface BackgroundMeta {
  id: string;
  name: string;
  extension: string;
  textColor?: string;
  backgroundColor?: string;
}

const LIST = "backgroundList";
const DETAILS = "customBackgrounds";
const store = pictureStore("background");

const toHex = (rgb: number[]) =>
  "#" + rgb.map((value) => value.toString(16).padStart(2, "0")).join("");

/** For pictures that can't be read. Earlier versions stored it for every one. */
const NO_COLORS = { backgroundColor: "#ffffff", textColor: "#000000" };

class BackgroundUtil {
  static convertDataUrl = readPicture;

  /** Fails when the picture could not be stored. */
  static saveImage(id: string, url: string): Promise<void> {
    return store.save(id, url);
  }

  /** A data URL, or "" when there is no such picture. */
  static loadImage(id: string, extension?: string): Promise<string> {
    return store.load(id, extension);
  }

  static deleteImage(id: string): Promise<void> {
    return store.remove(id);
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
