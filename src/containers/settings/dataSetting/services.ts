/** Services that notes or looked-up words are sent to, with their accounts. */
export interface Service {
  title: string;
  hint?: string;
  /** The reader setting. */
  setting: string;
  /** Its account in the object setting `thirdpartyToken`. */
  account: string;
  /** Name, label and what to type, for each field of the account. */
  fields: [name: string, label: string, placeholder: string][];
}

export const SERVICES: Service[] = [
  {
    title: "Auto sync notes and highlights to Notion",
    setting: "isEnableNotionSync",
    account: "notionSyncConfig",
    fields: [
      [
        "token",
        "Notion Personal Access Token",
        "Enter your Notion personal access token",
      ],
      [
        "databaseId",
        "Notion Database ID",
        "Enter the ID of the Notion database to sync to",
      ],
    ],
  },
  {
    title: "Auto sync notes and highlights to Yuque",
    setting: "isEnableYuqueSync",
    account: "yuqueSyncConfig",
    fields: [
      ["token", "Yuque Token", "Enter your Yuque personal access token"],
      [
        "namespace",
        "Yuque Namespace",
        "Enter namespace, e.g. username/repo-slug",
      ],
    ],
  },
  {
    title: "Auto sync notes and highlights to Readwise",
    setting: "isEnableReadwiseSync",
    account: "readwiseSyncConfig",
    fields: [
      [
        "accessToken",
        "Readwise Access Token",
        "Enter your Readwise access token",
      ],
    ],
  },
  {
    title: "Auto sync notes and highlights to SiYuan",
    hint: "Please enable network serving in SiYuan - Settings - About, and make sure SiYuan is running when syncing",
    setting: "isEnableSiYuanSync",
    account: "siyuanSyncConfig",
    fields: [
      ["serverUrl", "SiYuan Server URL", "e.g. http://127.0.0.1:6806"],
      ["token", "SiYuan API Token", "Enter your SiYuan API token"],
    ],
  },
  {
    title: "Auto sync new words to Eudic",
    hint: "When you look up a word, it will be automatically synced to your Eudic study list",
    setting: "isEnableEudicSync",
    account: "eudicSyncConfig",
    fields: [
      [
        "accessToken",
        "Eudic Access Token",
        "Enter your Eudic NIS access token",
      ],
      ["categoryName", "Eudic Study List Name", "Enter the study list name"],
      ["language", "Eudic Language", "Language code, e.g. en / fr / de / es"],
    ],
  },
  {
    title: "Auto sync new words to AnkiConnect",
    hint: "When you look up a word, it will be automatically added to an Anki deck via AnkiConnect (must be running locally)",
    setting: "isEnableAnkiSync",
    account: "ankiSyncConfig",
    fields: [
      ["host", "Host", "e.g. 127.0.0.1"],
      ["port", "Port", "e.g. 8765"],
      ["apiKey", "Key", "Api key"],
      ["deckName", "Deck Name", "e.g. Vocabulary"],
    ],
  },
  {
    title: "Auto sync new words to MaiMemo",
    hint: "When you look up a word, it will be automatically synced to your MaiMemo notepad",
    setting: "isEnableMaiMemoSync",
    account: "maimemoSyncConfig",
    fields: [
      [
        "accessToken",
        "MaiMemo Access Token",
        "Enter your MaiMemo access token",
      ],
      ["notepadName", "MaiMemo Notepad Name", "Enter the notepad name"],
    ],
  },
];
