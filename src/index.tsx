import React from "react";
import { createRoot } from "react-dom/client";
// Bundled fonts (work offline, in Tauri and the web build).
// Each covers only the scripts it supports; other scripts fall back to system fonts.
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/dm-sans/wght-italic.css";
import "@fontsource/dm-serif-display/400.css";
import "@fontsource-variable/lora";
import "@fontsource-variable/lora/wght-italic.css";
import "./assets/styles/reset.css";
import "./assets/styles/global.css";
import "./assets/styles/scrollbar.css";
import "./assets/styles/style.css";
import "./assets/styles/dialogShared.css";
import "./assets/styles/tailwind.css";
import "./i18n";
import Router from "./router/index";
import StyleUtil from "./utils/reader/styleUtil";
import {
  initSystemFont,
  initTheme,
  applyCustomSystemCSS,
  applyAppBackgroundImage,
} from "./utils/reader/launchUtil";
import { initExternalLinkGuard } from "./utils/desktop/links";
import { migrateConfig } from "./utils/storage/upgradeConfig";
import { applyReadingDefaults } from "./utils/reader/readingDefaults";
import { initSystemBars } from "./utils/mobile/systemBars";
import { installInputModality } from "./utils/ui/inputModality";
initSystemBars();
initTheme();
initSystemFont();
migrateConfig();
applyReadingDefaults();
installInputModality();
initExternalLinkGuard();
applyCustomSystemCSS();
applyAppBackgroundImage();
const container = document.getElementById("root")!;
createRoot(container).render(<Router />);
StyleUtil.applyTheme();
