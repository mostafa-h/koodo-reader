/*
 * fetch() for requests to other sites (OPDS catalogs, covers, downloads).
 *
 * In the Tauri app the request goes through the native HTTP plugin, because
 * most catalogs send no CORS headers and the webview would block them. The
 * Electron app adds CORS headers itself (main.js), and the plain web build
 * can only reach catalogs that allow it.
 */
export const isTauri = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export const httpFetch = async (
  url: string,
  init: RequestInit = {}
): Promise<Response> => {
  if (isTauri()) {
    const { fetch: tauriFetch } = await import("@tauri-apps/plugin-http");
    return tauriFetch(url, init);
  }
  return fetch(url, init);
};
