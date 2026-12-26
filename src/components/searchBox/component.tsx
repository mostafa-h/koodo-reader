import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { useAppStore } from "../../store/useAppStore";
import { CollectionUtil, ConfigService } from "../../utils/core";
import BookUtil from "../../utils/file/bookUtil";
import ConfigUtil from "../../utils/file/configUtil";
import Icon from "../ui/icon";
import "./searchBox.css";

const collectionUtil = new CollectionUtil(ConfigService);

const NOTE_PAGES = ["note", "highlight"];
/** Pages with a list that shows the results. */
const LIST_PAGES = ["home", "shelf", "favorite", ...NOTE_PAGES];
const HINTS: Record<string, string> = {
  note: "Search my notes",
  highlight: "Search my highlights",
};

const findNotes = async (text: string, page: string) =>
  (await ConfigUtil.searchNotesByKeyword(text, "", page)).filter(
    ({ bookKey }) => !collectionUtil.isDeletedKey(bookKey)
  );

const findBooks = async (text: string) => {
  const wanted = text.toLowerCase();
  return [
    ...(await BookUtil.searchBooksByKeyword(text)),
    ...collectionUtil
      .getCollectionList()
      .filter(({ name }) => name.toLowerCase().includes(wanted)),
  ].filter(({ key }) => !collectionUtil.isDeletedKey(key));
};

const SearchBox = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const page = useLocation().pathname.split("/")[2] || "";
  const isSearch = useAppStore((s) => s.manager.isSearch);
  const handleSearch = useAppStore((s) => s.handleSearch);
  const handleSearchKeyword = useAppStore((s) => s.handleSearchKeyword);
  const handleSearchResults = useAppStore((s) => s.handleSearchResults);
  const handleMode = useAppStore((s) => s.handleMode);
  const handleShelf = useAppStore((s) => s.handleShelf);
  const [text, setText] = useState("");

  // Whoever ends the search, the field goes with it.
  useEffect(() => {
    if (!isSearch) setText("");
  }, [isSearch]);

  const search = async () => {
    const wanted = text.trim();
    if (!wanted) {
      handleSearch(false);
      return;
    }
    const results = NOTE_PAGES.includes(page)
      ? await findNotes(wanted, page)
      : await findBooks(wanted);
    handleSearchKeyword(wanted);
    handleSearchResults(results);
    handleSearch(true);
    if (LIST_PAGES.includes(page)) return;
    handleShelf("");
    handleMode("home");
    navigate("/manager/home");
  };

  const clear = () => {
    setText("");
    handleSearch(false);
  };

  const hint = t(HINTS[page] || "Search my library");
  return (
    <>
      <input
        type="text"
        className="header-search-box"
        placeholder={hint}
        aria-label={hint}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) search();
        }}
      />
      <button
        type="button"
        className="header-search-text"
        aria-label={isSearch ? t("Close") : hint}
        onClick={isSearch ? clear : search}
      >
        <Icon name={isSearch ? "close" : "search"} />
      </button>
    </>
  );
};

export default SearchBox;
