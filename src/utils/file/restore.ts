import { generateSyncRecord } from "../common";
import localforage from "localforage";
import SqlUtil from "./sqlUtil";
import DatabaseService from "../storage/databaseService";
import { CommonTool, ConfigService } from "../core";
import toast from "react-hot-toast";
import i18n from "../../i18n";
import JSZip from "jszip";
import { LocalFileManager } from "./localFile";
import CoverUtil from "./coverUtil";
import { BACKUP_SKIP_CONFIG_KEYS } from "./configUtil";
declare var window: any;

const VALID_COVER_EXTS = new Set(["jpg", "jpeg", "png", "webp", "gif", "bmp"]);

const mergeRecords = (localRecords: any[], backupRecords: any[]): any[] => {
  const recordMap = new Map(localRecords.map((r) => [r.key, r]));
  for (const record of backupRecords) {
    recordMap.set(record.key, record);
  }
  return Array.from(recordMap.values());
};
export const restoreFromBrowser = async (): Promise<
  "success" | "failed" | "cancel"
> => {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".zip";
    input.onchange = async (e: any) => {
      const file: File = e.target.files[0];
      if (!file) {
        resolve("cancel");
        return;
      }
      toast.loading(i18n.t("Restoring..."), {
        id: "backup",
      });
      await new Promise((r) => setTimeout(r, 100));
      try {
        const fileBuffer = await file.arrayBuffer();
        const zip = await JSZip.loadAsync(fileBuffer);
        const isNewBackup = zip.file("config/config.json") !== null;
        if (!isNewBackup) {
          resolve("failed");
          return;
        }
        let failed = false;
        let processedCount = 0;
        const allFiles = Object.keys(zip.files).filter(
          (name) => !zip.files[name].dir
        );
        const totalFiles = allFiles.length;
        const updateProgress = () => {
          processedCount++;
          const percent = Math.round(
            (processedCount / Math.max(totalFiles, 1)) * 100
          );
          toast.loading(i18n.t("Restoring...") + ` (${percent}%)`, {
            id: "backup",
          });
        };
        const configFiles = Object.keys(zip.files).filter(
          (name) => name.startsWith("config/") && !zip.files[name].dir
        );
        for (const fileName of configFiles) {
          try {
            const entryName = fileName.split("/").pop() || "";
            if (entryName === "config.json") {
              const text = await zip.file(fileName)!.async("string");
              if (!text) {
                failed = true;
                break;
              }
              const config = JSON.parse(text);
              for (const key in config) {
                if (typeof config[key] !== "string") {
                  console.warn("Skipping non-string config value:", key);
                  continue;
                }
                if (BACKUP_SKIP_CONFIG_KEYS.includes(key)) {
                  continue;
                }
                ConfigService.setItem(key, config[key]);
              }
            } else if (entryName === "sync.json") {
              const text = await zip.file(fileName)!.async("string");
              if (!text) {
                failed = true;
                break;
              }
              ConfigService.setItem("syncRecord", text);
            } else if (entryName.endsWith(".db")) {
              const buf: ArrayBuffer = await zip
                .file(fileName)!
                .async("arraybuffer");
              const sqlUtil = new SqlUtil();
              const dbName = entryName.split(".")[0];
              const cloudRecords = await sqlUtil.dbBufferToJson(buf, dbName);
              const localRecords = await DatabaseService.getAllRecords(dbName);
              const mergedRecords = mergeRecords(localRecords, cloudRecords);
              await DatabaseService.saveAllRecords(mergedRecords, dbName);
            }
            updateProgress();
          } catch {
            failed = true;
            break;
          }
        }
        if (failed) {
          resolve("failed");
          return;
        }
        const isUseLocal = ConfigService.getItem("isUseLocal") === "yes";
        // Restore book files
        const bookFiles = Object.keys(zip.files).filter(
          (name) => !zip.files[name].dir && name.startsWith("book/")
        );
        await Promise.all(
          bookFiles.map(async (fileName) => {
            try {
              const entryName = fileName.split("/").pop() || "";
              const buf: ArrayBuffer = await zip
                .file(fileName)!
                .async("arraybuffer");
              if (isUseLocal) {
                await LocalFileManager.saveFile(entryName, buf, "book");
              } else {
                const key = entryName.substring(0, entryName.lastIndexOf("."));
                await localforage.setItem(key, buf);
              }
              updateProgress();
            } catch {
              failed = true;
            }
          })
        );
        // Restore cover files
        const coverFiles = Object.keys(zip.files).filter(
          (name) => !zip.files[name].dir && name.startsWith("cover/")
        );
        await Promise.all(
          coverFiles.map(async (fileName) => {
            try {
              const entryName = fileName.split("/").pop() || "";
              const buf: ArrayBuffer = await zip
                .file(fileName)!
                .async("arraybuffer");
              if (isUseLocal) {
                await LocalFileManager.saveFile(entryName, buf, "cover");
              } else {
                const ext = entryName.split(".").reverse()[0];
                if (!VALID_COVER_EXTS.has(ext.toLowerCase())) {
                  throw new Error("Invalid cover format");
                }
                const base64Str = CommonTool.arrayBufferToBase64(buf);
                const base64 = `data:image/${ext};base64,${base64Str}`;
                await CoverUtil.saveCover(entryName, base64);
              }
              updateProgress();
            } catch {
              failed = true;
            }
          })
        );
        resolve(failed ? "failed" : "success");
      } catch (error) {
        console.error("restoreFromBrowser error:", error);
        resolve("failed");
      }
    };
    input.click();
  });
};

/** Restores the library from a backup file the user picks. */
export const restore = async (
  _service = "local"
): Promise<"success" | "failed" | "cancel"> => {
  let restoreRes = await restoreFromBrowser();
  if (restoreRes !== "cancel") {
    await generateSyncRecord();
  }
  return restoreRes;
};
