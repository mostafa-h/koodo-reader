/** Brings settings of older versions to where this one looks for them. */
import { ConfigService } from "../core";
import BookUtil from "../file/bookUtil";
import { clearKoodoServiceConfig } from "./koodoCleanup";
import { clearAppLock } from "./removedFeatures";

const THEME_COLORS: Record<string, string> = {
  blue: "#0179CA",
  green: "#008F91",
  red: "#F16464",
  purple: "#6867D1",
};

/** At every start. */
export const migrateConfig = (): void => {
  const color = THEME_COLORS[ConfigService.getReaderConfig("themeColor")];
  if (color) ConfigService.setReaderConfig("themeColor", color);

  const usesFolder = ConfigService.getReaderConfig("isUseLocal");
  if (usesFolder) {
    // An old backup can bring this back; it must not change a choice made here.
    if (!ConfigService.getItem("isUseLocal"))
      ConfigService.setItem("isUseLocal", usesFolder);
    ConfigService.setReaderConfig("isUseLocal", "");
  }
  clearKoodoServiceConfig();
  clearAppLock().catch((error) =>
    console.error("Could not clear the old app lock", error)
  );
};

const upgradeShelves = () => {
  const shelves = ConfigService.getAllMapConfig("shelfList");
  if ("New" in shelves) {
    delete shelves.New;
    ConfigService.setAllMapConfig(shelves, "shelfList");
  }
  if (!ConfigService.getAllListConfig("sortedShelfList").length)
    ConfigService.setAllListConfig(Object.keys(shelves), "sortedShelfList");
};

/** Reading positions that pdf.js kept by itself. */
const upgradePdfPositions = async () => {
  const history = JSON.parse(ConfigService.getItem("pdfjs.history") || "{}");
  for (const entry of history.files || []) {
    const book = await BookUtil.getPDFBookByMd5(entry.fingerprint);
    if (!book) continue;
    // Never replaces a position from this version.
    if (ConfigService.getObjectConfig(book.key, "recordLocation", null))
      continue;
    const page = String((Number(entry.page) || 1) - 1);
    ConfigService.setObjectConfig(
      book.key,
      { ...entry, chapterDocIndex: page, chapterHref: `title${page}` },
      "recordLocation"
    );
  }
};

/** Once. False after a problem; then it runs again next time. */
export const upgradeConfig = async (): Promise<boolean> => {
  if (ConfigService.getItem("isUpgradedConfig") === "yes") return true;
  try {
    upgradeShelves();
    for (const name of ["noteSortCode", "bookSortCode"]) {
      const value = ConfigService.getItem(name);
      if (value) ConfigService.setReaderConfig(name, value);
    }
    await upgradePdfPositions();
    ConfigService.setItem("isUpgradedConfig", "yes");
    return true;
  } catch (error) {
    console.error("Could not bring over old settings", error);
    return false;
  }
};
