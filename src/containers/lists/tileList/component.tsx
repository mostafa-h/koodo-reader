import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import BookTile from "../../../components/libraryTile/bookTile";
import CollectionTile from "../../../components/collectionItem";
import {
  TileListContext,
  type TileListActions,
} from "../../../components/libraryTile/tileListContext";
import type { Collection } from "../../../utils/core/collectionUtil";
import { useAppStore } from "../../../store/useAppStore";
import { ConfigService } from "../../../utils/core";
import { useLatest } from "../../../utils/hooks/useLatest";
import { PHONE_QUERY, useMediaQuery } from "../../../utils/hooks/useMediaQuery";
import { throttle } from "../../../utils/throttle";
import {
  findRow,
  getGrid,
  getPlace,
  getRange,
  getRowStarts,
  type TileView,
} from "./rows";
import { useRecords } from "./useRecords";
import { useSelection } from "./useSelection";
import "./tileList.css";

interface Props {
  tiles: { key: string; collection?: Collection }[];
  view: TileView;
  scale: number;
  /** The store's list the tiles come from. */
  source: unknown;
  /** The list starts at the top again when this changes. */
  resetKey: string;
  /** Shown after the tiles. */
  children?: ReactNode;
}

/** Rows of records that are read before they are drawn. */
const READ_AHEAD = 8;

const TileList = ({
  tiles,
  view,
  scale,
  source,
  resetKey,
  children,
}: Props) => {
  const isPhone = useMediaQuery(PHONE_QUERY);
  const isSelecting = useAppStore((s) => s.manager.isSelectBook);
  // What the settings change shows when they are closed.
  useAppStore((s) => s.manager.isSettingOpen);
  const boxRef = useRef<HTMLUListElement>(null);
  const [width, setWidth] = useState(0);
  const [range, setRange] = useState({ first: 0, end: 0 });
  const [, setMeasured] = useState(0);

  const isWhole = ConfigService.getReaderConfig("isDisableCrop") === "yes";
  const grid = getGrid(view, width, scale, isPhone, isWhole);
  // Heights stay right as long as tiles keep their width.
  const shape = [view, scale, isPhone && width, isWhole].join();
  const heights = useMemo(() => new Map<string, number>(), [shape]);
  const starts = getRowStarts(tiles.length, grid, (index) =>
    heights.get(tiles[index].key)
  );
  const rows = starts.length - 1;
  const first = Math.min(range.first, rows);
  const end = Math.min(range.end, rows);
  const drawn = tiles.slice(first * grid.columns, end * grid.columns);

  const records = useRecords(
    tiles
      .slice(
        Math.max(0, first - READ_AHEAD) * grid.columns,
        (end + READ_AHEAD) * grid.columns
      )
      .filter((tile) => !tile.collection)
      .map((tile) => tile.key),
    source
  );

  const latest = useLatest({ starts, grid });
  /** The tile at the top, and how far it is scrolled out of sight. */
  const place = useRef({ index: 0, offset: 0 });
  const update = () => {
    const box = boxRef.current;
    if (!box) return;
    const { starts, grid } = latest.current;
    const row = findRow(starts, box.scrollTop);
    place.current = {
      index: row * grid.columns,
      offset: box.scrollTop - starts[row],
    };
    const next = getRange(starts, box.scrollTop, box.clientHeight);
    setRange((now) =>
      now.first === next.first && now.end === next.end ? now : next
    );
  };
  const handleScroll = useMemo(() => throttle(update, 50), []);

  useLayoutEffect(() => {
    const box = boxRef.current!;
    const measure = () => {
      const { paddingLeft, paddingRight } = getComputedStyle(box);
      setWidth(
        box.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight)
      );
      update();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    // Titles take more or fewer lines in their own letters.
    let isGone = false;
    document.fonts.ready.then(() => isGone || setMeasured((n) => n + 1));
    return () => {
      isGone = true;
      observer.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    boxRef.current!.scrollTop = 0;
    place.current = { index: 0, offset: 0 };
  }, [resetKey]);

  useLayoutEffect(() => {
    if (width)
      boxRef.current!.scrollTop = getPlace(starts, grid, place.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shape, grid.columns]);

  // After every drawing: heights that are known now, and what is in sight.
  useLayoutEffect(() => {
    let isChanged = false;
    boxRef
      .current!.querySelectorAll<HTMLElement>(":scope > [data-tile]")
      .forEach((tile) => {
        const key = tile.dataset.tile!;
        const { height } = tile.getBoundingClientRect();
        if (Math.abs((heights.get(key) ?? grid.guess) - height) < 0.1) return;
        heights.set(key, height);
        isChanged = true;
      });
    if (isChanged) setMeasured((n) => n + 1);
    else update();
  });

  const toggle = useSelection(tiles);
  const actions = useMemo<TileListActions>(() => ({ toggle }), [toggle]);

  const style = {
    "--card-scale": scale,
    "--tile-width": grid.width,
  } as CSSProperties;
  const spacer = (height: number) => (
    <li className="tile-list__space" style={{ height }} aria-hidden="true" />
  );

  return (
    <TileListContext.Provider value={actions}>
      <ul
        ref={boxRef}
        className={
          `book-list-item-box is-${view}` +
          (isSelecting ? " is-selecting" : "")
        }
        style={style}
        onScroll={handleScroll}
      >
        {spacer(starts[first])}
        {width > 0 &&
          drawn.map(({ key, collection }) => {
            const book = records.get(key);
            if (!collection && !book)
              return (
                <li
                  key={key}
                  className="tile-list__item"
                  style={{ height: heights.get(key) ?? grid.guess }}
                />
              );
            return (
              <li key={key} className="tile-list__item" data-tile={key}>
                {collection ? (
                  <CollectionTile
                    collection={collection}
                    view={view}
                    source={source}
                  />
                ) : (
                  <BookTile book={book!} view={view} />
                )}
              </li>
            );
          })}
        {spacer(starts[rows] - starts[end])}
        {children}
      </ul>
    </TileListContext.Provider>
  );
};

export default TileList;
