/**
 * How the reading timer learns that a reader is closing, for both readers.
 * The desktop app waits for "reader-close-ready" before closing a reader
 * window or tab, so time read is saved first.
 */
import { isElectron } from "react-device-detect";

declare var window: any;

export const createReadingPlatform = () =>
  isElectron
    ? {
        registerUnloadHandler(callback: () => void): () => void {
          const ipcRenderer = window.electronAPI;
          // Separate reader window close
          ipcRenderer.on("before-reader-close", callback);
          // In-app tab (WebContentsView) close
          ipcRenderer.on("before-tab-close", callback);
          return () => {
            ipcRenderer.removeListener("before-reader-close", callback);
            ipcRenderer.removeListener("before-tab-close", callback);
          };
        },
        onBeforeClose(): void {
          const ipcRenderer = window.electronAPI;
          // Reply to whichever close signal is active
          ipcRenderer.send("reader-close-ready");
          ipcRenderer.send("tab-close-ready");
        },
      }
    : {
        registerUnloadHandler(callback: () => void): () => void {
          window.addEventListener("beforeunload", callback);
          return () => window.removeEventListener("beforeunload", callback);
        },
      };
