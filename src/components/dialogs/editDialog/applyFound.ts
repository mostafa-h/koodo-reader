/**
 * Puts found details into the form. Values the catalog does not have (empty
 * or missing) never replace what is already there, and the picture is not a
 * text field.
 */
export const applyFound = <T extends Record<string, string>>(
  current: T,
  found: object
): T => {
  const next: Record<string, string> = { ...current };
  for (const [key, value] of Object.entries(found)) {
    if (key in current && typeof value === "string" && value.trim()) next[key] = value;
  }
  return next as T;
};
