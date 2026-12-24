import { useCallback, useRef } from "react";
import { useAppStore } from "../../../store/useAppStore";
import { useLatest } from "../../../utils/hooks/useLatest";

/**
 * Chooses or drops a tile. With `isRange`, everything from the last one that
 * was clicked up to this one, in place of the range before.
 */
export const useSelection = (tiles: { key: string }[]) => {
  const latest = useLatest(tiles);
  const last = useRef({
    from: "",
    /** Chosen before the range, and what the last click left. */
    base: [] as string[],
    result: [] as string[],
  });
  return useCallback((key: string, isRange: boolean) => {
    const { manager, handleSelectBook, handleSelectedBooks } =
      useAppStore.getState();
    if (!manager.isSelectBook) handleSelectBook(true);
    const selected = manager.isSelectBook ? manager.selectedBooks : [];
    // Something else changed the selection in the meantime.
    if (selected !== last.current.result) last.current.base = selected;

    const keys = latest.current.map((tile) => tile.key);
    const from = keys.indexOf(
      last.current.from || selected[selected.length - 1]
    );
    let result: string[];
    if (isRange && from >= 0) {
      const to = keys.indexOf(key);
      const range = keys.slice(Math.min(from, to), Math.max(from, to) + 1);
      result = [...new Set([...last.current.base, ...range])];
    } else {
      result = selected.includes(key)
        ? selected.filter((item) => item !== key)
        : [...selected, key];
      last.current.base = result;
    }
    last.current.from = key;
    last.current.result = result;
    handleSelectedBooks(result);
  }, []);
};
