/** The whole library in one zip file, the same with and without a folder. */
import JSZip from "jszip";
import { loadKeptCovers } from "../catalog/keptCovers";
import DatabaseService from "../storage/databaseService";
import { TABLES } from "../storage/tableFile";
import { CommonTool } from "../core";
import BackgroundUtil from "./backgroundUtil";
import BookUtil from "./bookUtil";
import ConfigUtil from "./configUtil";
import CoverUtil from "./coverUtil";
import FontUtil from "./fontUtil";
import { readPicture } from "./pictureStore";
import { saveFile } from "./saveFile";

/** A file that can't be read is left out; the rest is still worth keeping. */
const orNothing = async (work: () => Promise<void>) => {
  try {
    await work();
  } catch (error) {
    console.error("A file was left out of the backup", error);
  }
};

const addMedia = async (zip: JSZip) => {
  for (const book of await DatabaseService.readAllRecords("books")) {
    await orNothing(async () => {
      const data = await BookUtil.fetchBook(book.key, book.format);
      if (data)
        zip.file(`book/${book.key}.${book.format.toLowerCase()}`, data);
    });
    await orNothing(async () => {
      const url = await CoverUtil.getCover(book);
      if (!url) return;
      const { arrayBuffer, extension } =
        await CoverUtil.convertCoverBase64(url);
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
      zip.file(`cover/${book.key}.${extension}`, arrayBuffer);
    });
  }
  for (const id of BackgroundUtil.getImageIds())
    await orNothing(async () => {
      const meta = BackgroundUtil.getImageMeta(id);
      const url = await BackgroundUtil.loadImage(id, meta?.extension);
      if (!url) return;
      const { arrayBuffer, extension } = BackgroundUtil.convertDataUrl(url);
      zip.file(
        `background/${id}.${meta?.extension || extension}`,
        arrayBuffer
      );
    });
  for (const key of FontUtil.getFontIds())
    await orNothing(async () => {
      const data = await FontUtil.loadFontArrayBuffer(key);
      if (data)
        zip.file(`font/${key}.${FontUtil.getFontMeta(key)?.type || "ttf"}`, data);
    });
  for await (const { name, picture } of loadKeptCovers())
    await orNothing(async () => {
      const { arrayBuffer, extension } = readPicture(picture);
      zip.file(`catalog/${name}.${extension}`, arrayBuffer);
    });
};

/** Fails when a table can't be read. */
export const backupFromStorage = async (): Promise<Blob> => {
  const zip = new JSZip();
  for (const table of TABLES)
    zip.file(`config/${table}.db`, await DatabaseService.getDbBuffer(table), {
      compression: "DEFLATE",
    });
  zip.file("config/config.json", JSON.stringify(ConfigUtil.dumpConfig("config")));
  zip.file("config/sync.json", JSON.stringify(ConfigUtil.dumpConfig("sync")));
  await addMedia(zip);
  return zip.generateAsync({
    type: "blob",
    mimeType: CommonTool.getMimeType("zip"),
  });
};

export const backup = async (): Promise<"success" | "failed" | "cancel"> => {
  try {
    const now = new Date();
    const day = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
    return await saveFile(
      await backupFromStorage(),
      `ebuck-readeer-backup-${day}-${now.getTime()}.zip`
    );
  } catch (error) {
    console.error("The backup failed", error);
    return "failed";
  }
};
