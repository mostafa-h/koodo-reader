import { useAppStore } from "../../store/useAppStore";
import { getSyncSettings, isSyncConfigured } from "./syncConfig";
import { runSync, type SyncResult } from "./syncEngine";

/** Reloads the lists that sync can change. */
const refreshApp = async () => {
  const store = useAppStore.getState();
  await store.handleFetchBooks();
  await store.handleFetchNotes();
  await store.handleFetchBookmarks();
  window.dispatchEvent(new Event("ebuck-catalog-change"));
};

/** Sync started by the user; errors are thrown to the caller. */
export const syncNow = (): Promise<SyncResult> => runSync({ refresh: refreshApp });

/** Sync in the background, if turned on; failures only show in settings. */
export const autoSync = async () => {
  const settings = getSyncSettings();
  if (!isSyncConfigured(settings) || !settings.autoSync) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  try {
    await syncNow();
  } catch (error) {
    console.warn("Sync failed:", error);
  }
};
