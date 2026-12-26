import { createRoot } from "react-dom/client";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/dm-sans/wght-italic.css";
import "@fontsource/dm-serif-display/400.css";
import "@fontsource-variable/lora";
import "@fontsource-variable/lora/wght-italic.css";
// Before the components, whose styles come after these.
import "./assets/styles/tokens.css";
import "./assets/styles/base.css";
import "./assets/styles/scrollbar.css";
import "./assets/styles/dialogShared.css";
import "./assets/styles/tailwind.css";
import "./i18n";
import AppRouter from "./router";
import "./assets/styles/glass.css";
import { initExternalLinkGuard } from "./utils/desktop/links";
import { initSystemBars } from "./utils/mobile/systemBars";
import {
  applyAppBackgroundImage,
  applyCustomSystemCSS,
  applyCustomSystemFont,
} from "./utils/reader/launchUtil";
import { applyReadingDefaults } from "./utils/reader/readingDefaults";
import { migrateConfig } from "./utils/storage/upgradeConfig";
import { applyThemeColor } from "./utils/ui/accent";
import { installInputModality } from "./utils/ui/inputModality";
import { initTheme } from "./utils/ui/theme";

const sayError = (what: string) => (error: unknown) =>
  console.error(`The ${what} could not be loaded`, error);

initSystemBars();
initTheme();
applyCustomSystemFont().catch(sayError("app font"));
migrateConfig();
applyReadingDefaults();
installInputModality();
initExternalLinkGuard();
applyCustomSystemCSS();
applyAppBackgroundImage().catch(sayError("background picture"));
createRoot(document.getElementById("root")!).render(<AppRouter />);
applyThemeColor();
