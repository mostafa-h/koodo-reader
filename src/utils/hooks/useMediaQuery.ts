import { useEffect, useState } from "react";

/** True while the CSS media query matches; updates on resize. */
export const useMediaQuery = (query: string): boolean => {
  const get = () =>
    typeof window !== "undefined" && window.matchMedia(query).matches;
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);
  return matches;
};

// Breakpoints shared by the app shell (keep in sync with appShell.css).
export const PHONE_QUERY = "(max-width: 767px)";
export const TABLET_QUERY = "(min-width: 768px) and (max-width: 1023px)";
/** Wide enough for the side column on the right. */
export const SIDE_COLUMN_QUERY = "(min-width: 1280px)";
