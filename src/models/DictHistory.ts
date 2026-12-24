import { toRecordDate } from "./date";

/** A word that was looked up. */
export default class DictHistory {
  key = String(Date.now());
  date = toRecordDate();

  constructor(
    public bookKey: string,
    public word: string,
    public chapter: string,
    public sentence = ""
  ) {}
}
