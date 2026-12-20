/**
 * Reading progress sync with a KOReader sync server ("kosync").
 *
 * Open replacement for Koodo's closed KOReaderUtil. It speaks the same
 * protocol and stores the same data, so existing settings keep working:
 * - the server login in `thirdpartyToken.koReaderSyncConfig`
 *   ({ serverUrl, username, passwordHash }),
 * - the KOReader document id of each book in `koreaderBooks[bookKey].document`,
 * - the progress itself in `recordLocation[bookKey]` (xpath, percentage, timestamp).
 *
 * Protocol: https://github.com/koreader/koreader-sync-server
 */
import CryptoJS from "crypto-js";
import { ConfigService } from "../core";

const DEVICE_NAME = "Koodo Reader";
const ACCEPT = "application/vnd.koreader.v1+json";

export interface KOReaderSyncConfig {
  serverUrl: string;
  username: string;
  /** MD5 of the password, as the kosync protocol expects. */
  passwordHash: string;
}

export interface KOReaderProgress {
  document: string;
  percentage: number;
  progress: string;
  device?: string;
  device_id?: string;
  timestamp?: number;
}

export interface KOReaderSyncSummary {
  checkedBooks: number;
  matchedBooks: number;
  pulledBooks: number;
  pushedBooks: number;
  skippedBooks: number;
}

interface BookLike {
  key: string;
  name: string;
}

/** Works out a book's KOReader document id (its partial MD5). */
export type DocumentIdFn = (book: any) => Promise<string | null | undefined>;

