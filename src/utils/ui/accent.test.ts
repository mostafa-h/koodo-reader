import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THEME_COLORS } from "../../containers/settings/appearanceSetting/themeColors";
import { parseColor } from "../mobile/systemBars";
import { accentTokens, contrast, makeReadable } from "./accent";

type Rgb = [number, number, number];

const css = readFileSync(
  new URL("../../assets/styles/tokens.css", import.meta.url),
  "utf8"
);
const [day, night] = css.split(':root[data-theme="dark"]');
const token = (part: string, name: string) =>
  parseColor(part.match(new RegExp(`${name}: (#\\w+)`))![1])!;
const LOOKS = [
  { name: "day", part: day, isDark: false },
  { name: "night", part: night, isDark: true },
].map(({ name, part, isDark }) => ({
  name,
  isDark,
  appBg: token(part, "--app-bg"),
  surface: token(part, "--surface-1"),
}));

const COLORS = [
  ...THEME_COLORS.slice(1).map(({ value }) => value),
  "#000000",
  "#ffffff",
  "#808080",
  "#ffe14d",
  "#123456",
].map((color) => parseColor(color)!);

describe.each(LOOKS)("the theme colour by $name", (look) => {
  it.each(COLORS)("%i, %i, %i can be read", (...color) => {
    const tokens = accentTokens(color as Rgb, look);
    const accent = parseColor(tokens["--accent"])!;
    const onAccent = parseColor(tokens["--on-accent"])!;
    expect(contrast(accent, look.appBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(accent, look.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(onAccent, accent)).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(onAccent, parseColor(tokens["--accent-hover"])!)
    ).toBeGreaterThanOrEqual(4.5);
  });
});

describe("changing a colour", () => {
  const [{ appBg, surface }, dark] = LOOKS;

  it("leaves one that can be read as it is", () => {
    expect(makeReadable([18, 52, 86], [appBg, surface], false)).toEqual([
      18, 52, 86,
    ]);
    expect(
      makeReadable([255, 225, 77], [dark.appBg, dark.surface], true)
    ).toEqual([255, 225, 77]);
  });

  it("changes others as little as needed", () => {
    const changed = makeReadable([234, 179, 8], [appBg, surface], false);
    const least = Math.min(
      contrast(changed, appBg),
      contrast(changed, surface)
    );
    expect(least).toBeLessThan(4.6);
    // Still yellow.
    expect(changed[0]).toBeGreaterThan(changed[1]);
    expect(changed[1]).toBeGreaterThan(changed[2]);
  });
});
