/**
 * Pure merge step of sync. No storage or network here, so it can be
 * tested on its own.
 *
 * Each piece of synced data is a record with an id (e.g. "note:123").
 * Every side keeps, per record, the time of its last change; the newer
 * change wins. Deletions are kept as tombstones so they spread too.
 */

/** A record as stored on the server. */
export interface RemoteEntry {
  v?: any;
  /** Time of the change (ms). */
  t: number;
  /** Set when the record was deleted. */
  d?: true;
}

/** What this device remembers about a record after the last sync. */
export interface SnapshotEntry {
  /** Hash of the value as it was then. */
  h?: string;
  t: number;
  d?: true;
  /** Known from the server but not applied here (e.g. its book is missing). */
  pending?: true;
  /** The value, kept for records that must be rebuilt with it. */
  v?: any;
}

export interface MergeInput {
  /** Current values on this device, by record id. */
  local: Record<string, any>;
  /** State after the previous sync. */
  snapshot: Record<string, SnapshotEntry>;
  /** Records on the server. */
  remote: Record<string, RemoteEntry>;
  now: number;
  /** Whether a server value can be written on this device. */
  canApply: (id: string, value: any) => boolean;
  /** Ids whose value is kept in the snapshot. */
  keepValue?: (id: string) => boolean;
}

export interface LocalChange {
  id: string;
  /** New value; absent when the record is deleted. */
  value?: any;
  deleted?: boolean;
}

export interface MergeResult {
  remote: Record<string, RemoteEntry>;
  snapshot: Record<string, SnapshotEntry>;
  /** Changes to write on this device. */
  apply: LocalChange[];
  /** Number of records this device changed on the server. */
  uploaded: number;
}

/** Stable JSON: object keys sorted, so equal values hash the same. */
export const stableStringify = (value: any): string => {
  if (value === undefined) return "null";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
  const keys = Object.keys(value)
    .filter((k) => value[k] !== undefined)
    .sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + stableStringify(value[k])).join(",") + "}";
};

/** Short non-cryptographic hash (FNV-1a, 2 × 32 bit) of a value. */
export const hashValue = (value: any): string => {
  const text = stableStringify(value);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ c, 2246822519);
  }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36) + text.length.toString(36);
};

interface Side {
  value?: any;
  hash?: string;
  t: number;
  deleted?: boolean;
}

export const mergeRecords = ({
  local,
  snapshot,
  remote,
  now,
  canApply,
  keepValue = () => false,
}: MergeInput): MergeResult => {
  const out: MergeResult = { remote: {}, snapshot: {}, apply: [], uploaded: 0 };
  const ids = new Set([...Object.keys(local), ...Object.keys(snapshot), ...Object.keys(remote)]);

  for (const id of ids) {
    const before = snapshot[id];
    const hasLocal = Object.prototype.hasOwnProperty.call(local, id);
    const localHash = hasLocal ? hashValue(local[id]) : undefined;

    // This device's side: unchanged since last sync keeps the old time.
    let mine: Side | null = null;
    if (hasLocal) {
      const unchanged = before && !before.d && !before.pending && before.h === localHash;
      mine = { value: local[id], hash: localHash, t: unchanged ? before!.t : now };
    } else if (before && before.d) {
      mine = { deleted: true, t: before.t };
    } else if (before && !before.pending) {
      mine = { deleted: true, t: now }; // deleted here since last sync
    }

    const theirs = remote[id];
    const remoteWins = theirs && (!mine || theirs.t > mine.t);

    if (!remoteWins && mine) {
      const entry: RemoteEntry = mine.deleted ? { t: mine.t, d: true } : { v: mine.value, t: mine.t };
      out.remote[id] = entry;
      if (!theirs || theirs.t !== entry.t) out.uploaded++;
      out.snapshot[id] = mine.deleted
        ? { t: mine.t, d: true }
        : { h: mine.hash, t: mine.t, ...(keepValue(id) ? { v: mine.value } : {}) };
      continue;
    }
    if (!theirs) continue; // nothing anywhere (pending record that vanished)

    out.remote[id] = theirs;
    if (theirs.d) {
      if (hasLocal) out.apply.push({ id, deleted: true });
      out.snapshot[id] = { t: theirs.t, d: true };
      continue;
    }
    const theirHash = hashValue(theirs.v);
    if (canApply(id, theirs.v)) {
      if (theirHash !== localHash) out.apply.push({ id, value: theirs.v });
      out.snapshot[id] = { h: theirHash, t: theirs.t, ...(keepValue(id) ? { v: theirs.v } : {}) };
    } else {
      out.snapshot[id] = { h: theirHash, t: theirs.t, pending: true };
    }
  }
  return out;
};
