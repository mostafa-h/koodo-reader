// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { clearKoodoServiceConfig } from "./koodoCleanup";

const readerConfig = () => JSON.parse(localStorage.getItem("readerConfig") || "{}");

describe("clearKoodoServiceConfig", () => {
  beforeEach(() => localStorage.clear());

  it("clears stored choices of Koodo's paid services and keeps the rest", () => {
    localStorage.setItem(
      "readerConfig",
      JSON.stringify({
        transService: "official-ai-trans-plugin",
        dictService: "my-dict",
        voiceEngine: "official-ai-voice-plugin",
        textOcrEngine: "official-ai-ocr",
        scannedOcrEngine: "paddle",
        fullTranslationMode: "yes",
        fontSize: "18",
      })
    );
    localStorage.setItem("defaultSyncOption", "dropbox");
    localStorage.setItem("dataSourceList", JSON.stringify(["dropbox"]));
    localStorage.setItem("fullTranslationBooks", JSON.stringify(["book1"]));

    clearKoodoServiceConfig();

    expect(readerConfig()).toEqual({
      transService: "",
      dictService: "my-dict",
      voiceEngine: "",
      textOcrEngine: "",
      scannedOcrEngine: "paddle",
      fullTranslationMode: "",
      fontSize: "18",
    });
    expect(localStorage.getItem("defaultSyncOption")).toBeNull();
    expect(localStorage.getItem("dataSourceList")).toBeNull();
    expect(localStorage.getItem("fullTranslationBooks")).toBe("[]");
    // Nothing is queued for sync by the cleanup.
    expect(localStorage.getItem("syncRecord")).toBeNull();
  });

  it("adds nothing to a fresh install", () => {
    clearKoodoServiceConfig();
    expect(localStorage.length).toBe(0);
  });
});
