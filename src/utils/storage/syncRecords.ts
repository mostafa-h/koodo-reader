/** Marks in the settings that tell sync what changed, and when. */
import { ConfigService } from "../core";

type Operation = "save" | "update" | "delete";

/** Marks records of a table. All at once: every mark is in one setting. */
export const markRecords = (
  table: string,
  keys: string[],
  operation: Operation
) => {
  if (!keys.length) return;
  const all = ConfigService.getAllSyncRecord();
  const time = Date.now();
  for (const key of keys) {
    const id = ConfigService.syncRecordId({
      type: "database",
      catergory: "sqlite",
      name: table,
      key,
    });
    all[id] = { operation, time };
  }
  ConfigService.setAllSyncRecord(all);
};
