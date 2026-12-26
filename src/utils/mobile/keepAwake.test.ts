// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AWAKE_MS, KeepAwake } from "./keepAwake";

const calls: boolean[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  calls.length = 0;
  (window as any).EbuckSystemBars = {
    keepScreenOn: (v: boolean) => calls.push(v),
  };
});
afterEach(() => {
  vi.useRealTimers();
  delete (window as any).EbuckSystemBars;
});

it("keeps the screen on until the book is left", () => {
  const awake = new KeepAwake();
  awake.stop();
  awake.stay();
  expect(calls).toEqual([true, false]);
});

it("lets go when nothing happens, and starts again with a touch", () => {
  const awake = new KeepAwake();
  vi.advanceTimersByTime(AWAKE_MS - 1);
  awake.stay();
  vi.advanceTimersByTime(AWAKE_MS - 1);
  expect(calls).toEqual([true]);
  vi.advanceTimersByTime(1);
  expect(calls).toEqual([true, false]);
  awake.stay();
  expect(calls).toEqual([true, false, true]);
  awake.stop();
});

it("does without an older app or browser that can't", async () => {
  delete (window as any).EbuckSystemBars;
  const awake = new KeepAwake();
  await vi.advanceTimersByTimeAsync(1);
  awake.stop();
  expect(calls).toEqual([]);
});
