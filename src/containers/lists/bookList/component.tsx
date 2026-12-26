import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import LibrarySwitcher from "../../../components/librarySwitcher";
import SelectBook from "../../../components/selectBook";
import Button from "../../../components/ui/button";
import Chip from "../../../components/ui/chip";
import ViewMode, {
  ScaleSlider,
  useCardScale,
} from "../../../components/viewMode/component";
import { useAppStore } from "../../../store/useAppStore";
import { useCatalogBooks } from "../../../utils/catalog/catalogStore";
import { searchRecords } from "../../../utils/catalog/matching";
import { CollectionUtil, ConfigService } from "../../../utils/core";
import {
  getBookRecordLocation,
  getCollectionReadingStatus,
} from "../../../utils/reader/bookConfigCache";
import CatalogSearchResults from "../../readingList/searchResults";
import TileList from "../tileList";
import type { TileView } from "../tileList/rows";
import {
  countBooks,
  leaveOut,
  makeTiles,
  pickFrom,
  pickInOrder,
  statusOf,
  type Library,
  type ReadingStatus,
} from "./listing";
import "./bookList.css";

const collectionUtil = new CollectionUtil(ConfigService);

const CHIPS: [ReadingStatus, string][] = [
  ["", "All"],
  ["reading", "Being read"],
  ["unread", "Unread"],
  ["finished", "Finished"],
];

/** Settings that change what is listed; other pages change them as well. */
const useStored = () =>
  [
    "favoriteBooks",
    "topBooks",
    "deletedBooks",
    "shelfList",
    "bookCollection",
    "recordLocation",
  ]
    .map((name) => ConfigService.getItem(name))
    .concat(ConfigService.getReaderConfig("isHideShelfBook"));

const getListed = (page: string, shelf: string, library: Library): string[] => {
  if (page === "favorite")
    return pickInOrder(
      library,
      ConfigService.getAllListConfig("favoriteBooks")
    );
  if (page === "shelf")
    return pickFrom(library, ConfigService.getMapConfig(shelf, "shelfList"));
  if (ConfigService.getReaderConfig("isHideShelfBook") !== "yes")
    return library.keys;
  const shelves = Object.values(ConfigService.getAllMapConfig("shelfList"));
  return leaveOut(library, new Set(shelves.flatMap((keys) => keys || [])));
};

/** Books, a shelf, favorites, and what a search finds. */
const BookList = ({ page, shelf }: { page: string; shelf: string }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const books = useAppStore((s) => s.manager.books);
  const isSearch = useAppStore((s) => s.manager.isSearch);
  const searchResults = useAppStore((s) => s.manager.searchResults);
  const searchKeyword = useAppStore((s) => s.manager.searchKeyword);
  const viewMode = useAppStore((s) => s.manager.viewMode) as TileView;
  const isSelecting = useAppStore((s) => s.manager.isSelectBook);
  const selectedCount = useAppStore((s) => s.manager.selectedBooks.length);
  const [status, setStatus] = useState<ReadingStatus>("");
  const catalog = useCatalogBooks();
  const size = useCardScale();

  const tiles = useMemo(() => {
    if (!books) return null;
    const library: Library = {
      keys: books.map((book) => book.key),
      collections: new Map(
        collectionUtil
          .getCollectionList()
          .filter(({ key }) => !collectionUtil.isDeletedKey(key))
          .map((collection) => [collection.key, collection])
      ),
    };
    const keys = isSearch
      ? pickInOrder(
          library,
          (searchResults as unknown as { key: string }[]).map(({ key }) => key)
        )
      : getListed(page, shelf, library);
    return makeTiles(keys, library, {
      withEmpty: page === "home" && !isSearch,
      pinned: ConfigService.getAllListConfig("topBooks"),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [books, isSearch, searchResults, page, shelf, ...useStored()]);

  const isEmptyPage = !!tiles && !tiles.length && !isSearch;
  useEffect(() => {
    if (isEmptyPage)
      navigate("/manager/empty", { replace: true, state: { mode: page, shelf } });
  }, [isEmptyPage, navigate, page, shelf]);
  if (!tiles || isEmptyPage) return null;

  const shown = status
    ? tiles.filter(
        ({ key, collection }) =>
          status ===
          (collection
            ? getCollectionReadingStatus(collection)
            : statusOf(getBookRecordLocation(key)?.percentage))
      )
    : tiles;
  const records = isSearch
    ? searchRecords(
        catalog,
        searchKeyword,
        status,
        tiles.flatMap(({ key, collection }) => collection?.books || key)
      )
    : [];

  const heading = isSearch
    ? t("Search results")
    : page === "shelf"
      ? shelf
      : t(page === "favorite" ? "Favorites" : "Library");

  return (
    <>
      <div className="book-list-header">
        {!isSearch && !isSelecting && <LibrarySwitcher />}
        {isSelecting ? (
          <p className="book-list-chosen" aria-live="polite">
            {t("{{count}} selected", { count: selectedCount })}
          </p>
        ) : (
          <div className="book-list-heading">
            <h1 title={heading}>{heading}</h1>
            <p>
              {t("{{count}} books", {
                count: countBooks(shown) + records.length,
              })}
            </p>
          </div>
        )}
        <div className="book-list-header-right">
          {viewMode === "card" && <ScaleSlider {...size} />}
          <ViewMode />
        </div>
        {isSelecting ? (
          <SelectBook listed={shown.map((tile) => tile.key)} />
        ) : (
          <div
            className="book-list-filters"
            role="group"
            aria-label={t("Reading status")}
          >
            {CHIPS.map(([value, label]) => (
              <Chip
                key={value}
                selected={status === value}
                onClick={() => setStatus(value)}
              >
                {t(label)}
              </Chip>
            ))}
          </div>
        )}
      </div>
      <div className="book-list-container-parent">
        <div className="book-list-container">
          <TileList
            tiles={shown}
            view={viewMode}
            scale={size.scale}
            source={books}
            resetKey={[page, shelf, status, isSearch && searchKeyword].join()}
          >
            {!shown.length && !records.length && (
              <li className="book-list-nothing">
                {isSearch && !status ? (
                  <p>{t("No books found")}</p>
                ) : (
                  <>
                    <p>{t("No books match this filter")}</p>
                    <Button variant="secondary" onClick={() => setStatus("")}>
                      {t("Show all books")}
                    </Button>
                  </>
                )}
              </li>
            )}
            {records.length > 0 && <CatalogSearchResults records={records} />}
          </TileList>
        </div>
      </div>
    </>
  );
};

/** Each page starts without a filter. */
const BookListPage = () => {
  const { pathname, state } = useLocation();
  const page = pathname.split("/")[2] || "home";
  const shelfTitle = useAppStore((s) => s.sidebar.shelfTitle);
  const shelf = page === "shelf" ? state?.shelf || shelfTitle : "";
  // Its name comes in a moment.
  if (page === "shelf" && !shelf) return null;
  return <BookList key={`${page}/${shelf}`} page={page} shelf={shelf} />;
};

export default BookListPage;
