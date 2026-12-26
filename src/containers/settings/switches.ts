/** The settings that are only a switch, by page and in their order. */
import {
  ASK_BEFORE_LINKS,
  shouldAskBeforeLinks,
} from "../../utils/desktop/externalLinks";
import { isTauri } from "../../utils/opds/httpFetch";

export interface SwitchSetting {
  title: string;
  hint?: string;
  /** Of the reader setting. */
  name: string;
  /** For one that isn't simply off until it is "yes". */
  isOn?: () => boolean;
  isShown?: () => boolean;
}

export const generalSwitches: SwitchSetting[] = [
  {
    title: "Disable trash bin",
    hint: "Books are deleted for good at once, without the trash",
    name: "isDisableTrashBin",
  },
  {
    title: "Hide books that are on a shelf",
    hint: "Books on a shelf only show on their shelf, not among all books",
    name: "isHideShelfBook",
  },
  {
    title: "Deleting from a shelf also deletes the book",
    hint: "A book you delete from a shelf goes to the trash too, instead of only leaving the shelf",
    name: "isDeleteShelfBook",
  },
  {
    title: "Ask before opening links in the browser",
    hint: "Show a message first when a link will open a window in your browser",
    name: ASK_BEFORE_LINKS,
    isOn: shouldAskBeforeLinks,
    isShown: isTauri,
  },
  {
    title: "Export books with original name",
    name: "isExportOriginalName",
  },
  {
    title: "Use file name as book title",
    name: "isUseOriginalName",
  },
];

export const readingSwitches: SwitchSetting[] = [
  {
    title: "Don't follow AI answers as they grow",
    name: "isManualScroll",
  },
  {
    title: "Auto open last-read book",
    hint: "Starts with the book you read last",
    name: "isOpenBook",
  },
  {
    title: "No popup when selecting texts",
    hint: "Leaves room for a translation tool of your own. A right click on the selected text still shows the bar.",
    name: "isDisablePopup",
  },
];

export const appearanceSwitches: SwitchSetting[] = [
  {
    title: "Don't use the first page as a PDF's cover",
    name: "isDisablePDFCover",
  },
  {
    title: "Don't crop book cover",
    name: "isDisableCrop",
  },
  {
    title: "Show number of books in each shelf",
    name: "isShowShelfBookCount",
  },
  {
    title: "Enable simulated book cover",
    hint: "Draws a spine and a shadow on covers, like real books",
    name: "isEnableBookSpine",
  },
];
