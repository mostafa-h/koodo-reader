import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = { saved: "rgba(232,225,212,1)", shown: "rgb(43, 39, 34)" };

vi.mock("../../assets/lib/kookit-extra-browser.min", () => ({
  ConfigService: { getReaderConfig: () => state.saved },
}));
vi.mock("./docUtil", () => ({
  getOuterDoc: () => ({
    querySelector: () => ({}),
    body: {},
    defaultView: { getComputedStyle: () => ({ color: state.shown }) },
  }),
}));

import { ensureReaderTextColor, isTextColorStale } from "./themeGuard";

describe("themeGuard", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    state.saved = "rgba(232,225,212,1)";
    state.shown = "rgb(43, 39, 34)";
  });
  afterEach(() => vi.useRealTimers());

  it("compares colours by their RGB values", () => {
    expect(isTextColorStale()).toBe(true);
    state.shown = "rgb(232, 225, 212)";
    expect(isTextColorStale()).toBe(false);
  });

  it("ignores books with no saved text colour", () => {
    state.saved = "";
    expect(isTextColorStale()).toBe(false);
  });

  it("renders again until the colour matches", () => {
    const render = vi.fn(() => {
      state.shown = "rgb(232, 225, 212)";
    });
    ensureReaderTextColor(render);
    vi.advanceTimersByTime(5000);
    expect(render).toHaveBeenCalledTimes(1);
  });

  it("does nothing when the colour is already right", () => {
    state.shown = "rgb(232, 225, 212)";
    const render = vi.fn();
    ensureReaderTextColor(render);
    vi.advanceTimersByTime(5000);
    expect(render).not.toHaveBeenCalled();
  });

  it("gives up after two extra renders", () => {
    const render = vi.fn();
    ensureReaderTextColor(render);
    vi.advanceTimersByTime(10000);
    expect(render).toHaveBeenCalledTimes(2);
  });
});