export class KOReaderRequestError extends Error {
  status: number;
  code?: number;
  body: unknown;
  constructor(message: string, status: number, code?: number, body?: unknown) {
    super(message);
    this.name = "KOReaderRequestError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** Adds https:// when no scheme is given and drops trailing slashes. */
export const normalizeServerUrl = (url: string): string => {
  const trimmed = (url || "").trim();
  if (!trimmed) return "";
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return withScheme.replace(/\/+$/, "");
};

/** Progress as a 0–1 fraction; values from 1 to 100 are read as percent. */
export const normalizePercentage = (value: unknown): number => {
  const number = typeof value === "number" ? value : parseFloat(String(value ?? "0"));
  if (!isFinite(number) || isNaN(number)) return 0;
  if (number > 1 && number <= 100) return Math.min(Math.max(number / 100, 0), 1);
  return Math.min(Math.max(number, 0), 1);
};

const nowInSeconds = () => Math.floor(Date.now() / 1000);

const request = async (url: string, init: RequestInit = {}): Promise<any> => {
  const response = await fetch(url, init);
  if (!response.ok) {
    let body: any = null;
    try {
      body = await response.clone().json();
    } catch {
      try {
        body = await response.text();
      } catch {
        body = null;
      }
    }
    const message =
      body?.message ||
      body?.error ||
      body?.msg ||
      (typeof body === "string" ? body : "") ||
      response.statusText ||
      "Request failed";
    console.error(`[KOReader] HTTP ${response.status} error: ${message}`, body ?? "(no body)");
    throw new KOReaderRequestError(message, response.status, body?.code, body);
  }
  if (response.status === 204) return {};
  return response.json();
};

const authHeaders = (config: KOReaderSyncConfig) => ({
  Accept: ACCEPT,
  "Content-Type": "application/json",
  "x-auth-user": config.username,
  "x-auth-key": config.passwordHash,
});

export const authUser = (config: KOReaderSyncConfig) =>
  request(`${config.serverUrl}/users/auth`, {
    method: "GET",
    headers: authHeaders(config),
  });

export const createUser = (config: KOReaderSyncConfig) =>
  request(`${config.serverUrl}/users/create`, {
    method: "POST",
    headers: { Accept: ACCEPT, "Content-Type": "application/json" },
    body: JSON.stringify({ username: config.username, password: config.passwordHash }),
  });

export const getBookProgress = async (
  config: KOReaderSyncConfig,
  documentId: string
): Promise<KOReaderProgress | null> => {
  const data = await request(
    `${config.serverUrl}/syncs/progress/${encodeURIComponent(documentId)}`,
    { method: "GET", headers: authHeaders(config) }
  );
  if (!data || Object.keys(data).length === 0) return null;
  return {
    document: documentId,
    percentage: normalizePercentage(data.percentage),
    progress: data.progress || "",
    device: data.device || "",
    device_id: data.device_id || "",
    timestamp: data.timestamp || 0,
  };
};

export const updateBookProgress = (config: KOReaderSyncConfig, progress: KOReaderProgress) =>
  request(`${config.serverUrl}/syncs/progress`, {
    method: "PUT",
    headers: authHeaders(config),
    body: JSON.stringify({
      document: progress.document,
      percentage: progress.percentage,
      progress: progress.progress,
      device: progress.device || DEVICE_NAME,
      device_id: progress.device_id || "",
      timestamp: progress.timestamp || nowInSeconds(),
    }),
  });

/** The saved server login, or null when it is missing or incomplete. */
export const getKOReaderSyncConfig = (): KOReaderSyncConfig | null => {
  let saved: any;
  try {
    saved = ConfigService.getObjectConfig("koReaderSyncConfig", "thirdpartyToken", {});
  } catch (error) {
    console.error("[KOReader] Failed to read koReaderSyncConfig:", error);
    return null;
  }
  if (!saved || typeof saved !== "object") return null;
  const serverUrl = normalizeServerUrl(saved.serverUrl || "");
  const username = (saved.username || "").trim();
  const passwordHash = (saved.passwordHash || "").trim();
  if (!serverUrl || !username || !passwordHash) return null;
  return { serverUrl, username, passwordHash };
};

const isAlreadyExistsError = (error: unknown) =>
  error instanceof KOReaderRequestError &&
  (error.code === 2002 || (error.message || "").toLowerCase().includes("already exists"));

/**
 * Checks the login against the server and returns the config to save.
 * If the user doesn't exist yet it is registered, as KOReader itself does.
 * Pass `passwordHash` instead of `password` to re-check a saved login.
 */
export const verifyAndBuildKOReaderSyncConfig = async (input: {
  serverUrl: string;
  username: string;
  password?: string;
  passwordHash?: string;
}): Promise<KOReaderSyncConfig> => {
  const password = (input.password || "").trim();
  const config: KOReaderSyncConfig = {
    serverUrl: normalizeServerUrl(input.serverUrl),
    username: (input.username || "").trim(),
    passwordHash: password ? CryptoJS.MD5(password).toString() : (input.passwordHash || "").trim(),
  };
  if (!config.serverUrl || !config.username || !config.passwordHash) {
    throw new Error("Please fill in all fields");
  }
  try {
    await authUser(config);
    return config;
  } catch (authError) {
    try {
      await createUser(config);
      await authUser(config);
      return config;
    } catch (createError) {
      // The account exists, so the password was wrong: report the login error.
      if (isAlreadyExistsError(createError)) throw authError;
      throw createError;
    }
  }
};

const getDocumentId = async (book: BookLike, documentIdFn: DocumentIdFn) => {
  const saved = ConfigService.getObjectConfig(book.key, "koreaderBooks", {}) || {};
  if (saved.document) return saved.document as string;
  const documentId = await documentIdFn(book);
  if (!documentId) return null;
  ConfigService.setObjectConfig(book.key, { ...saved, document: documentId }, "koreaderBooks");
  return documentId;
};

/**
 * Syncs the progress of every book that has a KOReader position (xpath):
 * the newer side wins, by timestamp. Books without a position are skipped.
 */
export const syncKOReaderProgress = async (options: {
  books: BookLike[];
  documentId: DocumentIdFn;
  deviceId: string;
}): Promise<KOReaderSyncSummary> => {
  const config = getKOReaderSyncConfig();
  if (!config) throw new Error("Please configure the KOReader sync server first");
  await authUser(config);

  const summary: KOReaderSyncSummary = {
    checkedBooks: 0,
    matchedBooks: 0,
    pulledBooks: 0,
    pushedBooks: 0,
    skippedBooks: 0,
  };

  for (const book of options.books) {
    try {
      summary.checkedBooks++;
      const local = ConfigService.getObjectConfig(book.key, "recordLocation", {}) || {};
      if (!local.xpath) {
        summary.skippedBooks++;
        continue;
      }
      const documentId = await getDocumentId(book, options.documentId);
      if (!documentId) {
        console.error(`[KOReader] Skipping "${book.name}": no document id`);
        summary.skippedBooks++;
        continue;
      }
      const remote = await getBookProgress(config, documentId);
      const remoteTime = remote?.timestamp || 0;
      const localTime = local.timestamp || 0;

      if (remote) {
        summary.matchedBooks++;
        if (remoteTime > localTime) {
          ConfigService.setObjectConfig(
            book.key,
            {
              ...local,
              percentage: remote.percentage.toString(),
              xpath: remote.progress,
              timestamp: remote.timestamp || nowInSeconds(),
            },
            "recordLocation"
          );
          summary.pulledBooks++;
          continue;
        }
        if (remoteTime === localTime) {
          summary.skippedBooks++;
          continue;
        }
      }

      await updateBookProgress(config, {
        document: documentId,
        percentage: normalizePercentage(local.percentage),
        progress: local.xpath,
        device: DEVICE_NAME,
        device_id: options.deviceId,
        timestamp: local.timestamp || nowInSeconds(),
      });
      summary.pushedBooks++;
    } catch (error) {
      console.error(`[KOReader] Error syncing "${book.name}" (key: ${book.key}):`, error);
      summary.skippedBooks++;
    }
  }
  return summary;
};
