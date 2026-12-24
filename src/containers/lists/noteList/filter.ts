import type Note from "../../../models/Note";

/** Notes of one book ("" for all) that have any of the tags. */
export const filterNotes = (
  notes: Note[],
  bookKey: string,
  tags: string[]
): Note[] =>
  notes.filter(
    (note) =>
      (!bookKey || note.bookKey === bookKey) &&
      (!tags.length || tags.some((tag) => note.tag?.includes(tag)))
  );

/** Names to choose a book by; those with the same name get their author. */
export const getBookChoices = (
  books: { key: string; name: string; author?: string }[]
): { key: string; label: string }[] => {
  const isShared = (name: string) =>
    books.filter((book) => book.name === name).length > 1;
  const labelled = books.map(({ key, name, author }) => ({
    key,
    label: author && isShared(name) ? `${name} – ${author}` : name,
  }));
  const taken = new Map<string, number>();
  return labelled
    .sort((a, b) =>
      a.label.localeCompare(b.label, undefined, { numeric: true })
    )
    .map(({ key, label }) => {
      const nth = (taken.get(label) || 0) + 1;
      taken.set(label, nth);
      return { key, label: nth > 1 ? `${label} (${nth})` : label };
    });
};
