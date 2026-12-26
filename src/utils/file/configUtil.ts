/** Finding notes, and the settings that go into a backup. */
import type Note from "../../models/Note";
import { CATALOG_CONFIG_KEYS } from "../catalog/catalogStore";
import { CommonTool, ConfigService } from "../core";
import DatabaseService from "../storage/databaseService";

/**
 * Settings that belong to one device: never written to a backup and never
 * taken from one. The first is a permission the user gave there; the others
 * say where this device's library is and which secrets are its own.
 */
export const BACKUP_SKIP_CONFIG_KEYS = [
  "allowScriptBooks",
  "isUseLocal",
  "fingerPrint",
];

const BACKUP_CONFIG_KEYS = [
  ...CommonTool.configList,
  "dictList",
  "backgroundList",
  "fontList",
  "readerConfig",
  "customBackgrounds",
  "customFonts",
  "customDicts",
  "customLanguages",
  ...CATALOG_CONFIG_KEYS,
];

const kindOf = (note: Note) =>
  !note.notes
    ? "highlight"
    : note.notes === "annotation"
      ? "annotation"
      : "note";

const getNotes = async (bookKey = "", type = ""): Promise<Note[]> =>
  (await DatabaseService.getAllRecords("notes")).filter(
    (note) =>
      (!bookKey || note.bookKey === bookKey) && (!type || kindOf(note) === type)
  );

const sortNotes = (
  notes: Note[],
  field: "key" | "percentage" = "key",
  order = "DESC"
) => {
  const value = (note: Note) => Number(note[field]) || 0;
  return notes.sort((a, b) =>
    order === "DESC" ? value(b) - value(a) : value(a) - value(b)
  );
};

class ConfigUtil {
  static async getNotesByBookKeyAndTypeWithSort(
    bookKey: string,
    type: string,
    sort = "key",
    order = "DESC"
  ): Promise<Note[]> {
    return sortNotes(
      await getNotes(bookKey, type),
      sort === "percentage" ? "percentage" : "key",
      order
    );
  }

  static async searchNotesByKeyword(
    word: string,
    bookKey: string,
    type: string
  ): Promise<any[]> {
    const wanted = word.toLowerCase();
    return sortNotes(
      (await getNotes(bookKey, type)).filter((note) =>
        [note.notes, note.text].some((text) =>
          text?.toLowerCase().includes(wanted)
        )
      )
    );
  }

  static async getNoteWithTags(tags: string[]): Promise<Note[]> {
    return sortNotes(
      (await getNotes()).filter((note) =>
        tags.every((tag) => note.tag?.includes(tag))
      )
    );
  }

  static deleteTagFromNotes(tag: string): Promise<void> {
    return DatabaseService.changeRecords("notes", (note) =>
      note.tag?.includes(tag)
        ? { ...note, tag: note.tag.filter((item: string) => item !== tag) }
        : null
    );
  }

  /** All marks for sync, or the settings with a value, as stored text. */
  static dumpConfig(what: "sync" | "config"): Record<string, any> {
    if (what === "sync") return ConfigService.getAllSyncRecord();
    const config: Record<string, string> = {};
    for (const name of BACKUP_CONFIG_KEYS) {
      const value = ConfigService.getItem(name);
      if (value && !BACKUP_SKIP_CONFIG_KEYS.includes(name))
        config[name] = value;
    }
    return config;
  }
}

export default ConfigUtil;
