import { createContext } from "react";

export interface TileListActions {
  /** Chooses or drops a tile; with `isRange` everything up to it. */
  toggle: (key: string, isRange: boolean) => void;
}

/** Tiles outside a list, as in a collection's dialog, have none. */
export const TileListContext = createContext<TileListActions | null>(null);
