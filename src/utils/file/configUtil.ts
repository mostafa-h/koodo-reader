import { ConfigService, CommonTool } from "../core";
import DatabaseService from "../storage/databaseService";
import Note from "../../models/Note";
import { CATALOG_CONFIG_KEYS } from "../catalog/catalogStore";

// 仅供当前设备使用的配置：备份、快照和恢复时一律跳过，
// 避免图书内脚本执行权限等敏感开关随图书库迁移到其他设备
export const BACKUP_SKIP_CONFIG_KEYS = ["allowScriptBooks"];

class ConfigUtil {
  public static syncData: any = {};
  public static updateData: any = {};
  static async getNotesByBookKeyAndTypeWithSort(
    bookKey: string,
    type: string,
    sort: string = "key",
    order: string = "DESC"
  ) {
    let notes: Note[] = await DatabaseService.getAllRecords("notes");
    let filteredNotes = notes.filter((note) => {
      let typeMatch =
        (type === "note" && note.notes !== "" && note.notes !== "annotation") ||
        (type === "highlight" && note.notes === "") ||
        (type === "annotation" && note.notes === "annotation") ||
        !type;
      let bookKeyMatch = bookKey ? note.bookKey === bookKey : true;
      return typeMatch && bookKeyMatch;
    });
    if (sort === "key") {
      filteredNotes.sort((a, b) => {
        if (order === "ASC") {
          return Number(a.key) - Number(b.key);
        } else {
          return Number(b.key) - Number(a.key);
        }
      });
    } else if (sort === "percentage") {
      filteredNotes.sort((a, b) => {
        if (order === "ASC") {
          return Number(a.percentage) - Number(b.percentage);
        } else {
          return Number(b.percentage) - Number(a.percentage);
        }
      });
    }
    return filteredNotes;
  }
  static async searchNotesByKeyword(
    keyword: string,
    bookKey: string,
    type: string
  ) {
    let notes = await DatabaseService.getAllRecords("notes");
    let filteredNotes = notes.filter(
      (note) =>
        ((type === "note" &&
          note.notes !== "" &&
          note.notes !== "annotation") ||
          (type === "highlight" && note.notes === "") ||
          !type) &&
        (note.bookKey === bookKey || !bookKey) &&
        (note.notes.toLowerCase().includes(keyword.toLowerCase()) ||
          note.text.toLowerCase().includes(keyword.toLowerCase()))
    );
    filteredNotes.sort((a, b) => b.key - a.key);
    return filteredNotes;
  }
  static async searchBookmarksByKeyword(keyword: string, bookKey: string) {
    let bookmarks = await DatabaseService.getAllRecords("bookmarks");
    let filteredBookmarks = bookmarks.filter(
      (bookmark) =>
        (bookmark.bookKey === bookKey || !bookKey) &&
        (bookmark.label.toLowerCase().includes(keyword.toLowerCase()) ||
          bookmark.chapter.toLowerCase().includes(keyword.toLowerCase()))
    );
    filteredBookmarks.sort((a, b) => b.key - a.key);
    return filteredBookmarks;
  }
  static async getNoteWithTags(tags: string[]) {
    let notes = await DatabaseService.getAllRecords("notes");
    let filteredNotes = notes.filter((note) => {
      for (let i = 0; i < tags.length; i++) {
        if (!note.tag.includes(tags[i])) {
          return false;
        }
      }
      return true;
    });
    filteredNotes.sort((a, b) => b.key - a.key);
    return filteredNotes;
  }
  static async deleteTagFromNotes(tagName: string) {
    let notes: any[] = await DatabaseService.getAllRecords("notes");
    let filteredNotes = notes.filter((note) => note.tag.includes(tagName));
    let updatedNotes = filteredNotes.map((item) => {
      return {
        ...item,
        tag: item.tag.filter((subitem) => subitem !== tagName),
      };
    });
    for (let i = 0; i < updatedNotes.length; i++) {
      await DatabaseService.updateRecord(updatedNotes[i], "notes");
    }
  }
  static async getNoteList() {
    let notes = await DatabaseService.getAllRecords("notes");
    notes.sort((a, b) => b.key - a.key);
    return notes;
  }
  static async dumpConfig(type: string) {
    let config = {};
    if (type === "sync") {
      config = ConfigService.getAllSyncRecord();
    } else {
      let configList = CommonTool.configList;
      configList = [
        ...configList,
        "dictList",
        "backgroundList",
        "fontList",
        "readerConfig",
        "customBackgrounds",
        "customFonts",
        "customDicts",
        ...CATALOG_CONFIG_KEYS,
      ];
      for (let i = 0; i < configList.length; i++) {
        let item = configList[i];
        if (BACKUP_SKIP_CONFIG_KEYS.includes(item)) {
          continue;
        }
        if (ConfigService.getItem(item)) {
          config[item] = ConfigService.getItem(item);
        }
      }
    }
    return config;
  }
  static clearConfig(type: string) {
    if (type === "sync") {
      ConfigService.removeItem("syncRecord");
    } else {
      let configList = CommonTool.configList;
      for (let i = 0; i < configList.length; i++) {
        let item = configList[i];
        ConfigService.removeItem(item);
      }
    }
  }
  static async loadConfig(type: string, configStr: string) {
    let tempConfig = JSON.parse(configStr);
    if (type === "sync") {
      ConfigService.setAllSyncRecord(tempConfig);
    } else {
      for (let key in tempConfig) {
        ConfigService.setItem(key, tempConfig[key]);
      }
    }
  }
}
export default ConfigUtil;
