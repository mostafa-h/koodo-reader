import { simpleDecrypt, simpleEncrypt } from "../core/commonTool";
import type { WebDavAccount } from "./webdav";

/**
 * Sync settings for this device. Stored in localStorage under its own key,
 * which is not included in backups or synced itself.
 */
export interface SyncStatus {
  time: number;
  ok: boolean;
  message?: string;
  uploaded?: number;
  downloaded?: number;
}

export interface SyncSettings extends WebDavAccount {
  /** Folder inside the WebDAV address where the sync file lives. */
  folder: string;
  /** Sync when the app starts and after reading. */
  autoSync: boolean;
  deviceId: string;
  deviceName: string;
  lastStatus?: SyncStatus;
}

const KEY = "ebuckSyncSettings";
const CHANGE_EVENT = "ebuck-sync-change";
export const DEFAULT_FOLDER = "ebuck-reader";

const guessDeviceName = () => {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (/Android/i.test(ua)) return "Android";
  if (/iPhone|iPad/i.test(ua)) return "iOS";
  if (/Windows/i.test(ua)) return "Windows";
  if (/Mac OS/i.test(ua)) return "Mac";
  if (/Linux/i.test(ua)) return "Linux";
  return "Device";
};
const newDeviceId = () =>
  "dev-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);

export const getSyncSettings = (): SyncSettings => {
  let stored: any = {};
  try {
    stored = JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch {
    stored = {};
  }
  const deviceId = stored.deviceId || newDeviceId();
  const settings: SyncSettings = {
    url: stored.url || "",
    username: stored.username || "",
    // Obfuscated so it isn't readable at a glance. This is not encryption.
    password: stored.password ? simpleDecrypt(stored.password, deviceId) : "",
    folder: stored.folder ?? DEFAULT_FOLDER,
    autoSync: stored.autoSync !== false,
    deviceId,
    deviceName: stored.deviceName || guessDeviceName(),
    lastStatus: stored.lastStatus,
  };
  if (!stored.deviceId) saveSyncSettings(settings, true);
  return settings;
};

export const saveSyncSettings = (settings: SyncSettings, silent = false) => {
  const { password, ...rest } = settings;
  localStorage.setItem(
    KEY,
    JSON.stringify({ ...rest, password: password ? simpleEncrypt(password, settings.deviceId) : "" })
  );
  if (!silent) window.dispatchEvent(new Event(CHANGE_EVENT));
};

export const updateSyncSettings = (patch: Partial<SyncSettings>) =>
  saveSyncSettings({ ...getSyncSettings(), ...patch });

export const isSyncConfigured = (settings = getSyncSettings()) =>
  !!settings.url && !!settings.username;

/** Removes the login; the device id stays so this device keeps its identity. */
export const clearSyncAccount = () =>
  updateSyncSettings({ url: "", username: "", password: "", lastStatus: undefined });

export const onSyncSettingsChange = (handler: () => void) => {
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
};
