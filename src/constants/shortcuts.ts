/** What can be done with a key in the reader, and the keys it starts with. */

export interface KeyBinding {
  keyCode: number;
  /** Left out when not pressed. */
  ctrl?: boolean;
  alt?: boolean;
  shift?: boolean;
}

const key = (keyCode: number): KeyBinding => ({ keyCode });
const ctrl = (keyCode: number): KeyBinding => ({ keyCode, ctrl: true });
const ctrlAlt = (keyCode: number): KeyBinding => ({
  keyCode,
  ctrl: true,
  alt: true,
});
const ctrlShift = (keyCode: number): KeyBinding => ({
  keyCode,
  ctrl: true,
  shift: true,
});

export const DEFAULT_SHORTCUTS = {
  nextPage: [key(40), key(39), key(32), key(34)],
  prevPage: [key(38), key(37), key(33)],
  prevChapter: [ctrl(37)],
  nextChapter: [ctrl(39)],
  toggleFullscreen: [key(122)],
  exitReader: [key(27)],
  searchInBook: [ctrl(70)],
  openLeftPanel: [key(117)],
  openRightPanel: [key(118)],
  createBookmark: [ctrlShift(66)],
  openBookmarkList: [ctrlAlt(66)],
  openNoteList: [ctrlAlt(78)],
  openHighlightList: [ctrlAlt(72)],
  openToc: [ctrlAlt(84)],
  selectionNote: [ctrlShift(78)],
  selectionHighlight: [ctrlShift(72)],
  selectionSpeak: [ctrlShift(82)],
  selectionSearch: [ctrlShift(70)],
  // The app no longer has these two; earlier versions still look for them.
  bossKey: [key(9)],
  toggleFishMode: [key(123)],
} satisfies Record<string, KeyBinding[]>;

export type StoredAction = keyof typeof DEFAULT_SHORTCUTS;
export type ShortcutAction = Exclude<
  StoredAction,
  "bossKey" | "toggleFishMode"
>;

/** In the order of the settings. */
export const SHORTCUTS: {
  action: ShortcutAction;
  title: string;
  hint: string;
}[] = [
  {
    action: "nextPage",
    title: "Next page",
    hint: "Go to the next page while reading",
  },
  {
    action: "prevPage",
    title: "Previous page",
    hint: "Go to the previous page while reading",
  },
  {
    action: "prevChapter",
    title: "Previous chapter",
    hint: "Go to the previous chapter while reading",
  },
  {
    action: "nextChapter",
    title: "Next chapter",
    hint: "Go to the next chapter while reading",
  },
  {
    action: "toggleFullscreen",
    title: "Toggle fullscreen",
    hint: "Enter or exit fullscreen mode",
  },
  {
    action: "exitReader",
    title: "Exit reader",
    hint: "Close the reader or exit fullscreen",
  },
  {
    action: "searchInBook",
    title: "Search in book",
    hint: "Open the in-book search panel",
  },
  {
    action: "openLeftPanel",
    title: "Open left reading panel",
    hint: "Open or close the left reading panel",
  },
  {
    action: "openRightPanel",
    title: "Open right reading panel",
    hint: "Open or close the right reading panel",
  },
  {
    action: "createBookmark",
    title: "Create bookmark",
    hint: "Add a bookmark at the current reading position",
  },
  {
    action: "openBookmarkList",
    title: "Toggle bookmark list",
    hint: "Open or close the bookmark list in the left reading panel",
  },
  {
    action: "openNoteList",
    title: "Toggle note list",
    hint: "Open or close the note list in the left reading panel",
  },
  {
    action: "openHighlightList",
    title: "Toggle highlight list",
    hint: "Open or close the highlight list in the left reading panel",
  },
  {
    action: "openToc",
    title: "Toggle table of contents",
    hint: "Open or close table of contents in the left reading panel",
  },
  {
    action: "selectionNote",
    title: "Take note on selection",
    hint: "Create a note for the selected text",
  },
  {
    action: "selectionHighlight",
    title: "Highlight selection",
    hint: "Highlight the selected text",
  },
  {
    action: "selectionSpeak",
    title: "Speak selection",
    hint: "Read the selected text aloud",
  },
  {
    action: "selectionSearch",
    title: "Search selection in book",
    hint: "Search the book using the selected text",
  },
];
