import { describe, expect, it } from "vitest";
// @ts-ignore plain JavaScript module
import { withoutDeviceTheme } from "./device-theme.js";

describe("withoutDeviceTheme", () => {
  it("never matches dark, always matches light", () => {
    expect(withoutDeviceTheme("(prefers-color-scheme: dark)")).toBe("(max-width: 0px)");
    expect(withoutDeviceTheme("screen and (Prefers-Color-Scheme:light)")).toBe(
      "screen and (min-width: 0px)"
    );
  });
  it("leaves other queries alone", () => {
    expect(withoutDeviceTheme("(max-width: 600px), print")).toBe("(max-width: 600px), print");
  });
});
