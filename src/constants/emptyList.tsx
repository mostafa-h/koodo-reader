/** What a page of the library says when it has nothing to show. */
export const emptyList: { mode: string; main: string; sub: string }[] = [
  {
    mode: "home",
    main: "Empty library",
    sub: "Add your first books with Import",
  },
  {
    mode: "favorite",
    main: "No favorite books",
    sub: "Books you add with Add to favorite in their menu show up here",
  },
  {
    mode: "note",
    main: "Empty note",
    sub: "Notes you write while reading show up here",
  },
  {
    mode: "highlight",
    main: "Empty highlight",
    sub: "Passages you highlight while reading show up here",
  },
  {
    mode: "shelf",
    main: "Empty shelf",
    sub: "Add books from their menu, or drag them onto the shelf",
  },
  {
    mode: "trash",
    main: "Empty recycle bin",
    sub: "Books you delete wait here",
  },
];
