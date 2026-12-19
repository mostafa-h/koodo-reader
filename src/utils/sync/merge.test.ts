import { describe, expect, it } from "vitest";
import { hashValue, mergeRecords, stableStringify } from "./merge";

const yes = () => true;

describe("stableStringify / hashValue", () => {
  it("ignores key order and undefined fields", () => {
    expect(stableStringify({ b: 1, a: [2, { d: 3, c: undefined }] })).toBe('{"a":[2,{"d":3}],"b":1}');
    expect(hashValue({ a: 1, b: 2 })).toBe(hashValue({ b: 2, a: 1 }));
    expect(hashValue({ a: 1 })).not.toBe(hashValue({ a: 2 }));
  });
});

describe("mergeRecords", () => {
  it("first sync uploads everything local", () => {
    const r = mergeRecords({ local: { a: 1, b: 2 }, snapshot: {}, remote: {}, now: 100, canApply: yes });
    expect(r.remote).toEqual({ a: { v: 1, t: 100 }, b: { v: 2, t: 100 } });
    expect(r.apply).toEqual([]);
    expect(r.uploaded).toBe(2);
  });

  it("pulls records this device doesn't have", () => {
    const r = mergeRecords({ local: {}, snapshot: {}, remote: { a: { v: 1, t: 50 } }, now: 100, canApply: yes });
    expect(r.apply).toEqual([{ id: "a", value: 1 }]);
    expect(r.snapshot.a).toMatchObject({ t: 50 });
    expect(r.uploaded).toBe(0);
  });

  it("newer change wins in both directions", () => {
    const snapshot = { a: { h: hashValue(1), t: 10 }, b: { h: hashValue(1), t: 10 } };
    const r = mergeRecords({
      local: { a: 2, b: 1 }, // a changed here; b unchanged
      snapshot,
      remote: { a: { v: 1, t: 10 }, b: { v: 3, t: 20 } }, // b changed elsewhere
      now: 100,
      canApply: yes,
    });
    expect(r.remote.a).toEqual({ v: 2, t: 100 });
    expect(r.remote.b).toEqual({ v: 3, t: 20 });
    expect(r.apply).toEqual([{ id: "b", value: 3 }]);
  });

  it("a later remote edit beats an earlier local edit", () => {
    const r = mergeRecords({
      local: { a: 2 },
      snapshot: { a: { h: hashValue(1), t: 10 } },
      remote: { a: { v: 3, t: 200 } },
      now: 100,
      canApply: yes,
    });
    expect(r.apply).toEqual([{ id: "a", value: 3 }]);
  });

  it("spreads deletions as tombstones", () => {
    // Deleted here since last sync:
    const gone = mergeRecords({
      local: {},
      snapshot: { a: { h: hashValue(1), t: 10 } },
      remote: { a: { v: 1, t: 10 } },
      now: 100,
      canApply: yes,
    });
    expect(gone.remote.a).toEqual({ t: 100, d: true });
    // Deleted elsewhere:
    const pulled = mergeRecords({
      local: { a: 1 },
      snapshot: { a: { h: hashValue(1), t: 10 } },
      remote: { a: { t: 50, d: true } },
      now: 100,
      canApply: yes,
    });
    expect(pulled.apply).toEqual([{ id: "a", deleted: true }]);
    expect(pulled.snapshot.a).toEqual({ t: 50, d: true });
  });

  it("an edit after a remote delete brings the record back", () => {
    const r = mergeRecords({
      local: { a: 5 },
      snapshot: { a: { h: hashValue(1), t: 10 } },
      remote: { a: { t: 50, d: true } },
      now: 100,
      canApply: yes,
    });
    expect(r.remote.a).toEqual({ v: 5, t: 100 });
  });

  it("keeps records it can't apply as pending, without deleting them", () => {
    const first = mergeRecords({
      local: {},
      snapshot: {},
      remote: { "note:1": { v: { bookKey: "md5:x" }, t: 50 } },
      now: 100,
      canApply: () => false,
    });
    expect(first.apply).toEqual([]);
    expect(first.snapshot["note:1"]).toMatchObject({ pending: true });
    const second = mergeRecords({
      local: {},
      snapshot: first.snapshot,
      remote: first.remote,
      now: 200,
      canApply: () => false,
    });
    expect(second.remote["note:1"]).toEqual({ v: { bookKey: "md5:x" }, t: 50 });
    // The book arrives: now it applies.
    const third = mergeRecords({ local: {}, snapshot: second.snapshot, remote: second.remote, now: 300, canApply: yes });
    expect(third.apply).toEqual([{ id: "note:1", value: { bookKey: "md5:x" } }]);
  });

  it("a second sync with no changes does nothing", () => {
    const one = mergeRecords({ local: { a: 1 }, snapshot: {}, remote: { b: { v: 2, t: 5 } }, now: 100, canApply: yes });
    const two = mergeRecords({ local: { a: 1, b: 2 }, snapshot: one.snapshot, remote: one.remote, now: 200, canApply: yes });
    expect(two.apply).toEqual([]);
    expect(two.uploaded).toBe(0);
    expect(two.remote).toEqual(one.remote);
  });

  it("keeps values in the snapshot when asked", () => {
    const r = mergeRecords({
      local: { "shelf:A": { books: ["x"] } },
      snapshot: {},
      remote: {},
      now: 1,
      canApply: yes,
      keepValue: (id) => id.startsWith("shelf:"),
    });
    expect(r.snapshot["shelf:A"].v).toEqual({ books: ["x"] });
  });
});
