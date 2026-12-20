import { ConfigService } from "../core/configService";

// Settings that pointed at Koodo's paid online services or its old cloud
// sync. Those services are gone, so stored choices of them are cleared and
// the app falls back to its free defaults.
const KOODO_SERVICE_ENGINE_KEYS = [
  "transService",
  "dictService",
  "aiService",
  "voiceEngine",
  "textOcrEngine",
  "scannedOcrEngine",
];
const KOODO_SERVICE_ITEM_KEYS = [
  "defaultSyncOption",
  "dataSourceList",
  "isEnableKoodoSync",
];

export function clearKoodoServiceConfig(): void {
  for (const key of KOODO_SERVICE_ENGINE_KEYS) {
    const value = ConfigService.getReaderConfig(key);
    if (typeof value === "string" && value.startsWith("official-ai-")) {
      ConfigService.setReaderConfig(key, "", false);
    }
  }
  for (const key of KOODO_SERVICE_ITEM_KEYS) {
    if (ConfigService.getItem(key) !== null) {
      ConfigService.removeItem(key);
    }
  }
  for (const key of ["isEnableKoodoSync", "fullTranslationMode"]) {
    if (ConfigService.getReaderConfig(key) === "yes") {
      ConfigService.setReaderConfig(key, "", false);
    }
  }
  for (const name of ["fullTranslationBooks", "wordDefinitionBooks"]) {
    if (ConfigService.getAllListConfig(name).length > 0) {
      ConfigService.setAllListConfig([], name, false);
    }
  }
}
