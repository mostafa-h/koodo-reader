import { CommonTool } from "../core";

/** The type and content of a base64 data URL, or null when it isn't one. */
export const readDataUrl = (
  url: string
): { type: string; data: ArrayBuffer } | null => {
  const match = /^data:([^;,]*)[^,]*;base64,/i.exec(url || "");
  if (!match) return null;
  try {
    return {
      type: match[1].toLowerCase(),
      data: CommonTool.base64ToArrayBuffer(url.slice(match[0].length)),
    };
  } catch {
    return null;
  }
};

export const makeDataUrl = (type: string, data: ArrayBuffer) =>
  `data:${type};base64,${CommonTool.arrayBufferToBase64(data)}`;

/** `image/svg+xml` → `svg`. */
export const typeEnding = (type: string) =>
  type.split("/")[1]?.split(/[+;]/)[0].toLowerCase() || "";

/** The other way round, for a picture's file name or ending. */
export const imageType = (fileName: string) => {
  const ending = fileName.split(".").pop()!.toLowerCase();
  if (ending === "jpg") return "image/jpeg";
  return ending.startsWith("svg") ? "image/svg+xml" : `image/${ending}`;
};

export const blobToDataUrl = async (blob: Blob): Promise<string> =>
  makeDataUrl(
    blob.type || "application/octet-stream",
    await blob.arrayBuffer()
  );
