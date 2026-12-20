import { ConfigService } from "../core/configService";

// Settings that pointed at Koodo's paid online services, its old cloud
// sync or KOReader sync. Those services are gone, so stored choices of them are cleared and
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
  // KOReader progress sync was dropped too.
  "koreaderBooks",
];

export function clearKoodoServiceConfig(): void {
  for (const key of KOODO_SERVICE_ENGINE_KEYS) {
    const value = ConfigService.getReaderConfig(key);
    const isRemoved =
      typeof value === "string" &&
      (value.startsWith("official-ai-") ||
        // Paddle OCR's models came from Koodo's server.
        (key.endsWith("OcrEngine") && value === "paddle"));
    if (isRemoved) {
      ConfigService.setReaderConfig(key, "", false);
      // Its language codes mean nothing to the other OCR engines.
      if (value === "official-ai-ocr" || value === "paddle") {
        ConfigService.setReaderConfig(key.replace("OcrEngine", "OcrLang"), "", false);
      }
    }
  }
  for (const key of KOODO_SERVICE_ITEM_KEYS) {
    if (ConfigService.getItem(key) !== null) {
      ConfigService.removeItem(key);
    }
  }
  const tokens = ConfigService.getAllObjectConfig("thirdpartyToken");
  if (tokens.koReaderSyncConfig) {
    delete tokens.koReaderSyncConfig;
    ConfigService.setAllObjectConfig(tokens, "thirdpartyToken");
  }
  for (const key of ["isEnableKoodoSync", "fullTranslationMode", "isEnableKoReaderSync"]) {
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
