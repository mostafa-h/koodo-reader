import { httpFetch } from "../opds/httpFetch";
import { arrayBufferToBase64 } from "../core/commonTool";

/**
 * A minimal WebDAV client: just what sync needs (read, write and create a
 * folder). In the Tauri app requests go through the native HTTP plugin, so
 * servers don't need to allow cross-origin requests.
 */
export interface WebDavAccount {
  /** Folder URL, e.g. https://dav.example.com/remote.php/dav/files/me/ */
  url: string;
  username: string;
  password: string;
}

export class WebDavError extends Error {
  constructor(
    message: string,
    public status = 0
  ) {
    super(message);
  }
}

export interface ReadResult {
  /** null when the file does not exist yet. */
  text: string | null;
  etag: string | null;
}

const joinUrl = (base: string, path: string) =>
  base.replace(/\/+$/, "") + "/" + path.split("/").map(encodeURIComponent).join("/");

export const describeStatus = (status: number) => {
  if (status === 401) return "The server rejected the username or password.";
  if (status === 403) return "The server doesn't allow access to this folder.";
  if (status === 404) return "The folder wasn't found. Check the address.";
  if (status === 405) return "This address doesn't accept WebDAV requests.";
  if (status === 507) return "The storage is full.";
  if (status >= 500) return `The server had a problem (${status}). Try again later.`;
  return `Unexpected response from the server (${status}).`;
};

export class WebDavClient {
  constructor(private account: WebDavAccount) {}

  private headers(extra: Record<string, string> = {}) {
    const credentials = new TextEncoder().encode(
      `${this.account.username}:${this.account.password}`
    );
    return {
      Authorization: "Basic " + arrayBufferToBase64(credentials.buffer as ArrayBuffer),
      ...extra,
    };
  }

  private async request(method: string, path: string, init: RequestInit = {}) {
    const url = joinUrl(this.account.url, path);
    try {
      return await httpFetch(url, {
        ...init,
        method,
        headers: this.headers((init.headers as Record<string, string>) || {}),
        cache: "no-store",
      });
    } catch (error) {
      throw new WebDavError(
        "Couldn't reach the server. Check the address and your connection." +
          (error instanceof Error && error.message ? ` (${error.message})` : "")
      );
    }
  }

  /** Checks the address and login by listing the folder. */
  async test(): Promise<void> {
    const response = await this.request("PROPFIND", "", {
      headers: { Depth: "0", "Content-Type": "application/xml" },
      body: '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/></d:prop></d:propfind>',
    });
    if (response.status !== 207 && !response.ok) {
      throw new WebDavError(describeStatus(response.status), response.status);
    }
  }

  async read(path: string): Promise<ReadResult> {
    const response = await this.request("GET", path);
    if (response.status === 404) return { text: null, etag: null };
    if (!response.ok) throw new WebDavError(describeStatus(response.status), response.status);
    return { text: await response.text(), etag: response.headers.get("ETag") };
  }

  /**
   * Writes a file. With `etag`, the write fails (returns false) if the file
   * changed since it was read; with `etag === null`, it fails if the file
   * now exists. Servers that ignore these headers just write.
   */
  async write(path: string, body: string, etag?: string | null): Promise<boolean> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (etag) headers["If-Match"] = etag;
    else if (etag === null) headers["If-None-Match"] = "*";
    const response = await this.request("PUT", path, { headers, body });
    if (response.status === 412) return false;
    if (!response.ok) throw new WebDavError(describeStatus(response.status), response.status);
    return true;
  }

  /** Creates a folder; fine if it already exists. */
  async ensureFolder(path: string): Promise<void> {
    const response = await this.request("MKCOL", path);
    // 201 created, 405 already exists (some servers say 301 or 409 for that).
    if ([200, 201, 204, 301, 405].includes(response.status)) return;
    if (response.status === 409) return;
    throw new WebDavError(describeStatus(response.status), response.status);
  }
}
