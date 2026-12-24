import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { getShelves } from "../../containers/sidebar/shelves";
import { useAppStore } from "../../store/useAppStore";
import { ConfigService } from "../../utils/core";

/** The address says which page is open; the store follows it. */
export const usePage = (): string => {
  const location = useLocation();
  const navigate = useNavigate();
  const isBack = useNavigationType() === "POP";
  const page = location.pathname.split("/")[2] || "";
  const mode = useAppStore((s) => s.sidebar.mode);
  const shelfTitle = useAppStore((s) => s.sidebar.shelfTitle);
  const isFirst = useRef(true);

  // Also when something else has set another mode or shelf: dialogs go by
  // them, and would delete from the wrong place.
  useLayoutEffect(() => {
    const { handleMode, handleShelf } = useAppStore.getState();
    // The empty page keeps the mode it came from, a shelf its name.
    const from = location.state || {};
    const wanted = page === "empty" ? from.mode : page;
    if (wanted && wanted !== mode) handleMode(wanted);
    if (page === "empty" && from.shelf && from.shelf !== shelfTitle)
      handleShelf(from.shelf);
    if (page !== "shelf") return;
    if (from.shelf) {
      if (from.shelf !== shelfTitle) handleShelf(from.shelf);
    } else if (shelfTitle) {
      navigate("/manager/shelf", {
        replace: true,
        state: { shelf: shelfTitle },
      });
    } else {
      navigate("/manager/home", { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key, mode, shelfTitle]);

  useLayoutEffect(() => {
    const store = useAppStore.getState();
    if (page !== "shelf" && page !== "empty") store.handleShelf("");
    if (isBack && !isFirst.current) {
      store.handleSearch(false);
      store.handleSelectBook(false);
      store.handleSelectedBooks([]);
    }
    isFirst.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  return page;
};

let isStarted = false;

/** Opens the shelf that was chosen for the start of the app. */
export const useStartupShelf = () => {
  const navigate = useNavigate();
  useEffect(() => {
    if (isStarted) return;
    isStarted = true;
    const shelf = ConfigService.getReaderConfig("startupShelf");
    if (!shelf || !getShelves().includes(shelf)) return;
    const { handleShelf, handleMode } = useAppStore.getState();
    handleShelf(shelf);
    handleMode("shelf");
    navigate("/manager/shelf", { state: { shelf } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
};
