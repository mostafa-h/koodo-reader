/**
 * Sends words looked up in the dictionary to vocabulary apps:
 * Eudic (study list), Anki (through AnkiConnect) and MaiMemo (notepad).
 *
 * Open replacement for Koodo's closed WordSyncManager. Each service is
 * switched on with `isEnable<Name>Sync` and keeps its login in
 * `thirdpartyToken.<name>SyncConfig`, exactly as before, so existing
 * settings keep working. Errors are logged and never interrupt reading.
 * The Anki note type is called "ebuck readeer Word".
 */
import axios from "axios";
import { ConfigService } from "../core";

const ANKI_MODEL = "ebuck readeer Word";
const EUDIC_API = "https://api.frdic.com/api/open/v1/studylist";
const MAIMEMO_API = "https://open.maimemo.com/open/api/v1/memo/notepads";

const describeError = (error: any) =>
  JSON.stringify(error?.response?.data ?? error?.message ?? error);

const readConfig = (name: string): Record<string, any> | null => {
  try {
    const config = ConfigService.getObjectConfig(name, "thirdpartyToken", {});
    return config && typeof config === "object" ? config : null;
  } catch (error) {
    console.error(`Failed to read ${name}:`, error);
    return null;
  }
};

const saveConfig = (name: string, config: Record<string, any>) =>
  ConfigService.setObjectConfig(name, config, "thirdpartyToken");

const isEnabled = (flag: string) => ConfigService.getReaderConfig(flag) === "yes";

/** Adds a word, with the sentence it came from, to the Eudic study list. */
export const syncWordToEudic = async (word: string, sentence: string) => {
  if (!isEnabled("isEnableEudicSync")) return;
  try {
    const config = readConfig("eudicSyncConfig");
    if (!config || !config.accessToken) {
      console.error("[Eudic] Sync skipped: accessToken is not set");
      return;
    }
    const language = config.language || "en";
    const headers = {
      Authorization: `NIS ${config.accessToken}`,
      "Content-Type": "application/json",
    };

    // "0" is Eudic's default list. A named list is looked up once, then cached.
    let categoryId = "0";
    const categoryName = (config.categoryName || "").trim();
    if (categoryName) {
      if (config.categoryId !== undefined) {
        categoryId = config.categoryId;
      } else {
        try {
          const response = await axios.get(
            `${EUDIC_API}/category?language=${language}`,
            { headers }
          );
          const categories: any[] = response.data?.data || [];
          const match = categories.find((item) => item.name === categoryName);
          if (match) {
            categoryId = match.id;
          } else {
            console.error(`[Eudic] Category "${categoryName}" not found`);
          }
          saveConfig("eudicSyncConfig", { ...config, categoryId });
        } catch (error) {
          console.error("[Eudic] Failed to fetch category list:", describeError(error));
        }
      }
    }

    await axios.post(
      `${EUDIC_API}/word`,
      {
        language,
        word,
        context_line: sentence || "",
        category_ids: [categoryId],
      },
      { headers }
    );
  } catch (error) {
    console.error(`[Eudic] Failed to add "${word}":`, describeError(error));
  }
};

/** Adds a card to an Anki deck through the AnkiConnect add-on. */
export const syncWordToAnki = async (
  word: string,
  sentence: string,
  bookName: string,
  chapter: string,
  definition = ""
) => {
  if (!isEnabled("isEnableAnkiSync")) return;
  try {
    const config = readConfig("ankiSyncConfig");
    if (!config || !config.deckName) {
      console.error("[Anki] Sync skipped: deckName is not set");
      return;
    }
    const url = `http://${config.host || "127.0.0.1"}:${config.port || "8765"}`;
    const invoke = (action: string, params: Record<string, any> = {}) => {
      const body: Record<string, any> = { action, version: 6, params };
      if (config.apiKey) body.key = config.apiKey;
      return axios.post(url, body);
    };

    // Creates the note type on first use.
    if (!config.modelName) {
      const response = await invoke("modelNames");
      const models: string[] = response.data?.result || [];
      if (!models.includes(ANKI_MODEL)) {
        await invoke("createModel", {
          modelName: ANKI_MODEL,
          inOrderFields: ["Word", "Sentence", "Book", "Chapter", "Definition"],
          cardTemplates: [
            {
              Name: "Card 1",
              Front:
                "<b>{{Word}}</b><br><br>{{Sentence}}<br><br><i>{{Book}}</i><br>{{Chapter}}",
              Back: "{{Definition}}",
            },
          ],
        });
      }
      saveConfig("ankiSyncConfig", { ...config, modelName: ANKI_MODEL });
    }

    const response = await invoke("addNote", {
      note: {
        deckName: config.deckName,
        modelName: ANKI_MODEL,
        fields: {
          Word: word,
          Sentence: sentence || "",
          Book: bookName || "",
          Chapter: chapter || "",
          Definition: definition || "",
        },
        options: { allowDuplicate: false },
        tags: [],
      },
    });
    if (response.data?.error) {
      console.error(`[Anki] addNote error for "${word}":`, JSON.stringify(response.data.error));
    }
  } catch (error) {
    console.error(`[Anki] Failed to add "${word}":`, describeError(error));
  }
};

/** Adds a word to a MaiMemo notepad (one word per line, no duplicates). */
export const syncWordToMaiMemo = async (word: string) => {
  if (!isEnabled("isEnableMaiMemoSync")) return;
  try {
    const config = readConfig("maimemoSyncConfig");
    if (!config || !config.accessToken || !config.notepadName) {
      console.error("[MaiMemo] Sync skipped: accessToken or notepadName is not set");
      return;
    }
    const title = config.notepadName.trim();
    const headers = {
      Authorization: `Bearer ${config.accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    const notepadBody = (content: string) => ({
      status: "PUBLISHED",
      content,
      title,
      brief: title,
      tags: [],
    });

    // Finds the notepad by title, or creates it with this word, then caches its id.
    let notepadId: string = config.notepadId || "";
    if (!notepadId) {
      const list = await axios.get(MAIMEMO_API, { headers });
      const notepads: any[] = list.data?.data?.notepads || [];
      const match = notepads.find(
        (item) => item.status === "PUBLISHED" && item.title === title
      );
      if (match) {
        notepadId = match.id;
      } else {
        const created = await axios.post(
          MAIMEMO_API,
          { notepad: notepadBody(word) },
          { headers }
        );
        notepadId = created.data?.data?.notepad?.id;
        if (!notepadId) {
          console.error("[MaiMemo] Created notepad but no id returned");
          return;
        }
      }
      saveConfig("maimemoSyncConfig", { ...config, notepadId });
    }

    const current = await axios.get(`${MAIMEMO_API}/${notepadId}`, { headers });
    const content: string = current.data?.data?.notepad?.content || "";
    const words = content
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    if (words.includes(word)) return;
    words.push(word);
    await axios.post(
      `${MAIMEMO_API}/${notepadId}`,
      { id: notepadId, notepad: notepadBody(words.join("\n")) },
      { headers }
    );
  } catch (error) {
    console.error(`[MaiMemo] Failed to add "${word}":`, describeError(error));
  }
};
