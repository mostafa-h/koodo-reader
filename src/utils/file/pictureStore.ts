import localforage from "localforage";
import { isFolderMode } from "../storage/databaseService";
import { imageType, makeDataUrl, readDataUrl, typeEnding } from "./dataUrl";
import {
  deleteNamedFiles,
  filesNamed,
  LocalFileManager,
  saveNamedFile,
} from "./localFile";

/** A picture's file ending and content. Fails when it isn't one. */
export const readPicture = (url: string) => {
  const content = readDataUrl(url);
  if (!content) throw new Error("Not a picture");
  const extension = typeEnding(content.type) || "png";
  return {
    extension: extension === "jpeg" ? "jpg" : extension,
    arrayBuffer: content.data,
  };
};

/**
 * Pictures that go with the library, as data URLs. Inside the app under
 * `<kind>_<name>`; in a library folder as files `<kind>/<name>.<ending>`.
 */
export const pictureStore = (kind: "background" | "catalog") => {
  const storageKey = (name: string) => `${kind}_${name}`;
  return {
    /** Fails when the picture could not be stored. */
    async save(name: string, url: string): Promise<void> {
      if (!isFolderMode()) {
        await localforage.setItem(storageKey(name), url);
        return;
      }
      const { extension, arrayBuffer } = readPicture(url);
      await saveNamedFile(name, extension, arrayBuffer, kind);
    },

    /** "" when there is no such picture. */
    async load(name: string, extension?: string): Promise<string> {
      if (!isFolderMode())
        return (await localforage.getItem<string>(storageKey(name))) || "";
      const file = extension
        ? `${name}.${extension}`
        : (await filesNamed(name, kind))[0];
      const data = file && (await LocalFileManager.readFile(file, kind));
      return data ? makeDataUrl(imageType(file), data) : "";
    },

    async remove(name: string): Promise<void> {
      if (isFolderMode()) await deleteNamedFiles(name, kind);
      else await localforage.removeItem(storageKey(name));
    },
  };
};
