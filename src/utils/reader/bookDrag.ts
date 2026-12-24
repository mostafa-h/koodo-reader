/** Dragging books inside the app, and telling them from files. */
import type { DragEvent as ReactDragEvent } from "react";
import { CollectionUtil, ConfigService } from "../core";
import i18n from "../../i18n";

/** Kept as it was: an older window may be open next to this one. */
export const BOOK_DRAG_TYPE = "application/x-koodo-book";

type AnyDragEvent = Pick<DragEvent | ReactDragEvent, "dataTransfer">;

const collectionUtil = new CollectionUtil(ConfigService);

const typesOf = ({ dataTransfer }: AnyDragEvent): readonly string[] =>
  dataTransfer?.types || [];

export const setBookDragData = (event: AnyDragEvent, keys: string[]) => {
  if (!event.dataTransfer) return;
  event.dataTransfer.setData(BOOK_DRAG_TYPE, JSON.stringify(keys));
  event.dataTransfer.effectAllowed = "copy";
};

export const parseBookDragData = (event: AnyDragEvent): string[] => {
  const text = event.dataTransfer?.getData(BOOK_DRAG_TYPE);
  if (!text) return [];
  try {
    const keys = JSON.parse(text);
    if (Array.isArray(keys))
      return keys.filter((key) => key && typeof key === "string");
  } catch {
    // A single key, below.
  }
  return [text];
};

export const isBookDragEvent = (event: AnyDragEvent): boolean =>
  typesOf(event).includes(BOOK_DRAG_TYPE);

/** Files from outside. A picture dragged out of a page also has an address. */
export const isExternalFileDragEvent = (event: AnyDragEvent): boolean => {
  const types = typesOf(event);
  return (
    types.includes("Files") &&
    ![BOOK_DRAG_TYPE, "text/html", "text/uri-list"].some((type) =>
      types.includes(type)
    )
  );
};

export const filterNonCollectionKeys = (keys: string[]): string[] =>
  keys.filter((key) => key && !collectionUtil.isCollection(key));

export const getMovedFromSuffix = (names: string[]): string =>
  names.length
    ? ` (${i18n.t("Moved from collection")}: ${names.join(", ")})`
    : "";

export const addBooksToShelf = (keys: string[], shelf: string): number => {
  const there = ConfigService.getMapConfig(shelf, "shelfList");
  const added = filterNonCollectionKeys(keys).filter(
    (key) => !there.includes(key)
  );
  added.forEach((key) => ConfigService.setMapConfig(shelf, key, "shelfList"));
  return added.length;
};

/** Puts the keys that aren't in a list yet at its front. */
const addToList = (keys: string[], name: string): string[] => {
  const there = ConfigService.getAllListConfig(name);
  const added = keys.filter((key) => key && !there.includes(key));
  added.forEach((key) => ConfigService.setListConfig(key, name));
  return added;
};

const removeFromList = (key: string, name: string) => {
  if (ConfigService.getAllListConfig(name).includes(key))
    ConfigService.deleteListConfig(key, name);
};

export const addBooksToFavorite = (keys: string[]): number => {
  const added = addToList(keys, "favoriteBooks");
  added.forEach((key) => removeFromList(key, "deletedBooks"));
  return added.length;
};

export const moveBooksToTrash = (keys: string[]): number => {
  const added = addToList(keys, "deletedBooks");
  added.forEach((key) => removeFromList(key, "favoriteBooks"));
  collectionUtil.removeBooksFromAllCollections(filterNonCollectionKeys(added));
  return added.length;
};
