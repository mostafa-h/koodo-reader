/** Day or night, and what is new at the first start. */
import packageJson from "../../../package.json";
import { ConfigService } from "../core";
import { initGlass } from "../desktop/glass";
import { resetSystemBarColor } from "../mobile/systemBars";

const BROWSERS: [name: string, version: RegExp][] = [
  ["Edge", /Edg(?:e|A|iOS)?\/([\d.]+)/],
  ["Opera", /OPR\/([\d.]+)/],
  ["Firefox", /(?:Firefox|FxiOS)\/([\d.]+)/],
  ["Chrome", /(?:Chrome|CriOS)\/([\d.]+)/],
  ["Safari", /Version\/([\d.]+).*Safari/],
];

/** Name and version of the browser: "Chrome 140.0.0.0". */
export const describeBrowser = (userAgent: string): string => {
  for (const [name, version] of BROWSERS) {
    const match = version.exec(userAgent);
    if (match) return `${name} ${match[1]}`;
  }
  return "Unknown";
};

const welcome = () => {
  for (const name of ["isNewUser", "isUpgradedConfig", "isUpgradedStorage"])
    ConfigService.setItem(name, "yes");
  ConfigService.setReaderConfig("appSkin", "system");
  if (!ConfigService.getReaderConfig("isHideBackground"))
    ConfigService.setReaderConfig("isHideBackground", "yes");
};

export const initTheme = () => {
  const isDeviceDark = matchMedia("(prefers-color-scheme: dark)").matches;
  ConfigService.setReaderConfig("isOSNight", isDeviceDark ? "yes" : "no");
  ConfigService.setItem("appVersion", packageJson.version);
  ConfigService.setItem("appPlatform", describeBrowser(navigator.userAgent));
  if (!ConfigService.getReaderConfig("appSkin")) welcome();

  const skin = ConfigService.getReaderConfig("appSkin");
  const isDark = skin === "night" || (skin === "system" && isDeviceDark);
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  resetSystemBarColor();
  initGlass(isDark);
};
