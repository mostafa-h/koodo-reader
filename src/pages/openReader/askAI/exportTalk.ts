import type Book from "../../../models/Book";
import { ReadingTimeUtil } from "../../../utils/core";
import { saveFile } from "../../../utils/file/saveFile";
import type { Message, Tab } from "./talks";

const NAMES: Record<Tab, string> = { ask: "Reading", chat: "Chat" };

export const exportTalk = (book: Book, mode: Tab, messages: Message[]) => {
  const now = new Date();
  const content = JSON.stringify(
    {
      bookName: book.name,
      mode,
      exportedAt: now.toISOString(),
      messages,
    },
    null,
    2
  );
  // These can't be in a file's name on every system.
  const name = book.name.replace(/[\\/:*?"<>|]/g, "_");
  return saveFile(
    new Blob([content], { type: "application/json" }),
    `ebuck-readeer-${NAMES[mode]}-Assistant-${name}-${ReadingTimeUtil.dateToKey(now)}.json`
  );
};
