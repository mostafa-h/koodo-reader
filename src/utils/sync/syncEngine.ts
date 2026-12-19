import localforage from "localforage";
import { mergeRecords, type RemoteEntry, type SnapshotEntry } from "./merge";
import {
  addTime,
  applyRecordChanges,
  buildBookIndex,
  canApplyRecord,
  collectLocalRecords,
  emptyTimeTable,
  keepsValue,
  mapTimeKeys,
  readLocalTime,
  subtractTime,
  writeLocalTime,
  type BookIndex,
  type TimeTable,
} from "./records";
import { getSyncSettings, isSyncConfigured, updateSyncSettings, type SyncSettings } from "./syncConfig";
import { WebDavClient, WebDavError } from "./webdav";

/**
 * One sync run: read the server file, merge it with this device's data,
 * write the changes here, and upload the result. The upload only replaces
 * the file if nobody else wrote it in between; otherwise the run starts over.
 */

export const SYNC_FILE = "sync.json";
const FORMAT = "ebuck-reader-sync";
const SNAPSHOT_KEY = "ebuckSyncSnapshot";
const MAX_ATTEMPTS = 3;

interface SyncFile {
  format: string;
  version: number;
  updatedAt: number;
  records: Record<string, RemoteEntry>;
}

interface Snapshot {
  /** Server address it belongs to; a new address starts fresh. */
  target: string;
  records: Record<string, SnapshotEntry>;
  /** Other devices' reading time last added here (local keys). */
  others: TimeTable;
}

export interface SyncResult {
  uploaded: number;
  downloaded: number;
}

export interface SyncHooks {
  /** Reload lists in the app after data changed. */
  refresh?: () => Promise<void> | void;
  now?: () => number;
}

const targetOf = (s: SyncSettings) => `${s.url.replace(/\/+$/, "")}|${s.username}|${s.folder}`;

/**
 * A new server starts with no records. The other devices' reading time last
 * added here is kept, though: it is still in this device's totals, and must
 * not be uploaded as this device's own.
 */
const loadSnapshot = async (target: string): Promise<Snapshot> => {
  const stored = (await localforage.getItem<Snapshot>(SNAPSHOT_KEY)) || null;
  const others = stored?.others || emptyTimeTable();
  if (stored && stored.target === target) return { target, records: stored.records || {}, others };
  return { target, records: {}, others };
};

/** Forgets what was synced, e.g. after turning sync off (see loadSnapshot). */
export const resetSyncState = async () => {
  const stored = (await localforage.getItem<Snapshot>(SNAPSHOT_KEY)) || null;
  await localforage.setItem(SNAPSHOT_KEY, {
    target: "",
    records: {},
    others: stored?.others || emptyTimeTable(),
  } as Snapshot);
};

const parseFile = (text: string | null): SyncFile => {
  if (!text) return { format: FORMAT, version: 1, updatedAt: 0, records: {} };
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new WebDavError("The sync file on the server is damaged.");
  }
  if (!data || data.format !== FORMAT || typeof data.records !== "object") {
    throw new WebDavError("The sync folder holds a file that isn't from ebuck readeer.");
  }
  if (data.version > 1) {
    throw new WebDavError("The sync file was written by a newer version of the app. Update this app first.");
  }
  return data;
};

/** Reading time this device adds: its own share, as `time:<device>`. */
const timeRecord = (settings: SyncSettings, own: TimeTable, index: BookIndex) => ({
  name: settings.deviceName,
  ...mapTimeKeys(own, (key) => index.keyToId.get(key)),
});

/** Sum of the other devices' reading time, with local keys. */
const othersTime = (remote: Record<string, RemoteEntry>, deviceId: string, index: BookIndex) => {
  let total = emptyTimeTable();
  for (const [id, entry] of Object.entries(remote)) {
    if (!id.startsWith("time:") || id === "time:" + deviceId || entry.d || !entry.v) continue;
    const table: TimeTable = {
      readingTime: entry.v.readingTime || {},
      readingStats: entry.v.readingStats || {},
    };
    total = addTime(total, mapTimeKeys(table, (bid) => index.idToKey.get(bid)));
  }
  return total;
};

const syncOnce = async (settings: SyncSettings, hooks: SyncHooks): Promise<SyncResult | "retry"> => {
  const now = (hooks.now || Date.now)();
  const client = new WebDavClient(settings);
  const path = `${settings.folder}/${SYNC_FILE}`;
  const target = targetOf(settings);

  let { text, etag } = await client.read(path);
  if (text === null) {
    await client.ensureFolder(settings.folder);
    ({ text, etag } = await client.read(path));
  }
  const file = parseFile(text);
  const snapshot = await loadSnapshot(target);
  const index = await buildBookIndex();

  const localTime = readLocalTime();
  const own = subtractTime(localTime, snapshot.others);
  const local = await collectLocalRecords(index, snapshot.records);
  local["time:" + settings.deviceId] = timeRecord(settings, own, index);

  const canApply = canApplyRecord(index);
  const result = mergeRecords({
    local,
    snapshot: snapshot.records,
    remote: file.records,
    now,
    canApply: (id, value) => (id.startsWith("time:") ? false : canApply(id, value)),
    keepValue: keepsValue,
  });

  const changed = result.uploaded > 0 || text === null;
  if (changed) {
    const body: SyncFile = { format: FORMAT, version: 1, updatedAt: now, records: result.remote };
    const written = await client.write(path, JSON.stringify(body), text === null ? null : etag);
    if (!written) return "retry";
  }

  // The server now holds our data; write theirs here.
  await applyRecordChanges(index, result.apply);
  const others = othersTime(result.remote, settings.deviceId, index);
  const timeChanged = JSON.stringify(others) !== JSON.stringify(snapshot.others);
  if (timeChanged) writeLocalTime(addTime(own, others));
  await localforage.setItem(SNAPSHOT_KEY, { target, records: result.snapshot, others } as Snapshot);

  if (result.apply.length || timeChanged) await hooks.refresh?.();
  return { uploaded: result.uploaded, downloaded: result.apply.length };
};

let running: Promise<SyncResult> | null = null;

/** Runs a sync; a call while one is running waits for that one. */
export const runSync = (hooks: SyncHooks = {}): Promise<SyncResult> => {
  if (running) return running;
  running = (async () => {
    const settings = getSyncSettings();
    if (!isSyncConfigured(settings)) throw new WebDavError("Sync isn't set up yet.");
    try {
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const result = await syncOnce(settings, hooks);
        if (result === "retry") continue;
        updateSyncSettings({ lastStatus: { time: Date.now(), ok: true, ...result } });
        return result;
      }
      throw new WebDavError("Another device kept changing the sync file. Try again in a moment.");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      updateSyncSettings({ lastStatus: { time: Date.now(), ok: false, message } });
      throw error;
    }
  })().finally(() => {
    running = null;
  });
  return running;
};

export const isSyncRunning = () => running !== null;
