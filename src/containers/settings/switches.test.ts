import { expect, it, vi } from "vitest";

vi.mock("../../utils/desktop/externalLinks", () => ({
  ASK_BEFORE_LINKS: "isAskBeforeLinks",
  shouldAskBeforeLinks: () => true,
}));

import en from "../../assets/locales/en.json";
import {
  appearanceSwitches,
  generalSwitches,
  readingSwitches,
} from "./switches";

const all = [...generalSwitches, ...readingSwitches, ...appearanceSwitches];

it("has a setting of its own for every switch", () => {
  const names = all.map(({ name }) => name);
  expect(new Set(names).size).toBe(names.length);
});

it("uses texts that are there", () => {
  for (const { title, hint } of all) {
    expect(en).toHaveProperty([title]);
    if (hint) expect(en).toHaveProperty([hint]);
  }
});
