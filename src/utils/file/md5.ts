import CryptoJS from "crypto-js";

const PART = 4 * 1024 * 1024;

/** The MD5 checksum of a file, in hex. */
export const calculateFileMD5 = async (file: Blob): Promise<string> => {
  const hash = CryptoJS.algo.MD5.create();
  for (let at = 0; at < file.size; at += PART) {
    const part = await file.slice(at, at + PART).arrayBuffer();
    hash.update(CryptoJS.lib.WordArray.create(part as any));
  }
  return hash.finalize().toString();
};
