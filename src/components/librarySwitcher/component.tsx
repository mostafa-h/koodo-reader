import React from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { useAppStore } from "../../store/useAppStore";
import "./librarySwitcher.css";

const SECTIONS: [string, string][] = [
  ["home", "Books"],
  ["wishlist", "Wishlist"],
  ["read", "Read"],
  ["favorite", "Favorites"],
];

/**
 * Moves between the library's sections on phones, where the sidebar that
 * lists them is hidden. Hidden from 768px up.
 */
const LibrarySwitcher: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // From the URL, so it is right after browser back/forward too.
  const mode = useLocation().pathname.split("/")[2] || "";
  const handleMode = useAppStore((s) => s.handleMode);
  const handleShelf = useAppStore((s) => s.handleShelf);
  const handleSearch = useAppStore((s) => s.handleSearch);
  const handleSelectBook = useAppStore((s) => s.handleSelectBook);
  return (
    <nav className="library-switcher" aria-label={t("Library sections")}>
      {SECTIONS.map(([id, label]) => {
        const current = mode === id;
        return (
          <button
            key={id}
            type="button"
            aria-current={current ? "page" : undefined}
            className={"library-switcher__item" + (current ? " is-current" : "")}
            onClick={() => {
              if (current) return;
              handleSelectBook(false);
              handleShelf("");
              handleSearch(false);
              handleMode(id);
              navigate(`/manager/${id}`);
            }}
          >
            {t(label)}
          </button>
        );
      })}
    </nav>
  );
};

export default LibrarySwitcher;
