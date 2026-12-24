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
    hint: "When deleting books, they will be deleted permanently instead of sending to trash bin",
    name: "isDisableTrashBin",
  },
  {
    title: "Hide books already added to the shelf",
    hint: "Hide books which have been added to the shelf, so they won't show up in home page",
    name: "isHideShelfBook",
  },
  {
    title: "Delete book from shelf also deleting book itself",
    hint: "When deleting book from shelf, the book will be deleted as well",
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
    title: "Disable AI features",
    name: "isDisableAI",
  },
  {
    title: "Use file name as book title",
    name: "isUseOriginalName",
  },
];

export const readingSwitches: SwitchSetting[] = [
  {
    title: "Turn on touch screen mode",
    hint: "Gesture and UI optimization for touch screen",
    name: "isTouch",
  },
  {
    title: "Prevent accidental trigger",
    hint: "Reader menu will not be triggered by hovering but clicking on the area",
    name: "isPreventTrigger",
  },
  {
    title: "Disable automatically scroll to the bottom of the AI chat",
    name: "isManualScroll",
  },
  {
    title: "Auto open last-read book",
    hint: "The book that you read from last time will be open automatically when launching",
    name: "isOpenBook",
  },
  {
    title: "No popup when selecting texts",
    hint: "Turn it on when you want Koodo to work with other third-party translation service, right clicking on the selected text will trigger popup again",
    name: "isDisablePopup",
  },
  {
    title: "Disable auto scroll to next or previous chapter",
    hint: "Disable auto scroll to next or previous chapter when reaching the end of the current chapter",
    name: "isDisableAutoScroll",
  },
  {
    title: "Overwrite the default link style in the book",
    name: "isOverwriteLink",
  },
  {
    title: "Overwrite the default text style in the book",
    name: "isOverwriteText",
  },
  {
    title: "Overwrite the default background style in the book",
    name: "isOverwriteBackground",
  },
];

export const appearanceSwitches: SwitchSetting[] = [
  {
    title: "Don't use first page as PDF cover",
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
    hint: "Show a simulated spine and shadow on book covers to make them look like physical books",
    name: "isEnableBookSpine",
  },
];
