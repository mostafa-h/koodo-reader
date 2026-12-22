import { saveAs } from "file-saver";
import { hasNativeFolder, saveWithAndroid } from "../mobile/nativeFolder";

/**
 * Gives the user a file to keep: a download, or in the Android app, whose
 * webview can't download, a place chosen in Android's save screen. Throws
 * when the file could not be written.
 */
export const saveFile = async (
  content: Blob,
  name: string
): Promise<"success" | "cancel"> => {
  if (hasNativeFolder())
    return (await saveWithAndroid(content, name)) ? "success" : "cancel";
  saveAs(content, name);
  return "success";
};
